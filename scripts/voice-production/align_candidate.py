"""Local machine-only transcription checks on the immutable CH1 voice candidate."""
import hashlib
import json
import os
from pathlib import Path
import time
import importlib.metadata

ROOT = Path(__file__).resolve().parents[2]
TOOLS = ROOT / '.tools/ch1-alignment'
OUT = ROOT / 'assets/source/voice/alignment'
SOURCE = ROOT / 'assets/source/voice/ch1-practice-dylan-candidate-master.wav'
EXPECTED_MASTER = '7ed2c337421c340b35e5c2ca2ee8991232995ae3f447dc3a234cee289e667442'
REPO = 'Systran/faster-whisper-base'
REVISION = 'ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66'
EXPECTED_MODEL = 'd01c3014881c9c6f3133c182f3d2887eb6ca1c789a7538c5c007196857a0a6a9'
RESULT = OUT / 'machine-transcription.json'
if RESULT.exists():
    raise SystemExit('Transcription already exists; refuse to overwrite')
if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != EXPECTED_MASTER:
    raise SystemExit('Unexpected master SHA-256')
os.environ['HF_HOME'] = str(TOOLS / 'hub')
os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
os.environ['HF_HUB_DISABLE_IMPLICIT_TOKEN'] = '1'
from huggingface_hub import snapshot_download
start = time.monotonic()
model_dir = Path(snapshot_download(REPO, revision=REVISION, cache_dir=str(TOOLS / 'hub'), token=False,
    allow_patterns=['config.json', 'model.bin', 'tokenizer.json', 'vocabulary.*', 'preprocessor_config.json']))
model_sha = hashlib.sha256((model_dir / 'model.bin').read_bytes()).hexdigest()
if model_sha != EXPECTED_MODEL:
    raise SystemExit('Model checksum mismatch')
from faster_whisper import WhisperModel
import av
import numpy as np
container = av.open(str(SOURCE))
resampler = av.AudioResampler(format='s16', layout='mono', rate=16000)
parts = []
for frame in container.decode(audio=0):
    parts.extend(item.to_ndarray().reshape(-1) for item in resampler.resample(frame))
parts.extend(item.to_ndarray().reshape(-1) for item in resampler.resample(None))
container.close()
audio = np.concatenate(parts).astype(np.float32) / 32768.0
model = WhisperModel(str(model_dir), device='cpu', compute_type='int8', cpu_threads=4, num_workers=1)
def transcribe(label, samples, offset=0.0, language=None):
    segments, info = model.transcribe(samples, language=language, beam_size=5, temperature=0,
        word_timestamps=True, condition_on_previous_text=False, vad_filter=False)
    rows = []
    for segment in segments:
        rows.append({
            'start':segment.start + offset, 'end':segment.end + offset, 'text':segment.text,
            'avg_logprob':segment.avg_logprob, 'no_speech_prob':segment.no_speech_prob,
            'words':[{'start':word.start + offset, 'end':word.end + offset,
                'word':word.word, 'probability':word.probability} for word in segment.words or []],
        })
    return {'label':label,'language':info.language,'language_probability':info.language_probability,'segments':rows}
runs = [transcribe('full-auto-no-prompt',audio),
        transcribe('first-eight-seconds-forced-zh-no-prompt',audio[:8*16000],language='zh'),
        transcribe('after-six-seconds-forced-en-no-prompt',audio[6*16000:],offset=6,language='en')]
OUT.mkdir(parents=True,exist_ok=True)
result = {'status':'machine-transcription-not-human-listening','human_listening_performed':False,
    'source':str(SOURCE.relative_to(ROOT)),'source_sha256':EXPECTED_MASTER,
    'model':REPO,'revision':REVISION,'model_sha256':model_sha,'license':'MIT',
    'versions':{name:importlib.metadata.version(name) for name in ['faster-whisper','ctranslate2','huggingface-hub','av']},
    'elapsed_seconds':time.monotonic()-start,'runs':runs,
    'limitations':['Small ASR model timestamps are approximate, not approved splice boundaries.',
        'No cough, breathing or microphone noise has been verified.',
        'This process does not modify or synthesize the source recording.']}
RESULT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+chr(10))
print(json.dumps({'result':str(RESULT.relative_to(ROOT)),'elapsed_seconds':result['elapsed_seconds'],
    'transcripts':[{'label':run['label'],'text':''.join(segment['text'] for segment in run['segments'])} for run in runs]},ensure_ascii=False))
