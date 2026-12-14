# XP 与 QQ 原始素材来源

更新：2026-12-12，R9。当前软件界面采用从 Windows XP SP3 原安装介质与腾讯 QQ2008 官方安装包静态提取的原图、原生图标帧和字体。此前的 OO 自绘企鹅、CSS 皮肤、Unicode 软件图形与现代网页重制图标已退出当前软件界面的素材映射。内部 `oo` ID 保持兼容，可见品牌为 QQ。

## 当前素材集合

| 集合 | 数量 | 用途与逐文件记录 |
|---|---:|---|
| Luna | 178 PNG | 窗口、任务栏、开始菜单、控件、滚动条、关机对话框；[来源说明](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/LUNA-ORIGINAL-SOURCES.md>)、[原始清单](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/luna-original-manifest.json>) |
| Shell | 160 PNG | 桌面、文件、程序、导航、快捷方式叠层、资源管理器任务栏；[运行清单](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/shell-original/manifest.json>) |
| 媒体应用 | 65 PNG | 图片和传真查看器、sndrec32、Windows Media Player 9；[来源说明](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/MEDIA-ORIGINAL-SOURCES.md>)、[清单](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/media-original/manifest.json>) |
| 系统属性 | 14 PNG | 系统插图、显示器、时区图和 CPL 程序图标；[来源说明](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/SYSTEM-ORIGINAL-SOURCES.md>)、[清单](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/system-original/manifest.json>) |
| 启动和网络 | 35 PNG | 内核启动、登录、宽带横幅、网络连接及托盘；[来源说明](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/STARTUP-ORIGINAL-SOURCES.md>)、[清单](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-original-assets.json>) |
| QQ2008 | 84 PNG | 企鹅、登录、进度、主面板、聊天、状态、头像、QQ秀和表情；[来源说明](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/QQ2008-SOURCES.md>)、[清单](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/qq2008/metadata.json>) |
| XP 字体 | 5 TTF | Tahoma、Tahoma Bold、Trebuchet Bold/Bold Italic、SimSun；[清单](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/fonts-original/manifest.json>) |
| 扫雷 | 33 PNG | 原 winmine 完整格子、笑脸按钮及数码管；[清单](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/mines-original/manifest.json>) |

合计 569 PNG 与 5 份字体文件。数量仅统计这八个原始素材集合，不包含此前已经接入的壁纸、CUR 光标、声音或章节人物照片。统一注册位于[运行资源登记](</Users/pepo/Desktop/windows.old/assets/manifest.json>)。

## 原始来源与静态提取

