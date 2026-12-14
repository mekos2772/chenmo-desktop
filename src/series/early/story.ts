import type { Effect, Facts, Notice, StoryState, Timed } from '../core/types';
import { backupKeys, type BackupPhoto } from './backup';

export const yong = 'qq.yong', group = 'qq.class', qing = 'qq.qing', shao = 'qq.shao';
export const c2chat = 'c2.qq', c3chat = 'c3.qq', backupId = 'c2.backup';
export const day = (time: string) => `2008-06-09T${time}:00+08:00`;
export const may = (time: string) => `2012-05-21T${time}:00+08:00`;
export const yongMessage = (text: string): Notice => ({ thread:yong,from:'大勇',text });
export const schoolPath = 'C:\\我的文档\\我的图片\\高三', groupPath = 'C:\\我的文档\\群相册', defaultReceive = 'C:\\我的文档\\接收的文件';
export const packageName = '操场原图_补齐.rar';
export const lunchId = 'c2.phone.lunch', lunchName = '食堂_手机原图.jpg';
export const lunchNote: Notice = {thread:group,from:'陶晓雯',text:'食堂那张我从手机里倒出来了，原图放群里了。陈默，麻烦你往盘里也存一份。我妈明天要把这手机拿回去用。'};
export const packageFolder = (state: StoryState) => `${state.facts['c2.receive.path'] || defaultReceive}\\操场原图_补齐`;
export const archiveName = 'DSC_0607.JPG';
export const help = '大勇，我这边不对，你先别下';
const file = (id:string, name:string, path:string, photo:BackupPhoto['photo'], date:string, bytes:number, kind:BackupPhoto['kind']='local', pixels:BackupPhoto['pixels']=[2048,1536]): BackupPhoto => ({ id,name,path,photo,date,bytes,kind,pixels });
export function catalogue(s: StoryState): BackupPhoto[] {
  const f=s.facts;
  const retained = (key: string, photo: BackupPhoto['photo'], name: string, date: string, size: number) => {
    const originalName = String(f[`c1.${key}Name`] ?? name);
    const path = String(f[`c1.${key}Path`] ?? schoolPath).replaceAll('/','\\');
    return file('c1.'+key, originalName, path.endsWith('\\'+originalName) ? path.slice(0,-originalName.length-1) : path, photo, date, size);
  };
  return [
    file('c2.small',archiveName,groupPath,'class','2008-06-08 18:26',54382,'album',[480,320]),
    file('c2.lunch','食堂.jpg',groupPath,'dinner','2008-06-08 18:29',187352,'album',[800,600]),
    file(lunchId,lunchName,defaultReceive,'dinner','2008-06-05 12:11',330210,'local',[1600,1200]),
    retained('class','class','操场合照.jpg','2008-06-05 18:30',2235408),
    retained('classroom','class','教室合影.jpg','2008-06-05 18:34',1984242),
    retained('family','family','春节合影.jpg','2008-02-07 16:32',2014201),
    ...Array.from({length:12},(_,i) => file('c2.card.'+i,`DSC_${String(607+i+Number(i>3)).padStart(4,'0')}.JPG`,packageFolder(s),'class',`2008-06-07 17:${24+i}`,3142256 + (27119*i)%401371,'camera',[3072,2048])),
  ];
}
export function sources(s:StoryState) {
  return catalogue(s).filter(item => item.id === lunchId ? s.facts['c2.lunchReceived'] : item.id.startsWith('c1.') ? s.facts[item.id+'Available'] : item.id.startsWith('c2.card.') ? s.facts['c2.extracted'] : s.facts['c2.albumRetrieved']).map(f => f.id);
}
/** Only an existing, completed backup gets a late contribution. Receiving it
 * selects the local file, without changing the clipboard or writing to F:. */
