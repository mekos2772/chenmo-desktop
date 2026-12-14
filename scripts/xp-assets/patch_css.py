
from pathlib import Path

p = Path('src/styles.css')
css = p.read_text()

old_start = """.start-button {
  height: 30px;
  min-width: 98px;
  padding: 0 16px 1px 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  font-style: italic;
  letter-spacing: 0.5px;
  border: 0;
  border-radius: 0 11px 11px 0;
  background: linear-gradient(
    180deg,
    #63b84c 0%,
    #92db7b 8%,
    #49a336 20%,
    #378d28 52%,
    #2c7b1e 86%,
    #236518 100%
  );
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.65),
    inset -2px 0 3px rgba(17, 68, 12, 0.55),
    1px 0 3px rgba(7, 30, 82, 0.65);
  text-shadow: 1px 1px 2px rgba(12, 48, 8, 0.85);
}

.start-button:hover {
  filter: brightness(1.07);
}

.start-button:active,
.start-button.open {
  background: linear-gradient(180deg, #2b6f1e 0%, #3d8e2d 45%, #2a6e1e 100%);
  box-shadow: inset 1px 2px 3px rgba(8, 35, 5, 0.65);
}

.start-flag-wrap {
  display: inline-flex;
  align-items: center;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.45));
}"""

new_start = """.start-button {
  height: 30px;
  min-width: 104px;
  padding: 0 16px 1px 9px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  font-style: italic;
  letter-spacing: 0.6px;
  border: 0;
  border-radius: 0 12px 12px 0;
  background-color: #3f8f2b;
  background-image: linear-gradient(
    180deg,
    #79c55c 0%,
    #9adf81 7%,
    #55a93c 20%,
    #3f8f2b 52%,
    #317820 86%,
    #265f18 100%
  );
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.6),
    inset -2px 0 3px rgba(15, 60, 10, 0.5),
    1px 0 3px rgba(7, 30, 82, 0.6);
  text-shadow: 1px 1px 2px rgba(12, 48, 8, 0.9);
}

.start-button:hover {
  filter: brightness(1.08);
}

.start-button:active,
.start-button.open {
  filter: brightness(0.86) saturate(1.1);
  box-shadow: inset 1px 2px 4px rgba(8, 35, 5, 0.7);
}

.start-flag-wrap {
  display: inline-flex;
  align-items: center;
  margin-top: 1px;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.5));
}

.start-flag-wrap .xp-icon {
  width: 20px;
  height: 20px;
}"""

assert old_start in css, 'start button block not found'
css = css.replace(old_start, new_start)

old_ctl = """  background: linear-gradient(135deg, #9ad1ff 0%, #3a84f0 32%, #1d64dc 62%, #114cb8 100%);
  box-shadow: inset 0 -1px 2px rgba(0, 22, 84, 0.55), 0 1px 1px rgba(0, 0, 0, 0.35);"""
new_ctl = """  background-image: radial-gradient(
    circle at 90% 90%,
    #0054e9 0%,
    #2263d5 55%,
    #4479e4 70%,
    #a3bbec 90%,
    #ffffff 100%
  );
  box-shadow: inset 0 -1px 2px 1px #4646ff;"""
assert old_ctl in css, 'window control gradient not found'
css = css.replace(old_ctl, new_ctl)

old_close = """  background: linear-gradient(135deg, #f9b29c 0%, #e75c3c 35%, #d63519 68%, #a61e0c 100%);
  font: 700 15px/1 Arial, sans-serif;
  text-shadow: 0 1px 1px rgba(80, 0, 0, 0.7);"""
new_close = """  background-image: radial-gradient(
    circle at 90% 90%,
    #d60000 0%,
    #e04a2a 45%,
    #f0795c 70%,
    #f9c0ad 90%,
    #ffffff 100%
  );
  box-shadow: inset 0 -1px 2px 1px #b33a1f;
  font: 700 14px/1 Tahoma, Arial, sans-serif;
  text-shadow: 0 1px 1px rgba(90, 8, 0, 0.8);"""
assert old_close in css, 'close button gradient not found'
css = css.replace(old_close, new_close)

old_glyph = """.win-btn-min span {
  position: absolute;
  left: 4px;
  bottom: 4px;
  width: 8px;
  height: 2.5px;
  background: #fff;
  box-shadow: 0 1px 0 rgba(0, 24, 78, 0.65);
}

.win-btn-max span {
  width: 10px;
  height: 9px;
  border: 1.5px solid #fff;
  border-top-width: 3px;
  box-shadow: 0 1px 0 rgba(0, 24, 78, 0.5);
}"""
new_glyph = """.win-btn-min span {
  position: absolute;
  left: 4px;
  top: 13px;
  width: 8px;
  height: 3px;
  background: #ffffff;
}

.win-btn-max span {
  position: absolute;
  left: 4px;
  top: 4px;
  width: 12px;
  height: 12px;
  box-shadow: inset 0 3px #ffffff, inset 0 0 0 1px #ffffff;
}"""
assert old_glyph in css, 'control glyph block not found'
css = css.replace(old_glyph, new_glyph)

css = css.replace("  background: #0054e3;", "  background: #0831d9;")

p.write_text(css)
print('styles patched, bytes:', len(css))
