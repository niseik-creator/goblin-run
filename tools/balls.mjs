// The slime balls: kicked on foot, every landing a note in time and in harmony, fading like an echo until they lie still. node tools/balls.mjs [url]
import puppeteer from 'puppeteer-core';
const bad = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad.push(n); }, b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const url = (process.argv[2] || 'http://localhost:5199/') + '?debug', open = async () => { const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', (e) => check('page error', false, e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.type(), m.text().slice(0, 300))); await p.setViewport({ width: 390, height: 700, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); await p.goto(url); await p.waitForFunction('window.__g', { timeout: 20000 }); return p; };
// In real time with sound: he runs into each of them once
const p = await open(); await p.tap('#snd'); await p.waitForFunction('__g.audio.ready && __g.audio.beats > 1', { timeout: 20000 });
const r = await p.evaluate(async () => {
  const g = __g, a = g.audio, G = g.controls, B = g.worlds.studio.balls, play = a.play, out = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)); let go = 0, log = null; G.read = () => { G.x = go; G.y = 0; G.jump = false; return G; };
  a.play = (n, ...x) => { play(n, ...x); if (n === 'ball' && log) log.push({ ...a.hopped, at: performance.now() }); };
  for (const q of B.list) { B.home(); await wait(50); g.pos.set(q.x - 1.6, 0, q.z); g.vel.set(0, 0, 0); g.heading = Math.PI / 2; log = []; go = 1; const loud = a.peak(3000, 'sfx'); for (let i = 0; i < 100 && !q.a; i++) await wait(10); go = 0; g.pos.set(0, 0, 9); g.vel.set(0, 0, 0); const from = q.x; const t0 = performance.now(); while (q.a && performance.now() - t0 < 8000) await wait(20); const x = q.x, z = q.z; await wait(150); out.push({ i: q.i, log, far: Math.hypot(q.x - q.home[0], q.z - q.home[1]), still: q.x === x && q.z === z && !q.a, loud: (await loud).peak }); }
  // and one of them a second time, from where it lies
  const q = B.list[0]; B.home(); const again = []; for (let k = 0; k < 2; k++) { g.pos.set(q.x - 1, 0, q.z); g.vel.set(0, 0, 0); log = []; go = 1; for (let i = 0; i < 100 && !q.a; i++) await wait(10); go = 0; g.pos.set(0, 0, 9); g.vel.set(0, 0, 0); await wait(5200); again.push(log.length); } a.play = play; return { out, again };
});
const TRIAD = { Dm: [2, 5, 9], C: [0, 4, 7], F: [5, 9, 0], Am: [9, 0, 4], Bb: [10, 2, 5], G: [7, 11, 2] };
for (const { i, log, far, still, loud } of r.out) {
  const late = log.slice(1).map((q) => q.off * 288).sort((x, y) => x - y);
  check(`ball ${i}: one kick, an echo of ${log.length} notes on ${[...new Set(log.map((q) => q.floor))]}, then still`, log.length >= 10 && log.length <= 17 && still && far > 1 && log.every((q, k) => q.n === k && q.who === i), `${far.toFixed(1)} m, peak ${loud}`);
  check(`ball ${i}: softer every time, in the chord, on the beat`, log.every((q, k) => !k || q.a < log[k - 1].a) && log.every((q) => TRIAD[q.chord].includes(q.m % 12)) && late[Math.floor(late.length * .8)] < 12 && loud < .95, `off the beat, most: ${late.at(-1)?.toFixed(1)} ms | ${log.map((q) => q.m).join(' ')}`);
}
check('it can be kicked again where it lies', r.again.every((n) => n >= 10), r.again.join());
// In quick time: chased about at random for a long while
const f = await (await open()).evaluate(() => {
  const g = __g, G = g.controls, S = g.worlds.studio, B = S.balls; g.stop(); let x = 0, y = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; G.read = () => { G.x = x; G.y = y; G.jump = rnd() < .004; return G; };
  const over = (s, X, Z) => { const dx = X - s.x, dz = Z - s.z; if (s.r) return Math.hypot(dx, dz) < s.r - .12; const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(dx * c - dz * n) < s.hx - .12 && Math.abs(dx * n + dz * c) < s.hz - .12; };
  const o = { kicks: 0, out: 0, inside: 0, jump: 0, floors: new Set() }, [x0, x1, z0, z1] = S.bound; let was = B.list.map((q) => [q.x, q.y, q.z, 0]);
  for (let k = 0; k < 120 * 240; k++) {
    const q = B.list[Math.floor(k / 1440) % 5], dx = q.x - g.pos.x, dz = q.z - g.pos.z, l = Math.hypot(dx, dz) || 1; if (k % 1440 === 0) { g.pos.set(Math.max(x0, q.x - 2), 3, q.z); g.vel.set(0, 0, 0); } x = dx / l; y = -dz / l; g.tick(1);
    B.list.forEach((b, i) => { const w = was[i]; if (b.n === 0 && b.t < .009) o.kicks++; if (!(b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1 && b.y > -.01)) o.out++; if (S.solids.some((s) => s.top > b.y + .25 && over(s, b.x, b.z))) o.inside++; o.jump = Math.max(o.jump, Math.hypot(b.x - w[0], b.z - w[2])); o.floors.add(b.tune); was[i] = [b.x, b.y, b.z]; });
  }
  x = y = 0; g.pos.set(0, 0, 9); for (let k = 0; k < 120 * 9; k++) g.tick(1); return { ...o, floors: [...o.floors].join(), rest: B.list.every((q) => !q.a && S.solids.every((s) => !(s.top > q.y + .25 && over(s, q.x, q.z)))), jump: +o.jump.toFixed(3) };
});
check('chased for four minutes: stays in the world, out of the walls, moves evenly, comes to rest', f.kicks > 40 && !f.out && f.inside < 60 && f.jump < .14 && /* rolling at full speed and pushed softly out of two boxes at once, in a corner */ f.rest, JSON.stringify(f));
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); console.log(bad.length ? 'FAILED' : 'alt ok'); process.exit(bad.length ? 1 : 0);
