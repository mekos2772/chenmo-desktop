import { enterDesktop } from './computer-helpers';
import { expect, test, type Page } from '@playwright/test';

async function startWithAudio(page:Page){
 await page.goto('/');
 await page.getByRole('button',{name:'开始游戏',exact:true}).click();await enterDesktop(page);
 await expect(page.locator('.xp-stage')).toBeVisible({timeout:10000});
 await expect(page.locator('.vfs-loading')).toBeHidden({timeout:10000});
 // Browser-only fixtures: no synthetic tone is shipped as a story voice asset.
 await page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const [{useVfsStore},{encodePcm16Wav}]=await Promise.all([
   load(new URL('/src/engine/vfsStore.ts',location.origin).href),
   load(new URL('/src/engine/audioEngine.ts',location.origin).href),
  ]);
  const clip=(seconds:number,hz:number)=>new Blob([encodePcm16Wav({sampleRate:8000,channels:[Float32Array.from({length:seconds*8000},(_,i)=>Math.sin(2*Math.PI*hz*i/8000)*0.12)]})],{type:'audio/wav'});
  await useVfsStore.getState().save('practice-recording',clip(12,240));
  await useVfsStore.getState().save('unknown-recording',clip(6.8,360));
 });
}

test('opens a second recording from the virtual chooser and pauses only playing audio',async({page})=>{
 await startWithAudio(page);
 await page.locator('.desktop-icon').filter({hasText:'英语录音'}).dblclick();
 await page.locator('.file-entry').filter({hasText:'口语练习.wav'}).dblclick();
 const original=page.locator('.xp-window').filter({has:page.locator('.recorder-app')}).filter({hasText:'口语练习.wav'});
 await expect(original.locator('audio')).toHaveJSProperty('duration',12);
 await original.getByRole('button',{name:'效果(S)'}).click();
 await original.getByRole('button',{name:'减速(按 50%)(D)'}).click();
 await expect(original.locator('audio')).toHaveJSProperty('duration',24);
 await original.getByRole('button',{name:'文件(F)'}).click();
 await original.getByRole('button',{name:'打开(O)…'}).click();
 const chooser=page.locator('.open-audio-dialog');
 await chooser.getByRole('option',{name:'未命名.wav'}).click();
 await chooser.getByRole('button',{name:'打开',exact:true}).click();
 const comparison=page.locator('.xp-window').filter({has:page.locator('.recorder-app')}).filter({hasText:'未命名.wav'});
 await expect(page.locator('.recorder-app')).toHaveCount(2);
 await expect(original.locator('.window-titlebar strong')).toContainText('*');
 await expect(comparison.locator('audio')).toHaveJSProperty('duration',6.8);
 await comparison.getByRole('button',{name:'播放',exact:true}).click();
 await expect(comparison.locator('audio')).toHaveJSProperty('paused',false);
 await comparison.getByRole('button',{name:'最小化',exact:true}).click();
 await expect(comparison).toBeHidden();
 await expect(comparison.locator('audio')).toHaveJSProperty('paused',false);
 await page.keyboard.press('Escape');
 await expect(page.locator('.pause-dialog')).toBeVisible();
 await expect(comparison.locator('audio')).toHaveJSProperty('paused',true);
 const pausePosition=await comparison.locator('audio').evaluate((audio:HTMLAudioElement)=>audio.currentTime);
 await page.waitForTimeout(250);
 expect(await comparison.locator('audio').evaluate((audio:HTMLAudioElement)=>audio.currentTime)).toBeCloseTo(pausePosition,1);
 await page.locator('.pause-dialog').getByRole('button',{name:'继续游戏',exact:true}).click();
 await expect(comparison.locator('audio')).toHaveJSProperty('paused',false);
 await expect(original.locator('audio')).toHaveJSProperty('paused',true);
 await page.locator('.task-button').filter({hasText:'未命名.wav'}).click();
 await comparison.getByRole('button',{name:'停止',exact:true}).click();
 await expect(comparison.locator('audio')).toHaveJSProperty('currentTime',0);
 await page.keyboard.press('Escape');
 await page.locator('.pause-dialog').getByRole('button',{name:'继续游戏',exact:true}).click();
 await expect(comparison.locator('audio')).toHaveJSProperty('paused',true);
});

