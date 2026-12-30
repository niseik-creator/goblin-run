// The grey box in the studio: walls stop him, he can jump up on it, and he loses his balance at its edges. node tools/box.mjs [url] [picture]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage(); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }); await p.goto((process.argv[2] || 'http://localhost:5199/') + '?debug#playground'); await p.waitForFunction('window.__g'); await new Promise((r) => setTimeout(r, 1500)); if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '0.png' });
const o = await p.evaluate(() => {
  const g = __g, G = g.controls, B = g.worlds.studio.solids[1]; g.stop(); let y = 0, jump = false; G.read = () => { G.x = 0; G.y = y; G.jump = jump; jump = false; return G; };
  g.pos.set(B.x, 0, B.z + 3.6); g.vel.set(0, 0, 0); g.heading = Math.PI; y = 1; for (let i = 0; i < 150; i++) g.tick(1); const stopped = +(g.pos.z - B.z).toFixed(2), low = g.pos.y;
  jump = true; for (let i = 0; i < 200 && !(g.state().grounded && g.pos.y > 1); i++) { if (g.pos.z < B.z + .3) y = 0; g.tick(1); } y = 0; for (let i = 0; i < 60; i++) g.tick(1); const up = +g.pos.y.toFixed(2);
  const at = (h) => { g.pos.set(B.x + Math.cos(B.yaw) * (B.hx - .1), B.top, B.z - Math.sin(B.yaw) * (B.hx - .1)); g.vel.set(0, 0, 0); g.heading = h; for (let i = 0; i < 60; i++) g.tick(1); return g.goblin.edge; }, a = Math.PI / 2 + B.yaw;
  return { stopped, low, up, front: at(a), behind: at(a + Math.PI), left: at(a - Math.PI / 2), right: at(a + Math.PI / 2) };
});
await p.evaluate(() => { __g.heading = 0; __g.controls.yaw = 0; for (let i = 0; i < 90; i++) __g.tick(1); }); if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '1.png' });
const ok = !bad && o.low < .1 && o.stopped > 1.3 && o.up === 1.1 && o.front === 1 && o.behind === -1 && o.left === 2 && o.right === -2; console.log('kasse', JSON.stringify(o), ok); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); // the browser does not always report that it has closed
process.exit(ok ? 0 : 1);
