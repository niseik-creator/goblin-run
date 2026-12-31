// Becoming another figure: runs into each of them with the joystick. node tools/pick.mjs [url] [outdir for screenshots]
import puppeteer from 'puppeteer-core';
const url = (process.argv[2] || 'http://localhost:5199/') + '?debug#playground', out = process.argv[3], bad = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad.push(n); };
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', (e) => check('page error', false, e.message)); p.on('requestfailed', (r) => check('request', false, r.url()));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), snap = (n) => out && p.screenshot({ path: `${out}/pick_${n}.png` }), view = (width, height) => p.setViewport({ width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const st = () => p.evaluate(() => ({ id: __g.goblin.figure.id, x: __g.pos.x, z: __g.pos.z, there: __g.cast.spots.map((s) => s.g?.figure.id), near: Math.min(...__g.cast.spots.map((s) => Math.hypot(__g.pos.x - s.x, __g.pos.z - s.z))), toast: document.getElementById('toast').textContent }));
await view(390, 844); await p.goto(url); await p.waitForFunction('window.__g'); await wait(1900); await snap('start'); check('the two others are there, and he starts as Flora', (await st()).id === 'flora' && (await st()).there.filter(Boolean).length === 2, (await st()).there.join());
await wait(1700); check('no text about swapping', !/Løb ind/.test((await st()).toast)); await snap('hint');
for (const [w, h] of [[320, 568], [844, 390]]) { await view(w, h); await wait(400); await snap(`${w}`); }
await view(390, 844); await wait(400);
const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 > 1500 ? r(Math.round(n / 1.5)) : requestAnimationFrame(f); }; f(); })); check('smooth with all figures', fps >= 50, `${fps} fps`);
/** Steers with the joystick until `done`. */
const steer = async (x, z, done, ms = 5000) => { const t = await p.touchscreen.touchStart(92, 744), t0 = Date.now(); let ok = false; while (Date.now() - t0 < ms) { const s = await st(); if (ok = done(s)) break; const dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz) || 1; await t.move(92 + dx / l * 44, 744 + dz / l * 44); await wait(16); } await t.end(); return ok; };
for (let i = 0; i < 2; i++) {
  await steer(0, 1.2, (s) => Math.hypot(s.x, s.z - 1.2) < .4); const a = await st(), [x, z] = await p.evaluate((i) => [__g.cast.spots[i].x, __g.cast.spots[i].z], i), want = a.there[i];
  await steer(x, z, (s) => s.id !== a.id); await wait(150); await snap(`swap_${i}`); const c = await st();
  check(`${a.id} becomes ${want}`, c.id === want && c.there[i] === a.id, c.there.join()); check('no text on swap', !/Nu er du/.test(c.toast), c.toast); check('Bolle keeps his clothes, the others may change', await p.evaluate(() => (getComputedStyle(document.getElementById('tex')).display === 'none') === (__g.goblin.figure.id === 'bolle')));
  await steer(x, z, () => false, 700); await wait(200); const d = await st(); check('no swap straight back, and he does not walk through', d.id === want && d.near > .8, d.near.toFixed(2)); if (!i) { await wait(900); await snap('after'); }
}
await p.tap('#tex'); await wait(200); check('only his own clothes change', await p.evaluate(() => { const o = __g.goblin.outfit; return __g.cast.spots.every((s) => s.g.outfit !== o); }));
const me = (await st()).id; await p.touchscreen.tap(200, 90).then(() => p.evaluate(() => { __g.go('course'); })); await wait(600); check('he flies through the vortex', await p.evaluate(() => { const c = document.querySelector('#hero canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return !document.getElementById('load').hidden && n > d.length / 4 * .08; }), me); await snap('load');
await p.waitForFunction('!__g.loading && __g.state().mode === "course"'); await wait(1000); check('only he is on the course', await p.evaluate((id) => __g.goblin.figure.id === id && !__g.scene.getObjectById(__g.cast.group.id), me)); await snap('course');
await p.evaluate(() => { __g.go('studio'); }); await wait(600); check('back in the studio', (await st()).there.filter(Boolean).length === 2); await p.reload(); await p.waitForFunction('window.__g'); await wait(4500); const e = await st(); check('remembered', e.id === me && !e.there.includes(me) && !/Løb ind/.test(e.toast), `${e.id} ${e.there}`); await snap('again');
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); // the browser does not always report that it has closed
console.log(bad.length ? `FAILED: ${bad.join(', ')}` : 'alt ok'); process.exit(bad.length ? 1 : 0);
