
from pathlib import Path

p = Path('src/App.tsx')
src = p.read_text()

# 1) import the XP system sound helper
old_import = "import { audioEngine } from './engine/audioEngine';"
new_import = "import { audioEngine } from './engine/audioEngine';\nimport { playXpSound, preloadXpSounds } from './engine/xpSystemSounds';"
assert old_import in src
src = src.replace(old_import, new_import, 1)

# 2) preload once the desktop starts
old_scene = "  const scene=soundscape.current;\n  void scene.start();"
new_scene = "  const scene=soundscape.current;\n  void scene.start();\n  preloadXpSounds();"
assert old_scene in src, 'soundscape start block not found'
src = src.replace(old_scene, new_scene, 1)

# 3) play the authentic XP shutdown chime as the screen goes dark
old_finish = "const finish=()=>{audioEngine.stopBus('hardware');"
new_finish = "const finish=()=>{void playXpSound('shutdown',0.5);audioEngine.stopBus('hardware');"
assert old_finish in src, 'shutdown finish block not found'
src = src.replace(old_finish, new_finish, 1)

# 4) recycle sound when a file is actually moved to the bin
old_del = "if(dialog.kind==='delete'&&accept){try{await deleteVfsFile(dialog.file.id);recordEvent('file.deleted','player',dialog.file.id,{fileName:dialog.file.name});}"
new_del = "if(dialog.kind==='delete'&&accept){try{await deleteVfsFile(dialog.file.id);void playXpSound('recycle',0.4);recordEvent('file.deleted','player',dialog.file.id,{fileName:dialog.file.name});}"
assert old_del in src, 'delete block not found'
src = src.replace(old_del, new_del, 1)

p.write_text(src)
print('App.tsx wired to authentic XP system sounds')
