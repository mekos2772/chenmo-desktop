import { storyStamp } from '../core/story';
import type { Context, Effect, Notice, StoryState, Timed } from '../core/types';
import type { Phrase } from '../ui/contracts';
import { backupKeys } from './backup';
import { group, help, may, qing, shao, yong } from './story';
import { album, albumFile, albumFits, canReadPhoto } from './yearbook';

const line = (text:string,reply:string|string[],effect?:Effect):Phrase => ({text,reply,effect});
export function schoolTalk(c: Context, thread:string) {
  const agreed=c.str('c2.agreement')==='accepted';
  if(thread===group) return c.has('c2.morning') ? [line('我醒了还以为得去上早读。','陶晓雯：我也是。')] : [
    line('别对了，越对越睡不着。',['好吧。刚才在纸上写了一遍，居然觉得两个都像真的。','睡醒以后我把借你的英语答案拿走，不对答案，就把纸拿走。']),
    line('你也还没睡。',['下午考完回来睡了一大觉。现在精神得能再考一场。',c.has('c2.lunchOffered')?'就食堂那张，别的几张手都抖了。':'手机里有几张，等我找着数据线。']),line('食堂那张挺好。','大勇还说我拍半天，害他吃了顿凉的。'),
  ];
  if(c.has('c2.morning')) return [
    agreed ? line('睡过了，对不起，让你白等了。',['醒了就行。','铲子我都没借到，拿了个花盆的小铲，估计也挖不动。']) : line('刚醒，昨晚弄太晚了。','下午我出门，盒子改天挖。'),
    line('昨晚那个故障有点怪。重开以后觉得不太对。','人不舒服还是电脑不舒服？'),line('说不上来，可能太困了。',['那先吃点东西。电脑放着又不会长腿跑。',c.str('c2.receive')==='done'?'原图都在我那，别因为复制失败急成这样。':'你要原图我再传一份。']),
    line('下次我带。','你先吃饭去吧。下午我得出门，下回再说。'),line('好，谢谢。','谢什么。你昨晚睡傻了啊。'),
  ];
  if(c.state.volume.anchor==='disk') return [
    line('刚才蓝屏了，重开以后能动了。','我说呢，你那边半天不动。'),line('照片复制没做完。','那就明天弄。你这盘新买的，别熬着跟它较劲。'),line('嗯。不好意思，让你等到现在。','你干吗突然这么客气。'),line('是有点困了。',agreed?'困就睡。九点我来，你听见手机响就起。':'困就睡，醒了再联系。'),line(agreed?'先不说了，上午见。':'先不说了。','行，别折腾了。'),
  ];
  const phase=c.state.at.slice(11,16);
  if(phase==='03:08') {
    const saved=c.list(backupKeys.saved);
    const all=saved.filter(id=>id.startsWith('c2.card.')).length===12;
    const done=all?'我这边拷完了':'这批拷完了';
    return [
      ...(saved.length&&!c.has(backupKeys.final)?[line(agreed?`${done}，九点见。`:`${done}，你先睡。`,c.has('c2.lunchOffered')?['看下班群，晓雯找你呢。',agreed?'九点见，你可得起来。':'我去刷牙了。']:'好，早点睡。')]:[]),
      line('最后一批，三分钟。',['别三分钟又三分钟。','我先去刷牙，窗口不关，你好了喊一声。']),...(c.has(backupKeys.final)?[line(help,[])]:[]),line('别等我了，先睡吧。','好，醒了联系。',{set:{'c2.yongAway':true}})];
  }
  if(phase==='02:38') return [
    line('去哪？',['装什么。挖你那个铁盒。','你当年埋完还踩两脚，说谁也发现不了。现在谁也发现不了，包括咱俩。']),
    line('去，九点老地方。',['九点你家楼下，你带把小铲，别拿你家炒菜的。','我记得里面有个红玻璃弹珠，还有一张写了字的纸。'],{set:{'c2.agreement':'accepted'}}),
    line('今天不去了。','行，那改天，别让我白下楼。',{set:{'c2.agreement':'canceled'}}),
    line('改下午吧，我现在一点都不困，肯定起不来。',['下午我爸要去姥姥家，拉着我一起。你不是说上午凉快？','真困就先睡，盒子也不会自己跑。']),
    line('纸上写的谁先考上大学谁请吃饭。',['得了，是你说长大要买一台街机放家里。','还有两张没用过的游戏币。挖出来不知道还能不能用。']),line('那家店早没了。','那就留着呗。又不靠它发财。'),
    line('我看看，反正盘还没弄完。','你先开本地测试，我上传呢，视频一开又要断。'),line('算了，不开了，明天再弄。','行，别弄了，早点睡。'),
    ...(c.has('c2.preview.tired')?[line('看起来还行，就是有点暗。','你那屋灯本来就那样。'),line('我脸像没睡醒。','你下午睡太久，睡肿了。现在关机，早上洗个脸就行。')]:[]),
    line('你先睡吧。','行，我传完这份就下。',{set:{'c2.yongAway':true}}),
  ];
  return [
    line('你书都卖了吗？',['哪能这么快，今天才搬回来。我妈说先留两本。','又不是非得一晚上给高中办个葬礼。']),
    ...(c.str('c2.receive')==='done'?[line('收到了，一共多少张？',['十二张。别照文件名数，有个名字中间空了一号，相机里那张拍的是鞋，已经删了。','我还欠晓雯一份。传完我就睡，早上得起。'])]:[]),
    line('你文明点。','行行，毕业典礼，文明点。你那英语磁带借我的还在吗？'),line('在纸箱里，明天给你。','谢天谢地。你要删自己录音可以，别把我的也扔了。'),
    line('郭磊还在线？','在，刚才还问我能不能把鞋也传给他。'),
  ];
}

