# Windows XP 原版 Luna 与关机对话框素材

## 来源与静态提取

本目录的 `luna-original-manifest.json` 是逐运行文件的机器可读来源清单。运行目录为 `public/assets/themes/xp/luna-original/`，只包含应用实际引用的 PNG。PE、完整资源索引、原始主题 INI、未使用的资源条带和提取脚本保存在 `artifacts/xp-authentic-assets/luna-original-source/`，不随网页作为静态素材发布。

- 原安装介质：Windows XP Professional SP3 x86 Volume License English，ISO 卷标 `GRTMPVOL_EN`。
- 介质 URL：<https://archive.org/download/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974_202206/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974.iso>
- Archive 元数据给出的 ISO SHA-1：`66ac289ae27724c5ae17139227cbe78c01eefe40`。提取器使用 HTTP Range 静态读取目录和选定文件，未下载整个 ISO 重算此 SHA-1；因此这里将它明确标为介质元数据，而非本地整盘校验结果。
- 记录：`artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/extraction-log.json`、`extraction-chrome-log.json`。CAB/PE 只作为数据解析，从未运行安装器、DLL、EXE 或主题。

| 原介质文件 | 解压结果 | 字节数 | 已本地校验 SHA-256 |
| --- | --- | ---: | --- |
| `I386/LUNA.MS_` | `luna.msstyles` | 4,190,352 | `dd8e86e5a7c19ea9fe0e34992babefe592055d68eb8659763c8300558ca5dcb4` |
| `I386/MSGINA.DL_` | `msgina.dll` | 997,376 | `651b16027b4f4b0ed2f827e32b7e66188cdb023db8c7b1a9a1a44063fb35b9de` |

Luna 的原文件版本为 `1.0.0.1`，包含 558 个 `RT_BITMAP`、10 个 `TEXTFILE`（9 组字号/配色的 INI 与主题说明）。使用 `NORMALBLUE_INI` 的 Blue 96 DPI 状态图及原始 `SizingMargins`、`ImageCount`、`ImageLayout`、透明色参数。不是将网页 CSS 截图改称原版资源。

提取脚本：`artifacts/xp-authentic-assets/luna-original-source/extract-runtime.py`。原始 Luna 资源索引：同目录 `resource-index.json`；MSGINA 索引：`msgina/resource-index.json`。脚本使用 Python/Pillow 把资源解码为 PNG，无外部图片生成服务。

## 接入的资源族

| 运行文件前缀 | 原资源 | 用途 |
| --- | --- | --- |
| `frame-caption-*`、`frame-maximized-*` | `BLUE_FRAMECAPTION_BMP`、`BLUE_FRAMEMAXIMIZED_BMP` | 普通/最大化、活动/非活动标题 |
| `frame-left/right/bottom-*` | `BLUE_FRAMELEFT_BMP`、`BLUE_FRAMERIGHT_BMP`、`BLUE_FRAMEBOTTOM_BMP` | 窗口边框 |
| `caption-minimize/maximize/restore/close-*` | `BLUE_CAPTIONBUTTON_BMP` 或 `BLUE_CLOSEBUTTON_BMP`，配对应 `*GLYPH9_BMP` | 4 种命令 × 活动/非活动各 4 个状态 |
| `system-menu-*` | 对应 Luna `*GLYPH9_BMP` 第一状态 | 系统菜单字形；CSS mask 使用原像素轮廓并以原 GDI 菜单颜色着色 |
| `start-button-*`、`taskbar-*`、`task-button-*` | 原 `BLUE_STARTBUTTON_BMP`、任务栏/通知区/任务按钮/抓手资源 | 开始按钮、任务栏、任务按钮、托盘 |
| `start-*` | 原 `StartPanel`/`StartMenu` 各背景、头像边框、分隔线及箭头 | 开始菜单 |
| `push-button-*`、`combo-button-*`、`checkbox-*`、`radio-*` | 原按钮/组合框/13px 勾选框/13px 单选框 | 公共控件 |
| `tab-item-*`、`tab-pane`、`tab-body`、`group-box` | 原 `BLUE_TABITEM_BMP`、`TABPANEEDGE_BMP`、`TABBACKGROUND_BMP`、`GROUPBOX_BMP` | 原生属性页及分组框 |
| `slider-*` | 原 `TRACKBARDOWN13_BMP`、`TRACKBARVERTICAL_BMP`、`SLIDERTRACK_BMP` | 横/竖滑块及轨道 |
| `scroll-*`、`resize-grip` | 原 ScrollBar 箭头/字形/轨道/滑块/抓手与 `RESIZEGRIP2_BMP` | 滚动条、尺寸抓手 |
| `power-dialog-background` | MSGINA `RT_BITMAP/20142/1033`，313×198 | 整张原始关机对话框底图 |
| `power-dialog-flag` | MSGINA `RT_BITMAP/20143/1033`，48×40 | 关机对话框原 Windows 旗标 |
| `power-shutdown/standby/restart-*`、`power-disabled` | MSGINA `RT_BITMAP/20150/1033`，32×320 | 关闭/待机/重启各 normal/pressed/hover 与 disabled 原状态 |

