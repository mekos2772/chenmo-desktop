"""One offline, unchanged bilingual Dylan candidate; never retry or overwrite."""
from pathlib import Path
import hashlib
import importlib.metadata
import inspect
import json
import os
import platform
import resource
import shutil
import subprocess
import sys
import time
import wave

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / ".tools/ch1-voice"
OUT = ROOT / "assets/source/voice/revision-2"
VOICE_ROOT = OUT.parent
SNAPSHOT = TOOL / "hf-cache/models--mlx-community--Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit/snapshots/049ef77fe8816b536193c0c25f9a214d17921282"
MASTER = OUT / "ch1-practice-dylan-revision-2-master.wav"
DERIVATIVE = OUT / "ch1-practice-dylan-revision-2-pcm16.wav"
SEED = 20260602
TEMPERATURE = 0.5
LANG_CODE = "chinese"
MAX_TOKENS = 1500


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def save_json(name, value):
    with (OUT / name).open("x", encoding="utf-8") as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write("\n")


OUT.mkdir(parents=True, exist_ok=True)
for filename in ["generation-attempt.json", "generation-metrics.json", "api-check.json",
                 "candidate-transcript.txt", MASTER.name, DERIVATIVE.name, "technical-verification.json"]:
    if (OUT / filename).exists():
        raise SystemExit(f"Revision-2 already started or exists: {filename}; refusing to retry/overwrite.")

# All caches for this run stay inside the only authorized asset output directory.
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

source_transcript = VOICE_ROOT / "candidate-transcript.txt"
raw_transcript = source_transcript.read_bytes()
text = raw_transcript.decode("utf-8").strip()
if not text.startswith("麦克风插在这儿吗？……应该能录上吧。 ") or "\n" in text:
    raise SystemExit("Unexpected original transcript; no generation performed.")
if not SNAPSHOT.is_dir():
    raise SystemExit("Required pinned local snapshot is missing; no downloads permitted.")
old_master = VOICE_ROOT / "ch1-practice-dylan-candidate-master.wav"
old_master_sha = "7ed2c337421c340b35e5c2ca2ee8991232995ae3f447dc3a234cee289e667442"
if sha(old_master) != old_master_sha:
    raise SystemExit("Old master changed; no generation performed.")
protected_paths = [source_transcript, old_master,
    VOICE_ROOT / "ch1-practice-dylan-candidate-pcm16.wav",
    VOICE_ROOT / "SOURCE-NOTES.md", VOICE_ROOT / "generation-metrics.json",
    VOICE_ROOT / "alignment/RESULTS.md", VOICE_ROOT / "alignment/machine-transcription.json",
    ROOT / "scripts/voice-production/render_candidate.py",
    ROOT / "scripts/voice-production/align_candidate.py"]
protected = {str(path.relative_to(ROOT)): sha(path) for path in protected_paths}

import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model

started = time.perf_counter()
model = load_model(str(SNAPSHOT))
loaded = time.perf_counter()
if model.speech_tokenizer is None or model.tokenizer is None:
    raise SystemExit("Model tokenizer/decoder failed to load; no request performed.")
if LANG_CODE not in model.get_supported_languages() or "dylan" not in model.get_supported_speakers():
    raise SystemExit("Requested language or voice not supported by the installed model.")
config = json.loads((SNAPSHOT / "config.json").read_text())
checkpoint_options = json.loads((SNAPSHOT / "generation_config.json").read_text())
talker = config["talker_config"]
language_map = talker["codec_language_id"]
dialect = talker["spk_is_dialect"]["dylan"]
if dialect != "beijing_dialect" or language_map["chinese"] != 2055 or language_map[dialect] != 2074:
    raise SystemExit("Unexpected dialect mapping; stop before generation.")
