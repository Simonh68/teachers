"""Generate Kokoro audio and the two original printable PDFs for the staged release."""
import pathlib, json, re, subprocess, tempfile, base64, hashlib
import numpy as np
import soundfile as sf
from kokoro import KPipeline
root=pathlib.Path(__file__).resolve().parent
plan=json.loads((root/'audio-plan.json').read_text())
source=(root/'index.html').read_text()
assert source.count('<section class="slide ')==120
assert plan['voice']=='am_michael' and plan['speed']==.85
assert len(plan['slides'])==70
files={i['file'] for i in plan['slides']}
assert set(re.findall(r'data-audio="([^"]+)"',source))==files
assert all(re.fullmatch(r'\d{3}\.mp3',p) for p in files)
payload=root/'worksheet-payloads.json'
for name,encoded in (json.loads(payload.read_text()) if payload.exists() else {}).items():
    assert name in ('Grade9_The_Dark_Side_of_Being_Famous.pdf','Grade9_Unseen_and_Translation_A2.pdf')
    content=base64.b64decode(encoded,validate=True)
    assert content.startswith(b'%PDF-') and b'%%EOF' in content[-100:]
    (root/name).write_bytes(content)
    print('PDF:',name,hashlib.sha256(content).hexdigest(),flush=True)
target=root/'audio';target.mkdir(exist_ok=True)
pipeline=None
if any(not (target/item['file']).exists() for item in plan['slides']):
    pipeline=KPipeline(lang_code='a',device='cpu')
for i,item in enumerate(plan['slides'],1):
    assert item['file']==f'{i:03}.mp3' and item['text']
    dest=target/item['file']
    if not dest.exists():
        parts=[]
        for result in pipeline(item['text'],voice=plan['voice'],speed=plan['speed'],split_pattern=r'\n+'):
            audio=np.asarray(result.audio,dtype=np.float32)
            if len(audio):parts.extend([audio,np.zeros(2400,dtype=np.float32)])
        assert parts,item
        data=np.concatenate(parts);assert len(data)>12000 and np.isfinite(data).all()
        with tempfile.TemporaryDirectory() as tmp:
            wav=pathlib.Path(tmp)/'clip.wav';sf.write(wav,data,24000)
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-ar','24000','-ac','1','-b:a','64k',str(dest)],check=True)
    assert dest.stat().st_size>1000
    subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(dest),'-f','null','-'],check=True)
    print('Verified recording',i,'of',len(files),item['text'],flush=True)
assert {p.name for p in target.glob('*.mp3')}==files
if payload.exists(): payload.unlink()
assert all((root/f).read_bytes().startswith(b'%PDF-') for f in ('Grade9_The_Dark_Side_of_Being_Famous.pdf','Grade9_Unseen_and_Translation_A2.pdf'))
print('PASS: 120 slides, 70 recordings, both original PDFs',flush=True)
