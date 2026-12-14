import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({channel:'chrome',args:['--mute-audio']});
const page = await browser.newPage({locale:'zh-CN',timezoneId:'Asia/Shanghai'});
const failures = [];
page.on('pageerror', e=>{failures.push(e.message); console.error(e.message);});
page.on('response',r=>{ if(r.status()>=400 && !r.url().endsWith('favicon.ico'))failures.push(`${r.status()} ${r.url()}`); });
page.setDefaultTimeout(8500);
const path = 'artifacts/series-chat';
const fixture = 'artifacts/feature-film/checkpoints/ch1.json';
const base = 'http://127.0.0.1:5197/';
const chat = page.locator('.series-chat');
const input = page.getByLabel('聊天输入区',{exact:true});
const contact = id => page.locator(`[data-contact="${id}"]`);
const action = label=>page.getByRole('button',{name:label,exact:true});
const chapters = {qq08:2,qq12:3,qq14:5,wechat:6,paste:7,wechat4:8,original:9};
const tick = async()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
const snapshot = async name=>{
  await page.evaluate(async()=>{await document.fonts.ready; await Promise.all(Array.from(document.images,img=>img.decode().catch(()=>{})));});
  await tick();
  await page.screenshot({path:`${path}/${name}.png`});
};
const layout = async (label) => {
  await tick();
  const data = await chat.evaluate(el=>{
    const box = el.getBoundingClientRect();
    const area = el.querySelector('.series-chat__transcript');
    const outer = [el,el.closest('.series-window-content'),el.querySelector('.series-chat__conversation'),el.querySelector('.series-chat__main')];
    const bounds = Array.from(el.querySelectorAll('textarea,.series-chat__send,.series-chat__qq-show,.series-chat__contact,.series-chat__format button,.early-attachment,.series-chat__suggestions')).map(n=>n.getBoundingClientRect());
    const stamps = Array.from(area.querySelectorAll('[data-at]'),n=>Date.parse(n.dataset.at));
    return {label:el.dataset.thread,client:[box.width,box.height],history:[area.clientHeight,area.scrollHeight],offset:area.scrollTop,
      outer:outer.map(n=>[n.scrollHeight-n.clientHeight,n.scrollWidth-n.clientWidth,n.scrollTop]),
      cropped:bounds.filter(b=>b.width && (b.left<box.left-1 || b.top<box.top-1 || b.bottom>box.bottom+1 || b.right>box.right+1)).length,
      chronological:stamps.every((v,i)=>!i || v>=stamps[i-1]),
      arrows:Array.from(el.querySelectorAll('img[width="7"]'),n=>n.clientWidth),
      show:Array.from(el.querySelectorAll('.series-chat__qq-show section > img'),n=>[n.clientHeight,n.naturalHeight]),
      input:el.querySelector('textarea').clientHeight,lines:area.querySelectorAll('.series-chat__message').length};
  });
  console.log(label,JSON.stringify(data));
  assert.equal(data.cropped,0,`${label} clips controls`);
  assert(data.outer.every(row=>row.every(n=>Math.abs(n)<=1)),`${label} scrolls outside transcript`);
  assert(data.chronological,`${label} has out-of-order timestamps`);
  assert(data.arrows.every(width=>width===7));
  assert(data.show.every(([height,natural])=>height>50 && natural>0));
  assert(data.input>30 && data.history[0]>90);
  return data;
};

