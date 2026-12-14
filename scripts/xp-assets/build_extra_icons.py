"""Fetch the small extra XP UI bitmaps (nav arrows, flags, start button) that are not part of the
named icon archive, then emit them at 16/32/48 px next to the main icon set."""
from __future__ import annotations

import hashlib
import json
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "assets/source/themes/xp/raw/extra"
OUT = ROOT / "public/assets/themes/xp/icons"
RAW.mkdir(parents=True, exist_ok=True)

WINXP_RAW = "https://raw.githubusercontent.com/ShizukuIchi/winXP/master/src/assets"
UA = {"User-Agent": "windows-old-xp-asset-builder"}

EXTRAS = {
    "nav-back": "windowsIcons/back.png",
    "nav-forward": "windowsIcons/forward.png",
    "nav-up": "windowsIcons/up.png",
    "nav-go": "windowsIcons/290.png",
    "xp-flag": "windowsIcons/windows.png",
    "start-btn": "windowsIcons/start.png",
    "all-programs": "windowsIcons/all-programs.ico",
    "user-avatar": "windowsIcons/user.png",
    "card-dropdown": "windowsIcons/dropdown.png",
    "card-pullup": "windowsIcons/pullup.png",
    "error": "windowsIcons/897(32x32).png",
}


def fetch(name: str, remote: str) -> Path:
    dest = RAW / (name + Path(remote).suffix)
    if dest.exists() and dest.stat().st_size:
        return dest
    url = f"{WINXP_RAW}/{urllib.parse.quote(remote)}"
    request = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(request, timeout=30) as response:
        dest.write_bytes(response.read())
    return dest


def main() -> None:
    report = []
    for name, remote in EXTRAS.items():
        path = fetch(name, remote)
        with Image.open(path) as image:
            rgba = image.convert("RGBA")
            if name == "start-btn":
                rgba = rgba.crop(rgba.getbbox() or (0, 0, rgba.width, rgba.height))
            for size in (16, 32, 48):
                target = OUT / (f"{name}.png" if size == 32 else f"{name}-{size}.png")
                if name == "start-btn":
                    # keep native aspect for the wordmark
                    ratio = rgba.width / rgba.height
                    scaled = rgba.resize((max(1, round(size * ratio)), size), Image.Resampling.LANCZOS)
                else:
                    scaled = rgba.resize((size, size), Image.Resampling.LANCZOS)
                scaled.save(target, format="PNG", optimize=True)
        report.append({"name": name, "source": remote, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
    (ROOT / "assets/source/themes/xp/EXTRA-ICONS.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print(f"extras ready: {len(report)}")


if __name__ == "__main__":
    main()
