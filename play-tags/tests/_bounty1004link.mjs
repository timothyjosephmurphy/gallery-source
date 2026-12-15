import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const status of [200, 404]) {
  const ctx = await b.newContext({ viewport: { width: 1000, height: 700 } }); const pg = await ctx.newPage();
  await pg.addInitScript(() => { window.__bountyTest = 1; });
  await pg.route('https://tjm.art/products/bounty-of-satoshi/', r => r.fulfill({ status, body: 'x', headers: { 'access-control-allow-origin': '*' } }));
  await pg.goto('http://127.0.0.1:4311/play/'); await pg.waitForFunction(() => window.game && game.tags && game.tags.ready && window.__bounty1004, null, { timeout: 240000 });
  await pg.waitForFunction(() => window.__bounty1004.linkChecked, null, { timeout: 30000 });
  await pg.evaluate(() => { window.__noNav = true; game.hideStart && game.hideStart(); const [cx, cz] = __bounty1004.pos, n = Math.hypot(cx, cz); game.view(cx - cx / n * 1.6, cz - cz / n * 1.6, cx, cz); game.camera.rotateX(-0.3); });
  await pg.waitForTimeout(1500);
  const pop = pg.waitForEvent('popup', { timeout: 4000 }).catch(() => null);
  await pg.mouse.click(500, 300);
  const p = await pop; console.log(status, 'link=', await pg.evaluate(() => __bounty1004.link), 'popup=', p ? p.url() : null, 'opened=', await pg.evaluate(() => __bounty1004.opened || 0));
  await ctx.close();
}
await b.close();