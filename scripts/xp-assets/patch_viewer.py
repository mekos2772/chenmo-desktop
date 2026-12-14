from pathlib import Path

p = Path('src/apps/ImageViewer.tsx')
src = p.read_text()
old = '<img src={source} alt={fileName}'
new = '<img className="image-photo" src={source} alt={fileName}'
assert old in src, 'viewer img not found'
p.write_text(src.replace(old, new))

for name in ['tests/e2e/photos.spec.ts', 'tests/e2e/story-rules.spec.ts']:
    q = Path(name)
    text = q.read_text()
    patched = text.replace("viewer.locator('img')", "viewer.locator('.image-canvas img')")
    q.write_text(patched)
    print(name, 'patched:', patched != text)
