**CH1《空椅与录音机》全局审查报告**

> 此报告记录重构前的审查快照，问题证据及行号保留为历史。2026-12-12 后续系统重构与当前验证见 [XP重构记录](</Users/pepo/Desktop/windows.old/docs/XP_REFACTOR.md>) 和 [测试矩阵](</Users/pepo/Desktop/windows.old/docs/TEST_MATRIX.md>)。

审查日期：2026-12-11 至 2026-12-12。结论：**剧情骨架基本符合封版，交互连续性和结尾演出尚不宜判定通过。** 本轮确认 12 项实现问题（1 项 P1、11 项 P2），另有 1 项 P3 文档问题、2 项内容待决。9 组浏览器复现、1 组纯内存复现及源码交叉核查构成问题依据。现有 37 条 Chrome E2E、58 项单测均通过，但没有覆盖下述关键分支。

本轮交付为审查与证据，产品源码、剧本和运行素材未改动。新增内容限于本报告、独立审查脚本、浏览器截图、观测数据和隔离构建产物。

**基准、范围与判断口径**

审查采用 [CH1 正式封版](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md>)、[开发规则](</Users/pepo/Desktop/windows.old/要求/AGENT.md>)、[资料包统一口径](</Users/pepo/Desktop/windows.old/要求/README.md>)、[底层手册](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_底层设定手册_v1.0.md>)、[人物与时间轴](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_人物设定集与统一时间轴_v1.0.md>)、[表现规范](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_时代背景与创作表现规范_v1.0.md>)，工程行为参考 [架构要求](</Users/pepo/Desktop/windows.old/要求/docs/ARCHITECTURE.md>)、[框架要求](</Users/pepo/Desktop/windows.old/要求/docs/FRAMEWORK.md>)、[资产要求](</Users/pepo/Desktop/windows.old/要求/docs/ASSETS.md>)。