test('routes WMP through the master, plays in the background and keeps sound preferences',async({page})=>{
 await startWithAudio(page);
 await page.locator('.start-button').click();
 await page.locator('.start-menu button').filter({hasText:'Windows Media Player'}).click();
 const player=page.locator('.xp-window').filter({has:page.locator('.wmp-app')});
 await player.locator('.wmp-playlist button').filter({hasText:'口语练习.wav'}).click();
 await expect(player.locator('audio')).toHaveJSProperty('duration',12);
 await expect(player.locator('audio')).toHaveJSProperty('volume',0.75);
 await player.getByRole('button',{name:'播放',exact:true}).click();
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 await page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const {audioEngine}=await load(new URL('/src/engine/audioEngine.ts',location.origin).href);
  const probe=audioEngine.context.createAnalyser();probe.fftSize=2048;audioEngine.master.connect(probe);
  (window as any).__audioOutputProbe=probe;
 });
 const outputRms=()=>page.evaluate(()=>{
  const probe=(window as any).__audioOutputProbe as AnalyserNode;
  const data=new Float32Array(probe.fftSize);probe.getFloatTimeDomainData(data);
  return Math.sqrt(data.reduce((sum,value)=>sum+value*value,0)/data.length);
 });
 await expect.poll(outputRms).toBeGreaterThan(0.005);
 await player.getByRole('button',{name:'最小化',exact:true}).click();
 await expect(player).toBeHidden();
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 await page.keyboard.press('Escape');
 await expect(player.locator('audio')).toHaveJSProperty('paused',true);
 const settings=page.locator('.pause-dialog');
 await settings.getByRole('checkbox',{name:'音频字幕'}).check();
 const master=settings.locator('input[type=range]');
 await master.fill('0');
 await settings.getByRole('button',{name:'继续游戏',exact:true}).click();
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 await expect.poll(outputRms).toBeLessThan(0.0001);
 await page.locator('.task-button').filter({hasText:'Windows Media Player'}).click();
 await player.locator('.wmp-playlist button').filter({hasText:'未命名.wav'}).click();
 await expect(player.locator('audio')).toHaveJSProperty('duration',6.8);
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 await expect(player.locator('audio')).toHaveJSProperty('volume',0.75);
 await player.getByRole('button',{name:'暂停',exact:true}).click();
 await page.waitForTimeout(1200);
 await page.reload();
 await page.getByRole('button',{name:'继续游戏',exact:true}).click();
 await expect(page.locator('.xp-stage')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.locator('.pause-dialog').getByRole('checkbox',{name:'音频字幕'})).toBeChecked();
 await expect(page.locator('.pause-dialog input[type=range]')).toHaveValue('0');
 await page.locator('.pause-dialog').getByRole('button',{name:'继续游戏',exact:true}).click();
 await expect(player.locator('audio')).toHaveJSProperty('paused',true);
});

test('shows captions for exact recorded bytes and hides them after replacement',async({page})=>{
 await startWithAudio(page);
 await page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const [{useVfsStore},{getRuntimeAsset}]=await Promise.all([
   load(new URL('/src/engine/vfsStore.ts',location.origin).href),
   load(new URL('/src/engine/assetManifest.ts',location.origin).href),
  ]);
  const blob=await useVfsStore.getState().readFileContent('practice-recording');
  const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
  getRuntimeAsset('ch01.audio.practice').subtitles={sourceSha256:Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join(''),cues:[{start:0,end:12,text:'[Browser test caption fixture]'}]};
 });
 await page.keyboard.press('Escape');
 await page.locator('.pause-dialog').getByRole('checkbox',{name:'音频字幕'}).check();
 await page.locator('.pause-dialog').getByRole('button',{name:'继续游戏',exact:true}).click();
 await page.locator('.desktop-icon').filter({hasText:'英语录音'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 await explorer.locator('.file-entry').filter({hasText:'口语练习.wav'}).dblclick();
 const recorder=page.locator('.xp-window').filter({has:page.locator('.recorder-app')});
 await expect(recorder.locator('audio')).toHaveJSProperty('duration',12);
 await recorder.getByRole('button',{name:'播放',exact:true}).click();
 await expect(recorder.locator('.recorder-subtitles')).toHaveText('[Browser test caption fixture]');
 await recorder.getByRole('button',{name:'停止',exact:true}).click();
 await expect(recorder.locator('.recorder-subtitles')).toHaveCount(0);
 await recorder.getByRole('button',{name:'效果(S)'}).click();
 await recorder.getByRole('button',{name:'减速(按 50%)(D)'}).click();
 await expect(recorder.locator('audio')).toHaveJSProperty('duration',24);
 await recorder.getByRole('button',{name:'保存',exact:true}).click();
 await expect(recorder.locator('.window-titlebar strong')).not.toContainText('*');
 await recorder.getByRole('button',{name:'播放',exact:true}).click();
 await expect(recorder.locator('audio')).toHaveJSProperty('paused',false);
 await expect(recorder.locator('.recorder-subtitles')).toHaveCount(0);
});

