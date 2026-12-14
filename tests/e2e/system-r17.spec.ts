import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  await expect(page.locator('.xp-startup')).toBeVisible();
  await page.clock.runFor(4000);
  await expect(page.locator('.xp-logon-account')).toBeVisible();
}

async function signIn(page: Page) {
  await page.locator('.xp-logon-account').click();
  await page.clock.runFor(2000);
  await expect(page.locator('.xp-startup, .vfs-loading')).toHaveCount(0);
  await expect(page.locator('.start-button')).toBeEnabled();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
}

async function startMenu(page: Page, name: RegExp) {
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name }).click();
}

test.beforeEach(async ({ page }) => { await boot(page); });

test('can repeatedly leave the first sign-in without reaching the chapter ending', async ({ page }) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.locator('.xp-logon-power').click();
    await page.locator('.power-options').getByRole('button', { name: '关闭', exact: true }).click();
    const resume = page.getByRole('button', { name: '继续游戏', exact: true });
    await expect(resume).toBeVisible();
    await page.reload();
    await resume.click();
    await expect(page.locator('.xp-logon-account')).toBeVisible();
    await expect(page.locator('.notepad-editor, .shutdown-scene')).toHaveCount(0);
  }
  await signIn(page);
  await expect(page.locator('.task-button')).toHaveCount(0);
});

test('Save As protects another minimized editor and keeps both drafts intact', async ({ page }) => {
  await signIn(page);
  await startMenu(page, /记事本/);
  const diary = page.locator('.xp-window').filter({ hasText: '随便写写.txt - 记事本' });
  await diary.locator('textarea').fill('我原来的日记草稿');
  await diary.getByRole('button', { name: '文件(F)' }).click();
  await diary.getByRole('button', { name: '新建(N)', exact: true }).click();
  const draft = page.locator('.xp-window').filter({ hasText: '无标题 - 记事本' });
  await draft.locator('textarea').fill('另一份没保存的文档');
  const diaryTask = page.locator('.task-button').filter({ hasText: '随便写写.txt' });
  await diaryTask.click();
  await diary.getByRole('button', { name: '最小化', exact: true }).click();
  await expect(diary).toBeHidden();
  await draft.locator('textarea').press('Control+s');
  const saveAs = page.locator('.file-save-dialog');
  await saveAs.locator('input').fill('随便写写.txt');
  await saveAs.getByRole('button', { name: '保存', exact: true }).click();
  const notice = page.getByRole('dialog', { name: 'Microsoft Windows' });
  await expect(notice).toContainText('已在另一个窗口中打开');
  await notice.getByRole('button', { name: '确定' }).click();
  await saveAs.locator('input').fill('另一份.txt');
  await saveAs.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByLabel('另一份.txt', { exact: true })).toHaveValue('另一份没保存的文档');
  await diaryTask.click();
  await expect(diary.locator('textarea')).toHaveValue('我原来的日记草稿');
  await expect(diary.locator('.window-titlebar strong')).toContainText('*');
});

test('Run blocks the screensaver, then the first Escape only wakes the desktop', async ({ page }) => {
  await signIn(page);
  await page.locator('.desktop-icon').filter({ hasText: '毕业照片' }).dblclick();
  await page.locator('.file-entry').filter({ hasText: '未命名.jpg' }).dblclick();
  const viewer = page.locator('.xp-window[data-app="image-viewer"]');
  await expect(viewer.locator('.image-canvas img')).toHaveAttribute('src', /chair-stage1\.jpg/);
  await viewer.getByRole('button', { name: '关闭', exact: true }).click();
  await startMenu(page, /运行/);
  const run = page.getByRole('dialog', { name: '运行' });
  const input = run.getByRole('combobox');
  await input.fill('winmine.exe');
  await page.clock.runFor(31000);
  await expect(page.locator('.screensaver')).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('winmine.exe');
  await run.getByRole('button', { name: '取消' }).click();
  await page.clock.runFor(31000);
  await expect(page.locator('.screensaver img')).toHaveAttribute('src', /chair-stage2\.jpg/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.screensaver, .pause-dialog')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.pause-dialog')).toBeVisible();
});

