// Does the picture ever go empty? Every picture is looked at the moment it is finished, while the quality changes and the window is measured again. node tools/blink.mjs [url]
import puppeteer from 'puppeteer-core';
const url = (process.argv[2] || 'http://localhost:5199/') + '?debug', bad = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad.push(n); };
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage(); p.on('pageerror', (e) => check('page error', false, e.message));
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await p.goto(url); await p.waitForFunction('window.__g', { timeout: 40000 });
for (const land of ['arena', 'studio', 'course']) {
  if (land !== 'arena') { await p.evaluate((m) => { __g.go(m); }, land); await p.waitForFunction((m) => !__g.loading && __g.state().mode === m, { timeout: 60000 }, land); }
  const r = await p.evaluate(async () => {
    const g = __g, R = g.renderer, gl = R.getContext(), px = new Uint8Array(4), o = { pictures: 0, empty: 0, sizes: new Set() }, from = g.drawn.quality;
    // Right after the picture, as when the game itself finds that it is too slow
    let n = 0; R.setAnimationLoop(null); await new Promise(requestAnimationFrame);
    for (let i = 0; i < 40; i++) await new Promise((ok) => requestAnimationFrame(() => {
      if (i % 4 === 1) dispatchEvent(new Event('resize')); g.tick(2); if (i % 3 === 0) g.level([1, 2, 3, 0][n++ % 4]); if (i % 5 === 0) dispatchEvent(new Event('resize'));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); let sum = 0; for (const [x, y] of [[.5, .5], [.2, .3], [.8, .7], [.5, .15]]) { gl.readPixels(gl.drawingBufferWidth * x | 0, gl.drawingBufferHeight * y | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); sum += px[0] + px[1] + px[2]; }
      o.pictures++; if (sum < 12) o.empty++; o.sizes.add(gl.drawingBufferWidth); ok(); }));
    g.level(from); g.tick(1); o.sizes = [...o.sizes]; return o;
  });
  check(`${land}: no picture is empty`, r.empty === 0 && r.sizes.length > 2, JSON.stringify(r));
}
console.log(bad.length ? 'FAILED: ' + bad.join(', ') : 'alt ok'); await b.close(); process.exit(bad.length ? 1 : 0);
