import { enterDesktop } from './computer-helpers';
import { expect, test } from '@playwright/test';

test('plays player overrides and copies of a chapter recording from the VFS',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'开始游戏',exact:true}).click();await enterDesktop(page);
 await expect(page.locator('.xp-stage')).toBeVisible({timeout:10000});
 await expect(page.locator('.vfs-loading')).toBeHidden({timeout:10000});
 // A pure in-memory one-second fixture, never installed as a production CH1 asset.
 await page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const [{useVfsStore},{encodePcm16Wav}]=await Promise.all([
   load(new URL('/src/engine/vfsStore.ts',location.origin).href),
   load(new URL('/src/engine/audioEngine.ts',location.origin).href),
  ]);
  const samples=Float32Array.from({length:8000},(_,i)=>Math.sin(i*2*Math.PI*240/8000)*0.12);
  await useVfsStore.getState().save('practice-recording',new Blob([encodePcm16Wav({channels:[samples],sampleRate:8000})],{type:'audio/wav'}));
 });
 await page.locator('.desktop-icon').filter({hasText:'英语录音'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 await explorer.locator('.file-entry').filter({hasText:'口语练习.wav'}).dblclick();
 const recorder=page.locator('.xp-window').filter({has:page.locator('.recorder-app')});
 await expect(recorder.locator('audio')).toHaveJSProperty('duration',1);
 await recorder.getByRole('button',{name:'效果(S)'}).click();
 await recorder.getByRole('button',{name:'减速(按 50%)(D)'}).click();
 await expect(recorder.locator('audio')).toHaveJSProperty('duration',2);
 await recorder.getByRole('button',{name:'保存',exact:true}).click();
 await expect(recorder.locator('.window-titlebar strong')).not.toContainText('*');
 await recorder.getByRole('button',{name:'关闭',exact:true}).click();
 await explorer.locator('.file-entry').filter({hasText:'口语练习.wav'}).dblclick();
 await expect(recorder.locator('audio')).toHaveJSProperty('duration',2);
 const copiedName=await page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const {useVfsStore}=await load(new URL('/src/engine/vfsStore.ts',location.origin).href);
  const store=useVfsStore.getState();await store.copy(['practice-recording']);await store.paste('english-folder');
  const copy=useVfsStore.getState().files.find((file:any)=>file.path.startsWith('桌面/英语录音/')&&file.name.startsWith('口语练习')&&file.id!=='practice-recording');
  if(!copy)throw new Error('Copied WAV missing');return copy.name as string;
 });
 await explorer.locator('.window-titlebar').click();
 await explorer.locator('.file-entry').filter({hasText:copiedName}).dblclick();
 const copiedRecorder=page.locator('.xp-window').filter({has:page.locator('.recorder-app')}).filter({hasText:copiedName});
 await expect(copiedRecorder.locator('audio')).toHaveJSProperty('duration',2);
 await copiedRecorder.getByRole('button',{name:'播放',exact:true}).click();
 await expect.poll(()=>copiedRecorder.locator('audio').evaluate((audio:HTMLAudioElement)=>!audio.paused)).toBe(true);
});
