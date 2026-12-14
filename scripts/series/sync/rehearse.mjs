import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { performer } from '../../../artifacts/feature-film/performer.mjs';
import { ch6, ch7 } from '../../../artifacts/feature-film/routes/sync.mjs';

const dest = 'artifacts/series-sync';
await mkdir(dest, {recursive: true});
const server = await createServer({configFile:false, plugins:[react()], cacheDir:`${dest}/vite`,
  server:{host:'127.0.0.1', port:5296, strictPort:true, watch:null, hmr:false}});
await server.listen();
let browser, page;
const failures = [], exits = [];
const checks = [];

async function waitForExitButton() {
  await page.waitForFunction(()=>{
    const button = document.querySelector('.series-off button:enabled');
    return button && Number(getComputedStyle(button).opacity) > .99;
  });
}

async function testWorkbook(h) {
  const book = h.win('sync.workbook');
  const used = book.getByLabel('物料实到数 E3 已使用');
  await h.write(used,'31');
  await h.hit(h.button('发送已保存版本',book));
  await h.hear('有尚未保存的更改',book);
  await h.close('sync.workbook');
  const prompt = book.getByRole('dialog',{name:'保存工作簿？'});
  await h.hit(h.button('取消',prompt));
  assert.equal(await used.inputValue(),'31');
  await h.close('sync.workbook'); await h.hit(h.button('不保存',prompt));
  await h.open('sync.workbook');
  assert.equal(await used.inputValue(),'42');
  checks.push('草稿无法发送，取消关闭保留内容，不保存还原单元格');
}

async function testCancel(h) {
  const {page,win,hit,button,task,dbl,until,close} = h;
  const chat=win('sync.chat'), files=win('sync.explorer');
  const field=chat.getByLabel('聊天输入区');
  const message=chat.locator('[data-message-id="c7.anomaly.wx.sun"]');
  await hit(field); await h.press('Control+v');
  assert.equal(await field.inputValue(),'我想再看一眼');
  await page.waitForFunction(()=>document.querySelector('#composer-wx\\.sun')?.value.includes('救我'));
  await page.screenshot({path:`${dest}/ch7/pending.png`});
  await hit('.tray-network'); await until('.tray-network[data-network-state="offline"]');
  await hit('.tray-network'); await until('.tray-network[data-network-state="online"]');
  await page.waitForTimeout(3550);
  assert.equal(await message.count(),0);
  assert.match(await field.inputValue(),/救我/);
  await h.write(field,'');
  await task('sync.explorer'); await dbl(files.locator('[data-file-id="response"]'));
  await hit('.tray-drive'); await until(win('sync.busy'));
  assert.equal(await button('弹出',win('sync.busy')).isDisabled(),true);
  await page.screenshot({path:`${dest}/ch7/busy.png`});
  await hit(button('取消',win('sync.busy')));
  await until('.tray-drive[data-drive-state="connected"]');
  await hit(button('复制所选文字',win('sync.response'))); await close('sync.response');
  await task('sync.chat');
  checks.push('Ctrl+V 异常追加后断网，重连没有补发，读盘中禁止弹出');
}

