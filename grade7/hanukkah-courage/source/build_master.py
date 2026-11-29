"""Combine prerecorded clips on an exact decoded-sample timeline.

Each input MP3 is decoded to mono 24 kHz PCM. No timing is estimated.
Output MP3 keeps a Xing header so decoder delay is excluded by media playback.
Original synthesis word cues remain relative to each clip's sample-counted start.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

RATE=24000
PAD_SAMPLES=4320  # Exactly 0.18 seconds.

def texts_from(data):
    found=[]
    def walk(value):
        if isinstance(value,dict):
            for key,child in value.items():
                if key=='audioTexts':
                    found.extend([child] if isinstance(child,str) else child)
                else: walk(child)
        elif isinstance(value,list):
            for child in value: walk(child)
    walk(data)
    return list(dict.fromkeys(x.strip() for x in found if isinstance(x,str) and x.strip()))

p=argparse.ArgumentParser()
p.add_argument('--source',required=True,type=Path)
p.add_argument('--clips',required=True,type=Path)
p.add_argument('--output',required=True,type=Path)
a=p.parse_args()
a.output.mkdir(parents=True,exist_ok=True)
texts=texts_from(json.loads(a.source.read_text()))
if not texts: raise ValueError('No source audioTexts')
master_pcm=a.output/'narration.pcm'
records={}
cursor=0
with master_pcm.open('wb') as out:
    for index,text in enumerate(texts):
        key=hashlib.sha256(text.encode()).hexdigest()[:16]
        src=a.clips/(key+'.mp3')
        meta=json.loads((a.clips/(key+'.json')).read_text())
        assert meta['text']==text
        assert hashlib.sha256(src.read_bytes()).hexdigest()==meta['sha256']
        pcm=subprocess.check_output(['ffmpeg','-v','error','-i',str(src),'-f','s16le','-acodec','pcm_s16le','-ac','1','-ar',str(RATE),'-'])
        assert len(pcm)%2==0
        samples=len(pcm)//2
        duration=samples/RATE
        assert meta['words'] and all(0<=w['start']<w['end']<=duration+0.001 for w in meta['words']), text
        start=cursor/RATE
        end=(cursor+samples)/RATE
        records[text]={
            'file':'narration.mp3','src':'audio/narration.mp3','text':text,
            'start':start,'end':end,'duration':duration,
            'startSample':cursor,'sampleCount':samples,
            'words':meta['words'], 'sourceSha256':meta['sha256'],
        }
        out.write(pcm)
        cursor+=samples
        if index<len(texts)-1:
            out.write(b'\0'*(PAD_SAMPLES*2))
            cursor+=PAD_SAMPLES
master=a.output/'narration.mp3'
subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar',str(RATE),'-ac','1','-i',str(master_pcm),'-codec:a','libmp3lame','-b:a','48k','-write_xing','1',str(master)],check=True)
subprocess.run(['ffmpeg','-v','error','-i',str(master),'-f','null','-'],check=True)
decoded=subprocess.check_output(['ffmpeg','-v','error','-i',str(master),'-f','s16le','-acodec','pcm_s16le','-ar',str(RATE),'-ac','1','-'])
assert len(decoded)//2==cursor, (len(decoded)//2,cursor)
result={
    'version':2,'voice':'en-US-BrianNeural','synthesisRate':'+0%',
    'synthetic':True,'playbackRate':0.7,'delayMs':4000,
    'src':'audio/narration.mp3','duration':cursor/RATE,
    'sampleRate':RATE,'paddingSeconds':PAD_SAMPLES/RATE,
    'timing':'Original Microsoft WordBoundary timings relative to each clip. Clip start/end are exact decoded PCM sample offsets in the concatenated master.',
    'sha256':hashlib.sha256(master.read_bytes()).hexdigest(),
    'clips':records,
}
(a.output/'narration.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
master_pcm.unlink()
print(json.dumps({'clips':len(records),'words':sum(len(x['words']) for x in records.values()),'duration':cursor/RATE,'bytes':master.stat().st_size,'sha256':result['sha256'],'decodedSamples':cursor},indent=2))
