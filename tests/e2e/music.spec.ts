import { enterDesktop } from './computer-helpers';
import { expect, test } from '@playwright/test';

test('opens the selected licensed music file, shows attribution and records natural continuation honestly',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'开始游戏',exact:true}).click();await enterDesktop(page);
 await expect(page.locator('.xp-stage')).toBeVisible({timeout:10000});
 await page.locator('.desktop-icon').filter({hasText:'本地音乐'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 await explorer.locator('.file-entry').filter({hasText:'02_操场风声.mp3'}).dblclick();
 const player=page.locator('.xp-window').filter({has:page.locator('.wmp-app')});
 await expect(player.locator('.wmp-track')).toHaveText('02_操场风声.mp3');
 await expect(player.locator('.wmp-attribution')).toContainText('Delay Rock · Kevin MacLeod');
 await expect(player.getByRole('link',{name:'CC BY 4.0'})).toHaveAttribute('href','https://creativecommons.org/licenses/by/4.0/');
 await expect.poll(()=>player.locator('audio').evaluate((audio:HTMLAudioElement)=>audio.duration)).toBeGreaterThan(170);
 await player.getByRole('button',{name:'播放',exact:true}).click();
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 await player.locator('.wmp-playlist button').filter({hasText:'01_夏夜单曲.mp3'}).click();
 await expect(player.locator('.wmp-attribution')).toContainText('Cool Rock · Kevin MacLeod');
 await expect.poll(()=>player.locator('audio').evaluate((audio:HTMLAudioElement)=>audio.duration)).toBeGreaterThan(200);
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 await player.locator('audio').evaluate((audio:HTMLAudioElement)=>{audio.currentTime=audio.duration-0.05;});
 await expect(player.locator('.wmp-track')).toHaveText('02_操场风声.mp3');
 await expect(player.locator('audio')).toHaveJSProperty('paused',false);
 const playLog=await page.evaluate(async()=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const {useCh1Session}=await load(new URL('/src/chapters/ch01/sessionStore.ts',location.origin).href);
  return useCh1Session.getState().events.filter((event:any)=>event.type==='audio.played'&&event.targetId==='local-song-2').map((event:any)=>event.actor);
 });
 expect(playLog).toEqual(['player','system']);
 await player.getByRole('button',{name:'暂停',exact:true}).click();
 await page.keyboard.press('Escape');
 await page.locator('.music-credits summary').click();
 await expect(page.locator('.music-credits')).toContainText('Cool Rock');
 await expect(page.locator('.music-credits')).toContainText('Delay Rock');
 await expect(page.locator('.music-credits').getByRole('link',{name:'CC BY 4.0'})).toHaveCount(2);
 await page.locator('.pause-dialog').getByRole('button',{name:'继续游戏',exact:true}).click();
 await page.screenshot({path:'artifacts/windows-old-licensed-music.png'});
});
