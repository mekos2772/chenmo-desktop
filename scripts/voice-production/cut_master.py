"""Copy exact PCM frames from an existing master and record provenance.

Example: python cut_master.py MASTER.wav OUTPUT.wav --start 0 --end 4.0
Frame boundaries take priority over seconds when --start-frame/--end-frame are used.
This script never synthesizes audio or guesses which word is in an interval.
"""
import argparse
import hashlib
import json
from pathlib import Path
import wave

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--start", type=float, default=0.0)
parser.add_argument("--end", type=float)
parser.add_argument("--start-frame", type=int)
parser.add_argument("--end-frame", type=int)
parser.add_argument("--label", default="unreviewed source interval")
args = parser.parse_args()
source, output = args.source.resolve(), args.output.resolve()
if source == output or output.exists():
    parser.error("Output must be new and must not overwrite the master.")
with wave.open(str(source), "rb") as wav:
    params = wav.getparams()
    rate = wav.getframerate()
    start = args.start_frame if args.start_frame is not None else round(args.start * rate)
    end = args.end_frame if args.end_frame is not None else (round(args.end * rate) if args.end is not None else params.nframes)
    if not (0 <= start < end <= params.nframes):
        parser.error("Source interval is outside the master.")
    wav.setpos(start)
    raw = wav.readframes(end - start)
with wave.open(str(output), "wb") as wav:
    wav.setparams(params)
    wav.writeframes(raw)
with wave.open(str(output), "rb") as wav:
    copied = wav.readframes(wav.getnframes())
assert copied == raw
proof = {
    "status": "technical-crop-only-unreviewed", "human_listening_performed": False,
    "source": str(source), "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
    "source_start_frame": start, "source_end_frame_exclusive": end,
    "source_start_seconds": start / rate, "source_end_seconds": end / rate,
    "target_start_frame": 0, "target_end_frame_exclusive": end - start,
    "sample_rate": rate, "channels": params.nchannels, "sample_width_bytes": params.sampwidth,
    "label": args.label, "duration_seconds": (end - start) / rate,
    "copied_pcm_sha256": hashlib.sha256(raw).hexdigest(),
    "output": str(output), "output_sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
    "byte_exact_to_master_interval": copied == raw, "dsp_applied": False,
}
output.with_suffix(".provenance.json").write_text(json.dumps(proof, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(proof, ensure_ascii=False, indent=2))