export function openLunch(s:StoryState):Effect|undefined {
  if(!s.facts['c2.lunchOffered'] || s.volume.anchor!=='none' || !s.at.startsWith('2008-06-09T03:08:'))return;
  const local=!!s.facts['c2.lunchReceived'];
  if(!local&&!s.online)return;
  return {set:{'c2.lunchReceived':true,'c2.promptLunch':false,'c2.backup.path':defaultReceive,[backupKeys.selection]:[lunchId]},open:backupId,
    log:local?'file.locate':'qq.file.received',target:lunchId,detail:`${defaultReceive}\\${lunchName}`};
}
export const groupHistory = [
  ['许老师','19:43','这两天先休息。要估分的同学自己估，不要在群里追着别人问。'],['郭磊','19:44','那是不是可以把物理扔了'],['陶晓雯','19:44','我妈说留给我弟，我弟刚上初一。'],['大勇','19:45','你弟还得替它保管三年'],['许老师','19:46','别急着卖书，报志愿时还要找一些材料。照片原图陈默在收，谁那有没传的再问问他。'],
].map(([from,time,text]) => ({from,text,at:`2008-06-08T${time}:00+08:00`}));
export const yongHistory = [
  ['大勇','23:18','我借到那张相机卡了，有几张不是群相册里压过的。'],['陈默','23:19','发我吧，我今天买了个盘，正好一起放进去。'],['大勇','23:20','我先给别人传完。家里上传一开网页就动不了，慢得跟邮寄似的。'],['陈默','23:20','我不急，反正下午睡过了。'],['大勇','00:52','你妈没把电源拔了啊'],['陈默','00:53','她说都考完了，今天不管。'],['大勇','00:54','好日子，就这一天。'],
].map(([from,time,text]) => ({from,text,at:`2008-06-${time.startsWith('00')?'09':'08'}T${time}:00+08:00`}));
export const schoolNotes: Record<string,[string,string]> = {
  keep:['先别扔.txt',`给后面的自己看，省得明天一觉醒来全忘了。\n\n准考证和报名那几张纸先装一个袋，别跟草稿纸一起卖了。老师说查分时可能还要找。身份证放原处，今天差点顺手塞进书箱。\n\n课本：数学和英语先留。不是还要学，是书页上有很多名字，扔之前想再看看。物理那本先不看，看到封面就烦。借别人的答案卷要还，不能卖掉还装不知道。\n\n照片：合照留原来的，不要把群相册小图当原图。食堂那张也留，虽然拍得很糊。陶晓雯说等她拍完再动筷子。大勇把筷子放下了，左手还捏着一块鸡蛋。\n\n英语录音：想删，太难听。又有点想听听大学以后会不会还这样。明天再决定。\n\n电脑：先复制，确认盘里能打开，再删电脑上的。别图省事剪切。爸说他以前丢过一整个文件夹，至今也说不清自己按了什么。\n\n我以为考完会特别高兴，结果下午回家只想睡。睡醒还以为晚自习迟到了，找了一会儿校服。现在也不知道该干什么，先把桌面收拾了吧。`],
  box:['新盘纸盒.txt','6 月 8 日晚上买的。80G，USB 口，两根插头那条线别丢。\n电脑里显示七十多 G，店里说算法不一样，不是少装了。\n小票夹在说明纸里，坏了先找这家店，别自己拆。\n爸说三百多块也不是白来的，不能拿着线拎。\n先放照片和家里的相片。电影能再下，照片没了没处找。'],
  summer:['暑假想做的事.txt','先写着，免得一个暑假过去，又只记得在家开电脑。\n\n把借的漫画看完。大勇肯定说自己早看过了，他以前总会把最后一页翻给我看，说是帮我的忙。\n\n去游泳。爸说他可以教我，又说他小时候是让人一把推进水里的。真这么教我就不去了。\n\n如果成绩还行，跟爸说想去省城。也不要把话说太满，真到那么远的地方，一个人都不认识。\n\n这个不用跟大勇说，他肯定要笑。两个小时的车，也叫远？\n\n铁盒挖了以后，把那张纸再放回去也行。现在想的事和以前也差不太多，只是街机变成了电脑。'],
  appointment:['上午的事.txt','6 月 9 日，上午九点。\n大勇来楼下，带小铲。旧车棚后面第二根柱子。\n找不到就去吃早饭，别把整块地都翻了。\n纸盒里的磁带带给他，英语答案给晓雯留着。'],
  tomorrow:['明日便条.txt',''],
};
export function morningMessages(agreement: string) {
  const rows=agreement==='accepted' ? [['08:46','我出门了。小铲带上。'],['09:02','楼下，起了没'],['09:07','打你手机没人接，别真睡过去了。'],['09:16','我先走了，下午还要跟我爸出去。'],['09:18','醒了回我一下，盒子改天挖。']] : agreement==='canceled' ? [['08:46','我出门了。'],['09:12','路过车棚，后面还没动过。下回再挖吧。'],['09:18','你那盘要还有问题留着小票。别自己拆。']] : [['08:46','你没回，我就先不在楼下等了。'],['09:18','醒了找我，下午我出门。']];
  return rows.map(([time,text])=>({ ...yongMessage(text), at:day(time) }));
}
export function receivePhotos(state:StoryState,path:string):Effect|undefined {
  if(!state.online || ['receiving','done'].includes(String(state.facts['c2.receive'])) || state.volume.anchor!=='none') return;
  return {set:{'c2.receive':'receiving','c2.receive.path':path},log:'qq.file.accept',target:packageName,detail:`保存到 ${path}`,
    schedule:[{id:'c2.receive',remaining:4300,effect:{ifOnline:true,ifFact:{key:'c2.receive',is:'receiving'},set:{'c2.receive':'done'},message:yongMessage('好了，你自己拆开看，我发最后一份。'),sound:'qq',log:'qq.file.received',target:packageName,detail:`${path}\\${packageName}　38.6 MB`}}]};
}
export function cancelReceive(state:StoryState,offline=false):Effect {
  return {set:{'c2.receive':'cancelled'},cancel:['c2.receive'],log:'qq.file.cancel',target:packageName,detail:offline?'网络中断，未收到原图':'取消接收操场原图',
    ...(state.online && !offline ? {message:yongMessage('行，那先用你手头那几张，我明天再传。')} : {})};
}
export function morning(s:StoryState):Effect {
  const notices:Notice[]=[...morningMessages(String(s.facts['c2.agreement'])),
    ...[['许老师','09:23','查分和填报时间定下来我发群里。休息归休息，准考证先保管好。'],['郭磊','09:24','老师我醒了还以为要上学。'],['陶晓雯','09:25','我也是。']].map(([from,time,text])=>({from,thread:group,text,at:day(time)}))];
  return {resetWindows:true,clearTimers:true,at:day('09:27'),online:true,open:c2chat,sound:'startup',log:'session.morning',detail:'查看上午的消息',
    message:notices,
    set:{'c2.contact':yong,'c2.missedMeeting':s.facts['c2.agreement']==='accepted','c2.morning':true,'c2.sleep':false,'c2.yongAway':false,'c2.fragment':null,'c2.promptDraft':false}};
}
export function messageDraft(ctxState:StoryState):Effect {
  const draft=ctxState.threads[yong]?.draft??'';
  const open=ctxState.windows.some(w=>w.id===c2chat) && ctxState.facts['c2.contact']===yong;
  const set:Facts={'c2.anomaly.started':true,'c2.preview_open_after':ctxState.windows.some(w=>w.id==='c2.preview')};
  if (!open) return {set:{...set,'c2.anomaly.result':'absent'},actor:'system'};
  const actions:Timed[]=[];
  const add=(remaining:number,effect:Effect) => actions.push({id:`c2.anomaly.${actions.length}`,remaining,effect:{actor:'anomaly',ifOpen:c2chat,ifFact:{key:'c2.anomaly.result',is:'editing'},...effect}});
  const characters=[...draft], length=characters.length, step=Math.max(1, Math.ceil(length/26));
  let offset=500;
  for(let i=length;i>0;i-=step) {
    const end=Math.max(0,i-step), left=characters.slice(0,end).join('');
    add(offset,{draft:{thread:yong,text:left},set:{'c2.draft_after':left,'c2.draft_removed':characters.slice(end).join(''),'c2.draft_removal':end?'editing':'completed'},...(i===length?{log:'draft.removed',target:yong,detail:draft}: {})});
    offset+=110;
  }
  for(const text of ['没','没事','没事了']) {
    add(offset+=260,{draft:{thread:yong,text},set:{'c2.anomaly.insert':text,'c2.draft_after':text},...(text==='没事了'?{log:'draft.inserted',target:yong,detail:text}:{})});
  }
  const canSend=ctxState.online;
  if(canSend) add(offset+900,{ifOnline:true,draft:{thread:yong,text:''},message:{thread:yong,from:'陈默',text:'没事了',id:'c2.anomaly.sent'},set:{'c2.anomaly.result':'sent','c2.anomaly.message':'c2.anomaly.sent'},
    ...(!ctxState.facts['c2.yongAway'] ? {schedule:[{id:'c2.after',remaining:2250,effect:{ifOnline:true,sound:'qq',message:[yongMessage('什么没事了？'),yongMessage(ctxState.facts['c2.help.sent']?'你前面说电脑不对？':'你刚才不是还在复制？'),yongMessage('先别开那么多东西了，赶紧关。')]}}]} : {})});
  add(offset+920,{set:{'c2.anomaly.result':'offline'},log:'draft.unsent',target:yong,detail:'未连接，消息未发送'});
  return {set:{...set,'c2.anomaly.result':'editing','c2.draft_before':draft},schedule:actions,actor:'system'};
}
export function interruptAnomaly(s:StoryState,reason:string):Effect {
  if(s.facts['c2.anomaly.result']!=='editing') return {};
  return {set:{'c2.anomaly.result':reason,...(s.facts['c2.draft_removal']==='editing'?{'c2.draft_removal':'interrupted'}:{})},cancel:s.queue.filter(t=>t.id.startsWith('c2.anomaly.')).map(t=>t.id),log:'draft.interrupted',detail:'异常输入中止，未发出',target:yong,actor:'system'};
}
export function copyReport(s:StoryState) {
  const rows=catalogue(s), list=s.facts[backupKeys.failed], written=s.facts[backupKeys.written];
  return `复制到：F:\\${s.facts[backupKeys.folder]}\n已完成：${Array.isArray(written)?written.length:0} 个文件\n未完成：${Array.isArray(list) && list.length ? list.map(id=>rows.find(r=>r.id===id)?.name).join('、'):'无'}\n\n原位置的文件未删除。\n请在确认目标文件可用后，再清理原位置。`;
}
