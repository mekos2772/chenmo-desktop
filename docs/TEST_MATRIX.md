# CH1 测试矩阵 · 历史验证记录（R12及更早）

以下结果对应各自标注的历史代码版本，不能证明后续R15对白与队列恢复变更已经通过测试。本轮只做了严格TypeScript检查，没有运行测试。

R12最新：183项单测全部通过；21项相关Chrome用例最终覆盖通过，最后整组20通过，1项整晚群聊模拟超过旧30秒预算；改为90秒后单独35.9秒通过。类型、ESLint、616项资源和生产构建通过。覆盖游戏内自然短句回应、常用语真实发送、录音事实门控、发图过期意图、旧队列迁移、46人群名单及在线衰减、真实输入声音与原章结尾。

[本轮实际验证与限制](</Users/pepo/Desktop/windows.old/artifacts/reference-r12/verification.md>) · [183项单测证据](</Users/pepo/Desktop/windows.old/artifacts/reference-r12/unit-results.json>) · [参考观察](</Users/pepo/Desktop/windows.old/artifacts/reference-r12/reference-notes.md>)。R11的攻略式交互已撤销，以下仅为历史记录。

## R11历史验证

R11实际验证：严格TypeScript、ESLint、616项资源检查和生产构建通过；全量单测176/176（14文件）通过；本轮定向Chrome回归20/20（3.5分钟）通过，包括新增2项真实冷启动／离线指引、2项QQ剧情链、7项音频交互与9项故事规则。新测试不使用旧日记预置夹具，覆盖手动查密码、F1暂停、提示收起读档、离线清单→日记→原结尾。其余浏览器用例未在R11重跑。

证据：[本轮单测](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/unit-results.json>)、[20项回归](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/e2e-results.txt>)、[新开场](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/opening.png>)、[桌面指引](</Users/pepo/Desktop/windows.old/artifacts/experience-r11/desktop-guidance.png>)。声景按素材响度和状态测试调校，仍需真人听觉评价。构建主JS669.47KB／gzip187.84KB，有既存的大分块提示。

## R10历史验证（以下不是R11全量重跑结果）

严格TypeScript、ESLint、154项单元测试（12文件，含27项QQ剧情引导与状态恢复单测）、616项可用运行资源／0声明缺失／0失败与Vite生产构建均通过。完整Chrome E2E由单一runner完成，**单轮71/71全部通过**（762.1秒，0失败、0跳过、0 flaky、0运行器错误），覆盖2项新增CH1剧情推动引导回归、3项原版素材验收、15项整机流程、5项桌面整合与46项既有应用／剧情回归。

