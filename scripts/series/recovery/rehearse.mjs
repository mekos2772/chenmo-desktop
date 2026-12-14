import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { performer } from '../../../artifacts/feature-film/performer.mjs';
import { ch8, ch9 } from '../../../artifacts/feature-film/routes/recovery.mjs';

const ending=process.argv[2]||'restore';
const server=await createServer({configFile:false,plugins:[react()],cacheDir:'artifacts/series-recovery/vite',server:{host:'127.0.0.1',port:5199,watch:null,hmr:false}});
await server.listen();
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:800},locale:'zh-CN',timezoneId:'Asia/Shanghai'});
const dest=`artifacts/series-recovery/${ending}`;
await mkdir(dest,{recursive:true});
const failures=[];
page.on('pageerror',e=>failures.push(String(e)));
page.on('response',r=>{if(r.status()>=400 && !r.url().endsWith('favicon.ico'))failures.push(`${r.status()} ${r.url()}`);});

async function testDirtyPhoto(h) {
  const studio=h.win('photo-studio');
  await h.open('photo-studio');
  await h.hit(page.getByTestId('sy-old-open-modern-photo'));
  await h.until('[data-testid="sy-old-edit-canvas"][width]');
  await h.range(page.getByTestId('sy-old-photo-exposure'),1.8);
  await h.close('photo-studio');
  await h.hit(h.button('继续编辑',studio));
  if(Number(await page.getByTestId('sy-old-photo-exposure').inputValue())<1.5)throw Error('取消关闭照片时丢失预览调整。');
  await h.close('photo-studio');await h.hit(h.button('放弃调整',studio));
  await studio.waitFor({state:'hidden'});
}

async function testTransfer(h) {
  await h.open('original-transfer');
  const destination=page.getByTestId('sy-old-original-destination');
  for(const target of ['unavailable-drive','old-root','program-files']){
    await destination.selectOption(target);
    await h.hit(page.getByTestId('sy-old-original-receive'));
    await h.until(page.getByTestId('sy-old-original-transfer-error'));
    if(await page.getByTestId('sy-old-original-saved-path').isVisible())throw Error('未授权目录写入了原片。');
  }
  await destination.selectOption('downloads');
  await h.hit(page.getByTestId('sy-old-original-cancel'));
  await h.win('original-transfer').waitFor({state:'hidden'});
}

async function testAttachments(h) {
  const chat=h.win('win11-chat');
  const studio=h.win('photo-studio');
  const choose=id=>h.hit(page.getByTestId(`sy-old-${id}`));
  await h.hit(h.button('图片',chat));await choose('send-original');
  await h.hear('太黑了，你说哪儿',chat);
  if(await chat.getByText('等一下。你后面那块是什么？').count())throw Error('只分享未调整的原图就出现了曝光版回复。');
  await h.hit(h.button('图片',chat));await choose('send-exposure');
  await h.hear('等一下。你后面那块是什么？',chat);
  const sent=chat.getByTestId('sy-old-chat-photo').filter({has:page.getByAltText('DSC_0518_调整.jpg',{exact:true})});
  const jpeg=await sent.locator('img').getAttribute('src');
  if(!jpeg?.startsWith('data:image/jpeg;base64,'))throw Error('曝光附件不是已保存的图像。');
  await page.screenshot({path:`${dest}/attachments.png`});
  await h.open('photo-studio');await choose('open-exposure');
  const preview=studio.getByTestId('sy-old-photo-saved-viewer').locator('img');
  if(await preview.getAttribute('src')!==jpeg)throw Error('本机曝光副本与已发送的图像不一致。');
  await h.hit(h.button('删除本机副本',studio));await h.hit(h.button('删除文件',studio));
  await h.close('photo-studio');await h.hit(h.button('图片',chat));
  if(await page.getByTestId('sy-old-send-exposure').isVisible())throw Error('已删除的曝光副本仍可发送。');
  await h.hit(h.button('取消',chat));await h.hit(sent);
  const dialog=chat.getByRole('dialog',{name:'DSC_0518_调整.jpg'});
  if(await dialog.locator('img').getAttribute('src')!==jpeg)throw Error('本机删除后微信附件发生变化。');
  await h.hit(h.button('关闭',dialog));
}

try {
  await page.goto(`${server.resolvedUrls.local[0]}scripts/series/recovery/index.html${ending==='clean'?'?missing&offline':''}`);
  for(const [chapter,run] of [[8,ch8],[9,ch9]]){
    const dir=`${dest}/ch${chapter}`;
    await mkdir(dir,{recursive:true});
    const h=performer(page,dir,false);
    await h.until(`[data-chapter="${chapter}"]`);
    if(chapter===8 && ending==='restore')await testDirtyPhoto(h);
    if(chapter===9 && ending==='restore'){
      await testTransfer(h);
      const close=h.close;
      h.close=async id=>{
        if(id==='win11-chat'){
          h.close=close;
          await testAttachments(h);
        }
        await close(id);
      };
    }
    if(chapter===9 && ending==='clean'){
      const click=id=>h.hit(`[data-testid="sy-old-${id}"]`);
      await h.open('old-recovery');
      const folder=h.win('old-recovery');
      for(const id of ['users','chenmo','documents'])await h.dbl(folder.locator(`[data-file-id="${id}"]`),.15);
      for(const file of ['recovery-index','session-2008','unfinished-text']){
        const row=folder.locator(`[data-file-id="${file}"]`);
        await h.hit(row,.15);await h.press('Delete');await h.hit(h.button('是(Y)',folder));
        if(await row.isVisible())throw Error('已删除的文件又出现在原路径。');
      }
      await h.close('old-recovery');await h.open('recycle-bin');await click('empty-bin');await click('empty-bin-confirm');await h.hear('回收站为空');await h.close('recycle-bin');
      await h.open('recovery-log');await click('clear-log');await click('clear-confirm');await h.until('[data-testid="sy-old-log-empty"]');
      if(await page.getByTestId('sy-old-log-tab-exported').isEnabled())throw Error('已清除的导出仍然可用。');
      await h.mark('历史导出与会话均已删除，活动日志为空');await h.close('recovery-log');
    }
    await run(h,ending);
    await h.until('.series-off button:enabled');
    if(chapter===8)await h.hit(h.button('下一章'));
  }
  if(failures.length)throw Error(failures.join('\n'));
  console.log('Passed CH8 and CH9',ending);
}catch(error){
  console.error(error,failures,(await page.locator('body').innerText()).slice(-900));
  await page.screenshot({path:`${dest}/error.png`});
  process.exitCode=1;
}finally{
  await browser.close();await server.close();
}
