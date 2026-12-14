import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import type { ComputerSnapshot } from '../../src/engine/computerTypes';

const evidenceDir = 'artifacts/xp-computer-verification';
const openingCueId = 'ch1-life-v1:class-opening:teacher';
const openingText = '准考证和身份证放一起，别早上出门前再找。明天要考试，今晚都早点休息。';
const playerText = '大勇，明天考完再联系。这是玩家自己输入的消息。';
test.setTimeout(90_000);
test.use({ viewport: { width: 1024, height: 768 } });

type SoundEvidence = { id: string; bus: string; duration: number; samples: number; sampleRate: number; peak: number; progressAtStart: number; progressNow?: number };
const browserModules = new WeakMap<Page, Map<string, string>>();
function observeBrowserModules(page: Page) {
  if (browserModules.has(page)) return;
  const urls = new Map<string, string>();
  browserModules.set(page, urls);
  page.on('response', response => {
    const url = response.url();
    const pathname = new URL(url).pathname;
    if (pathname.startsWith('/src/')) urls.set(pathname, url);
  });
}
async function loadedModuleUrl(page: Page, suffix: string) {
  // Playwright's virtual performance API can erase resource timing entries;
  // retain actual response URLs so HMR query strings share the App singleton.
  const actual = browserModules.get(page)?.get(suffix);
  if (actual) return actual;
  return page.evaluate(suffix => performance.getEntriesByType('resource').map(entry => entry.name).reverse().find(url => new URL(url).pathname.endsWith(suffix)) ?? new URL(suffix, location.origin).href, suffix);
}
async function moduleUrl(page: Page, name: string) {
  return loadedModuleUrl(page, '/src/engine/' + name + '.ts');
}
async function computer(page: Page): Promise<ComputerSnapshot> {
  const url = await moduleUrl(page, 'computerStore');
  return page.evaluate(async url => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<typeof import('../../src/engine/computerStore')>;
    return (await load(url)).useComputerStore.getState().snapshot();
  }, url);
}
async function events(page: Page) {
  const url = await loadedModuleUrl(page, '/src/chapters/ch01/sessionStore.ts');
  return page.evaluate(async url => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<typeof import('../../src/chapters/ch01/sessionStore')>;
    const state = (await load(url)).useCh1Session.getState();
    return { events: state.events, diaryReplyPhase: state.diaryReplyPhase, finalLinePhase: state.finalLinePhase, gameTimeMs: state.gameTimeMs };
  }, url);
}
async function savedComputer(page: Page) {
  const url = await moduleUrl(page, 'sessionSaveService');
  return page.evaluate(async url => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<typeof import('../../src/engine/sessionSaveService')>;
    return (await (await load(url)).loadSessionSnapshot())?.computer ?? null;
  }, url);
}
async function installAudioObserver(page: Page) {
  const url = await moduleUrl(page, 'audioEngine');
  await page.evaluate(async url => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<typeof import('../../src/engine/audioEngine')>;
    const { audioEngine } = await load(url);
    const host = window as typeof window & { __xpSoundEvidence?: SoundEvidence[] };
    if (host.__xpSoundEvidence) return;
    host.__xpSoundEvidence = [];
    const actualPlay = audioEngine.play.bind(audioEngine);
    // This observer delegates to the actual AudioEngine and retains real decoding,
    // source.start(), output routing and timing. It does not mock an audible cue.
    audioEngine.play = async (...args: Parameters<typeof actualPlay>) => {
      await actualPlay(...args);
      if (!args[0].startsWith('xp.period.')) return;
      const pcm = args[1].getChannelData(0);
      let peak = 0;
      for (let index = 0; index < pcm.length; index += Math.max(1, Math.floor(pcm.length / 4096))) peak = Math.max(peak, Math.abs(pcm[index]));
      host.__xpSoundEvidence!.push({ id: args[0], bus: args[2], duration: args[1].duration, samples: args[1].length, sampleRate: args[1].sampleRate, peak, progressAtStart: audioEngine.getCurrentTime(args[0]) });
    };
  }, url);
}
async function sounds(page: Page, prefix = 'xp.period.qqMessage.') {
  const url = await moduleUrl(page, 'audioEngine');
  return page.evaluate(async ({ url, prefix }) => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<typeof import('../../src/engine/audioEngine')>;
    const { audioEngine } = await load(url);
    return ((window as typeof window & { __xpSoundEvidence?: SoundEvidence[] }).__xpSoundEvidence ?? []).filter(item => item.id.startsWith(prefix)).map(item => ({ ...item, progressNow: audioEngine.getCurrentTime(item.id) }));
  }, { url, prefix });
}
async function record(page: Page, info: TestInfo, name: string, data: unknown) {
  await mkdir(evidenceDir, { recursive: true });
  const json = JSON.stringify(data, null, 2);
  await writeFile(evidenceDir + '/' + name + '.json', json);
  await info.attach(name, { body: json, contentType: 'application/json' });
  const path = evidenceDir + '/' + name + '.png';
  await page.screenshot({ path });
  await info.attach(name + '-screen', { path, contentType: 'image/png' });
}
async function startDesktop(page: Page) {
  observeBrowserModules(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: '开始游戏', exact: true })).toBeVisible();
  await installAudioObserver(page);
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await expect(page.locator('.start-button')).toBeEnabled();
}
async function openBroadband(page: Page) {
  await page.locator('.tray-status').click();
  const window = page.locator('.xp-window[data-app="broadband"]');
  await expect(window).toBeVisible();
  return window;
}
async function connectSaved(page: Page) {
  const window = await openBroadband(page);
  await expect(window.getByRole('textbox', { name: '用户名', exact: true })).toHaveValue('cm2008@adsl');
  await window.getByRole('button', { name: '连接(C)', exact: true }).click();
  await expect(page.locator('.tray-status')).toHaveAttribute('title', /已连接/, { timeout: 7000 });
  await expect(window).toHaveCount(0);
}
async function openOo(page: Page) {
  await page.locator('.desktop-icon').filter({ hasText: /^QQ$/ }).dblclick();
  const login = page.locator('.xp-window[data-app="oo-login"]');
  await expect(login).toBeVisible();
  return login;
}
async function signInOo(page: Page) {
  const login = await openOo(page);
  await login.getByRole('textbox', { name: 'QQ帐号', exact: true }).fill('85306172');
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  const main = page.locator('.oo-main-panel');
  await expect(main).toBeVisible({ timeout: 7000 });
  await expect(main.locator('[data-oo-conversation="akai"]')).toBeVisible();
  return main;
}
async function openAndRead(page: Page) {
  await expect(page.locator('.oo-tray')).toHaveClass(/unread/, { timeout: 5000 });
  await page.locator('.oo-tray').dblclick();
  const chat = page.locator('.oo-conversation[data-conversation-id="class-3"]');
  await expect(chat).toBeVisible();
  await expect(chat.locator(`[data-live-message="${openingCueId}"] p`)).toHaveText(openingText);
  await expect(page.locator('.oo-tray')).not.toHaveClass(/unread/);
  return chat;
}
async function signOutViaTray(page: Page) {
  await page.locator('.oo-tray').click({ button: 'right' });
  await page.locator('.oo-tray-menu').getByRole('button', { name: '注销', exact: true }).click();
  await expect(page.locator('.oo-client-login')).toBeVisible();
}
async function openDiary(page: Page) {
  await page.locator('.start-button').click();
  await page.locator('.start-left-col > button').filter({ hasText: '记事本' }).click();
  const note = page.locator('.xp-window[data-app="notepad"]').filter({ hasText: '随便写写.txt' });
  await expect(note.locator('textarea')).toBeVisible();
  return note;
}

