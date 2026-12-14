import { expect, test, type Page } from '@playwright/test';

async function advance(page: Page, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 500) await page.clock.runFor(Math.min(500, ms - elapsed));
}

async function loginFromQq(page: Page) {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  await expect(page.locator('.launch-screen')).toHaveCount(0);
  await advance(page, 3700);
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await advance(page, 1700);
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await page.locator('[data-desktop-id="oo"]').dblclick();
  const login = page.locator('.oo-client-login');
  const password = login.getByLabel('QQ密码', { exact: true });
  await password.fill('xiaomo08');
  const openBroadband = login.getByRole('button', { name: '连接宽带' });
  await openBroadband.click();
  await expect(page.locator('.tray-status')).not.toHaveAttribute('title', /已连接/);
  await page.locator('.broadband-app').getByRole('button', { name: '连接(C)', exact: true }).click();
  await advance(page, 2400);
  await expect(page.locator('.tray-status')).toHaveAttribute('title', /已连接/);
  await expect(openBroadband).toHaveCount(0);
  await expect(password).toHaveValue('xiaomo08');
  await password.press('Enter');
  await advance(page, 2300);
  await expect(page.locator('.oo-main-panel')).toBeVisible();
}

test('a timed change of topic keeps the hovered text under the pointer and never sends its expired script', async ({ page }) => {
  await loginFromQq(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await advance(page, 41_000);
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  const chat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  const photo = chat.locator('[data-phrase="photo-looking"]');
  const input = chat.getByLabel('聊天输入区');
  await photo.hover();
  const point = await photo.evaluate(button => {
    const {x, y, width, height} = button.getBoundingClientRect();
    return {x: x + width / 2, y: y + height / 2};
  });
  await advance(page, 51_000);
  await expect(chat.locator('.oo-history')).toContainText('前头还在问麦克风插哪儿');
  await expect(photo).toHaveText('等下，我找找');
  await page.mouse.click(point.x, point.y);
  await expect(input).toHaveValue('等下，我找找');
  await expect(chat.locator('[data-author="self"]')).toHaveCount(0);
  await input.press('Enter');
  await expect(chat.locator('[data-phrase="recording-microphone"]')).toBeVisible();
  await advance(page, 4000);
  await expect(chat.locator('[data-author="self"] p')).toHaveText('等下，我找找');
  await expect(chat).not.toContainText('好，不急。她就在旁边看电视呢。');
  await expect(chat).not.toContainText('行行行，赖麦克风。');
});

test('keyboard focus and the open phrase menu preserve their labels until blur or dismissal', async ({ page }) => {
  await loginFromQq(page);
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  const chat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  const initial = chat.locator('.oo-phrase-preview button').first();
  await initial.focus();
  await advance(page, 53_000);
  await expect(chat.locator('.oo-history')).toContainText('发我一张，我妈正好想看看。');
  await expect(initial).toBeFocused();
  await expect(initial).toHaveText('我刚才其实没睡着');
  await chat.getByLabel('聊天输入区').focus();
  await expect(initial).toHaveText('等下，我找找');
  await chat.getByRole('button', { name: '常用语' }).click();
  const items = chat.locator('[data-quick-reply]');
  const labels = await items.allTextContents();
  expect(labels).toContain('等下，我找找');
  await advance(page, 44_000);
  await expect(chat.locator('.oo-history')).toContainText('前头还在问麦克风插哪儿');
  await expect(items).toHaveText(labels);
  await page.keyboard.press('Escape');
  await expect(initial).toHaveText('那次真是麦克风有问题');
  await chat.getByRole('button', { name: '常用语' }).click();
  await expect(items.first()).toHaveText('那次真是麦克风有问题');
  await expect(chat.locator('[data-quick-reply="photo-looking"]')).toHaveCount(0);
});

test('an idle pointer cannot block later suggestions indefinitely', async ({ page }) => {
  await loginFromQq(page);
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  const first = page.locator('.oo-phrase-preview button').first();
  await first.hover();
  await advance(page, 41_000);
  await expect(first).toHaveText('我刚才其实没睡着');
  await advance(page, 12_000);
  await expect(first).toHaveText('等下，我找找');
});

test('receiving the chapter two photos keeps the original suggestion in place until the player moves on', async ({ page }) => {
  await page.clock.install();
  await page.goto('/scripts/series/early/index.html');
  await page.locator('[data-contact="qq.yong"]').click();
  await page.locator('[data-school="receive"]').click();
  const chat = page.locator('.series-chat');
  const buttons = chat.locator('.series-chat__suggestions button');
  const second = buttons.nth(1);
  await expect(second).toHaveText('你文明点。');
  await second.hover();
  const before = await second.boundingBox();
  await advance(page, 5000);
  await expect(chat.locator('[data-receive="done"]')).toBeVisible();
  await expect(second).toHaveText('你文明点。');
  expect(await second.boundingBox()).toEqual(before);
  await chat.getByLabel('聊天输入区').hover();
  const received = buttons.filter({ hasText: '收到了，一共多少张？' });
  await expect(received).toBeVisible();
  await received.focus();
  await page.locator('[data-contact="qq.class"]').click();
  await expect(buttons.first()).toHaveText('别对了，越对越睡不着。');
  await page.locator('[data-contact="qq.yong"]').click();
  await received.press('Enter');
  await expect(chat.getByLabel('聊天输入区')).toHaveValue('收到了，一共多少张？');
  await expect(chat.locator('.series-chat__bubble').filter({ hasText: '收到了，一共多少张？' })).toHaveCount(0);
});

test('edits phrases and faces in place, preserves full drafts and opens Dayong from the class roster', async ({ page }) => {
  await loginFromQq(page);
  await advance(page, 19500);
  await page.locator('[data-oo-unread="class-3"]').click();
  const group = page.locator('.oo-group-conversation');
  await expect(group.locator('[data-member]')).toHaveCount(46);
  const draft = group.getByLabel('聊天输入区');
  await draft.fill('前替换后');
  await draft.evaluate((input: HTMLTextAreaElement) => input.setSelectionRange(1, 3));
  await group.getByRole('button', { name: '常用语' }).click();
  await group.locator('[data-quick-reply="teacher-goodnight"]').click();
  await expect(draft).toHaveValue('前老师晚安后');
  await expect(draft).toBeFocused();
  await group.getByRole('button', { name: '选择表情' }).click();
  await group.getByRole('button', { name: '微笑' }).click();
  await expect(draft).toHaveValue('前老师晚安[微笑]后');
  await page.keyboard.insertText('!');
  await expect(draft).toHaveValue('前老师晚安[微笑]!后');
  await expect(group.locator('.oo-live-message.self')).toHaveCount(0);

  const full = '一'.repeat(4498) + '末尾';
  await draft.fill(full);
  await draft.evaluate((input: HTMLTextAreaElement) => input.setSelectionRange(1, 2));
  await group.getByRole('button', { name: '选择表情' }).click();
  await group.getByRole('button', { name: '握手' }).click();
  await expect(group.locator('.oo-chat-local-notice')).toContainText('4500');
  await expect(draft).toHaveValue(full);
  await draft.fill('班群草稿');
  await group.getByRole('button', { name: '与大勇聊天' }).dblclick();
  const privateChat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  await expect(privateChat.locator('textarea')).toHaveValue('');
  await privateChat.locator('textarea').fill('私聊草稿');
  await privateChat.getByRole('button', { name: '关闭(C)' }).click();
  await expect(draft).toHaveValue('班群草稿');
  await group.getByRole('button', { name: '与大勇聊天' }).press('Enter');
  await expect(privateChat.locator('textarea')).toHaveValue('私聊草稿');
});

test('keeps the history search and scroll position while replies arrive and only clears this chat on return', async ({ page }) => {
  await loginFromQq(page);
  const friend=page.locator('.oo-main-panel [data-oo-conversation="akai"]');
  const initialY=await friend.evaluate(el=>el.getBoundingClientRect().top);
  await friend.dblclick();
  const chat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  const history = chat.locator('.oo-history');
  await chat.getByRole('button', { name: '消息记录(H)' }).click();
  const records = chat.locator('.oo-client-history');
  await records.getByLabel('查找聊天记录').fill('21:38');
  await expect(records.locator('footer')).toHaveText('2 条记录');
  await advance(page, 41500);
  const unread = page.locator('[data-oo-unread="akai"]');
  await expect(unread).toContainText('2');
  expect(await friend.evaluate(el=>el.getBoundingClientRect().top)).toBe(initialY);
  await expect(records.locator('footer')).toHaveText('2 条记录');
  await chat.getByRole('button', { name: '2 条新消息' }).click();
  await expect(records).toHaveCount(0);
  await expect(unread).toHaveCount(0);
  await expect(page.locator('[data-oo-unread="class-3"]')).toBeVisible();
  await chat.locator('textarea').fill('我找找');
  await chat.locator('textarea').press('Enter');
  await history.evaluate(area => { area.scrollTop = 0; });
  await expect(chat.locator('.oo-back-to-latest')).toBeVisible();
  await advance(page, 3500);
  await expect(unread).toContainText('1');
  expect(await history.evaluate(area => area.scrollTop)).toBe(0);
  await chat.getByRole('button', { name: '1 条新消息' }).click();
  await expect(unread).toHaveCount(0);
  expect(await history.evaluate(area => area.scrollHeight - area.clientHeight - area.scrollTop)).toBeLessThanOrEqual(2);
});

test('shows an outgoing transfer and its cancellation even when sending from older history', async ({ page }) => {
  await loginFromQq(page);
  await advance(page, 41000);
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  const chat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  await chat.locator('textarea').fill('稍等');
  await chat.locator('.oo-history').evaluate(area => { area.scrollTop = 0; });
  await expect(chat.locator('.oo-back-to-latest')).toBeVisible();
  await chat.getByRole('button', { name: '发送图片' }).click();
  const picker = page.locator('.open-image-dialog');
  await picker.getByRole('option', { name: '02_教室课间.jpg', exact: true }).click();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await picker.getByRole('button', { name: '发送', exact: true }).click();
  const transfer = chat.locator('[data-transfer-id]');
  await expect(transfer).toBeInViewport({ ratio: 0.95 });
  await expect(transfer.getByRole('progressbar')).toBeVisible();
  await transfer.getByRole('button', { name: '取消传输' }).click();
  await advance(page, 4000);
  await expect(transfer).toContainText('文件传输已取消');
  await expect(transfer.getByRole('progressbar')).toHaveCount(0);
  await expect(chat).not.toContainText('不是这张');
  await expect(chat.locator('textarea')).toHaveValue('稍等');
});
