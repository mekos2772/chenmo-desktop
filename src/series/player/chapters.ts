import {episodeEra, localStamp, storyStamp} from '../core/story';
import type {Chapter, Effect, Era, StoryState} from '../core/types';

export const names:Record<Era,string>={xp:'Windows XP',win7:'Windows 7',win8:'Windows 8.1',win10:'Windows 10',win11:'Windows 11'};
export const chapterNo=(n:Chapter)=>`第${'〇一二三四五六七八九'[n]}章`;
export const chapters:Record<Chapter,{
  title:string; start:string; place:string; interval:string; line:string; note:[string,string,string];
}>={
  2:{title:'备份完成之前',start:'2008-06-09T01:26',place:'家里',interval:'高考结束的那个晚上',
    line:'考完了。班群里还在对答案。\n大勇说，他那儿有一份没压过的照片。',note:['准考证收好','毕业照　拷一份','英语答案给晓雯']},
  3:{title:'我们也在照片里',start:'2012-05-21T19:42',place:'大学宿舍',interval:'四年后',
    line:'快毕业了，宿舍已经有人开始寄行李。\n方晴问，去年收工以后那张合影还在吗？',note:['五月　宿舍账','水电　四个人平分','饭钱另算']},
   4:{title:'重启以后再说',start:'2012-05-23T20:10',place:'大学宿舍',interval:'两天后',
     line:'今晚想找大勇帮忙看张照片。\n那张照片在我这儿打开时，样子有点不对。',note:['毕业册　第三页','今晚　20:30','等大勇上线']},
  5:{title:'电量停在百分之七十八',start:'2014-07-18T21:06',place:'出租屋',interval:'两年后',
    line:'大勇搬家，寄来一个旧纸箱。\n里面有台平板，充电线用皮筋捆了两圈。',note:['收件人　陈默','内件　旧平板','转接头在盒底']},
  6:{title:'留在原处的脸',start:'2022-09-16T15:20',place:'办公室',interval:'八年后',
    line:'今天下班前得把签收单交给孙姐。\n老邵要办酒了，问我还有没有大学的照片。',note:['东城店　南城店','缺两张返图','运费单另附']},
  7:{title:'正在被你自己使用',start:'2026-06-09T15:20',place:'办公室',interval:'第二天下午',
    line:'复盘前，孙姐让我再算一遍。\n昨天带回家的那块照片盘，还在我包里。',note:['南城店　签收 007','桌面展架　6 套','运费另计']},
   8:{title:'旧版本占用 42.8 GB',start:'2026-06-09T16:30',place:'办公室',interval:'同一天下午',
     line:'电脑还在重启。\n刚改好的那张表，等会儿得再打开看一眼。',note:['南城店　签收 007','桌面展架　6 套','运费另计']},
  9:{title:'原始用户',start:'2026-06-09T18:10',place:'办公室',interval:'当天傍晚',
    line:'办公室只剩下我这排灯还亮着。\n方晴说，六点多把原文件传过来。',note:['明早　备用机','回去前看微信','买鸡蛋']},
};

export function dateParts(at:string){
  const [year,month,day]=at.slice(0,10).split('-').map(Number);
  const weekday='星期'+'日一二三四五六'[new Date(Date.UTC(year,month-1,day)).getUTCDay()];
  const date=`${month} 月 ${day} 日`;
  return {year,date,weekday,time:at.slice(11,16),full:`${year} 年 ${date}　${weekday}`};
}

export function opening(s:StoryState){
  const chapter=s.finished&&s.chapter!==9?s.chapter+1 as Chapter:s.chapter;
  const fresh=s.revision===0||!!s.finished;
  const info=chapters[chapter];
  const last=Date.parse(s.events.at(-1)?.at??'');
  const start=last>Date.parse(info.start+':00+08:00')?localStamp(last):info.start;
  const at=fresh?start:storyStamp(s);
  const line=chapter===9&&!s.facts['c8.cameraFound']?'天快黑了。\n我还在等方晴传那张照片。':
    chapter===4&&s.facts['c3.remoteRequested']?'大勇说，八点半能上 QQ。\n我想让他看看，那张照片在我这儿是怎么打开的。':info.line;
  const home=chapter===6&&!fresh&&s.facts['c6.phase']!=='work22';
  const place=home?'家里':info.place;
  const note=home?['买纸巾','番茄先炒软','水少一点']:info.note;
  return {...info,line,chapter,fresh,home,place,note,era:episodeEra[chapter],at,...dateParts(at)};
}

// Jumps within one chapter return to the same machine. A change of clock
// during ordinary chat is never a scene transition.
export function intermission(s:StoryState, action:Effect){
  if(!action.at)return;
  if(action.log==='session.morning' && (s.chapter===2||s.chapter===4))
    return {at:action.at,label:s.chapter===2?'天亮以后':'第二天早上',duration:3300};
  if(action.log==='c6.calendar.advance' && s.chapter===6){
    const phase=action.set?.['c6.phase'];
    const label=phase==='night22'?'下班回到家':phase==='fade22'?'四天后':phase==='weekend24'?'两年后的周末':'雨停以后';
    return {at:action.at,label,duration:phase==='night22'||phase==='fade22'?2900:4300};
  }
}
