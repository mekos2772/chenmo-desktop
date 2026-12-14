import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

const evidenceDir = 'artifacts/xp-authentic-assets/browser';
const assetGroups = {
  qq: '/assets/themes/xp/qq2008/',
  luna: '/assets/themes/xp/luna-original/',
  media: '/assets/themes/xp/media-original/',
  system: '/assets/themes/xp/system-original/',
  shell: '/assets/themes/xp/shell-original/',
  startup: '/assets/themes/xp/startup-original/',
  mines: '/assets/themes/xp/mines-original/',
} as const;
type AssetGroup = keyof typeof assetGroups;
type ReviewedAsset = { runtimePath: string; sha256: string; sourcePath: string; sourceSha256: string; sourceEvidence: string; derivation: string };
type SourceContract = { status: 'reviewed'; assets: ReviewedAsset[] };
type Artwork = { selector: string; kind: string; url: string; naturalWidth?: number; naturalHeight?: number };
const fileHashes = new Map<string, Promise<string>>();
let contractPromise: Promise<SourceContract> | undefined;

test.setTimeout(90_000);
test.use({ viewport: { width: 1024, height: 768 } });

function fileHash(path: string) {
  let result = fileHashes.get(path);
  if (!result) {
    result = readFile(path).then(bytes => createHash('sha256').update(bytes).digest('hex'));
    fileHashes.set(path, result);
  }
  return result;
}
function sourceContract() {
  contractPromise ??= readFile(evidenceDir + '/source-contract.json', 'utf8').then(text => {
    const contract = JSON.parse(text) as SourceContract;
    expect(contract.status, 'Source paths and hashes must be reviewed before running the asset suite').toBe('reviewed');
    expect(contract.assets.length).toBeGreaterThan(0);
    return contract;
  });
  return contractPromise;
}

