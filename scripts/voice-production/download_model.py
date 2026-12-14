"""Download exactly one pinned, public production model; no game dependency."""
from pathlib import Path
import hashlib
import json
import os

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / ".tools/ch1-voice"
os.environ["HF_HOME"] = str(TOOL / "hf-home")
os.environ["HF_HUB_CACHE"] = str(TOOL / "hf-cache")
os.environ["HF_TOKEN_PATH"] = str(TOOL / "no-token")
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["HF_HUB_DISABLE_XET"] = "1"
os.environ["XDG_CACHE_HOME"] = str(TOOL / "cache")

from huggingface_hub import snapshot_download

REPO = "mlx-community/Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit"
REVISION = "049ef77fe8816b536193c0c25f9a214d17921282"
snapshot = Path(snapshot_download(
    repo_id=REPO, revision=REVISION, cache_dir=str(TOOL / "hf-cache"),
    token=False, max_workers=2,
    allow_patterns=["*.json", "*.txt", "*.safetensors", "README.md", "speech_tokenizer/*"],
))
(TOOL / "snapshot-path.txt").write_text(str(snapshot) + "\n")
files = []
for path in sorted(snapshot.rglob("*")):
    if not path.is_file():
        continue
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(8 * 1024 * 1024):
            digest.update(block)
    files.append({"path": str(path.relative_to(snapshot)), "bytes": path.stat().st_size, "sha256": digest.hexdigest()})
record = {"repo": REPO, "revision": REVISION, "bytes": sum(f["bytes"] for f in files), "files": files}
record_path = ROOT / "assets/source/voice/download-verification.json"
record_path.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
print(json.dumps({"snapshot": str(snapshot), "bytes": record["bytes"], "file_count": len(files)}, indent=2))
