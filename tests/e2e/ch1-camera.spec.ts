import { expect, test, type Page } from '@playwright/test';

async function step(page: Page, ms: number) {
  for (let i = 0; i < ms; i += 500) await page.clock.runFor(Math.min(500, ms - i));
}

async function chatWithDayong(page: Page) {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  await step(page, 3600);
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await step(page, 1650);
  await page.locator('[data-desktop-id="oo"]').dblclick();
  await page.locator('[data-app="oo-login"]').getByRole('button', { name: '连接宽带' }).click();
  await page.getByRole('button', { name: '连接(C)', exact: true }).click();
  await step(page, 2300);
  await page.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await page.getByRole('button', { name: '登录(L)', exact: true }).click();
  await step(page, 2600);
  await page.locator('.oo-main-panel [data-oo-conversation="akai"]').dblclick();
  return page.locator('.oo-conversation[data-conversation-id="akai"]');
}

async function getInvite(page: Page) {
  const chat = await chatWithDayong(page);
  await step(page, 42000);
  await chat.getByRole('button', { name: /传文件/ }).click();
  const picker = page.locator('.open-image-dialog');
  await picker.getByRole('option', { name: /操场合影/ }).click();
  await picker.getByRole('button', { name: '发送', exact: true }).click();
  await expect(chat.locator('[data-transfer-id]')).toBeVisible();
  await step(page, 50000);
  await expect(chat.locator('.oo-camera-accept')).toBeVisible();
  return chat;
}

async function startPreview(page: Page) {
  const chat = page.locator('.oo-conversation[data-conversation-id="akai"]');
  await chat.getByRole('button', { name: '视频', exact: true }).click();
  await chat.getByRole('menuitem', { name: /本地预览/ }).click();
  await expect(chat.locator('.oo-camera-self canvas')).toHaveAttribute('data-frame', /idle-/);
}

test('the two friend names open one thread and asking for video is a draft before it rings',async({page})=>{
  const chat=await chatWithDayong(page);
  await chat.getByRole('button',{name:'关闭(C)',exact:true}).click();
  const search=page.getByLabel('搜索我的好友');
  const row=page.locator('.oo-main-panel [data-oo-conversation="akai"]');
  for(const name of ['罗勇','大勇']){
    await search.fill(name);await expect(row).toHaveCount(1);await expect(row).toHaveAttribute('title',/大勇（罗勇）/);
  }
  await row.dblclick();await expect(chat.locator('.oo-history')).toContainText('你早上干吗在我那杯豆浆上画个叉');
  await chat.getByRole('button',{name:'视频',exact:true}).click();
  await chat.getByRole('menuitem',{name:'插入“开视频吗”'}).click();
  const input=chat.getByLabel('聊天输入区');await expect(input).toHaveValue('开视频吗');
  await step(page,6500);await expect(chat.locator('.oo-camera-accept')).toHaveCount(0);
  await input.press('Enter');await step(page,8500);await expect(chat.locator('.oo-camera-accept')).toBeVisible();
  await chat.getByRole('button',{name:'拒绝',exact:true}).click();await step(page,30000);
  await expect(chat.locator('.oo-history')).toContainText('那就打字');
  await expect(chat.locator('.oo-history')).not.toContainText('操场拍的那张合照');
});

