# 五代桌面外壳复测

从项目根目录运行以下命令。预览使用项目已有的 Vite、Playwright 和本机 Google Chrome。

```sh
node scripts/series/shell/verify.mjs
```

脚本临时监听 `127.0.0.1:5191`，播放结束或检查失败后关闭 Chrome 与服务。它使用样例应用清单、实际剧情运行时和记事本组件，不读取玩家存档。截图和各代检查列表保存在 `artifacts/series-shell/`。

桌面样张以 `-desktop.png` 结尾，打开记事本的样张以 `-window.png` 结尾。XP、Win7、Win10、Win11 另存开始菜单。Win8.1 检查开始屏状态派发，实际打开平板电池面板，测试拔下与重新接通电源，并保存 `win8-battery.png`。当 `public/assets/series/photos/` 中的 `trip.jpg`、`sunset.jpg` 和 `campus.jpg` 都已生成时，脚本还会打开平板开始屏、保存 `win8-start.png` 并通过桌面磁贴返回。

验证包含桌面图标、单次移动回调、后台窗口切换和拖动、缩放后的坐标、改变窗口大小、最小化、最大化与还原、关闭、隐藏应用、网络与磁盘、通知、静音、日历以及锁定浮层。运行时钟按章节时标转换到中国标准时间，验证浏览器使用纽约时区。

局部类型和代码检查可单独执行。

```sh
node_modules/.bin/tsc --noEmit --strict --jsx react-jsx --module ESNext --target ES2022 --moduleResolution bundler --resolveJsonModule --noUnusedLocals --noUnusedParameters --skipLibCheck src/series/shell/*.tsx
node_modules/.bin/eslint src/series/shell/*.tsx scripts/series/shell/*.{tsx,mjs}
```

四张新版桌面壁纸已经随项目保存。需要重新绘制时运行 `node scripts/series/shell/wallpapers.mjs`。XP 继续使用项目自带的 Bliss 和 Luna 资源。
