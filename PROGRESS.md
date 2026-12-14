# windows.old · 陈默的桌面制作记录

## R20.1　让系统更替交代时间（2026-12-14）

- 九章分开呈现。第一晚仍从家中的 XP 开始，往后的书桌分别交代高考后、大学宿舍、出租屋和办公室。第四章的次日早上、第六章的下班与跨年有日期过渡。第七章确认更新，第八章保留办公桌上的签收单，接续重启进入 Windows 11。
- [离线包](./artifacts/陈默的桌面-九章试玩-R20.1.zip) 共 965 个文件。解压后 960 个游戏文件与当前构建逐一匹配。[旧档和续玩测试](./artifacts/feature-film/r20/audio-check/audit.log)覆盖取消登录、刷新及原窗口恢复。[八章环境音检查](./artifacts/feature-film/r20/audio-check/rooms-final.log)确认启动界面退出时不会再停掉桌面音轨。[解压测试](./artifacts/feature-film/r20/audio-check/verify-sound.log)另验 XP、Windows 7 与媒体定位。
- 类型检查、ESLint、[29 组 338 项单测](./artifacts/feature-film/r20/audio-check/unit.log)、[第一章资源](./artifacts/feature-film/r20/audio-check/xp.log)、[后续资源](./artifacts/feature-film/r20/audio-check/series.log)和[生产构建](./artifacts/feature-film/r20/audio-check/build.log)通过。入口脚本 680.68 kB，构建仍有分块大小提示。测试在 macOS 的桌面 Chrome 进行，未在 Windows 上运行。
- [实机长片](./artifacts/feature-film/r20/screening-copy/陈默的桌面_实机长片.mp4)从空白进度重录九章，保留开机、关机、更新与日期镜头。画面来自 R20，登录后的风扇与蝉声按 R20.1 实测音轨补回。另有[五代系统摘录](./artifacts/feature-film/r20/screening-copy/五代系统_转场摘录.mp4)和[放映说明](./artifacts/feature-film/r20/screening-copy/放映说明.md)。旧片与旧包保留。
- [实录局双结局复核](./artifacts/feature-film/r20/cinema-continuity.log)使用同一份第八章存档。前八章 731 条事件逐条相同，恢复线 844 条，清理线 842 条。置换和迁移各一次，影片只收录恢复线。

## R19　从高考前夜到 2026 年（2026-12-14）

- [九章游戏包](./artifacts/陈默的桌面-九章试玩.zip) 共 965 个文件。解压试玩已核对 XP、Windows 7 与音频跳转。包内 960 个游戏文件逐个比对，与审定构建和实录使用的版本相同。测试环境为 macOS 和桌面 Chrome，未在 Windows 电脑上运行启动脚本。
- 审定构建通过类型检查、ESLint、[28 组 331 项单测](./artifacts/feature-film/approved-tests.log)、[XP 资源](./artifacts/feature-film/approved-assets.log)、[后续章节资源](./artifacts/feature-film/approved-series.log)及[生产构建](./artifacts/feature-film/approved-build.log)。入口脚本 666.63 kB，仍有分块大小提示。双结局从同一第八章通关档分出，前八章 716 条事件相同，恢复结局 829 条，清理结局 827 条。
- 三轮修订后，从空白浏览器进度重新录制[实机长片](./artifacts/feature-film/release/陈默的桌面_实机长片.mp4)。本局前八章 731 条事件，终章 844 条，章节交接时逐条比对历史，置换和迁移各发生一次。长片只走恢复线。验片数据、按章定位与声音来源见[放映说明](./artifacts/feature-film/release/放映说明.md)。
- [盲审与修订](./docs/九章盲审与修订.md) 记录各轮的首次体验和复测。第二轮修订稿的[浏览器回归](./artifacts/feature-film/review3-browser.log) 97 项通过，重点覆盖第一晚的桌面、会话、输入、声音与存档。其余桌面的实机路径独立验证，不合并计算。

- [九章玩家指引](./docs/九章通关指引.md) 与[现行创作总览](./ch1-9/CH2-CH9_创作口径与章节总览_v1.0.md) 按可操作画面编写。下方过往制作记录使用当时的人名和章节号。
- 第一晚的存档连接至后续八章。关键事实、文档、设备、操作日志和选择均随同一轮游戏保存。早期桌面继续使用 XP 的 1024 × 768 画布，后续桌面使用 1280 × 800 画布。模型和 UI 都以浏览器本地数据工作。
- [底片与笔刷核验](./artifacts/series-photos/pixel-check.json) 覆盖逐像素曝光、虚化与手工选区。[文稿排版](./artifacts/feature-film/office/复核记录.md) 核对四份更名旧版 Word 和定稿 PDF。最新交互以现行剧本和玩家指引为准。

