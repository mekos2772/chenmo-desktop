import { useState } from 'react';
import type { Context, Effect, Facts, PhotoId } from '../core/types';
import type { Contact, Phrase } from '../ui/contracts';
import { Chat } from '../ui/Chat';
import { Photo } from '../photos/Photo';
import { bookDirty, bookFor, saveBook } from './book';
import { activeThread, askToTest, cancelProjection, confirmReceipt, explainPaste, paste, storeAnswer, sunRecognizes } from './channels';
import { matchPhrase } from '../ui/chat/conversation';
import { sunset, parents, firstCopy } from './transfer';

const dinner = '第一次：番茄先炒，蛋晚点下，水太多，盖饭像汤泡饭。\n第二次：蛋先盛出来。少糖。爸说没葱不香，他还是吃了两碗。\n上周：番茄多炒一分钟，方晴说可以，她自己又去拿辣椒酱。\n今天先买纸巾。菜再好也不能拿报纸擦手。';
const people: Contact[] = [
  { thread: 'wx.sun', name: '孙姐', subtitle: '市场部　在线' },
  { thread: 'wx.qing', name: '方晴', subtitle: '栖禾图书　在线' },
  { thread: 'wx.mom', name: '妈', subtitle: '老家　刚刚' },
  { thread: 'wx.shao', name: '老邵', subtitle: '朋友　最近联系' },
];
const ch7People: Contact[] = people.slice(0, 3);
const commonChat: Record<string, { from: string; text: string }[]> = {
  'wx.sun': [
    { from: '孙姐', text: '你看见我标黄那一行没？不是又多买六套，是退回来六套。' },
    { from: '陈默', text: '看见了，刚才开的还是上午那份。' },
    { from: '孙姐', text: '你桌上是不是有八个最终版？' },
    { from: '陈默', text: '六个，另外两个叫最后一次。' },
    { from: '孙姐', text: '别贫了。供应商那笔运费你问了吗？' },
  ],
  'wx.qing': [
    { from: '方晴', text: '晚上想吃番茄炒蛋，下班早点回来呀。' },
    { from: '陈默', text: '行，顺路买番茄。' },
    { from: '方晴', text: '家里有，你别又买一袋。' },
  ],
  'wx.mom': [
    { from: '妈', text: '柜子里面这些书还要不要？你爸说留着占地方。' },
    { from: '陈默', text: '先别扔，我下回去看看。' },
  ],
  'wx.shao': [
    { from: '老邵', text: '月底办酒。你来吃饭就行，不用提前来搬桌子。' },
    { from: '陈默', text: '上次你不是说小办？' },
    { from: '老邵', text: '本来是。现在连放照片的投影都借好了。社团那张夜拍你有吧？周二给我，挑方晴也在的那张。' },
  ],
};
const dateChat: Record<string, { from: string; text: string }[]> = {
  'wx.sun': [
    { from: '孙姐', text: '南城二店说只能周日闭店以后进场。安装排期里的两家店对调一下。' },
    { from: '陈默', text: '行，我改完发你。' },
    { from: '孙姐', text: '不急。你说要去看家具，趁周末有空先去。' },
  ],
  'wx.qing': [
    { from: '方晴', text: '这张一米二的比你挑的那张短十五公分。客厅真没你想的那么大。' },
    { from: '陈默', text: '两个人坐够，来朋友怎么办？' },
    { from: '方晴', text: '朋友一个月来一次，我每天都要从它旁边过。' },
  ],
  'wx.mom': [
    { from: '妈', text: '这些书你下次回来一起挑，别说下回又不来。' },
  ],
};
const finalChat: Record<string, { from: string; text: string }[]> = {
  'wx.sun': [
    { from: '孙姐', text: '明天下午你把执行表带上，最后两家缺的返图我催。' },
    { from: '陈默', text: '好。展架数量用今天仓库发的那版？' },
    { from: '孙姐', text: '对，别看文件名的最终版，看修改时间。' },
  ],
  'wx.qing': [
    { from: '方晴', text: '作者今晚又说要发一遍校样。我想下班，他还想改名字。' },
    { from: '陈默', text: '昨天不是已经定了？' },
    { from: '方晴', text: '昨天是编辑部定的，今天是作者看了试读觉得不够像他。' },
    { from: '方晴', text: '搬家公司那两个时间你看了没有？' },
  ],
  'wx.mom': [
    { from: '妈', text: '你爸今天又把药盒放电视旁，出门找半天。' },
    { from: '陈默', text: '不是分好了吗？' },
    { from: '妈', text: '他嫌格子小，又放回原包装。你晚点有空再视频问他。' },
  ],
  'wx.shao': [
    { from: '老邵', text: '月底聚会你别又写“尽量”，把那天排进日历就行。' },
  ],
};