implementation = Path(inspect.getsourcefile(type(model)))
options = model._resolve_generation_options(TEMPERATURE, MAX_TOKENS, None, None, None)
api_check = {
    "installed_implementation": str(implementation.relative_to(ROOT)),
    "installed_implementation_sha256": sha(implementation),
    "generate_signature": str(inspect.signature(model.generate)),
    "supported_lang_code_values": model.get_supported_languages(),
    "supported_speakers": model.get_supported_speakers(),
    "requested_lang_code": LANG_CODE, "requested_language_id_before_override": 2055,
    "dylan_speaker_id": talker["spk_id"]["dylan"], "dylan_dialect": dialect,
    "effective_codec_language_id": language_map[dialect],
    "previous_auto_effective_codec_language_id": language_map[dialect],
    "language_only_change_is_effective": False,
    "meaningful_change": "Sampling temperature lowered from checkpoint/old default 0.9 to explicit 0.5; same text, voice, seed and unmodified Dylan dialect override.",
    "source_evidence_lines": {"generate_lang_code": 1164, "documented_values": 1196,
        "dialect_override": [430, 439], "custom_voice_route": [1254, 1266],
        "0_6B_no_instruction_control": [2173, 2175]},
    "checkpoint_generation_config": checkpoint_options, "resolved_generation_options": options,
    "offline": True, "downloads": 0, "credential_reads_requested": False,
}
save_json("api-check.json", api_check)
with (OUT / "candidate-transcript.txt").open("xb") as stream:
    stream.write(raw_transcript)
# This exclusive marker is written before the only model.generate call.
save_json("generation-attempt.json", {"generation_requests_authorized": 1,
    "generation_requests_started": 1, "automatic_retry_allowed": False,
    "source_transcript_sha256": sha(source_transcript),
    "voice": "Dylan", "lang_code": LANG_CODE, "temperature": TEMPERATURE,
    "seed": SEED, "max_tokens": MAX_TOKENS, "protected_input_sha256": protected})
mx.random.seed(SEED)
print("Loaded pinned local model. One complete bilingual Dylan request; chinese, temperature=0.5.", flush=True)
results = list(model.generate(text=text, voice="Dylan", lang_code=LANG_CODE,
    temperature=TEMPERATURE, max_tokens=MAX_TOKENS, stream=False, verbose=False))
if len(results) != 1:
    raise SystemExit(f"Expected one complete result, received {len(results)}. Do not repeat TTS.")
result = results[0]
audio = np.asarray(result.audio, dtype=np.float32).reshape(-1)
sr = int(result.sample_rate)
if audio.size == 0 or not np.isfinite(audio).all() or np.max(np.abs(audio)) >= 1.0:
    raise SystemExit("Invalid/clipped generated waveform; do not repeat TTS.")
