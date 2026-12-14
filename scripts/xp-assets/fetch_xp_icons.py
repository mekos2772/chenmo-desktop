"""Parallel downloader for authentic Windows XP icons (bartekl1/WindowsResources via jsDelivr).

Only fetches publicly hosted icon files for local fidelity reference; every source URL and
SHA-256 is recorded so the manifest can cite provenance honestly.
"""
from __future__ import annotations

import hashlib
import json
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/source/themes/xp/raw/xp-icons"
INDEX_URL = "https://raw.githubusercontent.com/limehawk/windows-icon-archive/main/index.html"
UA = {"User-Agent": "windows-old-xp-asset-builder"}
WORKERS = 32


def http_get(url: str, timeout: int = 40) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return response.read()


def collect_targets() -> list[dict]:
    html = http_get(INDEX_URL, timeout=120).decode("utf-8", errors="replace")
    start = html.find('id="winxp"')
    end = html.find('id="winvista"')
    if start < 0 or end < 0:
        raise SystemExit("XP section not found in archive index")
    cells = re.findall(
        r'data-url="([^"]+)" data-fname="([^"]+)" data-dll="([^"]+)"', html[start:end]
    )
    targets = []
    seen = set()
    for url, fname, dll in cells:
        key = (dll, fname)
        if key in seen:
            continue
        seen.add(key)
        targets.append({"url": url, "fname": fname, "dll": dll})
    return targets


def fetch_one(item: dict) -> dict:
    dest_dir = OUT / item["dll"]
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / item["fname"]
    if dest.exists() and dest.stat().st_size > 0:
        data = dest.read_bytes()
        return {**item, "status": "cached", "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest()}
    try:
        data = http_get(item["url"])
    except Exception as error:  # noqa: BLE001 - report and continue
        return {**item, "status": "failed", "error": type(error).__name__}
    dest.write_bytes(data)
    return {**item, "status": "downloaded", "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest()}


def main() -> None:
    targets = collect_targets()
    print(f"targets: {len(targets)}", flush=True)
    results: list[dict] = []
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = [pool.submit(fetch_one, item) for item in targets]
        for done, future in enumerate(as_completed(futures), 1):
            results.append(future.result())
            if done % 50 == 0 or done == len(futures):
                print(f"  progress {done}/{len(futures)}", flush=True)
    failed = [r for r in results if r["status"] == "failed"]
    print(f"done: {len(results) - len(failed)} ok, {len(failed)} failed", flush=True)
    for item in failed[:10]:
        print("  failed:", item["fname"], item.get("error"), flush=True)
    (OUT / "index.json").write_text(
        json.dumps(sorted(results, key=lambda r: (r["dll"], r["fname"])), indent=1),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
