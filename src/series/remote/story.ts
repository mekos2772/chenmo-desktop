import type {Context,Effect,StoryState} from '../core/types';
import type {Phrase} from '../ui/contracts';
import {sharing, unshare, requestEject, capture} from '../tablet/model';
import {storyStamp} from '../core/story';

export const yong='qq.yong',qing='qq.qing';
export const say=(text:string)=>({thread:yong,from:'大勇',text});
const line=(text:string,reply:string|string[],effect?:Effect,aliases?:string[]):Phrase=>({text,reply,effect,aliases,delay:1450});
const set=(key:string,value=true):Effect=>({set:{['c4.'+key]:value}});
export const time=(s:StoryState,clock:string)=>Date.parse(storyStamp(s))<Date.parse(`2012-05-23T${clock}:00+08:00`)?`2012-05-23T${clock}:00+08:00`:undefined;

export function invitation(s:StoryState):Effect|undefined{
  if(!s.online)return;
  if(s.facts['c4.shared']||s.facts['c4.invited'])return {open:'c4.assist'};
  return {set:{'c4.contacted':true,'c4.invited':true},log:'remote.request',target:yong,detail:'邀请大勇排查照片查看器',
    schedule:[{id:'c4.invite',remaining:1750,effect:{ifOnline:true,open:'c4.assist',message:say('我把远程发过来了。你先把不想给人看的窗口收起来。'),sound:'qq'}}]};
}
export function phrases(c:Context,thread:string):Phrase[]{
  const next=c.has('c4.morning');
  if(thread===qing)return next?[
    line('我把昨天存的那版给你。','好。文件传过来就行，我中午看。'),line('还没。','那你别赶了，明天再看。')]:[
    line('你那两页前天不是改过了吗？',['改过的是目录，改过头了。','编辑有时是在和页码谈恋爱，关系还不好。']),
    line('那你今晚还看照片吗？',c.has('c3.sent.document')?'不看了。你前天发的我收好了。我自己这本还得熬。':'不看了。我自己这本一翻到目录就想关电脑。'),
    line('好。早点休息。','你也是。别把一张旧照片修成毕业论文。',undefined,['好','早点睡']),line('你说的倒是简单。','说完了。现在继续改那两页。')];
  if(next)return [line('没有。','你以前也总说没有。'),line('那现在呢？','现在我也不知道。可能只是我们说得少了。'),
    line('你最近怎么样？',['昨天买了个二手键盘，空格键黏得像你小时候那袋水果糖。','要收拾东西换地方上班了。旧地址先别寄东西。']),
    line('那你还买？','便宜。再说我也不是每天都得做正确选择。'),line('以前埋的铁盒，你还记得吗？',c.has('c2.missedMeeting')?'记得。那年早上，我在老地方等了好久。':'记得。车棚还在，第二根柱子没换过。')];
  if(c.has('c4.installed'))return [
    line('起来了。',c.has('c4.updateCut')?['刚才断得真快。','我还有一句没问完。']:['那就好。','先别急着把盘接回去。'],set('followup'),['电脑起来了','重启好了','好了','还没看']),
    line('哪句？',c.has('c4.sawWarning')&&c.has('c4.sawName')?'先叫我名字，又叫我别重启。陈默，那两句话是不是都在跟我说？':c.has('c4.sawWarning')?'那个“别重启”，是说给咱俩谁听的？':'你说要把本子寄给谁来着？'),
    line('我也不知道。','行，那就先不知道。'),line('今天先停。','嗯。下回开机先别让老盘一直转。',set('followup')),
    ...(c.has('c4.capture1')||c.has('c4.capture2')?[line('刚才的截图发我吧。','发过去了。要是不舒服，删了也行。',{open:'c4.received'})]:[]),
    line('我会把原盘留着。','好。回去的车票买了没？',set('followup'))];
  const choices:Phrase[]=[];
  if(!c.has('c4.contacted'))choices.push(line(c.has('c3.remoteRequested')?'现在有空吗？':'我这边有张照片显示不对，方便帮我看看吗？',
    ['刚到家。你那张照片还在？','我热个饭。你先跟我说说怎么回事。'],{...set('contacted'),at:time(c.state,'20:22')},['有空吗','在吗','现在有空吗']));
  if(!c.has('c4.shared'))choices.push(line('一拖窗口，六个人的脸像是叠在一起了。',['先按老电脑重绘出错查。别急着格式化。','点上面远程协助就行。打字说也行。'],set('contacted'),['照片一拖就闪','图在移动硬盘上']));
  if(c.has('c4.warning')||c.has('c4.sawWarning'))choices.push(line('你也看见那行字了？',c.has('c4.sawWarning')?'看见了。你先别重启，东西存了没？':'你说的是哪一行？我这边没看到。'),line('你觉得是盘里写的？','我不知道从哪儿来的。我不想骗你说我知道。'));
  if(c.has('c4.copyChecked'))choices.push(line('我这边副本的备注是空的。','别存回去。先关掉照片，右下角把那个盘弹了吧。'),line('你觉得是电脑故障？',['我能想到的先是电脑故障。修不了就绕开。','别的我不敢跟你乱说。']));
  if(c.has('c4.sawName')||c.has('c4.name'))choices.push(
    line('是空的。我没输入。',c.has('c4.sawName')?['你电脑里为什么会写我名字？','这是照片备注吧？我这边光看见你在点鼠标。']:['什么是空的？你把名字打给我看。']),
    line('麻烦你了。',['又来了。前两天我问你备份了没，你回我“谢谢提醒”。','你以前跟我借铅笔，借三次还一次。什么时候这么客气了？'],set('polite')),
    line('我不知道该怎么聊。',['那就先说电脑，不用一下把四年都说完。','你记得小学捉迷藏，杂物间的门卡住那次吗？'],set('closet')),
    line('你后来不是把我带出来了吗？',['门是自己松的。我就在台阶边坐着。','你说不许回头，要等你哭完了才能走。'],set('stairs')),
    line('你当时没走啊。','我也在等我妈叫我回家。你后来还把糖塞我兜里，黏得要命。'),
    line('人总会变。','我知道。就是有时候跟你说话，像隔着一层东西。'),line('你想多了。','可能吧。先说电脑。'));
  choices.push(line('你那边看得清吗？',sharing(c.state)?'慢半拍，字能看清。右键点属性，翻到详细信息，来回切两次。':'还没共享呢。你自己点右键，进属性看详细信息，来回切两次。'),
    line('要对照哪一份？','从原盘复制到桌面临时文件夹，再看一遍属性。先别覆盖原件。'),line('那只铁盒还在吗？','上次路过，那棵树旁边已经铺砖了。'),
    line('我先不动它了。','好。先存好你开着的东西，明天再说。',set('stopTonight')));
  return choices;
}
export function takeFrame(s:StoryState,n:1|2):Effect|undefined{
  const e=capture(s,n);if(!e)return;
  return {...e,set:{...e.set,[`c4.capture${n}At`]:storyStamp(s)},schedule:[{id:`c4.sent${n}`,remaining:1550,effect:{ifOnline:true,message:say(n===1?'这张我留着了。再复制一份到桌面临时文件夹，看看备注。':'第二张也存了。等电脑起来我发你。'),sound:'qq'}}]};
}
export function unplug(s:StoryState):Effect|undefined{
  if(!s.volume.connected)return;
  if(s.windows.some(w=>w.id==='c4.original'||w.id==='c4.normal'))return {open:'c4.eject',set:{'c4.ejectState':'busy'}};
  return requestEject(s);
}
export function ready(s:StoryState){
  const f=s.facts;
  return !!(f['c4.followup']&&f['c4.installed'] || (f['c4.warning']||f['c4.ejectSeen']) && f['c4.name'] && (f['c4.copyChecked']||f['c4.stopTonight']||!f['c4.contacted']));
}
export function morning(s:StoryState):Effect{
  const reply=s.facts['c4.contacted']?[say('昨晚我说话有点直，别往心里去。')]:[];
  return {...unshare(),at:'2012-05-24T09:18:00+08:00',set:{...unshare().set,'c4.morning':true,'c4.who':reply.length?yong:qing,'c4.ejectSeen':true,'c4.location':'root','c4.invited':false},
    clearTimers:true,resetWindows:true,open:'c4.qq',volume:{connected:false},online:true,sound:'qq',message:[{thread:qing,from:'方晴',text:'昨晚把页码弄好了吗？中午还能帮你再看一遍。'},...reply],log:'session.morning',detail:'第二天上午重新打开电脑'};
}
