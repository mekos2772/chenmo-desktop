import { keepsakes } from './keepsakes';
import { cast } from '../../locales/cast';

export type ChapterSeedFile = {
 id: string; path: string; kind: 'file' | 'directory' | 'shortcut'; mime?: string; appId?: string;
 createdAt: string; modifiedAt: string; content?: string; readOnly?: boolean; assetId?: string; contentStatus?: 'sealed' | 'draft-from-expanded-script' | 'missing-runtime-asset';
};

export const CH1_ID = 'CH1' as const;
export const CH1_START_ISO = '2008-06-06T22:30:00+08:00';
export const CH1_STAGE = { width: 1024, height: 768 } as const;
export const CH1_INITIAL_NETWORK_STATE = 'not-established' as const;

export const diaryText = [
 '明天就要考试了。',
 '',
 '不知道以后会变成什么样。',
 '总感觉别人什么都会，只有我什么都做不好。',
 '',
 '真不想考试了。',
 '要是有人能替我过几天就好了。',
].join('\n');
export const diaryReply = '睡吧，交给我。';
export const shutdownLine = '考完就换我来。';

export const localChatText = [
 `${cast.akai}  21:36：考完去网吧不？这回我请客。`,
 '陈默  21:38：不知道，感觉这次又要考砸了……',
 `${cast.akai}  21:38：你想那么多干嘛啊`,
 `${cast.akai}  21:39：考完再说呗，我又不嫌你丢人。`,
 '陈默  21:40：嗯。',
].join('\n\n');

export const examNotesDraft = [
 '2008年高考时间：',
 '6月7日  上午 09:00-11:30 语文    下午 15:00-17:00 数学',
 '6月8日  上午 09:00-11:30 理综    下午 15:00-17:00 英语',
 '',
 '6点闹钟。响了就起来，不许再按那一下。',
 '准考证和身份证在透明袋里，袋子在鞋柜上。',
 `黑水笔三支。2B两支。橡皮切了一半，另一半给${cast.akai}。`,
 '', '妈说她明天不去。', '要是她还在楼底下等，就让她送到卖豆浆那儿。',
 '', `考完别跟人对答案。尤其别跟${cast.wanghao}对。`,
].join('\n');
export const mathNotesDraft = [
 '二模  12题  选B。我算出来也是B，涂的D。',
 '第三次了。明天涂一个看一个。', '',
 '16题  等比数列求和', 'q=1 单独算！！！！！', '第一项写在边上别擦，最后代个2进去试试。', '',
 '最后一题直线垂直x轴的情况又没写。',
 `${cast.akai}说就当画根电线杆子。斜率不存在，杆子还在。`, '',
 '6.5 晚上', '把前面十二个选择重做了一遍。', '这次全对了。',
].join('\n');