test('boots through BIOS and XP user login before exposing the ordinary desktop', async ({ page }, info) => {
  observeBrowserModules(page);
  await page.goto('/');
  await installAudioObserver(page);
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  await expect(page.locator('.xp-bios')).toBeVisible();
  await expect(page.locator('.desktop-surface')).toHaveAttribute('inert', '');
  await expect(page.locator('.xp-boot-screen')).toBeVisible({ timeout: 2500 });
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 7000 });
  expect((await computer(page)).phase).toBe('users');
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await expect(page.locator('.xp-logon-message')).toHaveText('欢迎使用');
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator('.task-button')).toHaveCount(0);
  await expect(page.locator('.xp-window:visible')).toHaveCount(0);
  expect((await computer(page)).network.phase).toBe('disconnected');
  await expect.poll(async () => (await sounds(page, 'xp.period.startup.')).length).toBe(1);
  await record(page, info, 'boot-login', { computer: await computer(page), startupSound: await sounds(page, 'xp.period.startup.'), events: await events(page) });
});

test('cancels broadband authentication, reports 691 and connects with its untouched saved password', async ({ page }, info) => {
  await startDesktop(page);
  let window = await openBroadband(page);
  await expect(window.getByLabel('密码', { exact: true })).not.toHaveValue('');
  await window.getByRole('button', { name: '连接(C)', exact: true }).click();
  await expect(window.getByRole('status')).toContainText('正在连接');
  await window.getByRole('button', { name: '取消', exact: true }).click();
  await page.waitForTimeout(2400);
  expect((await computer(page)).network.phase).toBe('disconnected');
  expect((await events(page)).events.filter(event => event.type === 'network.connected')).toHaveLength(0);
  if (await window.count()) await window.getByRole('button', { name: '关闭', exact: true }).click();

  window = await openBroadband(page);
  await window.getByLabel('密码', { exact: true }).fill('wrong-local-password');
  await window.getByRole('button', { name: '连接(C)', exact: true }).click();
  await expect(window.getByRole('alert')).toContainText('691', { timeout: 5000 });
  await window.getByRole('button', { name: '关闭', exact: true }).click();
  await connectSaved(page);
  await record(page, info, 'broadband-cancel-691-saved', { computer: await computer(page), events: await events(page) });
});

