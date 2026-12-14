import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';

export async function preview(test) {
  const out = 'artifacts/series-files';
  await mkdir(out,{recursive:true});
  const port = process.env.FILES_PREVIEW_PORT === '5208' ? 5208 : 5198;
  const server = await createServer({
    configFile:false, logLevel:'error', esbuild:{jsx:'automatic'}, cacheDir:`${out}/.vite-files`,
    optimizeDeps:{noDiscovery:true,include:['react','react-dom/client','react/jsx-dev-runtime','zustand/vanilla']},
    server:{port,host:'127.0.0.1',strictPort:true,hmr:false,watch:null},
  });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({channel:'chrome',headless:true});
    const page = await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{
      if (response.status()>=400) errors.push(`${response.status()} ${response.url()}`);
    });
    page.setDefaultTimeout(6000);
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{get(){throw Error('Unexpected OS clipboard API access');}});
    });
    try {
      await test(page,`http://127.0.0.1:${port}/scripts/series/files/ui-preview.html`,out);
    } finally {
      if (errors.length) throw Error('Browser errors: '+errors.join(' / '));
    }
    console.log(`PASS Chrome ${browser.version()} on ${port}, zero page errors`);
  } finally {
    await browser?.close();
    await server.close();
  }
}
