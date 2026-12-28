// Measures every sound, and counts footsteps. node tools/sound.mjs <outdir> [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.type(), m.text()));
await p.setViewport({ width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto((process.argv[3] || 'http://localhost:5198/') + '?debug'); await p.waitForFunction('window.__g');
await p.tap('#m-course'); await new Promise((r) => setTimeout(r, 6000));
console.log(await p.evaluate(async () => {
  const a = __g.audio, [nature, music] = await Promise.all([a.peak(4000, 'nature'), a.peak(14000, 'music')]), o = { nature, music };
  for (const [n, ...x] of [['step', 'grass'], ['step', 'wood'], ['step', 'stone'], ['jump'], ['land', 'grass', 1], ['gem'], ['bounce'], ['hit'], ['fall'], ['win'], ['click'], ['sparkle']]) { a.play(n, ...x); o[n + (n === 'step' ? ':' + x[0] : '')] = await a.peak(500, 'sfx'); await new Promise((r) => setTimeout(r, 900)); }
  const c = {}, play = a.play; a.play = (n, ...x) => { const k = n + ':' + (x[0] ?? ''); c[k] = (c[k] || 0) + 1; play(n, ...x); };
  __g.setMode('studio'); __g.controls.read = () => Object.assign(__g.controls, { x: Math.sin(performance.now() / 400), y: Math.cos(performance.now() / 400) });
  await new Promise((r) => setTimeout(r, 4000)); o.masterRunning = await a.peak(1500); o.counts = c; return o;
}));
await p.screenshot({ path: process.argv[2] + '/snd.png' });
await p.tap('#snd'); await new Promise((r) => setTimeout(r, 700)); console.log('muted peak', await p.evaluate(() => __g.audio.peak(500)));
await b.close();