test('rejects an explicitly cleared saved broadband password and rolls back cancelled properties', async ({ page }, info) => {
  await startDesktop(page);
  const window = await openBroadband(page);
  await window.getByRole('button', { name: '属性(O)', exact: true }).click();
  const properties = page.locator('.xp-window[data-app="connection-properties"]');
  await properties.getByRole('tab', { name: '选项', exact: true }).click();
  await properties.getByRole('checkbox', { name: /为下面用户保存用户名和密码/ }).uncheck();
  await properties.getByRole('radio', { name: /只是我/ }).check();
  await properties.getByRole('button', { name: '取消', exact: true }).click();
  expect((await computer(page)).network.credentials).toMatchObject({ passwordSaved: true, saveCredentials: true, scope: 'all-users' });
  await window.getByLabel('密码', { exact: true }).fill('');
  await window.getByRole('button', { name: '连接(C)', exact: true }).click();
  await expect(window.getByRole('alert')).toContainText('691', { timeout: 5000 });
  await record(page, info, 'broadband-empty-and-properties-cancel', { computer: await computer(page), events: await events(page) });
});

test('reports QQ credentials and network errors and cancels login without a later notification', async ({ page }, info) => {
  await startDesktop(page);
  let login = await openOo(page);
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await expect(login.getByRole('alertdialog', { name: 'QQ登录提示', exact: true })).toContainText('网络设置', { timeout: 5000 });
  await login.getByRole('alertdialog').getByRole('button', { name: '确定', exact: true }).click();
  await login.getByRole('button', { name: '关闭', exact: true }).click();
  await connectSaved(page);

  login = await openOo(page);
  await login.getByLabel('QQ密码', { exact: true }).fill('wrong-local-password');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await expect(login.getByRole('alertdialog')).toContainText('帐号或密码不正确', { timeout: 5000 });
  await login.getByRole('alertdialog').getByRole('button', { name: '确定', exact: true }).click();
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await login.getByRole('button', { name: '取消登录', exact: true }).click();
  await page.waitForTimeout(3200);
  await expect(login.locator('.oo-client-login')).toBeVisible();
  expect((await computer(page)).oo).toMatchObject({ phase: 'signed-out', offlineMessageDelivered: false, unread: 0, messages: [] });
  expect(await sounds(page)).toHaveLength(0);
  await record(page, info, 'oo-errors-and-cancel', { computer: await computer(page), sounds: await sounds(page), events: await events(page) });
});

