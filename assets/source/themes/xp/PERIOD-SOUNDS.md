# XP 与 OO 年代声音核验及接入 · 2026-12-12

声音子任务负责新增的 [periodSounds.ts](</Users/pepo/Desktop/windows.old/src/engine/periodSounds.ts>)、[period 运行资源目录](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/>)、本文和 [manifest 增量](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/period-sounds.manifest.json>)。参考项目保持只读。主代理已完成状态机接入与主manifest合并，整机实际结果见[测试矩阵](</Users/pepo/Desktop/windows.old/docs/TEST_MATRIX.md>)。

## 1. 真实来源与选择

Windows 原版声音沿用项目已有来源 [bartekl1/windows-ui-assets](https://github.com/bartekl1/windows-ui-assets/tree/21970f48b8f66b4d44742cb30388c1454512d681/Sounds/Windows%20XP)，本次将来源固定到提交 `21970f48b8f66b4d44742cb30388c1454512d681`。已实际 GET 三个新 WAV 并读取 PCM 帧数；没有重新录音、合成或转码。错误、提示两项从本项目已经登记的 XP WAV 逐字节复制。Microsoft 系统声音仍属原版版权参考，GitHub 可下载不等于公开发行授权，许可状态为 `proprietary-microsoft-reference`。

OO 两项直接复制用户指定参考项目的 [qq-msg.mp3](</Users/pepo/Desktop/fuke/web/public/assets/audio/qq-msg.mp3>) 和 [qq-online.mp3](</Users/pepo/Desktop/fuke/web/public/assets/audio/qq-online.mp3>)，源/目标 SHA-256 一致，不重新压缩。角色与用途依据参考 [声音记录](</Users/pepo/Desktop/fuke/director/README.md#L217>)、[QQ 提示音记录](</Users/pepo/Desktop/fuke/director/README.md#L230>)，是原片混音截取的年代声音参考，非腾讯独立原版 SDK 音效或已获商业授权音库。参考记录明言“只作试玩参考；商业授权另议”；本轮没有新增商业许可结论，标记 `proprietary-tencent-video-reference`。本代理完成解码/来源核对，未作真人听感终审。

| 接口名 | 运行文件 | 来源 | PCM/解码时长（秒） | 字节 |
|---|---|---|---:|---:|
| `startup` / `logon` | [xp-startup.wav](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/xp-startup.wav>) | [Windows XP Startup.wav](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Sounds/Windows%20XP/Windows%20XP%20Startup.wav) | 4.814058957 | 424644 |
| `relogon` | [xp-logon.wav](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/xp-logon.wav>) | [Windows XP Logon Sound.wav](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Sounds/Windows%20XP/Windows%20XP%20Logon%20Sound.wav) | 2.156054422 | 190208 |
| `logoff` | [xp-logoff.wav](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/xp-logoff.wav>) | [Windows XP Logoff Sound.wav](https://raw.githubusercontent.com/bartekl1/windows-ui-assets/21970f48b8f66b4d44742cb30388c1454512d681/Sounds/Windows%20XP/Windows%20XP%20Logoff%20Sound.wav) | 2.036961451 | 179704 |
| `qqMessage` | [qq-message.mp3](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/qq-message.mp3>) | 参考项目普通消息六连“嘀”，文档记为 ep02 03:39.26 起 0.78s | 0.780000000 | 13572 |
| `qqOnline` | [qq-online.mp3](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/qq-online.mp3>) | 参考项目好友上线三敲，文档记为 ep05 02:42.0 起 0.6s | 0.600000000 | 10647 |
| `error` | [xp-error.wav](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/xp-error.wav>) | 逐字节复制已有 [xp-error.wav](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/xp-error.wav>)，已登记 Windows XP Error.wav | 0.999818594 | 44136 |
| `information` | [xp-information.wav](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/period/xp-information.wav>) | 逐字节复制已有 [xp-ding.wav](</Users/pepo/Desktop/windows.old/public/assets/themes/xp/sounds/xp-ding.wav>)，已登记 Windows XP Ding.wav | 0.387482993 | 17132 |

三项长 WAV 均为 PCM16 / 22050 Hz / stereo，帧数分别为106150、47541、44915；错误/提示为同率 mono，帧数22046、8544。两个 MP3 均为44100 Hz mono；FFmpeg 实际解码样本数分别34398、26460。

`startup` 与 `logon` 共用同一完整启动 WAV 是本轮主代理指定的首次启动/首次登录调用约定，不表示 Windows 原始 Startup 与 Logon Sound 文件相同。一次首次开机流程只调用其中一个。已经登录后的重新登录可调用 `relogon`，它才是独立的真实 Logon Sound 文件。没有拿好友上线提示冒充 OO 登录成功声。

`information` 是为普通提示选择已登记的 XP Ding，并非上游文件名为 Information Bar 的 IE 信息栏短音。错误、警告、气泡也不能互相替代；本轮未新增系统警告/气泡的触发约定，原有 helper 仍提供它们。

SHA-256（运行文件）：

```text
8f859ebb90247036ced11db854848abe1434dc3ffdfa5795f7c5f06db9a423d5  xp-startup.wav
8d71fba4267fb3454030c7289079421a08fc3e773caa47107d832f855ae85396  xp-logon.wav
e0c0e5dea2550c8f235c0bb1584d9011a35ca23bc18597bf7ac6581efcd7b7aa  xp-logoff.wav
8c816c340138998d83d6ac95745e0ab313f971b15c57c6de3e16d0479b5c1a64  qq-message.mp3
724fd96a0f6c0ff3b21dd2ef3a8859dee928f3b727c339366b51121adf60192c  qq-online.mp3
4b51ec1b1b14889bc2c2cdad8c80dafc974d78b9292c3ccb344e44e93383cac4  xp-error.wav
20fc59d9f846bc32b899880fae0878208856718b75e6158526308b900af8a9bd  xp-information.wav
```

## 2. 参考项目的真实范围与不足项

- [assets/audio](</Users/pepo/Desktop/fuke/assets/audio/>) 中为 ep01–ep14 整段 M4A，参考 [目录说明](</Users/pepo/Desktop/fuke/assets/README.md#L19>) 记为从 raw/epNN.mp4 直接复制的 AAC 音轨，不能当成可以直接挂载的独立提示音。
- [xp-startup.mp3](</Users/pepo/Desktop/fuke/web/public/assets/audio/xp-startup.mp3>) 实测3.600秒、44100 Hz stereo；参考 [音频索引](</Users/pepo/Desktop/fuke/audio/ep01.txt#L4>) 记开场有声段06.01–09.54。本轮遵主代理要求采用干净、完整的原版4.814秒 WAV，没有用这个较短的混音截段。
- [qq-message.mp3](</Users/pepo/Desktop/fuke/web/public/assets/audio/qq-message.mp3>) 为0.140秒轰炸单击，与普通0.780秒 `qq-msg` 不同。普通来信只播放整段普通声一次，不拆成六个重叠事件，也不在打开旧记录时伪造来信。
- [xp-ding.mp3](</Users/pepo/Desktop/fuke/web/public/assets/audio/xp-ding.mp3>) 实测0.650秒。参考代码在屏保提示播它，但缺独立的源剪接表与散件许可记录；本轮普通系统提示用已有干净 XP Ding WAV，不引入原片屏保演出。
- 参考项目没有独立登录、注销、QQ 登录成功或 PPPoE 连接成功声。它的 [BootOverlay](</Users/pepo/Desktop/fuke/web/src/chapter1/Chapter1.tsx#L905>) 在2400ms进入 welcome 时播 startup，4200–6600ms宽带连接阶段无专用声音，QQ登录阶段只有按键声。
- PPPoE 宽带连接保持无电话线握手噪声。不接入 Modem、电话拨号、忙音或运营商语音；即使上游目录有 Ringin/Ringout，也与 PPPoE 无关。
- 参考项目的 [sources.json](</Users/pepo/Desktop/fuke/web/public/assets/sources.json#L2688>) 仅对 c2-saver-error 做了音频逐项登记；本次选用的普通 QQ 两项依据上述 README 来源记录，本补充文件登记其运行哈希和复用边界。
- 对参考项目全树查找 `.cur` / `.ani` 未找到结果，CSS 无 `cursor:url(...)` 引用；没有可直接复用的 XP 原版光标路径。既有 [系统素材记录](</Users/pepo/Desktop/windows.old/assets/source/themes/xp/SOURCES.md#L64>) 指向 bartekl1/windows-ui-assets 的 Cursors/Windows XP，可由光标任务独立处理。

## 3. 接口与调用边界

```ts
export type PeriodSoundName =
  | 'startup' | 'logon' | 'relogon' | 'logoff'
  | 'qqMessage' | 'qqOnline' | 'error' | 'information';
preloadPeriodSounds(names?: readonly PeriodSoundName[]): Promise<void>;
getPeriodSoundDurationMs(name: PeriodSoundName): Promise<number>;
playPeriodSound(name: PeriodSoundName, options?: {
  volume?: number; signal?: AbortSignal;
}): Promise<{ played: boolean; durationMs: number }>;
stopPeriodSounds(): void;
```

- 路径相对 `document.baseURI` 解析，不绑定根路径；模块导入不创建 AudioContext。预加载由开始/登录手势解锁共享引擎后调用。
- 所有播放经现有 AudioEngine 的 `ui` 总线，继承主音量和暂停，不创建独立 HTMLAudio 或第二个 AudioContext。
- 播放返回代表 source 已启动，不代表声音结束；状态机用实际返回的 `durationMs` 配合统一故事时钟等待。取消/不可用返回 `{played:false,durationMs:0}`。设备采样率可带来少于一帧的时长差，不能把表中 PCM 源时长硬编码为调度常量。
- 按绝对资源 URL 缓存解码 Promise，startup/logon 别名共用一次下载和解码。临时下载/解码失败不永久缓存失败，可在下一次真实事件重试。
- AbortSignal 在等待加载及 AudioContext.resume 期间均有效；已取消请求立即返回且不会在解码结束后迟发。已开始的本请求也会停止。共享解码不因其中一个调用取消而破坏其他预加载。
- `stopPeriodSounds()` 同时取消 pending 请求和已开始 source；解码缓存保留。主代理应在注销、重新启动、跳过演出、返回标题和关机的状态边界调用。只调用 `audioEngine.stopBus('ui')` 无法取消仍在本 helper 等待解码的请求。
- 相同物理声音重触发会取消上一次；请求 source ID 不同，旧异步回调不会停止新请求。自然结束的 request 取消记录每个物理文件至多一个，下次触发或全局 stop 即移除；声音 source 自身由 AudioEngine 自然结束回调释放追踪。
- 默认音量：startup/logon/relogon/logoff0.5，qqMessage/qqOnline/error0.45，information0.4，可通过 options 调整。播放一次 QQ 普通消息已有内部六连提示，不在外层循环。
- 触发应来自状态机真实转换：首次开机/登录一次、已确认注销一次、真实新增来信/好友离线→上线、真实错误/信息弹窗新建一次。读取历史记录、恢复快照、React 重挂载、移动窗口或重渲染均不补播。好友上线不能作为 OO 登录成功音。

## 4. 当前引擎核对与集成注意

[AudioEngine](</Users/pepo/Desktop/windows.old/src/engine/audioEngine.ts#L20>) 已有 ambientOutside、hardware、ui、voice、application、diegeticMusic 六总线，共用主音量与暂停；`play` 本身等待 unlock，但没有传入 AbortSignal，所以本 helper 在 await 两侧复查请求并停止迟到 source。

[现有系统声音](</Users/pepo/Desktop/windows.old/src/engine/xpSystemSounds.ts#L8>) 的6项文件都存在，声音子任务接入前App只调用关机和移入回收站；最终整合已增加对应系统警告与气泡的真实事件调用。关机3.203673469秒、回收站0.516371882秒、警告0.964444444秒、气泡0.144126984秒；错误和Ding见上表。原helper未提供pending取消且永久缓存失败，新增年代声音的可取消播放由period helper负责。

[CH1 声景](</Users/pepo/Desktop/windows.old/src/chapters/ch01/soundscape.ts#L4>) 循环蝉鸣33.097142857秒/ambientOutside0.18、远电视32.2秒/ambientOutside0.07、风扇9.143446712秒/hardware0.14；typing 为1.6秒键盘/ui0.5，breath为0.98秒/voice0.7。声音来源分别见 [环境母源](</Users/pepo/Desktop/windows.old/assets/source/audio/SOURCES.md>)、[风扇与键盘](</Users/pepo/Desktop/windows.old/assets/source/audio/ROOM-SOURCES.md>)、[远电视](</Users/pepo/Desktop/windows.old/assets/source/audio/TV-SOURCES.md>)。原生音效不能让室外蝉鸣随电脑关闭。

主 [manifest](</Users/pepo/Desktop/windows.old/assets/manifest.json#L140>) 的系统声音 collection 原 `runtimePath` 为 themes/xp/audio/，实际在 themes/xp/sounds/。增量按 `id` 合并，包含修正该路径以及把 `ch01.audio.oo-notification` 从缺失条目换为已核 QQ 普通声的条目；未直接修改主文件。

## 5. 本轮实际验证

- 所有7项完成文件哈希、源/目标字节一致性、PCM帧/FFmpeg全量解码核对。
- 在现有5173的真实 Vite 模块与静态资源上，用独立 Chrome 上下文实际经 AudioEngine.decode / Chrome Web Audio 解码全部调用名。该设备解码返回 startup/logon4814ms、relogon2156ms、logoff2036.875ms、qqMessage780ms、qqOnline600ms、error999.75ms、information387.375ms。
- 用实际 TypeScript 源转译后独立注入可控引擎，8组契约场景通过：别名缓存/相对子目录/ui/音量限制、预先取消、解码中取消、stop取消pending且缓存可复用、开始后取消、AudioContext等待中取消与迟到清理、失败后重试、同声音替换与全局停止。
- 新模块单独严格 TypeScript 检查与 ESLint 通过。首次全项目类型检查时，其他代理正在合并的 App 引用 OoClient/Broadband/XpControlPanel 尚未落盘并有未使用导入，因此该次全项目检查失败；本模块未报错，最终整项目验收由集成主代理完成。
- 不宣称本轮完成最终混音、真人听感或全章节运行验收；没有修改参考项目或扩写剧情。
