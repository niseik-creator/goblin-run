// Contact sheets of all figures: node tools/figures.mjs <outdir> [sheets: abc] [run cycles: stilk,flora or stilk:1.0 to look closely at that height] [any 4th word: count how often the wings touch something]   (dev server on 5199)
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text().slice(0, 300)));
await p.setViewport({ width: 1500, height: 1480 }); await p.goto('http://localhost:5199/tools/figures.html'); await p.waitForFunction('window.ready', { timeout: 15000 });
for (const n of (process.argv[3] || 'abc')) { await p.evaluate((n) => draw(n), n); await p.screenshot({ path: `${process.argv[2]}/fig_${n}.png` }); }
if (process.argv[5]) { let bad = 0; for (const [n, r] of Object.entries(await p.evaluate(() => clash()))) { bad += r.touching; console.log('wings', n, `${r.touching}/${r.frames}`, JSON.stringify(r.what)); } console.log('wings touching something:', bad); }
for (const id of (process.argv[4] || '').split(',').filter(Boolean)) { const [f, zoom] = id.split(':'); await p.evaluate((f, z) => cycle(f, +z), f, zoom || 0); await p.screenshot({ path: `${process.argv[2]}/run_${f}${zoom ? '_zoom' : ''}.png` }); }
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(0);
