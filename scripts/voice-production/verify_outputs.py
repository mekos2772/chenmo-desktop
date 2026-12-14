"""Verify model checksums, WAV decoding, derived PCM, and actual source cuts."""
from pathlib import Path
import hashlib
import json
import subprocess
import wave

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/source/voice"
metadata = json.loads((OUT / "model-snapshot-metadata.json").read_text())
download = json.loads((OUT / "download-verification.json").read_text())
by_name = {item["path"]: item for item in download["files"]}
assert download["revision"] == metadata["sha"]
model_checks = []
for expected in metadata["siblings"]:
    if "lfs" not in expected:
        continue
    actual = by_name[expected["rfilename"]]
    assert actual["bytes"] == expected["lfs"]["size"]
    assert actual["sha256"] == expected["lfs"]["sha256"]
    model_checks.append({"path": expected["rfilename"], "sha256_matches_hub": True})
master = OUT / "ch1-practice-dylan-candidate-master.wav"
with wave.open(str(master), "rb") as wav:
    master_params = wav.getparams()
    master_pcm = wav.readframes(wav.getnframes())
assert master_params.sampwidth == 3
metrics = json.loads((OUT / "generation-metrics.json").read_text())
assert hashlib.sha256(master.read_bytes()).hexdigest() == metrics["master_sha256"]
assert master_params.nframes == metrics["frames"]
assert master_params.framerate == metrics["sample_rate"]
files = []
for path in sorted(OUT.glob("*.wav")):
    with wave.open(str(path), "rb") as wav:
        params = wav.getparams()
        pcm = wav.readframes(params.nframes)
    assert params.nframes > 0
    assert len(pcm) == params.nframes * params.nchannels * params.sampwidth
    assert any(pcm)
    decoded = subprocess.run(["/opt/homebrew/bin/ffmpeg", "-hide_banner", "-v", "error", "-i", str(path), "-f", "null", "-"], check=True, capture_output=True)
    assert not decoded.stderr
    files.append({"path": path.name, "bytes": path.stat().st_size, "frames": params.nframes, "sample_rate": params.framerate, "bits_per_sample": params.sampwidth * 8, "duration_seconds": params.nframes / params.framerate, "ffmpeg_full_decode_ok": True, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
proofs = []
for path in OUT.glob("*.provenance.json"):
    proof = json.loads(path.read_text())
    target = Path(proof["output"])
    assert Path(proof["source"]) == master
    start, end = proof["source_start_frame"], proof["source_end_frame_exclusive"]
    width = master_params.sampwidth * master_params.nchannels
    with wave.open(str(target), "rb") as wav:
        cut_pcm = wav.readframes(wav.getnframes())
    assert cut_pcm == master_pcm[start * width : end * width]
    assert hashlib.sha256(cut_pcm).hexdigest() == proof["copied_pcm_sha256"]
    proofs.append({"path": target.name, "start_frame": start, "end_frame_exclusive": end, "byte_exact_to_unique_master": True})
derivative = OUT / "ch1-practice-dylan-candidate-pcm16.wav"
with wave.open(str(derivative), "rb") as wav:
    derivative_pcm = wav.readframes(wav.getnframes())
# The native PCM24 -> PCM16 conversion drops only the least significant byte.
assert derivative_pcm == bytes(v for i, v in enumerate(master_pcm) if i % 3 != 0)
report = {"status": "technical-validation-only", "human_listening_performed": False, "word_boundary_verification": "pending-human-review", "model_weight_checksums": model_checks, "pcm16_is_master_derivative": True, "wav_files": files, "source_cuts": proofs}
(OUT / "technical-verification.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(report, ensure_ascii=False, indent=2))
