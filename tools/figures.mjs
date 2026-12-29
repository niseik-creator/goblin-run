// Contact sheets of all figures: node tools/figures.mjs <outdir>   (dev server on 5199)
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text().slice(0, 300)));
await p.setViewport({ width: 1500, height: 1480 }); await p.goto('http://localhost:5199/tools/figures.html'); await p.waitForFunction('window.ready', { timeout: 15000 });
for (const n of (process.argv[3] || 'abc')) { await p.evaluate((n) => draw(n), n); await p.screenshot({ path: `${process.argv[2]}/fig_${n}.png` }); } await b.close();
