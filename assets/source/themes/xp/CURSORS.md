# Windows XP 光标来源与核验 · 2026-12-12

本轮光标沿用项目已有壁纸与系统声音的可信上游：[bartekl1/windows-ui-assets](https://github.com/bartekl1/windows-ui-assets)。固定提交为 `21970f48b8f66b4d44742cb30388c1454512d681`，读取 [Windows XP 光标目录](https://github.com/bartekl1/windows-ui-assets/tree/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP)。没有下载或运行安装包、脚本、可执行程序，也没有新增依赖。参考项目保持只读。

上游 [README](https://github.com/bartekl1/windows-ui-assets/blob/21970f48b8f66b4d44742cb30388c1454512d681/README.md) 声明素材来自官方 ISO 或虚拟机系统，光标提取路径为 `%WINDIR%\Cursors`。上游是非官方归档；本项目没有取得 Microsoft 商业许可。光标原图归 Microsoft 所有，仓库 Markdown 的 MIT 许可不覆盖 Windows 图形素材，公开发行仍须获授权或替换。

## 文件与热点

运行文件位于 [光标目录](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/cursors/>)，均逐字节保存上游 `.cur`，没有重绘、缩放或改写热点。每份下载先核对 Git blob SHA-1 与上游 API 列表，再计算 SHA-256；解析 `ICONDIR` / `ICONDIRENTRY` / `BITMAPINFOHEADER`，核对 reserved=0、type=2、count=1、32×32 尺寸、热点在边界内、数据 offset/length 正确、DIB 高度为64（图像与 AND mask各32行）。

| 用途 | 原文件（固定提交） | 热点 x,y | 字节 | 位深 | SHA-256 |
|---|---|---|---:|---:|---|
| 默认白箭头 | [3dwarro.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/3dwarro.cur) | 0,0 | 766 | 4 | `5ff62017503a86cda48bd913414cc6ccab10049e473e0624614295fa96ad083e` |
| 黑箭头（保留原版备选） | [arrow_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/arrow_r.cur) | 0,0 | 326 | 1 | `78662de2c7f376b04bb8c6d54561a5e9e09747f0fc014049404d5bb13e69ee31` |
| 文本选择 I-beam | [beam_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/beam_r.cur) | 15,16 | 326 | 1 | `ed3f346a39cc0b0a5ede7fab7ba494b279b4c80b4058dea2afb403d426e58e20` |
| 等待（箭头加沙漏） | [wait_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/wait_r.cur) | 0,0 | 326 | 1 | `baae22e5002a8929957a0066e7f164be42def7d2ebce899159cec5201ee88b9a` |
| 帮助 | [help_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/help_r.cur) | 5,7 | 326 | 1 | `7e3a0566bcf7932327bd3df4ff73567b1a22a0b5fbf266fc1178546cb4666c2c` |
| 移动 | [move_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/move_r.cur) | 15,16 | 326 | 1 | `46e15ff0a970e76f9ecb4990b1997da79a69a40d6e64f5c5b52c2ab0259e624e` |
| 东北／西南缩放 NESW | [size1_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/size1_r.cur) | 16,16 | 326 | 1 | `11038dfee8152e12ecc40abb85582647401da975a78031c060d50c72a0d634bf` |
| 西北／东南缩放 NWSE | [size2_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/size2_r.cur) | 16,16 | 326 | 1 | `b520a84f8ec9ee50975766fc8f9ae7ab28acf586c865925872b28815f0361ae0` |
| 水平缩放 EW | [size3_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/size3_r.cur) | 16,16 | 326 | 1 | `b70ff2b94bb5301fe6a86ff487dd2a51da3b2e259949162cbee875915994d3ab` |
| 垂直缩放 NS | [size4_r.cur](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Cursors/Windows%20XP/size4_r.cur) | 15,16 | 326 | 1 | `26e3b4db5aed6b90429291af883a6f90b7957a3b29701d336039758306679b1f` |

已逐项解码查看轮廓和方向；特别注意 `size1` 是 NESW，`size2` 才是 NWSE，不能按名称猜测。1位 CUR 同时有 XOR / AND 掩码，浏览器直接载入原 CUR，未转 PNG，保留原生透明／反色语义。默认选用白色 `3dwarro.cur`，保留黑色 `arrow_r.cur` 作为来源可查的备选。等待使用静态箭头沙漏，未声称实现 ANI 动画。

[基础光标解码图](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/cursors/preview.png>) 与 [箭头变体检查图](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/cursors/variants-preview.png>) 仅供工程目检，不作为运行光标。

## CSS 接入

[desktop-settings.css](</Users/pepo/Desktop/windows.old/src/themes/xp/desktop-settings.css>) 随 [控制面板组件](</Users/pepo/Desktop/windows.old/src/apps/XpControlPanel.tsx>) import，对 `.xp-stage` 及其后代统一使用原版箭头；文本输入、正在拖动的标题栏、窗口右下角缩放柄有对应 CUR。可通过 `.xp-cursor-text` / `.xp-cursor-move` / `.xp-cursor-help` / `.xp-cursor-wait` / `.xp-cursor-nwse` / `.xp-cursor-nesw` / `.xp-cursor-ew` / `.xp-cursor-ns` 或 `data-cursor` 使用同一套指针。`aria-busy="true"` 和文件加载层自动显示等待指针。每项均给出浏览器标准 fallback。

光标尺寸由浏览器按宿主设备像素绘制，CSS transform 不缩放原生鼠标指针；本轮不注入假鼠标图层。实际硬件指针需要在交互时查看，普通 Playwright 页面截图不包含硬件光标，不能把截图当作光标渲染证据。
