// node scripts/shots.mjs '[{"out":"a.png","x":0,"z":2,"yaw":0,"pitch":0,"js":"..."}]' [url] [wait]
import { chromium } from 'playwright-core';
const views = JSON.parse(process.argv[2]); const url = process.argv[3] || 'http://127.0.0.1:5173/'; const wait = +(process.argv[4] || 3500);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !t.includes('Clock') && !t.includes('PCFSoft')) logs.push(m.type() + ': ' + t.slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + String(e).slice(0, 400)));
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__kt && window.__kt.lib.getState().ready, null, { timeout: 90000 });
await page.evaluate(() => window.__kt.ui.getState().setStarted(true));
await page.waitForTimeout(4000);
for (const v of views) {
  if (v.js) await page.evaluate(v.js);
  if (v.x !== undefined) await page.evaluate((p) => window.__kt.ui.getState().goTo({ instant: true, x: p.x, z: p.z, yaw: p.yaw || 0, pitch: p.pitch || 0 }), v);
  await page.waitForTimeout(v.wait || wait);
  await page.screenshot({ path: v.out, timeout: 240000 });
}
console.log(logs.slice(0, 12).join('\n'));
await browser.close();