# Preserve native rate and raw waveform timing. No padding, normalization, noise or splicing.
int24 = np.clip(np.rint(audio.astype(np.float64) * 8388608), -8388608, 8388607).astype(np.int32)
packed = np.column_stack((int24 & 255, (int24 >> 8) & 255, (int24 >> 16) & 255)).astype(np.uint8).tobytes()
pcm16 = (int24 >> 8).astype("<i2")
for path, width, data in [(MASTER, 3, packed), (DERIVATIVE, 2, pcm16.tobytes())]:
    with path.open("xb") as output:
        with wave.open(output, "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(width)
            wav.setframerate(sr)
            wav.writeframes(data)
ended = time.perf_counter()
metrics = {
    "status": "production-candidate-unreviewed", "human_listening_performed": False,
    "speech_content_verified": False, "model": "mlx-community/Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit",
    "revision": SNAPSHOT.name, "voice": "Dylan", "lang_code": LANG_CODE,
    "effective_codec_language_id": language_map[dialect], "seed": SEED,
    "temperature": TEMPERATURE, "max_tokens": MAX_TOKENS, "instruct": None,
    "resolved_generation_options": options, "generation_requests": 1, "result_segments": 1,
    "transcript": text, "transcript_sha256": sha(source_transcript),
    "copied_transcript_sha256": sha(OUT / "candidate-transcript.txt"),
    "master": MASTER.name, "master_sha256": sha(MASTER),
    "master_pcm_data_sha256": hashlib.sha256(packed).hexdigest(),
    "pcm16": DERIVATIVE.name, "pcm16_sha256": sha(DERIVATIVE),
    "pcm16_pcm_data_sha256": hashlib.sha256(pcm16.tobytes()).hexdigest(),
    "sample_rate": sr, "channels": 1, "bits_per_sample": 24,
    "frames": int(audio.size), "duration_seconds": audio.size / sr,
    "peak_dbfs": float(20 * np.log10(np.max(np.abs(audio)))),
    "rms_dbfs": float(20 * np.log10(np.sqrt(np.mean(audio.astype(np.float64) ** 2)))),
    "clipped_samples": int(np.count_nonzero(np.abs(audio) >= 1.0)),
    "load_seconds": loaded - started, "render_and_write_seconds": ended - loaded,
    "model_token_count": int(result.token_count),
    "model_reported_processing_seconds": float(result.processing_time_seconds),
    "mlx_peak_memory_bytes": int(mx.get_peak_memory()),
    "process_max_rss_bytes_macos": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
    "python": sys.version, "architecture": platform.machine(),
    "versions": {name: importlib.metadata.version(name) for name in
        ["mlx-audio", "mlx", "mlx-metal", "transformers", "huggingface-hub", "numpy"]},
    "protected_input_sha256": protected, "render_script_sha256": sha(Path(__file__)),
    "dsp_or_padding_or_splicing": False,
    "missing": ["approved English text", "human listening", "approved word boundaries",
        "same-source half-cough/throat-clear", "verified breathing", "real microphone noise"],
    "command": ".tools/ch1-voice/venv/bin/python -B scripts/voice-production/render_revision_2.py",
}
save_json("generation-metrics.json", metrics)
ffmpeg = shutil.which("ffmpeg")
checks = []
for path in [MASTER, DERIVATIVE]:
    with wave.open(str(path), "rb") as wav:
        checks.append({"file": path.name, "channels": wav.getnchannels(),
            "sample_rate": wav.getframerate(), "frames": wav.getnframes(),
            "bits_per_sample": wav.getsampwidth() * 8, "sha256": sha(path),
            "bytes": path.stat().st_size})
    if ffmpeg:
        decode = subprocess.run([ffmpeg, "-v", "error", "-i", str(path), "-f", "null", "-"],
            capture_output=True, text=True, check=False)
        checks[-1]["ffmpeg_decode_exit_code"] = decode.returncode
        checks[-1]["ffmpeg_decode_stderr"] = decode.stderr
    else:
        checks[-1]["ffmpeg_decode_exit_code"] = None
with wave.open(str(MASTER), "rb") as wav:
    master_bytes = np.frombuffer(wav.readframes(wav.getnframes()), dtype=np.uint8).reshape(-1, 3)
with wave.open(str(DERIVATIVE), "rb") as wav:
    derivative_bytes = np.frombuffer(wav.readframes(wav.getnframes()), dtype=np.uint8).reshape(-1, 2)
derived_exact = np.array_equal(master_bytes[:, 1:], derivative_bytes)
protected_unchanged = all(sha(ROOT / path) == digest for path, digest in protected.items())
verification = {"wav_checks": checks, "pcm16_exact_high_16_bits_of_pcm24": bool(derived_exact),
    "transcript_byte_identical": sha(OUT / "candidate-transcript.txt") == sha(source_transcript),
    "protected_inputs_unchanged": protected_unchanged, "ffmpeg": ffmpeg,
    "native_rate_preserved": sr == int(result.sample_rate), "padding_added_frames": 0,
    "independently_generated_words_or_nonverbal_audio": False, "human_listening_performed": False}
save_json("technical-verification.json", verification)
print(json.dumps({"master": MASTER.name, "duration_seconds": metrics["duration_seconds"],
    "master_sha256": metrics["master_sha256"], "pcm16_sha256": metrics["pcm16_sha256"],
    "load_seconds": metrics["load_seconds"], "render_and_write_seconds": metrics["render_and_write_seconds"],
    "verification": verification}, ensure_ascii=False, indent=2), flush=True)
if not derived_exact or not protected_unchanged or any(row["ffmpeg_decode_exit_code"] != 0 for row in checks):
    raise SystemExit("Technical validation failed; keep candidate and do not repeat TTS.")
