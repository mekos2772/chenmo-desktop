# 《陈默的桌面》虚拟桌面引擎与游戏技术架构 v1.0

范围：CH1–CH9 全作架构；第一阶段仅交付 CH1 Demo。工程设计提案，不代表代码已经实现。目标是五代系统共享行为内核，保留各代独立外观、应用和交互插件；不把五代做成五个游戏，也不把未来剧情预先写死。

## 1. 总体架构

```text
Browser / 后期 Tauri 壳（无真实系统文件权限）
  └─ GameHost：启动、加载、暂停、重置、存档、渲染空间
       ├─ Engine services（与 React 视图解耦）
       │    Clock / Scheduler / EventBus / Journal / SaveService
       │    VFS / WindowManager / AppRegistry / Audio / AssetRegistry
       ├─ DesktopShell（任务栏、桌面、开始菜单、托盘、模态层）
       │    └─ ThemePack（XP、7、8、10、11）
       ├─ Apps（应用业务模型与可替换界面）
       └─ ChapterController（剧情规则、场景数据、跨章交接）
```

Engine 不依赖具体章节或 React 组件。应用通过依赖注入获得服务；主题只决定外观、控件布局与可用组件，应用业务行为保持共用。剧情通过注册事件和服务命令触发，公共窗口、文件、音频组件不包含 `if (chapter === 'CH1')` 一类剧情判断。章节控制器可注入合法的异常表现插件，但不能绕过玩家输入安全及文件一致性规则。

| 层 | 责任 | 不负责 |
|---|---|---|
| Host | 生命周期、逻辑画布、输入与暂停、加载 | 具体角色台词 |
| Engine | 通用命令、事件、状态、存储 | 画皮规则的具体演出 |
| Theme | 时代 UI、尺寸、图标、音效绑定 | 修改剧情状态、文件内容 |
| Apps | 记事本、资源管理器、录音机等业务操作 | 决定章节走向 |
| Chapter | 文件种子、叙事事件、局部状态、转场 | 自建存档、直接访问 DOM |
| Asset | 资源 ID、版本、变体、来源与加载 | 把素材路径写成剧情条件 |

## 2. 类型契约与状态所有权

下列为建议接口形状（实际可拆文件，不要求一次实现所有未来方法）。ID 不依赖文件路径、窗口标题或中文显示名。

```ts
type ChapterId = `CH${1|2|3|4|5|6|7|8|9}`;
type ThemeId = 'xp'|'win7'|'win8'|'win10'|'win11';
type NodeId = string; type AssetId = string; type WindowId = string;
type Json = null|boolean|number|string|Json[]|{[key:string]:Json};
interface FileNode {
  id: NodeId; volumeId: string; parentId: NodeId|null;
  name: string; kind: 'file'|'directory'; mime?: string;
  contentRef?: string; createdAt: number; modifiedAt: number;
  revision: number; hidden?: boolean;
  trashOrigin?: {parentId: NodeId; name: string; deletedAt: number};
}
interface WindowState {
  id: WindowId; appId: string; documentId?: NodeId;
  bounds: {x:number;y:number;w:number;h:number};
  mode: 'normal'|'minimized'|'maximized'; z: number;
  dirty: boolean; modalParent?: WindowId;
}
interface ChapterDefinition {
  id: ChapterId; theme: ThemeId; initialDate: string;
  seedId: string; assetIds: AssetId[];
  register(ctx: ChapterContext): () => void; // 返回清理函数
}
interface ChapterContext {
  // 实际类型在 engine/contracts 中定义；仅暴露允许的命令与查询。
  services: EngineServices; local: ChapterStateStore;
}
```

上述 `EngineServices`、`ChapterStateStore` 由实现阶段定义；避免把全局 store 无限制暴露给章节。Zustand 分 slice：session（章/主题/生命周期）、windows（布局/焦点）、apps（文档会话）、chapter（剧情变量）、settings（音量/字幕/偏好）、campaign（跨章标记）；VFS 由服务掌管，UI 只订阅必要查询。播放进度、拖动位置等高频状态按需局部维护，不能每帧写入 IndexedDB。

持久数据包括：实际文件内容、回收站来源、窗口/草稿、章节事实、事件日志与随机种子。跨章仅迁移明确声明的状态及文件集合；不把上一章整台电脑直接复制到下一台。剧情资料与玩家实际修改文件分开。未决定的跨章内容由后续剧本指定，不通过猜测补全。

## 3. 虚拟文件系统（VFS）

