import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { performer } from '../../../artifacts/feature-film/performer.mjs';
import { ch2, ch3 } from '../../../artifacts/feature-film/routes/early.mjs';

const chapter=process.argv[2]??'2';
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
const viewport=chapter==='3'?{width:1280,height:800}:{width:1024,height:768};
const page=await browser.newPage({viewport,timezoneId:'Asia/Shanghai',locale:'zh-CN'});
const dir=`artifacts/series-early/ch${chapter}`;
await mkdir(dir,{recursive:true});
const failures=[];
page.on('pageerror',e=>failures.push(e.message));
page.on('response',r=>{if(r.status()>=400 && !r.url().endsWith('favicon.ico'))console.log('HTTP',r.status(),r.url());});
const h=performer(page,dir,false);
try {
  await page.goto('http://127.0.0.1:5193/scripts/series/early/index.html'+(chapter==='3'?'?college':''));
  await h.until(`[data-chapter="${chapter}"]`);
  await (chapter==='3'?ch3:ch2)(h);
  await h.until('.series-off button:enabled');
  if(failures.length)throw Error(failures.join('\n'));
  console.log('OK',chapter);
} catch(error){
  console.log('page errors',failures, (await page.locator('body').innerText()).slice(-1100));
  await page.screenshot({path:dir+'/error.png'});
  console.error(error);
  process.exitCode=1;
} finally {
  const watchdog=setTimeout(()=>{console.error('Chrome did not close after rehearsal');process.exit(1);},12000);
  await page.close({runBeforeUnload:false});
  await browser.close();
  clearTimeout(watchdog);
}
