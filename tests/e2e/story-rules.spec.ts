import { enterDesktop } from './computer-helpers';
import { expect, test, type Page } from '@playwright/test';

async function start(page:Page){
 await page.goto('/');
 await page.getByRole('button',{name:'开始游戏',exact:true}).click();await enterDesktop(page);
 await expect(page.locator('.vfs-loading')).toBeHidden({timeout:10000});
}
async function shutdown(page:Page){
 await page.locator('.start-button').click();
 await page.locator('.start-menu button').filter({hasText:'关闭计算机'}).click();
 await page.locator('.power-options button').filter({hasText:'关闭'}).click();
}

test('keeps the diary reply out of the shutdown confirmation',async({page})=>{
 await page.clock.install();
 await start(page);
 await shutdown(page);
 const prompt=page.getByRole('dialog');
 await expect(prompt).toBeVisible();
 const diary=page.locator('.notepad-editor');
 await expect(diary).toHaveValue(/考完就换我来。$/);
 await page.clock.runFor(9500);
 await expect(diary).not.toHaveValue(/睡吧，交给我。/);
 await prompt.getByRole('button',{name:'取消'}).click();
 await expect(page.locator('.xp-dialog')).toHaveCount(0);
 await expect(diary).toBeVisible();
});

test('waits for IME composition to end before the diary reply',async({page})=>{
 await page.clock.install();
 await start(page);
 await page.locator('.task-button').filter({hasText:'随便写写.txt'}).click();
 const diary=page.locator('.notepad-editor');
 await diary.dispatchEvent('compositionstart',{data:'考'});
 await page.clock.runFor(9000);
 await expect(diary).not.toHaveValue(/睡吧，交给我。/);
 await diary.dispatchEvent('compositionend',{data:'考'});
 await page.clock.runFor(1300);
 await expect(diary).toHaveValue(/睡吧，交给我。$/);
});