test('pauses the Minesweeper timer and restores the board and timer on continue', async ({ page }) => {
  await signIn(page);
  await startMenu(page, /运行/);
  const input = page.getByRole('dialog', { name: '运行' }).getByRole('combobox');
  await input.fill('winmine.exe');
  await input.press('Enter');
  const mines = page.locator('.mines-app');
  const elapsed = () => mines.locator('.mines-led').last().locator('img').evaluateAll(digits =>
    Number(digits.map(img => img.getAttribute('src')?.match(/digit-(\d)\.png$/)?.[1]).join('')));
  const board = () => mines.locator('.mine-cell img').evaluateAll(cells => cells.map(img => img.getAttribute('src')));
  // A flagged neighbor is guaranteed safe on the first click and keeps even a generous opening in play.
  await mines.getByRole('gridcell').nth(1).click({ button: 'right' });
  await mines.getByRole('gridcell').first().click();
  await expect(mines.getByRole('gridcell').nth(1)).toHaveAccessibleName(/已插旗/);
  const before = await board();
  await page.clock.runFor(2400);
  expect(await elapsed()).toBe(2);
  await page.keyboard.press('Escape');
  const pause = page.locator('.pause-dialog');
  await expect(pause).toBeVisible();
  await page.clock.runFor(6000);
  expect(await elapsed()).toBe(2);
  await pause.getByRole('button', { name: '继续游戏' }).click();
  await page.clock.runFor(1000);
  expect(await elapsed()).toBe(3);
  await page.keyboard.press('Escape');
  await pause.getByRole('button', { name: '返回标题' }).click();
  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await expect(mines).toBeVisible();
  expect(await board()).toEqual(before);
  expect(await elapsed()).toBe(3);
  await page.clock.runFor(1100);
  expect(await elapsed()).toBe(4);
});

test('the last song loops to the first without automatically playing personal recordings', async ({ page }) => {
  await signIn(page);
  await page.locator('.desktop-icon').filter({ hasText: '本地音乐' }).dblclick();
  await page.locator('.file-entry').filter({ hasText: '02_操场风声.mp3' }).dblclick();
  const player = page.locator('.wmp-app');
  const audio = player.locator('audio');
  await expect(player.locator('.wmp-playlist')).toContainText('未命名.wav');
  await player.getByRole('button', { name: '播放', exact: true }).click();
  for (const next of ['03_风吹进来.mp3', '01_夏夜单曲.mp3']) {
    await expect(audio).toHaveJSProperty('paused', false);
    await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.duration)).toBeGreaterThan(90);
    await audio.evaluate((el: HTMLAudioElement) => { el.currentTime = el.duration - 0.1; });
    await expect(player.locator('.wmp-track')).toHaveText(next);
  }
  await expect(audio).toHaveJSProperty('paused', false);
  await player.locator('.wmp-playlist button').filter({ hasText: '未命名.wav' }).click();
  await expect(player.locator('.wmp-track')).toHaveText('未命名.wav');
  await expect(audio).toHaveJSProperty('paused', false);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.duration)).toBeLessThan(10);
  await audio.evaluate((el: HTMLAudioElement) => { el.currentTime = el.duration - 0.1; });
  await expect(audio).toHaveJSProperty('ended', true);
  await expect(player.locator('.wmp-track')).toHaveText('未命名.wav');
});

for (const interrupt of [false, true]) {
  test(interrupt ? 'typing into a partial diary reply keeps the prefix and stops further characters'
    : 'a progressive diary reply is one undo step and never retypes itself', async ({ page }) => {
    await signIn(page);
    await startMenu(page, /记事本/);
    const editor = page.locator('.notepad-editor');
    await editor.focus();
    const original = await editor.inputValue();
    await page.clock.runFor(6800);
    await expect(editor).toHaveValue(original);
    await page.clock.runFor(650);
    await expect(editor).toHaveValue(/睡吧，$/);
    const partial = await editor.inputValue();
    if (interrupt) {
      await page.keyboard.insertText('我还没写完');
      await expect(editor).toHaveValue(partial + '我还没写完');
    } else {
      await page.clock.runFor(1000);
      await expect(editor).toHaveValue(partial + '交给我。');
      await editor.press('Control+z');
      await expect(editor).toHaveValue(original);
    }
    await page.clock.runFor(11000);
    await expect(editor).toHaveValue(interrupt ? partial + '我还没写完' : original);
  });
}
