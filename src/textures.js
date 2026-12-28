import * as THREE from 'three';

function canvas(w, h, draw, { srgb = true, repeat = [1, 1] } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = (g, w, h, n, a, size = 1.5) => {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, size, size); }
};

/** Columns of broad, overlapping scallops, like the scarf in the reference. One tile = 4 columns x 4 rows. */
function knit(g, w, h, lo, hi, mid = hi) {
  g.fillStyle = lo; g.fillRect(0, 0, w, h);
  const cw = w / 4, ch = h / 4;
  for (let r = 6; r > -3; r--) for (let c = -1; c < 5; c++) for (const s of [1, -1]) {   // upper rows lie on top of lower ones
    const n = (c + 4) % 4, m = (r + 4) % 4, wob = .07 * Math.sin(n * 2.1 + m * 1.7);
    g.save(); g.translate((c + .5 + wob * .4) * cw + s * cw * .19, (r + .4 + (n % 2) * .35 + s * .09 + wob) * ch); g.rotate(s * .1);
    const q = g.createLinearGradient(0, -ch * .7, 0, ch * .66); q.addColorStop(0, mid); q.addColorStop(.5, hi); q.addColorStop(.84, hi); q.addColorStop(1, lo);
    g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, cw * .27, ch * .68, 0, 0, 7); g.fill(); g.restore();
  }
}
/** Fibres of felt: lots of short, soft, curved strokes. */
function fibres(g, w, h, n, len, width, a) {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, t = rnd() * 6.3, k = rnd() - .5; g.strokeStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${a * (.4 + rnd() * .6)})`; g.lineWidth = width * (.6 + rnd() * .8);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox < -40 || x + ox > w + 40 || y + oy < -40 || y + oy > h + 40) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(t) * len * .5, y + oy + Math.sin(t) * len * .5, x + ox + Math.cos(t + k) * len, y + oy + Math.sin(t + k) * len); g.stroke(); }
  }
}
/** Wrinkled leather: plates separated by fine creases. */
function hide(g, w, h) {
  g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, w, h); const P = [];
  for (let i = 0; i < 260; i++) P.push([rnd() * w, rnd() * h, rnd() * 40]);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 1e9, b = 1e9, c = 0;
    for (const p of P) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > w / 2) dx = w - dx; if (dy > h / 2) dy = h - dy; const q = dx * dx + dy * dy; if (q < a) { b = a; a = q; c = p[2]; } else if (q < b) b = q; }
    const e = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 5), i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 70 + e * 120 + c;
  }
  g.putImageData(im, 0, 0);
}

export function makeTextures() {
  const B = { srgb: false };
  const felt = (r) => canvas(256, 256, (g, w, h) => fibres(g, w, h, 2600, 11, 4.5, .5), { ...B, repeat: r });
  return {
    // Always on: these are visible in the video
    knitBump: canvas(256, 256, (g, w, h) => knit(g, w, h, '#4a4a4a', '#d8d8d8', '#989898'), { ...B, repeat: [5.25, 4] }),
    knitMap: canvas(256, 256, (g, w, h) => knit(g, w, h, '#cfcfcf', '#ffffff', '#f0f0f0'), { repeat: [5.25, 4] }),
    feltBump: felt([9, 9]), brimBump: felt([18, 6]), clothBump: felt([8, 5]),
    hideBump: canvas(128, 128, hide, { ...B, repeat: [7, 2] }),

    // Texture mode
    hatMap: canvas(1024, 1024, (g, w, h) => {
      g.fillStyle = '#7e35b8'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.fillStyle = `rgba(${(x + y) % 16 ? '255,190,255' : '25,0,60'},.13)`; g.fillRect(x, y, 7, 7); }
      noise(g, w, h, 16000, .16, 2);
      for (let i = 0; i < 26; i++) { // embroidered stars and moons
        const x = (i * .381966 % 1) * w, y = h * (.06 + .8 * i / 26), s = 17 + rnd() * 16;
        g.save(); g.translate(x, y); g.rotate(rnd() * 6); g.scale(1, 1.5);
        g.fillStyle = '#ffd057'; g.strokeStyle = '#b9791f'; g.lineWidth = 3; g.beginPath();
        if (i % 4 === 1) { g.arc(0, 0, s, .6, 5.7); g.arc(s * .5, 0, s * .75, 5.2, 1.1, true); g.closePath(); }
        else for (let k = 0; k < 10; k++) { const r = k % 2 ? s * .45 : s, a = k * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fill(); g.stroke(); g.restore();
      }
    }),
    brimMap: canvas(1024, 256, (g, w, h) => {
      g.fillStyle = '#7e35b8'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) { g.fillStyle = `rgba(${(x + y) % 16 ? '255,190,255' : '25,0,60'},.13)`; g.fillRect(x, y, 7, 7); }
      g.fillStyle = '#f1bd4a'; g.fillRect(0, 100, w, 14);
      g.strokeStyle = '#ffe093'; g.lineWidth = 4; g.setLineDash([16, 12]); g.beginPath(); g.moveTo(0, 78); g.lineTo(w, 78); g.stroke();
    }),
    clothMap: canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#6f31a6'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(30,0,70,.28)'; g.fillRect(x, 0, 30, h); }
      for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(255,170,255,.13)'; g.fillRect(0, y, w, 30); }
      for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(0, y, w, 2); }
      for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, 0, 2, h); }
      g.fillStyle = '#eab545'; g.fillRect(0, h - 40, w, 13); // gold trim along the hem
    }),
    weaveBump: canvas(64, 64, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#555'; g.fillRect(x * 8, y * 8, 7, 7); } }, { ...B, repeat: [14, 10] }),
    leatherMap: canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 70, q = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() > .45 ? '40,15,5' : '255,200,140'; q.addColorStop(0, `rgba(${c},.28)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.strokeStyle = 'rgba(30,10,0,.35)'; for (let i = 0; i < 130; i++) { g.lineWidth = .5 + rnd() * 1.6; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.quadraticCurveTo(x + rnd() * 40 - 20, y + rnd() * 40 - 20, x + rnd() * 80 - 40, y + rnd() * 80 - 40); g.stroke(); }
      noise(g, w, h, 12000, .22, 2);
    }, { repeat: [1.5, 1.5] }),
    skinMap: canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 18; g.fillStyle = `rgba(0,50,130,${.12 + rnd() * .22})`; g.beginPath(); g.ellipse(x, y, r, r * .8, rnd() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,40,110,${.2 + rnd() * .3})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1.5 + rnd() * 3, 0, 7); g.fill(); }
      noise(g, w, h, 6000, .1, 2);
    }),
    scarfMap: canvas(256, 256, (g, w, h) => { knit(g, w, h, '#7a7a7a', '#ffffff'); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffd98a'; g.fillRect(0, h / 2, w, h / 4); }, { repeat: [5.25, 4] }),
  };
}