test('delivers one real message cue, reads by tray double click and sends player text without automatic replies', async ({ page }, info) => {
  await startDesktop(page);
  await connectSaved(page);
  await signInOo(page);
  await expect(page.locator('.oo-tray')).toHaveClass(/unread/, { timeout: 5000 });
  await expect.poll(async () => (await sounds(page)).length, { intervals: [25, 50, 100] }).toBe(1);
  const started = (await sounds(page))[0];
  expect(started.duration).toBeGreaterThan(0.5);
  expect(started.samples).toBeGreaterThan(1000);
  expect(started.peak).toBeGreaterThan(0.01);
  await expect.poll(async () => (await sounds(page))[0]?.progressNow ?? 0, { intervals: [20, 40, 80], timeout: 600 }).toBeGreaterThan(0);
  const progress = await sounds(page);
  const animation = await page.locator('.oo-tray > .xp-icon').evaluate(element => getComputedStyle(element).animationName);
  expect(animation).not.toBe('none');
  await record(page, info, 'oo-unread-real-audio', { started, progress, animation, computer: await computer(page) });
  const chat = await openAndRead(page);
  await chat.getByRole('textbox', { name: '聊天输入区', exact: true }).fill(playerText);
  await chat.getByRole('button', { name: '发送(S)', exact: true }).click();
  await expect(chat.locator('.oo-live-message.self p')).toHaveText(playerText);
  await expect(chat.locator('.oo-delivery.sent')).toContainText('消息已发送');
  await page.waitForTimeout(1500);
  expect((await computer(page)).oo.messages.filter(message => message.id === openingCueId)).toHaveLength(1);
  await expect(chat.getByRole('textbox', { name: '聊天输入区', exact: true })).toHaveValue('');

  const connection = await openBroadband(page);
  await connection.getByRole('button', { name: '断开(D)', exact: true }).click();
  expect((await computer(page)).oo.phase).toBe('disconnected');
  await expect(page.locator('.oo-chat-connection')).toContainText('网络连接已断开');
  await connection.getByRole('button', { name: '连接(C)', exact: true }).click();
  await expect(page.locator('.tray-status')).toHaveAttribute('title', /已连接/, { timeout: 7000 });
  await signOutViaTray(page);
  const login = page.locator('.oo-client-login');
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await expect(page.locator('.oo-main-panel')).toBeVisible({ timeout: 7000 });
  await page.waitForTimeout(1300);
  const state = await computer(page);
  expect(state.oo.messages.filter(message => message.id === openingCueId)).toHaveLength(1);
  expect(state.oo.messages.filter(message => message.sender === 'self')).toHaveLength(1);
  await record(page, info, 'oo-read-send-disconnect-relogin', { computer: state, sounds: await sounds(page), events: await events(page) });
});

test('restores the pending opening delivery after reloading just after QQ login', async ({ page }, info) => {
  await startDesktop(page);
  await page.clock.install();
  await connectSaved(page);
  await signInOo(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '游戏菜单', exact: true })).toBeVisible();
  expect((await computer(page)).oo.story?.firedCueIds ?? []).toEqual([]);
  await page.clock.runFor(2000);
  await expect.poll(async () => (await savedComputer(page))?.oo.phase).toBe('online');
  expect((await savedComputer(page))?.oo.story?.firedCueIds ?? []).toEqual([]);
  await page.reload();
  await expect(page.getByRole('button', { name: '继续游戏', exact: true })).toBeVisible();
  await installAudioObserver(page);
  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await expect(page.locator('.oo-tray')).toHaveClass(/unread/, { timeout: 5000 });
  await expect.poll(async () => (await sounds(page)).length).toBeGreaterThanOrEqual(1);
  await openAndRead(page);
  expect((await computer(page)).oo.messages.filter(message => message.id === openingCueId)).toHaveLength(1);
  await record(page, info, 'oo-reload-before-delivery', { computer: await computer(page), sounds: await sounds(page), events: await events(page) });
});

