// Footsteps as music in the grey world: every floor its own instrument and tune, every note in harmony with the music. node tools/steps.mjs [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage(); const bad = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad.push(n); };
p.on('pageerror', (e) => check('page error', false, e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.type(), m.text())); await p.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true });
await p.goto((process.argv[2] || 'http://localhost:5199/') + '?debug#playground'); await p.waitForFunction('window.__g'); await p.tap('#snd'); await p.waitForFunction('__g.audio.ready && __g.audio.beats > 2', { timeout: 20000 });
// A real walk with the stick: from the grey floor over all four, round and round
const walk = await p.evaluate(async () => {
  const g = __g, G = g.controls, a = g.audio, play = a.play, log = []; let goal = [0, 0]; g.pos.set(8, 0, 6); G.read = () => { const x = goal[0] - g.pos.x, z = goal[1] - g.pos.z, l = Math.hypot(x, z) || 1; G.x = x / l; G.y = -z / l; G.jump = false; return G; };
  a.play = (n, ...x) => { play(n, ...x); if (n === 'step') log.push({ want: x[2], x: g.pos.x, z: g.pos.z, t: performance.now(), ...a.sung }); };
  for (goal of [[14, 7], [24.5, 7], [22.5, 4], [22.5, -5], [26, -5], [14, -5]]) { const t0 = performance.now(); while (Math.hypot(goal[0] - g.pos.x, goal[1] - g.pos.z) > .8 && performance.now() - t0 < 6000) await new Promise((r) => setTimeout(r, 16)); }
  a.play = play; G.read = () => { G.x = G.y = 0; G.jump = false; return G; }; return { log, fast: log.slice(1).map((q, i) => q.t - log[i].t).sort((x, y) => x - y)[log.length >> 1] };
});
const where = (q) => q.x < 12 ? 'grey' : q.z < 0 ? (q.x < 22 ? 'wood' : 'meadow') : q.x < 22 ? 'wool' : 'choc', L = walk.log, seen = [...new Set(L.map((q) => q.floor))];
check('all five floors sing', seen.length === 5, seen.join()); check('every step is a note of the floor he is on', L.every((q) => q.floor === q.want && (q.floor === where(q) || Math.min(Math.abs(q.x - 12), Math.abs(q.x - 22), Math.abs(q.z)) < .5)), `${L.length} steps, one every ${Math.round(walk.fast)} ms`);
// Every floor for a longer while: chords, repeats, range, loudness
const all = await p.evaluate(async () => {
  const a = __g.audio, o = {}; for (const f of ['grey', 'wood', 'meadow', 'wool', 'choc']) { const q = []; const top = a.peak(32 * 170, 'sfx'); for (let i = 0; i < 32; i++) { a.play('step', 'grass', 1, f); q.push(a.sung); await new Promise((r) => setTimeout(r, 170)); } o[f] = { q, peak: (await top).peak }; } o.music = (await a.peak(3000, 'music')).peak; return o;
});
const TRIAD = { Dm: [2, 5, 9], C: [0, 4, 7], F: [5, 9, 0], Am: [9, 0, 4], Bb: [10, 2, 5], G: [7, 11, 2] };
for (const f of ['grey', 'wood', 'meadow', 'wool', 'choc']) {
  const { q, peak } = all[f], same = q.slice(1).filter((s, i) => s.m === q[i].m).length, rub = q.filter((s) => { const c = TRIAD[s.chord], k = s.m % 12; return !c.includes(k) && c.some((x) => [1, 11].includes((x - k + 12) % 12)); }).length;
  check(`${f}: in harmony, no note twice in a row, a real tune`, !rub && !same && new Set(q.map((s) => s.m)).size >= 7, `${q.map((s) => s.m).join(' ')} | chord notes ${Math.round(q.filter((s) => s.chordal).length / q.length * 100)}%`); check(`${f}: neither lost nor too loud`, peak > .12 && peak < .75, peak);
}
// Three jelly friends on every floor: jump on each of them, and walk from one to the next
const pals = await p.evaluate(async () => {
  const g = __g, G = g.controls, a = g.audio, play = a.play, W = g.worlds.studio, out = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)); let goal = [0, 0], jump = false, heard = []; a.play = (n, ...x) => { play(n, ...x); if (n === 'friend') heard.push(x.join(':')); };
  G.read = () => { const x = goal[0] - g.pos.x, z = goal[1] - g.pos.z, l = Math.hypot(x, z) || 1, s = Math.min(1, l / .5); G.x = x / l * s; G.y = -z / l * s; G.jump = jump; jump = false; return G; };
  for (const f of ['wood', 'meadow', 'wool', 'choc']) {
    const J = W.jellies.filter((j) => j.play?.[1] === f), o = out[f] = { n: J.length, peaks: [] };
    for (const j of J) { goal = [j.x, j.z + 2.6]; g.pos.set(...[j.x, 0, j.z + 2.6]); g.vel.set(0, 0, 0); await wait(200); const top = a.peak(1300, 'sfx'); heard = []; goal = [j.x, j.z]; await wait(170); jump = true; await wait(1100); o[j.play[2]] = heard.includes(`${f}:${j.play[2]}:1`) && g.pos.y > .2; o.peaks.push((await top).peak); }
    heard = []; g.pos.set(J[0].x, J[0].solid.top, J[0].z); g.vel.set(0, 0, 0); goal = [J[0].x, J[0].z]; await wait(120); for (const j of [J[1], J[2]]) { goal = [j.x, j.z]; await wait(600); } o.walked = [1, 2].every((n) => heard.some((h) => h.startsWith(`${f}:${n}:`)));
  } a.play = play; return out;
});
for (const [f, o] of Object.entries(pals)) check(`${f}: three jelly friends sing when he jumps and walks on them`, o.n === 3 && o[0] && o[1] && o[2] && o.walked && Math.max(...o.peaks) < .85, JSON.stringify(o));
// Jumps on the run, single and double: no note for the foot that lands, the next step sings again and the tune goes on from where it was
const hops = await p.evaluate(async () => {
  const g = __g, G = g.controls, a = g.audio, play = a.play, W = g.worlds.studio, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = []; let x = 1, press = false; G.read = () => { G.x = x; G.y = 0; G.jump = press; return G; };
  for (let i = 0; i < 9; i++) { let last = null, first = null, prints = 0; g.pos.set(2, 0, 4.4); g.vel.set(0, 0, 0); x = 1; let down = 0; a.play = (n, ...q) => { play(n, ...q); if (n === 'step') { if (!down) last = a.sung.at; else first ??= [performance.now() - down, a.sung.at]; } };
    await wait(520 + i * 37); press = true; await wait(60); press = false; if (i % 3 === 2) { await wait(330); press = true; await wait(60); press = false; } await wait(80); while (!g.state().grounded) await new Promise(requestAnimationFrame); down = performance.now(); await wait(640); x = 0; out.push([first && Math.round(first[0]), last, first?.[1]]); await wait(120); }
  a.play = play; G.read = () => { G.x = G.y = 0; G.jump = false; return G; }; return out;
});
check('a landing is no step, the first step after it is', hops.every(([ms]) => ms > 130 && ms < 480), JSON.stringify(hops));
// Levels: up the steps and down over the edges. The tune takes a breath where he is in the air, and stays on the beat
const hills = await p.evaluate(async () => {
  const g = __g, G = g.controls, a = g.audio, play = a.play, out = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)); let x = 0; G.read = () => { G.x = x; G.y = 0; G.jump = false; return G; };
  for (const [f, X, Z, d] of [['wood', 12.5, -10.2, 1], ['meadow', 22.5, -9.9, 1], ['wool', 12.5, 1.8, 1], ['choc', 22.5, 9.5, 1]]) {
    g.pos.set(X, 0, Z); g.vel.set(0, 0, 0); await wait(300); const t = []; let top = 0; a.play = (n, ...q) => { play(n, ...q); if (n === 'step' && q[2] === f) t.push([performance.now(), a.sung.late * 1000]); };
    x = d; const t0 = performance.now(); while (performance.now() - t0 < 2900) { await wait(16); top = Math.max(top, g.pos.y); } x = 0; out[f] = { top: +top.toFixed(2), gaps: t.slice(1).map((q, i) => Math.round(q[0] - t[i][0])), late: Math.round(Math.max(...t.slice(1).map((q) => Math.abs(q[1])))) };
  } a.play = play; return out;
});
for (const [f, o] of Object.entries(hills)) check(`${f}: up and down the levels, step by step`, o.top > .5 && o.gaps.length >= 3 && Math.min(...o.gaps) > 100, JSON.stringify(o));
// A short fall can fit between two steps, so not every floor needs a pause
check('the tune takes a breath where he is in the air', Object.values(hills).filter((o) => Math.max(...o.gaps) > 380).length >= 3);
check('places kept', (await p.evaluate(() => { const a = __g.audio; a.play('step', 'grass', 1, 'wood'); const x = a.sung.at; a.play('step', 'grass', 1, 'choc'); a.play('step', 'grass', 1, 'wood'); return a.sung.at === (x + 1) % 64; })));
console.log('music peak', all.music); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); console.log(bad.length ? `FAILED: ${bad.join(', ')}` : 'alt ok'); process.exit(bad.length ? 1 : 0);
