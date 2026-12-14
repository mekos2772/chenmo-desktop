import { enterDesktop, connectAndLoginOo } from './computer-helpers';
import { expect, test } from '@playwright/test';

test('confirms replacement in Save As, preserves the source on No, and writes on Yes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();await enterDesktop(page);
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await page.locator('.desktop-icon').filter({ hasText: '高考复习' }).dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]');
  const file = explorer.locator('.file-entry').filter({ hasText: '考前注意事项.txt' });
  await file.dblclick();
  const note = page.locator('.xp-window').filter({ hasText: '考前注意事项.txt - 记事本' });
  const editor = note.locator('textarea');
  const original = await editor.inputValue();
  const replacement = '另存为覆盖后的实际文件内容。';
  const saveAs = page.getByRole('dialog', { name: '另存为', exact: true });
  const confirm = page.getByRole('dialog', { name: '确认另存为', exact: true });
  async function offerReplacement() {
    await editor.fill(replacement);
    await note.getByRole('button', { name: '文件(F)', exact: true }).click();
    await note.getByRole('button', { name: '另存为(A)…', exact: true }).click();
    await saveAs.getByRole('button', { name: '保存', exact: true }).click();
    await expect(confirm).toBeVisible();
  }
  await offerReplacement();
  await confirm.getByRole('button', { name: '否(N)', exact: true }).click();
  await expect(saveAs).toBeVisible();
  await saveAs.getByRole('button', { name: '取消', exact: true }).click();
  await note.getByRole('button', { name: '关闭', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: '否(N)', exact: true }).click();
  await file.dblclick();
  await expect(editor).toHaveValue(original);
  await offerReplacement();
  await confirm.getByRole('button', { name: '是(Y)', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(note.locator('.window-titlebar strong')).not.toContainText('*');
  await expect(editor).toHaveValue(replacement);
  await note.getByRole('button', { name: '关闭', exact: true }).click();
  await file.dblclick();
  await expect(editor).toHaveValue(replacement);
});

test('reads edited QQ history from the disk and respects deletion of that record', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();await enterDesktop(page);
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await page.locator('.desktop-icon').filter({ hasText: '我的文档' }).dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]');
  const file = explorer.locator('.file-entry').filter({ hasText: 'QQ本地聊天记录.txt' });
  await file.dblclick();
  const note = page.locator('.xp-window').filter({ hasText: 'QQ本地聊天记录.txt - 记事本' });
  const content = '玩家改写后的本地记录。';
  await note.locator('textarea').fill(content);
  await note.locator('textarea').press('Control+s');
  await expect(note.locator('.window-titlebar strong')).not.toContainText('*');
  await note.getByRole('button', { name: '关闭', exact: true }).click();
  await connectAndLoginOo(page);
  const chat = page.locator('.xp-window[data-app="oo"]');
  await expect(chat.locator('.oo-history')).toContainText(content);
  await page.locator('.task-button').filter({ hasText: '我的文档 - 资源管理器' }).click();
  await file.click({ button: 'right' });
  await explorer.locator('.context-menu').getByRole('button', { name: '删除(D)', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: '是(Y)', exact: true }).click();
  await expect(chat.locator('.oo-history')).toContainText('未找到本地聊天记录文件');
  await expect(chat.locator('.oo-history')).not.toContainText('考完去网吧');
});

test('rejects copying a directory into itself without blocking the desktop', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();await enterDesktop(page);
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await page.locator('.desktop-icon').filter({ hasText: '高考复习' }).dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]');
  await explorer.getByRole('button', { name: '新建文件夹', exact: true }).click();
  const folder = explorer.locator('.file-entry').filter({ hasText: '新建文件夹' });
  await folder.click({ button: 'right' });
  await explorer.locator('.context-menu').getByRole('button', { name: '复制(C)', exact: true }).click();
  await folder.dblclick();
  await explorer.getByRole('button', { name: '粘贴', exact: true }).click();
  const error = page.getByRole('dialog', { name: 'Microsoft Windows', exact: true });
  await expect(error).toBeVisible();
  await expect(page.locator('.vfs-loading')).toHaveCount(0);
  await expect(explorer.locator('.file-entry')).toHaveCount(0);
  await error.getByRole('button', { name: '确定', exact: true }).click();
  await explorer.getByRole('button', { name: '向上', exact: true }).click();
  await explorer.locator('.file-entry').filter({ hasText: '数学错题.txt' }).dblclick();
  await expect(page.locator('textarea[aria-label="数学错题.txt"]')).toBeVisible();
});
