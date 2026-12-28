// Renders poses at the same angles as the reference video. node tools/shots.mjs <outdir>
import puppeteer from 'puppeteer-core';
const out = process.argv[2], b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('console', (m) => console.log('>', m.text())); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.setViewport({ width: 960, height: 548, deviceScaleFactor: 3 });
await p.goto('http://localhost:5199/'); await p.waitForFunction('window.__g', { timeout: 20000 });
await p.addStyleTag({ content: '#ui{display:none}' });
const D = Math.PI / 180;
for (const [n, ph, h] of [['idle', -1, 0], ['r154', 0, 95], ['r144', .5, 95], ['r139', .25, 95], ['r149', .75, 95], ['r159', .244, 95], ['r147', .66, 95], ['f64', .5, 5], ['f74', 0, 5], ['f69', .25, 5], ['back', .75, 180]]) {
  await p.evaluate((ph, h) => __g.shot(ph, h), ph, h * D);
  await p.screenshot({ path: `${out}/${n}.png`, clip: n === 'idle' ? { x: 0, y: 0, width: 960, height: 548 } : { x: 385, y: 128, width: 190, height: 250 } });
}
await b.close();
