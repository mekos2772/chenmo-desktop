import { enterDesktop } from './computer-helpers';
import { expect, test, type Locator, type Page } from '@playwright/test';

async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();await enterDesktop(page);
  await expect(page.locator('.xp-stage')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.vfs-loading')).toBeHidden({ timeout: 10_000 });
}

async function openExamNote(page: Page) {
  await page.locator('.desktop-icon').filter({ hasText: '高考复习' }).dblclick();
  const explorer = page.locator('.xp-window').filter({ has: page.locator('.explorer-app') }).filter({ hasText: '高考复习 - 资源管理器' });
  const file = explorer.locator('.file-entry').filter({ hasText: '考前注意事项.txt' });
  await file.dblclick();
  const note = page.locator('.xp-window').filter({ hasText: '考前注意事项.txt - 记事本' });
  await expect(note.locator('textarea')).toBeVisible();
  return { explorer, file, note, editor: note.locator('textarea') };
}

async function boundsOf(locator: Locator) {
  const bounds = await locator.boundingBox();
  if (!bounds) throw new Error('Expected the desktop element to have visible bounds');
  return bounds;
}

test('keeps Notepad edits, undo history and display settings after minimizing and restoring', async ({ page }) => {
  await start(page);
  const { note, editor } = await openExamNote(page);
  await editor.fill('第一版玩家文字');
  await editor.fill('第二版玩家文字');
  await note.getByRole('button', { name: '格式(O)', exact: true }).click();
  await note.getByRole('menuitemcheckbox', { name: '自动换行(W)' }).click();
  await note.getByRole('button', { name: '查看(V)', exact: true }).click();
  await note.getByRole('menuitemcheckbox', { name: '状态栏(S)' }).click();
  await expect(editor).toHaveAttribute('wrap', 'off');
  await expect(note.locator('.notepad-status')).toHaveCount(0);

  await note.getByRole('button', { name: '最小化', exact: true }).click();
  await expect(note).toBeHidden();
  await page.locator('.task-button').filter({ hasText: '考前注意事项.txt - 记事本' }).click();
  await expect(note).toBeVisible();
  await expect(editor).toHaveValue('第二版玩家文字');
  await expect(editor).toHaveAttribute('wrap', 'off');
  await expect(note.locator('.notepad-status')).toHaveCount(0);
  await editor.press('Control+z');
  await expect(editor).toHaveValue('第一版玩家文字');
  await editor.press('Control+y');
  await expect(editor).toHaveValue('第二版玩家文字');
});

test('owns keyboard shortcuts while paused and dismisses the pause menu once with Escape', async ({ page }) => {
  await start(page);
  const { file, note, editor } = await openExamNote(page);
  const savedText = await editor.inputValue();
  const draft = '暂停时不应保存或关闭的玩家草稿';
  await editor.fill(draft);
  await editor.press('Escape');
  const pause = page.getByRole('dialog', { name: '游戏菜单', exact: true });
  await expect(pause).toBeVisible();
  await page.keyboard.press('Control+s');
  await page.keyboard.press('Alt+F4');
  await expect(pause).toBeVisible();
  await expect(note.locator('.window-titlebar strong')).toContainText('*');
  await expect(editor).toHaveValue(draft);
  await expect(page.getByRole('dialog').filter({ hasText: '想保存文件吗？' })).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(pause).toHaveCount(0);
  await expect(note).toBeVisible();
  await expect(editor).toHaveValue(draft);
  await note.getByRole('button', { name: '关闭', exact: true }).click();
  const savePrompt = page.getByRole('dialog').filter({ hasText: '想保存文件吗？' });
  await expect(savePrompt).toBeVisible();
  await savePrompt.getByRole('button', { name: '否(N)', exact: true }).click();
  await expect(note).toHaveCount(0);
  await file.dblclick();
  await expect(note.locator('textarea')).toHaveValue(savedText);
});

test('asks before restarting and keeps the unsaved diary unchanged when restart is cancelled', async ({ page }) => {
  await start(page);
  await page.locator('.task-button').filter({ hasText: '随便写写.txt - 记事本' }).click();
  const note = page.locator('.xp-window').filter({ hasText: '随便写写.txt - 记事本' });
  const editor = note.locator('textarea');
  const draft = '玩家打算继续写的日记，尚未保存。';
  await editor.fill(draft);
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '关闭计算机', exact: true }).click();
  await page.getByRole('dialog', { name: '关闭计算机', exact: true }).getByRole('button', { name: '重新启动', exact: true }).click();
  const savePrompt = page.getByRole('dialog').filter({ hasText: '想保存文件吗？' });
  await expect(savePrompt).toBeVisible();
  await expect(savePrompt).toContainText('随便写写.txt');
  await expect(editor).toHaveValue(draft);
  await savePrompt.getByRole('button', { name: '取消', exact: true }).click();

  await expect(savePrompt).toHaveCount(0);
  await expect(note).toBeVisible();
  await expect(editor).toHaveValue(draft);
  await expect(editor).not.toHaveValue(/考完就换我来。/);
  await expect(note.locator('.window-titlebar strong')).toContainText('*');
  await expect(page.locator('.shutdown-scene')).toHaveCount(0);
  await expect(page.locator('.xp-window').filter({ hasText: '无标题 - 记事本' })).toHaveCount(0);
});