| 范围 | 实际检查内容 | 状态／证据 |
|---|---|---|
| CH1剧情推动引导 | 登录QQ后班群开场原生弹窗与提示音、分会话未读隔离、快捷回复、35秒阿凯找合照弹窗、取消传图／错图／空椅照／正确操场合影三分支（SHA-256校验）、资源管理器拖拽发图不移动VFS、20秒／3分钟录音闲聊不重发、150秒考前提醒、450秒群成员与阿凯陆续下线、断网暂停不补发与随时自由关机 | 27项剧情单测与2项新增E2E通过；[单轮71/71结果](</Users/pepo/Desktop/windows.old/artifacts/ch1-guidance/e2e-results.json>)、[154项单测结果](</Users/pepo/Desktop/windows.old/artifacts/ch1-guidance/unit-results.json>)、[5173实拍观察](</Users/pepo/Desktop/windows.old/artifacts/ch1-guidance/showcase-results.json>) |
| 原素材来源与像素 | QQ84、Luna178、媒体65、系统14、Shell160、启动网络35、扫雷33，共569张PNG；5份原字体；逐原包／PE资源／像素独立复核 | [独立验证报告](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/verification-report.md>)、[封存来源契约](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/browser/source-contract.json>) |
| 运行清单严格校验 | 八集合574文件与42个单独运行条目；哈希、字节数、PNG尺寸、SFNT头、104引用源文件、目录覆盖、路径与符号链接 | [616项结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/asset-check-results.json>)，0失败；12个隔离负面夹具覆盖损坏、遍历和遗漏 |
| QQ原版图片／品牌 | 桌面、开始、所有程序、任务栏、登录、进度、错误、主面板、托盘、来信、聊天、头像、QQ秀、工具栏及6表情；实际URL／下载哈希／解码和0可见QQ SVG | 最新定向验收通过；原图下载哈希、全部界面截图及[实际UI观察](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/showcase-results.json>)齐备 |
| Luna／系统原图／字体 | 原版标题栏、按钮、任务栏、开始、电源、系统属性、显示器、时区地图；FontFaceSet解码、CDP确认实际使用Tahoma／SimSun／Trebuchet；GDI钟面有实时指针 | 完整首轮通过；[浏览器截图与资源记录](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/browser/>) |
| 媒体／扫雷原图 | 实际查看器／录音机／WMP9工具条；播放暂停互斥、真实audio.muted；扫雷81格、16×16格／24×24脸／13×23数字原生渲染 | 完整首轮与最新定向验收通过；原版旗帜及揭开的空白格实际操作与来源核对通过 |
| 旧存档品牌兼容 | 只升级稳定ID、目录、名称、完整正文、类型、应用均匹配的三个默认节点；改名／移动／编辑／回收／删除／冲突保留；dirty及元数据保留 | 42项兼容单测通过；[实际IndexedDB恢复](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/browser-results.json>)通过 |
| 中断登录恢复 | 登录途中保存／刷新／继续，停止旧认证，不重放；228×560进度面板恢复344×316密码窗口 | [实际恢复检查](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/browser-results.json>)通过 |
| 冷启动与用户登录 | 预启动／XP／陈默／欢迎顺序；桌面加载前inert；首桌面0窗口0任务；真实启动声一次 | 电脑状态单测与完整首轮E2E通过 |
| 宽带认证 | 三步进度；保存密码null与清空空串区别；691；取消不迟发成功；属性取消回滚 | 电脑状态单测与完整首轮E2E通过 |
| QQ认证与取消 | 无网络、错误账号／密码、取消；保存密码清空后不能冒用；注销／退出各取消任务 | 状态单测与完整首轮交互E2E通过 |
| 来信／提示音／未读 | 唯一akai-offline-2229，原发送时间22:29；真实0.78秒音源、PCM、ui路由与播放进度；托盘、双击阅读；读档／重登不重响 | 完整首轮E2E通过；历史[真实声音和事件证据](</Users/pepo/Desktop/windows.old/artifacts/xp-computer-verification/>)保留 |
| 玩家发送 | 正文来自玩家，pending→sent；阿凯无自动回复；断网／注销／退出／重载时pending变failed且正文保留；草稿不重发 | 状态单测与完整首轮E2E通过 |
| 统一时钟 | 暂停60秒时网络进度和故事时间冻结；恢复按剩余时间，后台不补跳 | GameClock／电脑单测与完整首轮E2E通过 |
| 桌面文件与目录 | 800×600缩放拖动／存档；F2目录内容不变；新建→改名→编辑保存→删除→还原；目录移动按稳定ID跟随，删除后回父目录 | 桌面整合与目录删除E2E通过 |
| 窗口与显示桌面 | 13项窗口状态单测；八向边缘、系统菜单／Alt+Space、键盘移动Esc回退、最大化／还原；仅恢复本次隐藏窗口；任务按钮右键 | 单测与完整首轮E2E通过 |
| 运行和系统工具 | 未知命令错误／取消；notepad；任务管理器实际窗口与QQ进程；控制面板、显示取消、日期偏移 | 完整首轮E2E通过 |
| 暂停／模态 | Ctrl+S／Alt+F4不穿透模态；Esc退出当前菜单层；保存／选择器拥有输入；屏保退出不点击后台 | 完整首轮E2E通过 |
| VFS和回收站 | 12项VFS单测；创建、改名、复制／剪切／粘贴、拖放、容量、属性、回收／恢复／永久删除；出错后可继续操作 | 单测与完整首轮文件E2E通过 |
| 文本与文件对话框 | 8项编辑历史单测；撤销／重做、内部选区剪贴板、IME、新建／打开／另存、指定目录、覆盖选择 | 单测与完整首轮E2E通过 |
| 继续游戏／返回标题 | 刷新恢复文本、音频、图像、设置；冻结宿主时间后立即返回标题，真实IDB已有草稿、dirty、窗口，再继续恢复 | 显式flush回归通过，未依赖400ms自动保存掩盖错误 |
| 注销／待机／重启 | 脏文档确认／取消；不触发末句、不重建磁盘、不重置故事；日记回复和来信不重复；待机唤醒 | 完整首轮E2E及独立系统流程检查通过 |
| 日记／末句 | 主动打开已保存日记；安全阅读后一次回复；输入／IME／失焦／模态保护；长文末句可见；取消不重播；可直接关机 | 完整首轮故事E2E通过 |
| 椅子／屏保／照片 | 椅子单调1→2；图像打开快照；删除后仍可看；恢复／重开推进；一次可错过屏保；真实照片像素、复制、刷新 | 完整首轮故事／照片E2E通过 |
| QQ历史VFS | 五条原记录；TXT实际编辑、改名、删除生效，不因登录／网络同步复活 | 完整首轮文件E2E通过 |
| WAV／字幕／音量 | 19项音频引擎、8项波形、3项字幕单测；6.8→13.6秒、反向、保存／另存／重开；字幕与真实字节绑定；静音、后台、暂停恢复 | 单测与完整首轮音频E2E通过 |
| 关机声景／归档 | 关机音结束后切黑；风扇停；蝉鸣／电视继续；呼吸结束后片名；真实shutdown.ended归档并清活动槽 | 完整首轮结尾E2E通过 |
| 当前连续实操截图 | 现有5173从冷启动、宽带、手输密码、登录、来信到聊天／表情，不注入状态，不mock时钟 | [当前QQ画面](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/final-review/qq-original-desktop-chat.png>)；62张图片解码成功、0页面错误、0资源失败 |
| 兼容与真人验证 | 系统Chrome；Safari／WebKit未测；未声称真人听辨或无提示通玩验收 | 限制明确保留 |