async function originalArtwork(scope: Locator, groups: AssetGroup[]) {
  const prefixes = groups.map(group => assetGroups[group]);
  await scope.evaluateAll(async (roots, prefixes) => {
    const images = new Set(roots.flatMap(root => [root, ...root.querySelectorAll('img')]).filter((element): element is HTMLImageElement => element instanceof HTMLImageElement));
    await Promise.all([...images].filter(image => image.getClientRects().length && prefixes.some(prefix => new URL(image.currentSrc || image.src).pathname.includes(prefix))).map(image => image.decode()));
  }, prefixes);
  const artwork = await scope.evaluateAll((roots, prefixes) => {
    const output: Artwork[] = [];
    const visited = new Set<Element>();
    const add = (element: Element, kind: string, url: string, dimensions?: { naturalWidth: number; naturalHeight: number }) => {
      const absolute = new URL(url, document.baseURI).href;
      if (prefixes.some(prefix => new URL(absolute).pathname.includes(prefix))) output.push({ selector: element.tagName.toLowerCase() + (element.className ? '.' + String(element.className).trim().replace(/\s+/g, '.') : ''), kind, url: absolute, ...dimensions });
    };
    for (const root of roots) {
      for (const element of [root, ...root.querySelectorAll('*')]) {
        if (visited.has(element)) continue;
        visited.add(element);
        const style = getComputedStyle(element);
        if (!element.getClientRects().length || style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
        if (element instanceof HTMLImageElement) add(element, 'img', element.currentSrc || element.src, { naturalWidth: element.naturalWidth, naturalHeight: element.naturalHeight });
        const pseudos = element instanceof HTMLInputElement && element.type === 'range' ? ['', '::before', '::after', '::-webkit-slider-thumb', '::-webkit-slider-runnable-track'] : ['', '::before', '::after'];
        for (const pseudo of pseudos) {
          const computed = getComputedStyle(element, pseudo || null);
          for (const property of ['background-image', 'border-image-source', 'mask-image']) {
            for (const match of computed.getPropertyValue(property).matchAll(/url\(["']?([^"')]+)["']?\)/g)) add(element, (pseudo || 'element') + ':' + property, match[1]);
          }
        }
      }
    }
    return output;
  }, prefixes);
  expect(artwork.length, 'The rendered surface must use original image artwork').toBeGreaterThan(0);
  return artwork;
}

async function verifyArtwork(page: Page, scope: Locator, groups: AssetGroup[]) {
  const artwork = await originalArtwork(scope, groups);
  const contract = await sourceContract();
  const verified = [];
  for (const url of [...new Set(artwork.map(item => item.url))]) {
    const runtimePath = new URL(url).pathname.split('/assets/')[1];
    expect(runtimePath).toBeTruthy();
    expect(runtimePath).not.toContain('..');
    const reviewed = contract.assets.find(asset => asset.runtimePath === runtimePath);
    expect(reviewed, 'Observed image must have an independently reviewed source: ' + runtimePath).toBeDefined();
    if (!reviewed) throw new Error('Missing source record: ' + runtimePath);
    expect(reviewed.sourceEvidence).toBeTruthy();
    expect(reviewed.derivation).toBeTruthy();
    expect(await fileHash(reviewed.sourcePath), 'Original source bytes: ' + reviewed.sourcePath).toBe(reviewed.sourceSha256);
    expect(await fileHash('public/assets/' + runtimePath), 'Reviewed runtime bytes: ' + runtimePath).toBe(reviewed.sha256);
    const decoded = await page.evaluate(async url => {
      const response = await fetch(url);
      const bytes = await response.arrayBuffer();
      const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
      const image = new Image();
      image.src = url;
      await image.decode();
      return { status: response.status, contentType: response.headers.get('content-type'), bytes: bytes.byteLength, sha256, width: image.naturalWidth, height: image.naturalHeight };
    }, url);
    expect(decoded.status).toBe(200);
    expect(decoded.contentType).not.toContain('text/html');
    expect(decoded.contentType).not.toContain('svg');
    expect(decoded.bytes).toBeGreaterThan(0);
    expect(decoded.width).toBeGreaterThan(0);
    expect(decoded.height).toBeGreaterThan(0);
    expect(decoded.sha256, 'Actual browser-loaded bytes: ' + runtimePath).toBe(reviewed.sha256);
    verified.push({ url, ...decoded, source: reviewed });
  }
  for (const image of artwork.filter(item => item.kind === 'img')) {
    expect(image.naturalWidth, 'Mounted original image must be decoded: ' + image.url).toBeGreaterThan(0);
    expect(image.naturalHeight).toBeGreaterThan(0);
  }
  return { mounted: artwork, verified };
}

async function verifyOriginalFonts(page: Page, info: TestInfo) {
  const review = JSON.parse(await readFile(evidenceDir + '/font-runtime-review.json', 'utf8')) as {
    status: string;
    manifestPath: string;
    manifestSha256: string;
    assets: (ReviewedAsset & { family: string; weight: string; style: string })[];
  };
  expect(review.status).toBe('reviewed-fonts-only');
  expect(await fileHash(review.manifestPath)).toBe(review.manifestSha256);
  expect(review.assets).toHaveLength(5);
  const verified = [];
  for (const font of review.assets) {
    expect(await fileHash(font.sourcePath)).toBe(font.sourceSha256);
    expect(await fileHash('public/assets/' + font.runtimePath)).toBe(font.sha256);
    const browser = await page.evaluate(async font => {
      const sample = font.family === 'XP SimSun' ? '我的电脑开始宋体' : 'Windows XP 2008';
      const faces = await document.fonts.load(`${font.style} ${font.weight} 12px "${font.family}"`, sample);
      await document.fonts.ready;
      const response = await fetch('/assets/' + font.runtimePath);
      const bytes = await response.arrayBuffer();
      const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
      return {
        status: response.status,
        contentType: response.headers.get('content-type'),
        bytes: bytes.byteLength,
        sha256,
        faces: faces.map(face => ({ family: face.family, weight: face.weight, style: face.style, status: face.status })),
        documentFontReady: document.fonts.status,
      };
    }, font);
    expect(browser.status).toBe(200);
    expect(browser.contentType).not.toContain('text/html');
    expect(browser.sha256).toBe(font.sha256);
    expect(browser.faces.length, 'CSS must select and decode the original font face: ' + font.runtimePath).toBeGreaterThan(0);
    for (const face of browser.faces) expect(face.status).toBe('loaded');
    expect(browser.documentFontReady).toBe('loaded');
    verified.push({ source: font, browser });
  }
  const client = await page.context().newCDPSession(page);
  const rendered = [];
  try {
    await client.send('DOM.enable');
    await client.send('CSS.enable');
    const { root } = await client.send('DOM.getDocument');
    for (const target of [
      { selector: '.tray-clock', family: /Tahoma/ },
      { selector: '.desktop-icon[data-desktop-id="computer"] .desktop-icon-label', family: /SimSun|宋体/ },
      { selector: '.xp-window[data-app="notepad"] .window-titlebar strong', family: /Trebuchet/ },
    ]) {
      await expect(page.locator(target.selector)).toBeVisible();
      const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: target.selector });
      expect(nodeId).toBeGreaterThan(0);
      const result = await client.send('CSS.getPlatformFontsForNode', { nodeId });
      const fonts = result.fonts as { familyName: string; isCustomFont: boolean; glyphCount: number }[];
      expect(fonts.some(font => font.isCustomFont && font.glyphCount > 0 && target.family.test(font.familyName)), 'Visible UI text must use the original downloaded font: ' + target.selector + ' ' + JSON.stringify(fonts)).toBe(true);
      rendered.push({ selector: target.selector, expectedFamily: target.family.source, computedFamily: await page.locator(target.selector).evaluate(element => getComputedStyle(element).fontFamily), fonts });
    }
  } finally {
    await client.detach();
  }
  await recordEvidence(page, info, 'original-font-loading', { verified, rendered });
}