test('does not log system pause or resume as a player action and marks WMP anomaly contact',async({page})=>{
 // This test must use the real 6.8-second recording. startWithAudio replaces it with a sine wave.
 await page.goto('/'); await page.getByRole('button',{name:'开始游戏',exact:true}).click(); await enterDesktop(page);
 await expect(page.locator('.vfs-loading')).toBeHidden({timeout:10000});
 const audioEvents=()=>page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const {useCh1Session}=await load(new URL('/src/chapters/ch01/sessionStore.ts',location.origin).href);
  return useCh1Session.getState().events.filter((event:any)=>event.targetId==='unknown-recording'&&event.actor==='player'&&(event.type==='audio.played'||event.type==='audio.stopped')).map((event:any)=>event.type);
 });
 await page.locator('.desktop-icon').filter({hasText:'英语录音'}).dblclick();
 await page.locator('.file-entry').filter({hasText:'未命名.wav'}).dblclick();
 const recorder=page.locator('.xp-window').filter({has:page.locator('.recorder-app')});
 await recorder.getByRole('button',{name:'播放',exact:true}).click();
 await expect(recorder.locator('audio')).toHaveJSProperty('paused',false);
 await expect.poll(audioEvents).toEqual(['audio.played']);
 await page.keyboard.press('Escape');await expect(recorder.locator('audio')).toHaveJSProperty('paused',true);
 await page.locator('.pause-dialog').getByRole('button',{name:'继续游戏',exact:true}).click();
 await expect(recorder.locator('audio')).toHaveJSProperty('paused',false);
 expect(await audioEvents()).toEqual(['audio.played']);
 await recorder.getByRole('button',{name:'停止',exact:true}).click();
 expect(await audioEvents()).toEqual(['audio.played','audio.stopped']);
 await page.evaluate(async()=>{const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;const {useCh1Session}=await load(new URL('/src/chapters/ch01/sessionStore.ts',location.origin).href);useCh1Session.setState({observedAnomalyIds:[]});});
 await page.locator('.start-button').click();await page.locator('.start-menu button').filter({hasText:'Windows Media Player'}).click();
 const player=page.locator('.xp-window').filter({has:page.locator('.wmp-app')});
 await player.locator('.wmp-playlist button').filter({hasText:'未命名.wav'}).click();
 await player.getByRole('button',{name:'播放',exact:true}).click();
 await expect.poll(()=>page.evaluate(async()=>{const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;const {useCh1Session}=await load(new URL('/src/chapters/ch01/sessionStore.ts',location.origin).href);return useCh1Session.getState().observedAnomalyIds;})).toContain('recording.unknown');
});

test('a replaced WAV with the same filename and length is not the mysterious recording',async({page})=>{
 await startWithAudio(page);
 await page.locator('.start-button').click(); await page.locator('.start-menu button').filter({hasText:'Windows Media Player'}).click();
 const player=page.locator('.wmp-app');
 await player.locator('.wmp-playlist button').filter({hasText:'未命名.wav'}).click();
 await player.getByRole('button',{name:'播放',exact:true}).click();
 await expect.poll(()=>page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const {useCh1Session}=await load(new URL('/src/chapters/ch01/sessionStore.ts',location.origin).href);
  const s=useCh1Session.getState();
  return {played:s.events.some((e:any)=>e.type==='audio.played'&&e.targetId==='unknown-recording'&&e.payload.original===false),observed:s.observedAnomalyIds};
 })).toEqual({played:true,observed:[]});
});

