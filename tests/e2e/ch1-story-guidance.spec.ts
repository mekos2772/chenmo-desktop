import { expect, test, type Page } from '@playwright/test';

async function advance(page: Page, totalMs: number, stepMs = 500) {
  let remaining = totalMs;
  while (remaining > 0) {
    const chunk = Math.min(stepMs, remaining);
    await page.clock.runFor(chunk);
    remaining -= chunk;
  }
}

async function enterDesktopWithClock(page: Page) {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  // The virtual drive is initialized asynchronously before the boot clock starts.
  await expect(page.locator('.launch-screen')).toHaveCount(0,{timeout:20000});
  await advance(page, 3600, 300);
  await expect(page.locator('.xp-logon-account')).toBeVisible();
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await advance(page, 1600, 300);
  await expect(page.locator('.xp-startup')).toHaveCount(0);
  await expect(page.locator('.vfs-loading')).toBeHidden();
}

async function connectAndLoginQqWithClock(page: Page) {
  await page.locator('.tray-status').click();
  const broadband = page.locator('.xp-window[data-app="broadband"]');
  await broadband.getByRole('button', { name: '连接(C)', exact: true }).click();
  await advance(page, 2300, 300);
  await expect(page.locator('.tray-status')).toHaveAttribute('title', /已连接/);

  await page.locator('.desktop-icon[data-desktop-id="oo"]').dblclick();
  const login = page.locator('.xp-window[data-app="oo-login"]');
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await advance(page, 2300, 300);
  await expect(page.locator('.oo-main-panel')).toBeVisible();
}

