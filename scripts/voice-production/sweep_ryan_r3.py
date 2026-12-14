"""Sweep seeds for single-speaker Ryan (lang_code=chinese) to find ideal ~30-33s take with crisp 在/吗 and 64/64 English words."""
from pathlib import Path
import hashlib
import json
import os
import time
import wave

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / ".tools/ch1-voice"
OUT = ROOT / "assets/source/voice/revision-3/ryan-sweep"
SNAPSHOT = TOOL / "hf-cache/models--mlx-community--Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit/snapshots/049ef77fe8816b536193c0c25f9a214d17921282"
TRANSCRIPT = (ROOT / "assets/source/voice/candidate-transcript.txt").read_text(encoding="utf-8").strip()
OUT.mkdir(parents=True, exist_ok=True)

for key, value in {
    "HF_HOME": str(OUT / "runtime-cache/hf-home"),
    "HF_HUB_CACHE": str(TOOL / "hf-cache"),
    "HF_HUB_OFFLINE": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "TOKENIZERS_PARALLELISM": "false",
    "PYTHONDONTWRITEBYTECODE": "1",
}.items():
    os.environ[key] = value

import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model

model = load_model(str(SNAPSHOT))

configs = [
    ("ryan", "chinese", 0.45, 20080602),
    ("ryan", "chinese", 0.45, 20080606),
    ("ryan", "chinese", 0.5, 20260606),
    ("ryan", "chinese", 0.5, 180606),
]

rows = []
for spk, lang, temp, seed in configs:
    tag = f"{spk}_{lang}_t{temp}_s{seed}"
    wav_path = OUT / f"{tag}.wav"
    mx.random.seed(seed)
    t0 = time.perf_counter()
    res = list(model.generate(
        text=TRANSCRIPT, voice=spk, lang_code=lang,
        temperature=temp, max_tokens=1500, stream=False, verbose=False
    ))[0]
    audio = np.asarray(res.audio, dtype=np.float32).reshape(-1)
    sr = int(res.sample_rate)
    pcm16 = np.clip(np.rint(audio.astype(np.float64) * 32767.0), -32768, 32767).astype("<i2")
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())
    row = {
        "tag": tag, "wav": str(wav_path.relative_to(ROOT)),
        "duration_s": round(audio.size / sr, 4),
        "peak_dbfs": round(float(20 * np.log10(max(np.max(np.abs(audio)), 1e-12))), 3),
        "rms_dbfs": round(float(20 * np.log10(max(np.sqrt(np.mean(audio.astype(np.float64)**2)), 1e-12))), 3),
        "elapsed_s": round(time.perf_counter() - t0, 2),
        "sha256": hashlib.sha256(wav_path.read_bytes()).hexdigest(),
    }
    rows.append(row)
    print(json.dumps(row, ensure_ascii=False), flush=True)

(OUT / "sweep-summary.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