test('fits an 800 by 600 viewport and converts window dragging into logical desktop coordinates', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await start(page);
  const stage = page.locator('.xp-stage');
  const taskbar = page.locator('.taskbar');
  const stageBounds = await boundsOf(stage);
  const taskbarBounds = await boundsOf(taskbar);
  const scale = stageBounds.width / 1024;
  expect(stageBounds.width / stageBounds.height).toBeCloseTo(4 / 3, 3);
  expect(stageBounds.x).toBeGreaterThanOrEqual(-1);
  expect(stageBounds.y).toBeGreaterThanOrEqual(-1);
  expect(stageBounds.x + stageBounds.width).toBeLessThanOrEqual(801);
  expect(stageBounds.y + stageBounds.height).toBeLessThanOrEqual(601);
  expect(taskbarBounds.x).toBeCloseTo(stageBounds.x, 1);
  expect(taskbarBounds.width).toBeCloseTo(stageBounds.width, 1);
  expect(taskbarBounds.height).toBeCloseTo(30 * scale, 1);
  expect(taskbarBounds.y + taskbarBounds.height).toBeCloseTo(stageBounds.y + stageBounds.height, 1);
  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > window.innerWidth,
    vertical: document.documentElement.scrollHeight > window.innerHeight,
  }));
  expect(overflow).toEqual({ horizontal: false, vertical: false });

  await page.locator('.desktop-icon').filter({ hasText: '我的电脑' }).dblclick();
  const computer = page.locator('.xp-window[data-app="computer"]');
  const before = await boundsOf(computer);
  const logicalBefore = await computer.evaluate(element => ({
    x: Number.parseFloat((element as HTMLElement).style.left),
    y: Number.parseFloat((element as HTMLElement).style.top),
  }));
  const title = await boundsOf(computer.locator('.window-titlebar strong'));
  const from = { x: title.x + title.width / 2, y: title.y + title.height / 2 };
  const delta = { x: 80, y: 48 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + delta.x, from.y + delta.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await boundsOf(computer)).x).toBeCloseTo(before.x + delta.x, 1);
  const after = await boundsOf(computer);
  const logicalAfter = await computer.evaluate(element => ({
    x: Number.parseFloat((element as HTMLElement).style.left),
    y: Number.parseFloat((element as HTMLElement).style.top),
  }));
  expect(after.y - before.y).toBeCloseTo(delta.y, 1);
  expect(logicalAfter.x - logicalBefore.x).toBeCloseTo(delta.x / scale, 1);
  expect(logicalAfter.y - logicalBefore.y).toBeCloseTo(delta.y / scale, 1);
  expect(after.width).toBeCloseTo(before.width, 1);
  expect(after.height).toBeCloseTo(before.height, 1);
});

test('saves a text copy into My Documents and reopens it from that directory', async ({ page }) => {
  await start(page);
  const { note, editor } = await openExamNote(page);
  const copyText = '这份副本保存在我的文档，关闭后应能再次读到。';
  const copyName = '桌面回归副本.txt';
  await editor.fill(copyText);
  await note.getByRole('button', { name: '文件(F)', exact: true }).click();
  await note.getByRole('button', { name: '另存为(A)…', exact: true }).click();
  const saveAs = page.getByRole('dialog', { name: '另存为', exact: true });
  await expect(saveAs).toBeVisible();
  await expect(saveAs.getByRole('combobox', { name: '保存在', exact: true })).toHaveValue('桌面/高考复习');
  await saveAs.getByRole('combobox', { name: '保存在', exact: true }).selectOption('我的文档');
  await saveAs.getByRole('textbox', { name: '文件名', exact: true }).fill(copyName);
  await saveAs.getByRole('button', { name: '保存', exact: true }).click();
  await expect(saveAs).toHaveCount(0);
  const copy = page.locator('.xp-window').filter({ hasText: copyName + ' - 记事本' });
  await expect(copy.locator('textarea')).toHaveValue(copyText);
  await expect(copy.locator('.window-titlebar strong')).not.toContainText('*');
  await copy.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(copy).toHaveCount(0);

  await page.locator('.desktop-icon').filter({ hasText: '我的文档' }).dblclick();
  const documents = page.locator('.xp-window').filter({ has: page.locator('.explorer-app') }).filter({ hasText: '我的文档 - 资源管理器' });
  await documents.locator('.file-entry').filter({ hasText: copyName }).dblclick();
  await expect(copy.locator('textarea')).toHaveValue(copyText);
  await expect(copy.locator('.window-titlebar strong')).not.toContainText('*');
});

test('ends open chair observations when a confirmed restart closes the desktop', async ({ page }) => {
  await start(page);
  await page.locator('.desktop-icon').filter({ hasText: '毕业照片' }).dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]');
  await explorer.locator('.file-entry').filter({ hasText: '未命名.jpg' }).dblclick();
  await expect(page.locator('.image-canvas img')).toHaveAttribute('src', /chair-stage1\.jpg/);
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '关闭计算机', exact: true }).click();
  await page.locator('.power-options').getByRole('button', { name: '重新启动', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: '否(N)', exact: true }).click();
  await expect(page.locator('.xp-window')).toHaveCount(0);
  await enterDesktop(page);
  await page.locator('.desktop-icon').filter({ hasText: '毕业照片' }).dblclick();
  await explorer.locator('.file-entry').filter({ hasText: '未命名.jpg' }).dblclick();
  await expect(page.locator('.image-canvas img')).toHaveAttribute('src', /chair-stage2\.jpg/);
});