test('drives natural CH1 guidance from QQ login through class group, photo branches, recording cue and goodnight wrap-up', async ({ page }) => {
  test.setTimeout(90_000);
  await enterDesktopWithClock(page);
  await connectAndLoginQqWithClock(page);

  // 1. Class group opening arrives naturally after login with native QQ balloon + main panel unread entry.
  await advance(page, 1000, 250);
  const balloon = page.locator('.oo-message-balloon');
  await expect(balloon).toBeVisible();
  await expect(balloon).toHaveAttribute('data-conversation-id', 'class-3');
  await expect(balloon).toContainText('高三（3）班');
  await expect(balloon).toContainText('准考证和身份证放一起');
  await expect(page.locator('.oo-roster-unread [data-oo-unread="class-3"]')).toBeVisible();

  // Clicking the balloon opens 高三（3）班 and clears only its unread.
  await balloon.getByRole('button', { name: '查看消息', exact: true }).click();
  const groupChat = page.locator('.oo-conversation[data-conversation-id="class-3"]');
  await expect(groupChat).toBeVisible();
  await expect(groupChat.locator('.oo-group-members [data-member]')).toHaveCount(46);

  // Let the rest of class-opening finish so optional quick replies appear.
  await advance(page, 16_000, 1000);
  await expect(groupChat).toContainText('还没睡呢，就想着考完去哪玩了？');
  await groupChat.getByRole('button', { name: '常用语', exact: true }).click();
  const teacherReply = groupChat.locator('[data-quick-reply="teacher-goodnight"]');
  await expect(teacherReply).toBeVisible();
  await teacherReply.click();
  await groupChat.getByRole('button', { name: '发送(S)', exact: true }).click();
  await advance(page, 2500, 500);
  await expect(groupChat).toContainText('早点休息，明天别迟到。');

  // 2. At 35s online time, Dayong asks for the class playground photo while player is viewing group chat.
  await advance(page, 20_000, 1000);
  await expect(balloon).toBeVisible();
  await expect(balloon).toHaveAttribute('data-conversation-id', 'akai');
  await expect(balloon).toContainText('大勇');
  await expect(balloon).toContainText(/上星期操场拍的那张合照|发我一张，我妈正好想看看/);
  await balloon.getByRole('button', { name: '查看消息', exact: true }).click();

  const akaiChat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  await expect(akaiChat).toBeVisible();
  await advance(page, 8000, 1000);
  await expect(akaiChat).toContainText('上星期操场拍的那张合照还在你那吧？');
  await expect(akaiChat).toContainText('发我一张，我妈正好想看看。');

  // 3a. Cancel an image transfer mid-flight: no Dayong reply should be triggered.
  await akaiChat.getByRole('button', { name: /传文件/ }).click();
  let picker = page.locator('.open-image-dialog');
  await expect(picker).toBeVisible();
  await picker.getByRole('option', { name: '02_教室课间.jpg', exact: true }).click();
  await picker.getByRole('button', { name: '发送', exact: true }).click();
  const cancelledTransfer = akaiChat.locator('[data-transfer-id]').last();
  await expect(cancelledTransfer).toContainText('正在发送文件');
  await cancelledTransfer.getByRole('button', { name: '取消传输', exact: true }).click();
  await expect(cancelledTransfer).toContainText('文件传输已取消');
  await advance(page, 3000, 500);
  await expect(akaiChat).not.toContainText('不是这张，是操场上那张全班合照。');

  // 3b. Send another ordinary photo -> Dayong clarifies it is the playground group photo.
  await akaiChat.getByRole('button', { name: /传文件/ }).click();
  picker = page.locator('.open-image-dialog');
  await picker.getByRole('option', { name: '02_教室课间.jpg', exact: true }).click();
  await picker.getByRole('button', { name: '发送', exact: true }).click();
  await advance(page, 3500, 500);
  await expect(akaiChat).toContainText('不是这张，是操场上那张全班合照。');

  // 3c. Send chair photo (未命名.jpg) -> Dayong reacts to the old wooden chair without silently advancing chairStage.
  await akaiChat.getByRole('button', { name: /发送图片/ }).click();
  picker = page.locator('.open-image-dialog');
  await picker.getByRole('option', { name: '未命名.jpg', exact: true }).click();
  await picker.getByRole('button', { name: '发送', exact: true }).click();
  await advance(page, 9500, 500);
  await expect(akaiChat).toContainText('这张是？');
  await expect(akaiChat).toContainText('发错了吧，我要咱班那张合照。');

  // 3d. The correct class photo gets a personal reply; after the chat quiets, Dayong brings up exam nerves and recording banter.
  await akaiChat.getByRole('button', { name: /传文件/ }).click();
  picker = page.locator('.open-image-dialog');
  await picker.getByRole('option', { name: '04_高三三班_操场合影.jpg', exact: true }).click();
  await picker.getByRole('button', { name: '发送', exact: true }).click();
  await advance(page, 7000, 500);
  await expect(akaiChat).toContainText('对，就这张。谢了！');
  await expect(akaiChat).toContainText('她说我高三瘦了不少，终于肯信我没少吃饭。');

  // 20s after sending the right class photo -> recording-chat naturally arrives.
  await advance(page, 26_000, 1000);
  await expect(akaiChat).toContainText('其实我刚才躺下过了。闭上眼睛全是答题卡。');
  await expect(akaiChat).toContainText('我把你上回发我的英语录音又听了一遍。');
  await expect(akaiChat).toContainText('前头还在问麦克风插哪儿');

  // 4. Advance past 150s (exam reminder in group) and 180s (recording-chat fallback must NOT duplicate).
  await advance(page, 120_000, 5000);
  await expect(groupChat).toContainText('准考证、身份证、2B铅笔');
  await expect(akaiChat.locator('[data-live-message="ch1-life-v1:recording-chat:nervous"]')).toHaveCount(1);

  // 5. Reach the group sign-off and Dayong's invitation, then let his unanswered goodbye finish.
  await advance(page, 280_000, 5000);
  await advance(page, 50_000, 2000);
  await expect(groupChat).toContainText('不早了，大家早点睡。明天考场见。');
  await expect(groupChat.locator('[data-member="teacher"]')).toHaveClass(/offline/);
  await expect(groupChat.locator('[data-member="xiaoyu"]')).toHaveClass(/offline/);
  await expect(groupChat.locator('[data-member="wanghao"]')).toHaveClass(/offline/);

  // Dayong raises the invitation, then follows the unanswered branch after its full goodbye delay.
  await expect(akaiChat).toContainText('九点多我问你去不去网吧，你回了个嗯。');
  await advance(page, 130_000, 5000);
  await expect(akaiChat).toContainText('明天加油。');
  await expect(akaiChat.locator('.oo-contact-row')).toContainText('离线');
});