for (const action of ['注销', '退出'] as const) {
  test(`settles a pending player send when QQ ${action} cancels its delivery`, async ({ page }, info) => {
    await startDesktop(page);
    await connectSaved(page);
    await signInOo(page);
    const chat = await openAndRead(page);
    await page.clock.install();
    await page.clock.pauseAt(new Date());
    await chat.getByRole('textbox', { name: '聊天输入区', exact: true }).fill('发送中关闭 QQ 的真实玩家消息');
    await chat.getByRole('button', { name: '发送(S)', exact: true }).click();
    expect((await computer(page)).oo.messages.find(message => message.sender === 'self')?.delivery).toBe('pending');
    await page.locator('.oo-tray').click({ button: 'right' });
    await page.locator('.oo-tray-menu').getByRole('button', { name: action, exact: true }).click();
    await page.clock.runFor(5000);
    const state = await computer(page);
    expect(state.oo.phase).toBe(action === '注销' ? 'signed-out' : 'stopped');
    expect(state.oo.messages.find(message => message.sender === 'self')?.delivery).toBe('failed');
    expect((await events(page)).events.filter(event => event.type === 'oo.message_sent')).toHaveLength(0);
    await record(page, info, action === '注销' ? 'oo-pending-signout' : 'oo-pending-exit', { computer: state, events: await events(page) });
  });
}

test('freezes an in-progress broadband login while the game menu is paused', async ({ page }, info) => {
  // Install before the App creates its monotonic GameClock; installing later
  // resets performance.now() and would invalidate its existing clock origin.
  await page.clock.install();
  await startDesktop(page);
  await page.clock.pauseAt(new Date());
  const connection = await openBroadband(page);
  await connection.getByRole('button', { name: '连接(C)', exact: true }).click();
  await page.clock.runFor(300);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '游戏菜单', exact: true })).toBeVisible();
  await page.clock.runFor(300); // Flush the host's 250ms display tick while frozen.
  const before = await events(page);
  await page.clock.runFor(60_000);
  expect((await computer(page)).network.phase).toBe('dialing');
  expect((await events(page)).gameTimeMs).toBe(before.gameTimeMs);
  await page.keyboard.press('Escape');
  await page.clock.runFor(1799);
  expect((await computer(page)).network.phase).toBe('registering');
  // Browser performance timestamps have fractional precision; allow one frame
  // after the logical deadline while retaining the pre-deadline assertion above.
  await page.clock.runFor(50);
  expect((await computer(page)).network.phase).toBe('connected');
  await record(page, info, 'paused-authentication-no-catchup', { before, after: await events(page), computer: await computer(page) });
});

test('rejects an explicitly cleared remembered QQ password', async ({ page }, info) => {
  await startDesktop(page);
  await connectSaved(page);
  const window = await openOo(page);
  await window.getByRole('checkbox', { name: '记住密码', exact: true }).check();
  await window.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await window.getByRole('button', { name: '登录(L)', exact: true }).click();
  await expect(page.locator('.oo-main-panel')).toBeVisible({ timeout: 7000 });
  await signOutViaTray(page);
  const login = page.locator('.oo-client-login');
  await expect(login.getByLabel('QQ密码', { exact: true })).not.toHaveValue('');
  await login.getByLabel('QQ密码', { exact: true }).fill('');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await expect(login.getByRole('alertdialog')).toContainText('帐号或密码不正确', { timeout: 5000 });
  await record(page, info, 'oo-remembered-empty-password', { computer: await computer(page), events: await events(page) });
});