- 只在浏览器内模拟目录、盘符、文件及数据操作。每章加载只读 seed，再叠加可写层；同一路径的节点以稳定 ID 与 revision 标识，重命名不改变身份。内容引用指向资源或 IndexedDB Blob，不序列化实际 DOM/AudioBuffer。
- 支持目录枚举、路径解析、读/写、创建、重命名、复制、移动、删除到回收站、还原、永久删除；返回结构化错误（冲突、文件不存在、权限、空间不足等），由时代主题呈现。名称冲突、大小写比较、扩展名与保存对话框模拟 Windows 行为。
- 文档编辑会话保留未保存 buffer、打开时 revision、dirty 状态。保存是独立事务；取消、另存为、覆盖分别处理。并发修改需明确提示，不默默覆盖。
- 回收站记录原父目录及名称；还原遇同名冲突时使用真实可信的提示。永久删除形成 tombstone，不会因 seed 重载或空椅阶段变化而复活。文件被删除时，已打开会话可以持有自己的快照，保存时需要明确处理不存在的目标。
- 音频效果修改内存中的编辑缓冲，保存才写入 VFS。减速/加速、反向不修改只读母带；导出 WAV 时正确写 PCM 头、采样率和时长。对玩家文件的后续访问以 VFS 实际版本为准。
- 制作母带和剧情种子只读，不能被玩家从虚拟回收站删掉；但它们不得偷偷重建已经被删的玩家文件。后续章节独立的剧情资产使用不同 ID、来源与叙事理由。
- CH2 以后可扩展虚拟盘挂载/卸载、复制进度、容量、卷标、隐藏分区与格式化模拟。所有失败与死锁由章节规则显式产生，不设计真实破坏命令。数据流只提供投射媒介，不能自动产生意识副本。

## 4. 事件总线、调度与日志

```ts
interface GameEvent {
  id: string; seq: number; chapter: ChapterId;
  type: string; gameTimeMs: number;
  actor: 'player'|'system'|'anomaly';
  targetId?: string; payload: Json;
}
interface EventRule {
  id: string; once?: boolean; priority: number;
  listens: string[]; // 订阅事件类型或调度 tick
  // guard 为只读条件；effect 发服务命令。
}
```

采用类型化事件字典（例如 `file.opened`, `file.deleted`, `file.saved`, `audio.played`, `window.focused`, `input.activity`, `shutdown.requested`, `shutdown.cancelled`, `chapter.completed`）。事件发生在成功的操作提交后；请求与完成分开，取消和失败不能记成已完成。事件顺序由单调 `seq` 确定；同规则一次性状态和实际命令一起持久化，避免重入。日志不记录任意真实键盘输入、私密信息或无意义逐帧数据。CH9 从已发生事件投影中性求救日志，不能伪造「你撤回了七条」等不存在行为。

调度器使用单一可注入时钟，维护待执行事件、规则阶段、取消令牌、冲突组和恢复点。事件生命周期 `pending → eligible → running → committed/cancelled`；条件失效时暂停或取消，不能把旧 DOM 回调继续执行到新章节。用户输入、前台焦点、模态、暂停、页面可见性是统一 guard。异常只在合适空闲窗口执行；一次性事件在首次不可逆可见效果前提交开始标记，恢复时继续或按明确定义终止，不重播。多事件竞争时优先保护玩家操作和保存流程，再调度异常；关机与屏保等互斥。

游戏时钟 CH1 从 2008-06-06 22:30 开始，正常有效游玩时间 1:1 流逝；暂停、后台不可见期间冻结，恢复不补跳、不堆积触发。使用叙事本地时间（固定故事时区 Asia/Shanghai 或固定 +08:00），不读取宿主时区作为故事日期。空闲使用有效输入时钟，不只检测鼠标；异常屏保 18–30 秒是可调整参数，不是硬剧情。窗口活动改变与用户输入立即使相关 guard 失效。

## 5. 窗口与应用框架

窗口管理提供 open/focus/minimize/maximize/restore/move/resize/close、任务栏映射、模态堆栈、焦点归还、键盘导航。拖拽边界保证标题栏可找回，窗口顺序不因 React 重渲染改变。对话框可取消；不抢占用户正在输入的文档。Esc 游戏菜单不仿装成真实系统错误，开关与事件调度联动。

应用注册表以 `appId` 绑定文件类型、打开命令、支持的主题及组件。记事本多个会话；资源管理器地址、返回、目录切换；图片查看器以打开时内容快照渲染；录音机使用音频编辑模型；OO 本地聊天阅读，不连接真实服务；扫雷可玩，普通音乐播放器支持播放/暂停/切换。CH1 不要求完整 Windows 仿真，未实现的外围入口不摆放。各应用的真实基础行为与异常插件分离。

## 6. CH1 控制器：事件与数据