const quickReplies: Record<string, Phrase[]> = {
  'wx.sun': [
    { text: '我看到了，先按签收单改。', reply: ['好，改完告诉我，我再核一遍。'] },
    { text: '还是上午那份，我再找找。', reply: ['先看修改时间。上午那份没有你刚核的数。'] },
    { text: '我把改过的发给你。', reply: ['行。我晚上不用这台电脑。'] },
  ],
  'wx.qing': [
    { text: '你说，我听着。', reply: ['我现在就是想吐槽五分钟。'] },
    { text: '我先存完这个，晚点说。', reply: ['好，你先忙。真来不及就说一声。'] },
    { text: '知道了，我等一下。', reply: ['你现在像在回工作群。', '晚点回来记得买纸巾。'] },
  ],
  'wx.mom': [
    { text: '好，周末我问爸。', reply: ['好。你先忙自己的。'] },
    { text: '知道了。', reply: ['好，不用现在打电话。'] },
  ],
  'wx.shao': [
    { text: '这次赶不过去，改天吃饭。', reply: ['行，别硬赶，月底我把照片发你。'] },
    { text: '我把时间记上。', reply: ['行，那我给你留个位置。'] },
  ],
};

export function chatTranscript(ctx: Context, thread: string) {
  const history = (rows:typeof commonChat,day:string) => ctx.state.at.slice(0,10)<day?[]:
    (rows[thread]??[]).map((row,i)=>({...row,at:`${day}T09:${30+i}:00+08:00`}));
  return [...history(commonChat,'2022-09-16'),...history(dateChat,'2024-10-19'),...history(finalChat,'2026-06-08')];
}

function manualEdit(ctx: Context, thread: string, text: string): Effect {
  if (ctx.state.chapter === 7 && ctx.str('c7.paste') === thread) return { ...cancelProjection(ctx, '草稿被修改'), draft: { thread, text } };
  return {};
}