test('keeps real VFS edits and the delivered marker through logoff and restart without recreating deleted files', async ({ page }, info) => {
  await startDesktop(page);
  await connectSaved(page);
  await signInOo(page);
  await openAndRead(page);
  await page.locator('.desktop-icon').filter({ hasText: '高考复习' }).dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]').filter({ hasText: '高考复习 - 资源管理器' });
  await explorer.locator('.file-entry').filter({ hasText: '考前注意事项.txt' }).dblclick();
  const note = page.locator('.xp-window[data-app="notepad"]').filter({ hasText: '考前注意事项.txt' });
  const text = '注销和重新启动以后，玩家写入的真实文件仍应保留。';
  await note.locator('textarea').fill(text);
  await note.locator('textarea').press('Control+s');
  await expect(note.locator('.window-titlebar strong')).not.toContainText('*');
  await note.getByRole('button', { name: '关闭', exact: true }).click();
  const removed = explorer.locator('.file-entry').filter({ hasText: '数学错题.txt' });
  await removed.click({ button: 'right' });
  await explorer.locator('.context-menu').getByRole('button', { name: '删除(D)', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: '是(Y)', exact: true }).click();
  await expect(removed).toHaveCount(0);

  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '注销', exact: true }).click();
  await page.getByRole('dialog', { name: '注销 Windows', exact: true }).getByRole('button', { name: '取消', exact: true }).click();
  await expect(explorer).toBeVisible();
  expect((await computer(page)).phase).toBe('desktop');
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '注销', exact: true }).click();
  await page.getByRole('dialog', { name: '注销 Windows', exact: true }).getByRole('button', { name: '注销(L)', exact: true }).click();
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 7000 });
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 7000 });
  expect((await computer(page)).network.phase).toBe('disconnected');
  expect((await computer(page)).oo.story?.firedCueIds).toContain('class-opening');
  await page.locator('.desktop-icon').filter({ hasText: '高考复习' }).dblclick();
  await expect(explorer.locator('.file-entry').filter({ hasText: '数学错题.txt' })).toHaveCount(0);
  await explorer.locator('.file-entry').filter({ hasText: '考前注意事项.txt' }).dblclick();
  await expect(note.locator('textarea')).toHaveValue(text);
  await note.getByRole('button', { name: '关闭', exact: true }).click();

  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '关闭计算机', exact: true }).click();
  await page.getByRole('dialog', { name: '关闭计算机', exact: true }).getByRole('button', { name: '重新启动', exact: true }).click();
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 7000 });
  await page.locator('.desktop-icon').filter({ hasText: '高考复习' }).dblclick();
  await expect(explorer.locator('.file-entry').filter({ hasText: '数学错题.txt' })).toHaveCount(0);
  await explorer.locator('.file-entry').filter({ hasText: '考前注意事项.txt' }).dblclick();
  await expect(note.locator('textarea')).toHaveValue(text);
  await connectSaved(page);
  await signInOo(page);
  await page.waitForTimeout(1300);
  expect((await computer(page)).oo.messages.filter(message => message.id === openingCueId)).toHaveLength(1);
  await record(page, info, 'logoff-restart-vfs-continuity', { computer: await computer(page), sounds: await sounds(page), events: await events(page) });
});

