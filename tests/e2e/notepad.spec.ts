import { enterDesktop } from './computer-helpers';
import { expect, test, type Page, type Locator } from '@playwright/test';

async function start(page:Page){
 await page.goto('/');await page.getByRole('button',{name:'开始游戏',exact:true}).click();await enterDesktop(page);
 await expect(page.locator('.xp-stage')).toBeVisible({timeout:10000});
}
async function editCommand(note:Locator,command:string){
 await note.getByRole('button',{name:'编辑(E)',exact:true}).click();
 await note.getByRole('button',{name:command}).click();
}
async function selectText(editor:Locator,start:number,end:number){
 await editor.focus();
 await editor.evaluate((element:HTMLTextAreaElement,[start,end])=>element.setSelectionRange(start,end),[start,end]);
 await editor.dispatchEvent('select');
}

test('uses selected text, the game clipboard and undo without changing the host clipboard',async({page})=>{
 await start(page);await page.locator('.task-button').filter({hasText:'随便写写.txt'}).click();
 const note=page.locator('.xp-window').filter({has:page.locator('.notepad-editor')});
 const editor=note.locator('textarea');await editor.fill('alpha beta gamma');
 await selectText(editor,6,10);await editCommand(note,'复制(C)　Ctrl+C');
 await selectText(editor,0,5);await editCommand(note,'粘贴(P)　Ctrl+V');
 await expect(editor).toHaveValue('beta beta gamma');
 await editor.press('Control+z');await expect(editor).toHaveValue('alpha beta gamma');
 await editor.press('Control+y');await expect(editor).toHaveValue('beta beta gamma');
 await selectText(editor,0,4);await editCommand(note,'剪切(T)　Ctrl+X');
 await expect(editor).toHaveValue(' beta gamma');
 await editCommand(note,'撤销(U)　Ctrl+Z');await expect(editor).toHaveValue('beta beta gamma');
 await note.getByRole('button',{name:'格式(O)'}).click();
 await note.getByRole('menuitemcheckbox',{name:'自动换行(W)'}).click();
 await expect(editor).toHaveAttribute('wrap','off');
 await note.getByRole('button',{name:'查看(V)',exact:true}).click();
 await note.getByRole('menuitemcheckbox',{name:'状态栏(S)'}).click();
 await expect(note.locator('.notepad-status')).toHaveCount(0);
 await note.getByRole('button',{name:'编辑(E)',exact:true}).click();await editor.press('Escape');
 await expect(note.getByRole('menu')).toHaveCount(0);await expect(page.locator('.pause-dialog')).toHaveCount(0);
});

test('undoes the external diary reply once and keeps free text edits',async({page})=>{
 await page.clock.install();await start(page);
 await page.locator('.task-button').filter({hasText:'随便写写.txt'}).click();
 const editor=page.locator('.notepad-editor');const original=await editor.inputValue();
 await page.clock.runFor(8500);await expect(editor).toHaveValue(/睡吧，交给我。$/);
 await editor.press('Control+z');await expect(editor).toHaveValue(original);
 await page.clock.runFor(10000);await expect(editor).toHaveValue(original);
 await editor.fill('这是玩家自己写的。');await editor.press('End');await editor.pressSequentially('继续输入');
 await expect(editor).toHaveValue('这是玩家自己写的。继续输入');
});

test('creates an independent unsaved note, opens a text file and saves only to the game disk',async({page})=>{
 await start(page);await page.locator('.task-button').filter({hasText:'随便写写.txt'}).click();
 const diary=page.locator('.xp-window').filter({hasText:'随便写写.txt - 记事本'});
 await diary.getByRole('button',{name:'文件(F)'}).click();await diary.getByRole('button',{name:'新建(N)',exact:true}).click();
 const draft=page.locator('.xp-window').filter({hasText:'无标题 - 记事本'});
 await draft.locator('textarea').fill('a new virtual note');
 await draft.getByRole('button',{name:'文件(F)'}).click();await draft.getByRole('button',{name:'打开(O)…'}).click();
 const chooser=page.locator('.open-text-dialog');await expect(chooser).toBeVisible();
 await chooser.getByRole('option',{name:'QQ本地聊天记录.txt',exact:true}).dblclick();
 await expect(page.locator('.notepad-editor')).toHaveCount(3);
 const history=page.locator('.xp-window').filter({hasText:'QQ本地聊天记录.txt - 记事本'});
 await expect(history.locator('textarea')).toHaveValue(/我又不嫌你丢人。/);
 await history.getByRole('button',{name:'关闭',exact:true}).click();
 await draft.locator('textarea').press('Control+s');
 const saveAs=page.locator('.xp-dialog').filter({hasText:'另存为'});await expect(saveAs).toBeVisible();
 await saveAs.locator('input').fill('free-note.txt');await saveAs.getByRole('button',{name:'保存',exact:true}).click();
 await expect(draft).toHaveCount(0);
 const saved=page.locator('.xp-window').filter({hasText:'free-note.txt - 记事本'});
 await expect(saved.locator('textarea')).toHaveValue('a new virtual note');
 await expect(saved.locator('.window-titlebar strong')).not.toContainText('*');
});