export function ChatRoom({ ctx }: { ctx: Context }) {
  const current = activeThread(ctx);
  const contacts = ctx.state.chapter === 7 ? ch7People : people;
  const phraseList = ctx.state.chapter === 7 && current === 'wx.sun' ? [
    ...(ctx.has('c7.book.cost.delivered')&&!ctx.has('c7.storeTold')?[{text:storeAnswer,aliases:['在门店群相册。','店面图在门店群。'],reply:['翻到了。你怎么把二店拍得跟一店一模一样。'],effect:{set:{'c7.storeTold':true}}}]:[]),
    ...(!ctx.list('c7.attempted').length && !ctx.has('c7.sunTold') && ctx.has('c6.yearAsked') ? [{text:askToTest,reply:['你先在我这儿试。粘进来别点发送，看看框里多了什么。'],effect:{set:{'c7.sunTold':true}}}]:[]),
    ...(ctx.list('c7.sentTo').includes('wx.sun')?[{ text: '本人。刚才那句不是我打的。', reply: ['你先别着急。我这边没转采购。', '你先离开电脑一会儿。'] },
      {text:ctx.has('c7.book.cost.delivered')?'我改的。单号 007，六个展架，重复算了三十六。':'单号 007，六个展架。',reply:[sunRecognizes]}]:[]),
    { text: '那份表是我改的，先别转旧版。', reply: ['好，今天这份我先留着。你核完再说。'] },
  ] : ctx.state.chapter === 7 && current === 'wx.qing' ? [
    ...(!ctx.has('c7.qingTold') && !ctx.list('c7.sentTo').includes(current) && ctx.list('c7.attempted').length ? [{
      text: explainPaste, aliases:['我只再试一次，把原句发给你看。'],
      reply: ['行，发我这儿，别往工作群里试。'], effect: {set:{'c7.qingTold':true}},
    }] : []),
    { text: '我现在一个人在家，先断开电脑。', reply: ['好。你先喝点水，我把这版校样发完再回。'] },
    { text: '我想弄清楚从哪来的。', reply: [ctx.has('c7.qingTold')||ctx.list('c7.sentTo').includes(current)?'我知道，但你先别再试着贴给别人。':'怎么了，你说什么东西？'] },
    ...(ctx.list('c7.sentTo').includes(current) ? [{text: '前半句是我粘的，后面不是。',aliases:['刚才那句是我发的，后面不是。'], reply: ['先拔了吧。我给你打个电话。']}] : []),
  ] : quickReplies[current] ?? [];
  const freeReply=(text:string):Effect|undefined=>{
    if(ctx.state.chapter===7&&ctx.str('c7.paste'))return cancelProjection(ctx,'玩家手动发送');
    if(matchPhrase(phraseList,text))return;
    if(current==='wx.sun' && ctx.state.chapter===7 && ctx.list('c7.sentTo').includes(current)) {
      const known=ctx.state.threads[current]?.messages.some(m=>m.from==='孙姐' && m.text===sunRecognizes);
      const reply=known ? undefined : confirmReceipt(text);
      if(reply)return {schedule:[{id:'c7.receipt',remaining:2200,effect:{ifOnline:true,ifFact:{key:'c7.signedOut',is:false},sound:'wechat',message:{thread:current,from:'孙姐',text:reply}}}]};
    }
    if(current==='wx.sun' && ctx.state.chapter===7 && /哪(家|个|几家|里)|什么店|哪一(家|个)/.test(text))
      return {schedule:[{id:'c7.whichStore',remaining:1700,effect:{ifOnline:true,sound:'wechat',message:{thread:current,from:'孙姐',text:'南城一店、二店。你上次在文档里写了交接，明天把位置告诉我就行。'}}}]};
    if(current==='wx.mom' && /药|处方|还够|还剩几天/.test(text)) {
      const answer=ctx.state.at.startsWith('2026')?'还够一个礼拜。你爸把整盒都带身上了，药盒倒是空的。':
        '还够。处方夹在你爸那本挂历里，明天白天我给你拍，厨房灯底下拍不清。';
      return {schedule:[{id:'c6.medicine.reply',remaining:2100,effect:{ifOnline:true,sound:'wechat',message:{thread:current,from:'妈',text:answer}}}]};
    }
  };
  const select = (thread: string) => {
    if (ctx.state.chapter === 7 && ctx.str('c7.paste') && ctx.str('c7.paste') !== thread) ctx.act(cancelProjection(ctx, '切换会话'));
    const key = ctx.state.chapter === 7 ? 'c7.chat' : 'c6.chat';
    ctx.act({ set: { [key]: thread }, open: 'sync.chat', log: `c${ctx.state.chapter}.chat.select`, detail: thread, target: thread });
  };
  return <section className="sy-story-chat"><Chat ctx={ctx} thread={current} name={contacts.find(c => c.thread === current)?.name ?? '孙姐'} app="sync.chat" variant="wechat"
    contacts={contacts} history={chatTranscript(ctx, current)} historyFor={thread=>chatTranscript(ctx,thread)} choices={phraseList}
    onSelect={thread => select(thread)}
    onSend={freeReply}
    onDraft={text => manualEdit(ctx, current, text)}
    onPaste={() => ctx.act(paste(ctx))}
    onFile={() => ctx.act({ open: 'sync.filePicker', set: { 'c6.filePickerThread': current } })}
    tools={<button type="button" className="series-chat__tool" aria-label="粘贴" title="粘贴（Ctrl+V）" onClick={event=>{
      ctx.act(paste(ctx));
      event.currentTarget.closest('.sy-story-chat')?.querySelector('textarea')?.focus();
    }}>粘贴</button>}
    footer={<span className="sy-chat-foot">{ctx.state.online ? '已连接网络' : '脱机'}　·　{ctx.state.volume.connected ? `${ctx.state.volume.label} 已连接` : '外接设备已断开'}</span>}/>
  </section>;
}

