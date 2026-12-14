# XP 媒体应用原版资源（2026-12-12）

本轮清除图片查看器、录音机和 Windows Media Player 中的手绘 SVG 工具按钮，运行时只加载静态 PNG。提取过程中没有执行 EXE、加载 Windows DLL 或运行 skin 内脚本。所有 Windows 图像版权仍属于 Microsoft；这些提取图用于本项目内部原型，不因镜像仓库许可证而变为可自由发行素材。

逐文件机器记录为 [manifest.json](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/media-original/manifest.json>)：每个 PNG 都有输入文件路径、输入 SHA-256、PE resource type/id/language、原 resource 字节数及 SHA-256、裁切/透明色/像素拼接方式、输出尺寸、输出 SHA-256。静态提取器保留于 [build_media_assets.py](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/media-source/build_media_assets.py>)，可用带 Pillow 的 Python 从仓库根目录运行；没有新增依赖。

## 图片和传真查看器

- 输入是 Windows XP SP3 `shimgvw.dll`，FileVersion `6.0.2900.5512`，438,272 字节；SHA-256 `ea31795afdf5032c80cbbadebd81133e6c0a8aad5a7601a9c23deb53c0e3915b`。
- 来源为 [MSDN XP Professional SP3 x86 VL ISO 镜像](https://archive.org/download/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974_202206/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974.iso) 内 `I386/SHIMGVW.DL_`；静态 CAB 解压。ISO 目录、HTTP Range 和压缩输入哈希见 [extraction-log.json](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/extraction-log.json>)。该条目 offset `342839296`、159,754 字节、压缩 SHA-256 `64547b64118820ead2d33ff4c083b5957c3984cc84b9f18e8aef115dd4efa43d`。
- 使用 `RT_BITMAP/105/1033`，432×16、32bpp 原工具条。按 BGRA bottom-up 解码并保留原透明通道，再按16像素原格裁切：上一张0、下一张1、放大2、缩小3、最佳匹配5、顺时针旋转11。没有放大、重绘、改色或镜像箭头。
- [ImageViewer.tsx](</Users/pepo/Desktop/windows.old/src/apps/ImageViewer.tsx>) 保留现有切图、缩放、旋转和最佳匹配行为、工具栏 role 与所有可访问名称。只接入已有可工作的六种操作，没有添加未实现的原工具。

## 录音机

- 输入是 Windows XP SP3 `sndrec32.exe`，FileVersion `5.1.2600.5512`，131,584 字节；SHA-256 `a6f625c636025c3c15a117e8c5e85e05671d5a433ba56827221351f908a44007`。
- 直接取得 [MNLierman/Classic-Windows-Apps 原件](https://raw.githubusercontent.com/MNLierman/Classic-Windows-Apps/main/sndrec32.exe)。另从上述 XP SP3 ISO 内 `I386/SNDREC32.EX_` 解出同一文件，SHA-256 完全一致；交叉验证见 [extraction-log.json](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/extraction-log.json>)。
- 使用 `RT_BITMAP/501/1033`，125×17、4bpp、五个25像素原格。前四格依次为跳到开头、跳到结尾、播放、停止。`#c0c0c0` 原 COLOR_BTNFACE 遮罩转为透明；像素按原尺寸输出。
- [SoundRecorder.tsx](</Users/pepo/Desktop/windows.old/src/apps/SoundRecorder.tsx>) 的“保存”和“另存为…”继续调用真实 VFS 操作，以文字按钮表示。原录音机没有保存工具图，未伪造或借用其它程序图标。第五格“录音”没有后端能力，因此不加入可点占位。
- 四种 transport 和保存按钮采用共享 `.xp-button` 原 Luna 皮肤；播放位置采用共享原 Luna trackbar。PCM 解码、绿色实时波形 canvas、实际变速/反向、WAV 导出和字幕逻辑均保留。

## Windows Media Player 9 Series

- 来源：[WMP 9 Series `MPSetupXP.exe` 镜像](https://am.net/lib/TOOLS/Microsoft/MPlayer/9.0/MPSetupXP.exe)，10,135,688 字节；SHA-256 `0aed8d93a2e4f56934b3c1797dff9144eaceab9e9207148d73d08ed1ba29ce7b`。[Microsoft 文档](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wmp/redistributing-windows-media-player-9) 确认该文件名是用于 XP 的 WMP 9 安装包。
- 文件仅作字节数据读取，在 offset `60328` 处取 `MSCF` CAB（10,067,061 字节），再用系统 `bsdtar` 静态解出 `wmploc.DLL`。没有执行安装程序。
- 本轮实际采用同包 `wmploc.DLL` 主界面资源，不混用现代仿制品或其它播放器。输入2,940,928字节；SHA-256 `2812113a436c3081f6a082bc6a511221e9ce9fde5859c27bbf820147921d8b0e`。
- `RT_TEXT/MAINAPPSKIN.WSZ/1033` 内可读的资源引用与动作名称用于核对图像意义：1952/1958/1998/1953为79像素底板，1959为侧栏；1869是 transport 命中映射，1873正常/1871悬停/1872按下/1870禁用；2140正常/2141悬停/2142按下/2143禁用为暂停；1881是 seek 条，1882/1884/1883为滑块；1895音量条，1885/1887/1886音量滑块；1986/1984/1983为左侧 task 单元正常/悬停/按下。
- 标准动作绑定由原命中映射核对：绿 play、红 stop、青 previous、蓝 next、黄 mute。图形按原尺寸裁切，`#ff00ff` 原透明色转为 alpha。正常、悬停、按下、禁用分别使用真实状态图，不通过 CSS 画三角或给原图滤色。
- 底板适配明确不是“完整未改 skin”：左板裁取1952的 `[0,0,258,79]`，去掉不支持的随机按钮基座；原倒放基座以1958的 `[0,18,34,34]` 原平坦 seek 面贴到 `[8,18]`；右板只取1953的 `[48,0,57,79]`，去掉不支持的换肤/颜色基座。所有额外输入resource hash及paste坐标均写入 manifest 的 `derivation.composition`，未新画像素。
- [WindowsMediaPlayer.tsx](</Users/pepo/Desktop/windows.old/src/apps/WindowsMediaPlayer.tsx>) 播放/暂停在原36×36槽位切换 DOM button 的 `hidden`；`播放`/`暂停` 的可访问名称保留。增加与原 mute 图对应的真实 `audio.muted`，`aria-label="静音"`、`aria-pressed` 随状态变化。进度、音量、曲目切换、自然续播、音频总线和曲目署名仍使用现有行为。
- 左侧和银色底板用真实主界面原图；本地媒体库、播放列表、中文标题与授权署名仍由可交互 DOM 布局显示，不用整张截图覆盖。

## 原应用图标帧

- 主代理追加要求将媒体应用图标也从原 PE 导出，替换此前 archive 1024 图的缩小版本。本轮输出 `recorder-app-{16,32,48}.png`、`wmp-app-{16,32,48}.png`、`viewer-app-{16,32,48}.png`，所有 resource/group 及输入输出哈希都在同一 manifest。
- 录音机取 `sndrec32.exe` 的 `RT_GROUP_ICON/10/1033`；WMP 取同 CAB 静态解出的 `wmplayer.exe` 的 `RT_GROUP_ICON/IDR_MAINFRAME/1033`。按 group 目录选择每个尺寸的32bpp `RT_ICON`，手动 BGRA 解码原 alpha，避免图像库默认选中低色深的第一帧。三种尺寸均为原生16/32/48像素，无缩放。
- 图片查看器应用使用 `shimgvw.dll` 的 `RT_GROUP_ICON/1/1033` 原 landscape 图。它原生只有16/32帧；48输出明确是原32帧放到48透明画布中心，manifest 中 `frameSize:32`、`padTo:[48,48]`、`paste:[8,8]`，没有虚构48帧或插值放大。

## 运行与证据边界

- [运行目录](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/media-original/>) 只有65个 PNG 和一份 manifest；EXE、CAB、DLL、原始 DIB、skin 定义和解码核对图全部在 [静态来源证据目录](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/media-source/>) 或 xp-reference 的只读输入目录。
- [XpMediaAssets.tsx](</Users/pepo/Desktop/windows.old/src/components/XpMediaAssets.tsx>) 为三应用提供无 SVG 的原尺寸 PNG DOM，按钮事件仍在应用组件上。
- 可视样式见 [media.css](</Users/pepo/Desktop/windows.old/src/themes/xp/media.css>) 和 [daily-apps.css 的图片部分](</Users/pepo/Desktop/windows.old/src/themes/xp/daily-apps.css#L55>)。本任务没有修改 QQ 部分、App 或其它主题模块。
- 团队独立验证者已自行从 PE 和 CAB 复核最终65个 PNG，按 manifest 的 resource/group、BGRA alpha、crop、附加resource/paste和透明画布记录逐像素核对全部通过；其中 `wmplayer.exe` 也从同一原 CAB 独立读取并确认字节一致。
- 本范围 TypeScript 构建和四个 TSX 的 ESLint 均通过。现有预览内实测 WMP 播放/暂停/静音、录音机6.8秒PCM播放和图片查看器放大/旋转/最佳匹配；三应用无 SVG、原 PNG 加载完成且无内容溢出。最终浏览器整机回归由主代理统一执行。
