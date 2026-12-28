// Measures the music and the birdsong. node tools/sound.mjs <outdir> [url]
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.type(), m.text()));
await p.setViewport({ width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto((process.argv[3] || 'http://localhost:5198/') + '?debug'); await p.waitForFunction('window.__g');
await p.tap('#m-course');
// Birdsong must be silent between calls: any constant noise would show up as silent: 0
console.log(await p.evaluate(async () => { const a = __g.audio, [nature, music, all] = await Promise.all([a.peak(25000, 'nature'), a.peak(25000, 'music'), a.peak(25000)]); return { nature, music, all }; }));
await p.screenshot({ path: process.argv[2] + '/snd.png' });
await p.tap('#snd'); await new Promise((r) => setTimeout(r, 700)); console.log('muted peak', await p.evaluate(() => __g.audio.peak(500)));
await b.close();