核心文件使用 seed 提供，异常图片 22:18 与录音 22:21 开场已存在。最小化记事本包含此前已保存的文件与今晚未保存 buffer。日常文件不作门槛。建议状态：`chairStage: 1|2`、`chairStage1Observed`、`chairObservationIds`（活动观察会话）、`diaryReplyPhase`、`screensaverUsed`、`finalLinePhase`、`observedAnomalyIds`、`shutdownPhase`；另外由事件日志衍生是否听过录音、看过椅子。不要宣称只靠五个布尔值覆盖所有状态。

| 事件 | 条件与效果 |
|---|---|
| 日记回复 | 确认原日记会话在前台、阅读停留约7–10秒且未输入；自动换行输入“睡吧，交给我。”；失焦或开始编辑时等待安全恢复，若已开始则保留实际已输入内容，最多一次。玩家可删除或继续写，不回应新问题。 |
| 椅子观察 | 第一次实际显示阶段1；同一观察会话画面固定；最后一个阶段1观察会话结束后才推进阶段2。再次打开有效原节点或屏保读取当前阶段。不能通过缩略图后台渲染误记已观察。 |
| 屏保 | 接触异常后自然空闲，界面非模态、非关机、非播放/阅读保护态；一次，可错过。退出输入仅消费为退出，不误点背后按钮。文件删除不影响独立屏保，但不复活文件。 |
| 录音 | 正常播放和可选编辑，原片素材真实剪接；无需匹配、无需强制变速或播放完整。日志区分打开与播放事实。 |
| 关机 | 任意时刻可请求；触发一次独立记事本末句事件，再处理所有未保存文档；取消后不关闭剩余会话或重复末句。实际已处理的保存/关闭结果保留。成功才进入关机声景并结束章节。 |

关机状态：`idle → requested → finalLine → confirmDocuments → shuttingDown → ended`；取消返回 idle。若指定日记不存在，独立记事本异常会话承载末句，不复活原文件或更改玩家已删除内容。确认每个 dirty 会话的保存/不保存/取消；保存失败不得继续假装成功。提前关机也可结束；不存在最短时长门槛。末句「考完就换我来。」只一次；窗外声继续，电脑风扇渐停，黑屏后约2秒呼吸，片名收尾。

## 7. 音频引擎

Web Audio API 通过首次用户交互解锁 AudioContext；解锁前不假定已自动播放。独立总线 master、ambientOutside、hardware、ui、voice、diegeticMusic；各总线可独立增益，关机只停止硬件/应用相关声轨，外界蝉鸣继续。解码缓存、短音效复用 buffer、循环底噪使用交叉淡入淡出或不规则层叠，避免明显重复。暂停停止或挂起相应声音并保存必要播放位置；恢复后无叠音。录音机编辑对 PCM 实际变换，0.5 倍速度伴随降低音高，不用保音高算法伪装原版。字幕以音频 ID 与时间区间绑定，编辑后的字幕时间须重新映射或提供独立原文辅助，不能提前泄露拼接结论。

## 8. 存档、回放与跨章

IndexedDB 以 saveId + schemaVersion 管理快照，文件 Blob 单独存储、内容引用去重。事务原子提交快照与必要文件引用；写入失败保留上次有效档。保留章节起点快照、手动存档、可恢复的自动存档。存档含当前章、游戏时钟、局部状态、文件增量、窗口/文档草稿、事件 seq、随机种子、待恢复剧情阶段、资源版本。迁移函数显式升级 schema；未知未来版本提示不兼容，不静默清档。重开章节基于 seed + 正确的跨章输入，不改变其他存档；最终结局在本次剧情内不可撤销，游戏外读档/章节回放不成为叙事能力。

导演模式后续扩展：记录实际命令、逻辑时间、随机种子与资产版本，可回放并定位关键事件；只做接口和可确定性时钟，不为当前 Demo 实现视频编辑器。玩家探索路径不同不代表主线额外分支。

## 9. 九章扩展边界（仅预留）

| 章节 | 系统与主题 | 未来扩展点（非本期任务） |
|---|---|---|
| CH1–2 | XP | CH1 文件/图片/录音/关机；CH2 盘符复制、蓝屏转储与一次视角切换 |
| CH3–4 | Win7 | Aero 特殊显影插件、模拟双光标远程协助、更新断联 |
| CH5 | Win8/8.1 | 触摸手势、磁贴、左边缘 Snap 分屏、虚拟外设 |
| CH6–7 | Win10 | 电脑与模拟手机共享数据、剪贴板投射、撤回操作、格式化与升级 |
| CH8–9 | Win11 | 照片增强/虚化、真实曝光调整、Windows.old、XP 灰框与两个终局选择 |

不提前实现后续剧情或新增超自然规则。主题包可更换窗口样式、桌面布局、控件、系统提示音与应用壳；Win8/Win11 的独特界面不必强行用 XP DOM 换色实现。真实软件与异常结果分离。CH9 原片、实际日志与置换证据共同成立；不能仅凭椅子推出全部真相。