function Month({ at }: { at: string }) {
  const [offset, move] = useState(0);
  const [year,month,day] = at.slice(0,10).split('-').map(Number);
  const first = new Date(year, month - 1 + offset, 1);
  const leading = (first.getDay()+6)%7;
  const n = new Date(year, month + offset, 0).getDate();
  return <><header><button aria-label="上个月" onClick={()=>move(offset-1)}>‹</button><b>{first.getFullYear()}年{first.getMonth()+1}月</b><button aria-label="下个月" onClick={()=>move(offset+1)}>›</button><button onClick={()=>move(0)}>今天</button></header>
    <div className="sy-calendar__days">{['一','二','三','四','五','六','日'].map(d => <b key={d}>{d}</b>)}{Array.from({length: Math.ceil((n+leading)/7)*7}, (_, i) => {
      const number=i-leading+1;
      return <span key={i} className={!offset && number===day ? 'is-today' : ''}>{number>0 && number<=n ? number : ''}</span>;
    })}</div></>;
}

export function Calendar({ ctx }: { ctx: Context }) {
  const [prompt, setPrompt] = useState(false);
  if (ctx.state.chapter === 7) {
    const attempted=ctx.list('c7.attempted').length>0;
    const entry=ctx.has('c7.maintenance')?'想留的都另存了吗？更新重启以后再看看这个盘。':
      ctx.has('c7.remounted')?'重新接上了。夜拍先另存到本机的图片里。盘上的东西备份到 D 盘，核完再考虑格式化。':
      ctx.has('c7.isolated')?'拔掉以后，那几行字没再冒出来。接回去还有吗？得把能读的先拷出来。':
      attempted?'先停 OneDrive 的个人暂存同步，再关掉读盘的窗口，安全弹出。看看不接盘还会不会这样。':
      ctx.has('c6.responseDeleted')?'“先别关”删了。在照片盘新建“同步核对”，存完再打开。要是又多了字，把那句问话粘到方晴的空白聊天框里试试，别发。':
      '昨晚的晚霞放回去以后，“收到的照片”里多了个“先别关”。只把最后一行粘到孙姐的空白聊天框里试一下，别发。';
    return <div className="sy-calendar" aria-label="2026年6月9日日程"><Month at={ctx.state.at}/>
      <div className="sy-calendar__agenda"><b>2026年6月9日　星期二</b><h3>下午复盘</h3><p>{ctx.has('c7.book.cost.delivered')?'数量已核。店面图的位置记在本机文档的交接里。':'带上数量核对版。签收单放在工作簿里。'}</p><button onClick={() => ctx.open('sync.workbook')}>打开执行表</button>
        <h3>给自己记一下</h3><p>{entry}</p>
        {ctx.has('c7.maintenance')?<button onClick={()=>ctx.open('sync.update')}>查看 Windows Update</button>:attempted&&!ctx.has('c6.syncPaused')&&!ctx.has('c6.syncExcluded')?<button onClick={()=>ctx.open('sync.onedrive')}>打开 OneDrive</button>:!ctx.state.volume.connected?<button onClick={ctx.connectDrive}>接入照片盘</button>:<button onClick={()=>ctx.act({open:'sync.explorer',set:{'c6.explorerPlace':'drive'}})}>打开照片盘</button>}
      </div></div>;
  }
  const phase = ctx.str('c6.phase', 'work22');
  const stage: Record<string, { date: string; title: string; body: string }> = {
    work22: { date: '2022年9月16日　星期五', title: '周五，下午交表', body: '物料实到数、两家门店待补的原图、加急运费。文件夹里有好几个“最终版”。' },
    night22: { date: '2022年9月16日　星期五', title: '下班后，家里的电脑', body: '买纸巾。晚饭别再多放水。把社团那张照片拷一份出来，周二发给老邵。' },
    fade22: { date: '2022年9月20日　星期二', title: '四天后，照片整理', body: ctx.has('c6.oldLocal') ? `本机有 ${ctx.str('c6.oldCreated','2022-09-16').slice(5,10).replace('-',' 月 ')} 日的副本。发给老邵前对照一下原图。` : '接上照片盘，把社团夜拍拷一份到本机，老邵办酒要用。' },
    weekend24: { date: '2024年10月19日　星期六', title: '量桌子、清相册', body: '量完门框再选餐桌。妈昨天收拾柜子，翻出一张老照片。' },
    june26: { date: '2026年6月8日　星期一', title: '雨停以后', body: '明天下午要复盘。C 盘手机导入里有今天傍晚的原图。剪贴板里记了换电脑前要留的东西。' },
  };
  const order = ['work22', 'night22', 'fade22', 'weekend24', 'june26'];
  const index = order.indexOf(phase);
  const details = stage[phase] ?? stage.work22;
  const next = order[index + 1];
  const actionFor = (p: string) => {
    if (p === 'night22') return { at: '2022-09-16T21:15:00+08:00', open: ['sync.explorer', 'sync.life'] };
    if (p === 'fade22') return { at: '2022-09-20T20:15:00+08:00', open: ['sync.explorer', 'sync.diskCompare'] };
    if (p === 'weekend24') return { at: '2024-10-19T10:20:00+08:00', open: ['sync.chat', 'sync.life'] };
    if (p === 'june26') return { at: '2026-06-08T20:50:00+08:00', open: ['sync.chat', 'sync.onedrive', 'sync.clip'] };
    return { at: '2022-09-16T19:30:00+08:00', open: ['sync.life', 'sync.chat'] };
  };
  const move = () => {
    const task: Facts = { 'c6.phase': next, 'c6.explorerPlace':null };
    if (phase === 'night22') task['c6.oldFaded'] = ctx.has('c6.oldLocal');
    const target = actionFor(next);
    ctx.act({ at: target.at, set: task, resetWindows: true, open: target.open, clearTimers: true,
      log: 'c6.calendar.advance', detail: `${details.date} → ${stage[next]?.date ?? next}` });
    setPrompt(false);
  };
  const book = bookFor(ctx);
  const dirty = ctx.state.chapter === 6 && bookDirty(ctx, book);
  return <div className="sy-calendar" aria-label="日历"><Month at={ctx.state.at}/>
    <div className="sy-calendar__agenda"><b>{details.date}</b><h3>{details.title}</h3><p>{details.body}</p>
      {next && <><small>下一项　{stage[next].date}</small><p>{stage[next].title}</p><button onClick={() => dirty ? setPrompt(true) : move()} disabled={!!ctx.str('c6.copy')}>打开这个时段</button></>}</div>
    {prompt && <div className="sy-sync__shade"><section className="sy-sync__dialog" role="dialog" aria-label="工作簿尚未保存"><h3>工作簿尚未保存</h3><p>进入下一个日期不会替你保存工作表。是否保存？</p><button onClick={() => { ctx.act(saveBook(ctx, book)); move(); }}>保存并继续</button><button onClick={() => { ctx.act(saveBook(ctx, book, true)); move(); }}>不保存并继续</button><button onClick={() => setPrompt(false)}>返回工作簿</button></section></div>}
  </div>;
}