test('discards text edits and keeps the source separate from Save As',async({page})=>{
 await start(page);
 await page.locator('.desktop-icon').filter({hasText:'高考复习'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 const file=explorer.locator('.file-entry').filter({hasText:'考前注意事项.txt'});
 await file.dblclick();
 const note=page.locator('.xp-window:visible').filter({has:page.locator('.notepad-editor')});
 const original=await note.locator('textarea').inputValue();
 await note.locator('textarea').fill('discard this change');
 await note.getByRole('button',{name:'关闭',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'否(N)'}).click();
 await file.dblclick();
 await expect(note.locator('textarea')).toHaveValue(original);
 await note.locator('textarea').fill('only in the copy');
 await note.getByRole('button',{name:'文件(F)'}).click();
 await note.getByRole('button',{name:'另存为(A)…'}).click();
 await page.locator('.xp-dialog input').fill('exam-copy.txt');
 await page.locator('.xp-dialog').getByRole('button',{name:'保存',exact:true}).click();
 await explorer.locator('.window-titlebar').click();
 await file.dblclick();
 await expect(page.locator('.notepad-editor:visible')).toHaveCount(2);
 const source=page.locator('.xp-window').filter({hasText:'考前注意事项.txt - 记事本'});
 await expect(source.locator('textarea')).toHaveValue(original);
 const copy=page.locator('.xp-window').filter({hasText:'exam-copy.txt - 记事本'});
 await expect(copy.locator('textarea')).toHaveValue('only in the copy');
});

test('keeps the open chair photo after deletion and advances its stage across reload',async({page})=>{
 await start(page);
 await page.locator('.desktop-icon').filter({hasText:'毕业照片'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 await explorer.locator('.file-entry').filter({hasText:'02_教室课间.jpg'}).dblclick();
 await page.waitForTimeout(1200);
 await page.reload();
 await page.getByRole('button',{name:'继续游戏'}).click();
 await expect(page.locator('.vfs-loading')).toBeHidden({timeout:10000});
 const viewer=page.locator('.xp-window').filter({has:page.locator('.image-viewer')});
 await viewer.getByRole('button',{name:'关闭',exact:true}).click();
 const photos=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 const chair=photos.locator('.file-entry').filter({hasText:'未命名.jpg'});
 await chair.dblclick();
 await expect(viewer.locator('.image-canvas img')).toHaveAttribute('src',/chair-stage1\.jpg/);
 await page.locator('.task-button').filter({hasText:'毕业照片 - 资源管理器'}).click();
 await chair.click({button:'right'});
 await photos.locator('.context-menu button').filter({hasText:'删除(D)'}).click();
 await page.getByRole('dialog').getByRole('button',{name:'是(Y)'}).click();
 await expect(viewer.locator('.image-canvas img')).toHaveAttribute('src',/chair-stage1\.jpg/);
 await viewer.getByRole('button',{name:'关闭',exact:true}).click();
 await page.locator('.desktop-icon').filter({hasText:'回收站'}).dblclick();
 const bin=page.locator('.xp-window').filter({has:page.locator('.recycle-app')});
 await bin.getByRole('button',{name:'还原',exact:true}).click();
 await bin.getByRole('button',{name:'关闭',exact:true}).click();
 await chair.dblclick();
 await expect(viewer.locator('.image-canvas img')).toHaveAttribute('src',/chair-stage2\.jpg/);
});

test('shares the first chair observation with the optional screensaver',async({page})=>{
 await page.clock.install();
 await page.addInitScript(()=>{Math.random=()=>0;});
 await start(page);
 await page.locator('.task-button').filter({hasText:'随便写写.txt'}).click();
 await page.clock.runFor(8500);
 await expect(page.locator('.notepad-editor')).toHaveValue(/睡吧，交给我。/);
 await page.locator('.xp-window').getByRole('button',{name:'最小化'}).click();
 await page.clock.runFor(19000);
 await expect(page.locator('.screensaver img')).toHaveAttribute('src',/chair-stage1\.jpg/);
 await page.mouse.wheel(0,120);
 await page.clock.runFor(100);
 await expect(page.locator('.screensaver')).toHaveCount(0);
 await page.locator('.desktop-icon').filter({hasText:'毕业照片'}).dblclick();
 await page.locator('.file-entry').filter({hasText:'未命名.jpg'}).dblclick();
 await expect(page.locator('.image-canvas img')).toHaveAttribute('src',/chair-stage2\.jpg/);
});

test('keeps room sound running through shutdown and plays the ending breath',async({page})=>{
 await start(page);
 const trackTime=async(id:string)=>page.evaluate(async(id:string)=>{
  const load=new Function('url','return import(url)') as (url:string)=>Promise<any>;
  const {audioEngine}=await load(new URL('/src/engine/audioEngine.ts',location.origin).href);
  return audioEngine.getCurrentTime(id);
 },id);
 await expect.poll(()=>trackTime('ch01.audio.cicadas')).toBeGreaterThan(0.05);
 await expect.poll(()=>trackTime('ch01.audio.tv')).toBeGreaterThan(0.05);
 await expect.poll(()=>trackTime('ch01.audio.fan')).toBeGreaterThan(0.05);
 await shutdown(page);
 await page.getByRole('dialog').getByRole('button',{name:'否(N)'}).click();
 await expect(page.locator('.shutdown-scene.black')).toBeVisible({timeout:5000});
 expect(await trackTime('ch01.audio.fan')).toBe(0);
 expect(await trackTime('xp.system.shutdown')).toBe(0);
 const before=await trackTime('ch01.audio.cicadas');
 const beforeTv=await trackTime('ch01.audio.tv');
 await page.waitForTimeout(300);
 expect(await trackTime('ch01.audio.cicadas')).toBeGreaterThan(before);
 expect(await trackTime('ch01.audio.tv')).toBeGreaterThan(beforeTv);
 await expect(page.locator('.shutdown-scene.breath')).toBeVisible({timeout:5000});
 await expect.poll(()=>trackTime('ch01.audio.breath'),{intervals:[25,50,100],timeout:1000}).toBeGreaterThan(0);
 await expect(page.locator('.shutdown-scene.title')).toHaveText('windows.old');
 const atTitle=await trackTime('ch01.audio.cicadas');
 await page.waitForTimeout(300);
 expect(await trackTime('ch01.audio.cicadas')).toBeGreaterThan(atTitle);
 expect(await trackTime('ch01.audio.breath')).toBe(0);
});

test('keeps the saved final note associated after cancelling a later shutdown prompt',async({page})=>{
 await start(page);await page.locator('.task-button').filter({hasText:'随便写写.txt'}).click();
 await page.locator('.xp-window').getByRole('button',{name:'关闭',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'否(N)'}).click();
 await shutdown(page);await page.getByRole('dialog').getByRole('button',{name:'取消',exact:true}).click();
 const finalNote=page.locator('.xp-window').filter({hasText:'无标题 - 记事本'});
 await expect(finalNote.locator('textarea')).toHaveValue('考完就换我来。');
 await page.locator('.desktop-icon').filter({hasText:'高考复习'}).dblclick();
 const explorer=page.locator('.xp-window').filter({has:page.locator('.explorer-app')});
 await explorer.getByRole('button',{name:'新建文本文档',exact:true}).click();
 const other=page.locator('textarea[aria-label="新建文本文档.txt"]');await other.fill('player draft still open');
 await shutdown(page);const prompt=page.getByRole('dialog');await expect(prompt).toContainText('无标题');
 await prompt.getByRole('button',{name:'是(Y)'}).click();
 const saveAs=page.locator('.xp-dialog').filter({hasText:'另存为'});await saveAs.locator('input').fill('ending-copy.txt');
 await saveAs.getByRole('button',{name:'保存',exact:true}).click();
 await expect(prompt).toContainText('新建文本文档.txt');await prompt.getByRole('button',{name:'取消',exact:true}).click();
 const saved=page.locator('.xp-window').filter({hasText:'ending-copy.txt - 记事本'});
 await expect(saved.locator('textarea')).toHaveValue('考完就换我来。');await expect(saved.locator('.window-titlebar strong')).not.toContainText('*');
 await expect(other).toHaveValue('player draft still open');
 await saved.locator('textarea').fill('考完就换我来。\nplayer kept this note');await saved.locator('textarea').press('Control+s');
 await expect(saved.locator('.window-titlebar strong')).not.toContainText('*');
});

test('cancels shutdown when the final-note Save As is cancelled',async({page})=>{
 await start(page);await page.locator('.task-button').filter({hasText:'随便写写.txt'}).click();
 await page.locator('.xp-window').getByRole('button',{name:'关闭',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'否(N)'}).click();
 await shutdown(page);await page.getByRole('dialog').getByRole('button',{name:'是(Y)'}).click();
 const saveAs=page.locator('.xp-dialog').filter({hasText:'另存为'});await expect(saveAs).toBeVisible();
 await saveAs.getByRole('button',{name:'取消',exact:true}).click();
 await expect(page.locator('.xp-dialog')).toHaveCount(0);await expect(page.locator('.shutdown-scene')).toHaveCount(0);
 await expect(page.locator('.notepad-editor')).toHaveValue('考完就换我来。');
 await shutdown(page);await expect(page.locator('.notepad-editor')).toHaveValue('考完就换我来。');
 await page.getByRole('dialog').getByRole('button',{name:'否(N)'}).click();
 await expect(page.locator('.shutdown-scene.title')).toBeVisible({timeout:10000});
});

test('keeps save-prompt shortcuts from changing the window behind it',async({page})=>{
 await start(page);await shutdown(page);
 const prompt=page.getByRole('dialog');await expect(prompt).toBeVisible();
 const finalText=await page.locator('.notepad-editor').inputValue();
 await page.keyboard.press('Control+s');
 await expect(prompt).toBeVisible();await expect(page.locator('.pause-dialog')).toHaveCount(0);
 await page.keyboard.press('Escape');
 await expect(page.locator('.xp-dialog')).toHaveCount(0);
 await expect(page.locator('.pause-dialog')).toHaveCount(0);
 await expect(page.locator('.shutdown-scene')).toHaveCount(0);
 await expect(page.locator('.notepad-editor')).toHaveValue(finalText);
});