async function assertQqBrand(scope: Locator) {
  const leaks = await scope.evaluateAll(roots => {
    const pattern = /(^|[^A-Za-z])OO(?=2008|[^A-Za-z]|$)|www\.oo\.com/;
    return roots.flatMap(root => {
      const findings: string[] = [];
      const visibleText = (root as HTMLElement).innerText ?? '';
      if (pattern.test(visibleText)) findings.push('visible text: ' + visibleText);
      const substitutes = visibleText.match(/[☀☆✉☺☻♧★♫≋⌨]/g);
      if (substitutes?.length) findings.push('Unicode software-art substitutes: ' + substitutes.join(' '));
      for (const element of [root, ...root.querySelectorAll('*')]) {
        if (!element.getClientRects().length || getComputedStyle(element).visibility === 'hidden') continue;
        for (const name of ['aria-label', 'title', 'alt']) {
          const value = element.getAttribute(name);
          if (value && pattern.test(value)) findings.push(name + ': ' + value);
        }
      }
      return findings;
    });
  });
  expect(leaks, 'Visible and accessible branding must use QQ').toEqual([]);
  await expect(scope.locator('svg:visible')).toHaveCount(0);
}

async function recordEvidence(page: Page, info: TestInfo, name: string, evidence: unknown) {
  await mkdir(evidenceDir, { recursive: true });
  const path = evidenceDir + '/' + name;
  const json = JSON.stringify(evidence, null, 2);
  await writeFile(path + '.json', json);
  await info.attach(name + '-resources', { body: json, contentType: 'application/json' });
  await page.screenshot({ path: path + '.png' });
  await info.attach(name + '-screen', { path: path + '.png', contentType: 'image/png' });
}

async function capture(page: Page, info: TestInfo, name: string, scope: Locator, groups: AssetGroup[], qq = false) {
  if (qq) await assertQqBrand(scope);
  const evidence = await verifyArtwork(page, scope, groups);
  await recordEvidence(page, info, name, evidence);
  return evidence;
}

