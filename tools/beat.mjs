// Does he run on the beat? All three figures, both worlds, running and strolling, with starts, turns and jumps. node tools/beat.mjs [url]
import puppeteer from 'puppeteer-core';
const url = (process.argv[2] || 'http://localhost:5199/') + '?debug#playground', b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }); let bad = 0;
const p = await b.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); await p.setViewport({ width: 240, height: 400, isMobile: true, hasTouch: true });
for (const id of ['bolle', 'stilk', 'flora']) {
  await p.goto(url); await p.evaluate((i) => { localStorage.setItem('goblin-figure', i); localStorage.setItem('goblin-first', 'flora'); }, id); await p.reload(); await p.waitForFunction('window.__g'); if (await p.evaluate(() => __g.goblin.figure.id) !== id) throw Error(`not ${id}`); await p.tap('#snd'); await p.waitForFunction('__g.audio.ready && __g.audio.beats > .5', { timeout: 20000 });
  const r = await p.evaluate(async () => {
    const g = __g, G = g.controls, a = g.audio, play = a.play; let run = null, x = 0, y = 0, jump = false, slip = []; G.read = () => { G.x = x; G.y = y; G.jump = jump; jump = false; return G; }; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    a.play = (n, ...q) => { play(n, ...q); if (n === 'step' && run) run.push({ t: performance.now(), late: a.sung.late * 1000 }); };
    const go = async (ms, X, Y) => { const mine = run = []; x = X; y = Y; await wait(ms); run = null; x = y = 0; return mine; }, o = {};
    g.pos.set(-8, 0, 4); await wait(500); o.run = await go(3000, 1, 0); await wait(400); o.turn = []; for (const [X, Y] of [[-1, 0], [0, 1], [-1, 0], [0, -1]]) o.turn.push(...await go(750, X, Y));
    await wait(400); g.pos.set(0, 0, 4); o.stroll = await go(3000, .4, 0); await wait(300); g.pos.set(-8, 0, 6); run = o.jump = []; x = 1; await wait(500); jump = true; await wait(2400); x = 0; run = null; return o;
  });
  for (const [k, q] of Object.entries(r)) {
    const e = q.map((s) => Math.abs(s.late)).slice(k === 'stroll' ? 2 : k === 'run' ? 1 : 0).filter((n) => n >= 0).sort((m, n) => m - n), gap = q.slice(1).map((s, i) => s.t - q[i].t).sort((m, n) => m - n)[q.length >> 1], mid = e[e.length >> 1], most = e[Math.floor(e.length * .9)], ok = q.length > 3 && (k === 'run' || k === 'stroll' ? most < 22 && mid < 15 : mid < 25); if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', id, k, `${q.length} steps, one every ${Math.round(gap)} ms; from the beat: middle ${mid?.toFixed(0)} ms, nine of ten within ${most?.toFixed(0)} ms |`, q.map((s) => Math.round(s.late)).join(' '));
  }
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); console.log(bad ? 'FAILED' : 'alt ok'); process.exit(bad ? 1 : 0);