test('real XP sound recorder trims, undoes and compares two played excerpts before checking creation time',async({page})=>{
  test.setTimeout(80000);
  const chat=await chatWithDayong(page);
  const input=chat.getByLabel('聊天输入区');
  await page.locator('.xp-window[data-app="oo"]').filter({has:chat}).locator('.win-btn-min').click();
  await page.locator('[data-desktop-id="audio"]').dblclick();
  const explorer=page.locator('[data-app="explorer"]').last();
  const item=(name:string)=>explorer.locator('.file-entry').filter({hasText:name});
  const recorder=page.locator('.recorder-app');
  const button=(name:string)=>recorder.getByRole('button',{name,exact:true});
  const audition=async(at:string)=>{
    const pos=recorder.getByLabel('播放位置');await expect(pos).toBeEnabled();await pos.fill(at);
    await button('播放').click();await expect.poll(()=>recorder.locator('audio').evaluate((el:HTMLAudioElement)=>el.currentTime)).toBeGreaterThan(Number(at)+1.95);
    await button('停止').click();
  };
  await item('口语练习.wav').dblclick();await audition('5.6');
  await recorder.getByLabel('播放位置').fill('5.6');await button('编辑(E)').click();await button('删除当前位置以前的内容(B)').click();
  await expect(recorder.getByLabel('播放位置')).toHaveAttribute('max',/^31\.7/);
  await button('编辑(E)').click();await button('撤销(U)　Ctrl+Z').click();
  await expect(recorder.getByLabel('播放位置')).toHaveAttribute('max',/^37\.3/);
  await page.locator('.xp-window[data-app="sound-recorder"]').getByRole('button',{name:'关闭',exact:true}).click();
  await item('未命名.wav').dblclick();await button('效果(S)').click();await button('减速(按 50%)(D)').click();
  await expect(recorder.getByLabel('播放位置')).toHaveAttribute('max',/^13\.6/);await audition('4.2');
  await page.locator('.xp-window[data-app="sound-recorder"]').getByRole('button',{name:'最小化',exact:true}).click();
  await page.locator('.task-button').filter({hasText:'大勇'}).click();
  await chat.getByRole('button',{name:'常用语'}).click();await expect(chat.locator('[data-quick-reply="cough-date"]')).toHaveCount(0);
  await chat.locator('[data-quick-reply="cough-matched"]').click();await input.press('Enter');await step(page,15500);
  await expect(chat.locator('.oo-history')).toContainText('右键属性里有');
  await page.locator('.task-button').filter({hasText:'英语录音'}).click();
  await item('未命名.wav').click({button:'right'});await page.getByRole('button',{name:'属性(R)',exact:true}).last().click();
  await expect(page.locator('.properties-dialog')).toContainText('22:21:00');
  await page.locator('.properties-dialog').getByRole('button',{name:'确定'}).click();
  await page.locator('.task-button').filter({hasText:'大勇'}).click();
  await chat.getByRole('button',{name:'常用语'}).click();await chat.locator('[data-quick-reply="cough-date"]').click();await input.press('Enter');await step(page,9000);
  await expect(chat.locator('.oo-history')).toContainText('两份都留着');
});

