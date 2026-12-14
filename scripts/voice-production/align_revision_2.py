"""At most two offline, unprompted ASR checks; raw estimates are not splice boundaries."""
from pathlib import Path
import hashlib
import importlib.metadata
import json
import os
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/source/voice/revision-2"
TOOLS = ROOT / ".tools/ch1-alignment"
MODEL_REVISION = "ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66"
MODEL_DIR = TOOLS / "hub/models--Systran--faster-whisper-base/snapshots" / MODEL_REVISION
EXPECTED_MODEL_SHA = "d01c3014881c9c6f3133c182f3d2887eb6ca1c789a7538c5c007196857a0a6a9"
SOURCE = OUT / "ch1-practice-dylan-revision-2-master.wav"
RESULT = OUT / "machine-transcription.json"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def save_json(name, data):
    with (OUT / name).open("x", encoding="utf-8") as stream:
        json.dump(data, stream, ensure_ascii=False, indent=2)
        stream.write("\n")


for filename in ["asr-attempt.json", RESULT.name, "asr-first-eight-forced-zh.json",
                 "asr-full-auto.json", "raw-transcripts.txt"]:
    if (OUT / filename).exists():
        raise SystemExit(f"ASR already started or exists: {filename}; refusing additional calls.")
if not SOURCE.is_file() or not MODEL_DIR.is_dir():
    raise SystemExit("Revision-2 source or cached ASR snapshot missing; no downloads permitted.")
metrics = json.loads((OUT / "generation-metrics.json").read_text())
source_sha = sha(SOURCE)
if source_sha != metrics["master_sha256"] or metrics["generation_requests"] != 1:
    raise SystemExit("Source hash/request count mismatch; no ASR performed.")
model_sha = sha(MODEL_DIR / "model.bin")
if model_sha != EXPECTED_MODEL_SHA:
    raise SystemExit("Cached ASR model hash mismatch; no downloads/retries permitted.")
for key, value in {
    "HF_HOME": str(OUT / "runtime-cache/asr-hf-home"),
    "HF_HUB_CACHE": str(TOOLS / "hub"),
    "HF_TOKEN_PATH": str(OUT / "runtime-cache/no-token"),
    "HF_TOKEN": "", "HUGGING_FACE_HUB_TOKEN": "",
    "HF_HUB_DISABLE_TELEMETRY": "1", "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
    "HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_HUB_DISABLE_XET": "1",
    "XDG_CACHE_HOME": str(OUT / "runtime-cache"),
    "TOKENIZERS_PARALLELISM": "false", "PYTHONDONTWRITEBYTECODE": "1",
    "OMP_NUM_THREADS": "4",
}.items():
    os.environ[key] = value

import av
import numpy as np
from faster_whisper import WhisperModel

started = time.monotonic()
container = av.open(str(SOURCE))
resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
parts = []
for frame in container.decode(audio=0):
    parts.extend(item.to_ndarray().reshape(-1) for item in resampler.resample(frame))
parts.extend(item.to_ndarray().reshape(-1) for item in resampler.resample(None))
container.close()
audio = np.concatenate(parts).astype(np.float32) / 32768.0
model = WhisperModel(str(MODEL_DIR), device="cpu", compute_type="int8",
    cpu_threads=4, num_workers=1, local_files_only=True)
params = {"beam_size": 5, "temperature": 0, "word_timestamps": True,
    "condition_on_previous_text": False, "vad_filter": False, "initial_prompt": None,
    "prefix": None, "hotwords": None}
request_plan = [
    {"label": "first-eight-seconds-forced-zh-no-prompt", "language": "zh", "start": 0, "end": 8},
    {"label": "full-auto-no-prompt", "language": None, "start": 0, "end": len(audio) / 16000},
]
# Exclusive attempt marker prevents rerunning either pass after a partial failure.
save_json("asr-attempt.json", {"maximum_transcribe_calls": 2, "automatic_retry_allowed": False,
    "source_sha256": source_sha, "plan": request_plan, "parameters": params,
    "model": "Systran/faster-whisper-base", "revision": MODEL_REVISION,
    "model_sha256": model_sha, "offline": True, "downloads": 0,
    "source_text_given_to_recognizer": False})


