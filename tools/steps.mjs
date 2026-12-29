// Footsteps as music in the grey world: every floor its own instrument and tune, every note in harmony with the music. node tools/steps.mjs [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage(); const bad = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad.push(n); };
p.on('pageerror', (e) => check('page error', false, e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.type(), m.text())); await p.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true });
await p.goto((process.argv[2] || 'http://localhost:5199/') + '?debug'); await p.waitForFunction('window.__g'); await p.tap('#snd'); await p.waitForFunction('__g.audio.beats > 2', { timeout: 15000 });
// A real walk with the stick: from the grey floor over all four, round and round
const walk = await p.evaluate(async () => {
  const g = __g, G = g.controls, a = g.audio, play = a.play, log = []; let goal = [0, 0]; g.pos.set(8, 0, 6); G.read = () => { const x = goal[0] - g.pos.x, z = goal[1] - g.pos.z, l = Math.hypot(x, z) || 1; G.x = x / l; G.y = -z / l; G.jump = false; return G; };
  a.play = (n, ...x) => { play(n, ...x); if (n === 'step') log.push({ want: x[2], x: g.pos.x, z: g.pos.z, t: performance.now(), ...a.sung }); };
  for (goal of [[14, 6], [20, 9], [28, 6], [27, -4], [18, -6], [14, -2], [15, 3]]) { const t0 = performance.now(); while (Math.hypot(goal[0] - g.pos.x, goal[1] - g.pos.z) > .8 && performance.now() - t0 < 6000) await new Promise((r) => setTimeout(r, 16)); }
  a.play = play; G.read = () => { G.x = G.y = 0; G.jump = false; return G; }; return { log, fast: log.slice(1).map((q, i) => q.t - log[i].t).sort((x, y) => x - y)[log.length >> 1] };
});
const where = (q) => q.x < 12 ? 'grey' : q.z < 0 ? (q.x < 22 ? 'wood' : 'meadow') : q.x < 22 ? 'wool' : 'choc', L = walk.log, seen = [...new Set(L.map((q) => q.floor))];
check('all five floors sing', seen.length === 5, seen.join()); check('every step is a note of the floor he is on', L.every((q) => q.floor === q.want && (q.floor === where(q) || Math.min(Math.abs(q.x - 12), Math.abs(q.x - 22), Math.abs(q.z)) < .5)), `${L.length} steps, one every ${Math.round(walk.fast)} ms`);
// Every floor for a longer while: chords, repeats, range, loudness
const all = await p.evaluate(async () => {
  const a = __g.audio, o = {}; for (const f of ['grey', 'wood', 'meadow', 'wool', 'choc']) { const q = []; const top = a.peak(40 * 170, 'sfx'); for (let i = 0; i < 40; i++) { a.play('step', 'grass', 1, f); q.push(a.sung); await new Promise((r) => setTimeout(r, 170)); } o[f] = { q, peak: (await top).peak }; } o.music = (await a.peak(3000, 'music')).peak; return o;
});
const TRIAD = { Dm: [2, 5, 9], C: [0, 4, 7], F: [5, 9, 0], Am: [9, 0, 4], Bb: [10, 2, 5], G: [7, 11, 2] };
for (const f of ['grey', 'wood', 'meadow', 'wool', 'choc']) {
  const { q, peak } = all[f], same = q.slice(1).filter((s, i) => s.m === q[i].m).length, rub = q.filter((s) => { const c = TRIAD[s.chord], k = s.m % 12; return !c.includes(k) && c.some((x) => [1, 11].includes((x - k + 12) % 12)); }).length;
  check(`${f}: in harmony, no note twice in a row, a real tune`, !rub && !same && new Set(q.map((s) => s.m)).size >= 7, `${q.map((s) => s.m).join(' ')} | chord notes ${Math.round(q.filter((s) => s.chordal).length / q.length * 100)}%`); check(`${f}: neither lost nor too loud`, peak > .12 && peak < .75, peak);
}
check('places kept', (await p.evaluate(() => { const a = __g.audio; a.play('step', 'grass', 1, 'wood'); const x = a.sung.at; a.play('step', 'grass', 1, 'choc'); a.play('step', 'grass', 1, 'wood'); return a.sung.at === (x + 1) % 64; })));
console.log('music peak', all.music); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); console.log(bad.length ? `FAILED: ${bad.join(', ')}` : 'alt ok'); process.exit(bad.length ? 1 : 0);