async function desktop(page: Page, info?: TestInfo) {
  await page.goto('/');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  if (info) {
    await expect(page.locator('.xp-boot-screen')).toBeVisible({ timeout: 7000 });
    await capture(page, info, 'original-kernel-boot', page.locator('.xp-boot-screen'), ['startup']);
  }
  await expect(page.locator('.xp-logon-account')).toBeVisible({ timeout: 10_000 });
  if (info) await capture(page, info, 'original-user-logon', page.locator('.xp-logon-screen'), ['startup']);
  await page.getByRole('button', { name: '陈默', exact: true }).click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 7000 });
  await expect(page.locator('.vfs-loading')).toBeHidden();
}
async function run(page: Page, command: string) {
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '运行(R)…', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '运行', exact: true });
  await dialog.getByRole('combobox', { name: '打开(O):', exact: true }).fill(command);
  await dialog.getByRole('button', { name: '确定', exact: true }).click();
}

test('uses original QQ artwork and real QQ branding across desktop, Start, login, main panel, tray and chat', async ({ page }, info) => {
  await page.clock.install();
  await desktop(page);
  const shortcut = page.locator('.desktop-icon[data-desktop-id="oo"]');
  await expect(shortcut).toHaveAccessibleName(/QQ/);
  await capture(page, info, 'qq-desktop', shortcut, ['qq'], true);
  await page.locator('.start-button').click();
  const start = page.locator('.start-left-col > button').filter({ hasText: /QQ\s?2008/ });
  await expect(start).toHaveCount(1);
  await capture(page, info, 'qq-start', start, ['qq'], true);
  await page.locator('.start-all-programs > button').hover();
  const programs = page.locator('.start-programs-menu');
  await expect(programs).toBeVisible();
  await capture(page, info, 'qq-all-programs', programs.getByRole('button', { name: /QQ\s?2008/ }), ['qq'], true);
  await page.locator('.start-button').click();
  await shortcut.dblclick();
  const loginWindow = page.locator('.xp-window[data-app="oo-login"]');
  const login = loginWindow.locator('.oo-client-login');
  await expect(login).toBeVisible();
  await expect(loginWindow.locator('.window-titlebar strong')).toContainText(/QQ\s?2008/);
  await expect(login.getByRole('textbox', { name: 'QQ帐号', exact: true })).toBeVisible();
  await expect(login.getByLabel('QQ密码', { exact: true })).toBeVisible();
  await capture(page, info, 'qq-login', loginWindow, ['qq'], true);
  await capture(page, info, 'qq-login-taskbar', page.locator('.task-button').filter({ hasText: /QQ\s?2008/ }), ['qq'], true);
  await login.getByRole('button', { name: '选择QQ帐号', exact: true }).click();
  const accounts = login.getByRole('listbox', { name: '保存的QQ帐号', exact: true });
  await expect(accounts).toBeVisible();
  await expect(accounts).toContainText('陈默');
  await capture(page, info, 'qq-account-list', login, ['qq'], true);
  await login.getByRole('option').click();
  await login.getByRole('button', { name: '登录状态', exact: true }).click();
  await capture(page, info, 'qq-presence-menu', login.getByRole('menu', { name: '登录状态', exact: true }), ['qq'], true);
  await login.getByRole('menuitemradio', { name: '在线', exact: true }).click();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await expect(page.locator('.oo-login-progress')).toBeVisible();
  await capture(page, info, 'qq-login-progress', loginWindow, ['qq'], true);
  await page.clock.runFor(1400);
  const error = loginWindow.getByRole('alertdialog', { name: 'QQ登录提示', exact: true });
  await expect(error).toContainText('网络设置');
  await capture(page, info, 'qq-login-error', error, ['qq'], true);
  await error.getByRole('button', { name: '确定', exact: true }).click();
  await loginWindow.getByRole('button', { name: '关闭', exact: true }).click();
  await page.clock.resume();
  await page.locator('.tray-status').click();
  await capture(page, info, 'original-broadband-resources', page.locator('.broadband-app'), ['startup']);
  await page.locator('.broadband-app').getByRole('button', { name: '连接(C)', exact: true }).click();
  await expect(page.locator('.tray-status')).toHaveAttribute('title', /已连接/, { timeout: 7000 });
  await shortcut.dblclick();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await login.getByRole('textbox', { name: 'QQ帐号', exact: true }).fill('85306172');
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  await page.clock.runFor(2200);
  const mainWindow = page.locator('.xp-window[data-app="oo-main"]');
  const main = mainWindow.locator('.oo-main-panel');
  await expect(main).toBeVisible();
  await capture(page, info, 'qq-main', mainWindow, ['qq'], true);
  const tray = page.locator('.oo-tray');
  await expect(tray).toHaveAccessibleName(/QQ/);
  await capture(page, info, 'qq-tray', tray, ['qq'], true);
  await page.clock.runFor(900);
  await expect(tray).toHaveClass(/unread/);
  await capture(page, info, 'qq-message-balloon', page.locator('.oo-message-balloon'), ['qq'], true);
  await main.locator('[data-oo-conversation="akai"]').dblclick();
  const chatWindow = page.locator('.xp-window[data-app="oo"]').filter({ has: page.locator('[data-conversation-id="akai"]') });
  const chat = chatWindow.locator('.oo-conversation');
  await expect(chat).toBeVisible();
  await capture(page, info, 'qq-chat', chatWindow, ['qq'], true);
  for (const selector of ['.oo-client-avatar', '.oo-client-show-stage', '.oo-chat-toolbar', '.oo-format-bar']) await verifyArtwork(page, chat.locator(selector), ['qq']);
  await chat.getByRole('button', { name: '选择表情', exact: true }).click();
  const faces = chat.getByRole('dialog', { name: '选择表情', exact: true });
  await expect(faces.locator('img')).toHaveCount(6);
  await capture(page, info, 'qq-original-expressions', faces, ['qq'], true);
  await faces.getByRole('button', { name: '微笑', exact: true }).click();
  await expect(chat.getByRole('textbox', { name: '聊天输入区', exact: true })).toHaveValue('[微笑]');
  await assertQqBrand(page.locator('.xp-stage'));
});