R9完整首轮输出为[69项原始结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/e2e-results.json>)；修正后的[三项素材验收结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/acceptance-results.json>)为3通过、0失败、0跳过、0 flaky、0运行器错误。[单元测试结果](</Users/pepo/Desktop/windows.old/artifacts/xp-authentic-assets/unit-results.json>)记录127项通过。素材浏览器证据同时记录实际加载的图片／CSS／伪元素URL、下载字节哈希、原始来源与解码尺寸；截图只用来展示渲染，不单凭外观认定来源。

本机使用`/opt/homebrew/bin/node`兼容macOS原生模块；完整Playwright测试服务由单一runner独占5174，用户试玩仍使用5173，独立浏览器上下文不改用户现有存档。生产构建成功，主JS638.34KB／gzip175.20KB，CSS140.69KB／gzip24.72KB，有常规分块体积提示。

R8的[66项结果](</Users/pepo/Desktop/windows.old/artifacts/xp-final-results.json>)、[历史整机验证](</Users/pepo/Desktop/windows.old/artifacts/xp-computer-verification/verification-report.md>)与[旧实操动图](</Users/pepo/Desktop/windows.old/artifacts/xp-computer-flow/xp-interaction-walkthrough.gif>)均保留为素材替换前的证据，不代表R9当前的QQ外观。R7几何证据在[历史截图目录](</Users/pepo/Desktop/windows.old/artifacts/xp-refactor/>)。
