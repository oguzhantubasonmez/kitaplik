// Sanal saat + kare kare yakalama: yazılım render ~1 fps olsa da akıcı mp4 üretir.
// node scripts/video.mjs [url] [çıktı.mp4]
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const url = process.argv[2] || 'http://127.0.0.1:4173/'; const out = process.argv[3] || 'screenshots-out/kis-kutuphanesi-hareket.mp4';
const FPS = 12, W = 960, H = 540; const dir = '/tmp/vframes'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.addInitScript(() => {
  const realRaf = window.requestAnimationFrame.bind(window); const realNow = performance.now.bind(performance);
  let virtual = false, vt = 0, base = 0, q = []; let id = 1;
  window.requestAnimationFrame = (cb) => { if (!virtual) return realRaf(cb); q.push([id, cb]); return id++; };
  window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); };
  performance.now = () => (virtual ? base + vt : realNow());
  window.__enterVirtual = () => { base = realNow(); virtual = true; };
  window.__step = (dt) => { vt += dt * 1000; const cur = q; q = []; for (const [, cb] of cur) cb(base + vt); };
});
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__kt && window.__kt.lib.getState().ready, null, { timeout: 120000 });
await page.evaluate(() => { const l = window.__kt.lib.getState(); const r = l.rooms.find((r) => r.theme === 'kis'); l.setCurrentRoom(r.id); window.__kt.ui.getState().setStarted(true); window.__sp = window.__kt.nav.doorSpawn(r.id); window.__kt.ui.getState().goTo({ ...window.__sp, instant: true }); });
await page.waitForTimeout(20000); // modeller/dokular gerçek zamanda yüklensin
await page.evaluate(() => { window.__kt.ui.getState().setStarted(true); document.querySelectorAll('.topbar,.roomtabs,.hint,.toast,.where').forEach((e) => (e.style.display = 'none')); window.__enterVirtual(); });
for (let i = 0; i < 6; i++) await page.evaluate(() => window.__step(1 / 12)); // ısınma
const sp = await page.evaluate(() => window.__sp);
const N = 168; const lerp = (a, b, t) => a + (b - a) * t; const ease = (t) => t * t * (3 - 2 * t);
const shots = { 40: '20-kis-oda-sicak-genel.png', 150: '21-kis-veranda-cam-ardi.png' };
for (let f = 0; f < N; f++) {
  let x = sp.x, z = sp.z, yaw, pitch = 0;
  if (f < 56) { const t = ease(f / 55); yaw = lerp(0.1, 1.5, t); }
  else if (f < 116) { const t = ease((f - 56) / 59); x = lerp(sp.x, -1.55, t); yaw = lerp(1.5, 1.57, t); pitch = lerp(0, -0.04, t); }
  else { const t = ease((f - 116) / 51); x = -1.55; yaw = lerp(1.57, 1.28, t) + Math.sin(t * 3) * 0.03; pitch = lerp(-0.04, 0.05, t); }
  await page.evaluate((p) => { window.__kt.ui.getState().goTo({ instant: true, ...p }); window.__step(1 / 12); }, { x, z, yaw, pitch });
  await page.evaluate(() => window.__step(0.0001));
  const fn = dir + '/f' + String(f).padStart(4, '0') + '.jpg';
  await page.screenshot({ path: fn, type: 'jpeg', quality: 88, timeout: 240000 });
  if (shots[f]) await page.screenshot({ path: 'screenshots-out/' + shots[f], timeout: 240000 });
  if (f % 10 === 0) console.log('kare', f, '/', N, new Date().toLocaleTimeString('tr-TR'));
}
await browser.close();
execSync('ffmpeg -v error -y -framerate ' + FPS + ' -i ' + dir + '/f%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 22 -movflags +faststart ' + out);
console.log('bitti', out, fs.statSync(out).size);
