import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({ viewport: { width: 1024, height: 768 } });
test.setTimeout(60_000);

const desktopIcon = (page: Page, id: string) => page.locator(`.desktop-icon[data-desktop-id="${id}"]`);

async function coldStart(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 15_000 });
  await page.locator('.xp-logon-account').click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await expect(page.locator('.start-button')).toBeEnabled();
  // Use the real clean desktop; the legacy helper opens a dirty Notepad fixture.
  await expect(page.locator('.task-button')).toHaveCount(0);
}

async function logicalPosition(icon: Locator) {
  return icon.evaluate(element => ({
    x: Number.parseFloat((element as HTMLElement).style.left),
    y: Number.parseFloat((element as HTMLElement).style.top),
  }));
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Expected a visible desktop element');
  return box;
}

async function waitForAutosaveAfter(page: Page, timestamp: number) {
  // Observe the actual saved record, without changing application state or
  // assuming a timer delay. Reload must restore what the real UI wrote.
  const url = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(entry => entry.name).reverse()
    .find(name => new URL(name).pathname.endsWith('/src/engine/sessionSaveService.ts'))
    ?? new URL('/src/engine/sessionSaveService.ts', location.origin).href);
  await expect.poll(() => page.evaluate(async url => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<{
      loadSessionSnapshot: () => Promise<{ savedAt: number } | null>;
    }>;
    return (await (await load(url)).loadSessionSnapshot())?.savedAt ?? 0;
  }, url), { timeout: 10_000 }).toBeGreaterThan(timestamp);
}

test('persists scaled desktop icon dragging and opens the same folder after F2 renaming', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await coldStart(page);
  const exam = desktopIcon(page, 'exam');
  const stage = await boxOf(page.locator('.xp-stage'));
  const before = await logicalPosition(exam);
  const screen = await boxOf(exam);
  const scale = stage.width / 1024;
  const target = { x: before.x + 168, y: before.y + 76 };
  const start = { x: screen.x + screen.width / 2, y: screen.y + 12 * scale };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 168 * scale, start.y + 76 * scale, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => logicalPosition(exam)).toEqual(target);
  await expect(page.locator('.xp-window:visible')).toHaveCount(0);

  await waitForAutosaveAfter(page, Date.now());
  await page.reload();
  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await expect(page.locator('.start-button')).toBeEnabled();
  await expect(page.locator('.xp-startup')).toHaveCount(0);
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await expect.poll(() => logicalPosition(exam)).toEqual(target);

  await exam.click();
  await exam.press('F2');
  const rename = page.getByRole('textbox', { name: '重命名桌面图标', exact: true });
  await expect(rename).toHaveValue('高考复习');
  await rename.fill('高考冲刺');
  await rename.press('Enter');
  await expect(exam).toHaveAttribute('aria-label', '高考冲刺');
  await expect(exam.locator('.glyph-exam')).toHaveCount(1);
  await exam.dblclick();
  const folder = page.locator('.xp-window[data-app="explorer"]');
  await expect(folder.locator('.window-titlebar strong')).toContainText('高考冲刺');
  await expect(folder.locator('.explorer-addressbar')).toContainText('C:\\桌面\\高考冲刺');
  await expect(folder.locator('.file-entry').filter({ hasText: '数学错题.txt' })).toBeVisible();
  await folder.locator('.file-entry').filter({ hasText: '考前注意事项.txt' }).dblclick();
  await expect(page.locator('textarea[aria-label="考前注意事项.txt"]')).toBeVisible();
});

test('creates a desktop text file through New, renames it, and restores its saved content from the Recycle Bin', async ({ page }) => {
  await coldStart(page);
  await page.locator('.desktop-surface').click({ button: 'right', position: { x: 560, y: 300 } });
  const menu = page.locator('.desktop-context-menu');
  const newMenu = menu.getByRole('button', { name: /^新建\(N\)/ });
  const textDocument = page.getByRole('button', { name: '文本文档(T)', exact: true });
  await newMenu.hover();
  if (!await textDocument.isVisible()) await newMenu.click();
  await textDocument.click();
  const rename = page.getByRole('textbox', { name: '重命名桌面图标', exact: true });
  await expect(rename).toHaveValue('新建文本文档.txt');
  await expect(page.locator('.xp-window:visible')).toHaveCount(0);
  expect(await rename.evaluate(element => {
    const input = element as HTMLInputElement;
    return input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0);
  })).toBe('新建文本文档');
  await page.keyboard.type('桌面回归');
  await rename.press('Enter');
  const fileIcon = page.locator('.desktop-icon').filter({ hasText: /^桌面回归\.txt$/ });
  await expect(fileIcon).toBeVisible();
  const originalId = await fileIcon.getAttribute('data-desktop-id');
  expect(originalId).toBeTruthy();
  await fileIcon.dblclick();
  const note = page.locator('.xp-window[data-app="notepad"]');
  const editor = note.locator('textarea');
  const content = '由桌面新建的文件；删除并还原后，文字仍应保留。';
  await editor.fill(content);
  await editor.press('Control+s');
  await expect(note.locator('.window-titlebar strong')).not.toContainText('*');
  await note.getByRole('button', { name: '关闭', exact: true }).click();
  await fileIcon.click();
  await fileIcon.press('Delete');
  const confirmation = page.getByRole('dialog').filter({ hasText: '桌面回归.txt' });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: '是(Y)', exact: true }).click();
  await expect(fileIcon).toHaveCount(0);

  await desktopIcon(page, 'recycle').dblclick();
  const bin = page.locator('.xp-window[data-app="recycle-bin"]');
  const row = bin.locator('.recycle-row').filter({ hasText: '桌面回归.txt' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: '还原', exact: true }).click();
  await expect(row).toHaveCount(0);
  await expect(fileIcon).toHaveAttribute('data-desktop-id', originalId!);
  await bin.getByRole('button', { name: '关闭', exact: true }).click();
  await fileIcon.dblclick();
  await expect(page.locator('textarea[aria-label="桌面回归.txt"]')).toHaveValue(content);
});

