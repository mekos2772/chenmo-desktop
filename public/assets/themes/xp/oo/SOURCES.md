# OO 2008 界面依据与素材记录

本轮只读检查 `/Users/pepo/Desktop/fuke/web` 与 `/Users/pepo/Desktop/fuke/spec`。未修改参考工程，未复制参考工程的角色帐号、联系人、聊天内容或原有剧情。

## 本轮绘制与复用

- `src/apps/OoClient.tsx` 的登录横幅以 CSS 与现有 `OoPenguin` 组成，字标为 OO2008；未使用含 QQ／腾讯标识的 `qq-login-banner.png`。蓝色好友状态、太阳、小型侧栏布局按下述时期证据还原。
- 同文件 `OoAvatar` 的阿凯头像为本轮原创 SVG：普通短发男生和红白上衣，无照片取样、无参考工程人物来源；作为聊天帐号图标，不替代正式人物照片母版。
- 陈默头像复用既有 `public/assets/themes/xp/user-chenmo.png`，来源沿用 `assets/source/themes/xp/SOURCES.md` 的家人照片局部处理记录。
- `OoShow` 的蓝色人物剪影为本轮原创 SVG，免费拥有 OO 秀字样保留 DOM 文字。没有把参考工程仅 121×81 的不完整男剪影裁片放大冒充完整原版素材。
- 现有 XP 小图标及 `OoPenguin` 来源记录不变；本轮没有新增第三方二进制、字体或音效。普通消息声由主代理统一音频服务负责。

## 参考工程的精确位置

- `/Users/pepo/Desktop/fuke/spec/第01期_第1部分.md:206–257`：帐号下拉、密码掩码、登录状态、自动登录、独立登录进度、可折叠分组、在线／离线排序和计数。
- `/Users/pepo/Desktop/fuke/spec/第07期_第1部分.md:157–209`：窄进度窗、取消登录、主面板无任务栏按钮、双击好友打开有任务栏按钮的独立聊天窗、工具条与右侧 OO 秀。
- `/Users/pepo/Desktop/fuke/spec/第04期.md:525–536`：登录帐号下拉、状态菜单和设置入口。
- `/Users/pepo/Desktop/fuke/spec/第06期_第2部分.md:348`：新消息任务栏橙色闪动。
- `/Users/pepo/Desktop/fuke/spec/第08期_第2部分.md:286–298`：托盘新消息图标闪动。
- `/Users/pepo/Desktop/fuke/web/src/apps/QQ.tsx:19–59`：通用 QQ 主面板与帐号预览；这里省略密码，不能把它当完整历史登录实现。
- `/Users/pepo/Desktop/fuke/web/src/apps/QQ.tsx:103–158`：独立聊天、输入草稿、IME 防误发、字体、表情、消息记录的可操作结构。
- `/Users/pepo/Desktop/fuke/web/public/assets/sources.json:373–414`：横幅来自 ep01/s019_0025，319×49；OO 秀候选来自 ep01/s039_0049，其中男剪影仅 121×81。本轮均未复制。
- `/Users/pepo/Desktop/fuke/director/README.md:230`：普通提示声 `qq-msg.mp3` 与轰炸用 `qq-message.mp3` 区分；作者明确说明窗口抖动是后加改编，不能声称逐帧还原，本轮未实现窗口抖动。
- `/Users/pepo/Desktop/fuke/qa/audit-2026-12-08-qq.md:88–100`：参考自身已记录登录状态缺失、QQ 秀不完整、预设未进入实际窗口等缺口，不能照搬这些缺口。

## 公开时期资料

[新浪科技／IT.COM.CN，2008-04-10《更显个性化 QQ2008 Beta1试用》](https://tech.sina.cn/2008-04-10/detail-ichmifpy7702032.d.html)，已实际 fetch：说明 QQ2008 登录前可选在线、隐身、Q我吧、忙碌、静音与离开；本轮实现在线／离开／忙碌／隐身子集，声音开关另受统一状态控制。资料还指出忙碌／离开自动回复只在首次显示，本轮不加任何自动剧情回复。

[《将QQ2008贺岁版的关闭按钮变为最小化到系统托盘功能》](https://www.eonfan.com/ziyuan/jishuwenzhang/2014-03-03/769.html)，2014-03-03 转录页，已实际 fetch：示例将皮肤 CloseButton 的 1,3 改为 MinButton 的 1,2。它与现代默认关闭到托盘的习惯不同，故主面板 × 收托盘仅记录为本项目明确选择，不声称所有 QQ2008 版本默认相同。

## 行为与内容边界

原 21:36–21:40 五句保持已读 VFS 历史。主代理根据用户本轮重写授权增补 22:29 阿凯「我先下了，明天加油。」一条普通离线消息；该条与玩家真实发送内容来自 `OoSnapshot.messages`，不会由视图自动生成。阿凯保持离线，无新人物、无新怪异事件。只有前台聊天区域实际看见最新收到消息才调用 `onRead`。

帐号和密码属于 `LOCAL_ACCOUNT` 的虚构道具，密码仅在组件输入态暂存；未编辑的已保存密码传 `null`，明确清空传空字符串，避免把空密码当成已保存密码。组件没有网络请求和剧情定时器。注销／退出、断网、声音与消息投递由统一引擎处理。
