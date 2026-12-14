// Export the on-screen contents of the local playthrough. This deliberately
// omits engine flags, event labels, route names, solution notes and debug ids.
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { readCheckpoint } from './verify-continuity.mjs';

const root = 'artifacts/feature-film';
const [out='material', prefix='proof20'] = process.argv.slice(2);
assert.ok([out,prefix].every(v=>/^[a-zA-Z0-9-]+$/.test(v)));
const dest = join('artifacts/audience',out);
const current=prefix==='third0';
const chapter = i => current && i===1 ? 'rc101' : prefix==='review21' ? ['','rc101','proof212','proof213','rc104','proof205','proof216','proof207','proof208','review219'][i] :
  [1,2,3,4,6].includes(i) && prefix==='proof20' ? `rc10${i}` : `${prefix}${i}`;
const source = id => join(root,'rehearsals',id);
const state = id => readCheckpoint(join(root,'checkpoints',`${id}.json`)).state;
const all = state(chapter(9)), other=state(chapter(9)+'clean');
assert.ok(all.ending==='restore' && other.ending==='clean' && other.run===all.run);
const before = state(chapter(8));
const getDocument = id=>readFile(join(source(id),'document.txt'),'utf8');
const txt=await getDocument(chapter(9));
assert.equal(txt,await getDocument(chapter(9)+'clean'));
const pad = n=>String(n).padStart(2,'0');
const code = { 'qq.yong':'大勇','qq.class':'高三（3）班','qq.shao':'老邵','qq.qing':'方晴','wx.sun':'孙姐','wx.qing':'方晴','wx.mom':'妈妈','wx.shao':'老邵' };
const collect=s=>Object.entries(s.threads).flatMap(([t,{messages}])=>messages.map(m=>({at:m.at.slice(0,19).replace('T',' '),thread:code[t],from:m.from,text:m.text}))).sort((a,b)=>a.at.localeCompare(b.at));
const a=collect(all), b=collect(other), common=collect(before);
assert.deepEqual(common,a.slice(0,common.length));assert.deepEqual(common,b.slice(0,common.length));
const position = m=>['2008-06-09','2012-05-21','2012-05-23','2014','2022','2026-06-09','2026-06-09 16:30','2026-06-09 18:10'].filter(start=>m.at>=start).length+1;
const rows=(items)=>items.map(m=>`${m.at}  [${m.thread}]  ${m.from}　${m.text}`).join('\n');
const first = `21:36　大勇　考完去网吧不？这回我请客。\n21:38　陈默　不知道，感觉这次又要考砸了……\n21:38　大勇　你想那么多干嘛啊\n21:39　大勇　考完再说呗，我又不嫌你丢人。\n21:40　陈默　嗯。`;
const shots = [[],[2,5,6,7,8,10,12,14,16,20,25,26],[4,8,9,13,14,15,16,18,19],[3,4,9,10,12,13,14],[4,6,8,9,12,15,16,18,20],[3,4,6,7,11,12,13,14,16,19,20,21,22,24],[3,4,5,6,7,8,9,10,11,12],[3,6,7,8,9,11,12,14],[5,7,9,10,11,12,13,15,16,17],[4,5,6,7,8,9,10,14,18,20,21,22,23]];
const output=['《陈默的桌面》　一次游戏中的聊天、文档和画面节选\n\n每段先读对应的聊天，穿插看同编号的游戏截图。每行方括号内是窗口名。消息按游戏内显示的时间排，时钟会随场景前进。有的对话只在截图中出现。节选不含声音、鼠标行程和未走到的分支。'];
const pending=[];
if (current) {
  shots[3]=[3,4,5,6,7,8,9,10,12,13,14,15,18];
  shots[6]=[3,4,5,6,7,8,9,10,11,12,13,14,15,16];
  shots[7]=[3,4,5,6,7,8,9,10,11,12,13,14,15];
  shots[8]=[3,5,6,7,9,10,11,12,13,14,15,16,17,18];
  shots[9]=[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27];
  output.push('这是一次加速操作测试的摘录。为方便阅读，聊天时间只列到分钟。记事本按屏幕原样保留空行。两份尾声分别附所选操作的确认画面。');
}
function illustrations(id,heading,list){
  const names=list.map(n=>{
    const name=`${heading}-${pad(n)}.png`;
    pending.push([join(source(id),`step-${pad(n)}.png`),join(dest,name)]);
    return name;
  });
  return `画面　${names.join('　')}`;
}
for (let i=1;i<=9;i++) {
  const id=chapter(i);
  const actual=prefix==='review21'&&[2,3,6].includes(i)?collect(state(id)):a;
  const here=actual.filter(m=>position(m)===i);
  output.push(`\n—— ${pad(i)} ——`,illustrations(id,pad(i),shots[i]));
  if (i===1) output.push('QQ 本地聊天记录\n'+first);
  if (i===5) output.push('2014 年 7 月 18 日，平板上留下的便条和文件见画面。');
  if(current&&i===6){
    here.push(...[
      ['2022-09-16','方晴','晚上想吃番茄炒蛋，下班早点回来呀。','行，顺路买番茄。','家里有，你别又买一袋。'],
      ['2022-09-16','老邵','月底办酒。你来吃饭就行，不用提前来搬桌子。','上次你不是说小办？','本来是。现在连放照片的投影都借好了。社团那张夜拍你有吧？周二给我，挑方晴也在的那张。'],
      ['2024-10-19','方晴','这张一米二的比你挑的那张短十五公分。客厅真没你想的那么大。','两个人坐够，来朋友怎么办？','朋友一个月来一次，我每天都要从它旁边过。'],
    ].flatMap(([day,thread,...lines])=>lines.map((text,i)=>({thread,text,from:i%2?'陈默':thread,at:`${day} 09:${30+i}:00`}))));
    here.sort((a,b)=>a.at.localeCompare(b.at));
  }
  if (i!==9 && here.length) output.push(rows(here));
  if (i===1) output.push('随便写写.txt\n'+all.facts['c1.diary']);
  if (i===9){
    const end=here.findIndex(m=>m.text.includes('六个，算上你'))+1;
    assert.ok(end>0);
    output.push(rows(here.slice(0,end)),'记事本\n'+txt);
    for(const [title,variant,note] of [['甲',id,here],['乙',id+'clean',b.filter(m=>position(m)===9)]]){
      output.push(`\n—— ${title} ——`,illustrations(variant,title,current?[28,29,30]:[24,25,26]),rows(note.slice(end)));
    }
  }
}
await mkdir(dest,{recursive:false});
for(const [original,sample] of pending)await copyFile(original,sample);
const result=output.join('\n\n')+'\n';
await writeFile(join(dest,'阅读.txt'),current?result.replace(/^(\d{4}-\d\d-\d\d \d\d:\d\d):\d\d  \[/gm,'$1  ['):result,{flag:'wx'});
console.log('画面',pending.length,'消息',a.length,'另一尾声',b.length,'字数',output.join('').length);