test('loads original Luna and system artwork and reproduces the original GDI clock without invented numerals', async ({ page }, info) => {
  await desktop(page, info);
  await run(page, 'notepad.exe');
  const note = page.locator('.xp-window[data-app="notepad"]');
  await expect(note).toBeVisible();
  await verifyOriginalFonts(page, info);
  for (const selector of ['.taskbar', '.start-button', '.window-titlebar', '.window-controls']) await verifyArtwork(page, page.locator(selector), ['luna']);
  await verifyArtwork(page, page.locator('.desktop-icon[data-desktop-id="computer"]'), ['shell']);
  await verifyArtwork(page, page.getByRole('button', { name: '显示桌面', exact: true }), ['shell']);
  await capture(page, info, 'luna-desktop-window', page.locator('.xp-stage'), ['luna', 'shell']);
  await page.locator('.start-button').click();
  await capture(page, info, 'luna-start-menu', page.locator('.start-menu'), ['luna']);
  await page.locator('.start-button').click();
  await note.getByRole('button', { name: '关闭', exact: true }).click();
  await run(page, 'sysdm.cpl');
  const system = page.locator('.xp-window[data-app="system-properties"]');
  await expect(system.locator('.xst-system-art')).toBeVisible();
  await capture(page, info, 'original-system-properties', system.locator('.xst-system-art'), ['system']);
  await system.getByRole('button', { name: '关闭', exact: true }).click();
  await run(page, 'desk.cpl');
  const display = page.locator('.xp-window[data-app="display-properties"]');
  await expect(display.locator('.xp-display-monitor')).toBeVisible();
  await capture(page, info, 'original-display-monitor', display.locator('.xp-display-monitor'), ['system']);
  await display.getByRole('button', { name: '取消', exact: true }).click();
  await page.locator('.tray-clock').dblclick();
  const date = page.locator('.xp-window[data-app="date-time"]');
  const clock = date.locator('.xst-clock');
  await expect(clock).toBeVisible();
  await expect(clock).toHaveAccessibleName(/\d+时\d+分\d+秒/);
  await expect(clock.locator('text')).toHaveCount(0);
  for (const hand of ['hour', 'minute', 'second']) await expect(clock.locator('.xst-clock-' + hand)).toBeVisible();
  await recordEvidence(page, info, 'original-gdi-clock', {
    rendering: 'Original timedate.cpl draws its clock using GDI; no source bitmap exists. The browser reproduces the original unnumbered dial and game-time hands.',
    originalSource: 'artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/timedate-cp_/timedate.cpl',
    originalSourceSha256: await fileHash('artifacts/xp-authentic-assets/reference-sources/xp-sp3-iso/timedate-cp_/timedate.cpl'),
    actualTime: await clock.getAttribute('aria-label'),
    markup: await clock.evaluate(element => element.outerHTML),
  });
  await date.getByRole('tab', { name: '时区', exact: true }).click();
  await expect(date.locator('svg.xst-zone-map, .xst-zone-map svg')).toHaveCount(0);
  await capture(page, info, 'original-time-zone-map', date.locator('.xst-zone-map'), ['system']);
  await date.getByRole('button', { name: '取消', exact: true }).click();
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: '关闭计算机', exact: true }).click();
  const power = page.getByRole('dialog', { name: '关闭计算机', exact: true });
  await capture(page, info, 'original-msgina-power-dialog', power, ['luna']);
  for (const label of ['待机', '关闭', '重新启动']) await verifyArtwork(page, power.getByRole('button', { name: label, exact: true }), ['luna']);
  await power.getByRole('button', { name: '取消', exact: true }).click();
});

