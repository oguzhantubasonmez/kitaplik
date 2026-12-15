import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--enable-webgl'] });
const page = await b.newPage({ viewport: { width: 480, height: 270 } });
await page.goto('http://127.0.0.1:4173/'); await page.waitForSelector('.splash .btn:not([disabled])', { timeout: 120000 }); await page.click('.splash .btn'); await page.waitForTimeout(5000);
await page.evaluate(() => window.__kt.ui.getState().setQuality('dusuk')); await page.waitForTimeout(3000);
await page.evaluate(() => { window.__n = 0; const f = () => { window.__n++; requestAnimationFrame(f); }; f(); }); await page.waitForTimeout(8000); console.log('frames in 8s', await page.evaluate(() => window.__n));
const p = () => page.evaluate(() => ({ ...window.__kt.world.player }));
console.log('start', JSON.stringify(await p()));
for (const yaw of [null, 0, 3.14]) {
  if (yaw !== null) { const s = await p(); await page.evaluate((a) => window.__kt.ui.getState().goTo({ instant: true, ...a }), { x: 0.5, z: 0, yaw }); await page.waitForTimeout(1500); }
  const a = await p(); await page.keyboard.down('KeyW'); await page.waitForTimeout(8000); await page.keyboard.up('KeyW'); const c = await p(); console.log('yaw', yaw, JSON.stringify(a), '->', JSON.stringify(c));
}
await b.close();