export function DailyLife({ ctx }: { ctx: Context }) {
  const chapter = ctx.state.chapter;
  const year = ctx.state.at.slice(0, 4);
  const current = ctx.str('c6.recipe', dinner);
  const [draft, setDraft] = useState(ctx.str('c6.recipe.draft', current));
  const [msg, setMsg] = useState('');
  const selected = ctx.str('c6.life.photo');
  const c26 = year === '2026';
  const saveTodo = (key: string, detail: string, value=true) => ctx.act({ set: { [key]: value }, log: `c${chapter}.life`, detail: value ? detail : `取消勾选　${detail}` });
  const todo = (key:string,title:string) => <label><input type="checkbox" checked={ctx.has(key)} onChange={e=>saveTodo(key,title,e.target.checked)}/>{title}</label>;
  const chooseImage = (id: PhotoId) => ctx.act({ set: { 'c6.life.photo': id }, log: 'c6.photo.open', detail: `在本机相册打开 ${id}`, target: id });
  const sendPhoto = () => {
    if (!ctx.state.online) { setMsg('微信未连接，照片没有发出。'); return; }
    if (selected === 'family') {
      ctx.act({ message: {thread:'wx.qing',from:'陈默',text:'上周回家拍的。',photo:'family'},log:'c6.photo.send',detail:parents,target:'wx.qing',sound:'wechat' });
      setMsg('已发给方晴。'); return;
    }
    if (selected !== 'sunset') return;
    const repeated=ctx.state.threads['wx.qing']?.messages.some(m=>m.photo==='sunset'&&m.from==='陈默');
    ctx.act({ message: { thread: 'wx.qing', from: '陈默', text: repeated?'这张，原图再给你一份。':'这张晚霞你看可以吗？', photo: 'sunset' },
      log: 'c6.photo.send', detail: '实际选择并发送 IMG_6086.jpg', target: 'wx.qing', sound: 'wechat',
      schedule: [{ id: 'c6.photo.reply', remaining: 1650, effect: { ifOnline: true, message: { thread: 'wx.qing', from: '方晴', text: repeated?'我存过啦。电线没裁，裁完云就只剩半朵了。':'这张可以，电线我自己裁。' }, sound: 'wechat' } }] });
    setMsg('已发送所选晚霞。');
  };
  return <section className="sy-life" aria-label="日常文件和相册">
    <header><b>{year === '2022' ? '个人和工作' : year === '2024' ? '周末整理' : '生活文件'}</b><span>{year}</span><button onClick={() => ctx.act({ close: 'sync.life' })}>×</button></header>
    {year === '2022' && <div className="sy-life__columns">
      <section><h3>番茄炒蛋改良记录.txt</h3><textarea aria-label="菜谱记录" value={draft} onChange={e => { setDraft(e.target.value); setMsg(''); ctx.act({set:{'c6.recipe.draft':e.target.value}}); }}/><button onClick={() => { ctx.act({ set: { 'c6.recipe': draft, 'c6.recipe.draft': null }, log: 'c6.recipe.save', detail: '保存番茄炒蛋改良记录.txt' }); setMsg('已保存到本机文档。'); }}>保存菜谱</button><span role="status">{msg}</span>
        <h3>周末清单</h3>{todo('c6.basket','退不合脚的鞋')}{todo('c6.medicine','给家里买药（先核处方）')}{todo('c6.groceries','买纸巾')}
        {ctx.str('c6.phase')==='night22' && <><p>老邵周二要那张夜拍。趁还记得，把原图从移动硬盘拷到“照片待整理”。</p>
          <button onClick={()=>ctx.act({open:'sync.explorer',set:{'c6.explorerPlace':ctx.has('c6.oldLocal')?'pictures':ctx.state.volume.connected?'drive':'pc'}})}>{ctx.has('c6.oldLocal')?'已留好副本，查看文件':'打开文件资源管理器'}</button></>}</section>
      <section><h3>外卖　小区北门家常菜</h3><p>番茄炒蛋盖饭 × 2　　¥36.00<br/>打包费 ¥2.00　配送费 ¥4.00</p><p>备注　有一份不要葱，到了敲门，门铃坏了。</p>
        <button disabled={!ctx.state.online || ctx.has('c6.takeout')} onClick={() => ctx.act({ set: { 'c6.takeout': true }, log:'c6.takeout', detail:'北门家常菜　番茄炒蛋盖饭两份，共 42 元' })}>{ctx.has('c6.takeout') ? ctx.str('c6.phase')==='fade22' ? '订单已完成' : '商家已接单' : '下单外卖　¥42.00'}</button>
        <h3>我的订单　折叠台灯</h3><p>9 月 7 日签收　·　已过七天退货期</p><p>“你好，灯臂总往下掉，盒子还在，能换一个吗？”</p>
        <button disabled={!ctx.state.online || ctx.has('c6.refundAsked')} onClick={() => saveTodo('c6.refundAsked','提交已过期限台灯的售后咨询')}>{ctx.has('c6.refundAsked') ? '已发送，等待客服回复' : '发给客服'}</button></section>
    </div>}
    {year === '2024' && <div className="sy-life__weekend"><section><h3>家具尺寸.xlsx</h3><table><tbody><tr><th>项目</th><th>尺寸</th><th>备注</th></tr><tr><td>餐桌长</td><td>120 cm</td><td>还没下单</td></tr><tr><td>门宽</td><td>82 cm</td><td>书柜先别搬</td></tr><tr><td>柜深</td><td>28 cm</td><td>上楼转角窄</td></tr></tbody></table><p>方晴说，椅子拉出来还得能过人。晚上拿胶带在地上贴个框试试。</p><button disabled={ctx.has('c6.table120')} onClick={() => saveTodo('c6.table120', '家具表记录餐桌长 120 cm，等周末再量')}>{ctx.has('c6.table120') ? '已加入周末清单' : '保存实量待办'}</button></section>
       <section className="sy-life__album"><h3>本地相册　下班路上的晚霞</h3>{!ctx.has('c6.chairDeleted') && !ctx.has('c6.albumClosed') ? <><p>妈：你看看，这个书架还要吗？书我都装箱了。</p><div className="sy-life__chair"><Photo id="room" alt="妈妈整理柜子时翻拍的童年房间纸照"/></div><small>手机收图　2024-10-18　来源：妈妈</small><div><button onClick={() => saveTodo('c6.albumClosed','返回相册')}>返回晚霞相册</button><button onClick={() => saveTodo('c6.chairDeleted', '删除母亲收柜子时的纸照翻拍')}>删除这张翻拍</button></div></> : <p role="status">{ctx.has('c6.chairDeleted') ? '已移到回收站。' : '相册　·　2024 年 10 月'}　没有其他新照片。</p>}</section>
    </div>}
    {c26 && <div className="sy-life__columns"><section><h3>本机手机导入</h3><button onClick={() => chooseImage('sunset')}>打开 IMG_6086.jpg　2026-06-08 19:42</button><button onClick={() => chooseImage('family')}>打开 IMG_6084.jpg　2026-06-06</button>
      {selected === 'sunset' && <figure><Photo id="sunset" alt="IMG_6086.jpg：楼群上方的云和一角电线，稍过曝"/><figcaption>IMG_6086.jpg　手机导入　原始 JPEG　2026-06-08 19:42</figcaption></figure>}
      {selected === 'family' && <figure><Photo id="family" alt="IMG_6084.jpg：老家饭桌边的父母"/><figcaption>IMG_6084.jpg　2026-06-06　父母在饭桌旁</figcaption></figure>}
      <button disabled={!selected} onClick={sendPhoto}>把选中的照片发给方晴</button><p role="status">{msg}</p></section>
      <section><h3>搬家要做的事.xlsx</h3><ul><li>宽带迁址　等房东回电话</li><li>收纳箱　还缺两个</li><li>书柜隔板　用胶带捆好</li><li>餐桌　先卸腿，螺丝装信封</li></ul>{todo('c6.moveNote','明早给搬家公司打电话')}
        <h3>周一晚上的小事</h3><p>番茄炒蛋又咸了。上次把盐罐换成了大勺，忘了告诉方晴。</p><button disabled={ctx.has('c6.dinnerCooked')} onClick={() => saveTodo('c6.dinnerCooked','做了一盘偏咸的番茄炒蛋')}>{ctx.has('c6.dinnerCooked') ? '已记到菜谱' : '记录晚饭'}</button>{todo('c6.medicine','问爸药还剩几天')}
        <p>台灯装在最上面那个纸箱里。别压着，灯臂已经松了。</p></section></div>}
    {!['2022','2024','2026'].includes(year) && <p>当前时段没有新的生活文件。</p>}
    <footer>此电脑　›　陈默　›　个人文件　›　{year}</footer>
  </section>;
}

