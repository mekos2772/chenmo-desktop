import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, realpath, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../../../artifacts/series-shell/',import.meta.url));
const tabletPhotos = ['sunset','trip','campus'].every(id=>existsSync(new URL(`../../../public/assets/series/photos/${id}.jpg`,import.meta.url)));
const cacheDir = `${out}.vite`;
const server = await createServer({ server:{host:'127.0.0.1',port:5191,strictPort:true,hmr:false},
  optimizeDeps:{entries:['scripts/series/shell/preview.html']},cacheDir,logLevel:'error' });
const report = [];
let browser;
try {
  await mkdir(out,{recursive:true});await server.listen();
  browser=await chromium.launch({channel:'chrome',headless:true});
  for (const era of ['xp','win7','win8','win10','win11']) {
    const viewport = era==='xp'? {width:1024,height:768} : {width:1280,height:800};
    const page = await browser.newPage({viewport,timezoneId:'America/New_York',locale:'zh-CN',reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    page.on('console',m=>{if(m.type()==='error')errors.push(`${m.location().url} ${m.text()}`);});
    const snap=async name=>{
      await page.mouse.move(viewport.width-75,30);
      await page.screenshot({path:`${out}${era}-${name}.png`,animations:'disabled'});
    };
    const state=()=>page.evaluate(()=>window.shellTest.current());
    const act=effect=>page.evaluate(effect=>window.shellTest.act(effect),effect);
    const drag=async (target,dx,dy)=>{
      const b=await page.locator(target).boundingBox();assert.ok(b);
      const x=b.x+b.width/2,y=b.y+b.height/2;
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:6});await page.mouse.up();
    };
    try {
      await page.goto(`http://127.0.0.1:5191/scripts/series/shell/preview.html?era=${era}${tabletPhotos ? '&tabletPhotos' : ''}`,{waitUntil:'networkidle'});
      await page.waitForSelector(`[data-shell=${era}]`);
      await page.evaluate(()=>document.fonts.ready);
      const images=await page.evaluate(()=>Array.from(document.images).filter(i=>!i.naturalWidth).map(i=>i.src));
      assert.deepEqual(images,[]);
      await snap('desktop');
      assert.equal(await page.locator('[data-app-id=file]').count(),0);
      await page.dblclick('[data-app-id=note]');await page.waitForSelector('[data-window-id=note]');
      await snap('window');
      const init=(await state()).windows[0];
      await drag('.series-window-titlebar',67,39);
      const moved=(await state()).windows[0];
      assert.equal(moved.x,init.x+67);assert.equal(moved.y,init.y+39);assert.equal((await state()).facts.moves,1);
      await drag('.series-window-resize',29,21);
      const sized=(await state()).windows[0];assert.equal(sized.width,init.width+29);assert.equal(sized.height,init.height+21);
      await page.click('.window-control-max');assert.equal((await state()).windows[0].maximized,true);
      assert.equal((await page.locator('[data-window-id=note]').boundingBox()).width,viewport.width);
      await page.click('.window-control-max');assert.deepEqual((await state()).windows[0],sized);
      await page.click('.window-control-min');assert.equal((await state()).windows[0].minimized,true);
      await page.click('[data-task-id=note]');assert.equal((await state()).windows[0].minimized,false);
      if(era!=='xp'){
        await page.click('[data-pin-id=folder]');
        await drag('[data-window-id=folder] .series-window-titlebar',120,95);
        await drag('[data-window-id=note] .series-window-titlebar',15,-12);
        const raised=await state();
        assert.equal(raised.windows.at(-1).id,'note');assert.equal(raised.windows.at(-1).x,sized.x+15);
        assert.equal(raised.facts.moves,3);
        await page.click('.series-show-desktop');assert.ok((await state()).windows.every(win=>win.minimized));
        await page.click('.series-show-desktop');assert.ok((await state()).windows.every(win=>!win.minimized));
        await page.click('[data-task-id=folder]');
        await page.click('[data-window-id=folder] .window-control-close');
      }
      await page.click('.window-control-close');assert.equal((await state()).windows.length,0);
      if(era==='win10'||era==='win11'){
        await page.click('.tray-cloud');await page.waitForSelector('[data-window-id=cloud]');await page.click('.window-control-close');
      }
      await act({set:{notice:'message1'}});await page.click('.series-notification button:first-child');
      await page.waitForSelector('[data-window-id=file]');assert.equal(await page.locator('[data-task-id=file]').count(),1);
      assert.equal(await page.locator('.window-control-max').count(),0);await page.click('.window-control-close');
      await act({set:{notice:'message2'}});await page.click('.series-notification button:last-child');
      await page.click('.tray-network');assert.equal((await state()).online,false);await page.click('.tray-network');assert.equal((await state()).online,true);
      await page.click('.tray-drive');assert.equal((await state()).volume.connected,true);await page.click('.tray-drive');assert.equal((await state()).volume.connected,false);
      await page.click('.tray-volume');await page.check('.series-volume input[type=checkbox]');assert.equal((await state()).muted,true);
      await page.click('.tray-clock');await page.waitForSelector('.series-calendar');assert.equal(await page.locator('[aria-current=date]').count(),1);
      const month=page.locator('.series-calendar [title=返回今天]');
      const currentMonth=await month.textContent();
      await page.click('.series-calendar [aria-label=上个月]');assert.notEqual(await month.textContent(),currentMonth);
      await month.click();assert.equal(await month.textContent(),currentMonth);
      await page.click('.tray-clock');await page.click('.series-start-button');
      if(era==='win8'){
        assert.equal((await state()).facts['c5.view'],'start');
        if(tabletPhotos){
          await page.waitForSelector('[data-view=start]');await page.waitForLoadState('networkidle');await snap('start');
          await page.click('[data-tile=desktop]');
        }else await act({set:{'c5.view':'desktop'}});
        await page.click('.tray-battery');assert.equal((await state()).facts['c5.charm'],'battery');
        await page.waitForSelector('[data-panel=battery]');await snap('battery');
        await page.click('[data-tablet=adapter]');assert.equal((await state()).facts['c5.unplugged'],true);
        await page.click('[data-tablet=adapter]');assert.equal((await state()).facts['c5.unplugged'],false);
        await page.locator('.t81-dismiss').click({position:{x:120,y:120}});
      }else{
        await page.waitForSelector('.series-start-menu');await snap('start');
        if(era==='xp'||era==='win7'){
          await page.click('[data-place=folder]');assert.equal(await page.locator('[data-start-id=computer]').count(),0);
          await page.click('.start-all-apps');
        }
        if(era!=='xp')await page.fill('.start-search','整理清单');
        await page.locator('[data-start-id=note]').first().click();await page.waitForSelector('[data-window-id=note]');
        await page.click('.window-control-close');await page.click('.series-start-button');
        if(era==='win10'||era==='win11')await page.click('.series-power-menu [aria-label=电源]');
        await page.click('[data-shell-power]');assert.equal(await page.getAttribute('body','data-request'),'power');
      }
      await act({set:{overlay:true}});await page.click('[data-overlay]');assert.equal((await state()).facts.overlay,false);
      await page.evaluate(()=>document.getElementById('root').style.transform='scale(.5)');
      await page.dblclick('[data-app-id=note]');await drag('.series-window-titlebar',16,13);
      const scaled=(await state()).windows[0];assert.equal(scaled.x,init.x+32);assert.equal(scaled.y,init.y+26);
      await act({set:{locked:true}});await page.waitForSelector('[data-locked]',{state:'attached'});assert.equal(await page.locator('.series-taskbar').count(),0);
      assert.deepEqual(errors,[]);
      report.push({era, viewport, checked:['icons','window','move once','resize','maximize','restore','minimize','taskbar','close','hidden app','notices','network','drive','audio','calendar',era==='win8'?(tabletPhotos?'tablet start and battery panel':'tablet start dispatch and battery panel'):'start and power','overlay','50% scaled drag','locked overlay',...(era==='xp'?[]:['show desktop and restore']),...((era==='win10'||era==='win11')?['cloud tray']:[])]});
      console.log(`PASS ${era}`);
    } catch(error){ console.error(era,errors);throw error; }
    finally {await page.close();}
  }
  await writeFile(`${out}checks.json`,JSON.stringify(report,null,2)+'\n');
} finally {
  await browser?.close(); await server.close();
  if (existsSync(cacheDir) && await realpath(cacheDir) === cacheDir && cacheDir.endsWith('/artifacts/series-shell/.vite')) await rm(cacheDir,{recursive:true});
}