try {
  browser = await chromium.launch({channel:'chrome', args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
  page = await browser.newPage({viewport:{width:1280,height:800},locale:'zh-CN',timezoneId:'Asia/Shanghai'});
  page.setDefaultTimeout(6500);
  page.on('pageerror', e => failures.push(String(e)));
  page.on('response', r => {if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) failures.push(`${r.status()} ${r.url()}`);});
  page.on('console', msg => {
    if (msg.text().startsWith('sync-exit ')) exits.push(JSON.parse(msg.text().slice(10)));
    if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) failures.push(msg.text());
  });
  await page.goto(`${server.resolvedUrls.local[0]}scripts/series/sync/index.html`);
  console.log('Chrome',browser.version());
  for (const [chapter,play] of [[6,ch6],[7,ch7]]) {
    const dir = `${dest}/ch${chapter}`;
    await mkdir(dir,{recursive:true});
    const h = performer(page,dir,false);
    await h.until(`[data-chapter="${chapter}"]`);
    await h.until('.tray-drive[data-drive-state="disconnected"]');
    await h.hit('.series-start-button'); await h.hit('[aria-label="电源"]'); await h.hit('[data-shell-power]');
    await waitForExitButton();
    assert.equal(await page.locator('.series-off button').innerText(),'返回标题');
    await page.screenshot({path:`${dir}/shutdown.png`});
    await h.hit(h.button('返回标题'));
    await page.locator('.series-off').waitFor({state:'hidden'});
    assert.equal(exits.at(-1)?.finished,false); assert.equal(exits.at(-1)?.chapter,chapter);
    checks.push(`CH${chapter} 早退返回标题并恢复原章`);
    if (chapter === 6) await testWorkbook(h);
    if (chapter === 7) {
      const hit = h.hit;
      let tested=false;
      h.hit = async (target,...rest) => {
        if (!tested && typeof target !== 'string' && await target.evaluate(el=>el.closest('[data-window-id]')?.dataset.windowId==='sync.chat'&&el.getAttribute('aria-label')==='粘贴')) {
          tested=true; h.hit=hit;
          await testCancel(h);
        }
        await hit(target,...rest);
      };
    }
    const mark = h.mark;
    h.mark = async name => {
      await mark(name);
      const outside = await page.locator('[data-window-id]:visible').evaluateAll(nodes=>nodes.filter(node=>{
        const box=node.getBoundingClientRect();
        return box.x < -1 || box.y < -1 || box.right > innerWidth+1 || box.bottom > innerHeight+1;
      }).map(n=>n.dataset.windowId));
      assert.deepEqual(outside,[],`窗口越界 ${name}`);
      if (name.includes('报价复盘')) assert.deepEqual(await h.win('sync.workbook').locator('.is-total').allTextContents(),['合计','','','','1,286','']);
      if (name.includes('从旧盘另存')) assert.equal(await h.win('sync.photo').locator('.is-read-fault').count(),0);
      if (name.includes('安全弹出')) assert.equal(await h.win('sync.explorer').locator('[data-file-id]').count(),0);
    };
    await play(h);
    await waitForExitButton();
    await h.hit(h.button('下一章'));
    await h.until(`[data-chapter="${chapter+1}"]`);
    const exit = exits.at(-1);
    console.log(exit);
    assert.equal(exit.chapter,chapter); assert.equal(exit.finished,true);
    assert.equal(exit.reviewed,true); assert.equal(exit.year,true);
    assert.deepEqual(exit.archived,['IMG_6086.jpg','IMG_6084.jpg']);
    if (chapter===7) {
      assert.equal(exit.checked,true); assert.equal(exit.rescued,true);
      assert.deepEqual(exit.sent,['wx.sun','wx.qing']); assert.equal(exit.backup.length,5);
      assert.equal(exit.reconnected,true); assert.equal(exit.maintenance,true);
      assert.equal(exit.anchor,'old'); assert.equal(exit.migrated,true);
    }
  }
  const next = performer(page,dest,false);
  await next.open('photo-studio');
  await next.hit(page.getByTestId('sy-old-open-recovered-photo'));
  await next.until('[data-testid="sy-old-edit-canvas"][width][aria-label="本机夜拍照片"]');
  await page.screenshot({path:`${dest}/ch8.png`});
  assert.deepEqual(failures,[]);
  assert.equal(checks.length,4);
  await writeFile(`${dest}/results.json`,JSON.stringify({chrome:browser.version(),checks,exits,failures},null,2));
  console.log('Passed CH6 → CH7 → CH8');
} catch (error) {
  console.error(error,failures);
  if (page) {
    console.error((await page.locator('body').innerText()).slice(-1100));
    await page.screenshot({path:`${dest}/error.png`});
  }
  process.exitCode = 1;
} finally {
  await browser?.close(); await server.close();
}
