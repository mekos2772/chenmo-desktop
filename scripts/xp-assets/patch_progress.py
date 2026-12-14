from pathlib import Path

p = Path('PROGRESS.md')
text = p.read_text()
lines = text.split('\n')
lines[2] = ('更新：2026-12-11（R6 完成）。已把 Windows XP 图标、壁纸、扫雷切图、系统音效、Luna 控件全部替换为原版素材，'
            '并据此重做桌面/开始菜单/任务栏/窗口/我的电脑/资源管理器/录音机/WMP/扫雷/OO；CH1 剧情与交互未改动。'
            '37 条 E2E、58 项单测、类型、Lint、资产检查与构建全部通过；仍缺原版光标集，且原版素材仅限内部原型使用。')
text = '\n'.join(lines)

section = [
  '## R6：原版 Windows XP 素材替换',
  '',
  '- **图标**：抓取 limehawk/windows-icon-archive 的 Windows XP 分区（794 项，含 238 个 shell32.dll 图标与具名图标），脚本 [fetch_xp_icons.py](<scripts/xp-assets/fetch_xp_icons.py>) 用 32 线程并发下载（786 成功 / 8 个 404 与本作用例无关）；[build_xp_icon_set.py](<scripts/xp-assets/build_xp_icon_set.py>) 把原版 1024×1024 图标 LANCZOS 缩放成 16/32/48 px 共 159 个运行文件。逐项来源与 SHA-256 见 [ICON-MAP.json](<assets/source/themes/xp/ICON-MAP.json>)、[EXTRA-ICONS.json](<assets/source/themes/xp/EXTRA-ICONS.json>)。原来的手绘 SVG 图标全部删除。',
  '- **壁纸**：改用原版 800×600 Bliss.bmp（bartekl1/windows-ui-assets）无损转高质量 JPEG，未重绘、未使用生成图。',
  '- **扫雷**：28 张 winmine.exe 原始切图（笑脸/死亡/胜利/旗/雷/1–8/LED 数码管），16×16 像素网格 + image-rendering: pixelated，取代原先的 CSS 方块。',
  '- **系统音效**：接入原版关机、警告、回收站、提示、错误、气泡 6 个 WAV，新增 [xpSystemSounds.ts](<src/engine/xpSystemSounds.ts>) 走统一 ui 总线；关机黑屏时播放原版关机音，文件进回收站时播放回收站音。',
  '- **UI 控件**：Luna 标题栏/任务栏/开始菜单/对话框渐变按原版实测色值重写；窗口按钮改用原版径向渐变（蓝底 + 红底）；滚动条箭头、复选框勾选等取自 MIT 许可的 XP.css；进度条改为原版分段蓝色渐变。',
  '- **OO 客户端**：不再使用任何真实厂商商标图形，改为自绘矢量企鹅标识（桌面图标、聊天窗口头部、OO 秀面板统一）。',
  '- 完整来源与许可记录：[assets/source/themes/xp/SOURCES.md](<assets/source/themes/xp/SOURCES.md>)。**这些是 Microsoft 版权素材，当前仅内部原型使用，公开发行前必须取得授权或替换。**',
  '',
  '## 仍未完成',
  '',
  '- 原版光标集（184 个 .cur/.ani）尚未转换接入，浏览器仍用系统指针。',
  '- 原版登录/注销音效文件已下载但未接入流程。',
  '- 全部素材仍需真人通玩、听辨与画面终审。',
  '',
]
block = '\n'.join(section)

marker = '## 下一步'
idx = text.find(marker)
assert idx > 0, 'next-step section missing'
text = text[:idx] + block + '\n' + text[idx:]
p.write_text(text)
print('PROGRESS.md updated')
