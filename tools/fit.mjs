// node tools/fit.mjs <targets.json> <state.json> <plan like views:6,run:15,shape:20> [write]   (vite dev server on 5199)
import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const [, , tf, sf, plan, write] = process.argv, saved = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf)) : null;
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'], protocolTimeout: 120000 });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 300)));
await p.goto('http://localhost:5199/tools/fit.html'); await p.waitForFunction('window.ready');
await p.evaluate((t, v) => setup(t, v), JSON.parse(fs.readFileSync(tf)), saved);
console.log('start', await p.evaluate(() => evaluate()));
for (const s of plan.split(',').filter(Boolean)) { const [g, n, k] = s.split(':'); console.log(g, JSON.stringify(await p.evaluate((g, n, k) => g === 'views' ? fitViews(n) : fit(g, n, k), g, +n, +k || 1))); }
const px = await p.evaluate(() => pixels()); fs.writeFileSync(sf + '.pix', JSON.stringify(px)); console.log('per frame', JSON.stringify(await p.evaluate(() => per())));
const out = await p.evaluate(() => fig()); fs.writeFileSync(sf, JSON.stringify(out.views)); if (write) fs.writeFileSync('src/figure.json', JSON.stringify(out.fig, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v, 1) + '\n');
await b.close();
