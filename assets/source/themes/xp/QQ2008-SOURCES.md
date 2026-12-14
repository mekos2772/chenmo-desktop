# QQ2008 原版素材登记

本次按照用户最新的明确要求，将可见品牌恢复为 **QQ**，并把此前自绘的 OO 登录、主面板、聊天皮肤、企鹅、状态、工具栏、QQ 秀和表情换成真实 QQ2008 原素材。该要求取代旧 OO 素材说明中的改名约定；内部 `oo` 应用 ID、组件类名和本地存储键保持兼容。

## 原始来源

- 腾讯原地址：`http://dl_dir.qq.com/qqfile/qq/QQ2008stablehij/QQ2008.exe`
- Internet Archive 原始文件快照：[2010-01-07 21:20:29 UTC](https://web.archive.org/web/20100107212029id_/http://dl_dir.qq.com/qqfile/qq/QQ2008stablehij/QQ2008.exe)
- 保存位置：`artifacts/xp-authentic-assets/reference-sources/qq2008/QQ2008-official-wayback.exe`
- 体积：27,915,528 bytes。
- SHA-256：`8c0866e08194efbc7867a84d2be7b4988f67aa26a67ed4a33adf56b52757bfa1`
- SHA-1：`a10b723f7b546474035b3bda816e0dbce38e083c`，Base32 与 Wayback CDX 的 `UEFXEP33KRSHIA23HPNIC3QNXTRY4CB4` 一致。
- 获取、静态展开及文件哈希证据保留在上述 `qq2008/` 原始证据目录。使用现代 7-Zip 26.06 arm64 将 NSIS 压缩内容作为数据展开，未运行 QQ 的 EXE、DLL、VBScript、SWF 或安装程序。

## 选择与解码

`public/assets/themes/xp/qq2008/metadata.json` 逐张列出 runtime 路径、源文件路径、源 SHA-256、PE resource type/ID/language、resource hash、裁剪坐标/色键，以及输出 SHA-256 和尺寸。`artifacts/xp-authentic-assets/qq-review/build-qq-assets.py` 是确定性的静态转换脚本；该目录的 contact sheet 用于人工视检。

NSIS 包含默认蓝色和 Olympics 皮肤的同名文件。第一次平铺展开得到 2,317 唯一路径，不能用最终覆盖后的 Olympics 资源冒充默认皮肤。第二次使用 `-aou` 保留 2,545 个文件，未编号的 `Config.xml` 与 `IMSkin.ini` 及其位图组成默认蓝色皮肤；编号 `_1` 的 Olympics 版本不接入。默认皮肤的原配置背景色为 RGB(169,213,244)，标题文字 RGB(11,91,152)，聊天大工具栏高 40px。

- 企鹅：`QQ.exe` 的 `RT_GROUP_ICON 100 / 2052`，明确选择 16/32/48px 的原生 32bpp `RT_ICON 11/10/7`，分别构造单帧 ICO 解码。没有快捷方式箭头，也没有重绘或跨尺寸放大。
- 登录横幅：`LoginCtrlRes.dll` 的 `RT_BITMAP 963 / 2052`，保留真实 QQ2008 字标。参考视频里的 OO 改字横幅不接入。
- 密码小键盘：`LoginCtrlRes.dll` 的 `RT_BITMAP 16103 / 2052`。
- 登录进度企鹅标识：`QQRes.dll` 的 `RT_BITMAP 1710 / 2052`；取消按钮为 `1742/1743/1744`。
- 窗口、标题按钮、主面板、工具栏和按钮：默认皮肤位图转换 PNG；只移除原配置声明的 `#ff00ff` 色键，保留原始 RGB。
- 状态与聊天工具：原包 ICO 的原生帧转换 PNG。
- 天气太阳：`QQRes.dll RT_BITMAP 2368 / 2052` 的 `[40,0,80,40]` 原始区域。直接从原 32bpp BGRA 数据解码，完整保留多级 alpha，不以白色替透明。
- 阿凯头像：原包内置 `NEWFACE/27.bmp` 男性账号头像。这是 QQ 内置头像，不是从参考作品复制角色照片。陈默继续使用本项目原有照片。
- QQ 秀：原包 `default_av_boy.gif` 的完整 140×226 图像。该文件扩展名为 GIF，真实字节是 JPEG；按真实格式解码 PNG，无截断、无补画，界面以 `object-fit: contain` 完整显示。
- 表情：原包 GIF 的第一帧；消息中仍保存可阅读的方括号标签。

## 接入范围

- `src/apps/OoClient.tsx`：帐号密码、进度、主面板、状态菜单和账号菜单。
- `src/apps/OOChat.tsx`：真实聊天工具栏、字体和表情入口、完整 QQ 秀。
- `src/components/QqAssets.tsx`：只负责原图 URL、装饰箭头与勾选图像。
- `src/themes/xp/oo-client.css`：QQ 默认原皮肤以及动态文本/控件的布局。帐号密码态采用原生 Luna 标题框；进度、主面板、聊天采用 QQ 自身蓝色皮肤。
- `public/assets/themes/xp/qq2008/`：只放已接入静态 PNG 及来源 JSON；历史二进制和工具均留在证据目录。

组件保留本地受控的账号输入、登录取消、网络失败、保存密码、在线状态、未读、消息记录、输入法和手动发送行为。原素材中的产品、服务或版权标志用于界面还原，不会连接真实腾讯服务、注册帐号或启用摄像头与麦克风。