test('opens real Run, task manager, control panel and cancellable display settings', async ({ page }, info) => {
  await startDesktop(page);
  const openRun = async () => {
    await page.locator('.start-button').click();
    await page.locator('.start-menu').getByRole('button', { name: '运行(R)…', exact: true }).click();
    return page.getByRole('dialog', { name: '运行', exact: true });
  };
  let run = await openRun();
  await run.getByRole('combobox', { name: '打开(O):', exact: true }).fill('guest-command-does-not-exist.exe');
  await run.getByRole('button', { name: '确定', exact: true }).click();
  await expect(run.getByRole('alert')).toContainText('Windows 找不到文件');
  await run.getByRole('button', { name: '取消', exact: true }).click();
  await expect(run).toHaveCount(0);
  run = await openRun();
  await run.getByRole('combobox', { name: '打开(O):', exact: true }).fill('notepad.exe');
  await run.getByRole('button', { name: '确定', exact: true }).click();
  const note = page.locator('.xp-window[data-app="notepad"]').filter({ hasText: '无标题 - 记事本' });
  await expect(note.locator('textarea')).toBeVisible();
  await page.locator('.taskbar').click({ button: 'right', position: { x: 800, y: 10 } });
  await page.locator('.taskbar-context-menu').getByRole('button', { name: '任务管理器(K)', exact: true }).click();
  const manager = page.locator('.xp-window[data-app="task-manager"]');
  await expect(manager.getByRole('option').filter({ hasText: '无标题 - 记事本' })).toBeVisible();
  await manager.getByRole('tab', { name: '进程', exact: true }).click();
  await expect(manager.getByRole('option').filter({ hasText: 'notepad.exe' }).first()).toBeVisible();
  await manager.getByRole('tab', { name: '性能', exact: true }).click();
  await expect(manager.getByRole('img', { name: /^CPU 使用记录/ })).toBeVisible();
  await manager.getByRole('button', { name: '关闭', exact: true }).click();
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '控制面板', exact: true }).click();
  const panel = page.locator('.xp-control-panel');
  await panel.getByRole('button', { name: '外观和主题', exact: true }).click();
  await panel.getByRole('button', { name: '更改桌面背景', exact: true }).click();
  const display = page.locator('.xp-display-properties');
  await display.getByLabel('背景(B):', { exact: true }).selectOption('teal');
  await display.getByRole('checkbox', { name: '显示桌面图标(D)', exact: true }).uncheck();
  await display.getByRole('button', { name: '取消', exact: true }).click();
  expect((await computer(page)).display).toMatchObject({ background: 'bliss', showDesktopIcons: true });
  await record(page, info, 'xp-system-tools', { computer: await computer(page), events: await events(page) });
});


test('uses the window system menu and cancels keyboard movement without pausing the desktop', async ({ page }, info) => {
  await startDesktop(page);
  const note = await openDiary(page);
  const before = await note.boundingBox();
  expect(before).not.toBeNull();
  await note.getByRole('button', { name: '窗口系统菜单', exact: true }).click();
  const menu = note.getByRole('menu', { name: /窗口系统菜单$/ });
  await expect(menu.getByRole('menuitem', { name: '还原(R)', exact: true })).toBeDisabled();
  await menu.getByRole('menuitem', { name: '最大化(X)', exact: true }).click();
  await expect(note).toHaveClass(/maximized/);
  await page.keyboard.press('Alt+Space');
  await menu.getByRole('menuitem', { name: '还原(R)', exact: true }).click();
  await expect(note).not.toHaveClass(/maximized/);
  await page.keyboard.press('Alt+Space');
  await menu.getByRole('menuitem', { name: '移动(M)', exact: true }).click();
  await page.keyboard.press('ArrowRight');
  const moved = await note.boundingBox();
  expect(moved!.x).toBeCloseTo(before!.x + 8, 0);
  await page.keyboard.press('Escape');
  const after = await note.boundingBox();
  expect(after!.x).toBeCloseTo(before!.x, 0);
  expect(after!.y).toBeCloseTo(before!.y, 0);
  await expect(page.getByRole('dialog', { name: '游戏菜单', exact: true })).toHaveCount(0);
  await page.locator('.desktop-surface').click({ button: 'right', position: { x: 900, y: 680 } });
  const desktopMenu = page.locator('.desktop-context-menu');
  await expect(desktopMenu.getByRole('button', { name: '刷新(E)', exact: true })).toBeVisible();
  await desktopMenu.getByRole('button', { name: '属性(R)', exact: true }).click();
  await expect(page.locator('.xp-display-properties')).toBeVisible();
  await page.locator('.xp-display-properties').getByRole('button', { name: '取消', exact: true }).click();
  await record(page, info, 'xp-window-and-desktop-menus', { before, moved, after, computer: await computer(page) });
});

