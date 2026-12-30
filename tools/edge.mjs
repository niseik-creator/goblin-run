// Stops at many edges from many directions, with all figures, and looks for jerks and restarts in the wobble. node tools/edge.mjs [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }); const url = (process.argv[2] || 'http://localhost:5199/') + '?debug#playground';
const run = async (id) => {
  const c = await b.createBrowserContext(), p = await c.newPage(); let errors = 0; p.on('pageerror', (e) => { errors++; console.log('ERR', e.message); }); await p.setViewport({ width: 200, height: 200 }); await p.goto(url); await p.evaluate((i) => { localStorage.setItem('goblin-figure', i); localStorage.setItem('goblin-first', 'flora'); }, id); await p.reload(); await p.waitForFunction('window.__g'); if (await p.evaluate(() => __g.goblin.figure.id) !== id) throw Error(`not ${id}`); await p.evaluate(() => { __g.go('course'); }); await p.waitForFunction('!__g.loading&&__g.state().mode==="course"', { polling: 100 });
  const r = await p.evaluate(() => {
    const g = __g, G = g.controls; g.stop(); g.renderer.render = () => {}; let x = 0, y = 0; G.read = () => { G.x = x; G.y = y; G.jump = false; return G; }; let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const bones = []; g.goblin.traverse((o) => { if (o !== g.goblin && (!o.isMesh || o.children.length)) bones.push(o); }); const Q = bones.map((o) => o.quaternion.clone()), P = g.goblin.position.clone(); let worst = 0, stops = 0, wobbles = 0, switches = 0, jerks = 0, starts = 0; const bad = [];
    for (const mode of ['course', 'studio']) {
      g.setMode(mode); clearTimeout(0); const S = g.worlds[mode].solids.filter((s) => s.dz === undefined && !s.edge && !s.high && !s.throws && (s.r || Math.min(s.hx, s.hz) > .2) && s.top > -1 && (mode === 'course' || s.top > .1));
      for (let n = 0; n < (mode === 'course' ? 70 : 30); n++) {
        const s = S[Math.floor(rnd() * S.length)], a = rnd() * 6.283, back = .02 + rnd() * .4; let X, Z; // a spot just inside the edge
        if (s.r) { X = s.x + Math.sin(a) * (s.r - back); Z = s.z + Math.cos(a) * (s.r - back); } else { const side = Math.floor(rnd() * 4), t = (rnd() * 2 - 1) * (rnd() < .4 ? .97 : .7), u = side < 2 ? (side ? 1 : -1) * (s.hx - back) : t * s.hx, v = side < 2 ? t * s.hz : (side === 2 ? 1 : -1) * (s.hz - back), c = Math.cos(s.yaw), k = Math.sin(s.yaw); X = s.x + u * c + v * k; Z = s.z + v * c - u * k; }
        g.pos.set(X, s.top, Z); g.vel.set(0, 0, 0); g.heading = rnd() * 6.283; for (let i = 0; i < 30; i++) g.tick(1);
        const h = rnd() * 6.283, run = 2 + Math.floor(rnd() * 9); for (let i = 0; i < run; i++) { x = Math.sin(h) * .6; y = -Math.cos(h) * .6; g.tick(1); } x = y = 0; for (let i = 0; i < 22; i++) g.tick(1);
        if (!g.state().grounded || g.state().won || g.state().disco) continue; stops++; bones.forEach((o, i) => Q[i].copy(o.quaternion)); P.copy(g.goblin.position); let e = g.goblin.edge, sw = 0, top = 0, t0 = g.goblin.rimT;
        for (let i = 0; i < 200; i++) {
          if (n % 3 === 0 && (i === 60 || i === 61)) { x = Math.sin(h + 1) * .2; y = .1; } else x = y = 0; // sometimes a finger brushes the stick
          g.tick(1); let m = 0; bones.forEach((o, k) => { m = Math.max(m, Q[k].angleTo(o.quaternion) * 57.3); Q[k].copy(o.quaternion); }); if (i > 1) { top = Math.max(top, m); if (P.distanceTo(g.goblin.position) > .07) top = Math.max(top, 99); } P.copy(g.goblin.position);
          if (g.goblin.edge !== e) { sw++; e = g.goblin.edge; } if (g.goblin.rimT < t0 && g.goblin.tip > .1) starts++; t0 = g.goblin.rimT;
        }
        if (e) wobbles++; switches += sw; worst = Math.max(worst, top); if (top > 6 || sw > 4) { jerks++; if (bad.length < 4) bad.push([mode, s.r ? 'round' : 'box', +top.toFixed(0), sw, e]); }
      }
    }
    return { stops, wobbles, jerks, switches, starts, worst: +worst.toFixed(1), bad };
  }); await c.close(); return { id, ...r, ok: !errors && !r.jerks && !r.starts && r.wobbles > 10 };
};
const all = await Promise.all(['bolle', 'stilk', 'flora'].map(run)); for (const r of all) console.log('kant', JSON.stringify(r)); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(all.every((r) => r.ok) ? 0 : 1);
