// Sofie's own run: planted boots, a heavy head that falls back when she sets off and forward when she brakes, never a jerk; the others run as before. node tools/run.mjs [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), url = (process.argv[2] || 'http://localhost:5199/') + '?debug', bad = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad.push(n); };
const open = async (id) => {
  const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', (e) => check('page error', false, e.message)); await p.setViewport({ width: 390, height: 844 }); await p.goto(url); await p.evaluate((id) => { localStorage.setItem('goblin-first', 'flora'); localStorage.setItem('goblin-figure', id); }, id); await p.reload(); await p.waitForFunction('window.__g', { timeout: 40000 });
  await p.evaluate(() => {
    const g = window.g = __g, G = g.controls; g.stop(); window.S = [0, 0, 0]; G.read = () => { [G.x, G.y, G.jump] = S; S[2] = 0; return G; }; const e = new g.THREE.Euler(), v = new g.THREE.Vector3();
    window.home = () => { S = [0, 0, 0]; g.pos.set(-4, 0, 6); g.vel.set(0, 0, 0); g.goblin.still(); g.tick(60); for (let i = 0; i < 60; i++) g.tick(1); };
    /** n steps of 1/120 s, one picture each: head angle, and both soles. */
    window.go = (n) => Array.from({ length: n }, () => { g.tick(1); const o = g.goblin; return { head: e.copy(o.head.rotation).x * 57.2958, side: o.head.rotation.y * 57.2958, run: o.run, feet: o.legs.map((L) => { L.foot.updateWorldMatrix(true, false); const a = L.foot.localToWorld(v.set(0, -.33, .30)).toArray(), c = L.foot.localToWorld(v.set(0, -.33, -.19)).toArray(); return [a, c]; }) }; });
  }); return [c, p];
};
const one = async (id) => {
  const [c, p] = await open(id), name = (s) => `${id}: ${s}`;
  const r = await p.evaluate(() => {
    const o = {}; home(); const rest = go(1)[0].head; S = [1, 0, 0]; const set = go(60), mid = go(300); S = [0, 0, 0]; const stop = go(60), after = go(180); o.rest = rest; o.back = Math.min(...set.map((q) => q.head)) - rest; o.run = mid.slice(60).map((q) => q.head); o.front = Math.max(...stop.map((q) => q.head)) - rest; o.end = after.at(-1).head - rest;
    // Slip: how far the sole that stands flat moves in a picture, compared to how far she runs
    const slip = []; for (let i = 61; i < 300; i++) for (const k of [0, 1]) { const [A, B] = mid[i].feet[k], [a, b] = mid[i - 1].feet[k]; for (const [q, w] of [[A, a], [B, b]]) if (q[1] < .012 && w[1] < .012) slip.push(Math.abs(q[0] - w[0]) * 120); } slip.sort((x, y) => x - y); o.slip = slip[Math.floor(slip.length * .8)]; o.many = slip.length;
    // Wild: a new direction every few pictures, then turning about on the spot
    const sharp = (L) => { let m = 0; for (let i = 2; i < L.length; i++) m = Math.max(m, Math.abs(L[i].head - 2 * L[i - 1].head + L[i - 2].head) * 14400); return m; }; home(); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, W = []; for (let i = 0; i < 120; i++) { const a = rnd() * 6.283, k = rnd() < .3 ? 0 : rnd(); S = [Math.cos(a) * k, Math.sin(a) * k, 0]; W.push(...go(2 + Math.floor(rnd() * 14))); g.pos.x = Math.max(-9, Math.min(-1, g.pos.x)); g.pos.z = Math.max(2, Math.min(9, g.pos.z)); }
    o.sharp = sharp(W); o.far = [Math.min(...W.map((q) => q.head)) - rest, Math.max(...W.map((q) => q.head)) - rest];
    home(); const T = []; for (let i = 0; i < 240; i++) { const a = i / 12; S = [Math.cos(a) * .06, Math.sin(a) * .06, 0]; T.push(...go(1)); } o.spot = Math.max(...T.map((q) => Math.abs(q.head - rest)));
    const sum = [0, .13, .37, .61, .88].map((ph) => Object.values(g.goblin.pose(ph)).reduce((x, y, i) => x + y * (i + 1), 0)); o.sum = +sum.reduce((x, y) => x + y).toFixed(6); return o;
  });
  console.log(id, JSON.stringify({ ...r, run: [Math.min(...r.run), Math.max(...r.run)] }));
  if (id === 'flora') {
    check(name('the head falls back when she sets off'), r.back < -14 && r.back > -48, r.back.toFixed(1)); check(name('and comes forward when she brakes'), r.front > 5 && r.front < 26, r.front.toFixed(1)); check(name('and comes to rest'), Math.abs(r.end) < 3, r.end.toFixed(1));
    check(name('it moves clearly on every step'), Math.max(...r.run) - Math.min(...r.run) > 7); check(name('no jerks, whatever the stick does'), r.sharp < 9000 && r.far[0] > -52 && r.far[1] < 30, `${Math.round(r.sharp)} deg/s2, ${r.far.map(Math.round)}`); check(name('turning about on the spot leaves it in peace'), r.spot < 9, r.spot.toFixed(1));
  } else check(name('runs as before'), r.sum === 19676.602719 && Math.abs(Math.min(...r.run) - BEFORE[id][0]) + Math.abs(Math.max(...r.run) - BEFORE[id][1]) < 1e-6, r.sum);
  if (id === 'flora') check(name('the boot that carries stands still'), r.many > 60 && r.slip < .55, `${r.slip?.toFixed(2)} m/s, ${r.many}`); await c.close();
};
const BEFORE = { bolle: [-15.091505396179626, -13.154599109108581], stilk: [-19.499728935259913, -16.50002690097609] }; // the angles of their heads in the run before she got hers
/** Jump and double jump: the flight itself is the same for all, the second one belongs to Sofie alone, once, and every way of misusing it is tried. */
const hops = async (id) => {
  const [c, p] = await open(id), name = (s) => `${id}: ${s}`;
  const r = await p.evaluate(() => {
    const o = {}, m = g.goblin, top = () => (m.hat && m.pom ? m.pom.position.length() / Math.hypot(...m.pom.home) : 1), q = () => ({ y: g.pos.y, v: g.vel.y, back: m.back || 0, gap: m.puff?.x || 0, h: m.head.rotation.x * 57.3, near: top(), on: g.state().grounded });
    /** Presses at these steps, first one at 0; ends when she stands. */
    const fly = (at, run = 0, more = 0) => { S = [0, 0, 0]; g.tick(260); home(); m.unseen = 0; if (run) { S = [1, 0, 0]; for (let i = 0; i < 90; i++) g.tick(1); } const L = []; let off = false; for (let i = 0; i < 500; i++) { if (at.includes(i)) S[2] = 1; m.unseen = 0; g.tick(1); L.push(q()); off ||= !L.at(-1).on; if (off && L.at(-1).on && !more--) break; } return L; };
    const high = (L) => +Math.max(...L.map((a) => a.y)).toFixed(4), ups = (L) => L.filter((a, i) => i && a.v > L[i - 1].v + .5 && a.v > 3).length;
    const one = fly([0]), two = fly([0, 60]); o.one = high(one); o.steps = one.length; o.ups1 = ups(one); o.two = high(two); o.ups2 = ups(two); o.time = [one.length, two.length]; o.back = Math.min(...two.map((a) => a.h)); o.gap = [Math.max(...one.map((a) => a.gap)), Math.max(...two.map((a) => a.gap))]; o.under = Math.min(...two.map((a) => a.near));
    o.three = ups(fly([0, 40, 80, 100, 120, 140])); o.trembling = ups(fly([0, 3, 6, 10, 14])); o.late = ups(fly([0, 60, 61, 62]));
    { const L = fly([0, one.length - 11], 0, 60); let n = 0, was = false; for (const a of L) { if (!a.on && was && a.v > 5) n++; was = a.on; } o.kept = [ups(L.slice(0, one.length - 3)), n]; } // just before she lands: kept for the ground
    { home(); g.pos.y = 5; g.tick(1); for (let i = 0; i < 40; i++) g.tick(1); S[2] = 1; g.tick(2); o.edge = g.vel.y; const a = g.vel.y; g.tick(20); S[2] = 1; g.tick(2); o.edgeOnce = g.vel.y < a; } // fell off something: she may still jump once
    { const L = fly([0, 60]); for (let i = 0; i < 150; i++) { m.unseen = 0; g.tick(1); } o.rest = [m.puff?.x || 0, m.back || 0, Math.abs(m.puff?.s || 0)]; }
    { fly([0]); S[2] = 1; g.tick(20); g.tick(30); S[2] = 1; g.tick(20); m.still(); o.still = top(); } // moved elsewhere in mid-air
    const jerk = (L) => { let k = 0; for (let i = 2; i < L.length; i++) k = Math.max(k, Math.abs(L[i].h - L[i - 1].h) * 120); return k; }; o.jerk = [jerk(one), jerk(two), jerk(fly([0], 1)), jerk(fly([0, 55], 1))];
    // Wild on both worlds: the stick and the button at random. Nobody may be moved in leaps, get stuck, or leave the world
    let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; o.wild = {};
    g.renderer.render = () => {}; // nobody looks: goes much faster
    for (const w of m.figure.id === 'flora' ? ['studio', 'course'] : []) { if (g.state().mode !== w) g.setMode(w); let far = 0, leap = 0, at = null, was = g.pos.clone(), stuck = 0, alone = 0, d = [0, 0]; for (let i = 0; i < 6000; i++) { if (i % 12 === 0) { const a = rnd() * 6.28; if (rnd() < .5) d = [Math.cos(a), Math.sin(a)]; S[0] = d[0]; S[1] = d[1]; } if (rnd() < .18) S[2] = 1; if (i % 1000 === 0) g.setMode(w); was.copy(g.pos); g.tick(4); const x = Math.hypot(g.pos.x - was.x, g.pos.z - was.z); if (x < 3 && x > leap) { leap = x; at = g.pos.toArray().map((v) => +v.toFixed(1)); } far = Math.max(far, g.pos.y); alone = g.state().grounded ? 0 : alone + 1; stuck = Math.max(stuck, alone); if (!Number.isFinite(g.pos.x + g.pos.y)) { stuck = 1e9; break; } } o.wild[w] = { far: +far.toFixed(1), leap: +leap.toFixed(3), at, stuck }; }
    return o;
  });
  console.log('hop', id, JSON.stringify(r)); const her = id === 'flora';
  check(name('the jump is as high and as long as ever'), r.one === FLIGHT[id][0] && r.steps === FLIGHT[id][1] && r.ups1 === 1, `${r.one} m, ${r.steps}`);
  check(name(her ? 'one more jump in the air, and only one' : 'has no second jump'), r.ups2 === (her ? 2 : 1) && r.three === (her ? 2 : 1) && r.late === (her ? 2 : 1), [r.ups2, r.three, r.late].join());
  check(name('a trembling finger gives one jump'), r.trembling === 1, r.trembling); check(name('pressed just before landing: jumps from the ground'), r.kept[1] === 2 && r.kept[0] === 1, r.kept.join());
  if (her) {
    check(name('she is thrown over backwards'), r.back < -26 && r.back > -45, r.back.toFixed(0)); check(name('and may do it after a fall, once'), r.edge > 5 && r.edgeOnce); check(name('the pompom lifts, more the second time, and never sinks into the hat'), r.gap[0] > .05 && r.gap[1] > r.gap[0] * 1.4 && r.gap[1] < .385 && r.under >= 1 - 1e-9, r.gap.map((v) => v.toFixed(3)).join());
    check(name('and sits still again'), r.rest.every((v) => v < .004) && Math.abs(r.still - 1) < 1e-9, r.rest.join()); check(name('the head moves softly'), Math.max(...r.jerk) < 900, r.jerk.map(Math.round).join());
  }
  for (const w in r.wild) check(name(`wild in the ${w}: nowhere to get stuck`), r.wild[w].stuck < 200 && r.wild[w].leap < .75, JSON.stringify(r.wild[w])); await c.close();
};
const FLIGHT = { bolle: [2.0202, 129], stilk: [2.0202, 142], flora: [2.0202, 129] }; // height, and steps of 1/120 s from the press to the ground
await Promise.all(['flora', 'bolle', 'stilk'].map(one)); await Promise.all(['flora', 'bolle', 'stilk'].map(hops)); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); console.log(bad.length ? 'FAILED' : 'alt ok'); process.exit(bad.length ? 1 : 0);