export function FilePicker({ ctx }: { ctx: Context }) {
  const [selected, setSelected] = useState('');
  const thread = ctx.str('c6.filePickerThread', 'wx.qing');
  const photos: {name:string;photo:PhotoId;details:string}[]=[];
  if(ctx.state.at.startsWith('2026'))photos.push({name:sunset,photo:'sunset',details:'2026-06-08 19:42　3.8 MB'},{name:parents,photo:'family',details:'2026-06-06　4.1 MB'});
  if(ctx.has('c6.oldLocal')&&!ctx.list('c7.deletedLocal').includes(firstCopy))photos.push({name:firstCopy,photo:ctx.has('c6.oldFaded')?'faded':'night',details:ctx.str('c6.oldCreated','2022-09-16').slice(0,10)+'　2.8 MB'});
  const source=photos.find(p=>p.name===selected);
  const send = () => {
    if (!source || !ctx.state.online) return;
    const photo=source.photo;
    const shao=thread==='wx.shao' && selected===firstCopy && ctx.state.at.startsWith('2022');
    const reply=photo==='faded'?'收到了。你那块怎么这么糊？我把投影关了，手机上看也一样。':'对，就这张。那天你在窗口站了半天，我还以为你等谁呢。';
    ctx.act({ message: { thread, from: '陈默', text: selected, photo, id: `c6.share.${ctx.state.revision}` }, log: 'c6.file.send', detail: `将本机文件 ${selected} 发送到 ${thread}`, target: thread, sound: 'wechat', close: 'sync.filePicker',
      ...(shao ? {schedule:[{id:'c6.shaoreply',remaining:1900,effect:{ifOnline:true,message:{thread,from:'老邵',text:reply},sound:'wechat'}}]} : {}) });
  };
  return <div className="sy-file-picker"><header><b>选择要发送的文件</b><button onClick={() => ctx.act({ close: 'sync.filePicker' })}>×</button></header><p>本机　›　图片</p>
    {!photos.length&&<p>没有可发送的本机照片。</p>}
    {photos.map(({name,details}) => <label key={name} className={selected === name ? 'is-selected' : ''}><input type="radio" name="file" checked={selected === name} onChange={() => setSelected(name)}/><span>▣</span><b>{name}</b><small>{details}</small></label>)}
    <footer><button onClick={send} disabled={!source || !ctx.state.online}>发送</button><button onClick={() => ctx.act({ close: 'sync.filePicker' })}>取消</button></footer></div>;
}

export function SegmentActions({ ctx }: { ctx: Context }) {
  const opened = ctx.str('c7.chat', 'wx.sun');
  return <div className="sy-segment-actions"><span>{ctx.state.at.replace('T',' ').slice(0,16)}</span><button onClick={() => ctx.act({ open: 'sync.calendar' })}>日历</button><button onClick={() => ctx.act({ open: 'sync.life' })}>生活文件</button><button onClick={() => ctx.act({ open: 'sync.chat', set: { [ctx.state.chapter === 7 ? 'c7.chat' : 'c6.chat']: opened } })}>微信</button></div>;
}