test('renders original viewer, recorder, media-player and Minesweeper artwork instead of drawn software symbols', async ({ page }, info) => {
  await desktop(page);
  await page.locator('.desktop-icon').filter({ hasText: '毕业照片' }).dblclick();
  const explorer = page.locator('.xp-window[data-app="explorer"]');
  await explorer.locator('.file-entry').filter({ hasText: '04_高三三班_操场合影.jpg' }).dblclick();
  const viewer = page.locator('.xp-window[data-app="image-viewer"]');
  await expect(viewer.locator('.image-photo')).toBeVisible();
  await expect(viewer.locator('svg:visible')).toHaveCount(0);
  for (const label of ['上一张', '下一张', '最佳匹配', '缩小', '放大', '旋转']) await verifyArtwork(page, viewer.getByRole('button', { name: label, exact: true }), ['media']);
  await capture(page, info, 'original-viewer-toolbar', viewer.locator('.image-toolbar'), ['media']);
  await viewer.getByRole('button', { name: '关闭', exact: true }).click();
  await explorer.getByRole('button', { name: '关闭', exact: true }).click();
  await page.locator('.desktop-icon').filter({ hasText: '英语录音' }).dblclick();
  await explorer.locator('.file-entry').filter({ hasText: '口语练习.wav' }).dblclick();
  const recorder = page.locator('.xp-window[data-app="sound-recorder"]');
  await expect(recorder.locator('.wave-line')).toBeVisible();
  await expect(recorder.locator('svg:visible')).toHaveCount(0);
  for (const label of ['跳到开头', '跳到结尾', '播放', '停止']) await verifyArtwork(page, recorder.getByRole('button', { name: label, exact: true }), ['media']);
  for (const label of ['保存', '另存为…']) {
    const action = recorder.getByRole('button', { name: label, exact: true });
    await expect(action).toBeVisible();
    await expect(action).toHaveText(label);
    await expect(action.locator('img, svg')).toHaveCount(0);
  }
  await capture(page, info, 'original-recorder-controls', recorder, ['media']);
  await recorder.getByRole('button', { name: '关闭', exact: true }).click();
  await explorer.getByRole('button', { name: '关闭', exact: true }).click();
  await run(page, 'wmplayer.exe');
  const player = page.locator('.xp-window[data-app="media-player"]');
  await expect(player.locator('.wmp-app')).toBeVisible();
  await player.locator('.wmp-playlist button').filter({ hasText: '01_夏夜单曲.mp3' }).click();
  await expect.poll(() => player.locator('audio').evaluate((audio: HTMLAudioElement) => audio.duration)).toBeGreaterThan(200);
  await expect(player.locator('svg:visible')).toHaveCount(0);
  const play = player.getByRole('button', { name: '播放', exact: true });
  const pause = player.getByRole('button', { name: '暂停', exact: true });
  await expect(play).toBeVisible();
  await expect(player.locator('button[aria-label="暂停"]')).toBeHidden();
  for (const label of ['播放', '停止', '上一首', '下一首', '静音']) await verifyArtwork(page, player.getByRole('button', { name: label, exact: true }), ['media']);
  await verifyArtwork(page, player.locator('.wmp-deck'), ['media']);
  await capture(page, info, 'original-wmp-controls', player, ['media']);
  await play.click();
  await expect(pause).toBeVisible();
  await expect(player.locator('button[aria-label="播放"]')).toBeHidden();
  await verifyArtwork(page, pause, ['media']);
  await capture(page, info, 'original-wmp-playing', player, ['media']);
  const mute = player.getByRole('button', { name: '静音', exact: true });
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await expect(player.locator('audio')).toHaveJSProperty('muted', true);
  await verifyArtwork(page, mute, ['media']);
  await pause.click();
  await expect(play).toBeVisible();
  await expect(player.locator('button[aria-label="暂停"]')).toBeHidden();
  await player.getByRole('button', { name: '关闭', exact: true }).click();
  await run(page, 'winmine.exe');
  const mines = page.locator('.xp-window[data-app="minesweeper"]');
  await expect(mines.getByRole('grid', { name: '扫雷', exact: true })).toBeVisible();
  await expect(mines.getByRole('gridcell')).toHaveCount(81);
  const nativeFrames = [];
  for (const target of [
    { selector: '.mine-cell img', width: 16, height: 16 },
    { selector: '.mines-face img', width: 24, height: 24 },
    { selector: '.mines-led img', width: 13, height: 23 },
  ]) {
    const image = mines.locator(target.selector).first();
    const artwork = await verifyArtwork(page, image, ['mines']);
    expect(artwork.verified.some(asset => asset.width === target.width && asset.height === target.height), 'Original Minesweeper authored sprite dimensions: ' + target.selector).toBe(true);
    const rendered = await image.boundingBox();
    expect(rendered?.width, 'Minesweeper frame renders at native width: ' + target.selector).toBe(target.width);
    expect(rendered?.height, 'Minesweeper frame renders at native height: ' + target.selector).toBe(target.height);
    nativeFrames.push({ ...target, rendered, artwork });
  }
  await recordEvidence(page, info, 'original-minesweeper-tiles-face-led', { nativeFrames, ...await verifyArtwork(page, mines, ['mines']) });
  const firstCell = mines.getByRole('gridcell').first();
  await firstCell.click({ button: 'right' });
  await expect(firstCell.locator('img')).toHaveAttribute('src', /\/tile-flag\.png$/);
  await capture(page, info, 'original-minesweeper-flag', mines, ['mines']);
  await firstCell.click({ button: 'right' });
  await firstCell.click();
  await expect(firstCell.locator('img')).toHaveAttribute('src', /\/tile-blank\.png$/);
  await capture(page, info, 'original-minesweeper-revealed', mines, ['mines']);
});
