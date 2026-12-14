import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

const [, , root, ch2] = process.argv;
assert.ok(root && ch2, 'Pass extracted package directory and CH2 game checkpoint');
const server = spawn('python3',['-B',join(root,'launch.py'),'--no-open','--port','0'],{stdio:['ignore','pipe','inherit']});
let browser;
try {
  const opening=await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Launcher stopped');})]);
  const url=String(opening[0]).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
  assert.ok(url);
  const mp3='assets/chapters/ch01/audio/summer.mp3';
  const original=await readFile(join(root,'game',mp3));
  for(const [range,start,length] of [['bytes=0-99',0,100],['bytes=-50',original.length-50,50],['bytes=2048-2059',2048,12]]){
    const reply=await fetch(url+mp3,{headers:{Range:range}});assert.equal(reply.status,206);
    assert.deepEqual(Buffer.from(await reply.arrayBuffer()),original.subarray(start,start+length));
  }
  const invalid=await fetch(url+mp3,{headers:{Range:`bytes=${original.length}-`}});assert.equal(invalid.status,416);
  browser=await chromium.launch({channel:'chrome'});
  const errors=[];
  function observe(page){
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  }
  const first=await browser.newPage();observe(first);await first.goto(url);
  await first.getByRole('button',{name:'开始游戏'}).click();await first.locator('.xp-logon-account').click();await first.locator('.start-button').waitFor();
  console.log('PASS XP');await first.close();
  const store=JSON.parse(await readFile(ch2,'utf8'));store.origins.forEach(o=>o.origin=new URL(url).origin);
  const p=await browser.newPage({storageState:store,viewport:{width:1280,height:800}});observe(p);
  // Observe only this test page's loop sources. A late boot-screen cleanup
  // used to stop the desktop fan even though notifications still worked.
  await p.addInitScript(()=>{
    const playing=new Set();
    const proto=AudioBufferSourceNode.prototype;
    const start=proto.start;
    proto.start=function(...args){
      const result=start.apply(this,args);
      if(this.loop){playing.add(this);this.addEventListener('ended',()=>playing.delete(this),{once:true});}
      return result;
    };
    window.roomLoops=()=>[...playing].filter(s=>s.context.state==='running').length;
  });
  await p.goto(url);await p.locator('.series-play').click();
  await p.locator('[data-boot="kernel"][data-system="win7"]').waitFor();
  await p.waitForFunction(()=>window.roomLoops()===1,null,{timeout:4000});
  await p.locator('[data-login-user]').click();
  await p.locator('[data-chapter="3"] .series-surface:not(.just-on)').waitFor();
  assert.equal(await p.evaluate(()=>window.roomLoops()),1,'One room ambience must survive login');
  await p.locator('[data-app-id="c3.music"]').dblclick();await p.locator('.c3-audio [aria-label="播放"]').click();
  await p.waitForFunction(()=>document.querySelector('.c3-audio audio').currentTime>.1);
  const slider=await p.locator('.c3-audio [aria-label="播放位置"]').boundingBox();
  await p.mouse.move(slider.x+7,slider.y+slider.height/2);await p.mouse.down();await p.mouse.move(slider.x+slider.width/2,slider.y+slider.height/2,{steps:18});await p.mouse.up();
  await p.waitForFunction(()=>document.querySelector('.c3-audio audio').currentTime>45,null,{timeout:4800});
  const audio=await p.locator('.c3-audio audio').evaluate(el=>[el.currentTime,el.duration,el.seekable.end(0)]);
  assert.ok(audio[1]>90&&audio[2]>90);assert.deepEqual(errors,[]);console.log('PASS Win7',audio);
} finally {
  await browser?.close();
  if(server.exitCode===null){const stopped=once(server,'exit');server.kill('SIGINT');await stopped;}
}