test.describe('the face in the video', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeEach(({ page }) => { page.setDefaultTimeout(5000); });
  test.setTimeout(65000);
  test('a witnessed freeze leaves a real, deletable picture and an independent message', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const chat = await getInvite(page);
    await page.screenshot({ path: 'artifacts/ch1-r19/invitation.png' });
    await chat.getByRole('button', { name: '接受视频邀请' }).click();
    const self = chat.locator('.oo-camera-self canvas');
    await expect(self).toHaveAttribute('data-frame', /idle-/);
    await step(page, 4300);
    await page.screenshot({ path: 'artifacts/ch1-r19/call.png' });
    await chat.getByLabel('聊天输入区').fill('看得见');
    await step(page, 420);
    await expect(self).toHaveAttribute('data-frame', /down-/);
    await chat.getByLabel('聊天输入区').press('Enter');
    await step(page, 6200);
    await page.screenshot({ path: 'artifacts/ch1-r19/door.png' });
    await step(page, 6500);
    await expect(self).toHaveAttribute('data-frame', /smile-/);
    await expect(chat).toContainText('你笑什么');
    await page.screenshot({ path: 'artifacts/ch1-r19/smile.png' });
    const box = chat.getByLabel('聊天输入区');
    await box.fill('我'); await step(page, 250); await box.fill('我没'); await step(page, 350);
    await expect(self).toHaveAttribute('data-frame', /smile-/);
    await box.press('Backspace'); await step(page, 1300);
    await expect(self).toHaveAttribute('data-frame', /delayed-/);
    await expect(box).toHaveValue('我');
    await expect(chat.locator('[data-live-message] p').filter({hasText:/^我$/})).toHaveCount(0);
    await step(page, 8800);
    await box.fill('我没笑啊'); await box.press('Enter');
    await step(page, 10800);
    await expect(chat).toContainText('你刚刚不是笑了么');
    await expect(chat).toContainText('你什么时候学会盲打的');
    await expect(chat).toContainText('刚才一直显示你在输入');
    await expect(chat).not.toContainText('小窗放大');
    await chat.getByRole('button', { name: '放大', exact: true }).click();
    await step(page, 1300);
    await expect(self).toHaveAttribute('data-frame', /idle-/);
    await page.screenshot({ path: 'artifacts/ch1-r19/verify.png' });
    await step(page, 6700);
    await expect(self).toHaveAttribute('data-frame', 'still-0');
    await expect(chat).toContainText('视频截图.jpg');
    await page.screenshot({ path: 'artifacts/ch1-r19/freeze.png' });
    await chat.getByRole('button', { name: '挂断', exact: true }).click();
    await chat.getByRole('button', { name: '接收', exact: true }).click();
    await chat.getByRole('button', { name: '打开图片' }).click();
    const viewer = page.locator('[data-app="image-viewer"]');
    await expect(viewer).toContainText('视频截图.jpg');
    await expect.poll(() => viewer.locator('img').evaluateAll(images => images.some(i => (i as HTMLImageElement).naturalWidth === 480))).toBe(true);
    await page.screenshot({ path: 'artifacts/ch1-r19/evidence.png' });
    await viewer.getByRole('button', { name: '关闭', exact: true }).click();
    await step(page, 15000);
    await expect(chat).toContainText('我在路口等你');
    await page.locator('[data-desktop-id="documents"]').dblclick();
    const explorer = page.locator('[data-app="explorer"]').last();
    await explorer.locator('.file-entry').filter({ hasText: '我的图片' }).dblclick();
    await explorer.locator('.file-entry').filter({ hasText: '视频截图.jpg' }).click({ button: 'right' });
    await page.getByText(/^删除\(D\)$/).last().click();
    await page.getByRole('button', { name: '是(Y)', exact: true }).click();
    await expect(chat).toContainText('文件已被移动或删除');
    await explorer.getByRole('button', { name: '关闭', exact: true }).click();
    await startPreview(page);
    await step(page, 16000);
    await expect(chat.locator('.oo-camera')).toHaveAttribute('data-phase', 'return');
    await expect(chat.locator('[data-live-message$=":snapshot"]')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('declining is final, and private testing cannot give the friend an image', async ({ page }) => {
    const chat = await getInvite(page);
    await chat.getByRole('button', { name: '拒绝' }).click();
    await step(page, 2000);
    await expect(chat).toContainText('那就打字');
    await startPreview(page);
    await step(page, 6000);
    await page.locator('[data-app="oo"]').filter({ has: chat }).locator('.win-btn-min').click();
    await step(page, 22000);
    await expect(chat.locator('.oo-camera')).toHaveAttribute('data-phase', 'normal');
    await page.locator('.task-button').filter({ hasText: /大勇/ }).click();
    await step(page, 3600);
    await expect(chat.locator('.oo-camera')).toHaveAttribute('data-phase', 'smile');
    await page.keyboard.press('Escape');
    await page.getByRole('checkbox', { name: /降低惊吓强度/ }).check();
    await page.getByRole('button', { name: '返回标题' }).click();
    await page.getByRole('button', { name: '继续游戏' }).click();
    await expect(chat.locator('.oo-camera-self canvas')).toHaveAttribute('data-frame', /smile-/);
    await step(page, 12000);
    await expect(chat.locator('.oo-camera')).toHaveAttribute('data-phase', 'frozen');
    await chat.getByRole('button', { name: '关闭预览' }).click();
    await step(page, 20000);
    await expect(chat).not.toContainText('你笑什么');
    await expect(chat).not.toContainText('视频截图.jpg');
    await expect(chat.locator('.oo-camera-accept')).toHaveCount(0);
  });

  test('closing or disconnecting during inspection cancels the contact', async ({ page }) => {
    const chat = await getInvite(page);
    await chat.getByRole('button', { name: '接受视频邀请' }).click();
    const self = chat.locator('.oo-camera-self canvas');
    await expect(self).toHaveAttribute('data-frame', /idle-/);
    await step(page, 17800);
    await chat.getByRole('button', { name: '放大', exact: true }).click();
    await step(page, 1100);
    await page.locator('.tray-status').click();
    await page.locator('[data-app="broadband"]').getByRole('button', { name: '断开(D)', exact: true }).click();
    await step(page, 20000);
    await expect(chat.locator('.oo-camera')).toHaveCount(0);
    await expect(chat).not.toContainText('视频截图.jpg');
    await expect(chat).toContainText('视频聊天已结束');
  });
});
