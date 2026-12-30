// Measures music, birdsong and effects. node tools/sound.mjs <outdir> [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.type(), m.text()));
await p.setViewport({ width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto((process.argv[3] || 'http://localhost:5198/') + '?debug#playground'); await p.waitForFunction('window.__g');
await p.touchscreen.tap(200, 90).then(() => p.evaluate(() => { __g.go('course'); })); await p.waitForFunction('!__g.loading && __g.state().mode === "course"');
await new Promise((r) => setTimeout(r, 1500));
console.log(await p.evaluate(async () => {
  const a = __g.audio, music = a.peak(8000, 'music'), nature = a.peak(16000, 'nature'), o = {};
  for (const [n, ...x] of [['step', 'grass'], ['step', 'wood'], ['step', 'stone'], ['jump'], ['land', 'grass', 1], ['gem'], ['bounce'], ['hit'], ['fall'], ['win'], ['click'], ['sparkle'], ['swirl'], ['wobble'], ['glint'], ...[0, 1, 2, 3, 4, 5, 6].map((i) => ['silly', i])]) { a.play(n, ...x); o[n + (n === 'step' || n === 'silly' ? ':' + x[0] : '')] = (await a.peak(300, 'sfx')).peak; await new Promise((r) => setTimeout(r, n === 'win' ? 1700 : 500)); }
  a.party(true); o.disco = (await a.peak(2500)).peak; const under = a.peak(1200, 'music'); o.musicDuringDisco = (await under).peak; a.party(false); await new Promise((r) => setTimeout(r, 1500)); o.musicAfter = (await a.peak(2000, 'music')).peak;
  // Sixteen jumps in time with the player: which notes come, and does each belong to the chord of that moment?
  o.tune = []; for (let i = 0; i < 16; i++) { a.play('jump'); const q = a.tune; o.tune.push(`${q.lead}${q.chord}${q.fits ? '' : '!'}`); await new Promise((r) => setTimeout(r, 620)); } o.tune = o.tune.join(' ');
  // Which sounds does real play trigger?
  const c = {}, play = a.play; a.play = (n, ...x) => { const k = n + ':' + (typeof x[0] === 'string' ? x[0] : ''); c[k] = (c[k] || 0) + 1; play(n, ...x); };
  __g.setMode('course'); let t0 = performance.now(), j = 0; __g.controls.read = () => { const t = performance.now() - t0, G = __g.controls; G.x = 0; G.y = 1; G.jump = t > 1500 && !j++; return G; };
  o.loudest = (await a.peak(3500)).peak; o.events = c; o.music = await music; o.nature = await nature; return o;
}));
await p.screenshot({ path: process.argv[2] + '/snd.png' });
await p.tap('#snd'); await new Promise((r) => setTimeout(r, 700)); console.log('muted peak', await p.evaluate(() => __g.audio.peak(500)));
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); // the browser does not always report that it has closed
process.exit(0);