def transcribe(plan, samples):
    begin = time.monotonic()
    print(f"Starting {plan['label']}; no prompt or reference transcript.", flush=True)
    segments, info = model.transcribe(samples, language=plan["language"], **params)
    rows = []
    for segment in segments:
        rows.append({"id": segment.id, "seek": segment.seek,
            "start": segment.start, "end": segment.end, "text": segment.text,
            "tokens": segment.tokens, "temperature": segment.temperature,
            "avg_logprob": segment.avg_logprob, "no_speech_prob": segment.no_speech_prob,
            "compression_ratio": segment.compression_ratio,
            "words": [{"start": word.start, "end": word.end, "word": word.word,
                "probability": word.probability} for word in segment.words or []]})
    return {"label": plan["label"], "requested_language": plan["language"],
        "input_start_seconds": plan["start"], "input_end_seconds": plan["end"],
        "language": info.language, "language_probability": info.language_probability,
        "language_probability_interpretation": ("Forced-language library value; not evidence of speech correctness."
            if plan["language"] else "Model language-detection estimate for this full input."),
        "all_language_probabilities": info.all_language_probs,
        "duration": info.duration, "duration_after_vad": info.duration_after_vad,
        "raw_transcript": "".join(row["text"] for row in rows), "segments": rows,
        "timestamp_status": "Raw small-model estimates only; not approved word or splice boundaries.",
        "elapsed_seconds": time.monotonic() - begin}


runs = []
for plan, samples, filename in [
    (request_plan[0], audio[:8 * 16000], "asr-first-eight-forced-zh.json"),
    (request_plan[1], audio, "asr-full-auto.json"),
]:
    run = transcribe(plan, samples)
    save_json(filename, run)
    runs.append(run)
    print(json.dumps({"label": run["label"], "raw_transcript": run["raw_transcript"],
        "language": run["language"], "language_probability": run["language_probability"],
        "elapsed_seconds": run["elapsed_seconds"]}, ensure_ascii=False), flush=True)

protected_unchanged = all(sha(ROOT / path) == digest
    for path, digest in metrics["protected_input_sha256"].items())
result = {"status": "machine-transcription-not-human-listening", "human_listening_performed": False,
    "source": str(SOURCE.relative_to(ROOT)), "source_sha256": source_sha,
    "source_unchanged_after_asr": sha(SOURCE) == source_sha,
    "protected_old_inputs_unchanged": protected_unchanged,
    "model": "Systran/faster-whisper-base", "revision": MODEL_REVISION,
    "model_sha256": model_sha, "license": "MIT",
    "offline": True, "downloads": 0, "transcribe_calls": len(runs),
    "parameters": params, "source_text_given_to_recognizer": False,
    "asr_input": {"sample_rate": 16000, "channels": 1, "source_decode": "PyAV s16 mono resample",
        "samples": len(audio), "sha256_of_float32_samples": hashlib.sha256(audio.tobytes()).hexdigest()},
    "versions": {name: importlib.metadata.version(name) for name in
        ["faster-whisper", "ctranslate2", "huggingface-hub", "av", "numpy"]},
    "python": sys.version, "align_script_sha256": sha(Path(__file__)),
    "elapsed_seconds": time.monotonic() - started, "runs": runs,
    "limitations": ["No prompt, reference transcript, prefix or hotwords given to ASR.",
        "Raw word/segment times and probabilities are approximate model estimates, not reviewed boundaries.",
        "Forced zh language_probability is not a confidence that the words are correct.",
        "Same-source half-cough/throat-clear, breathing and microphone noise remain missing/unverified.",
        "No human listening, performance, age or cross-language timbre review has been performed."]}
save_json(RESULT.name, result)
with (OUT / "raw-transcripts.txt").open("x", encoding="utf-8") as stream:
    for run in runs:
        stream.write(run["label"] + "\n" + run["raw_transcript"] + "\n\n")
print(json.dumps({"result": str(RESULT.relative_to(ROOT)), "transcribe_calls": len(runs),
    "source_unchanged": result["source_unchanged_after_asr"], "old_inputs_unchanged": protected_unchanged,
    "elapsed_seconds": result["elapsed_seconds"]}, ensure_ascii=False), flush=True)
if not result["source_unchanged_after_asr"] or not protected_unchanged:
    raise SystemExit("Protected source changed during ASR; investigate without another TTS/ASR pass.")
