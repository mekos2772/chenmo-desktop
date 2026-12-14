# CH1 音乐候选来源与交付记录

## R17 原创曲《风吹进来》

2026-12-13 加入本地音乐，编号 03。由[合成工程](</Users/pepo/Desktop/windows.old/artifacts/ch1-r17-documentary/score/compose.py>)以固定种子 20080606 生成，使用电钢琴、拨弦、贝斯和打击乐的程序合成音色。全长 94 秒，48 kHz 立体声。运行版和[测量报告](</Users/pepo/Desktop/windows.old/artifacts/ch1-r17-documentary/score/report.json>)对应的 MP3 为同一份文件，综合响度 −18.5 LUFS，真峰值 −4.6 dBTP。曲目由玩家选择播放。以下是前两首候选曲的历史来源记录。

核验、下载日期：2026-12-11（Asia/Shanghai）。本轮仅下载下列两首完整原源 MP3，并把原始字节复制为 CH1 运行候选。状态为「来源与许可已核验、完整解码通过、待真人试听」；尚未认定为最终创作成品。

CH1 [封版要求](<要求/design/canon/陈默的桌面_CH1_空椅与录音机_v1.0.md#L31>) 是玩家可自行播放、暂停的时代风格本地流行音乐。[资产要求](<要求/docs/ASSETS.md#L80>) 允许原创或已授权曲目。两首按原站配器表作为普通摇滚器乐候选，不承担恐怖配乐、线索或结尾煽情功能。是否适合 2008 年高中生歌单、是否符合故事日常气质，仍须真人试听。

## 年份与许可证据

本轮通过 web_fetch 实际读取 [Cool Rock 原页](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100279)、[Delay Rock 原页](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100262) 与[原站许可页](https://incompetech.com/music/royalty-free/licenses/)，均 HTTP 200。原页通过 fetch('pieces.json') 按 ISRC 找到曲目，并把 p.uploaded 显示为 Uploaded；两条记录均为 2005-01-01。

官方[完整曲库](https://incompetech.com/music/royalty-free/pieces.json) 的 web_fetch 结果在 100,000 字符截断，因此另用 Python urllib 从同一官方 HTTPS 地址直接取得并保留全部 881,512 字节，按这两个 ISRC 核对标题、下载文件名与 Uploaded。完整曲库 SHA-256：54802ad340562624b9d1c9c97aa9f005e2b9bf79001f8a1a07ed857e68b2164a。两个原 MP3 的 date/copyright 标签也均为 2005。

此证据支持「2008 前作品」候选口径。Uploaded 是原站目录的日期字段，不是本轮独立证明的精确创作日；ISRC 中的 11 不用于反推作品年份。当前下载文件 HTTP Last-Modified 均为 2015-02-15，不能宣称当前二进制就是 2005 年的原始编码。

许可页明确提供 “Creative Commons — Free” 与 “No charge. Requires that you credit the music.”；曲目原页署名模板明确为 “Licensed under Creative Commons: By Attribution 4.0 License”。依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，可在保留作者、来源、许可链接并说明改动的条件下使用，包括商业使用。该许可适用于这里核验的 Kevin MacLeod 曲目；本轮未购买无需署名的 Standard License。

## 曲目与目标映射

| 项目 | CH1 music 1 | CH1 music 2 |
|---|---|---|
| 作者 | Kevin MacLeod (incompetech.com) | Kevin MacLeod (incompetech.com) |
| 官方标题 | Cool Rock | Delay Rock |
| ISRC | USUAN1100279 | USUAN1100262 |
| 原站 Uploaded | 2005-01-01 | 2005-01-01 |
| 风格 / 分类 | Rock / Rock Medium（Electronic and Rock） | Rock / Rock Medium（Electronic and Rock） |
| 配器 | Drum Kit, Bass, Electric Guitar | Drum Kit, Bass, Electric Guitar |
| 原站节奏 | 128 bpm | 112 bpm |
| 原站描述 | Cool, yet energetic rock. Mostly kit and bass. | Super simple guitar/bass/drums rock tune. |
| 原站 Feel | Intense, Driving, Aggressive | Driving, Intense |
| 母源 | [cool-rock-original.mp3](<assets/source/music/cool-rock-original.mp3>) | [delay-rock-original.mp3](<assets/source/music/delay-rock-original.mp3>) |
| 运行副本 | [music-1.mp3](<public/assets/chapters/ch01/audio/music-1.mp3>) | [music-2.mp3](<public/assets/chapters/ch01/audio/music-2.mp3>) |
| 原页 | [Cool Rock](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100279) | [Delay Rock](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100262) |
| 完整原源下载 | [Cool Rock.mp3](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Cool%20Rock.mp3) | [Delay Rock.mp3](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Delay%20Rock.mp3) |
| 许可 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

配器与风格判断来自官方元数据；未通过听辨确认有无人声或完成时代感、表演和剧情适配判断。尤其原站 Feel 含 Intense / Aggressive，是否过于强烈应由真人结合场景判断。

## 实际音频与技术验证

| 实测项 | Cool Rock | Delay Rock |
|---|---|---|
| 容器 / 编码 | MP3 / MPEG audio layer 3 | MP3 / MPEG audio layer 3 |
| 采样率 / 声道 | 44,100 Hz / stereo | 44,100 Hz / stereo |
| 音频流码率 | 128,000 bit/s | 96,000 bit/s |
| 文件字节数（母源=运行） | 3,351,095 | 2,149,044 |
| 全曲解码样本帧数 | 9,233,280 | 7,893,504 |
| 全曲解码时长 | 209.371429 秒（约 3:29.371） | 178.991020 秒（约 2:58.991） |
| ffprobe 容器估算时长 | 209.379438 秒 | 179.001667 秒 |
| 原源综合响度 | -17.18 LUFS | -16.84 LUFS |
| 原源真峰值 | +0.14 dBTP | +0.07 dBTP |
| 原源响度范围 | 2.40 LU | 2.50 LU |
| 全曲严格解码 | ffmpeg -xerror，退出码 0 | ffmpeg -xerror，退出码 0 |
| 原始 ID3 标题 | Cool Rock | Rock Delay |
| 原始 ID3 date / copyright | 2005 / 2005 | 2005 / 2005 |

ffprobe 提示这类 MP3 按码率估算时长，因此表中「全曲解码时长」另外按未加滤镜的 float32 stereo PCM 完整字节数换算（每帧 8 字节，44,100 帧/秒）；未保存解码 PCM。技术工具均为本机 FFmpeg 9.0.2。

响度来自 ffmpeg loudnorm 日志的 **input** 测量值，输出导向 null；未对母源或运行文件做归一化、剪辑、淡入淡出、标签修正或重编码。原源真峰值略高于 0 dBTP，接入前应在音乐总线至少衰减约 3 dB（gain ≤ 0.708），再与其他总线共同试听并检查最终输出峰值和播放/暂停行为；此建议尚未写入游戏或经过实际混音验证。

| 校验项（SHA-256） | 母源与运行副本一致的值 |
|---|---|
| Cool Rock | a28bd6ce887f637543c05671d17c31ad521390766503f9236bdcf33c9cf692bc |
| Delay Rock | 16883f481ff7acd344095007f533bb2298a8422fb7e50b907e79f70711270856 |

Delay Rock 的官方目录/下载文件名与内嵌标题 “Rock Delay” 存在词序差异，已记录并保留原 bytes；对外署名按原站官方标题 Delay Rock。

## 可直接复制的 credits

以下前四行按原站许可页 renderCC 的实际生成文字；后面补充曲目原页链接与本项目改动说明。把整块接入游戏可见的 credits / 发行署名位置后才完成署名义务，仅存在此制作记录中不等于玩家已经可见。

~~~text
"Cool Rock", "Delay Rock"
Kevin MacLeod (incompetech.com)
Licensed under Creative Commons: By Attribution 4.0
http://creativecommons.org/licenses/by/4.0/

Sources:
https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100279
https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100262
Changes: None. Original audio copied without editing or re-encoding.
~~~

如后续实际剪辑、重编码或改变录音，应相应更新 Changes。单纯播放增益可以在混音记录中另记；本轮音频内容保持原样。

## 保留证据与交接

- [官方曲库原始响应](<assets/source/music/evidence/pieces.json>)：完整 bytes；可按 ISRC 筛选年份与配器记录。
- [Cool Rock 原页快照](<assets/source/music/evidence/source-cool-rock.html>)、[Delay Rock 原页快照](<assets/source/music/evidence/source-delay-rock.html>)、[许可页快照](<assets/source/music/evidence/licenses.html>)：web_fetch 取得的完整 HTML 文本；曲目 HTML 采用动态模板，需结合保留曲库理解。
- [下载记录](<assets/source/music/evidence/downloads.json>)：HTTP 状态/响应头、实际下载 URL、两条目录记录、字节数与母源/运行 SHA。
- [技术验证记录](<assets/source/music/evidence/technical-validation.json>)：ffprobe 完整输出、全曲解码/响度命令与日志、input 响度、解码退出码。
- [解码样本时长记录](<assets/source/music/evidence/decoded-duration.json>)：完整未滤镜 PCM 样本帧数和时长；未生成新的音频文件。
- [核验摘要](<assets/source/music/evidence/verification.json>)：web_fetch 证据、年份边界、许可和待试听事项。

本轮先 glob 确认目标不存在，所有下载/复制使用独占创建，未覆盖既有文件；只写入音乐母源目录、两个获授权运行目标和本来源记录。主代理已将两首登记为 manifest 中的 placeholder，并在播放器显示真实作品名、作者、来源页和CC BY4.0；Esc菜单提供两首完整署名与原音频无改动说明。音乐总线0.5增益（约−6.02dB），原MP3字节未改。两首真实文件的选取、播放、切歌及日志已通过Chrome E2E；仍不代表真人听辨与日常气质通过。没有新增付费服务、登录或下载第三首候选。
