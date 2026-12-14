// Run with `node scripts/series/photos/verify.mjs` from the repository root.
// The page and its local assets are fulfilled entirely in memory by Playwright.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { build } from 'vite';

const entry = resolve('scripts/series/photos/virtual-photo-check.js');
const bundle = await build({
  configFile: false, logLevel: 'error', publicDir: false,
  esbuild: { jsx: 'automatic' },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{
    name: 'photo-check',
    resolveId: id => id === entry ? entry : null,
    load: id => id !== entry ? null : `
      import { createElement } from 'react';
      import { createRoot } from 'react-dom/client';
      import * as photos from '/src/series/photos/Photo.tsx';
      const root = createRoot(document.querySelector('#stage'));
      window.fixture = { ...photos, show: props => root.render(createElement(photos.Photo, props)) };
    `,
  }],
  build: { write: false, lib: { entry, name: 'photoCheck', formats: ['iife'] } },
});
const files = bundle[0].output;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', log => {
    if (log.type() === 'error' && !log.text().startsWith('Failed to load resource')) errors.push(log.text());
  });
  let failOnce = true;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://photos.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="stage" style="width:640px;height:480px"></div>' });
    if (!/^\/assets\/series\/photos\/[a-z-]+\.(jpg|png)$/.test(url.pathname)) return route.abort();
    requests.push(url.pathname);
    if (url.pathname.endsWith('/trip.jpg') && failOnce) {
      failOnce = false;
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({ path: `public${url.pathname}` });
  });
  await page.goto('http://photos.test/');
  await page.addStyleTag({ content: files.find(f => f.fileName.endsWith('.css')).source });
  await page.addScriptTag({ content: files.find(f => f.type === 'chunk').code });
  await page.evaluate(() => window.fixture.show({ id: 'trip' }));
  await page.locator('.photo-missing').waitFor();
  await page.evaluate(() => window.fixture.show({ id: 'original', onReady: () => { window.loaded = true; } }));
  await page.waitForFunction(() => window.loaded);
  await page.locator('.photo-missing').waitFor({ state: 'detached' });
  await page.evaluate(() => window.fixture.show({ id: 'original', exposure: 3.5, onReady: () => { window.adjusted = true; } }));
  await page.waitForFunction(() => window.adjusted);
  const metrics = await page.evaluate(async () => {
    const { renderPhoto } = window.fixture;
    const W = 1600, H = 1200;
    const canvas = document.createElement('canvas');
    const pixels = element => element.getContext('2d').getImageData(0, 0, W, H).data;
    const render = async (id, exposure = 0, blur = 0, strokes) => {
      await renderPhoto(canvas, { id, exposure, blur, strokes });
      return pixels(canvas);
    };
    // Use a second browser decoder as the reference for the raw JPEG bytes.
    const reference = document.createElement('canvas');
    reference.width = W; reference.height = H;
    const image = new Image();
    image.src = window.fixture.photoUrls.original;
    await image.decode();
    reference.getContext('2d').drawImage(image, 0, 0);
    const raw = pixels(reference);
    const exposure = [];
    for (const ev of [0, 1.5, 3.5, 5, 0]) {
      const output = await render('original', ev);
      const curve = Array.from({ length: 256 }, (_, code) => {
        const x = code / 255;
        const linear = x < 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        const value = Math.min(1, linear * Math.pow(2, ev));
        return Math.round(255 * (value < 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055));
      });
      let mismatches = 0;
      for (let i = 0; i < output.length; i++) {
        if (output[i] !== (i % 4 === 3 ? 255 : curve[raw[i]])) mismatches++;
      }
      exposure.push({ ev, mismatches });
    }
    return { exposure, dimensions: [canvas.width, canvas.height] };
  });
  assert(requests.every(path => path.endsWith('/original.jpg') || path.endsWith('/trip.jpg')));
  assert.deepEqual(metrics.dimensions, [1600, 1200]);
  assert(metrics.exposure.every(item => item.mismatches === 0), JSON.stringify(metrics));

  const details = await page.evaluate(async () => {
    const { renderPhoto, photoUrls, nightCollageUrl, nightMaskUrl, flowerMarketUrl } = window.fixture;
    const width = 1600, height = 1200;
    const canvas = document.createElement('canvas');
    const pixels = element => element.getContext('2d').getImageData(0, 0, width, height).data;
    async function render(id, exposure = 0, blur = 0, strokes) {
      await renderPhoto(canvas, { id, exposure, blur, strokes });
      return pixels(canvas);
    }
    function compare(a, b, region = [0, 0, width, height]) {
      const [left, top, right, bottom] = region;
      let changed = 0, total = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = (x + y * width) * 4;
          const diff = Math.abs(a[i] - b[i]) + Math.abs(a[i+1] - b[i+1]) + Math.abs(a[i+2] - b[i+2]);
          if (diff) changed++;
          total += diff;
        }
      }
      const count = (right - left) * (bottom - top);
      return { region, changed, count, meanChannelDelta: +(total / count / 3).toFixed(4) };
    }
    const chair = [180, 176, 332, 438], glass = [40, 20, 420, 350], face = [160, 620, 340, 810];
    const raw = await render('original');
    const original = await render('original', 3.5);
    const preview = compare(original, pixels(document.querySelector('#stage canvas')));
    const disk = await render('night');
    const diskBright = await render('night', 3.5);
    const sameFrame = {
      foreground: compare(raw, disk, [0, 630, 1600, 1200]),
      chairAt0: compare(raw, disk, chair), chairAt3_5: compare(original, diskBright, chair),
    };
    const blurred = await render('night', 0, 70);
    const fixed = await render('night', 0, 70, [
      { mode: 'remove', radius: 0.05, points: [{ x: 250 / width, y: 680 / height }] },
      { mode: 'add', radius: 0.06, points: [{ x: 190 / width, y: 75 / height }] },
    ]);
    const lamp = [154, 53, 229, 95], eye = [214, 658, 287, 706];
    const blur = {
      glass: compare(disk, blurred, glass), face: compare(disk, blurred, face),
      lamp: compare(disk, blurred, lamp), repairedLamp: compare(disk, fixed, lamp),
      brushedEye: compare(disk, fixed, eye),
    };
    await Promise.all([renderPhoto(canvas, { id: 'trip' }), renderPhoto(canvas, { id: 'night' })]);
    const race = compare(disk, pixels(canvas));
    const assets = await Promise.all([...Object.values(photoUrls), nightCollageUrl, nightMaskUrl, flowerMarketUrl].map(async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { url, width: image.naturalWidth, height: image.naturalHeight };
    }));
    return { sameFrame, blur, preview, race, assets };
  });
  const { sameFrame, blur, preview, race, assets } = details;
  assert.equal(assets.length, 16);
  assert(assets.every(photo => photo.width === 1600 && photo.height === 1200));
  assert.equal(preview.changed, 0);
  assert.equal(race.changed, 0);
  assert.equal(sameFrame.foreground.changed, 0);
  assert(sameFrame.chairAt3_5.meanChannelDelta > 2 * sameFrame.chairAt0.meanChannelDelta);
  assert(blur.glass.meanChannelDelta > 1 && blur.lamp.meanChannelDelta > 1);
  assert.equal(blur.face.changed, 0);
  assert.equal(blur.repairedLamp.changed, 0);
  assert(blur.brushedEye.meanChannelDelta > 1);
  await page.mouse.move(272, 224);
  await page.mouse.wheel(0, -100);
  await page.waitForFunction(() => document.querySelector('.photo-frame').dataset.zoom === '1.15');
  await page.mouse.down();
  await page.mouse.move(900, 630);
  await page.mouse.up();
  const offset = () => page.locator('#stage canvas').evaluate(el => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return [m.e, m.f];
  });
  const moved = await offset();
  assert.deepEqual(moved, [48, 36]);
  await page.evaluate(() => window.fixture.show({ id: 'night', onReady: () => { window.switched = true; } }));
  await page.waitForFunction(() => window.switched && document.querySelector('.photo-frame').dataset.zoom === '1');
  const switched = await offset();
  assert.deepEqual(switched, [0, 0]);
  const thumbnailScroll = await page.evaluate(() => {
    const frame = document.querySelector('.photo-frame');
    frame.style.width = '100px';
    frame.style.height = '75px';
    return frame.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true, bubbles: true }));
  });
  assert(thumbnailScroll);
  assert.deepEqual(errors, []);
  const result = { browser: browser.version(), ...metrics, ...details, recoveredFrom404: true,
    pan: { moved, switched }, thumbnailScroll };
  await mkdir('artifacts/series-photos', { recursive: true });
  await writeFile('artifacts/series-photos/pixel-check.json', JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ ...result, assets: result.assets.length }, null, 2));
} finally {
  await browser.close();
}
