"""Downscale authentic Windows XP 1024px icons into runtime PNG sizes.

Sources: bartekl1/WindowsResources (mirrored by limehawk/windows-icon-archive), downloaded by
fetch_xp_icons.py. Every runtime icon keeps a recorded source name + SHA-256 so the manifest can
cite provenance instead of claiming the art is original.
"""
from __future__ import annotations

import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets/source/themes/xp/raw/xp-icons/XP"
OUT = ROOT / "public/assets/themes/xp/icons"
OUT.mkdir(parents=True, exist_ok=True)

SIZES = (16, 32, 48)

# runtime-name -> authentic XP source icon
ICON_MAP: dict[str, str] = {
    # Shell / desktop
    "computer": "MyComputer",
    "documents": "MyDocuments",
    "pictures": "MyPictures",
    "music": "MyMusic",
    "recycle": "RecycleBin(empty)",
    "recycle-full": "RecycleBin(full)",
    "folder": "FolderClosed",
    "folder-open": "FolderOpened",
    "drive": "LocalDisk",
    "network": "MyNetworkPlaces",
    "network-connection": "NetworkConnection",
    "network-disconnect": "DisconnectNetworkDrive",
    "control-panel": "ControlPanel",
    "printers": "PrintersandFaxes",
    "search": "Search",
    "help": "HelpandSupport",
    "run": "Run",
    # Applications
    "notepad": "Notepad",
    "minesweeper": "Minesweeper",
    "wmp": "WindowsMediaPlayer10",
    "wmp9": "WindowsMediaPlayer9",
    "viewer": "WindowsPictureandFaxViewer",
    "messenger": "MSNMessenger",
    "ie": "InternetExplorer6",
    "explorer": "Explorer",
    "record": "Record",
    "audio-cd": "AudioCD",
    "mp3": "MP3player",
    "task-manager": "TaskManager",
    "regedit": "RegistryEditor",
    "cmd": "CommandPrompt",
    "wordpad": "Wordpad",
    "paint": "Paint",
    "calculator": "Calculator",
    # Files
    "text-file": "GenericTextDocument",
    "doc-file": "GenericDocument",
    "image-file": "JPG",
    "txt-file": "TXT",
    # Dialogs / actions
    "dialog-question": "Question",
    "dialog-information": "Information",
    "dialog-warning": "Alert",
    "delete": "Delete",
    "copy": "Copy",
    "paste": "Paste",
    "undo": "Undo",
    "redo": "Redo",
    "properties": "Properties",
    # Power / session
    "logoff": "Logout",
    "shutdown": "Power",
    "standby": "Standby",
    "restart": "Restart",
    # Tray
    "volume": "Volume",
    "volume-level": "VolumeLevel",
}


def convert(entry: tuple[str, str]) -> dict | None:
    runtime_name, source_name = entry
    source = SRC / f"{source_name}.png"
    if not source.is_file():
        return {"name": runtime_name, "source": source_name, "status": "missing-source"}
    with Image.open(source) as image:
        rgba = image.convert("RGBA")
        for size in SIZES:
            target = OUT / (f"{runtime_name}.png" if size == 32 else f"{runtime_name}-{size}.png")
            resized = rgba.resize((size, size), Image.Resampling.LANCZOS)
            resized.save(target, format="PNG", optimize=True)
    return {
        "name": runtime_name,
        "source": source_name,
        "sourceSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
        "status": "ready",
    }


def main() -> None:
    for stale in OUT.glob("*.png"):
        stale.unlink()
    results: list[dict] = []
    with ThreadPoolExecutor(max_workers=16) as pool:
        for result in pool.map(convert, ICON_MAP.items()):
            if result:
                results.append(result)
    missing = [r for r in results if r["status"] != "ready"]
    print(f"converted {len(results) - len(missing)}/{len(results)} icons -> {OUT}")
    for item in missing:
        print("  missing:", item["name"], item["source"])
    (ROOT / "assets/source/themes/xp/ICON-MAP.json").write_text(
        json.dumps(sorted(results, key=lambda r: r["name"]), ensure_ascii=False, indent=1),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
