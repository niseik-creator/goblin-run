// Touch smoke test in a phone viewport. node tools/play.mjs <outdir> [url]
import puppeteer from 'puppeteer-core';
const out = process.argv[2], url = process.argv[3] || 'http://localhost:5199/';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.type(), m.text())); p.on('pageerror', (e) => console.log('ERR', e.message));
p.on('requestfailed', (r) => console.log('FAILED', r.url()));
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto(url + '?debug#playground'); await p.evaluate(() => localStorage.setItem('goblin-figure', 'flora')); await p.reload(); await p.waitForFunction('window.__g'); // Bolle has no button for clothes
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), snap = (n) => p.screenshot({ path: `${out}/${n}.png` }), st = () => p.evaluate(() => ({ ...__g.state(), x: __g.pos.x, z: __g.pos.z }));
await wait(600); await snap('m1');
const t = await p.touchscreen.touchStart(92, 744); await t.move(135, 720); await wait(700); console.log('joystick', await st()); await snap('m2'); await t.end();
await p.tap('#tex'); await wait(700); await snap('m3');
const t0 = Date.now(); await p.touchscreen.tap(200, 90).then(() => p.evaluate(() => { __g.go('course'); })); await wait(260); await snap('load'); await p.waitForFunction('!__g.loading && __g.state().mode === "course"'); console.log('banen klar efter ms', Date.now() - t0); await wait(900); await snap('m4');
const t2 = await p.touchscreen.touchStart(92, 744); await t2.move(92, 690); await wait(1500); console.log('bane', await st()); await p.touchscreen.tap(320, 746); await wait(200); console.log('hop', await st()); await snap('m5'); await t2.end();
const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 > 2000 ? r(n / 2) : requestAnimationFrame(f); }; f(); })); console.log('fps', fps, await p.evaluate(() => __g.drawn));
// Autopilot: proves that the whole course can be completed with the real physics
console.log(await p.evaluate(() => {
  const g = __g; g.stop(); g.setMode('course'); const G = g.controls, W = g.worlds.course, raft = W.solids.find((s) => s.dz !== undefined);
  let inp = { x: 0, y: 0, jump: false }; G.read = () => { G.x = inp.x; G.y = inp.y; G.jump = inp.jump; inp.jump = false; return G; };
  const log = []; const go = (x, z, { jumpAt = 0, max = 900, r = .3 } = {}) => {
    let n = 0, j = false; while (n++ < max) {
      const dx = x - g.pos.x, dz = z - g.pos.z, d = Math.hypot(dx, dz); if (d < r && g.state().grounded) break; const s = Math.min(1, d / .5 + .2);
      inp.x = dx / d * s; inp.y = -dz / d * s; if (jumpAt && !j && d < jumpAt) { inp.jump = true; j = true; } g.tick(1);
      if (g.state().won) return true;
    } log.push([x, z, n > max ? 'TIMEOUT' : 'ok', +g.pos.x.toFixed(1), +g.pos.y.toFixed(1), +g.pos.z.toFixed(1)]); return n <= max; };
  const wait = (f) => { inp.x = inp.y = 0; let n = 0; while (!f() && n++ < 3000) g.tick(1); };
  go(0, -3.2); go(0, -14); go(2.6, -19); go(5.6, -21.6); go(7.2, -23.4, { jumpAt: 2.2 }); go(10, -25.9, { jumpAt: 3 }); go(13, -27.7, { jumpAt: 3 }); go(15.6, -29.3, { jumpAt: 3 });
  go(18, -30.4); go(18, -36, { max: 600 }); go(18, -37.3, { r: .15 });
  wait(() => raft.z > -40.5 && raft.dz > 0); go(18, -40.3, { jumpAt: 2.9, r: .8 }); wait(() => raft.z < -43.9 && raft.dz < 0);
  go(18, -47.2, { jumpAt: 3.2, r: .4 }); log.push(['beam', g.state().grounded]);
  for (const [x, z] of [[15.2, -48], [13.8, -51.8], [7.4, -54.6], [5.2, -55], [4.4, -53.4], [1.2, -47.8], [.2, -46.4]]) go(x, z);
  go(-2.9, -45, { jumpAt: 2.6 }); go(-5.7, -43, { jumpAt: 2.8 }); go(-8, -40.5, { jumpAt: 3 }); go(-8.6, -37.6, { jumpAt: 3 }); const done = go(-11.2, -37.4, { r: .1 });
  return JSON.stringify({ done, state: g.state(), log });
}));
await snap('m6');
// The glade: the flying mushroom starts the dance, running away ends it, and it comes back
console.log('dans', await p.evaluate(() => {
  const g = __g, G = g.controls, d = g.worlds.course.disco; g.setMode('course'); let x = 0, y = 0; G.read = () => { G.x = x; G.y = y; G.jump = false; return G; };
  const go = (X, Z, r = .3) => { let n = 0; while (n++ < 900) { const a = X - g.pos.x, b = Z - g.pos.z, l = Math.hypot(a, b); if (l < r || g.state().disco) break; x = a / l; y = -b / l; g.tick(1); } x = y = 0; return n < 900; }, run = (n) => { for (let i = 0; i < n; i++) g.tick(1); };
  const way = [[0, -14], [-5.6, -17.8], [-9.4, -18.2], [d.x, d.z]].map(([a, b]) => go(a, b)), started = g.state().disco; run(1700); const middle = g.state().disco; run(300); const over = !g.state().disco;
  run(500); const waits = d.taken; go(-6.5, -17.9); const back = !d.taken; go(d.x, d.z); const again = g.state().disco; run(150); y = -1; run(30); return JSON.stringify({ way, started, middle, over, waits, back, again, ranAway: !g.state().disco });
}));
// The gingerbread house: over the bridge, a hop on every jelly friend, each with its own voice, and nobody walks through the walls
console.log('hus', await p.evaluate(() => {
  const g = __g, G = g.controls, W = g.worlds.course, sung = [], play = g.audio.play; g.setMode('course'); let x = 0, y = 0, jump = false; G.read = () => { G.x = x; G.y = y; G.jump = jump; jump = false; return G; }; g.audio.play = (n, ...a) => { if (n === 'silly' && a[1] === 1) sung.push(a[0]); play(n, ...a); };
  const go = (X, Z, hop = 0) => { let n = 0, j = false; while (n++ < 900) { const a = X - g.pos.x, b = Z - g.pos.z, l = Math.hypot(a, b), s = Math.min(1, l / .5 + .15); if (l < .25 && g.state().grounded) break; x = a / l * s; y = -b / l * s; if (hop && !j && l < hop) j = jump = true; g.tick(1); } x = y = 0; return n < 900; };
  const way = [[0, -14], [.6, -22], [2, -24.4], [2.8, -28], [3.7, -32.4]].every(([a, b]) => go(a, b)); for (const j of W.jellies) go(j.x, j.z, 1.1);
  go(3.9, -33.2); let near = 9; for (let i = 0; i < 300; i++) { const a = 4.6 - g.pos.x, b = -37.2 - g.pos.z, l = Math.hypot(a, b); near = Math.min(near, l); x = a / l; y = -b / l; g.tick(1); } g.audio.play = play; return JSON.stringify({ way, sung: sung.join(''), all: new Set(sung).size === 7, walls: near > 1.4 });
}));
// The same victory every time: a spin in the air and a pose
console.log('sejr', await p.evaluate(() => { const g = __g, o = []; for (let i = 0; i < 3; i++) { g.setMode('course'); g.pos.set(-11.2, 4.95, -36.9); g.vel.set(0, 0, 0); let turn = 0, smile = false; for (let k = 0; k < 600; k++) { g.tick(1); turn = Math.max(turn, g.goblin.turn); smile ||= g.goblin.smile.visible; } o.push([g.state().won, +turn.toFixed(1), smile]); } return JSON.stringify(o); }));
// Out of balance only at an edge: in front, behind, and not in the middle of the island or while running
console.log('kant', await p.evaluate(() => {
  const g = __g, G = g.controls; let y = 0; g.setMode('course'); G.read = () => { G.x = 0; G.y = y; G.jump = false; return G; };
  const at = (x, z, h) => { g.pos.set(x, 0, z); g.vel.set(0, 0, 0); g.heading = h; for (let i = 0; i < 60; i++) g.tick(1); return g.goblin.edge; };
  const o = { front: at(-5.35, 0, -Math.PI / 2), behind: at(-5.35, 0, Math.PI / 2), left: at(-5.35, 0, Math.PI), right: at(-5.35, 0, 0), middle: at(0, 1, 0), bridge: at(0, -9, Math.PI) }; at(-5.35, 0, Math.PI / 2); G.read = () => { G.x = 1; G.y = 0; return G; }; for (let i = 0; i < 80; i++) g.tick(1); o.steppedBack = g.goblin.edge; o.rest = +g.goblin.tip.toFixed(2); return JSON.stringify(o);
}));
// Setting off from a rest, also a short one, leaves exactly one print under each boot; hopping on the spot does not pile them up
const pairs = await p.evaluate(() => {
  const g = __g, G = g.controls; let x = 0, jump = false; g.setMode('course'); G.read = () => { G.x = x; G.y = 0; G.jump = jump; jump = false; return G; };
  const run = (n, X = 0) => { x = X; for (let i = 0; i < n; i++) g.tick(1); }, feet = () => g.goblin.legs.map((l) => { const v = l.foot.getWorldPosition(new g.THREE.Vector3()); return [v.x, v.z, l.s]; });
  const off = (move) => { const f = feet(), n = g.trail.list.length; move(); const l = g.trail.list; return f.every(([a, b, s]) => l.filter((q) => q[2] === s && Math.hypot(q[0] - a, q[1] - b) < .12).length === 1) && l.length <= n + 2; };
  run(60); const o = { run: off(() => run(4, 1)) }; run(40, 1); run(42); o.again = off(() => run(4, -1)); run(20, -1); run(400); o.jump = off(() => { jump = true; run(30); }); run(150); const n = g.trail.list.length; jump = true; run(30); o.noPile = g.trail.list.length === n; return o;
}); console.log('par', JSON.stringify(pairs)); if (!Object.values(pairs).every(Boolean)) process.exitCode = 1;
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); // the browser does not always report that it has closed
process.exit(process.exitCode || 0);