## R18 视频里的你先笑了（2026-12-13）

- [本轮可玩稿](./ch1-9/陈默的桌面_CH1_空椅与录音机_R18.md) 和 [66 秒连续实录](./artifacts/ch1-r18/CH1-视频里的你先笑了.mp4)。第一章仍在高考前夜。阿凯的熟悉感通过打字习惯、早餐和旧录音表现。只在视频中出现表情错位与一次近脸，CH2 保留唯一置换。
- 角色表演用项目照片和独立近脸素材离线合成，摄像头和声音均为预制。阿凯离席后回座采用反向动作。QQ2008 原包提供接受、挂断、麦克风状态图。视频排列按游戏操作重建，未核实 2008 年 6 月具体版式。素材仍限内部试玩。
- [构建检查](./artifacts/ch1-r18/check-final.log) 通过类型、ESLint、209 项单元测试、628 项素材与生产构建。保留既有大分块提示。[Chrome 定向回归](./artifacts/ch1-r18/regression.log) 12/12，调整视频后英语对话后[重测 6 项](./artifacts/ch1-r18/final-chrome.log)均通过。开发服务器仍有既存静态清单提示。本轮未重跑所有历史浏览器测试。
- 通过隔离 Chrome 实际操作打包后的游戏，录制 928 个合成画面及游戏自身音轨，按时间戳输出 1024×768、30 fps、1994 帧、H.264 + 48 kHz 立体声 AAC。音视频均 66.466667 秒，已完整解码并检查播放和跳转。片段保留原速，补鼠标指针、整体增益与首尾短淡化，录于最后一轮挂断后英语闲聊调整之前。音频以信号测量核验，未人工试听。电视远声来源 [BBC Voice Project](https://commons.wikimedia.org/wiki/File:Prof_Monica_Grady_BBC_Radio4_The_Life_Scientific_16_Oct_2012_b01n9z0l.flac)，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，经滤波、混响、衰减及循环处理。

## R17 连续实录与全流程体验（2026-12-13）

- 更新书桌开场、首次登录前退出、QQ 连接入口、班群私聊、消息阅读位置与传图。阿凯按实际收到的照片和已听过的录音接话。原有五条旧消息、两阶段空椅、日记原句和关机结尾保持不变。
- 改善文件时间、照片浏览和录音定位。音乐只在歌曲间自动续播，加入原创曲《风吹进来》。修复另存冲突、屏保唤醒与扫雷暂停恢复。日记回复可以中途打断并整句撤销。关机留言逐字写完再显示保存框。
- 从开机到片尾实录约 9 分 55 秒，剪为[5 分 45 秒成片](</Users/pepo/Desktop/windows.old/artifacts/ch1-r17-documentary/CH1-空椅与录音机.mp4>)。参考覆盖、剪辑时码、音画测量、测试与来源见[核验记录](</Users/pepo/Desktop/windows.old/artifacts/ch1-r17-documentary/verification.md>)。
- 类型、ESLint、617 项素材校验与构建通过。200 项单元测试通过。浏览器首轮 75/80，修正过期对白断言后复测 22/22，含 7 项新增系统用例。按用例去重共 87 项通过。

## R16 晚间邀约分支（2026-12-13）

- 试玩并复核晚间分支因果：玩家明确选择“考完再说吧”后，阿凯不再等待原两分钟超时，而是触发唯一的 `akai-goodnight` 告别 cue，发送告别与加油后下线，避免先说不熬夜、稍后又重复告别。
- 剧情 revision 升至 5；增加定向单测与浏览器端到端用例，覆盖玩家主动阅读后选择、即时收尾、联系人下线及旧超时不重复。
- 参考 fuke/raw ep01–03 的操作→回应节奏；参考视频只提供节奏观察，不改 CH1 封版异常边界，R14视觉提案不接入。
- 验收：严格类型、ESLint、616项资产检查、完整Vitest 183/183、定向Playwright 6/6通过；生产构建通过，保留Vite主包超过500KB的体积提示。
- 另交付57.75秒伪纪录片《考前夜档案》及原创程序合成配乐；画面取自当前可玩流程，字幕使用游戏内时间。短片、分镜、配乐与说明见[制作目录](</Users/pepo/Desktop/windows.old/artifacts/ch1-r16-documentary/>).

## R15 剧情对白、分支与存档恢复（2026-12-12）

- CH1 QQ脚本改为贴近考前夜的短对话：群聊开场、真实附件分支、接回旧网吧约定、担心／改天／多聊一会儿三类晚间回复；修正考试日期措辞，阿凯保持熟悉、简短的语气。没有增加异常或改变封版结尾。
- 剧情条件按真实玩家行为解锁：照片回应要求实际发送附件；录音事实类回复读取本局播放事件；活动输入与录音播放期间延迟投递；旧会话里已经交付的消息和玩家文件不重写。
- 修正脚本revision迁移：为保留的待发cue重新标记最后一行；联系人下线或附件使部分队列过期时也会重算队尾，避免剧情话题永久卡住。已存revision相同但队尾标记陈旧的快照也会自动修复。
- 更新[CH1流程文档](</Users/pepo/Desktop/windows.old/docs/CH1_GAME_FLOW.md>)，标清[早期R13提案](</Users/pepo/Desktop/windows.old/docs/CH1_NARRATIVE_R13.md>)与现行实现，并把[R12测试矩阵](</Users/pepo/Desktop/windows.old/docs/TEST_MATRIX.md>)标为历史验证。严格TypeScript检查未输出编译诊断；本轮没有运行测试。

## R12 游戏内引导、电脑声与完整班群（2026-12-12）

用户纠正后，撤销R11攻略面板、F1提示、全屏色层及人物报本地路径的对白。实际抽看用户给的fuke原始录像第1–3段，按人物需求→玩家操作→角色反馈改写交互。常用语只填草稿，玩家发送后才触发回应；手输当前话题短句亦可；真实播放录音解锁后续话题；照片完成后过期找图意图消失，早发也不会再问；旧存档尚未交付的旧路径提示按revision移除。

班群45名学生+班主任共46人，初始13在线，夜深最终只剩陈默；两处人数共用同一数据。新增XP最近文档，主动说写两句衔接现有日记。电脑声音增加真实用户逐键90ms片段与控件点击35ms机械瞬态，保留XP/QQ原有音源，受主音量、暂停和卸载控制。鼠标音是既有键盘攻击段的近似，不冒称新增实录。

183项单测通过，21项定向浏览器用例最终覆盖通过（整组20通过+1时间预算修正后单独通过）；类型、lint、616资源与生产构建通过。详见[实际验证](</Users/pepo/Desktop/windows.old/artifacts/reference-r12/verification.md>)与[参考观察](</Users/pepo/Desktop/windows.old/artifacts/reference-r12/reference-notes.md>)。下方R11保留为历史记录，其中攻略引导已撤销。

## R11 指引与夏夜氛围（2026-12-12）

- 重做开场：书桌、CRT、窗外夜色与考前纸条；明确陈默十八岁、高考前夜睡不着、上QQ看看同学的动机。
- 新增可收起的「今晚的事」及F1／Esc情境帮助，按连接、登录、已收到消息、已打开文件和实际播放记录给出下一步；操作按钮调用现有宽带、QQ、文件打开和电源确认，不替玩家输入密码或自动播放。离线路线可从本地文件引向日记。
- QQ补充照片／录音／考前清单位置、找图快捷回复与晚安后的写作建议。后续录音线索可以接替未完成的发图，不把聊天做成门槛。
- 环境声采用四种渐变混音，电视声逐渐退远、风扇相对突出；加入不挡操作的缓慢边缘光感。补齐异步声音取消和连续音量渐变保护。
- 本轮严格类型、ESLint、616项运行资源检查、生产构建通过；176项单元测试与20项定向Chrome回归通过。当前主JS669.47KB／gzip187.84KB，保留分块体积提示。未重跑其余浏览器用例，未声称真人听觉验收。
- [新开场](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/opening.png>) · [冷启动指引](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/desktop-guidance.png>) · [浏览器测试结果](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/e2e-results.txt>) · [单测结果](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/unit-results.json>)

以下保留R10及更早施工记录。

更新：2026-12-12（R10）。在R9原版素材替换基础上，核对[CH1完整剧本](</Users/pepo/Desktop/windows.old/ch1-9/陈默的桌面_CH1_完整剧本与全量资产_v1.0.md#L165>)并补全由正常生活剧情事件推动的自然引导：登录QQ后弹出班级群「高三（3）班」原生消息提醒与提示音，随后阿凯私聊找操场毕业合照（支持虚拟磁盘选择或从资源管理器直接拖拽发图，按实际SHA-256内容区分操场合影、空椅照与其他普通照，不移动原文件），自然带出英语录音与考前清单，夜深后群成员与阿凯陆续道晚安下线。154项单元测试（12文件）、严格TypeScript、ESLint、616项运行资源检查、生产构建与**单轮71/71 Chrome端到端回归**全部通过（0失败、0跳过、0 flaky、0运行器错误），详见[测试矩阵](</Users/pepo/Desktop/windows.old/docs/TEST_MATRIX.md>)。

## R10 剧情推动的自然引导

- 新增双会话聊天模型（`高三（3）班`群聊与`阿凯`私聊），分会话独立维护草稿、未读计数与成员在线状态；点击原生QQ消息弹窗、托盘菜单或主面板未读条直接打开对应会话，读取其一不误清另一会话未读。
- 接入统一`GameClock`在线累计计时与防打断守卫：仅在桌面且宽带与QQ均在线时推进生活事件，模态框、暂停、断网、注销或关机时冻结，重连或读档继续剩余进度而不补发洪水；输入活跃/IME期间延迟交付，不抢焦点。
- 恢复完整剧本生活引导链：登录后~0.85秒班群开场与可选快捷回复；~35秒阿凯找操场大合照（台词最小对齐现有[操场合影](</Users/pepo/Desktop/windows.old/public/assets/chapters/ch01/images/class-photo-1.jpg>)），支持传输中取消及三类内容回应；发对合照20秒后（或3分钟兜底，仅一次）引出英语录音；~150秒老师提醒考前清单；~450秒群成员与阿凯陆续道晚安变灰下线。
- 保持原有自由探索、日记自动回复、两阶段空椅、同源录音、一次性屏保、随时自主关机结尾及旧存档兼容（旧单会话与历史`akai-offline-2229`记录保留）。
- R10当前5173实拍：[班群登录推送](</Users/pepo/Desktop/windows.old/artifacts/ch1-guidance/showcase-group-balloon.png>)与[阿凯找合照弹窗](</Users/pepo/Desktop/windows.old/artifacts/ch1-guidance/showcase-photo-guidance.png>)，0页面错误、0资源失败。

## R9 原版素材替换

- QQ使用官方QQ2008安装包存档中的默认蓝色皮肤、企鹅、登录横幅、窗口边框、按钮、状态、头像、QQ秀、工具栏与表情，共84张原版图片。桌面、开始菜单、任务栏、托盘、登录、主面板、聊天和提示窗口均接入对应素材。
- XP窗口、任务栏、开始菜单、控件、电源对话框与17px滚动条使用178张Luna／MSGINA原版状态图；Shell与应用图标160张，优先使用原生尺寸和最高色深帧，包含正确的显示桌面、快捷方式箭头和开始旗标。
- 开机、用户登录与宽带使用35张原始资源；图片和传真查看器、录音机、WMP9使用65张原始工具条与皮肤；系统属性、时区地图、显示器和控制面板使用14张原始图片。
- 扫雷使用原版winmine的33张完整图块、24×24表情按钮与13×23数字帧；覆盖格和空白格也使用原始图像。Tahoma、Trebuchet与SimSun来自原始字体，保留SimSun原有六档点阵字形。
- 各集合记录原文件哈希、资源ID、色深、裁切／拼接、透明度与运行文件哈希。独立解析原资源后逐像素比对；没有运行历史安装程序。原软件以GDI绘制的菜单、时钟和动态曲线继续使用实时渲染，其来源说明不冒称原版位图。
- 内部`oo`应用ID、事件和存储键保持兼容。旧存档仅升级三个仍与出厂默认内容完全相同的节点；玩家改名、编辑、删除和未保存草稿均保留。真实IndexedDB继续游戏与登录中断恢复已在独立Chrome上下文实测通过。

可玩预览：[打开电脑](http://127.0.0.1:5173/)。生产产物位于[dist](</Users/pepo/Desktop/windows.old/dist/>)；直接刷新现有试玩页面即可使用当前代码。

## 整机交互与剧情

- 固定1024×768逻辑画布、738px桌面和30px任务栏；窗口移动／八向缩放、图标拖动、菜单与模态共用缩放坐标。
- 开机经过预启动、XP启动、陈默用户选择和欢迎进入桌面。冷启动无初始应用或未保存缓冲；日记原文已于22:27保存，由玩家主动打开。继续游戏恢复实际会话。
- 宽带保留保存配置、真实密码编辑、三步认证、取消、691、断开与重连。PPPoE不添加电话调制解调器声音；取消和退出撤销旧回调。
- QQ保留账号／密码、记住密码、自动登录、状态、错误／取消、主面板、托盘、聊天、记录搜索、字体／表情、发送设置、注销与退出。阿凯22:29「我先下了，明天加油。」仍是唯一普通离线消息；真实消息声只响一次，前台看到正文才已读。
- 五条原聊天从真实VFS读取，编辑／删除有效。玩家可输入4500字以内消息；断网、注销、退出或重载会结束待发送状态并保留正文，阿凯没有自动回复。输入法合成不误发。
- 桌面、资源管理器和回收站使用稳定文件ID；新建、改名、复制／剪切／粘贴、属性、删除与还原互通。失效目录不能悄悄写到C盘根目录。显示桌面只还原本次隐藏的窗口。
- 系统菜单、Alt+Space、键盘移动／大小、最大化／还原、开始菜单、运行、控制面板、显示、网络连接、日期时间、音量与任务管理器保留实际操作。日期设置只偏移显示时间，不改故事时钟。
- 注销、待机、重启与关机独立；退出前处理未保存文档，取消保留连接和未处理内容。返回标题先等待快照写入，立即退出也不丢草稿。
- 人物、2008-06-06高考前夜、日记两句异常、五条聊天、空椅两阶段、同源录音与关机结尾保留。联网、登录与阅读消息不是通关门槛，本地文件、音乐和扫雷离线可用。

完整流程和最新QQ品牌授权见[CH1完整流程](</Users/pepo/Desktop/windows.old/docs/CH1_GAME_FLOW.md>)；原canon保持原文。账号和系统电源均为游戏内模拟。

## 当前证据

- [原版素材总记录](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/SOURCES.md>)汇总八个集合；[独立验证报告](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/verification-report.md>)记录原包与资源的复核，[封存来源契约](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/browser/source-contract.json>)包含569张图与5份字体。
- [完整首轮69项结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/e2e-results.json>)保留68通过及一次测试时钟错误；[修正后的三项素材验收](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/acceptance-results.json>)3/3通过，包含原生尺寸、旗帜与揭开空白格。合计69项最终覆盖通过，生产代码未因测试时钟修复而改变。
- [运行资源结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/asset-check-results.json>)为616项可用、104个引用源文件、0声明缺失、0失败；[单测结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/unit-results.json>)为127通过。
- 当前QQ的[登录画面](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/qq-original-login.png>)、[主面板与聊天](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/qq-original-desktop-chat.png>)和[表情面板](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/qq-original-expressions.png>)均为现有5173上的独立Chrome实拍；[观察结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/showcase-results.json>)记录62张图片正常解码、0页面错误、0资源失败。
- [真实旧存档恢复结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/browser-results.json>)确认默认品牌升级、元数据和玩家草稿保留，以及登录中断后恢复344×316的密码窗口。[最终浏览器证据目录](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/browser/>)还包含实际加载URL、哈希、字体使用和各应用截图。
- 声音与CUR热点继续使用[年代声音记录](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/PERIOD-SOUNDS.md>)和[CUR来源](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/CURSORS.md>)；章节已有录音、照片和环境声的来源记录保留。

## 历史与验证范围

R8交互验证位于[旧整机验证目录](</Users/pepo/Desktop/windows.old/artifacts/xp-computer-verification/>)，其中66项回归与[34.3秒旧实操动图](</Users/pepo/Desktop/windows.old/artifacts/xp-computer-flow/xp-interaction-walkthrough.gif>)是原版素材替换前的历史证据，不能代表R9的QQ画面。R7记录见[XP_REFACTOR](</Users/pepo/Desktop/windows.old/docs/XP_REFACTOR.md>)；更早问题见[CH1全局审查](</Users/pepo/Desktop/windows.old/docs/CH1_GLOBAL_REVIEW.md>)。

本轮自动验证使用系统Chrome；Safari／WebKit、真人无提示通玩、实际听辨与操作手感尚未由真人验收。生产构建成功，主JS约638.34KB／gzip175.20KB，存在常规分块体积提示；不影响当前单章试玩。
