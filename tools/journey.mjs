// The sound of the journey through a portal: does it play instead of the music, and does the music come back in its chord? node tools/journey.mjs [url]
import puppeteer from 'puppeteer-core';
const url = process.argv[2] || 'http://localhost:5173/', b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), bad = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, x); if (!ok) bad.push(name); };
const open = async (phone) => {
  const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', (e) => check('page error', false, e.message)); if (phone) await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await p.evaluateOnNewDocument(() => { window.hide = (v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; });
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); await p.goto(`${url}?debug`); await p.waitForFunction('window.__g && !__g.loading && !document.getElementById("start")', { timeout: 40000 }); await p.touchscreen.tap(200, 330); await p.waitForFunction('__g.audio.ready', { timeout: 20000 }); await wait(500); return p;
};
const life = (p) => p.evaluate(() => __g.audio.life), loud = (p, ms = 500) => p.evaluate((ms) => __g.audio.peak(ms).then((q) => q.peak), ms), go = (p, m) => p.evaluate((m) => { __g.setMode(m, true); }, m), up = (p) => p.waitForFunction('__g.audio.life.flight', { timeout: 30000 }), there = (p) => p.waitForFunction('!__g.loading && !__g.audio.life.flight', { timeout: 40000 });
/** The music is back, and at the arrival it stood on a bar in F. */
const back = async (p, name) => { const c = await p.evaluate(() => __g.audio.tune.chord); await wait(3000); const l = await life(p); check(`${name}: the music comes back, in F`, c === 'F' && l.aside > .95 && await loud(p) > .02, JSON.stringify([c, l.aside])); };
await Promise.all([(async () => {
  const p = await open(); for (const [m, home] of [['studio', false], ['arena', true], ['course', false]]) {
    if (home) { await p.evaluate(() => __g.audio.beat808(1)); await wait(500); await p.evaluate(() => __g.audio.beat808(0)); } // from the pole
    await go(p, m); await up(p); await wait(700); const l = await life(p), v = await loud(p); check(`to ${m}: a sound of its own, and no music`, l.flight?.heard && l.flight.home === home && l.aside < .02 && v > .03 && v < .9, JSON.stringify([v, l.flight, l.aside])); await there(p); await back(p, m);
  }
  // It cannot be opened: at once back, with the music
  await p.evaluate(() => { const { vortex } = __g, { rest } = vortex; vortex.rest = async () => { vortex.rest = rest; throw new Error('for the test'); }; }); await go(p, 'arena'); await up(p); await there(p); await wait(2200); const l = await life(p); check('broken off: the music is there again', l.aside > .95 && await loud(p) > .02, JSON.stringify(l));
})(), (async () => {
  const p = await open(true); await p.evaluate(() => document.getElementById('snd').click()); await wait(400); await go(p, 'studio'); await up(p); await wait(500); check('turned off: silent on the way too', await loud(p, 300) < .001); await p.evaluate(() => document.getElementById('snd').click()); await wait(200); check('and it can be turned on there', await loud(p, 400) > .02); await there(p); await back(p, 'after that');
  await go(p, 'arena'); await up(p); await wait(300); await p.evaluate(() => hide(true)); await wait(400); await p.evaluate(() => hide(false)); await p.touchscreen.tap(200, 330); await wait(300); const l = await life(p); check('into another app on the way: it goes on', l?.flight ? l.flight.heard && l.aside < .3 && await loud(p, 300) > .02 : true, JSON.stringify(l)); await there(p); await wait(3200); check('and the music comes after it', (await life(p)).aside > .95 && await loud(p) > .02);
})()]);
console.log(bad.length ? `FAILED: ${bad.join(', ')}` : 'alt ok'); await Promise.race([b.close(), wait(3000)]); process.exit(bad.length ? 1 : 0);
