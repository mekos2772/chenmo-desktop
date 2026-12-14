import type { OoStoryDefinition, OoStoryLine, OoStoryQuickReply } from '../../engine/computerTypes';
import { cast, friendName } from '../../locales/cast';

const akai = (id: string, text: string, delayMs = 0, storyEvent?: string): OoStoryLine => ({ id, author: 'akai', text, delayMs, storyEvent });
const privateReply = (id: string, text: string, response: OoStoryLine[], options: Partial<OoStoryQuickReply> = {}): OoStoryQuickReply => ({
  id, text, response, conversationId: 'akai', contact: 'akai', group: id, priority: 20,
  outsideCall: true, beforeCueId: 'akai-invitation', ...options,
});
const heardBoth = [akai('same', '等会儿。', 4200), akai('cough', '你听那声咳嗽，咳到一半就没了。', 3100),
  akai('both', '两遍都断在那儿。', 3400, 'compared-sound')];
const road = [{...akai('walk', '明早我在路口等你，咱俩一块走。', 3700, 'walk-together'), unlessEvent:'walk-together'}];

/** CH1. The two boys can speak only about what got through to their side. */
export const CH1_QQ_STORY: OoStoryDefinition = {
  id: 'ch1-life-v1',
  revision: 12,
  initialContacts: { akai: true, teacher: true, xiaoyu: true, wanghao: true },
  camera: {
    declined: [akai('fine', '行，那就打字。我也没开灯。'), ...road],
    connected: [
      { id: 'quiet', author: 'akai', text: '嘘。别开麦，我爸刚睡。', unlessEvent: 'video-ended' },
      { id: 'see', author: 'akai', text: '看得见我不？看得见吱一声', delayMs: 1700, storyEvent: 'video-hello', unlessEvent: 'video-ended' },
    ],
    leaving: [{ id: 'away', author: 'akai', text: '等下，我妈又在门口比划啥呢', unlessEvent: 'video-ended' }],
    smile: [
      { id: 'what', author: 'akai', text: '你笑什么', storyEvent: 'smile-question' },
      { id: 'turn', author: 'akai', text: '我刚一回来，就看你盯着我笑。', delayMs: 4800, unlessReplyGroup: 'deny-smile', unlessEvent: 'video-typed', onlyDuringCall: true },
      { id: 'small', author: 'akai', text: '还在吗？', delayMs: 6000, unlessEvent: 'video-typed', onlySmallVideo: true, unlessReplyGroup: 'deny-smile' },
    ],
    typing: [
      { id: 'eyes', author: 'akai', text: '你什么时候学会盲打的？', unlessEvent: 'video-frozen', onlyDuringCall: true },
      { id: 'two', author: 'akai', text: '以前打个“嗯”都得低头找半天。', delayMs: 2800, unlessEvent: 'video-frozen', onlyDuringCall: true },
      { id: 'check', author: 'akai', text: '刚才一直显示你在输入。可你一直看着我。', delayMs: 3700, onlySmallVideo: true },
    ],
    frozen: [
      { id: 'stuck', author: 'akai', text: '陈默？', storyEvent: 'camera-stuck' },
      { id: 'snapshot', author: 'akai', text: '我这儿停在这张了。', delayMs: 2800, video: 'still', storyEvent: 'camera-still-arrived' },
      { id: 'quieter', author: 'akai', text: '……吱一声啊', delayMs: 6800, unlessReplyGroup: 'camera-explain', unlessEvent: 'video-ended' },
    ],
    hangup: [
      { id: 'wait', author: 'akai', text: '我还在呢。', unlessReplyGroup: 'camera-wait' },
      { id: 'tomorrow', author: 'akai', text: '我妈问，你明天早上还从老路走吗？', delayMs: 3200 },
      ...road,
    ],
  },
  cues: [
    {
      id: 'class-opening', conversationId: 'class-3', triggers: [{ type: 'elapsed', atMs: 850 }],
      lines: [
        { id: 'teacher', author: 'teacher', text: '准考证和身份证放一起，别早上出门前再找。明天要考试，今晚都早点休息。' },
        { id: 'xiaoyu', author: 'xiaoyu', text: '老师，考完了这个群还留着吗', delayMs: 3500 },
        { id: 'wanghao', author: 'wanghao', text: '留着啊  明天中午还得对答案', delayMs: 3500 },
        { id: 'xiaoyu-awake', author: 'xiaoyu', text: `管理员先把${cast.wanghao}踢了吧`, delayMs: 3000 },
        { id: 'akai', author: 'akai', text: '哈哈哈哈  后天出去玩也别带他', delayMs: 3500 },
        { id: 'teacher-netbar', author: 'teacher', text: '还没睡呢，就想着考完去哪玩了？', delayMs: 3500, storyEvent: 'class-opening-landed' },
      ],
    },
    {
      id: 'photo-request', conversationId: 'akai', skipAfterAttachment: 'class-photo', beforeCueId: 'video-invite',
      triggers: [{ type: 'elapsed', atMs: 35000 }],
      lines: [
        { id: 'photos', author: 'akai', text: '上星期操场拍的那张合照还在你那吧？', storyEvent: 'photo-request-landed', unlessAttachment: 'short-recording' },
        { id: 'send', author: 'akai', text: '发我一张，我妈正好想看看。', delayMs: 3500, unlessAttachment: 'short-recording' },
      ],
    },
    {
      id: 'video-invite', conversationId: 'akai', beforeCueId: 'akai-invitation', waitForRead: true, quietMs: 4000,
      triggers: [{ type: 'after-cue', cueId: 'recording-chat', delayMs: 8500 }, { type: 'after-attachment', kind: 'class-photo', delayMs: 38000 }, { type: 'after-attachment', kind: 'short-recording', delayMs: 20500 }],
      lines: [
        { id: 'photo', author: 'akai', text: '我妈现在还说你比我精神。开一下，比比谁黑眼圈大？', requiresAttachment: 'class-photo', unlessEvent: 'video-frozen', unlessAttachment:'short-recording' },
        { id: 'awake', author: 'akai', text: '哎，给你看看我这黑眼圈。', delayMs:0, unlessAttachment: 'class-photo', unlessEvent: 'short-heard' },
        { id: 'heard', author: 'akai', text: '你没事吧。让我看看你。', delayMs:0, requiresAttachment: 'short-recording', unlessEvent: 'video-frozen' },
        { id: 'ring', author: 'akai', text: '邀请您进行视频聊天。', delayMs: 1800, video: 'request' },
      ],
    },
    {
      id: 'exam-reminder', conversationId: 'class-3', beforeCueId: 'class-goodnight', triggers: [{ type: 'elapsed', atMs: 150000 }], waitForRead: true,
      lines: [
        { id: 'teacher', author: 'teacher', text: '最后提醒一下：准考证、身份证、2B铅笔和黑色水笔都放透明袋里。明早提前四十分钟出门。', storyEvent: 'exam-reminder-landed' },
        { id: 'xiaoyu', author: 'xiaoyu', text: '老师你还没回我呢', delayMs: 4000 },
        { id: 'wanghao', author: 'teacher', text: '留着。你们改了名字我可就认不出了。', delayMs: 3500 },
      ],
    },
    {
      id: 'recording-chat', conversationId: 'akai', beforeCueId: 'class-goodnight',
      triggers: [{ type: 'elapsed', atMs: 85000 }, { type: 'after-attachment', kind: 'class-photo', delayMs: 20000 }],
      waitForRead: true, quietMs: 15000,
      lines: [
        { id: 'nervous', author: 'akai', text: '其实我刚才躺下过了。闭上眼睛全是答题卡。', storyEvent: 'recording-chat-landed', unlessEvent:'smile-question', unlessAttachment:'short-recording' },
        { id: 'teasing', author: 'akai', text: '我把你上回发我的英语录音又听了一遍。', delayMs: 3400, unlessEvent:'smile-question', unlessAttachment:'short-recording' },
        { id: 'mic', author: 'akai', text: '前头还在问麦克风插哪儿。后头就敢教大家怎么安排时间了。', delayMs: 3500, unlessEvent:'smile-question', unlessAttachment:'short-recording' },
        { id: 'after-call', author: 'akai', text: '前两天你把英语录音发我，我说我没听。', delayMs: 0, requiresEvent:'smile-question', storyEvent:'recording-chat-landed', unlessAttachment:'short-recording' },
        { id: 'after-call-end', author: 'akai', text: '其实你咳完那一下，后面念得挺顺的。我一直听到最后。', delayMs: 4600, requiresEvent:'smile-question', unlessAttachment:'short-recording' },
      ],
    },
    {
      id: 'class-goodnight', conversationId: 'class-3', triggers: [{ type: 'elapsed', atMs: 450000 }],
      lines: [
        { id: 'teacher', author: 'teacher', text: '不早了，大家早点睡。明天考场见。', offlineAfter: 'teacher' },
        { id: 'xiaoyu', author: 'xiaoyu', text: '我先下啦，明早还得起来。晚安！', delayMs: 12000, offlineAfter: 'xiaoyu' },
        { id: 'wanghao', author: 'wanghao', text: '下了下了，后天考完再约。', delayMs: 14000, offlineAfter: 'wanghao' },
      ],
    },
    {
      id: 'akai-invitation', conversationId: 'akai', triggers: [{ type: 'after-cue', cueId: 'class-goodnight', delayMs: 15000 }],
      quietMs: 12000,
      lines: [
        { id: 'invite', author: 'akai', text: '九点多我问你去不去网吧，你回了个嗯。', storyEvent: 'akai-invitation-landed', unlessEvent: 'seat-promised' },
        { id: 'seat', author: 'akai', text: '说好了啊，靠窗那台是你的。就算我先到也不坐。', requiresEvent: 'seat-promised', delayMs: 0, storyEvent:'akai-invitation-landed' },
        { id: 'care', author: 'akai', text: '我后来想了想，你那声嗯，是不是光回了我后面那句？', delayMs: 6100, unlessEvent: 'seat-promised' },
        { id: 'care-seat', author: 'akai', text: '我想跟你坐一块儿。半年了，每次都是我打，你在旁边看。', delayMs: 0, requiresEvent:'seat-promised' },
      ],
    },
    {
      id: 'akai-goodnight', conversationId: 'akai', triggers: [{ type: 'after-cue', cueId: 'akai-invitation', delayMs: 120000 }],
      quietMs: 15000,
      lines: [
        { id: 'see-you', author: 'akai', text: '行，我先下了。考完再找你。', storyEvent: 'akai-goodnight-landed' },
        { id: 'eraser', author: 'akai', text: '明早记得带你切给我的那半块橡皮。', delayMs: 3300, requiresEvent: 'eraser-promised' },
        { id: 'good-luck', author: 'akai', text: '明天加油。', delayMs: 3700, offlineAfter: 'akai' },
      ],
    },
  ],
  attachmentRepliesBeforeCueId: 'akai-invitation',
  attachmentReplies: {
    netcafe: [akai('drawn', '哈哈哈哈 原来你真画了', 0, 'drawing-received'), akai('chair', '就一把凳子。真让我站俩钟头啊？', 2900)],
    practice: [akai('heard', '这个我有啊。你那天说别外传，我还给它改了个名。', 2100),
      akai('title', '新建文件夹，里面就一个新建文件夹。', 2900)],
    'short-recording': [akai('listening', '在啊。', 5300, 'short-heard'), akai('why', '你怎么还特意录了一句问我在不在', 2900, 'mistaken-call')],
    'other-wave': [akai('new', '这个我这边没存过。', 2300)],
    'class-photo': [
      { id: 'correct', author: 'akai', text: '对，就这张。谢了！', storyEvent: 'class-photo-received' },
      { id: 'mum', author: 'akai', text: '她说我高三瘦了不少，终于肯信我没少吃饭。', delayMs: 3500 },
      { id: 'banter-setup', author: 'akai', text: '她还说你看起来比我老实。', delayMs: 6500, unlessAttachment: 'chair', storyEvent: 'photo-banter-open' },
    ],
    other: [{ id: 'other', author: 'akai', text: '不是这张，是操场上那张全班合照。', requiresEvent: 'photo-request-landed', unlessAttachment: 'class-photo' }],
    chair: [
      { id: 'question', author: 'akai', text: '这张是？', unlessAttachment: 'class-photo', storyEvent: 'chair-photo-received' },
      { id: 'chair', author: 'akai', text: '发错了吧，我要咱班那张合照。', delayMs: 3000, requiresEvent: 'photo-request-landed', unlessAttachment: 'class-photo', unlessReplyGroup: 'chair-origin' },
    ],
  },
  attachmentRepliesWhen: [
    { kind:'practice', requiresAttachment:'short-recording', lines: heardBoth },
    { kind:'short-recording', requiresAttachment:'practice', lines: [akai('heard', '你叫我？', 5400, 'short-heard'), ...heardBoth] },
    { kind: 'class-photo', requiresAttachment: 'chair', lines: [
      { id: 'correct-after-chair', author: 'akai', text: '对，就这张。谢了！', storyEvent: 'class-photo-received' },
      { id: 'mum-after-chair', author: 'akai', text: '她说我高三瘦了不少，终于肯信我没少吃饭。', delayMs: 3500 },
      { id: 'chair-follow-up', author: 'akai', text: '刚才那张椅子我没印象，你在哪拍的？', delayMs: 6500, storyEvent: 'chair-photo-received', unlessReplyGroup: 'chair-origin' },
    ] },
    { kind: 'chair', requiresAttachment: 'class-photo', lines: [
      { id: 'chair-after-class-photo', author: 'akai', text: '这张椅子我没印象，你在哪拍的？', storyEvent: 'chair-photo-received' },
    ] },
  ],
  quickReplies: [
    privateReply('window-seat', '靠窗的给我留着', [akai('book', '行。这回开两台。'), akai('company', '你要不想打，我也不打。买俩冰棍坐门口。', 3100)], { group:'seat', storyEvent:'seat-promised', aliases:['我去','去网吧','考完去','去啊','去','给我留个位置','我要靠窗的'], priority:9 }),
    privateReply('two-seats', '我把旁边那把也画上', [akai('mice', '把你那坏鼠标也画上，省得一输就赖我的。')], { requiresEvent:'drawing-received', group:'seat', priority:65, storyEvent:'seat-promised' }),
    privateReply('eraser', '橡皮我给你切了一半', [akai('enough', '你自己够不够用啊'), akai('hole', '说好了一人一半。你别又把大头塞给我。', 2600)], { requiresEvent:'list-read', storyEvent:'eraser-promised', aliases:['给你带橡皮','橡皮给你留了','橡皮'], priority:24 }),
    privateReply('wrong-card', '我怕又涂错了', [akai('b', '二模第十二题？'), akai('mine', '那种题你给我讲了三遍。我都能做对了，你自己涂了个D。', 3100), akai('net', '我欠你那五分呢。要不怎么说我请客。', 3300)], { requiresEvent:'math-read', aliases:['怕涂错','怕涂错卡','我怕又涂错卡了'], priority:25 }),
    privateReply('chair-distance', '你那张椅子挨着桌子吗', [akai('again', '我再开一下。'), akai('wall', '没啊，靠墙的。跟桌子还隔着好几块地砖。', 3800), akai('tape', '你说椅子腿上贴胶布那张吧？', 3500, 'chair-confirmed')], { requiresEvent:'seen-near', requiresAttachment:'chair', aliases:['椅子在哪','椅子动了','它动了','你那张椅子在哪','离桌子多远'], priority:75 }),
    privateReply('chair-here', '我这儿已经挨着了', [akai('time', '我没关。一直开着呢。'), akai('move', '我这儿没动。', 4300)], { requiresEvent:'chair-confirmed', priority:80 }),
    privateReply('not-my-voice', '我没录这个', [akai('your', '我真以为你在叫我。'), akai('english', '我耳机还戴着，刚听完你那段英语。', 3000)], { requiresEvent:'mistaken-call', beforeAttachment:'practice', priority:76, aliases:['我没录过','我没叫你','不是我录的'] }),
    privateReply('same-voice', '这声咳嗽我只咳过一次', [akai('worry','……'), akai('walk','明天你下楼别走太快。我来找你。', 3700,'walk-together')], { requiresEvent:'compared-sound', priority:78, aliases:['一模一样','是同一声','我就咳了一次'] }),
    privateReply('cough-check', '你上回怎么把开头那段剪掉的', [akai('menu','录音机里，拖到你开始念书的地方，编辑里删掉前面。'),akai('speed','怕剪错就先减速听。别点保存啊，我上回把原来的给盖了。',3200)], { requiresEvent:'unknown-played', unlessEvent:'cough-matched', priority:66, aliases:['怎么剪','录音怎么剪','怎么减速'] }),
    privateReply('cough-matched', '我对过了，连换气那一下都一样', [akai('name','你说前头咳了半声那儿？'),akai('other','我这份是你礼拜一给我的。你发完说你妈喊你吃西瓜，叫我别回了。',3700),akai('date','你看看，另一段是哪天录的？右键属性里有。',4400,'asked-date')], { requiresEvent:'cough-matched', priority:86, aliases:['连换气都一样','是剪出来的','连喘气都一样','咳嗽一模一样'] }),
    privateReply('cough-date', '今天晚上十点二十一。我那会儿没开录音机', [akai('keep','那你别改了。两份都留着。'),akai('copy','考完我把我那份带去，咱俩再听一次。',3000)], { requiresEvents:['asked-date','verified-recording-date'], priority:88, aliases:['今天晚上','22:21','十点二十一'],storyEvent:'audio-verified' }),
    privateReply('did-you-write', '刚才是你说让我睡吗', [akai('didnt', '没啊。你想睡了？'), akai('sleep', '那你先睡。明天我去你家楼下喊你。', 3600)], { requiresEvent:'diary-replied', priority:70, aliases:['你让我睡的','你说话了','是你打的字吗'] }),
    privateReply('call-me', '开视频吗', [], { beforeCueId:'video-invite', unlessEvent:'video-frozen', triggerCueId:'video-invite', aliases:['视频','开视频','视频吗','发视频','想看看你'], priority:8 }),
    privateReply('decline-voice', '你先别下', [akai('here','不下。你不说话也行，我在这儿坐会儿。')], { requiresEvent:'video-declined', group:'camera-wait', priority:40, aliases:['别下','陪陪我'] }),
    privateReply('admit', '我刚才其实没睡着', [akai('me','巧了。我妈刚进来给我盖被子，我人都没在床上。'), akai('talk','我还以为就我一个人怕。',2900)], { beforeCueId:'recording-chat', group:'hello', priority:10, aliases:['我睡不着','睡不着','紧张','有点紧张','怕考砸了'] }),
    { id: 'video-visible', text: '吱', aliases: ['看得见，黑眼圈挺大', '看得见', '看到了', '能', '能看见', '看见了','嗯','1'], priority:100, conversationId: 'akai', requiresEvent: 'video-hello', onlyDuringCall: true, unlessEvent: 'video-smile', contact: 'akai', group: 'video-visible', response: [{ id: 'mirror', author: 'akai', text: '哈哈  我就知道', unlessEvent: 'video-ended' }] },
    { id: 'deny-smile', text: '我没笑啊', priority:100, aliases: ['我没笑', '没笑', '笑什么', '我哪笑了', '没啊', '我没有'], conversationId: 'akai', requiresEvent: 'smile-question', unlessEvent: 'video-frozen', contact: 'akai', group: 'deny-smile', response: [
      { id: 'saw', author: 'akai', text: '你刚刚不是笑了么', unlessEvent: 'video-frozen' },
      { id: 'check', author: 'akai', text: '卡了？你再打两个字试试。先别发。', delayMs:3300, onlySmallVideo:true, unlessEvent:'video-typed' },
    ] },
    { id: 'video-away', text: '我一直坐着没动', priority:91, aliases: ['我没动', '不是我', '这是我吗', '我没凑过去', '我没动啊'], conversationId: 'akai', requiresEvent: 'camera-still-arrived', beforeCueId: 'akai-invitation', contact: 'akai', group: 'camera-explain', response: [
      { id: 'believe', author: 'akai', text: '啊？我还以为你故意吓我。' },
      { id: 'collar', author: 'akai', text: '我回来还没坐下呢，你就已经在笑了。', delayMs: 2700, requiresEvent: 'smile-question' },
    ] },
    { id: 'video-wait', text: '你先别下', priority:90, aliases: ['别下', '等会再走', '别走', '还在吗'], conversationId: 'akai', requiresEvent: 'camera-stuck', beforeCueId: 'akai-invitation', contact: 'akai', group: 'camera-wait', response: [{ id: 'here', author: 'akai', text: '不下。你不说话也行，我在这儿坐会儿。' }] },
    { id: 'walking', text: '老地方？', priority:95, aliases: ['老地方', '好', '嗯'], conversationId: 'akai', requiresEvent: 'walk-together', beforeCueId: 'akai-invitation', contact: 'akai', group: 'walking', response: [{ id: 'usual', author: 'akai', text: '嗯。卖豆浆那儿。' }, { id:'soy', author:'akai', text:'我先到就给你买。还是不放糖吧？', delayMs:3500, storyEvent:'breakfast' }] },
    { id: 'sugar', text: '你才不放糖', priority:96, aliases: ['我要放糖', '放糖', '我要甜的'], conversationId: 'akai', requiresEvent: 'breakfast', beforeCueId: 'akai-invitation', contact: 'akai', group: 'soy', response: [akai('knew','知道。甜的给你。'),akai('cross','我那杯上再画个叉。',2800)] },
    { id: 'akai-hello', text: '还没睡？', aliases: ['在吗', '在不', '睡了吗', cast.akai, friendName, `${cast.akai}在吗`, '在', '你好','还在吗','喂'], conversationId: 'akai', beforeCueId: 'recording-chat', contact: 'akai', group: 'hello', response: [{ id: 'here', author: 'akai', text: '在呢，你不也没睡。' }, { id: 'awake', author: 'akai', text: '躺下了又睡不着。', delayMs: 3500 }] },
    { id: 'photo-looking', text: '等下，我找找', aliases: ['我找找', '等一下', '等下', '找找看'], conversationId: 'akai', requiresEvent:'photo-request-landed', afterCueId: 'photo-request', beforeCueId: 'recording-chat', beforeAttachment: 'class-photo', contact: 'akai', group: 'photo-answer', response: [{ id: 'take-your-time', author: 'akai', text: '好，不急。她就在旁边看电视呢。' }] },
    { id: 'photo-which', text: '哪张来着？', aliases: ['哪张', '什么照片', '哪个照片'], conversationId: 'akai', requiresEvent:'photo-request-landed', afterCueId: 'photo-request', beforeCueId: 'recording-chat', beforeAttachment: 'class-photo', contact: 'akai', group: 'photo-which', response: [{ id: 'playground', author: 'akai', text: '操场那张，全班挤一块儿的。' }, { id: 'mum', author: 'akai', text: '我就站你旁边，穿校服那个。', delayMs: 3000 }] },
    { id: 'photo-banter', text: '本来就是', aliases: ['本来就是', '你才是', '别胡说'], conversationId: 'akai', afterCueId: 'photo-request', beforeCueId: 'recording-chat', requiresEvent: 'photo-banter-open', beforeAttachment: 'chair', contact: 'akai', group: 'photo-banter', response: [{ id: 'banter', author: 'akai', text: '少来，你扫雷一输就怪鼠标。' }, { id: 'center', author: 'akai', text: '你每回都往边上站。', delayMs: 4500, storyEvent: 'photo-center-open' }] },
    { id: 'photo-center', text: '人多，挤', aliases: ['人多', '挤', '站边上方便'], conversationId: 'akai', afterCueId: 'photo-request', beforeCueId: 'recording-chat', requiresEvent: 'photo-center-open', beforeAttachment: 'chair', contact: 'akai', group: 'photo-center', response: [{ id: 'next-time', author: 'akai', text: '下次给你留中间。' }], triggerCueId: 'video-invite' },
    {
      id: 'chair-question', text: '这张椅子是你拍的？', aliases: ['这是你拍的', '那张椅子是你拍的', '椅子是你拍的', '你拍的'],
      conversationId: 'akai', beforeCueId: 'akai-invitation', requiresAttachment: 'chair', requiresEvent: 'chair-photo-received', contact: 'akai', group: 'chair-origin',
      response: [{ id: 'no', author: 'akai', text: '不是啊。' }, { id: 'where', author: 'akai', text: '我还想问你呢，这哪儿啊？', delayMs: 3000 }],
    },
    { id: 'photo-nervous', text: '睡不着，明天怕考不好', aliases: ['睡不着', '有点紧张', '怕考砸', '考不好'], conversationId: 'akai', afterCueId: 'recording-chat', beforeCueId: 'akai-invitation', contact: 'akai', group: 'nervous', response: [{ id: 'nervous-here', author: 'akai', text: '我也睡不着。', delayMs: 1500 }, { id: 'nervous-food', author: 'akai', text: '考完先吃饭，别的到时候再说。', delayMs: 4500 }] },
    { id: 'recording-heard', text: '我听过了，还真挺像念经', aliases: ['听了', '我听了', '真像念经', '太难听了'], conversationId: 'akai', afterCueId: 'recording-chat', beforeCueId: 'akai-invitation', requiresEvent: 'practice-played', contact: 'akai', group: 'practice-heard', response: [{ id: 'laugh', author: 'akai', text: '哈哈，我可没冤枉你。' }, { id: 'tomorrow', author: 'akai', text: '反正明天考语数，口语不算分。', delayMs: 3500 }] },
    privateReply('recording-question', '我还录过别的吗？', [akai('only-one', '我只听过你那段英语，别的我不知道。'),akai('check', '怎么了？',4500,'recording-asked')], { aliases:['还有一段录音','还有个录音','这段不是我录的','你听见了吗'], requiresEvent:'unknown-played', beforeAttachment:'short-recording', priority:70, group:'unknown-heard' }),
    {
      id: 'recording-two-words', text: '还有一段，就俩字', aliases: ['只有两个字', '就俩字', '我这还有一段六秒的，只有两个字'],
      conversationId: 'akai', beforeAttachment:'short-recording', priority:75, beforeCueId: 'akai-invitation', requiresEvent: 'recording-asked', contact: 'akai', group: 'recording-length',
      response: [{ id: 'which', author: 'akai', text: '哪俩？', storyEvent: 'recording-which-words' }],
    },
    {
      id: 'recording-hello', text: '在吗', aliases: ['在吗这俩字', '就一句在吗'],
      conversationId: 'akai', beforeAttachment:'short-recording', priority:77, beforeCueId: 'akai-invitation', requiresEvent: 'recording-which-words', contact: 'akai', group: 'recording-words',
      response: [{ id: 'test', author: 'akai', text: '试麦吧，你那天光喂喂喂就喊了半天。' }],
    },
    { id: 'recording-microphone', text: '那次真是麦克风有问题', aliases: ['麦克风有问题', '麦克风坏了', '麦有问题'], conversationId: 'akai', afterCueId: 'recording-chat', beforeCueId: 'akai-invitation', contact: 'akai', group: 'recording-banter', response: [{ id: 'mic-reply', author: 'akai', text: '行行行，赖麦克风。' }] },
    { id: 'recording-forgot', text: '早忘自己念啥了', aliases: ['忘了', '不记得了', '念的啥'], conversationId: 'akai', afterCueId: 'recording-chat', beforeCueId: 'akai-invitation', contact: 'akai', group: 'recording-banter', response: [{ id: 'forgot-reply', author: 'akai', text: '考完可别再让我听你读了。' }] },
    privateReply('diary-later', '我去写两句就睡', [akai('okay', '好，写完就睡。')], { aliases: ['我去写两句', '写两句', '不聊了我写会儿', '算了，我写两句就睡','我去写日记'], afterCueId:'recording-chat', group:'write', priority:14, unlessEvent:'diary-replied' }),
    privateReply('diary-wait', '我去写两句，你等我一会儿', [akai('okay', '好。我这边先不关。')], { requiresEvent:'walk-together', group:'write', priority:84, unlessEvent:'diary-replied' }),
    { id: 'teacher-goodnight', text: '老师晚安', aliases: ['晚安老师', '收到老师'], conversationId: 'class-3', afterCueId: 'class-opening', beforeCueId: 'class-goodnight', contact: 'teacher', group: 'class-greeting', response: [{ id: 'teacher-reply', author: 'teacher', text: '早点休息，明天别迟到。' }] },
    { id: 'class-good-luck', text: '大家明天加油', aliases: ['加油', '明天加油', '大家加油'], conversationId: 'class-3', afterCueId: 'class-opening', beforeCueId: 'class-goodnight', contact: 'wanghao', group: 'class-greeting', response: [{ id: 'wanghao-reply', author: 'wanghao', text: '一起加油。' }] },
    { id: 'invitation-worried', text: '两句我都回了', aliases: ['我要真考砸了呢', '我都回了','嗯','我去'], unlessEvent:'seat-promised', conversationId: 'akai', afterCueId: 'akai-invitation', beforeCueId: 'akai-goodnight', contact: 'akai', group: 'invitation-answer', response: [akai('worried-answer','那我明白了。'), akai('two','开两台。靠窗的那台，我拿书包给你占着。',2800)] },
    { id: 'invitation-later', text: '考完再说吧', aliases: ['考完再说', '明天再说', '晚安', '我睡了'], conversationId: 'akai', afterCueId: 'akai-invitation', beforeCueId: 'akai-goodnight', contact: 'akai', group: 'invitation-answer', triggerCueId: 'akai-goodnight' },
    { id: 'invitation-stay', text: '你先别下，再聊会儿', aliases: ['别下', '再待会儿', '再聊会儿', '等下再走'], conversationId: 'akai', afterCueId: 'akai-invitation', beforeCueId: 'akai-goodnight', contact: 'akai', group: 'invitation-answer', response: [akai('stay','行。你不说话也行，我在这儿坐会儿。')] },
  ] satisfies OoStoryQuickReply[],
};

// Keep the latest question in the small insert strip. The complete list stays
// in the QQ menu. Old subjects can be resumed after hanging up.
const topicPriority: Record<string, number> = {
  'photo-looking': 40, 'photo-which': 39, 'photo-banter': 52, 'photo-center': 55,
  'chair-question': 58, 'recording-heard': 33, 'recording-microphone': 31,
  'recording-forgot': 30, 'photo-nervous':29,
};
for (const reply of CH1_QQ_STORY.quickReplies) {
  if (reply.conversationId !== 'akai' || reply.id.startsWith('video-') || reply.id === 'deny-smile') continue;
  reply.outsideCall = true;
  reply.priority ??= topicPriority[reply.id];
  if (reply.group === 'recording-banter') reply.beforeAttachment = 'short-recording';
}