test('preserves the actual once-only diary reply and its saved file through logoff and restart', async ({ page }, info) => {
  await page.clock.install();
  await startDesktop(page);
  const diary = await openDiary(page);
  await page.clock.runFor(8500);
  await expect(diary.locator('textarea')).toHaveValue(/睡吧，交给我。$/);
  const savedText = await diary.locator('textarea').inputValue();
  await diary.locator('textarea').press('Control+s');
  await expect(diary.locator('.window-titlebar strong')).not.toContainText('*');
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '注销', exact: true }).click();
  await page.getByRole('dialog', { name: '注销 Windows', exact: true }).getByRole('button', { name: '注销(L)', exact: true }).click();
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 7000 });
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 7000 });
  const reopenDiary = async () => {
    await page.locator('.start-button').click();
    await page.locator('.start-left-col > button').filter({ hasText: '记事本' }).click();
    await expect(diary.locator('textarea')).toHaveValue(savedText);
    await page.clock.runFor(9000);
    await expect(diary.locator('textarea')).toHaveValue(savedText);
    expect((await events(page)).events.filter(event => event.type === 'notepad.auto_reply')).toHaveLength(1);
  };
  await reopenDiary();
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '关闭计算机', exact: true }).click();
  await page.getByRole('dialog', { name: '关闭计算机', exact: true }).getByRole('button', { name: '重新启动', exact: true }).click();
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 7000 });
  await reopenDiary();
  expect((await events(page)).diaryReplyPhase).toBe('completed');
  await record(page, info, 'diary-once-through-logoff-restart', { text: await diary.locator('textarea').inputValue(), events: await events(page), computer: await computer(page) });
});

test('flushes the latest unsaved notepad draft before returning to title and continuing', async ({ page }, info) => {
  await page.clock.install();
  await startDesktop(page);
  // Keep the 400ms autosave debounce from firing; the title action must flush.
  await page.clock.pauseAt(new Date());
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '运行(R)…', exact: true }).click();
  const run = page.getByRole('dialog', { name: '运行', exact: true });
  await run.getByRole('combobox', { name: '打开(O):', exact: true }).fill('notepad.exe');
  await run.getByRole('button', { name: '确定', exact: true }).click();
  const note = page.locator('.xp-window[data-app="notepad"]').filter({ hasText: '无标题 - 记事本' });
  await expect(note.locator('textarea')).toBeVisible();
  const bounds = await note.boundingBox();
  const draft = '即时返回标题仍应保留的未保存草稿：' + info.testId;
  await note.locator('textarea').fill(draft);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: '游戏菜单', exact: true }).getByRole('button', { name: '返回标题', exact: true }).click();
  await expect(page.getByRole('button', { name: '继续游戏', exact: true })).toBeVisible();

  const url = await moduleUrl(page, 'sessionSaveService');
  const snapshot = await page.evaluate(async url => {
    const load = new Function('url', 'return import(url)') as (url: string) => Promise<typeof import('../../src/engine/sessionSaveService')>;
    const saved = await (await load(url)).loadSessionSnapshot();
    return saved && { windows: saved.windows, buffers: saved.buffers, dirtyDocuments: saved.dirtyDocuments };
  }, url);
  const savedWindow = snapshot?.windows.find(window => window.appId === 'notepad');
  expect(savedWindow?.dirty).toBe(true);
  expect(savedWindow?.documentId).toBeTruthy();
  const documentId = savedWindow!.documentId!;
  expect(snapshot!.buffers[documentId]).toBe(draft);
  expect(snapshot!.dirtyDocuments[documentId]).toBe(true);

  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await expect(page.locator('.vfs-loading')).toBeHidden();
  await expect(note.locator('textarea')).toHaveValue(draft);
  await expect(note.locator('.window-titlebar strong')).toHaveText('无标题 - 记事本 *');
  await expect(page.locator('.task-button')).toHaveCount(1);
  expect(await note.boundingBox()).toEqual(bounds);
  await record(page, info, 'immediate-title-continue-unsaved-draft', { draft, bounds, restoredBounds: await note.boundingBox(), snapshot });
});
