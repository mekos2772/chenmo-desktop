"""One request, one fixed voice, one immutable production-candidate master."""
from pathlib import Path
import hashlib
import importlib.metadata
import json
import os
import platform
import resource
import sys
import time
import wave

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / ".tools/ch1-voice"
OUT = ROOT / "assets/source/voice"
for key, value in {
    "HF_HOME": str(TOOL / "hf-home"),
    "HF_HUB_CACHE": str(TOOL / "hf-cache"),
    "HF_TOKEN_PATH": str(TOOL / "no-token"),
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
    "HF_HUB_DISABLE_TELEMETRY": "1",
    "HF_HUB_OFFLINE": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "XDG_CACHE_HOME": str(TOOL / "cache"),
    "TOKENIZERS_PARALLELISM": "false",
}.items():
    os.environ[key] = value

import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model

MASTER = OUT / "ch1-practice-dylan-candidate-master.wav"
if MASTER.exists():
    raise SystemExit("Master exists; refusing to overwrite the unique candidate.")
snapshot = Path((TOOL / "snapshot-path.txt").read_text().strip())
if not snapshot.is_relative_to(TOOL / "hf-cache"):
    raise SystemExit("Snapshot must be in the isolated tool cache.")
text = (OUT / "candidate-transcript.txt").read_text().strip()
if not text.startswith("麦克风插在这儿吗？……应该能录上吧。") or "\n" in text:
    raise SystemExit("Unexpected canonical intro or multiline input.")
seed = 20260602
mx.random.seed(seed)
started = time.perf_counter()
model = load_model(str(snapshot))
loaded = time.perf_counter()
if model.speech_tokenizer is None or model.tokenizer is None:
    raise SystemExit("Model text tokenizer or speech decoder did not load.")
print("Loaded model; generating one mixed-language Dylan request.", flush=True)
results = list(model.generate(
    text=text, voice="Dylan", lang_code="auto",
    max_tokens=1500, stream=False, verbose=True,
))
if len(results) != 1:
    raise SystemExit(f"Expected one result, received {len(results)}; no master written.")
result = results[0]
audio = np.asarray(result.audio, dtype=np.float32).reshape(-1)
sr = int(result.sample_rate)
if not audio.size or not np.isfinite(audio).all() or np.max(np.abs(audio)) >= 1.0:
    raise SystemExit("Invalid or clipped raw waveform; no master written.")
# Preserve native sample rate; quantize only once to signed PCM24. No DSP/noise.
int24 = np.clip(np.rint(audio.astype(np.float64) * 8388608), -8388608, 8388607).astype(np.int32)
packed = np.column_stack((int24 & 255, (int24 >> 8) & 255, (int24 >> 16) & 255)).astype(np.uint8).tobytes()
with wave.open(str(MASTER), "wb") as wav:
    wav.setnchannels(1)
    wav.setsampwidth(3)
    wav.setframerate(sr)
    wav.writeframes(packed)
# Browser/editor convenience derivative of this master, never a second generation.
pcm16 = (int24 >> 8).astype("<i2")
with wave.open(str(OUT / "ch1-practice-dylan-candidate-pcm16.wav"), "wb") as wav:
    wav.setnchannels(1)
    wav.setsampwidth(2)
    wav.setframerate(sr)
    wav.writeframes(pcm16.tobytes())
ended = time.perf_counter()
metrics = {
    "status": "production-candidate-unreviewed",
    "human_listening_performed": False,
    "speech_content_verified": False,
    "model": "mlx-community/Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit",
    "revision": snapshot.name, "voice": "Dylan", "language": "auto",
    "seed": seed, "max_tokens": 1500, "instruct": None,
    "generation_requests": 1, "result_segments": len(results),
    "transcript_sha256": hashlib.sha256((OUT / "candidate-transcript.txt").read_bytes()).hexdigest(),
    "transcript": text,
    "master": MASTER.name, "master_sha256": hashlib.sha256(MASTER.read_bytes()).hexdigest(),
    "master_pcm_data_sha256": hashlib.sha256(packed).hexdigest(),
    "sample_rate": sr, "channels": 1, "bits_per_sample": 24,
    "frames": int(audio.size), "duration_seconds": audio.size / sr,
    "peak_dbfs": float(20 * np.log10(np.max(np.abs(audio)))),
    "rms_dbfs": float(20 * np.log10(np.sqrt(np.mean(audio.astype(np.float64) ** 2)))),
    "clipped_samples": int(np.count_nonzero(np.abs(audio) >= 1.0)),
    "load_seconds": loaded - started, "render_and_write_seconds": ended - loaded,
    "model_token_count": int(result.token_count),
    "model_reported_processing_seconds": float(result.processing_time_seconds),
    "model_reported_peak_memory_gb": float(result.peak_memory_usage),
    "mlx_peak_memory_bytes": int(mx.get_peak_memory()),
    "process_max_rss_bytes_macos": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
    "python": sys.version, "architecture": platform.machine(),
    "versions": {name: importlib.metadata.version(name) for name in ["mlx-audio", "mlx", "mlx-metal", "transformers", "huggingface-hub", "numpy"]},
    "missing": ["reviewed English approval", "human listening and per-word timing", "same-source half-cough/throat-clear", "verified breathing", "real microphone noise"],
    "command": ".tools/ch1-voice/venv/bin/python scripts/voice-production/render_candidate.py",
}
(OUT / "generation-metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(metrics, ensure_ascii=False, indent=2), flush=True)
