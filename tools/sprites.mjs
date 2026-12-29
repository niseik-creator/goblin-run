// Pictures of the game's own models for the loading screen. node tools/sprites.mjs <outdir>   (dev server on 5199, needs ffmpeg)
import puppeteer from 'puppeteer-core'; import { execFileSync } from 'child_process'; import fs from 'fs';
const out = process.argv[2], page = process.argv[3] || 'http://localhost:5199/tools/sprites.html', b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)));
await p.goto(page); await p.waitForFunction('window.names', { timeout: 20000 });
for (const n of await p.evaluate('names')) { fs.writeFileSync(`${out}/${n}.png`, Buffer.from((await p.evaluate((n) => draw(n), n)).split(',')[1], 'base64')); } await b.close();