try {
  if (existsSync(fixture)) {
    const archive = JSON.parse(await readFile(fixture,'utf8'));
    const save = archive.origins.flatMap(origin=>origin.indexedDB).find(db=>db.name==='chenmo-ch1-session-v1');
    const first = save.stores.find(s=>s.name==='snapshots').records.find(r=>r.key==='completed-CH1');
    await page.addInitScript(threads=>{window.previewThreads=threads;}, first.value.evening.threads);
  }
  for (const [name,chapter] of Object.entries(chapters)) {
    if (process.argv.length>2 && !process.argv.slice(2).includes(name))continue;
    await page.setViewportSize(chapter===2?{width:1024,height:768}:{width:1280,height:800});
    await page.goto(`${base}?chapter=${chapter}`);
    await input.waitFor();
    if (chapter!==7 && chapter!==9) await snapshot(name==='qq08'?'qq08-group':name);
    await layout(name);
    if (chapter===2) {
      await action('常用语').click();
      await page.getByRole('menuitem',{name:'别对了，越对越睡不着。'}).click();
      assert.equal(await input.inputValue(),'别对了，越对越睡不着。');
      await input.press('Enter');
      const report=await page.evaluate(()=>{
        const state=window.chatPreview.current();
        return {count:state.events.filter(e=>e.type==='message.sent').length,queue:state.queue.filter(q=>q.id.startsWith('chat-reply-')).map(q=>[q.effect.message.from,q.remaining,q.effect.sound])};
      });
      console.log('class send',report);
      assert.equal(report.count,1);assert.equal(report.queue.length,2);assert.equal(report.queue[0][0],'陶晓雯');
      await input.fill('未发送的班群草稿');
      await contact('qq.yong').click();
      assert.equal(await input.inputValue(),'');
      await page.locator('[data-school="receive"]').waitFor();
      await snapshot('qq08');
      await layout('XP private + attachment');
      await chat.locator('.series-chat__transcript').evaluate(el=>{el.scrollTop=0;});
      await layout('XP at scroll top');
      await chat.locator('.series-chat__latest').click();
      await input.fill('我把文件收在桌面上了。');
      await action('发送').click();
      assert.equal(await input.inputValue(),'');
      assert.equal(await page.evaluate(()=>window.chatPreview.current().queue.filter(t=>t.id.startsWith('chat-reply-')&&t.effect.message.thread==='qq.yong').length),0);
      await contact('qq.class').click();
      assert.equal(await input.inputValue(),'未发送的班群草稿');
      await contact('qq.yong').click();
      await page.evaluate(()=>window.chatPreview.act({at:'2008-06-09T02:38:00+08:00',set:{'c2.extracted':true},message:{thread:'qq.yong',from:'大勇',text:'对了，上午九点还去不去？'}}));
      await input.fill('去，九点老地方。');await input.press('Enter');
      await page.locator('[data-school="memo"]').waitFor();
      await layout('XP at 02:38');
      await snapshot('qq08-meeting');
      await page.locator('.window-control-min').first().click();
      assert.equal(await chat.isVisible(),false);
      await page.evaluate(()=>window.chatPreview.act({message:{thread:'qq.yong',from:'大勇',text:'记得带上你那本漫画。'}}));
      assert.equal(await page.evaluate(()=>window.chatPreview.current().threads['qq.yong'].unread),1);
      await page.locator('[data-task-id="c2.qq"]').click();
      await input.waitFor();
      const restored=await layout('XP restored');
      assert(Math.abs(restored.offset+restored.history[0]-restored.history[1])<=1,'restore should reveal the newest message');
      assert.equal(await page.evaluate(()=>window.chatPreview.current().threads['qq.yong'].unread),0);
      await chat.locator('.series-chat__transcript').evaluate(el=>{el.scrollTop=0;});
      await chat.locator('.series-chat__latest').waitFor();
      await page.evaluate(()=>window.chatPreview.act({message:{thread:'qq.yong',from:'大勇',text:'有两本我还没看。'}}));
      await tick();
      assert.equal(await chat.locator('.series-chat__transcript').evaluate(el=>el.scrollTop),0);
      assert.equal(await page.evaluate(()=>window.chatPreview.current().threads['qq.yong'].unread),1);
      await chat.locator('.series-chat__latest').click();await tick();
      assert.equal(await page.evaluate(()=>window.chatPreview.current().threads['qq.yong'].unread),0);
    } else if (chapter===3) {
      await input.fill('照旧带饭，青椒肉丝，不放香菜。');await input.press('Enter');
      assert.equal(await page.evaluate(()=>window.chatPreview.current().facts['c3.meal']),'bring');
      await contact('qq.qing').click();await page.locator('[data-college="attach"]').waitFor();
      await layout('QQ12 attachment');
      await action('发送文件').click();
      await page.getByRole('dialog',{name:'选择文件'}).waitFor();
    } else if (chapter===5) {
      await action('表情').click();await page.getByRole('menuitem',{name:'微笑'}).click();
      assert.equal(await input.inputValue(),'[微笑]');
      await input.press('Enter');await chat.locator('.series-chat__bubble img[alt="[微笑]"]').waitFor();
      await page.getByLabel('搜索联系人').fill('方晴');
      assert.equal(await chat.locator('[data-contact]').count(),1);
      await contact('qq.qing').click();assert.equal(await chat.getAttribute('data-thread'),'qq.qing');
      assert.equal(await contact('qq.qing').locator('.series-chat__unread').count(),0);
    } else if (chapter===6) {
      await input.press('Control+v');
      assert.equal(await input.inputValue(),'签收单上的展架数目');
      await input.fill(''); await input.click({button:'right'}); await page.getByRole('menuitem',{name:'粘贴'}).click();
      assert.equal(await input.inputValue(),'签收单上的展架数目');
      await input.fill('');
      await input.evaluate(el=>{const e=new ClipboardEvent('paste',{bubbles:true,cancelable:true});el.dispatchEvent(e);if(!e.defaultPrevented)throw Error('native paste was not prevented');});
      assert.equal(await input.inputValue(),'签收单上的展架数目');
      await action('通讯录').click(); await contact('wx.qing').click();await action('发消息').click();
      assert.equal(await chat.getAttribute('data-thread'),'wx.qing');assert.equal(await input.inputValue(),'');
      assert.equal(await contact('wx.qing').locator('.series-chat__unread').count(),0);
      await action('聊天记录').click();await page.getByLabel('搜索聊天记录').fill('纸巾');
      assert.equal(await chat.locator('.series-chat__message').count(),1);
      await page.keyboard.press('Escape');await input.waitFor();
      await chat.locator('.series-chat__message').last().click({button:'right'});
      await page.getByRole('menuitem',{name:'收藏',exact:true}).click();await action('收藏').click();
      assert.equal(await chat.locator('.series-chat__message').count(),1);
      await action('通讯录').click();await action('设置').click();
      await page.getByRole('menuitemradio',{name:'按 Ctrl+Enter 发送消息'}).click();
      await input.fill('买什么牌子的？');await input.press('Enter');assert.equal(await input.inputValue(),'买什么牌子的？\n');
      await input.press('Control+Enter');assert.equal(await input.inputValue(),'');
      await contact('wx.sun').click();assert.equal(await input.inputValue(),'签收单上的展架数目');
    } else if (chapter===7) {
      await input.press('Control+v');
      assert.equal(await page.evaluate(()=>window.chatPreview.current().facts['c7.paste']),'wx.sun');
      await page.waitForFunction(()=>window.chatPreview.current().queue.some(t=>t.id==='c7.paste.send'));
      assert.match(await input.inputValue(),/救我/);
      await input.fill('刚才那份表改好了。');
      assert.equal(await page.evaluate(()=>window.chatPreview.current().queue.some(t=>t.id.startsWith('c7.paste.'))),false);
      await input.press('Enter');
      const result = await page.evaluate(()=>{
        const state=window.chatPreview.current();
        return [state.threads['wx.sun'].messages.at(-1).text,state.threads['wx.sun'].draft,state.facts['c7.paste'],state.events.filter(e=>e.type==='c7.paste.canceled').length];
      });
      assert.deepEqual(result,['刚才那份表改好了。','','',1]);
    } else if (chapter===8) {
      await action('图片').click();await page.locator('.sy-old-modal').waitFor();assert.equal(await page.locator('.series-chat__photo').count(),0);
      assert.equal(await page.getByTestId('sy-old-send-recovered-photo').count(),0);
      await page.locator('.sy-old-modal button').filter({hasText:'取消'}).click();
      await page.evaluate(()=>window.chatPreview.act({set:{'c7.rescued':true,'c8.work.pdfExported':true,'c8.work.pdfPages':3}}));
      await action('图片').click();await page.getByTestId('sy-old-send-recovered-photo').click();
      await page.getByTestId('sy-old-chat-photo').waitFor();assert.equal(await chat.locator('.series-chat__photo').count(),0);
      await page.getByTestId('sy-old-chat-photo').click();await page.locator('.sy-old-chat-photo-preview').waitFor();
      await page.locator('.sy-old-chat-photo-preview button').filter({hasText:'关闭'}).click();
      await action('聊天文件').click();assert.equal(await chat.locator('.series-chat__message').count(),1);
      await action('聊天').click();
      await contact('wx.sun').click();await action('文件').click();await page.locator('.sy-old-modal').waitFor();
      await page.getByTestId('sy-old-send-pdf').click();
      assert.equal(await page.evaluate(()=>window.chatPreview.current().facts['c8.work.pdfSent']),true);
      await chat.getByRole('log').getByText('发送文件：六月门店活动表_核对版.pdf',{exact:true}).waitFor();
    } else if (chapter===9) {
      await page.getByTestId('sy-old-chat-incoming').waitFor();
      await contact('wx.sun').click();assert.equal(await page.getByTestId('sy-old-chat-incoming').count(),0);
      await contact('wx.qing').click();await page.getByTestId('sy-old-chat-incoming').waitFor();
    }
  }
  if (process.argv.length<=2) {
    await page.goto(base);await input.fill('这周末我找找!');await input.press('Enter');
    await chat.getByText('嗯，不着急。',{exact:true}).waitFor();
    await chat.getByText('到了再说。',{exact:true}).waitFor();
    await input.fill('取消');await input.press('Enter');assert.equal(await input.inputValue(),'取消');
    await action('模拟断网').click();assert.equal(await action('发送').isDisabled(),true);
  }
  assert.deepEqual(failures,[]);
  console.log('Chat browser checks passed');
} catch (e) {
  console.error(e,failures); console.error((await page.locator('body').innerText()).slice(-800));process.exitCode=1;
} finally { await browser.close(); }