export const ch1Seed: ChapterSeedFile[] = [
 { id:'desktop', path:'桌面', kind:'directory', createdAt:'2006-08-29T12:37:00+08:00', modifiedAt:'2008-06-05T23:40:00+08:00' },
 { id:'my-documents', path:'我的文档', kind:'directory', createdAt:'2006-08-29T12:37:00+08:00', modifiedAt:'2008-06-06T21:40:00+08:00' },
 { id:'pictures', path:'我的文档/我的图片', kind:'directory', createdAt:'2006-08-29T12:37:00+08:00', modifiedAt:'2008-02-07T19:42:00+08:00' },
 { id:'review-folder', path:'桌面/高考复习', kind:'directory', createdAt:'2008-06-05T23:40:00+08:00', modifiedAt:'2008-06-06T18:20:00+08:00' },
 { id:'graduation-folder', path:'桌面/毕业照片', kind:'directory', createdAt:'2008-05-26T16:15:00+08:00', modifiedAt:'2008-06-06T22:18:00+08:00' },
 { id:'english-folder', path:'桌面/英语录音', kind:'directory', createdAt:'2008-06-02T20:14:00+08:00', modifiedAt:'2008-06-06T22:21:00+08:00' },
 { id:'music-folder', path:'桌面/本地音乐', kind:'directory', createdAt:'2008-05-19T21:05:00+08:00', modifiedAt:'2008-05-19T21:08:00+08:00' },
 { id:'minesweeper-shortcut', path:'桌面/扫雷', kind:'shortcut', appId:'minesweeper', createdAt:'2008-05-01T12:00:00+08:00', modifiedAt:'2008-05-01T12:00:00+08:00' },
 { id:'oo-shortcut', path:'桌面/QQ', kind:'shortcut', appId:'oo', createdAt:'2008-05-01T12:00:00+08:00', modifiedAt:'2008-05-01T12:00:00+08:00' },
 { id:'local-music-shortcut', path:'桌面/Windows Media Player.lnk', kind:'shortcut', appId:'media-player', createdAt:'2008-05-19T21:05:00+08:00', modifiedAt:'2008-05-19T21:05:00+08:00' },
 { id:'account-notes', path:'我的文档/上网账号.txt', kind:'file', mime:'text/plain', appId:'notepad', createdAt:'2008-05-03T19:20:00+08:00', modifiedAt:'2008-05-03T19:20:00+08:00', content:'家里的上网账号\n\n宽带：cm2008@adsl\n密码：12345678\n\nQQ号码：85306172\nQQ密码：xiaomo08\n\n密码改了记得把这里也改掉。', contentStatus:'draft-from-expanded-script' },
 { id:'diary', path:'我的文档/随便写写.txt', kind:'file', mime:'text/plain', appId:'notepad', createdAt:'2008-06-01T21:00:00+08:00', modifiedAt:'2008-06-06T22:27:00+08:00', content:diaryText, contentStatus:'sealed' },
 { id:'chat-log', path:'我的文档/QQ本地聊天记录.txt', kind:'file', mime:'text/plain', appId:'notepad', createdAt:'2008-06-06T21:40:00+08:00', modifiedAt:'2008-06-06T21:40:00+08:00', content:localChatText, contentStatus:'sealed' },
 { id:'exam-notes', path:'桌面/高考复习/考前注意事项.txt', kind:'file', mime:'text/plain', appId:'notepad', createdAt:'2008-06-06T18:20:00+08:00', modifiedAt:'2008-06-06T18:20:00+08:00', content:examNotesDraft, contentStatus:'draft-from-expanded-script' },
 { id:'math-notes', path:'桌面/高考复习/数学错题.txt', kind:'file', mime:'text/plain', appId:'notepad', createdAt:'2008-06-05T23:40:00+08:00', modifiedAt:'2008-06-05T23:40:00+08:00', content:mathNotesDraft, contentStatus:'draft-from-expanded-script' },
 { id:'family-photo', path:'我的文档/我的图片/全家福_2008春节.jpg', kind:'file', mime:'image/jpeg', appId:'image-viewer', createdAt:'2008-02-07T19:42:00+08:00', modifiedAt:'2008-02-07T19:42:00+08:00', assetId:'ch01.photo.family.2008', contentStatus:'missing-runtime-asset' },
 { id:'chair-photo', path:'桌面/毕业照片/未命名.jpg', kind:'file', mime:'image/jpeg', appId:'image-viewer', createdAt:'2008-06-06T22:18:00+08:00', modifiedAt:'2008-06-06T22:18:00+08:00', assetId:'prop.chair.ch01.stage1', contentStatus:'missing-runtime-asset' },
 { id:'class-photo-1', path:'桌面/毕业照片/04_高三三班_操场合影.jpg', kind:'file', mime:'image/jpeg', appId:'image-viewer', createdAt:'2008-05-28T16:15:00+08:00', modifiedAt:'2008-05-28T16:15:00+08:00', assetId:'ch01.photo.class.1', contentStatus:'missing-runtime-asset' },
 { id:'class-photo-2', path:'桌面/毕业照片/02_教室课间.jpg', kind:'file', mime:'image/jpeg', appId:'image-viewer', createdAt:'2008-05-26T10:05:00+08:00', modifiedAt:'2008-05-26T10:05:00+08:00', assetId:'ch01.photo.class.2', contentStatus:'missing-runtime-asset' },
 { id:'practice-recording', path:'桌面/英语录音/口语练习.wav', kind:'file', mime:'audio/wav', appId:'sound-recorder', createdAt:'2008-06-02T20:14:00+08:00', modifiedAt:'2008-06-02T20:14:00+08:00', assetId:'ch01.audio.practice', contentStatus:'missing-runtime-asset' },
 { id:'unknown-recording', path:'桌面/英语录音/未命名.wav', kind:'file', mime:'audio/wav', appId:'sound-recorder', createdAt:'2008-06-06T22:21:00+08:00', modifiedAt:'2008-06-06T22:21:00+08:00', assetId:'ch01.audio.unknown', contentStatus:'missing-runtime-asset' },
 { id:'local-song-1', path:'桌面/本地音乐/01_夏夜单曲.mp3', kind:'file', mime:'audio/mpeg', appId:'media-player', createdAt:'2008-05-19T21:05:00+08:00', modifiedAt:'2008-05-19T21:05:00+08:00', assetId:'ch01.music.1', contentStatus:'missing-runtime-asset' },
 { id:'local-song-2', path:'桌面/本地音乐/02_操场风声.mp3', kind:'file', mime:'audio/mpeg', appId:'media-player', createdAt:'2008-05-19T21:08:00+08:00', modifiedAt:'2008-05-19T21:08:00+08:00', assetId:'ch01.music.2', contentStatus:'missing-runtime-asset' },
 { id:'local-song-3', path:'桌面/本地音乐/03_风吹进来.mp3', kind:'file', mime:'audio/mpeg', appId:'media-player', createdAt:'2008-05-19T21:08:00+08:00', modifiedAt:'2008-05-19T21:08:00+08:00', assetId:'ch01.music.3' },
 ...keepsakes,
];

export const ch1Applications = [
 { id:'explorer', label:'资源管理器', supportsFiles:true },
 { id:'notepad', label:'记事本', supportsFiles:true },
 { id:'image-viewer', label:'图片和传真查看器', supportsFiles:true },
 { id:'sound-recorder', label:'录音机', supportsFiles:true },
 { id:'oo', label:'QQ', supportsFiles:false },
 { id:'media-player', label:'Windows Media Player', supportsFiles:true },
 { id:'minesweeper', label:'扫雷', supportsFiles:false },
 { id:'recycle-bin', label:'回收站', supportsFiles:false },
] as const;
