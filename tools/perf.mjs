// Where does the time go? Times whole frames with the graphics chip forced to finish. node tools/perf.mjs [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && !/404/.test(m.text()) && console.log(m.text().slice(0, 600)));
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await p.goto((process.argv[2] || 'http://localhost:5199/') + '?debug#playground'); await p.waitForFunction('window.__g');
const t0 = Date.now(); await p.touchscreen.tap(200, 90).then(() => p.evaluate(() => { __g.go('course'); })); await p.waitForFunction('!__g.loading && __g.state().mode === "course"'); console.log('load', Date.now() - t0, 'ms');
await p.evaluate(() => {
  const g = __g, gl = g.renderer.getContext(), px = new Uint8Array(4); g.stop(); g.controls.read = () => Object.assign(g.controls, { x: 0, y: 0, jump: false });
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  g.time = (n = 40) => { const all = [], cpu = []; for (let i = 0; i < n + 5; i++) { const t = performance.now(); g.tick(2); const c = performance.now(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 4) { all.push(performance.now() - t); cpu.push(c - t); } } return `${med(all).toFixed(1)} ms (cpu ${med(cpu).toFixed(1)})  ${g.drawn.calls} calls ${g.drawn.triangles} tris`; };
});
const at = (x, y, z) => p.evaluate((x, y, z) => { __g.pos.set(x, y, z); __g.vel.set(0, 0, 0); for (let i = 0; i < 40; i++) __g.tick(4); }, x, y, z);
for (const [n, ...q] of [['start', 0, 0, 1.5], ['grove', 0, 0, -15], ['macaron', 10, .5, -25.9], ['portal', -8.6, 4.9, -37.6]]) { await at(...q); console.log(n.padEnd(9), await p.evaluate(() => __g.time())); }
await at(0, 0, 1.5);
if (process.argv[3]) for (const [n, on, off] of [
  ['no shadows', () => { __g.scene.traverse((o) => { if (o.isDirectionalLight) o.castShadow = false; }); }, () => { __g.scene.traverse((o) => { if (o.isDirectionalLight) o.castShadow = true; }); }],
  ['no grass', () => { __g.scene.traverse((o) => { if (o.isInstancedMesh && !o.geometry.attributes.fx) { o.visible = false; o.userData.h = 1; } }); }, () => { __g.scene.traverse((o) => { if (o.userData.h) { o.visible = true; o.userData.h = 0; } }); }],
  ['no scatter', () => { __g.scene.traverse((o) => { if (o.isInstancedMesh && o.geometry.attributes.fx) { o.visible = false; o.userData.h = 1; } }); }, () => { __g.scene.traverse((o) => { if (o.userData.h) { o.visible = true; o.userData.h = 0; } }); }],
  ['no goblin', () => { __g.goblin.visible = false; }, () => { __g.goblin.visible = true; }],
  ['half size', () => { __g.renderer.setPixelRatio(1); }, () => { __g.renderer.setPixelRatio(2); }],
]) { await p.evaluate(on); console.log(n.padEnd(11), await p.evaluate(() => __g.time())); await p.evaluate(off); }
const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 }); console.log('cpu 6x slower', await p.evaluate(() => __g.time(20))); await b.close();