test('choosing “考完再说吧” ends Dayong chat through the single goodnight cue', async ({ page }) => {
  test.setTimeout(90_000);
  await enterDesktopWithClock(page);
  await connectAndLoginQqWithClock(page);

  // Read the opening group and photo exchange as a player would, so later topics are not waiting on unread messages.
  await page.locator('.oo-roster-unread [data-oo-unread="class-3"]').click();
  const groupChat = page.locator('.oo-conversation[data-conversation-id="class-3"]');
  await advance(page, 20_000, 1000);
  await expect(groupChat).toContainText('还没睡呢，就想着考完去哪玩了？');
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  const akaiChat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  await advance(page, 20_000, 1000);
  await expect(akaiChat).toContainText('发我一张，我妈正好想看看。');
  await advance(page, 160_000, 5000);
  await expect(akaiChat).toContainText('其实我刚才躺下过了。闭上眼睛全是答题卡。');
  await page.locator('.oo-roster-unread [data-oo-unread="class-3"]').click();
  await advance(page, 500, 250);
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();

  // Reach the late invitation, select the branch that says to talk after the exam, and verify its causal sign-off.
  await advance(page, 310_000, 5000);
  await expect(akaiChat).toContainText('九点多我问你去不去网吧，你回了个嗯。');
  await akaiChat.getByRole('button', { name: '常用语', exact: true }).click();
  const laterReply = akaiChat.locator('[data-quick-reply="invitation-later"]');
  await expect(laterReply).toBeVisible();
  await laterReply.click();
  await akaiChat.getByRole('button', { name: '发送(S)', exact: true }).click();
  await advance(page, 2000, 250);
  await expect(akaiChat.locator('[data-live-message="ch1-life-v1:akai-goodnight:see-you"]')).toHaveCount(1);
  await expect(akaiChat).toContainText('行，我先下了。考完再找你。');
  await advance(page, 7000, 500);
  await expect(akaiChat).toContainText('明天加油。');
  await expect(akaiChat.locator('.oo-contact-row')).toContainText('离线');
  await page.screenshot({ path: 'artifacts/reference-r12/goodnight-branch.png' });

  // Passing the former timeout cannot repeat the already-used farewell cue.
  await advance(page, 120_000, 5000);
  await expect(akaiChat.locator('[data-live-message="ch1-life-v1:akai-goodnight:see-you"]')).toHaveCount(1);
  await expect(akaiChat.locator('[data-live-message="ch1-life-v1:akai-goodnight:good-luck"]')).toHaveCount(1);
});

test('supports Explorer drag-and-drop image sending without moving VFS files, pauses story offline, and allows free shutdown', async ({ page }) => {
  test.setTimeout(60_000);
  await enterDesktopWithClock(page);
  await connectAndLoginQqWithClock(page);

  // Open Dayong chat and Explorer for 毕业照片, move Explorer left so Dayong chat is exposed, then drag the photo onto Dayong chat.
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  const akaiChat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  await expect(akaiChat).toBeVisible();

  await page.locator('.desktop-icon[data-desktop-id="photos"]').dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]').filter({ hasText: '毕业照片' });
  const titlebar = explorer.locator('.window-titlebar');
  const titleBox = await titlebar.boundingBox();
  expect(titleBox).not.toBeNull();
  await page.mouse.move(titleBox!.x + 120, titleBox!.y + 10);
  await page.mouse.down();
  await page.mouse.move(titleBox!.x - 100, titleBox!.y + 10, { steps: 5 });
  await page.mouse.up();

  const photoEntry = explorer.locator('.file-entry').filter({ hasText: '04_高三三班_操场合影.jpg' });
  await expect(photoEntry).toBeVisible();

  // Drag using HTML5 dataTransfer onto the exposed right portion of Dayong's chat window.
  await photoEntry.dragTo(akaiChat, { targetPosition: { x: 480, y: 200 } });
  await advance(page, 6500, 500);
  await expect(akaiChat).toContainText('对，就这张。谢了！');
  // Original file must remain intact in 毕业照片 (never moved or deleted by dropping onto QQ).
  await expect(photoEntry).toBeVisible();

  // Disconnect broadband: advancing 60s offline must NOT flood cues upon reconnecting.
  await page.locator('.tray-status').click();
  const broadband = page.locator('.xp-window[data-app="broadband"]');
  await broadband.getByRole('button', { name: '断开(D)', exact: true }).click();
  await advance(page, 60_000, 5000);
  await expect(akaiChat).not.toContainText('对了 上星期咱班拍的照片');

  // Voluntary shutdown works at any point without completing chats, showing original final line and zero late QQ balloons.
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '关闭计算机', exact: true }).click();
  await page.getByRole('dialog', { name: '关闭计算机', exact: true }).getByRole('button', { name: '关闭', exact: true }).click();
  await advance(page, 1500, 300);
  await expect(page.locator('.xp-window[data-app="notepad"] textarea')).toHaveValue('考完就换我来。');
  await expect(page.locator('.oo-message-balloon')).toHaveCount(0);
});
