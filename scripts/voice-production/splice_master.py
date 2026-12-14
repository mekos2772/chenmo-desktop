"""Assemble only byte-exact master intervals from an explicit edit list.
No new samples, silence, actors, fades, stretching, or synthesis are inserted.
The JSON contains source, output and clips[{label,start_frame,end_frame}].
"""
import argparse
import hashlib
import json
from pathlib import Path
import wave

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("edit_list", type=Path)
args = parser.parse_args()
plan_path = args.edit_list.resolve()
plan = json.loads(plan_path.read_text())
source = (plan_path.parent / plan["source"]).resolve()
output = (plan_path.parent / plan["output"]).resolve()
if source == output or output.exists():
    parser.error("Output must be new and must not overwrite the master.")
source_sha256 = hashlib.sha256(source.read_bytes()).hexdigest()
if plan.get("source_sha256") != source_sha256:
    parser.error("Edit list must identify this exact source master SHA-256.")
with wave.open(str(source), "rb") as wav:
    params = wav.getparams()
    frame_bytes = params.nchannels * params.sampwidth
    master_pcm = wav.readframes(params.nframes)
parts, timeline, target_cursor = [], [], 0
if not plan.get("clips"):
    parser.error("No reviewed source intervals supplied.")
for clip in plan["clips"]:
    start, end = clip.get("start_frame"), clip.get("end_frame")
    if not isinstance(start, int) or not isinstance(end, int) or not 0 <= start < end <= params.nframes:
        parser.error("Missing or invalid frame interval for %s; review the unique master first." % clip.get("label", "unlabelled"))
    part = master_pcm[start * frame_bytes : end * frame_bytes]
    parts.append(part)
    timeline.append({
        "label": clip.get("label", "unreviewed source interval"),
        "source_start_frame": start, "source_end_frame_exclusive": end,
        "target_start_frame": target_cursor, "target_end_frame_exclusive": target_cursor + end - start,
        "pcm_sha256": hashlib.sha256(part).hexdigest(),
    })
    target_cursor += end - start
assembled = b"".join(parts)
with wave.open(str(output), "wb") as wav:
    wav.setparams(params)
    wav.writeframes(assembled)
with wave.open(str(output), "rb") as wav:
    assert wav.readframes(wav.getnframes()) == assembled
proof = {
    "status": "candidate-only-unreviewed", "human_listening_performed": False,
    "source": str(source), "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
    "output": str(output), "output_sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
    "sample_rate": params.framerate, "frames": target_cursor, "duration_seconds": target_cursor / params.framerate,
    "clips": timeline, "byte_exact_to_master_intervals": True, "added_samples": 0, "dsp_applied": False,
}
output.with_suffix(".splice-provenance.json").write_text(json.dumps(proof, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(proof, ensure_ascii=False, indent=2))