test('keeps an edited recording after permanent deletion and saves the open copy as WAV on close',async({page})=>{
 await startWithAudio(page);
 await page.locator('.desktop-icon').filter({hasText:'英语录音'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 await explorer.locator('.file-entry').filter({hasText:'口语练习.wav'}).dblclick();
 const recorder=page.locator('.xp-window').filter({has:page.locator('.recorder-app')});
 await recorder.getByRole('button',{name:'效果(S)'}).click();await recorder.getByRole('button',{name:'减速(按 50%)(D)'}).click();
 await expect(recorder.locator('audio')).toHaveJSProperty('duration',24);
 await explorer.locator('.window-titlebar').click();
 await explorer.locator('.file-entry').filter({hasText:'口语练习.wav'}).click({button:'right'});
 await explorer.locator('.context-menu button').filter({hasText:'删除(D)'}).click();
 await page.getByRole('dialog').getByRole('button',{name:'是(Y)'}).click();
 await page.locator('.desktop-icon').filter({hasText:'回收站'}).dblclick();
 const bin=page.locator('.xp-window').filter({has:page.locator('.recycle-app')});
 await bin.getByRole('button',{name:'彻底删除',exact:true}).click();
 await bin.getByRole('button',{name:'关闭',exact:true}).click();
 await expect(recorder.locator('audio')).toHaveJSProperty('duration',24);
 await page.locator('.task-button').filter({hasText:'口语练习.wav - 录音机'}).click();
 await recorder.getByRole('button',{name:'关闭',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'是(Y)'}).click();
 const saveAs=page.locator('.xp-dialog').filter({hasText:'另存为'});
 await expect(saveAs.locator('input')).toHaveValue('口语练习.wav');await saveAs.locator('input').fill('recovered-audio.wav');
 await saveAs.getByRole('button',{name:'保存',exact:true}).click();
 await expect(recorder).toHaveCount(0);
 const disk=await page.evaluate(async()=>{const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;const {useVfsStore}=await load(new URL('/src/engine/vfsStore.ts',location.origin).href);const store=useVfsStore.getState();const recovered=store.files.find((file:any)=>file.name==='recovered-audio.wav');const removed=store.files.some((file:any)=>file.id==='practice-recording');return {mime:recovered?.mime,size:recovered?.size,removed};});
 expect(disk.mime).toBe('audio/wav');expect(disk.size).toBeGreaterThan(44);expect(disk.removed).toBe(false);
});

test('continues onto a selected virtual recording after its bytes finish loading',async({page})=>{
 await startWithAudio(page);
 await page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const {useVfsStore}=await load(new URL('/src/engine/vfsStore.ts',location.origin).href);
  const read=useVfsStore.getState().readFileContent;
  useVfsStore.setState({readFileContent:async(id:string)=>{
   if(id==='unknown-recording')await new Promise(resolve=>window.setTimeout(resolve,1200));
   return read(id);
  }});
 });
 await page.locator('.start-button').click();
 await page.locator('.start-menu button').filter({hasText:'Windows Media Player'}).click();
 const player=page.locator('.xp-window').filter({has:page.locator('.wmp-app')});
 await player.locator('.wmp-playlist button').filter({hasText:'口语练习.wav'}).click();
 await expect(player.locator('audio')).toHaveJSProperty('duration',12);
 await player.getByRole('button',{name:'播放',exact:true}).click();
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 const pending=player.locator('.wmp-playlist button').filter({hasText:'未命名.wav'});
 await expect(pending).toContainText('暂不可用');await pending.click();
 await expect(player.locator('audio')).toHaveJSProperty('duration',6.8);
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
});

test('loads real CH1 same-source recordings with matched subtitles and slows unknown.wav from 6.8s to 13.6s',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'开始游戏',exact:true}).click();await enterDesktop(page);
 await expect(page.locator('.xp-stage')).toBeVisible({timeout:10000});
 await expect(page.locator('.vfs-loading')).toBeHidden({timeout:10000});
 await page.keyboard.press('Escape');
 await page.locator('.pause-dialog').getByRole('checkbox',{name:'音频字幕'}).check();
 await page.locator('.pause-dialog').getByRole('button',{name:'继续游戏',exact:true}).click();
 await page.locator('.desktop-icon').filter({hasText:'英语录音'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 await explorer.locator('.file-entry').filter({hasText:'口语练习.wav'}).dblclick();
 const practice=page.locator('.xp-window').filter({has:page.locator('.recorder-app')}).filter({hasText:'口语练习.wav'});
 await expect.poll(()=>practice.locator('audio').evaluate((audio:HTMLAudioElement)=>audio.duration)).toBeGreaterThan(36);
 await explorer.locator('.window-titlebar').click();
 await explorer.locator('.file-entry').filter({hasText:'未命名.wav'}).dblclick();
 const unknown=page.locator('.xp-window').filter({has:page.locator('.recorder-app')}).filter({hasText:'未命名.wav'});
 await expect.poll(()=>unknown.locator('audio').evaluate((audio:HTMLAudioElement)=>audio.duration)).toBeCloseTo(6.8,1);
 await unknown.getByRole('button',{name:'播放',exact:true}).click();
 await expect(unknown.locator('.recorder-subtitles')).toContainText(/底噪|在……/);
 await page.screenshot({path:'artifacts/windows-old-zh-recorders.png'});
 await unknown.getByRole('button',{name:'停止',exact:true}).click();
 await unknown.getByRole('button',{name:'效果(S)'}).click();
 await unknown.getByRole('button',{name:'减速(按 50%)(D)'}).click();
 await expect.poll(()=>unknown.locator('audio').evaluate((audio:HTMLAudioElement)=>audio.duration)).toBeCloseTo(13.6,1);
 await unknown.getByRole('button',{name:'播放',exact:true}).click();
 await expect(unknown.locator('.recorder-subtitles')).toHaveCount(0);
});