test('Show Desktop restores only the windows it hid and preserves an earlier minimized window', async ({ page }) => {
  await coldStart(page);
  await desktopIcon(page, 'minesweeper').dblclick();
  const mines = page.locator('.xp-window[data-app="minesweeper"]');
  await mines.getByRole('button', { name: '最小化', exact: true }).click();
  await expect(mines).toBeHidden();
  await desktopIcon(page, 'exam').dblclick();
  await desktopIcon(page, 'photos').dblclick();
  const exam = page.locator('.xp-window[data-app="explorer"]').filter({ hasText: '高考复习 - 资源管理器' });
  const photos = page.locator('.xp-window[data-app="explorer"]').filter({ hasText: '毕业照片 - 资源管理器' });
  await page.locator('.task-button').filter({ hasText: '高考复习 - 资源管理器' }).click();
  await exam.getByRole('button', { name: '最大化', exact: true }).click();
  await expect(exam).toHaveClass(/maximized/);
  const showDesktop = page.getByRole('button', { name: '显示桌面', exact: true });
  await showDesktop.click();
  await expect(page.locator('.xp-window:visible')).toHaveCount(0);
  await expect(page.locator('.task-button')).toHaveCount(3);
  await showDesktop.click();
  await expect(exam).toBeVisible();
  await expect(exam).toHaveClass(/maximized/);
  await expect(photos).toBeVisible();
  await expect(mines).toBeHidden();
  await expect(page.locator('.xp-window:visible')).toHaveCount(2);
});

test('returns a deleted open folder to its existing parent and creates there instead of at the drive root', async ({ page }) => {
  await coldStart(page);
  const exam = desktopIcon(page, 'exam');
  await exam.dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]');
  const address = explorer.locator('.explorer-addressbar .address-box > span').first();
  await expect(address).toHaveText('C:\\桌面\\高考复习');
  const showDesktop = page.getByRole('button', { name: '显示桌面', exact: true });
  await showDesktop.click();
  await expect(explorer).toBeHidden();
  await exam.click();
  await exam.press('Delete');
  const confirmation = page.getByRole('dialog').filter({ hasText: '高考复习' });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: '是(Y)', exact: true }).click();
  await expect(exam).toHaveCount(0);
  await showDesktop.click();
  await expect(explorer).toBeVisible();
  await expect(address).toHaveText('C:\\桌面');
  await explorer.getByRole('button', { name: '新建文件夹', exact: true }).click();
  await expect(explorer.locator('.file-entry').filter({ hasText: '新建文件夹' })).toBeVisible();

  const url = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(entry => entry.name).reverse()
    .find(name => new URL(name).pathname.endsWith('/src/engine/vfsStore.ts'))
    ?? new URL('/src/engine/vfsStore.ts', location.origin).href);
  await expect.poll(() => page.evaluate(async url => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<{
      useVfsStore: { getState: () => { files: { name: string; kind: string; path: string }[] } };
    }>;
    const files = (await load(url)).useVfsStore.getState().files;
    return files.filter(file => file.kind === 'directory' && file.name === '新建文件夹').map(file => file.path);
  }, url)).toEqual(['桌面/新建文件夹']);
});


test('opens the Windows Media Player shortcut as an application from both desktop and disk', async ({ page }) => {
  await coldStart(page);
  const shortcut = desktopIcon(page, 'local-music-shortcut');
  await expect(shortcut).toHaveAttribute('aria-label', 'Windows Media Player');
  await expect(page.locator('.desktop-icon').filter({ hasText: '本地音乐' })).toHaveCount(1);
  await shortcut.dblclick();
  const player = page.locator('.xp-window[data-app="media-player"]');
  await expect(player.locator('.wmp-app')).toBeVisible();
  await player.getByRole('button', { name: '关闭', exact: true }).click();
  await desktopIcon(page, 'computer').dblclick();
  const computer = page.locator('.xp-window[data-app="computer"]');
  await computer.locator('.drive-entry').dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]');
  await explorer.locator('.file-entry').filter({ hasText: /^桌面$/ }).dblclick();
  const diskShortcut = explorer.locator('[data-vfs-id="local-music-shortcut"]');
  await expect(diskShortcut).toHaveAttribute('data-vfs-kind', 'shortcut');
  await expect(diskShortcut.locator('.file-name')).toHaveText('Windows Media Player');
  await diskShortcut.dblclick();
  await expect(player.locator('.wmp-app')).toBeVisible();
});