export const schoolContacts=[{thread:group,name:'高三（3）班',subtitle:'班级群'},{thread:yong,name:'大勇',subtitle:'罗勇'}];
export const collegeContacts=[{thread:shao,name:'老邵',subtitle:'寝室 406'},{thread:qing,name:'方晴',subtitle:'校刊编辑部'},{thread:yong,name:'大勇',subtitle:'罗勇'}];
export const sampleName='DSC_0517_小图.jpg', fullName='DSC_0518.JPG', smallName='DSC_0518_小图.jpg';
export const later=(s:StoryState,time:string)=>storyStamp(s)<may(time)?may(time):undefined;
export const askForPhoto=(remaining:number):Timed=>({id:'c3.ask',remaining,effect:{ifOnline:true,sound:'qq',set:{'c3.asked':true},message:{id:'c3.ask.photo',thread:qing,from:'方晴',text:'去年五月活动室那一组，你这里还在不在？我在排社团告别帖。'}}});
export function canEndCollege(s:StoryState, saving=false){
  const f=s.facts;
  return !!((saving||f['c3.word.saved'])&&album(s,!saving).photo || f['c3.viewer.checked'] || f['c3.viewer.localOpened'] || f['c3.aero.seen'] || f['c3.remoteRequested']);
}
const meals = ['照旧带饭，青椒肉丝，不放香菜。','这次一起下楼。','我先不吃。'];
export function dormBill(meal:string) {
  return `五月宿舍账，老邵记\n\n电费 93.60，水费 72.00，共 165.60。\n四个人平分，每人 41.40。\n陈默上回先放了 10，剩 31.40。\n上周打印费各人自己算，不混进水电。\n${meal==='bring'?'今晚带饭 12，先别往这一栏填，免得最后算两次。':'吃饭的钱各人自理。'}\n押金等退宿那天一起核，不能今天就从电费里扣。`;
}
export const march = '三月那天，复试结果出来了。方晴给我发了一个句号。过了二十分钟，她说她在楼下吃馄饨。\n\n我本来想说再考一年，后来觉得这话不是我替她说的。\n\n我陪她走到车站。路上没怎么讲话。她说她现在不想听别人讲“还有机会”，只想先回宿舍把那袋书放下。';
export function collegeTalk(c:Context,thread:string):Phrase[] {
  const meal=c.str('c3.meal'), local=c.has('c3.viewer.localOpened');
  if(thread===shao) return [
    ...(!meal ? [line(meals[0],['十二块，放你桌边，吃完盒子自己丢。','水电账发你了，别把饭钱算两遍。']),line(meals[1],['我在楼梯口等你。','上回老板问了你两遍要不要辣。']),line(meals[2],'那我给你留半个馒头，饿了自己拿。')]:[]),
    line('我这次多少？',`电费加水费一共 165 块 6，四个人平分。你上回给了十块，剩 31 块 4。${meal==='bring'?'再加十二块饭钱。':''}`),
    line('上次押金不是说能抵最后一回吗？',['楼管说结清以后再退。你别听隔壁瞎传。','到时候你们一走，剩我一个对着水表。']),
    ...(meal && !c.has('c3.bill.paid') ? [line('放你书下面了，你回来点一下。',[]),line('明早给你。','行，明早先去打印店。')]:[]),
    line('我吃完帮你看目录。',['“致谢”跑到下一行了，打印出来是不是也这样？','明早我带 U 盘，你别又把论文传到聊天文件里。']),line('我累了，明早再看。','行，明天早上还有时间。',{set:{'c3.thesis.deferred':true}}),
    ...(c.has('c3.thesis.print')?[line('目录好了，明早直接印。','那就好，我看了半天，以为还得重写一遍致谢。')]:[]),
  ];
  if(thread===qing) return [
    line('在旧盘里。你要哪张？',['晚上收东西那次，六个人都站窗前。别发那张把我拍成闭眼的。','先发小图看构图。我这边网慢。']),
    line('你每次都说闭眼，最后每次都选它。','因为你每次只给我这张。今晚给我一点选择权好吗。'),line('为什么现在做告别帖？','再拖大家就各去各的城市了。我想把日期和名字写全。'),
    ...(c.has('c3.sent.photo') ? [line('你当时是不是让我再往中间站一点？','对啊，你跟门神似的贴最边上，裁图都不好裁。'),line('人名我去对签到表。','别把报名表全贴上来。有人早走了，还有人后来才过来帮忙收东西。'),line('我在文档里写了“活动室最后一盏灯”，会不会像活动室马上要拆了？','有点像。下周学弟学妹还在那儿开会。'),line('那我打算改成“收工以后”。','这个好。大家也不是只有上台的时候才值得拍。')]:[]),
    ...(c.has('c3.aero.seen')?[line('照片窗口闪了一下，我再看一遍。','先别熬夜折腾。你那个老盘从入学就跟着你，备份好再弄。')]:[]),
    line('你那边样书弄完了吗？',['还没，页码错了两处。我现在连目录都怕看见。','三月那袋考研的书，今天整理的时候才敢再拿出来。']),line('要不要把考研写进纪念册？','不写，今天是收社团照片，不需要把我每一件事都摊开。'),line('要不早点休息？','我还想把这一页改完，改完我就去睡。'),
  ];
  return [line('你现在还会帮人远程看电脑吗？我有个照片查看器的问题。',['会一点。别夸我，远程就是点两下。','我看了排班，22 号值班。23 号晚上八点半我在家，你把图和窗口准备好。'],{set:{'c3.remoteRequested':true},at:later(c.state,'22:06')}),
    ...(c.has('c3.aero.seen') ? [line(local?'旧盘有一张图拖窗口的时候像是脸叠起来，拷到桌面又没事。':'旧盘有一张图拖窗口的时候像是脸叠起来。','先别格式化。旧驱动有时候画面重绘会抽一下。')]:[]),
    ...(c.has('c3.viewer.checked')?[line('我刚查了磁盘，没报错。','那先别折腾盘。')]:[]),line('好，麻烦你了。','你这语气怎么跟给客服写工单似的。'),
  ];
}
export function mealEffect(c:Context,text:string):Effect | undefined {
  const i=meals.indexOf(text);
  if(i===-1||c.has('c3.meal')) return;
  const schedule: Timed[]=c.has('c3.asked')?[]:[askForPhoto(4000)];
  if(i===0)schedule.push({id:'c3.food',remaining:16500,effect:{ifOnline:true,noEarlierThan:may('20:15'),message:{thread:shao,from:'老邵',text:'饭在你桌角，还是热的。目录那一行你帮我瞅瞅。'}}});
  return {set:{'c3.meal':['bring','together','skip'][i],'c3.bill.outstanding':i===0?43.4:31.4},schedule,at:later(c.state,'20:01')};
}
export function sendFile(c:Context,kind:'sample'|'photo'|'full'|'document'):Effect | undefined {
  const doc=album(c.state,true), title=doc.title, document=kind==='document';
  const name=document?albumFile:kind==='sample'?sampleName:kind==='full'?fullName:smallName;
  const local=kind!=='sample' && canReadPhoto(c.state,true);
  if(c.has('c3.sending')||!c.state.online||(document?!c.has('c3.word.saved'):!canReadPhoto(c.state,false) && !local))return;
  const review=()=>{
    if(!doc.photo)return '我打开还是个空框。你插完图以后是不是忘了保存？';
    if(doc.photo!=='night')return '这张也挺好。能不能换回活动室那张？那天的六个人都在。';
    if(!albumFits(doc))return '我这儿标题跑下一页去了。图缩小一点，和说明放在一起吧。';
    if(!title.trim())return '照片下面还空着，题目没取好？';
    if(title==='活动室最后一盏灯')return '这版先留着。“最后一盏灯”听着像活动室要拆了。我还挺想让人知道，散场以后是谁留下来收的东西。';
    return title==='收工以后'?'这版行，照片和日期都对上了，先按这一页留。':`“${title}”，这版我收到了。`;
  };
  const original=c.has('c3.sent.photo')||c.has('c3.sent.sample')?'这回清楚了，先留着。':'原图传过来了，够清楚。先留着，我去对一遍名单。';
  const response=document?review():kind==='sample'?'门口这张是我拍的。你们五个倒是都在，我呢？换下一张。':kind==='full'?original:'这张可以，先把名单对好。我手边那份旧名单可能漏人了。';
  const attachment:Notice={thread:qing,from:'陈默',text:`[文件] ${name}`};
  return {set:{'c3.sending':name,'c3.transferState':'sending','c3.sendFromDisk':!document&&!local},log:'qq.file.send',detail:`发送 ${name}`,target:qing,
    schedule:[{id:'c3.transfer',remaining:kind==='full'?3700:2000,effect:{ifOnline:true,ifFact:{key:'c3.sending',is:name},actor:'player',message:attachment,
      set:{'c3.sending':null,'c3.transferState':'sent','c3.sent.name':name,[`c3.sent.${kind}`]:true,...(document?{'c3.sent.title':title,'c3.sent.caption':doc.caption,'c3.sent.size':doc.size,'c3.sent.image':doc.photo,'c3.sent.wrap':doc.wrap}:kind==='full'?{'c3.sent.photo':true}:{})},
      schedule:[{id:'c3.answer.file',remaining:1500,effect:{ifOnline:true,sound:'qq',message:{thread:qing,from:'方晴',text:response}}}]}}]};
}
export const cancelSend:Effect={set:{'c3.sending':null,'c3.transferState':'cancelled'},cancel:['c3.transfer'],log:'qq.file.cancel',detail:'传输中止，文件未送达',target:qing};
