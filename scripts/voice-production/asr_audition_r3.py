"""Run dual unprompted faster-whisper (forced-zh first 8s + full auto) on revision-3 auditions."""
from pathlib import Path
import json
import os
import sys

ROOT = Path(__file__).resolve().parents[2]
TOOLS = ROOT / ".tools/ch1-alignment"
MODEL_DIR = TOOLS / "hub/models--Systran--faster-whisper-base/snapshots/ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66"
OUT = ROOT / "assets/source/voice/revision-3/auditions"

for key, value in {
    "HF_HOME": str(OUT / "runtime-cache/asr-hf-home"),
    "HF_HUB_CACHE": str(TOOLS / "hub"),
    "HF_HUB_OFFLINE": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "TOKENIZERS_PARALLELISM": "false",
    "OMP_NUM_THREADS": "4",
}.items():
    os.environ[key] = value

import av
import numpy as np
from faster_whisper import WhisperModel

def load_16k(path: Path):
    container = av.open(str(path))
    resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
    parts = []
    for frame in container.decode(audio=0):
        parts.extend(item.to_ndarray().reshape(-1) for item in resampler.resample(frame))
    parts.extend(item.to_ndarray().reshape(-1) for item in resampler.resample(None))
    container.close()
    return np.concatenate(parts).astype(np.float32) / 32768.0

model = WhisperModel(str(MODEL_DIR), device="cpu", compute_type="int8",
    cpu_threads=4, num_workers=1, local_files_only=True)
params = {"beam_size": 5, "temperature": 0, "word_timestamps": True,
    "condition_on_previous_text": False, "vad_filter": False,
    "initial_prompt": None, "prefix": None, "hotwords": None}

targets = sys.argv[1:] if len(sys.argv) > 1 else sorted(str(p) for p in OUT.glob("*.wav"))
results = []
for p_str in targets:
    p = Path(p_str)
    audio = load_16k(p)
    item = {"file": p.name, "duration_s": round(len(audio) / 16000.0, 4)}
    for label, lang, sl in [
        ("forced_zh_first8s", "zh", audio[:8 * 16000]),
        ("full_auto", None, audio),
    ]:
        segs, info = model.transcribe(sl, language=lang, **params)
        rows = []
        for s in segs:
            rows.append({
                "start": round(s.start, 3), "end": round(s.end, 3), "text": s.text,
                "avg_logprob": round(s.avg_logprob, 4),
                "no_speech_prob": round(s.no_speech_prob, 4),
                "words": [{"start": round(w.start, 3), "end": round(w.end, 3),
                           "word": w.word, "prob": round(w.probability, 4)} for w in (s.words or [])]
            })
        item[label] = {
            "language": info.language,
            "language_prob": round(info.language_probability, 4),
            "raw_transcript": "".join(r["text"] for r in rows),
            "segments": rows,
        }
    results.append(item)
    print(f"=== {p.name} ({item['duration_s']}s) ===", flush=True)
    print("  forced-zh(0-8s):", item["forced_zh_first8s"]["raw_transcript"], flush=True)
    print("  full-auto(lang=" + str(item["full_auto"]["language"]) + f", p={item['full_auto']['language_prob']}):",
          item["full_auto"]["raw_transcript"], flush=True)

(OUT / "audition-asr.json").write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
