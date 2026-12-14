
from pathlib import Path

p = Path('src/styles.css')
css = p.read_text()

# --- Authentic XP drive capacity bar (segmented blue gradient, like Explorer) ---
old = """.drive-label progress {
  width: 100%;
  height: 10px;
  accent-color: #2f72d4;
}"""
new = """.drive-label progress {
  width: 100%;
  height: 11px;
  appearance: none;
  border: 1px solid #7f9db9;
  background: #ffffff;
  border-radius: 0;
}

.drive-label progress::-webkit-progress-bar {
  background: #ffffff;
  border: 0;
}

.drive-label progress::-webkit-progress-value {
  background-image: linear-gradient(180deg, #c6e7ff 0%, #79bdf6 18%, #2f8ade 55%, #1c66c4 100%);
  border-right: 1px solid #0f4c9c;
}

.drive-label progress::-moz-progress-bar {
  background-image: linear-gradient(180deg, #c6e7ff 0%, #79bdf6 18%, #2f8ade 55%, #1c66c4 100%);
}"""
assert old in css, 'progress block missing'
css = css.replace(old, new)

# --- WMP: real WMP9 dark-blue metallic skin colours ---
old_brand = """.wmp-app {
  background: linear-gradient(180deg, #c9d6e6 0%, #9ab2cf 100%);
}"""
new_brand = """.wmp-app {
  background: linear-gradient(180deg, #b9c9dd 0%, #8fa6c2 55%, #7d93b0 100%);
}"""
assert old_brand in css
css = css.replace(old_brand, new_brand)

old_tabs = """.wmp-tabs {
  display: flex;
  gap: 3px;
  padding: 4px 8px 0;
  background: linear-gradient(180deg, #b8cae0, #9db4d0);
  border-bottom: 1px solid #6b85a8;
}"""
new_tabs = """.wmp-tabs {
  display: flex;
  gap: 2px;
  padding: 5px 8px 0;
  background: linear-gradient(180deg, #a8bbd2 0%, #8ba3c0 100%);
  border-bottom: 1px solid #5c7899;
}"""
assert old_tabs in css
css = css.replace(old_tabs, new_tabs)

old_tab = """.wmp-tab {
  padding: 3px 12px;
  border-radius: 4px 4px 0 0;
  font-size: 11px;
  color: #1a375c;
  background: linear-gradient(180deg, #dce6f2, #b8cae0);
  border: 1px solid #7c97ba;
  border-bottom: 0;
}

.wmp-tab.active {
  background: linear-gradient(180deg, #ffffff, #dce9f9);
  font-weight: 700;
  color: #0b2c5c;
}"""
new_tab = """.wmp-tab {
  padding: 3px 13px;
  border-radius: 4px 4px 0 0;
  font-size: 11px;
  color: #16325a;
  background: linear-gradient(180deg, #cfdcec 0%, #a9bdd4 100%);
  border: 1px solid #6b86a8;
  border-bottom: 0;
}

.wmp-tab.active {
  background: linear-gradient(180deg, #ffffff 0%, #e2edfb 100%);
  font-weight: 700;
  color: #0a2a58;
  border-color: #4f6d92;
}"""
assert old_tab in css
css = css.replace(old_tab, new_tab)

old_viz = """.wmp-visualizer {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px;
  background: radial-gradient(circle at 50% 42%, #133c78 0%, #071833 58%, #030a17 100%);
  color: #cde8ff;
}"""
new_viz = """.wmp-visualizer {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px;
  background:
    radial-gradient(circle at 50% 40%, rgba(38, 92, 168, 0.55) 0%, transparent 62%),
    linear-gradient(180deg, #0a1c38 0%, #050d1c 55%, #01050b 100%);
  color: #cde8ff;
}"""
assert old_viz in css
css = css.replace(old_viz, new_viz)

old_deck = """.wmp-deck {
  padding: 6px 10px 8px;
  background: linear-gradient(180deg, #dce6f2 0%, #b5c7de 45%, #97aecb 100%);
  border-top: 1px solid #f0f6ff;
}"""
new_deck = """.wmp-deck {
  padding: 6px 10px 8px;
  background: linear-gradient(180deg, #e3ecf7 0%, #b9cbe1 42%, #8ea6c4 100%);
  border-top: 1px solid #f4f9ff;
}"""
assert old_deck in css
css = css.replace(old_deck, new_deck)

# --- Desktop icon selection: authentic translucent blue label highlight only ---
old_sel = """.desktop-icon.selected .desktop-glyph {
  filter: drop-shadow(0 0 0 #316ac5) brightness(0.82) sepia(0.35) hue-rotate(185deg) saturate(2.4);
}

.desktop-icon.selected > span:last-child {
  background: #316ac5;
  color: #fff;
  text-shadow: none;
  outline: 1px dotted #d7e8ff;
  padding: 0 3px;
  border-radius: 1px;
}"""
new_sel = """.desktop-icon.selected .desktop-glyph {
  filter: drop-shadow(0 0 1px rgba(0, 40, 120, 0.9)) brightness(0.72) saturate(1.5);
}

.desktop-icon.selected > span:last-child {
  background: #0a246a;
  color: #fff;
  text-shadow: none;
  outline: 1px dotted #ffffff;
  outline-offset: -1px;
  padding: 0 2px;
  border-radius: 0;
}"""
assert old_sel in css
css = css.replace(old_sel, new_sel)

p.write_text(css)
print('css refined:', len(css), 'bytes')
