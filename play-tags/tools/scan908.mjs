// node tools/scan908.mjs <base> <desktop|mobile> <storyId> <fallbackId> <outPrefix>
import { chromium } from 'playwright-core';
const [base, mode, sid, fid, out] = process.argv.slice(2);
const mob = mode === 'mobile';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext(mob ? { viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA } : { viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage();
const errs = [], bad = [];
const ignore = /tjm-play-layouts|WebSocket|\/play\/books\/|Failed to load resource|net::ERR_/;
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
p.on('console', m => { if (m.type() === 'error' && !ignore.test(m.text())) errs.push(m.text().slice(0, 160)); });
p.on('response', r => { if (r.status() >= 400 && !/\/play\/books\//.test(r.url())) bad.push(r.status() + ' ' + r.url()); });
p.on('requestfailed', r => { if (!/tjm-play-layouts|\/play\/books\//.test(r.url())) bad.push('FAILED ' + r.url()); });
await p.goto(base + '/play/', { waitUntil: 'load', timeout: 180000 });
await p.waitForFunction(() => window.game && game.tags && game.tags.ready && window.__annex868, null, { timeout: 180000 });
await p.waitForTimeout(3000);
await p.evaluate(() => {
  window.__playFallback = () => {};
  document.body.classList.add('portraitok');
  game.hideStart && game.hideStart();
});
if (!mob) await p.mouse.click(640, 360);
await p.waitForTimeout(1500);
if (mob) {
  await p.evaluate(() => { const w = document.getElementById('tourWalk'); if (w) w.click(); });
  await p.locator('#tfire').waitFor({ state: 'visible', timeout: 20000 });
}
const R = { mode };
const kill = async () => p.evaluate(() => { for (const id of ['tourOffer']) { const e = document.getElementById(id); if (e && getComputedStyle(e).display !== 'none') { const w = document.getElementById('tourWalk'); w && w.click(); } } });
const go = async id => { await kill(); const r = await p.evaluate(id => { game.setWeapon(1); const i = game.paintings.findIndex(q => q.data.id === id); game.goTo(i); return { i, st: game.paintings[i] && game.paintings[i].data.status }; }, id); await p.waitForTimeout(1200); return r; };
const scan = async () => {
  if (mob) { await p.locator('#tfire').waitFor({ state: 'visible', timeout: 15000 }); await p.locator('#tfire').tap({ force: true, timeout: 10000 }); }
  else { await p.mouse.down(); await p.mouse.up(); }
  await p.waitForTimeout(900);
  return p.evaluate(() => ({ locked: !!document.pointerLockElement, s: window.__scan908 || null, open: window.__scan908api.open, vis: !document.getElementById('scan908').hidden, text: document.getElementById('scan908').innerText.slice(0, 200) }));
};
const cart = () => p.evaluate(() => +document.getElementById('cartn').textContent);
R.story = { go: await go(sid), scan: await scan() }; await p.screenshot({ path: out + '-story.png' });
R.fallback = { go: await go(fid), scan: await scan() }; await p.screenshot({ path: out + '-fallback.png' });
R.toggle = await scan();
R.buy = { go: await go(sid), before: await cart() };
if (mob) {
  R.buy.scan = await scan();
  const btn = p.locator('#scan908 button[data-a=buy]');
  if (await btn.count()) await btn.tap({ force: true, timeout: 10000 });
  else R.buy.noBuyButton = true;
} else {
  await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' });
}
await p.waitForTimeout(700); R.buy.after = await cart(); R.buy.toast = await p.evaluate(() => { const c = document.getElementById('cart'); return c && c.className; });
await p.screenshot({ path: out + '-buy.png' });
await p.evaluate(() => { window.__scan908api.close(); game.setWeapon(1); });
await p.waitForTimeout(800);
R.scanner = await p.evaluate(() => {
  const g = game.vm && game.vm[1];
  // viewmodels are not always exposed; search the weapon scene
  const root = (game.vm && game.vm[1]) || (window.__vm1) || null;
  let beam = null, body = [];
  const scene = game.renderer && game.renderer.domElement;
  // walk game's internal vm via a hook if present
  const hook = window.__scan908mat;
  return hook || { note: 'no material hook' };
});
const vp = p.viewportSize();
await p.screenshot({ path: out + '-scanner.png', clip: mob ? { x: 480, y: 80, width: 372, height: 313 } : { x: 700, y: 300, width: 580, height: 420 } });
R.errs = errs; R.bad = bad;
const okStory = R.story.scan && R.story.scan.open && R.story.scan.s && R.story.scan.s.story === true;
const okFall = R.fallback.scan && R.fallback.scan.open && R.fallback.scan.s && R.fallback.scan.s.story === false;
const okToggle = R.toggle && R.toggle.open === false;
const okBuy = R.buy.after > R.buy.before;
R.pass = !!(okStory && okFall && okToggle && okBuy && !errs.length);
console.log(JSON.stringify(R, null, 2));
if (!R.pass) { console.error('SCAN908 FAIL', { okStory, okFall, okToggle, okBuy, errs: errs.length, bad }); process.exit(1); }
console.log('SCAN908 OK');
await b.close();
