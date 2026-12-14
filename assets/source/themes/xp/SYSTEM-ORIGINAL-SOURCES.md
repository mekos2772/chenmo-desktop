# Windows XP 原版系统面板资源

本目录记录系统属性、显示属性和日期时间面板的原版资源。运行时只包含解码后的静态 PNG 和 JSON 清单；未执行、安装或挂载任何 EXE/CPL/DLL。没有用重新绘制的显示器、世界地图、Windows 标志或 CSS 彩虹条冒充原素材。

## 来源与校验

来源为 Microsoft Windows XP Professional SP3 x86 英文批量许可介质，卷标 `GRTMPVOL_EN`：

- ISO URL：<https://archive.org/download/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974_202206/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974.iso>
- 介质总大小 617,754,624 字节；Archive 元数据记录 SHA-1 `66ac289ae27724c5ae17139227cbe78c01eefe40`。本次只读取必要的 ISO 字节范围，并未下载、独立哈希整个 ISO；不把该元数据哈希称为本地完整校验。
- 范围读取与静态 CAB 解压记录：[`extraction-log.json`](../../../../artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/extraction-log.json)、[`extraction-settings-log.json`](../../../../artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/extraction-settings-log.json)。
- 以下实际提取文件均为 `5.1.2600.5512`；导出脚本在读取时验证完整文件 SHA-256。前三项还与 WinPCWare 页面所列该版本文件哈希交叉核对：[desk.cpl](https://www.winpcware.com/extension/extension/cpl/desk-cpl)、[timedate.cpl](https://www.winpcware.com/extension/extension/cpl/timedate-cpl)、[sysdm.cpl](https://www.winpcware.com/extension/extension/cpl/sysdm-cpl)。未下载验证码保护的第三方文件。

| 原文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `desk.cpl` | 135168 | `1fb5abae69103bf477f704189d75b0395f587234bfe94f9f79961d8fe2ce55ac` |
| `timedate.cpl` | 94208 | `ca5d2f90158313d7b827c88c0d950e95366ed2bccc5e0503268c12be8e5d48ce` |
| `sysdm.cpl` | 300544 | `99bd5757aa68b6513313d97b1bf61bcc6e44f7bfae63f375b2afa47a06038067` |
| `themeui.dll` | 385536 | `f377590227e3bfc356996524ae2ff99b3eceffbc163f6ad9503b8aad24aecdb3` |

完整每图来源、语言、资源 ID、原资源哈希、输出尺寸和哈希见运行时 [`manifest.json`](../../../../public/assets/themes/xp/system-original/manifest.json)。静态 PE 资源解析器为 [`extract_resources.py`](../../../../artifacts/xp-settings-original/extract_resources.py)，复现脚本为 [`build_runtime.py`](../../../../artifacts/xp-settings-original/build_runtime.py)。输出脚本只覆盖清单已登记且当前哈希仍匹配的文件，防止覆盖其他人的修改。

## 实际资源与像素处理

所有语言为 `1033`。BMP 资源原本是不含文件头的 DIB；解析器添加 BMP 头后用 Pillow 解码。没有对原图锐化、重画或 AI 补图。

| 运行时图像 | 原资源 | 处理 |
| --- | --- | --- |
| [`display-monitor-frame.png`](../../../../public/assets/themes/xp/system-original/display-monitor-frame.png) | `themeui.dll / RT_BITMAP / 126`，185×163 | 原生 `#ff00ff` 色键转透明；屏幕矩形 `[16,17,168,129)` 置透明，供当前桌面背景实时预览。保留全部边框、按钮、阴影像素。 |
| [`display-preview-taskbar.png`](../../../../public/assets/themes/xp/system-original/display-preview-taskbar.png) | 同上 | 原位无损裁切 `[16,121,168,129)`，152×8。 |
| [`display-colors-32bit.png`](../../../../public/assets/themes/xp/system-original/display-colors-32bit.png) | `themeui.dll / RT_BITMAP / 125`，288×32 | 原始调色板无损解码。布局按控件尺寸显示该原图。 |
| [`system-properties.png`](../../../../public/assets/themes/xp/system-original/system-properties.png) | `sysdm.cpl / RT_BITMAP / 1`，118×113 | 原角点/调色板背景色实际为 `#ff01ff`，精确匹配的3431像素转透明；其余像素不变。没有阈值抠图。 |
| [`time-zone-map.png`](../../../../public/assets/themes/xp/system-original/time-zone-map.png) | `timedate.cpl / RT_BITMAP / 50`，356×184，8bpp BI_RLE8 | 原像素索引包含时区而非最终显示颜色。照原 applet 显示语义，索引小于48的偶数及78/88显示为海洋 `(0,0,127)`，其余为陆地 `(0,127,0)`。保留原海岸线/索引，按GMT+08:00将列环绕移动100像素：`(338 + 480*356//1440)%356`。没有添加线条、城市标记或自行绘制大陆。 |
| `display-{16,32,48}.png` | `desk.cpl / RT_GROUP_ICON / 40` | 每个尺寸显式选择最高色深32bpp的原 `RT_ICON`；单帧 ICO 解码保留原 alpha/AND mask；不缩放。 |
| `date-time-{16,32,48}.png` | `timedate.cpl / RT_GROUP_ICON / 200` | 同上。 |
| `system-{16,32,48}.png` | `sysdm.cpl / RT_GROUP_ICON / 1` | 同上。 |

图标不能依赖 Pillow 对多帧 ICO 的自动选择：相同尺寸的4/8/32bpp条目存在时可能选择4bpp。脚本显式按尺寸筛选并取最高bpp，将所选 `RT_ICON` ID、色深、哈希额外登记为 `selectedIconResource`。

日期时间地图调色板和环绕行为通过原资源索引、原时区配置与原生实现参考核对。配置证据：[`HIVESFT.INF`](../../../../artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/HIVESFT.INF)，China Standard Time `MapID=-1,75`。原生地图逻辑的公开复现参考：[timezones.cpp](https://api.tangled.org/xrpc/org.tangled.temp.git.getBlob?repo=did%3Aplc%3A5gwuji3dk2c23sywdk2ee3hz&ref=bf5664585dd655ad14c117eb6ee5f8f6fa9fcbe0&path=src%2Fapp%2Ftimezones.cpp)。该公开实现不是 Microsoft 官方源码。

## 动态控件与原版 Luna

模拟时钟的原生控件名为 `ClockWndMain`，表盘和指针由 GDI 动态绘制，`timedate.cpl` 中没有可提取的静态 clock-face bitmap。因此实现保留动态 SVG，并按照原生方形青绿色小时刻度、凹陷分钟点、青绿色菱形时分针和黑色秒针复现，没有数字和圆形外框。它明确属于原生动态控件复现，不把 SVG 称为原版位图。参考：[xp-timedate-cpl-fix](https://raw.githubusercontent.com/ramensoftware/windhawk-mods/main/mods/xp-timedate-cpl-fix.wh.cpp)、[原生截图](https://raw.githubusercontent.com/aubymori/images/refs/heads/main/xp-timedate-cpl-fix/after.png)、[datetime.cpp](https://api.tangled.org/xrpc/org.tangled.temp.git.getBlob?repo=did%3Aplc%3A5gwuji3dk2c23sywdk2ee3hz&ref=bf5664585dd655ad14c117eb6ee5f8f6fa9fcbe0&path=src%2Fapp%2Feditor%2Fdatetime.cpp)。这些外部实现只用于核实绘制机制和形状，没有宣称属于官方源码。

显示属性的外观样例窗口、页签与系统面板页签使用 [`luna-original`](../../../../public/assets/themes/xp/luna-original/) 中的原版标题栏、关闭按钮、tab-item、tab-pane 等资源。来源和各状态裁切见 [`luna-original-manifest.json`](./luna-original-manifest.json)。预览中的桌面选择、图标显示开关、分辨率编号以及任务管理器的性能曲线继续由现有运行时数据驱动。

可见进程名称已从 `OO.exe` 更正为 `QQ.exe`；内部兼容标识 `ooRunning`、`oo-process` 和旧 process ID 保留。

## 权利说明

Windows XP 图形资源版权属于 Microsoft，原资源提取与静态转换不改变其权利归属。此记录用于内部原型的来源与可复现审查，不构成商业使用或再分发许可；没有为这些图像附加开源许可证。公开参考实现及其许可证与原版 Windows 图像分别记录，未混称同一来源。
