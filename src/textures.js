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

// ---------------------------------------------------------------- wardrobe

/** Every figure has its own clothes, painted by dress(). */
export const makeClothes = () => ({ hatMap: canvas(1024, 1024, () => {}), brimMap: canvas(1024, 256, () => {}), clothMap: canvas(512, 512, () => {}) });

/** hat, shirt, gold/accent, scarf, boots, belt */
const COLOURS = [
  ['#9038e0', '#8330d6', '#ffd34f', '#74cc28', '#9a5238', '#c86c32'], ['#ff4f9e', '#ff74b4', '#fff0a0', '#2fc9c0', '#8144c4', '#ffc94a'], ['#22a5f2', '#1d78de', '#ffe14a', '#ff7040', '#4348a4', '#f3d59c'],
  ['#ff8d22', '#f7622c', '#fff0b0', '#36b4ff', '#7c4428', '#8c4420'], ['#1cc494', '#12a684', '#ffe478', '#ff6496', '#6b4492', '#eaa844'], ['#ee3446', '#d4243f', '#ffe590', '#4cc452', '#54383a', '#4a2c22'],
  ['#3b41a8', '#4a50c0', '#ffe478', '#ff8cc8', '#353a78', '#dcaa46'], ['#ffd232', '#ffbc26', '#9038e0', '#9038e0', '#4388dc', '#96522a'], ['#f3e6ff', '#d8b4ff', '#ff5caa', '#ff78b4', '#ff96c8', '#9060da'], ['#86dc40', '#56b830', '#fff27a', '#aa40ea', '#7a4a28', '#ffb034'],
];
const star = (g, s) => { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? s * .45 : s, a = k * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); };
const moon = (g, s) => { g.beginPath(); g.arc(0, 0, s, .6, 5.7); g.arc(s * .5, 0, s * .75, 5.2, 1.1, true); g.closePath(); g.fill(); };
const heart = (g, s) => { g.beginPath(); g.moveTo(0, s * .9); g.bezierCurveTo(-s * 1.5, -s * .2, -s * .7, -s * 1.2, 0, -s * .35); g.bezierCurveTo(s * .7, -s * 1.2, s * 1.5, -s * .2, 0, s * .9); g.fill(); };
const dot = (g, s) => { g.beginPath(); g.arc(0, 0, s * .8, 0, 7); g.fill(); };
const bloom = (g, s, c) => { for (let k = 0; k < 5; k++) { const a = k * Math.PI * .4; g.beginPath(); g.arc(Math.cos(a) * s * .6, Math.sin(a) * s * .6, s * .45, 0, 7); g.fill(); } g.fillStyle = c; g.beginPath(); g.arc(0, 0, s * .34, 0, 7); g.fill(); };
/** Motifs spread evenly; `sx` widens or narrows them where the cloth is stretched. */
const scatter = (g, w, h, n, size, colour, inner, shapes, sy = 1, turn = 1) => { for (let i = 0; i < n; i++) { g.save(); g.translate((i * .381966 % 1) * w, h * (.03 + .94 * i / n)); g.scale(1, sy); g.rotate((Math.random() - .5) * turn); g.fillStyle = colour; shapes[i % shapes.length](g, size * (.8 + Math.random() * .45), inner); g.restore(); } };
export const PATTERNS = {
  stars: (g, w, h, c, k, sy) => scatter(g, w, h, 30, k, c, '', [star, moon, star, star], sy, 6), dots: (g, w, h, c, k, sy) => scatter(g, w, h, 44, k * .8, c, '', [dot], sy), hearts: (g, w, h, c, k, sy) => scatter(g, w, h, 30, k, c, '', [heart], sy, .6), flowers: (g, w, h, c, k, sy) => scatter(g, w, h, 28, k * 1.1, c, '#ffffff', [bloom], sy, 6),
  stripes: (g, w, h, c) => { g.fillStyle = c; for (let i = 0; i < 6; i++) g.fillRect(0, h * (i + .3) / 6, w, h / 14); },
  zigzag: (g, w, h, c) => { g.strokeStyle = c; g.lineWidth = h / 34; for (let r = 0; r < 6; r++) { g.beginPath(); for (let i = -1; i <= 25; i++) g.lineTo(i * w / 24, h * (r + .5) / 6 + (i % 2 ? h / 40 : -h / 40)); g.stroke(); } },
  checks: (g, w, h, c) => { const u = w / 8; g.fillStyle = 'rgba(20,0,50,.26)'; for (let x = 0; x < w; x += u) g.fillRect(x, 0, u / 2, h); g.fillStyle = 'rgba(255,255,255,.2)'; for (let y = 0; y < h; y += u) g.fillRect(0, y, w, u / 2); g.fillStyle = c; for (let x = u * .75; x < w; x += u) g.fillRect(x - u / 32, 0, u / 16, h); },
};
export const FIRST = { hat: COLOURS[0][0], cloth: COLOURS[0][1], gold: COLOURS[0][2], scarf: COLOURS[0][3], boot: COLOURS[0][4], belt: COLOURS[0][5], hatPattern: 'stars', clothPattern: 'checks' };
let last = 0;
export function randomOutfit() {
  const pick = (n) => Math.floor(Math.random() * n), names = Object.keys(PATTERNS); let i = pick(COLOURS.length - 1); if (i >= last) i++; last = i;
  const a = COLOURS[i], b = Math.random() < .35 ? COLOURS[pick(COLOURS.length)] : a; // now and then two sets are mixed
  return { hat: a[0], cloth: b[1], gold: a[2], scarf: Math.random() < .3 ? COLOURS[pick(COLOURS.length)][3] : a[3], boot: b[4], belt: b[5], hatPattern: names[pick(names.length)], clothPattern: names[pick(names.length)] };
}
/** Paints an outfit on the canvases of hat, brim and shirt. */
export function dress(T, o) {
  const weave = (g, w, h, c, n) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) { g.fillStyle = (x + y) / n % 2 ? 'rgba(255,255,255,.09)' : 'rgba(20,0,50,.09)'; g.fillRect(x, y, n - 1, n - 1); } };
  const on = (t, f) => { const c = t.image; f(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; };
  on(T.hatMap, (g, w, h) => { weave(g, w, h, o.hat, 8); PATTERNS[o.hatPattern](g, w, h, o.gold, 24, 1.5); });
  on(T.brimMap, (g, w, h) => { weave(g, w, h, o.hat, 8); g.fillStyle = o.gold; g.fillRect(0, 100, w, 16); g.strokeStyle = o.gold; g.lineWidth = 4; g.setLineDash([16, 12]); g.beginPath(); g.moveTo(0, 76); g.lineTo(w, 76); g.stroke(); g.setLineDash([]); });
  on(T.clothMap, (g, w, h) => { weave(g, w, h, o.cloth, 4); PATTERNS[o.clothPattern](g, w, h, o.gold, 14, 2); g.fillStyle = o.gold; g.fillRect(0, h - 40, w, 14); });
}
