import { chromium } from '@playwright/test';
import { strict as assert } from 'node:assert';
import { mkdir } from 'node:fs/promises';

const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1024,height:768},timezoneId:'Asia/Shanghai',locale:'zh-CN'});
const dir='artifacts/series-early/roll';
await mkdir(dir,{recursive:true});
const click=selector=>page.locator(selector).click();
const action=id=>click(`[data-copy="${id}"]`);
const pane=(name,id)=>page.locator(`[data-copy-pane="${name}"] [data-file-id="${id}"]`);
const source=async locator=>{
  const img=locator.locator('.e2-photo img');await img.waitFor();
  return img.evaluate(async e=>{await e.decode();return e.currentSrc;});
};
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400 && !r.url().endsWith('favicon.ico'))errors.push(`${r.status()} ${r.url()}`);});
try {
  await page.goto('http://127.0.0.1:5193/scripts/series/early/index.html');
  await click('[data-contact="qq.yong"]');
  await click('[data-school="receive"]');await click('[data-school="unpack"]');await click('[data-school="extract"]');
  await click('.tray-drive');await action('mkdir');await action('confirm');
  await action('details');
  const first=pane('source','c2.card.0');
  await first.locator('.series-folder__date').waitFor();
  const cols=await first.locator('span').evaluateAll(items=>items.filter(e=>e.textContent.trim()).map(e=>[e.textContent,e.getBoundingClientRect().width,e.clientWidth,e.scrollWidth]));
  assert.ok(cols[0][0].startsWith('DSC_0607')&&cols[0][1]>80,JSON.stringify(cols));
  await page.screenshot({path:dir+'/details.png'});
  await action('thumbnails');
  const sources=new Map();
  for(let i=0;i<12;i++){
    const id=`c2.card.${i}`,row=pane('source',id);
    const thumb=await source(row);sources.set(id,thumb);
    await row.dblclick();assert.equal(await source(page.locator('.e2-picture')),thumb);
    await click('.e2-body footer button:last-child');
  }
  assert.equal(new Set(sources.values()).size,12);
  await page.screenshot({path:dir+'/thumbnails.png'});
  await action('select-all');await action('copy');await action('paste');
  await page.locator('[data-backup-phase="done"]').waitFor({timeout:50000});
  for(const [id,url] of sources){
    const row=pane('disk',id);
    assert.equal(await source(row),url);await row.dblclick();
    assert.equal(await source(page.locator('.early-disk-photo')),url);
    await click('[data-window-id="c2.picture"] .window-control-close');
  }
  assert.deepEqual(errors,[]);
  await page.screenshot({path:dir+'/volume.png'});
  console.log('OK',sources.size,'distinct source thumbnails, local previews, copied thumbnails and copied previews',cols);
} finally {await page.close();await browser.close();}
