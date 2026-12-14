import { expect, test, type Page } from '@playwright/test';

async function advance(page: Page, ms: number) { for (let elapsed = 0; elapsed < ms; elapsed += 500) await page.clock.runFor(Math.min(500, ms - elapsed)); }
async function coldBoot(page: Page) {
  await page.clock.install(); await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  await advance(page, 3600); await page.getByRole('button', { name: '陈默', exact: true }).click();
  await advance(page, 1600); await expect(page.locator('.xp-startup')).toHaveCount(0);
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await expect(page.locator('.evening-guide,.evening-help-tab,.evening-glass')).toHaveCount(0);
}
async function login(page: Page) {
  await page.locator('[data-desktop-id="broadband"]').dblclick();
  await page.locator('[data-app="broadband"]').getByRole('button', { name: '连接(C)', exact: true }).click();
  await advance(page, 2500);
  await page.locator('[data-desktop-id="oo"]').dblclick();
  await page.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await page.getByRole('button', { name: '登录(L)', exact: true }).click();
  await advance(page, 2500);
}

test('keeps a full class inside QQ and sends an editable reply before the classmate responds', async ({ page }) => {
  test.setTimeout(90000);
  await coldBoot(page); await login(page); await advance(page, 17000);
  await page.locator('.oo-roster-unread [data-oo-unread="class-3"]').click();
  const group = page.locator('.oo-conversation[data-conversation-id="class-3"]');
  await expect(group.locator('[data-member]')).toHaveCount(46);
  await expect(group.locator('.oo-group-members > header')).toContainText('13/46');
  await expect(group.locator('.oo-quick-replies')).toHaveCount(0);
  await group.getByRole('button', { name: '常用语', exact: true }).click();
  await group.getByRole('menuitem', { name: '老师晚安', exact: true }).click();
  await expect(group.getByLabel('聊天输入区')).toHaveValue('老师晚安');
  await expect(group.locator('[data-author="self"]')).toHaveCount(0);
  await group.getByRole('button', { name: '发送(S)', exact: true }).click();
  await advance(page, 1000);
  await expect(group.locator('.oo-chat-date')).toContainText('许老师正在输入');
  await advance(page, 2000);
  await expect(group).toContainText('早点休息，明天别迟到。');
  await page.screenshot({ path: 'artifacts/reference-r12/class-group.png' });
  await advance(page, 490000);
  await expect(group.locator('.oo-group-members > header')).toContainText('2/46');
  await expect(group).not.toContainText('考前注意事项.txt');
});

test('retires the sent-photo intention, supports typed replies and only discusses recordings after listening', async ({ page }) => {
  test.setTimeout(60000);
  await coldBoot(page); await login(page); await advance(page, 43000);
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  const chat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  await expect(chat).not.toContainText('文件夹');
  await chat.getByLabel('聊天输入区').fill('我找找！');
  await chat.getByRole('button', { name: '发送(S)', exact: true }).click(); await advance(page, 3000);
  await expect(chat).toContainText('好，不急。她就在旁边看电视呢。');
  await chat.getByRole('button', { name: /传文件/ }).click();
  const picker = page.locator('.open-image-dialog');
  await picker.getByRole('option', { name: '04_高三三班_操场合影.jpg', exact: true }).click();
  await picker.getByRole('button', { name: '发送', exact: true }).click(); await advance(page, 7000);
  await expect(chat).toContainText('对，就这张。谢了！');
  await chat.getByRole('button', { name: '常用语', exact: true }).click();
  await expect(chat.locator('[data-quick-reply="photo-looking"],[data-quick-reply="photo-which"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.screenshot({ path: 'artifacts/reference-r12/photo-reaction.png' });
  await advance(page, 30000);
  await chat.getByRole('button', { name: '常用语', exact: true }).click();
  await expect(chat.locator('[data-quick-reply="recording-heard"],[data-quick-reply="recording-question"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('[data-desktop-id="audio"]').dblclick();
  await page.locator('.file-entry').filter({ hasText: '口语练习.wav' }).dblclick();
  const recorder = page.locator('[data-app="sound-recorder"]');
  await recorder.getByRole('button', { name: '播放', exact: true }).click();
  await expect(recorder).toContainText('正在播放');
  await recorder.getByRole('button', { name: '停止', exact: true }).click();
  await recorder.getByRole('button', { name: '关闭', exact: true }).click();
  await page.locator('[data-app="explorer"]').getByRole('button', { name: '关闭', exact: true }).click();
  await chat.getByLabel('聊天输入区').fill('听了'); await chat.getByRole('button', { name: '发送(S)', exact: true }).click(); await advance(page, 6500);
  await expect(chat).toContainText('哈哈，我可没冤枉你。');
  await chat.getByLabel('聊天输入区').fill('我去写两句'); await chat.getByRole('button', { name: '发送(S)', exact: true }).click(); await advance(page, 700);
  await expect(page.locator('[data-app="notepad"] textarea')).toHaveValue(/明天就要考试了/);
});

test('plays physical computer sounds for real input and preserves the offline diary path in Recent Documents', async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioBufferSourceNode.prototype.start;
    (window as any).__physicalSounds = [];
    AudioBufferSourceNode.prototype.start = function (...args: any[]) {
      (window as any).__physicalSounds.push({ slice: args[2] ?? null, duration: this.buffer?.duration ?? 0 });
      return original.apply(this, args as [number, number, number]);
    };
  });
  await coldBoot(page);
  await page.locator('.start-button').click();
  await page.locator('.start-recent > button').click();
  await page.locator('.start-recent-menu').getByRole('button', { name: '随便写写.txt', exact: true }).click();
  const note = page.locator('[data-app="notepad"] textarea');
  await note.click(); await note.press('End');
  await page.keyboard.type('abc', { delay: 85 });
  await expect.poll(() => page.evaluate(() => (window as any).__physicalSounds.filter((s: any) => s.slice === 0.09).length)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => (window as any).__physicalSounds.filter((s: any) => s.slice === 0.035).length)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => (window as any).__physicalSounds.some((s: any) => s.slice === null && s.duration > 3 && s.duration < 10))).toBe(true);
  await page.keyboard.press('Escape');
  const before = await page.evaluate(() => (window as any).__physicalSounds.length);
  await page.getByRole('checkbox', { name: '音频字幕' }).click();
  expect(await page.evaluate(() => (window as any).__physicalSounds.length)).toBe(before);
  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await advance(page, 11000); await expect(note).toHaveValue(/睡吧，交给我。/);
});
