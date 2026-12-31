// When the phone closes the page from under the player: does the game go on where one was? And does building a world leave little rubbish behind? node tools/fall.mjs [url]
import puppeteer from 'puppeteer-core';
const url = process.argv[2] || 'http://localhost:5173/', b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), bad = [];
const check = (name, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, x); if (!ok) bad.push(name); }, ready = (p, m) => p.waitForFunction((m) => window.__g && !__g.loading && (!m || __g.state().mode === m) && (m === 'course' || !document.getElementById('start')), { timeout: 40000 }, m);
const open = async () => { const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', (e) => check('page error', false, e.message)); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await p.goto(`${url}?debug`); await ready(p); return p; };
const say = (p) => p.evaluate(() => ({ mode: __g.state().mode, sharp: __g.renderer.getPixelRatio(), run: JSON.parse(sessionStorage.getItem('sofie-run')), log: JSON.parse(localStorage.getItem('sofie-log') || '[]').length }));
/** Leaves the page the way a phone does: no goodbye. */
const drop = async (p, ago = 0) => { const run = await p.evaluate(() => sessionStorage.getItem('sofie-run')); const id = await p.evaluateOnNewDocument((r) => { if (!window.name) sessionStorage.setItem('sofie-run', r); window.name = 'x'; }, JSON.stringify({ ...JSON.parse(run), fell: JSON.parse(run).fell - ago })); await p.evaluate(() => { window.name = ''; }); await p.reload(); await p.removeScriptToEvaluateOnNewDocument(id.identifier); };
await Promise.all([(async () => {
  const p = await open(); let s = await say(p); check('an ordinary start: the castle square, sharp', s.mode === 'arena' && s.sharp === 2 && !s.run.light, JSON.stringify(s));
  await p.evaluate(() => { __g.setMode('studio', true); }); await ready(p, 'studio'); await p.waitForFunction(() => JSON.parse(sessionStorage.getItem('sofie-run')).doing === 'play'); s = await say(p); check('it knows where one is', s.run.mode === 'studio' && s.run.trips === 1 && s.run.open, JSON.stringify(s.run));
  await drop(p); await ready(p, 'studio'); s = await say(p); check('after a fall: on in the same world, a little simpler, and written down', s.mode === 'studio' && s.sharp <= 1.3 && s.log === 1, JSON.stringify(s));
  await p.evaluate(() => { __g.setMode('arena', true); }); await ready(p, 'arena'); check('and from there home', (await say(p)).mode === 'arena');
  await p.evaluate(() => { __g.setMode('course', true); }); await new Promise((r) => setTimeout(r, 700)); await drop(p, 1e6); await ready(p, 'course'); check('a fall on the way: on where one was going', (await say(p)).mode === 'course');
  for (let i = 0; i < 2; i++) { await drop(p); await ready(p); } check('when it keeps falling: home to the castle', (await say(p)).mode === 'arena', JSON.stringify((await say(p)).run));
  await p.reload(); await ready(p); s = await say(p); check('one who loads the page again by oneself starts at the castle', s.mode === 'arena' && s.log === 4, JSON.stringify(s));
})(), (async () => {
  const p = await open(), c = await p.createCDPSession(); for (const m of ['studio', 'course']) {
    await c.send('HeapProfiler.startSampling', { samplingInterval: 65536, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await p.evaluate((m) => { __g.setMode(m, true); }, m); await ready(p, m); const { profile } = await c.send('HeapProfiler.stopSampling'); let n = 0; (function f(q) { n += q.selfSize; q.children.forEach(f); })(profile.head); check(`${m}: built without much rubbish`, n < 1e9, `${(n / 1e6).toFixed(0)} MB`); // it was 1800 when phones gave up
  }
})()]);
console.log(bad.length ? `FAILED: ${bad.join(', ')}` : 'alt ok'); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad.length ? 1 : 0);
