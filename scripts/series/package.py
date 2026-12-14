"""Build a clean local play copy from production files, without browser data."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

root = Path(__file__).resolve().parents[2]
share = root / 'scripts/series/share'
parser = argparse.ArgumentParser()
parser.add_argument('name', type=Path, help='New ZIP path under artifacts')
args = parser.parse_args()
dest = args.name.resolve()
if dest.suffix != '.zip' or root / 'artifacts' not in dest.parents:
    parser.error('Please specify a new .zip under artifacts')
dest.parent.mkdir(parents=True, exist_ok=True)
build = root / 'dist'
files = {p.name:p for p in (share / name for name in ('launch.py', 'play.command', 'play.bat', '开始前请读.txt'))}
files['九章通关指引.md'] = root / 'docs/九章通关指引.md'
for f in sorted(build.rglob('*')):
    if f.is_symlink() or build not in f.resolve().parents:
        raise ValueError(f)
    if not f.is_file() or f.name in {'.DS_Store','SOURCES.md'}:
        continue
    if f.suffix not in {'.html','.js','.css','.cur','.ttf','.svg','.mp3','.wav','.txt','.jpg','.png','.json'}:
        raise ValueError(f)
    files['game/'+f.relative_to(build).as_posix()] = f
assert 'game/index.html' in files and 'game/assets/series/photos/original.jpg' in files
prefix='windows.old/'
with ZipFile(dest,'x') as out:
    for name,path in files.items():
        meta=ZipInfo(prefix+name,(2026,6,9,18,10,0))
        meta.create_system=3
        meta.external_attr=(0o100755 if name.endswith('.command') else 0o100644)<<16
        payload=path.read_bytes()
        if name.endswith('.bat'):
            payload=payload.replace(b'\r\n',b'\n').replace(b'\n',b'\r\n')
        out.writestr(meta,payload,compress_type=ZIP_STORED if path.suffix in {'.png','.jpg','.mp3'} else ZIP_DEFLATED)
with ZipFile(dest) as check:
    assert check.testzip() is None
    assert len(check.namelist())==len(files)
    for name,path in files.items():
        if name.startswith('game/'):
            assert check.read(prefix+name)==path.read_bytes(), name
print(f'{len(files)} files, {dest.stat().st_size} bytes, SHA-256 {sha256(dest.read_bytes()).hexdigest()}')
