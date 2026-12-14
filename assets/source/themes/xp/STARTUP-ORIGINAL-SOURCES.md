XP 启动、登录与网络原始资源来源记录（2026-12-12）

运行时 PNG 位于 [startup-original](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/)。全部 35 项的源文件 SHA-256、资源类型／ID／语言、资源字节 SHA-256、输出尺寸、输出 SHA-256、裁切与缩放记录见 [startup-original-assets.json](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-original-assets.json)。`crop: null` 表示没有裁切。导出实现为 [build-startup-original.py](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/build-startup-original.py)，仅静态解析 PE 资源和转换图像，从未执行 Windows 可执行文件。

这些图片来自 Windows XP Professional SP3 x86 英文安装介质 `GRTMPVOL_EN`，来源为 [原始 ISO 镜像](https://archive.org/download/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974_202206/en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974.iso)。安装介质由参考资源代理按 HTTP Range 读取 CAB 成员并静态解包；原包与解包日志留在 artifacts 中，运行时目录只放 PNG。ISO 的 `66ac289ae27724c5ae17139227cbe78c01eefe40` 为镜像元数据 SHA-1，不代表本次重新下载并校验了整个 ISO；实际使用的六个解包 PE 均另行校验了完整文件 SHA-256。

| 原始模块 | 完整文件 SHA-256 |
| --- | --- |
| [logonui.exe](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/logonui-ex_/logonui.exe) | `032b6d1f541f180a2fe619664ef180d3fd748aef7e311ba925fced74e7ed4713` |
| [ntoskrnl.exe](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/ntoskrnl-ex_/ntoskrnl.exe) | `6005a1a1db35481612ef76856a609954990f058bfc42dfa7b0d43402bf3f3dcf` |
| [rasdlg.dll](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/rasdlg-dl_/rasdlg.dll) | `ec21ed13e526617697cd8e6d79fc706cbda0af36c02c05b39e8603b217e406bc` |
| [netshell.dll](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/netshell-dl_/netshell.dll) | `3c0bfa381cbc2c55b58a8942a7148a6c27e244d26313efb4708dd5858c689e02` |
| [wscui.cpl](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/wscui-cp_/wscui.cpl) | `534a15487b422a1131cab929d85df16cbdec4be718adc7dc4b6ffc54184a5658` |
| [hnetcfg.dll](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/hnetcfg-dl_/hnetcfg.dll) | `f34db3b3dd65f0135f1f7005703b824d2c9b17f7a43062f1ffbec53b3b26efc3` |

以上所用资源语言 ID 均为 `1033`。界面的中文状态、用户名和输入内容继续由受控 React 文本呈现。

| 用途与输出 | 原始资源 | 解码与显示约定 |
| --- | --- | --- |
| [完整启动画面](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/boot-screen.png) | ntoskrnl RT_BITMAP 1，640×480 | 保留整张原图，包含标志、进度槽、版权与字标；逻辑舞台统一放大 1.6 倍。 |
| [启动进度块](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/boot-progress.png) | ntoskrnl RT_BITMAP 8，22×9 | 原始三块蓝色位图；CSS 仅平移，不再手绘边框、蓝块或渐变。 |
| [登录光斑](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-glow.png)、[品牌](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-brand.png) | logonui RT_BITMAP 100／123，219×207／137×86 | 原始位图与 alpha；品牌不再使用视频启动截帧或黑色抠图。 |
| [账户选中框](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-account-selected.png) | logonui RT_BITMAP 112，308×72 | 原图洋红色键转透明，无重绘。 |
| [头像普通框](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-avatar-normal.png)、[选中框](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-avatar-selected.png) | logonui RT_BITMAP 113／119，58×58 | 保留原始 alpha，框内仍放动态的陈默头像。 |
| [关机图](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-power.png) | logonui RT_BITMAP 107，26×26 | 用于登录底栏的关机按钮。 |
| [垂直分隔](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-divider-vertical.png)、[顶部分隔](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-divider-top.png)、[底部分隔](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-divider-bottom.png) | logonui RT_BITMAP 124／125／126，1×340／800×2／800×3 | 纵线保持原尺寸，横线按照原 UIFILE 视口拉伸，替换自拟渐变。 |
| [宽带横幅](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/broadband-banner.png) | rasdlg RT_BITMAP 1678，319×137 | 原始双笔记本与地球图；以原尺寸显示，错误状态隐藏而不压扁或裁切。 |
| [宽带进度图](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/broadband-progress-48.png) | rasdlg RT_GROUP_ICON 563 | 16／32／48 均存在原始尺寸；按对应图像解码 ICO alpha／AND mask。 |
| [宽带已连接图](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/broadband-connected-32.png)、[已断开图](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/broadband-disconnected-32.png) | netshell RT_GROUP_ICON 142／143 | 原生 32；另有 16／48 最近邻派生，metadata 明确记录，不冒称原生。文件夹条目与状态页使用原生 32。 |
| [托盘已连接](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/tray-connected-16.png)、[空闲](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/tray-idle-16.png)、[断开](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/tray-disconnected-16.png) | netshell RT_GROUP_ICON 190／193／195 | 均为原生 16；交给根代理的全局图标映射使用。 |
| [网络文件夹](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/network-folder-16.png) | netshell RT_GROUP_ICON 1116 | 16／32／48 均为原生；只用于网络文件夹身份，不替代宽带连接。 |
| [活动空闲图](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/activity-idle-32.png) | netshell RT_GROUP_ICON 1916；另导出 1917／1918 收发态 | 原生 32；当前模拟连接无流量时显示空闲图。 |
| [网络属性图](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/network-properties-16.png) | netshell RT_GROUP_ICON 1610 | 原生 16。 |

内核两张 4bpp DIB 的资源表内调色板是黑色占位。真实 16 色表从同一个原始内核文件的偏移 `482567` 读取；其 64 字节为 `0000000000151a200046464600d23e2d00016553000535b2007e7e7e0000928900fc7f5e00206bf700ffa68d0004dc8e001bbcf300bcbcbc00fcfcfc00ffffff`。这一步恢复原始索引色，没有重新绘制或从视频猜色。具体输出 SHA 仍以 [逐项 metadata](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-original-assets.json) 为准。

背景和布局采用直接提取的 [UIFILE 1000](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-extracted/logonui/UIFILE-1000-1033.txt)：主色 `rgb(90,126,220)`，顶栏 `rgb(0,48,156)`，底栏原始两端色 `rgb(57,52,173)`／`rgb(0,48,156)`，顶栏 80rp、账户列表左距 26rp、头像 58rp、欢迎字 36pt、文字阴影偏移 2／3rp。底栏保留原 UIFILE 指定的渐变参数，光斑与分隔图案直接使用原位图。运行时中文动态文字使用全局的真实 XP Tahoma／SimSun 字体栈，未再引用宿主 Arial 来代替资源字体；文字继续随流程更新。

宽带状态按 [netshell 原始对话框 1802](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-extracted/netshell/dialogs.json) 的“连接／活动”分组显示。数值来自现有模拟状态，不宣称访问真实网卡或 ISP。属性与状态标签页引用全局原生 Luna 的 normal／hover／selected／focused PNG，按钮、单选框、复选框与分组框继承同一全局原生控件资源。

另外导出的 [登录确认箭头](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-go.png)／[焦点态](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/logon-go-focused.png) 属于有密码输入的原始登录面板；当前账户为直接登录，未添加不适用的箭头。两个候选 [安全中心盾牌](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/security-shield-32.png) 与 [ICS 保护连接图](/Users/pepo/Desktop/windows.old/public/assets/themes/xp/startup-original/network-adapter-32.png) 保留来源记录，但未拿来冒充 WAN 设备或 Windows 防火墙图案。

受控接口保持原样：阶段变化、计时和声音由宿主负责；未修改保存密码 `null`、明确清空密码 `''` 和输入明文的区别；属性只在“确定”提交草稿，“取消”丢弃；登录、唤醒、断开、右键属性与网络文件夹双击均保留。无已证实 BIOS 画面时仅显示短暂黑屏，删除了此前虚构的 Award BIOS 品牌文字。

验证证据：[6 个源文件与 35 张 PNG 的哈希／尺寸检查](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-integrity.json)、[离线 Chrome 渲染与交互、实际字形结果](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-verification/result.json)、[启动截图](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-verification/boot.png)、[登录截图](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-verification/users.png)、[欢迎截图](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-verification/welcome.png)、[宽带表单截图](/Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/startup-verification/credentials.png)。检查使用系统 Chrome，资源通过本地 request fulfillment 加载，没有启动新服务，也没有执行源 PE。

历史 [STARTUP-NETWORK-SOURCES.md](/Users/pepo/Desktop/windows.old/assets/source/themes/xp/STARTUP-NETWORK-SOURCES.md) 记录的是上一版视频截帧来源。本次三个组件文件已不再引用那个旧启动目录；历史记录继续保留供追溯。Microsoft 原始资源的权利归原权利人，本文仅记录技术来源与转换过程，不添加新的授权声明。
