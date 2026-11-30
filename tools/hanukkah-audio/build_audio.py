#!/usr/bin/env python3
"""Build only the Grade 8 Hanukkah lesson's recorded English audio.

Example:
  python tools/hanukkah-audio/build_audio.py \
    --content grade8/hanukkah-words/content.json

Baseline neural synthesis is 1.0. The player applies playbackRate=0.7.
The model revision is resolved once, recorded, and reused on later builds.
Pass --model-revision to reproduce an explicitly selected previous revision.

API references: the repository's tools/grade7-vocab/build_assets.py;
https://github.com/hexgrad/kokoro/blob/main/kokoro/pipeline.py
https://github.com/hexgrad/kokoro/blob/main/kokoro/model.py
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
import math
import re
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

ENGINE_VERSION = "0.9.4"
MODEL_REPO = "hexgrad/Kokoro-82M"
VOICE = "af_heart"
SAMPLE_RATE = 24000
SYNTHESIS_SPEED = 1.0
BUILD_SCHEMA = 1
ANSWER_KINDS = {"review", "word-order", "speaking"}


@dataclass(frozen=True)
class Clip:
    key: str
    slide: int
    role: str
    display_text: str
    text: str


def join_text(first: str, second: str) -> str:
    return first.strip().rstrip(".!?") + ". " + second.strip()


def spoken_text(text: str, kind: str) -> str:
    """Keep visible English, pronounce blanks, and avoid saying 'slash'."""
    text = re.sub(r"_{2,}", "blank", text)
    text = text.replace(" / ", ". " if kind == "word-order" else " or ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def make_plan(content_path: Path) -> list[Clip]:
    data = json.loads(content_path.read_text(encoding="utf-8"))
    slides = data["slides"]
    if len(slides) != 40:
        raise ValueError(f"Expected exactly 40 slides, found {len(slides)}")
    plan = []
    for number, slide in enumerate(slides, 1):
        if slide.get("id", number) != number:
            raise ValueError("Slide IDs must be ordered consecutively from 1 to 40")
        kind = slide.get("kind", "vocabulary")
        for key in ("termEn", "exampleEn"):
            if not isinstance(slide.get(key), str) or not slide[key].strip():
                raise ValueError(f"Slide {number} has no {key}")
        if kind in ANSWER_KINDS:
            if not slide.get("promptEn", "").strip():
                raise ValueError(f"Slide {number} has no promptEn")
            raw = join_text(slide["termEn"], slide["promptEn"])
        else:
            raw = join_text(slide["termEn"], slide["exampleEn"])
        plan.append(Clip(f"{number:02d}", number, "prompt" if kind in ANSWER_KINDS else "lesson", raw, spoken_text(raw, kind)))
        if kind in ANSWER_KINDS:
            raw_answer = slide["exampleEn"].strip()
            plan.append(Clip(f"{number:02d}-answer", number, "answer", raw_answer, spoken_text(raw_answer, kind)))
    return plan


def clip_digest(clip: Clip, model_revision: str) -> str:
    identity = {
        "schema": BUILD_SCHEMA, "engine": "kokoro", "version": ENGINE_VERSION,
        "modelRepo": MODEL_REPO, "modelRevision": model_revision,
        "voice": VOICE, "speed": SYNTHESIS_SPEED, "sampleRate": SAMPLE_RATE,
        "text": clip.text,
    }
    return hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()


def file_digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def probe_mp3(path: Path, decode: bool = False) -> float:
    if not path.is_file() or path.stat().st_size < 1000:
        raise ValueError(f"Missing or empty clip: {path}")
    result = subprocess.run([
        "ffprobe", "-v", "error", "-show_entries",
        "stream=codec_name,sample_rate,channels:format=duration",
        "-of", "json", str(path),
    ], check=True, capture_output=True, text=True)
    media = json.loads(result.stdout)
    streams = media.get("streams", [])
    if len(streams) != 1:
        raise ValueError(f"Expected one audio stream: {path}")
    stream = streams[0]
    seconds = float(media["format"]["duration"])
    if (stream.get("codec_name") != "mp3" or
            int(stream.get("sample_rate", 0)) != SAMPLE_RATE or
            stream.get("channels") != 1 or not math.isfinite(seconds) or
            not 0.2 <= seconds <= 90):
        raise ValueError(f"Invalid MP3 metadata: {path}")
    if decode:
        subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(path),
                        "-f", "null", "-"], check=True, capture_output=True)
    return seconds


def valid_words(words: list[dict], seconds: float) -> bool:
    previous = 0.0
    for word in words:
        start, end = word.get("start"), word.get("end")
        if (not isinstance(word.get("word"), str) or
                not isinstance(start, (int, float)) or not isinstance(end, (int, float)) or
                not math.isfinite(start) or not math.isfinite(end) or
                start < previous - 0.02 or start < 0 or end <= start or end > seconds + 0.12):
            return False
        previous = start
    return True


def validate(plan: list[Clip], output: Path, manifest: dict) -> None:
    if set(manifest.get("clips", {})) != {clip.key for clip in plan}:
        raise ValueError("Manifest does not have exactly the expected prompt and answer clips")
    revision = manifest.get("modelRevision", "")
    if not re.fullmatch(r"[a-fA-F0-9]{40}", revision):
        raise ValueError("Manifest is missing its pinned model revision")
    if manifest.get("voice") != VOICE or manifest.get("synthesisSpeed") != SYNTHESIS_SPEED:
        raise ValueError("Manifest voice or baseline speed does not match the builder")
    for clip in plan:
        entry = manifest["clips"][clip.key]
        if entry.get("file") != clip.key + ".mp3" or entry.get("text") != clip.text:
            raise ValueError(f"Stale clip text or filename: {clip.key}")
        if entry.get("sha256Text") != clip_digest(clip, revision):
            raise ValueError(f"Stale text/voice fingerprint: {clip.key}")
        path = output / entry["file"]
        if entry.get("sha256Audio") != file_digest(path):
            raise ValueError(f"Audio bytes do not match their manifest: {clip.key}")
        duration = probe_mp3(path)
        if not valid_words(entry.get("words", []), duration):
            raise ValueError(f"Invalid word timings: {clip.key}")


def synthesize(plan: list[Clip], output: Path, old: dict, requested_revision: str | None) -> dict:
    import numpy as np
    import soundfile as sf
    import torch
    from huggingface_hub import HfApi, hf_hub_download
    from kokoro import KModel, KPipeline

    if importlib.metadata.version("kokoro") != ENGINE_VERSION:
        raise RuntimeError(f"Install kokoro=={ENGINE_VERSION} for this builder")
    torch.set_num_threads(2)
    revision = requested_revision or old.get("modelRevision")
    if not revision:
        revision = HfApi().model_info(MODEL_REPO, revision="main").sha
    if not re.fullmatch(r"[a-fA-F0-9]{40}", revision):
        raise ValueError("Use a full model revision SHA")
    manifest = {
        "schemaVersion": BUILD_SCHEMA, "engine": "Kokoro-82M v1.0",
        "enginePackageVersion": ENGINE_VERSION, "modelRepo": MODEL_REPO,
        "modelRevision": revision, "voice": VOICE, "language": "en-US",
        "synthesisSpeed": SYNTHESIS_SPEED, "recommendedPlaybackRate": 0.7,
        "format": "mp3", "sampleRate": SAMPLE_RATE, "slideCount": 40,
        "clipCount": len(plan), "browserSpeechSynthesis": False, "clips": {},
    }
    output.mkdir(parents=True, exist_ok=True)
    pipeline = None
    voice_path = None
    old_clips = old.get("clips", {})
    for index, clip in enumerate(plan, 1):
        digest = clip_digest(clip, revision)
        target = output / (clip.key + ".mp3")
        cached = old_clips.get(clip.key, {})
        if (cached.get("text") == clip.text and cached.get("sha256Text") == digest and
                target.is_file() and cached.get("sha256Audio") == file_digest(target)):
            try:
                seconds = probe_mp3(target)
                if not valid_words(cached.get("words", []), seconds):
                    raise ValueError("Invalid cached timestamps")
                manifest["clips"][clip.key] = dict(cached, displayText=clip.display_text,
                                                  slide=clip.slide, role=clip.role)
                print(f"Reuse {index}/{len(plan)}: {target.name}", flush=True)
                continue
            except (ValueError, subprocess.CalledProcessError):
                pass
        if pipeline is None:
            paths = {name: hf_hub_download(repo_id=MODEL_REPO, filename=name, revision=revision)
                     for name in ("config.json", "kokoro-v1_0.pth", f"voices/{VOICE}.pt")}
            model = KModel(repo_id=MODEL_REPO, config=paths["config.json"],
                           model=paths["kokoro-v1_0.pth"]).to("cpu").eval()
            pipeline = KPipeline(lang_code="a", repo_id=MODEL_REPO, model=model, device="cpu")
            voice_path = paths[f"voices/{VOICE}.pt"]
        seed = int(digest[:8], 16)
        torch.manual_seed(seed)
        np.random.seed(seed)
        chunks, words = [], []
        offset = 0.0
        timings_complete = True
        with torch.inference_mode():
            for result in pipeline(clip.text, voice=voice_path, speed=SYNTHESIS_SPEED, split_pattern=r"\n+"):
                audio = getattr(result, "audio", None)
                if audio is None:
                    audio = result[2]
                if audio is None:
                    raise RuntimeError(f"No generated audio: {clip.key}")
                wave = audio.detach().cpu().numpy() if hasattr(audio, "detach") else np.asarray(audio)
                wave = np.asarray(wave, dtype=np.float32).reshape(-1)
                if len(wave) < 2400 or not np.isfinite(wave).all() or np.max(np.abs(wave)) < 0.001:
                    raise RuntimeError(f"Invalid generated audio: {clip.key}")
                chunk_seconds = len(wave) / SAMPLE_RATE
                tokens = getattr(result, "tokens", None)
                if tokens is None:
                    timings_complete = False
                for token in tokens or []:
                    word = str(getattr(token, "text", "")).strip()
                    if not re.search(r"[A-Za-z0-9]", word):
                        continue
                    start, end = getattr(token, "start_ts", None), getattr(token, "end_ts", None)
                    if (not isinstance(start, (int, float)) or not isinstance(end, (int, float)) or
                            not math.isfinite(start) or not math.isfinite(end) or
                            not 0 <= start < end <= chunk_seconds + 0.12):
                        timings_complete = False
                        continue
                    words.append({"word": word, "start": round(offset + start, 4),
                                  "end": round(offset + min(end, chunk_seconds), 4)})
                chunks.append(wave)
                offset += chunk_seconds
        if not chunks:
            raise RuntimeError(f"No output: {clip.key}")
        wave = np.concatenate(chunks)
        if not timings_complete or not valid_words(words, offset):
            words = []  # Never fabricate timings or present a partial alignment as complete.
        with tempfile.TemporaryDirectory(prefix=".hanukkah-audio-", dir=output) as temporary:
            temporary = Path(temporary)
            wav = temporary / "source.wav"
            mp3 = temporary / "encoded.mp3"
            sf.write(wav, wave, SAMPLE_RATE, subtype="PCM_16")
            subprocess.run([
                "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav),
                "-af", "loudnorm=I=-18:TP=-2:LRA=7", "-ar", str(SAMPLE_RATE), "-ac", "1",
                "-codec:a", "libmp3lame", "-b:a", "96k", str(mp3),
            ], check=True)
            seconds = probe_mp3(mp3, decode=True)
            mp3.replace(target)
        manifest["clips"][clip.key] = {
            "file": target.name, "src": "audio/" + target.name,
            "slide": clip.slide, "role": clip.role, "text": clip.text,
            "displayText": clip.display_text, "sha256Text": digest,
            "sha256Audio": file_digest(target), "seconds": round(seconds, 4),
            "bytes": target.stat().st_size, "words": words,
            "wordTimingSource": "kokoro-token-durations" if words else "unavailable",
        }
        print(f"Build {index}/{len(plan)}: {target.name} ({len(words)} timed words)", flush=True)
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--content", type=Path, required=True)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--model-revision", help="Full Hugging Face revision SHA; defaults to the recorded revision")
    parser.add_argument("--plan-only", action="store_true")
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    plan = make_plan(args.content)
    if args.plan_only:
        print(json.dumps([vars(clip) for clip in plan], ensure_ascii=False, indent=2))
        return
    output = args.output or args.content.parent / "audio"
    manifest_path = output / "manifest.json"
    old = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    if args.validate_only:
        validate(plan, output, old)
        print(f"Verified 40 main clips and {len(plan)-40} answer clips.")
        return
    manifest = synthesize(plan, output, old, args.model_revision)
    validate(plan, output, manifest)
    temporary = output / "manifest.json.tmp"
    temporary.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(manifest_path)
    print(f"All {len(plan)} recorded clips are complete and verified.")


if __name__ == "__main__":
    main()