[CH1 完整剧本与全量资产扩展稿](</Users/pepo/Desktop/windows.old/ch1-9/陈默的桌面_CH1_完整剧本与全量资产_v1.0.md>) 也写有“已封版”，但其自闭窗口、实时群聊、初始在线和五段录音与上述专题权威冲突。[施工记录:9](</Users/pepo/Desktop/windows.old/PROGRESS.md#L9>) 明确排除这些扩展内容，本轮不将其缺席计作实现缺陷。

P1 表示应首先修复的数据或流程问题；P2 表示已证实的交互、叙事连续性或演出偏差；P3 表示文档维护问题。置信度均高；尚未通过实际人耳判断的音色、混音与恐怖效果另列为待验证，不打主观分数。

| 编号 | 优先级 | 领域 | 问题 | 核验方式 |
|---|---|---|---|---|
| F01 | P1 | 交互 / 剧情状态 | 重启绕过保存确认、丢失草稿入口并遗留空椅观察 | 浏览器 |
| F02 | P2 | 演出 / 声音 | 关机音与呼吸重叠、静默不足、片名时房间声暂停 | 浏览器音频状态与时间轴 |
| F03 | P2 | 演出 | 长日记中的关机末句在屏幕外，立即被保存流程接管 | 浏览器 |
| F04 | P2 | 交互 | 暂停菜单仍允许键盘编辑和关闭后台文档 | 浏览器 |
| F05 | P2 | 交互 | 最小化销毁应用局部状态，扫雷棋盘重置 | 浏览器 + 源码 |
| F06 | P2 | 交互 / 显示 | 4:3 外框缩放与内部固定像素混用，裁切窗口、拖动失真 | 800×600 浏览器 |
| F07 | P2 | 时间 / 文件连续性 | 同页返回标题后继续，文件修改时间绑定已停止的旧时钟 | 浏览器 |
| F08 | P2 | 文件连续性 | OO 同名聊天记录与可编辑文件内容不一致 | 浏览器；需明确二者的数据契约 |
| F09 | P2 | 文件交互 | 文件夹复制进自身触发无限递归至栈溢出 | 纯内存运行 |
| F10 | P2 | 窗口交互 | 普通点击累积窗口层级，最终遮住保存对话框 | 浏览器事件压力复现 |
| F11 | P2 | 剧情日志 | 普通关闭、放弃修改、取消关机缺少实际事件记录 | 源码交叉核查 |
| F12 | P2 | 跨章连续性 | 章节结束删除唯一事件快照，未归档实际操作历史 | 浏览器 + 源码 |
| D01 | P3 | 文档 | 运行说明与测试矩阵仍描述旧西语及已补齐的素材缺失 | 文档与运行实查 |

**F01 · 重启绕过保存决定，同时破坏空椅观察连续性（P1）**

复现：打开空椅照片；再新建无标题记事本并输入；选择“开始 → 关闭计算机 → 重新启动”。浏览器记录重启前有 4 个窗口，重启后窗口数组为空，没有任何保存确认；未建立磁盘文件的无标题草稿已无可达入口。空椅观察 ID 仍留在章节状态，重新打开图片仍显示阶段 1。该残留不一定永久锁死阶段，但重启没有结束已实际结束的观察，造成阶段停留与不完整清理。

根因：[App.tsx:594](</Users/pepo/Desktop/windows.old/src/App.tsx#L594>) 直接重置窗口，绕过 [正常关闭清理:313](</Users/pepo/Desktop/windows.old/src/App.tsx#L313>)；阶段推进依赖 [sessionStore.ts:21](</Users/pepo/Desktop/windows.old/src/chapters/ch01/sessionStore.ts#L21>) 的观察结束。与 [CH1 的保存决定和文件规则:108](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L108>)、[架构中的关闭保存流程:115](</Users/pepo/Desktop/windows.old/要求/docs/ARCHITECTURE.md#L115>) 冲突。

最小修复：重启复用脏文档处理队列，保留“是 / 否 / 取消”；完成决定后通过统一关闭路径结束观察并清理会话，禁止直接清窗口充当重启。证据：[重启前](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/restart-before.png>)、[重启后](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/restart-after.png>)。

**F02 · 收尾声景时序与封版不符（P2）**

普通直接关机即可复现，无须特殊探索。相对黑屏的实测时序约为：

| 相对黑屏时间 | 实际行为 |
|---|---|
| 0 秒 | XP 关机音才开始，长度 3.2037 秒 |
| 1.996 秒 | 呼吸开始，长度 0.98 秒，与关机音全段重叠 |
| 3.006 秒 | 片名出现；呼吸后只有约 0.03 秒间隔 |
| 片名出现后 | AudioContext 为 suspended；间隔 350ms 的蝉鸣与电视播放位置都停在 8.288 秒 |

[CH1:116](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L116>) 要求正常关机后电脑声停止、外界环境持续，黑屏约两秒后呼吸，再静默一秒显示片名。当前 [App.tsx:428](</Users/pepo/Desktop/windows.old/src/App.tsx#L428>) 将关机音放在黑屏起点，又在呼吸开始后一秒出片名并暂停统一时钟；[时钟音频联动:219](</Users/pepo/Desktop/windows.old/src/App.tsx#L219>) 随即挂起整个音频引擎。

最小修复：把系统关机音移到正常关机画面阶段并让其在黑屏前结束；按呼吸实际播放完成再等待一秒；章节结束时冻结故事时间，但保留房间外部总线继续播放。音轨重叠已经客观核验，“是否遮蔽呼吸”的听觉程度仍需真人判断。数据见 [浏览器观测](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/observations.json#L146>) 与 [音频实测](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/audio-verification.json>)。

**F03 · 末句没有独立可见阶段，长文本时完全不可见（P2）**

复现：把日记编辑成 60 行，滚回开头，然后关机。末句已经追加在缓冲末端，但 textarea 的 scrollTop 仍为 0、可见高度 442px、内容高度 1357px；保存框立即出现。此时玩家按“否”即可结束，整个结尾都可能看不到“考完就换我来。”。

[App.tsx:413](</Users/pepo/Desktop/windows.old/src/App.tsx#L413>) 整句追加；[App.tsx:419](</Users/pepo/Desktop/windows.old/src/App.tsx#L419>) 立即标记完成；[App.tsx:421](</Users/pepo/Desktop/windows.old/src/App.tsx#L421>) 同一次请求建立保存队列，没有等待末句可见或演出完成。与 [CH1:104](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L104>) “最后一次越界先浮现，随后正常保存”不符。

最小修复：让 finalLine 成为实际可恢复的一次性演出阶段；在保留玩家文本的前提下保证追加位置进入视区，完成安静输入与短暂可读停顿后再进入保存确认。不能靠添加任务提示或强制延长全章解决。证据：[末句在屏幕外](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/long-diary-final-line-invisible.png>)。

**F04 · 暂停菜单键盘穿透（P2）**

复现：在日记正文聚焦时按 Esc，暂停菜单出现后继续输入。焦点仍为 textarea，正文实际追加了 PAUSED_EDIT；随后 Alt+F4 又在暂停层上叠出后台记事本保存框。玩家以为已暂停，仍可能改写或触发关闭文档。

[App.tsx:516](</Users/pepo/Desktop/windows.old/src/App.tsx#L516>) 的 modalActive 没有包含 pauseMenu；[暂停菜单:595](</Users/pepo/Desktop/windows.old/src/App.tsx#L595>) 没有焦点迁入或后台 inert。与 [框架键盘焦点要求:70](</Users/pepo/Desktop/windows.old/要求/docs/FRAMEWORK.md#L70>)、[架构模态要求:101](</Users/pepo/Desktop/windows.old/要求/docs/ARCHITECTURE.md#L101>) 不一致。

最小修复：暂停时迁入并约束焦点，使桌面输入与应用快捷键停用；恢复时归还原焦点，Esc 只负责当前层的退出。证据：[暂停时后台正文已变化](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/pause-background-edit.png>)。

**F05 · 最小化被实现为卸载，扫雷重开、记事本撤销历史丢失（P2）**

浏览器复现：扫雷第一格插旗 → 最小化 → 从任务栏恢复，第一格从“已插旗”变回未插旗，旗标数为 0。记事本撤销栈、选区及视图偏好也存于组件局部状态，经历同样卸载会重建；这部分由源码确认，未另加浏览器断言。

[App.tsx:552](</Users/pepo/Desktop/windows.old/src/App.tsx#L552>) 只保留最小化的两个音频应用；扫雷在 [MinesweeperView.tsx:19](</Users/pepo/Desktop/windows.old/src/apps/MinesweeperView.tsx#L19>) 初始化棋盘，记事本在 [Notepad.tsx:30](</Users/pepo/Desktop/windows.old/src/apps/Notepad.tsx#L30>) 初始化历史。与 [框架:70](</Users/pepo/Desktop/windows.old/要求/docs/FRAMEWORK.md#L70>) “最小化不销毁文档”及可信原生操作不符。

最小修复：最小化只隐藏窗口；或把应用会话状态放到具有窗口生命周期的模型中。游戏暂停和应用自身计时仍应按统一时钟处理。

**F06 · 舞台只缩外框，窗口与指针使用了不同坐标体系（P2）**

800×600 视口下，舞台为 800×600，但日记仍使用 x=105、宽720；关闭按钮位于 x=798、宽21，几乎全部被舞台裁切。鼠标水平移动 100px，窗口实际移动 128px；这是 100÷(800÷1024) 的结果。

[styles.css:237](</Users/pepo/Desktop/windows.old/src/styles.css#L237>) 直接改变舞台 CSS 宽高，[App.tsx:619](</Users/pepo/Desktop/windows.old/src/App.tsx#L619>) 仍以未缩放像素放置窗口，[拖动:621](</Users/pepo/Desktop/windows.old/src/App.tsx#L621>) 又按统一缩放的假设除以比例。与 [框架的逻辑分辨率和统一坐标:68](</Users/pepo/Desktop/windows.old/要求/docs/FRAMEWORK.md#L68>) 不符。

最小修复：建立固定 1024×768 逻辑舞台并整体等比缩放，所有定位、拖动与弹层都使用该映射；或彻底采用实际舞台像素并统一边界计算。证据：[800×600 裁切](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/viewport-800x600.png>)。

**F07 · 返回标题后继续，文件修改时间被冻结在旧会话（P2）**

复现：游玩一段时间 → Esc 返回标题 → 同页继续游戏 → 两次编辑保存同一文件，中间等待约 1.1 秒。当前故事时间已从约 1.04 秒推进至约 3.31 秒，但两次 modifiedAt 都是 2008-06-06T14:30:01.111Z，差值为 0。开始新游戏也存在复用旧时钟的相同风险。

[App.tsx:174](</Users/pepo/Desktop/windows.old/src/App.tsx#L174>) 新建时钟，但 [vfsStore.ts:54](</Users/pepo/Desktop/windows.old/src/engine/vfsStore.ts#L54>) 复用已有 VFS，其时间回调仍指向第一次时钟；[App.tsx:212](</Users/pepo/Desktop/windows.old/src/App.tsx#L212>) 已释放旧时钟。违背 [资产元数据规则:89](</Users/pepo/Desktop/windows.old/要求/docs/ASSETS.md#L89>)。

最小修复：VFS 使用可切换到当前会话的稳定时间读取器，或在会话切换时重建服务但保留磁盘数据。证据：[文件时间观测](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/observations.json#L239>)。

**F08 · OO 与同名可编辑聊天文件成为两份互不一致的记录（P2）**

复现：在“我的文档”打开聊天记录文本，改成带 OO_RECORD_CHANGED 的一句并保存，再打开 OO，仍显示原始五条；删除该文件后关闭并重开 OO，原始五条仍存在。

[definition.ts:63](</Users/pepo/Desktop/windows.old/src/chapters/ch01/definition.ts#L63>) 建立可编辑聊天文件，但 [App.tsx:495](</Users/pepo/Desktop/windows.old/src/App.tsx#L495>) 永远把制作常量交给 OO。当前界面没有说明 TXT 是独立导出副本，玩家看到的是同名“本地记录”两份不同真相，与 [CH1 真实文件状态:120](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L120>) 的体验预期冲突。

最小修复需先明确契约：若 TXT 就是唯一记录，OO 应读实际 VFS 版本，并对缺失文件作正常反馈；若 TXT 是导出副本，应明确命名/属性与来源，OO 的独立本地数据库也应具有真实持久化状态。不要默默以制作常量补偿玩家删除。证据：[OO 旧记录](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/oo-stale-record.png>)、[实际保存内容对比](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/observations.json#L265>)。

**F09 · 文件夹复制到自身触发递归栈溢出（P2）**

复现：新建文件夹 → 复制 → 双击进入该文件夹 → 粘贴。纯内存执行得到 RangeError / Maximum call stack size exceeded，本次分配 3676 个临时节点，事务未提交、已提交子项为 0。节点数受调用栈环境影响，不能当固定值；未观察到已提交文件损坏。

[剪切分支:697](</Users/pepo/Desktop/windows.old/src/engine/vfs.ts#L697>) 有祖先关系检查，[复制分支:711](</Users/pepo/Desktop/windows.old/src/engine/vfs.ts#L711>) 没有；[copySubtree:938](</Users/pepo/Desktop/windows.old/src/engine/vfs.ts#L938>) 先插入副本，再遍历源子项，因此把刚创建的副本继续复制。

最小修复：复制同样拒绝目标为源自身或其后代；在调用递归前校验。操作应给出可信错误，不进入栈溢出。依据 [VFS 结构化错误要求:70](</Users/pepo/Desktop/windows.old/要求/docs/ARCHITECTURE.md#L70>)。证据：[独立复现脚本](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/copy-self-repro.mjs>)、[内存观测](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/copy-self-observation.json>)。

**F10 · 普通窗口层级无界增长，保存框会被盖住（P2）**

复现：最大化日记，通过普通 mousedown 对应的聚焦路径重复 810 次，再点关闭。测得窗口 z-index=814、模态层=800；保存框中心命中的元素是后台 textarea，保存决定不可见。这是压力路径，复现用事件派发加速，没有修改 z-index 状态；正常每次应用内鼠标按下同样会累加。

[windowStore.ts:15](</Users/pepo/Desktop/windows.old/src/engine/windowStore.ts#L15>) 每次 focus 都增层级；[App.tsx:625](</Users/pepo/Desktop/windows.old/src/App.tsx#L625>) 每次 mousedown 都调用；[styles.css:2294](</Users/pepo/Desktop/windows.old/src/styles.css#L2294>) 模态层固定为800。

最小修复：把普通窗口放进固定低层的独立 stacking context，并在其内部管理次序；或压缩重排窗口层级，已聚焦窗口的普通点击无需提升。证据：[被普通窗口遮住的保存框](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/modal-covered-by-window.png>)。

**F11 · 普通关闭、放弃修改与取消关机缺少日志（P2）**

源码交叉核查确认：[App.tsx:313](</Users/pepo/Desktop/windows.old/src/App.tsx#L313>) 的正常关闭、[App.tsx:395](</Users/pepo/Desktop/windows.old/src/App.tsx#L395>) 的普通关闭保存选择、[App.tsx:354](</Users/pepo/Desktop/windows.old/src/App.tsx#L354>) 的关机另存为取消、[App.tsx:438](</Users/pepo/Desktop/windows.old/src/App.tsx#L438>) 的关机取消没有相应事件补录。关机队列里的“否”有 document.discarded，但普通关闭提示里的“否”没有。

[底层手册:81](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_底层设定手册_v1.0.md#L81>) 要求真实关闭等行为静默记录，[事件架构:93](</Users/pepo/Desktop/windows.old/要求/docs/ARCHITECTURE.md#L93>) 要求请求、取消和成功区分。当前无法从历史还原玩家是否主动关掉、放弃或取消，后续证据不能据此补造。

最小修复：在实际成功提交后记录目标、actor 和结果；请求、取消、关闭、放弃分开，失败不记成功，暂停菜单操作不冒充故事内行为。

**F12 · 章节完成清空唯一事件档，跨章历史不能保留（P2）**

普通关机至片名后核验：内存中仍有 3 条真实事件，loadSessionSnapshot() 已返回 null。刷新或离开后，内存事件也消失。文件磁盘内容仍独立保留，但不能据此还原“是否看过、听过、关闭过”等事实。

[App.tsx:208](</Users/pepo/Desktop/windows.old/src/App.tsx#L208>) 把事件持久化到活动快照；[App.tsx:428](</Users/pepo/Desktop/windows.old/src/App.tsx#L428>) 完成后删除它；[sessionSaveService.ts:36](</Users/pepo/Desktop/windows.old/src/engine/sessionSaveService.ts#L36>) 仅有 active 槽，没有完成会话归档。与 [CH1 后续衔接:141](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L141>)、[持久数据要求:65](</Users/pepo/Desktop/windows.old/要求/docs/ARCHITECTURE.md#L65>) 冲突。

最小修复：完成时原子保存 CH1 实际事件及必要连续性状态，再清理可继续游戏的活动槽；无需实现 CH2 剧情来修此问题。

**D01 · 文档仍留有上一阶段口径（P3）**

[运行说明:25](</Users/pepo/Desktop/windows.old/README.md#L25>) 仍称界面正在西语本地化、正式同源录音未完成；[运行说明:29](</Users/pepo/Desktop/windows.old/README.md#L29>) 仍列出已接入的壁纸、课间照、远电视等为缺失。[测试矩阵:3](</Users/pepo/Desktop/windows.old/docs/TEST_MATRIX.md#L3>) 仍写36条E2E，后面仍有旧西语和缺素材结论，而本次实际为37条、中文界面、素材检查15项可用。

最小修复：以实际运行及当前 [施工记录](</Users/pepo/Desktop/windows.old/PROGRESS.md>) 统一说明；旧 CH1 扩展稿的权威等级也应显式标注，避免后续按错误剧本返工。

**两项内容待决**

1. **日记的“此前保存版”未单独定义。** [CH1:23](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L23>) 指定此前保存、今晚未保存，[资产要求:86](</Users/pepo/Desktop/windows.old/要求/docs/ASSETS.md#L86>) 要求分别定义；现在 [磁盘种子:62](</Users/pepo/Desktop/windows.old/src/chapters/ch01/definition.ts#L62>) 与 [未保存缓冲:103](</Users/pepo/Desktop/windows.old/src/App.tsx#L103>) 使用同一原文。需策划明确旧版和今晚草稿的差异，再接入两套状态；本轮不擅自删改封版正文。
2. **考前备忘缺少封版列出的考场、座位信息。** [CH1:33](</Users/pepo/Desktop/windows.old/要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L33>) 要求包含这类生活信息，[当前草案:36](</Users/pepo/Desktop/windows.old/src/chapters/ch01/definition.ts#L36>) 仅让陈默另查准考证。具体数字在 [资产要求:88](</Users/pepo/Desktop/windows.old/要求/docs/ASSETS.md#L88>) 仍未锁定，宜补定普通生活文本，无须加密码或操作门槛。

**剧情、资产与演出已成立的部分**

开场日期、18岁真身视角、五条21:36–21:40本地聊天、日记正文与两句异常文本均符合封版。没有发现新增夺舍、第三意识或契约解释。异常照片22:18、录音22:21在开场前即存在；常规路径没有强制探索顺序、听完或变速门槛，开局可以直接关机。日记回复避开活跃输入和输入法合成；末句独立一次性状态及取消关机后不重演已有自动化证据。常规照片/屏保共享阶段路径成立，永久删除照片及清空回收站不会由阶段推进复活。

逐张查看了实际两阶段椅图、全家福和两张校园图。两张椅图保留三根竖条、左上缺角与画面右侧前腿胶布，房间、机位和背景关系基本一致；日常照片中的陈默处于边角，未见强塞恐怖元素。原版 Bliss、XP 图标、Luna 外壳与中文正文已实际接入，不能沿用旧文档的“仍无素材”判断。

对 [口语原轨](</Users/pepo/Desktop/windows.old/public/assets/chapters/ch01/audio/practice.wav>)、[异常拼接轨](</Users/pepo/Desktop/windows.old/public/assets/chapters/ch01/audio/unknown.wav>) 重新读取实际 PCM 和校验和：原轨37.300秒，拼接6.800秒；[剪接表](</Users/pepo/Desktop/windows.old/assets/source/voice/revision-3/splice-map.json>) 10段内部采样与源轨完全一致，接缝处有处理差异。来源相同已有客观证据，现有E2E也覆盖减速至13.6秒、字幕按字节匹配及改写后隐藏旧字幕。配音候选包含TTS及独立环境采样，实际音色自然度、词音辨识和混音仍不能以这些程序检查替代真人试听。

**修复顺序与复核重点**

第一批处理 F01、F04、F05、F06、F10，统一窗口生命周期、模态、输入和坐标，先让玩家的普通操作可信。第二批处理 F03、F02，把末句可见阶段与关机声音时间轴做完整。第三批处理 F07、F08、F09、F11、F12，补齐真实文件状态、错误反馈与连续性数据。随后统一 D01，并补定两项生活文本。

回归重点是每个问题的反向断言：重启可以取消且草稿可达；最小化保留棋盘/撤销；暂停输入无法改后台；800×600仍能正常操作且指针位移一致；长期点击仍由保存框接管；长文末句在保存提示前可见；呼吸前无系统声音重叠、呼吸后约1秒片名、房间声继续；继续游戏后元数据随故事时间增长；目录自复制正常拒绝；完成后的实际历史可持久读取。

**本轮实际验证与证据入口**

| 检查 | 结果 |
|---|---|
| TypeScript 项目检查 | 通过 |
| ESLint | 通过 |
| 单元测试 | 8文件，58项通过 |
| Chrome E2E | 37条通过，约2分钟 |
| 资产完整性检查 | checkedAvailable=15，declaredMissing=1，failures=[] |
| Vite 生产构建 | 通过，隔离输出至审查目录 |
| 补充浏览器复现 | 9组均获得明确观测，无页面未捕获错误 |
| 目录自复制 | 纯内存复现 RangeError，事务未提交 |
| 核心声音同源 | 10段内部采样全部对应原轨 |

本次先用内置Node运行Vitest遇到macOS原生模块Team ID加载错误，改用当前项目可用的Homebrew Node后实际通过；没有修改依赖或签名。声音和时间戳补充脚本最初导入了旧Vite服务的另一份模块实例，已改为解析页面实际加载URL并重跑这两项，最终观测采用修正结果。

完整复现可用 [浏览器审查脚本](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/run-audit.mjs>)；记录见 [观测JSON](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/observations.json>)、[音频验证JSON](</Users/pepo/Desktop/windows.old/artifacts/ch1-review/audio-verification.json>)。该脚本连接已有5173预览，在新建的隔离浏览器上下文中操作虚拟磁盘；常规E2E使用配置中的5174管理服务。

```bash
node artifacts/ch1-review/run-audit.mjs
node artifacts/ch1-review/copy-self-repro.mjs
```

真人盲测、Safari/WebKit兼容性、实际耳听与探索时长本轮未验证。后续试玩应记录是否自然发现声音拼接、是否看到关机末句、是否因系统交互卡住；不以强制等待、额外任务提示或新增恐怖事件弥补。