XP 介质为 Windows XP Professional SP3 x86 VL English，卷标 `GRTMPVOL_EN`。使用[原介质镜像](https://archive.org/download/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974_202206/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974.iso)的 HTTP Range 目录与文件读取，解开选定 CAB，不安装或执行任何历史程序。各项压缩输入、解压结果与 SHA-256 保存在[介质提取证据目录](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/>)。没有声称已在本地下载整盘并重新校验完整 ISO。

- 原 Luna 主题 SHA-256：`dd8e86e5a7c19ea9fe0e34992babefe592055d68eb8659763c8300558ca5dcb4`。
- 原 shell32 SHA-256：`7c201e812138e2b9cbc2aa94e41d5573775d893b8104833a997acc79486d9a3a`。
- QQ 官方原地址为 `http://dl_dir.qq.com/qqfile/qq/QQ2008stablehij/QQ2008.exe`；采用[2010-01-07 的官方地址存档](https://web.archive.org/web/20100107212029id_/http://dl_dir.qq.com/qqfile/qq/QQ2008stablehij/QQ2008.exe)，27,915,528 字节，SHA-256 `8c0866e08194efbc7867a84d2be7b4988f67aa26a67ed4a33adf56b52757bfa1`。原包 SHA-1 与存档 CDX 一致。
- QQ 默认蓝色与 Olympics 皮肤有重名文件，静态解包保留重复项后按原配置选择默认皮肤；参考作品改字为 OO 的图没有用作腾讯 QQ 原品牌。

下载的 EXE/DLL/CAB、完整资源索引、诊断接触表与未用资源均保存在证据目录。网页运行目录仅含静态素材和清单。没有运行原安装器、QQ、Windows 系统程序或旧脚本。

## Shell 图标与任务窗格

[Shell 提取脚本](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/extract-shell-native.py>)按每个尺寸明确选取最高位深 `RT_ICON` 单帧，构造单帧 ICO 解码，保留原 AND mask/alpha；不会让图片库在多帧 ICO 中自行选到低位深图。

- 通用文件、文件夹、磁盘、我的电脑、控制面板、回收站、搜索、运行等来自原 shell32。
- 显示桌面取 explorer 原组 103（原 SCF 的 icon index 3）；快捷方式叠层取 shell32 原组 30，按原尺寸独立覆盖。
- 开始按钮旗标取 explorer 原位图 143（25×20），工具栏旗标取原位图 176（16×16），两者均保留原生 BGRA alpha。
- 文本、绘图、计算器、写字板、任务管理器、音量和扫雷应用图标来自各自原程序。
- 原 shell32 资源条带 214（24px）、216（16px）提供后退、前进、剪切、复制、粘贴、撤销、重做、删除、文档、打开、保存和详细视图。索引采用零基编号，静态原像素保留 BGRA alpha。
- 向上采用 shell32 原组 264 的原生 16px 文件夹绿箭头；转到采用组 290；注销组 45、关机组 28。没有把文件夹搜索或断开图案误标为向上。
- 任务窗格标题、正文、折叠/展开图、列表表头来自 Luna 原 DIB。九宫格与透明色直接遵照 `NORMALBLUE_INI`；侧栏是原 `BorderFill / VertGradient`，RGB(140,170,230) 到 RGB(100,135,220)，由浏览器按原 GDI 配置绘制。

原生图标按可用的 16/24/32/48px 帧选取。少数尺寸原程序并未提供，界面使用现存原帧或在各自说明中明示最近邻派生；不把插值图称为另一份原生资源。

## 原字体与实时绘制

[字体处理脚本](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/prepare-original-fonts.py>)保留 Tahoma 3.15、Trebuchet 原字体的字节；SimSun 3.12 从 TTC 第 0 面重封装成独立 SFNT，19 张表及全部字形/点阵原数据保留，仅重写容器偏移和必要校验字。总大小 11,493,664 字节。包含原始 6 组点阵字库；不是现代 Fusion Pixel 的替代绘制。

原 XP 的菜单底色、文本、选区、GDI 时钟、动态性能图和音频波形本来就不是一整张静态皮肤。这些继续按实际时间、文件和音频数据绘制；不会制造一张“原截图”再伪称来自原程序。时钟保留原无数字盘面与实时指针，系统和播放器操作仍是可交互 DOM。

## 已有壁纸、扫雷、声音、光标与人物

- Bliss 母图与转换记录保留在[原采集记录](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/ICON-MAP.json>)及[原壁纸](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/raw/Bliss.bmp>)；运行使用[Bliss](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/wallpapers/bliss.jpg>)。
- 扫雷 33 张图直接取原 winmine.exe：`RT_BITMAP 410` 的 16 个完整 16×16 格子、`420` 的 12 个原生 13×23 LED、`430` 的 5 个完整 24×24 笑脸按钮。包含覆盖格、空白格和按下笑脸，去掉此前 CSS 自画的格子和按钮 bevel；原 4bpp 调色板按原索引直接解码，没有色键、重绘或缩放。[提取与裁区记录](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-minesweeper-resources/production-extraction.json>)逐项保存原资源/运行图哈希。此前从网页归档的 28 张切图保留为历史兼容记录，当前扫雷已全部映射到新原 PE 集合。
- 年代声音和静态 CUR 的来源、哈希、热点、时长及操作接入分别见[声音记录](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/PERIOD-SOUNDS.md>)和[光标记录](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/CURSORS.md>)。QQ 普通来信声沿用指定参考项目，PPPoE 不增加电话拨号声。
- 陈默的登录、开始菜单与 QQ 头像继续采用本项目既有虚构人物，裁切来自[2008全家福](</Users/pepo/Desktop/windows.old/public/assets/chapters/ch01/images/family-photo-2008.jpg>)。人物制作依据见[照片记录](</Users/pepo/Desktop/windows.old/assets/source/photos/SOURCES.md>)。不以真实陌生人照片替换剧情人物。

此前从 WindowsResources 1024px 归档缩放的图标、XP.css SVG、网页导航重制图与 Fusion Pixel 字体保留为历史兼容资产及原许可，已不用于当前软件界面的图标/皮肤/字体映射。其旧登记见[图标映射](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/ICON-MAP.json>)与[补充映射](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/EXTRA-ICONS.json>)；不把这些历史网页素材统称为 XP 原 PE 资源。

原 Windows/QQ 图像、标志及字体保留 Microsoft、Zhongyi 和 Tencent 的原版权归属，本记录不授予额外再发行许可。人物与章节原创素材的原制作记录各自保留。

## 验证证据

[独立来源验证目录](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/browser/>)保存源文件哈希、PE 资源哈希、裁剪和透明色、运行字节/尺寸及独立 RGBA 比较。浏览器验收还核对实际加载 URL、实际响应哈希、图片解码和 CDP 实际字体使用，避免出现文件在目录中但页面仍用旧图的情况。最新运行结果统一以[测试矩阵](</Users/pepo/Desktop/windows.old/docs/TEST_MATRIX.md>)为准。