字形、按钮状态和图片背景都来自原资源。可变窗口尺寸仅按 INI 原九宫格伸缩，字体、标题、菜单项、文件名和交互仍由 DOM 绘制。原 XP 主题自身指定为 `BorderFill` 的白色输入区、菜单高亮、对话框米色底色仍使用其原始纯色值；这些部位没有对应位图。

QQ 登录表单使用原生 Luna 标题（`.oo-client-login`）；QQ 登录进度、主面板、聊天框由 QQ 素材模块提供自己的原始皮肤。此文件不把 Luna 强套到 QQ 自有皮肤上。

系统菜单的还原/最小化/最大化/关闭使用原 Luna 字形。原 XP USER32 的可用静态位图经核查并没有对应的移动/大小菜单图；移动和大小行保留命令行为与文字，去除了旧 CSS 仿绘图形。没有把字体标记、光标位图或问号错误标成这些命令。

## 允许的像素操作

每个 manifest entry 包含 `runtimePath`、运行 PNG 的 `sha256`、`width/height`、`sourceFile`、`sourceSha256`、`sourceResource` 和 `sourceResources`（PE 原始 DIB offset/size/SHA-256）。`derivation` 精确记录以下操作：

1. 解码 PE 的 `RT_BITMAP` DIB；保留 32-bit BI_RGB 中原有 straight alpha。原始 BGRA 字节没有用默认 BMP 解码器丢掉 alpha。
2. 只对 INI 指定的透明 RGB 色键转为透明 alpha；原色值不重绘。
3. 依原条带的状态序号无缩放裁剪。窗口图 2 态、caption 8 态、push button 5 态、checkbox 12 态、radio 8 态、scroll arrow 16 态、scroll thumb/track 4 态、slider 5 态。MSGINA 电源按钮 10 态。
4. 将原独立 glyph 以整像素居中 alpha 合成到对应原按钮脸；caption 使用 9×9 原 glyph 以匹配当前 21px 控制钮，scroll arrow 使用 7×7，combo 使用其原 glyph。组合来源逐项列在 `sourceResources` 中。滚动条拇指的中心还按原 5px 九宫格边距裁剪，以让原抓手绘制在中心上层；`crop-ninegrid-center` 明确记录裁剪矩形。
5. 保存为无损 RGBA PNG；无 AI 生成、滤镜仿画或截图再加工。

CSS 的 `border-image` margin 顺序采用 top/right/bottom/left；manifest 的 `sizingMargins` 用原 INI left/right/top/bottom 命名。窗口 frame、按钮与菜单会随逻辑画布缩放，原 PNG 像素与来源保持不变。

## 已完成的局部验证

- 在现有 Vite 5173 上隔离挂载桌面窗口与公共控件，验证计算样式真实命中原 PNG（标题活动/非活动、关闭按钮、QQ 登录、开始按钮、任务按钮、checkbox、select、power）。0 页面错误。
- 眼检图：`artifacts/luna-original-shell-browser.png`、`artifacts/luna-original-controls-browser.png`、`artifacts/luna-original-scrollbars-browser.png`。它们是验证产物，不作为运行素材。原 SysMetrics 的滚动条宽高为 17px，实际浏览器内容区差值已核对为 17px。Playwright headless 默认隐藏滚动条；专项眼检用 `ignoreDefaultArgs: ['--hide-scrollbars']` 关闭这项截图环境行为。
- 最终 178 张 PNG 共 123,314 字节。每张都按运行 SHA-256 和源 PE SHA-256 本地核对，全部有实际 CSS 引用。
- 独立验证 agent 另写 PE 资源解析和 derivation 运算，没有调用本提取器；178 张图逐 RGBA 像素完全一致。记录：`artifacts/xp-authentic-assets/browser/luna-source-review.json`。
- TypeScript 增量检查通过；最终整机 Playwright 流程由主 agent 在其他素材模块集成后统一运行。

## 已拒绝的伪来源

早期 GitHub 镜像中的一个同名 `luna.msstyles`（1,377,280 字节，SHA-256 `fc76fbb00275ce12e433d10027a9b2b9a6e922afb9ab0113c2123bae012aeb85`）经静态检查是 Windows 7 的 Luna7 复刻，包含 `IMAGE` PNG、`VARIANT`、`CompositedWindow`、`Luna7 style`/`AveStyle.dll` 字符串，而非 XP 的 `RT_BITMAP`/`TEXTFILE` 资源。它没有进入生产素材和本清单。另一个同尺寸但 SHA-256 不同的 GitHub 镜像也没有使用；最终只使用已核对上述哈希的原 SP3 介质资源。
