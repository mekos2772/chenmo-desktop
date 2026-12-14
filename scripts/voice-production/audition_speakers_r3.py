"""Audition cached Qwen3-TTS non-dialect male speakers for CH1 revision-3."""
from pathlib import Path
import hashlib
import json
import os
import time
import wave

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / ".tools/ch1-voice"
OUT = ROOT / "assets/source/voice/revision-3/auditions"
SNAPSHOT = TOOL / "hf-cache/models--mlx-community--Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit/snapshots/049ef77fe8816b536193c0c25f9a214d17921282"
TRANSCRIPT = (ROOT / "assets/source/voice/candidate-transcript.txt").read_text(encoding="utf-8").strip()

OUT.mkdir(parents=True, exist_ok=True)

for key, value in {
    "HF_HOME": str(OUT / "runtime-cache/hf-home"),
    "HF_HUB_CACHE": str(TOOL / "hf-cache"),
    "HF_TOKEN_PATH": str(OUT / "runtime-cache/no-token"),
    "HF_TOKEN": "",
    "HUGGING_FACE_HUB_TOKEN": "",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
    "HF_HUB_DISABLE_TELEMETRY": "1",
    "HF_HUB_OFFLINE": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "HF_HUB_DISABLE_XET": "1",
    "XDG_CACHE_HOME": str(OUT / "runtime-cache"),
    "TOKENIZERS_PARALLELISM": "false",
    "PYTHONDONTWRITEBYTECODE": "1",
}.items():
    os.environ[key] = value

import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model

config = json.loads((SNAPSHOT / "config.json").read_text(encoding="utf-8"))
spk_is_dialect = config["talker_config"]["spk_is_dialect"]
spk_id = config["talker_config"]["spk_id"]

print("Loading pinned Qwen3-TTS snapshot...", flush=True)
t0 = time.perf_counter()
model = load_model(str(SNAPSHOT))
print(f"Loaded in {time.perf_counter() - t0:.2f}s", flush=True)

candidates = [
    ("aiden", "chinese", 0.5, 20260602),
    ("aiden", "auto", 0.5, 20260602),
    ("ryan", "chinese", 0.5, 20260602),
    ("ryan", "auto", 0.5, 20260602),
    ("uncle_fu", "chinese", 0.5, 20260602),
    ("uncle_fu", "auto", 0.5, 20260602),
]

def estimate_f0_autocorr(y, sr, fmin=70.0, fmax=280.0):
    frame_len = int(sr * 0.04)
    hop = int(sr * 0.01)
    min_lag = int(sr / fmax)
    max_lag = int(sr / fmin)
    f0s = []
    for start in range(0, len(y) - frame_len, hop):
        frame = y[start:start + frame_len]
        rms = float(np.sqrt(np.mean(frame ** 2)))
        if rms < 0.02:
            continue
        frame = frame - np.mean(frame)
        corr = np.correlate(frame, frame, mode="full")[frame_len - 1:]
        if corr[0] <= 1e-8:
            continue
        seg = corr[min_lag:max_lag]
        if len(seg) == 0:
            continue
        peak_idx = int(np.argmax(seg))
        norm_peak = float(seg[peak_idx] / corr[0])
        if norm_peak > 0.45:
            f0s.append(sr / (min_lag + peak_idx))
    if not f0s:
        return None, None, None
    arr = np.array(f0s)
    return float(np.median(arr)), float(np.percentile(arr, 25)), float(np.percentile(arr, 75))

summary = {
    "spk_id": spk_id,
    "spk_is_dialect": spk_is_dialect,
    "transcript": TRANSCRIPT,
    "auditions": [],
}

for speaker, lang_code, temp, seed in candidates:
    tag = f"{speaker}_{lang_code}_t{temp}_s{seed}"
    wav_path = OUT / f"{tag}.wav"
    mx.random.seed(seed)
    t1 = time.perf_counter()
    results = list(model.generate(
        text=TRANSCRIPT,
        voice=speaker,
        lang_code=lang_code,
        temperature=temp,
        max_tokens=1500,
        stream=False,
        verbose=False,
    ))
    elapsed = time.perf_counter() - t1
    res = results[0]
    audio = np.asarray(res.audio, dtype=np.float32).reshape(-1)
    sr = int(res.sample_rate)
    pcm16 = np.clip(np.rint(audio.astype(np.float64) * 32767.0), -32768, 32767).astype("<i2")
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())
    f0_med, f0_p25, f0_p75 = estimate_f0_autocorr(audio, sr)
    peak_db = float(20 * np.log10(max(np.max(np.abs(audio)), 1e-12)))
    rms_db = float(20 * np.log10(max(np.sqrt(np.mean(audio.astype(np.float64) ** 2)), 1e-12)))
    row = {
        "tag": tag,
        "speaker": speaker,
        "spk_is_dialect": spk_is_dialect[speaker],
        "lang_code": lang_code,
        "temperature": temp,
        "seed": seed,
        "wav": str(wav_path.relative_to(ROOT)),
        "sha256": hashlib.sha256(wav_path.read_bytes()).hexdigest(),
        "sample_rate": sr,
        "frames": int(audio.size),
        "duration_s": round(audio.size / sr, 4),
        "peak_dbfs": round(peak_db, 3),
        "rms_dbfs": round(rms_db, 3),
        "f0_median_hz": round(f0_med, 2) if f0_med else None,
        "f0_iqr_hz": [round(f0_p25, 2), round(f0_p75, 2)] if f0_p25 else None,
        "elapsed_s": round(elapsed, 2),
    }
    summary["auditions"].append(row)
    print(json.dumps(row, ensure_ascii=False), flush=True)

(OUT / "audition-summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("DONE auditions.", flush=True)
