"""Produce prerecorded English lesson clips with actual synthesis word timings.

Install edge-tts==7.3.1 and ffmpeg. Run with --output /tmp/hanukkah-clips.
The default source is ../content.json. Then use build_master.py to produce the hosted master.
The JSON source contains audioTexts strings/lists; repeated phrases share a clip.
Synthesis runs only at build time. The presentation plays hosted MP3s at 0.7x.
"""
import argparse
import asyncio
import hashlib
import html
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
# Optional external dependency directory for managed environments.
if os.environ.get('HANUKKAH_TTS_DEPS'):
    sys.path.insert(0, os.environ['HANUKKAH_TTS_DEPS'])
import edge_tts
import edge_tts.communicate as speech

for key in ('SSL_CERT_FILE', 'CODEX_PROXY_CERT'):
    if os.environ.get(key):
        speech._SSL_CTX.load_verify_locations(os.environ[key])

VOICE = 'en-US-BrianNeural'
RATE = '+0%'

def extract_texts(data):
    found = []
    def walk(value):
        if isinstance(value, dict):
            for key, child in value.items():
                if key == 'audioTexts':
                    values = [child] if isinstance(child, str) else child
                    if isinstance(values, list):
                        found.extend(x.strip() for x in values if isinstance(x, str) and x.strip())
                else:
                    walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)
    walk(data)
    return list(dict.fromkeys(found))

async def generate(text, out, sem):
    key = hashlib.sha256(text.encode()).hexdigest()[:16]
    target = out / f'{key}.mp3'
    meta = out / f'{key}.json'
    async with sem:
        if target.exists() and meta.exists():
            cached = json.loads(meta.read_text())
            if cached.get('text') == text and cached.get('voice') == VOICE and cached.get('rate') == RATE:
                print('CACHED', key, flush=True)
                return cached
        for attempt in range(3):
            partial = target.with_suffix('.partial.mp3')
            words = []
            try:
                stream = edge_tts.Communicate(
                    text, voice=VOICE, rate=RATE,
                    boundary='WordBoundary', proxy=os.environ.get('HTTPS_PROXY'),
                    connect_timeout=15, receive_timeout=30,
                )
                with partial.open('wb') as f:
                    async for event in stream.stream():
                        if event['type'] == 'audio':
                            f.write(event['data'])
                        elif event['type'] == 'WordBoundary':
                            words.append({'text': html.unescape(event['text']),
                                'start': event['offset']/1e7,
                                'end': (event['offset']+event['duration'])/1e7})
                if partial.stat().st_size < 500 or not words:
                    raise ValueError('Empty audio or missing word boundaries')
                subprocess.run(['ffmpeg','-v','error','-i',str(partial),'-f','null','-'], check=True)
                duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(partial)],text=True))
                partial.replace(target)
                entry = {'text':text,'file':target.name,'src':f'audio/{target.name}','duration':duration,
                    'voice':VOICE,'rate':RATE,'synthetic':True,'words':words,
                    'sha256':hashlib.sha256(target.read_bytes()).hexdigest()}
                meta.write_text(json.dumps(entry,ensure_ascii=False,indent=2)+'\n')
                print('RECORDED',key,round(duration,3),'s',text,flush=True)
                return entry
            except Exception as exc:
                partial.unlink(missing_ok=True)
                # Avoid printing request headers or credential-bearing URLs.
                print('FAILED',key,attempt+1,type(exc).__name__,flush=True)
                if attempt==2:
                    raise
                await asyncio.sleep(2*(attempt+1))

async def main(args):
    args.output.mkdir(parents=True,exist_ok=True)
    texts=[args.probe] if args.probe else extract_texts(json.loads(args.source.read_text()))
    if not texts:
        raise ValueError('No audioTexts found')
    print('TEXTS',len(texts),flush=True)
    sem=asyncio.Semaphore(args.parallel)
    entries=await asyncio.gather(*(generate(t,args.output,sem) for t in texts))
    manifest={'voice':VOICE,'synthesisRate':RATE,'playbackRate':0.7,'delayMs':4000,
        'synthetic':True,'clips':{e['text']:e for e in entries}}
    for entry in manifest['clips'].values():
        entry['file'] = Path(entry['src']).name
    for name in ('manifest.json','narration.json'):
        (args.output/name).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('COMPLETE',len(entries),'clips',sum(round(e['duration'],3) for e in entries),'seconds at 1x',flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--source',type=Path,default=ROOT.parent/'content.json')
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--parallel',type=int,default=3)
    p.add_argument('--probe')
    asyncio.run(main(p.parse_args()))
