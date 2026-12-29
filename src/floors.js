// The four floors of the big slab beside the grey one: planks, meadow, knitting and chocolate. All matte, painted once on small canvases.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = 512;
/** Paints with wrap-around, so that the tiles join without a seam: `f` is drawn again on the other side of every edge it may cross. */
const round = (g, x, y, r, f) => { for (const a of [0, -N, N]) for (const b of [0, -N, N]) if (x + a > -r && x + a < N + r && y + b > -r && y + b < N + r) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };

function planks(g) {
  const h = N / 4, tones = ['#c98d55', '#bd7f49', '#d29a63', '#b97a45'];
  for (let r = 0; r < 4; r++) {
    g.save(); g.beginPath(); g.rect(0, r * h, N, h); g.clip(); g.fillStyle = tones[r]; g.fillRect(0, r * h, N, h);
    for (let i = 0; i < 16; i++) { // the grain: long waves that close after one tile
      const y = (r + (i + rnd()) / 16) * h, a = 2 + rnd() * 4, p = rnd() * 6.3; g.strokeStyle = rnd() < .6 ? `rgba(96,52,20,${.10 + rnd() * .16})` : 'rgba(255,226,176,.16)'; g.lineWidth = 1.5 + rnd() * 2.5; g.beginPath();
      for (let x = -8; x <= N + 8; x += 8) g.lineTo(x, y + Math.sin(x / N * 6.2832 + p) * a + Math.sin(x / N * 12.566 + p * 2) * a * .4); g.stroke();
    }
    const j = [90, 330, 210, 440][r], k = [290, 130, 420, 40][r], y = (r + .5) * h; g.strokeStyle = 'rgba(96,52,20,.34)'; g.lineWidth = 3; for (const s of [9, 17]) { g.beginPath(); g.ellipse(k, y, s * 1.7, s, 0, 0, 7); g.stroke(); } g.fillStyle = 'rgba(96,52,20,.5)'; g.beginPath(); g.ellipse(k, y, 7, 4, 0, 0, 7); g.fill();
    g.fillStyle = '#6d3f1d'; g.fillRect(j - 3, r * h, 6, h); g.fillStyle = 'rgba(80,42,16,.75)'; for (const d of [-16, 16]) for (const e of [.24, .76]) { g.beginPath(); g.arc(j + d, (r + e) * h, 4.5, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,232,190,.35)'; g.fillRect(0, r * h + 5, N, 4); g.fillStyle = '#6d3f1d'; g.fillRect(0, r * h, N, 5); g.restore();
  }
}
function meadow(g) {
  g.fillStyle = '#6fae3f'; g.fillRect(0, 0, N, N); g.lineCap = 'round'; const greens = ['#5c9a33', '#7fbd49', '#8fca55', '#67a63a', '#4f8b2c'];
  for (let i = 0; i < 2600; i++) { const l = 12 + rnd() * 16, a = -1.57 + (rnd() - .5) * 1.7, b = (rnd() - .5) * 9; g.strokeStyle = greens[Math.floor(rnd() * 5)]; g.lineWidth = 3 + rnd() * 2.5; round(g, rnd() * N, rnd() * N, 32, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * l * .5 + b, Math.sin(a) * l * .5, Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }); }
  const petals = ['#fff3f8', '#ffd0e4', '#fff0a8'];
  for (let i = 0; i < 13; i++) { const c = petals[i % 3], s = 8 + rnd() * 4, t = rnd() * 6; round(g, (i * .381966 % 1) * N, (i + .5) / 13 * N, 24, () => { g.fillStyle = c; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(t + k * 1.2566) * s * .8, Math.sin(t + k * 1.2566) * s * .8, s * .58, 0, 7); g.fill(); } g.fillStyle = '#f2a52c'; g.beginPath(); g.arc(0, 0, s * .45, 0, 7); g.fill(); }); }
}
function knitting(g) {
  const w = N / 8, h = N / 8; g.fillStyle = '#a34a78'; g.fillRect(0, 0, N, N);
  for (let r = 8; r >= -1; r--) for (let c = 0; c < 8; c++) for (const s of [-1, 1]) { // every stitch is a V of two plump loops
    const band = ((r + 8) % 8), light = band === 2 || band === 3 ? ['#f7d9e4', '#e3b3c8'] : ['#e58fb2', '#cc6f98'];
    g.save(); g.translate((c + .5) * w + s * w * .235, (r + .5) * h); g.rotate(s * .42); const q = g.createLinearGradient(-w * .2, 0, w * .2, 0); q.addColorStop(0, light[s > 0 ? 0 : 1]); q.addColorStop(.5, light[0]); q.addColorStop(1, light[s > 0 ? 1 : 0]); g.fillStyle = q;
    g.beginPath(); g.ellipse(0, 0, w * .215, h * .62, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(130,44,88,.28)'; g.lineWidth = 2; for (const d of [-.07, .07]) { g.beginPath(); g.ellipse(d * w, 0, w * .06, h * .46, 0, 0, 7); g.stroke(); } g.restore();
  }
}
function chocolate(g) {
  const u = N / 4, e = 13; g.fillStyle = '#50301f'; g.fillRect(0, 0, N, N);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { // the pieces of a bar: light from the upper left
    const x = c * u + 5, y = r * u + 5, s = u - 10, f = (a, b, col) => { g.fillStyle = col; g.beginPath(); a.forEach((p, i) => g.lineTo(p, b[i])); g.fill(); };
    f([x, x + s, x + s - e, x + e], [y, y, y + e, y + e], '#a87350'); f([x, x + e, x + e, x], [y, y + e, y + s - e, y + s], '#976444'); f([x + s, x + s, x + s - e, x + s - e], [y, y + s, y + s - e, y + e], '#6b432c'); f([x, x + s, x + s - e, x + e], [y + s, y + s, y + s - e, y + s - e], '#603a26');
    g.fillStyle = (r + c) % 2 ? '#84553a' : '#8b5b3f'; g.fillRect(x + e, y + e, s - 2 * e, s - 2 * e);
    g.strokeStyle = 'rgba(70,40,24,.5)'; g.lineWidth = 4; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * .20, 0, 7); g.stroke(); g.strokeStyle = 'rgba(190,136,100,.4)'; g.lineWidth = 3; g.beginPath(); g.arc(x + s / 2 + 2, y + s / 2 + 2, s * .20 + 3, .3, 1.9); g.stroke();
  }
}
// Levels on the floors, seen from the middle of each: [x, z, half width, half depth, top] or, for round ones, [x, z, radius, 0, top]. One step up is .29.
// He walks up those; where it goes down more than that he is in the air for a moment, and the tune takes a breath
const A = .29, B = .58, C = .87;
const LEVELS = {
  wood: [[-3.9, -4.2, .5, 1.125, A], [-2.9, -4.2, .5, 1.125, B], [-1.4, -4.2, 1, 1.125, C], [1.1, -4.2, .7, 1.125, B], [2.6, -4.2, .8, 1.125, A], [-3.6, 3.2, .8, .75, A], [-2, 3.2, .8, .75, B], [1.5, 3.2, .8, .75, B], [3.1, 3.2, .8, .75, A]], // stairs to a stage, and a little bridge with the middle missing
  meadow: [[-2.8, -3.9, 1.6, 0, A], [-2.32, -3.9, 1.08, 0, B], [-1.86, -3.9, .6, 0, C], [2.7, -4, 1.25, 0, A], [.15, -4.4, .75, 0, B], [2.6, 3.3, 1.7, 0, A], [2.09, 3.3, 1.15, 0, B], [1.6, 3.3, .64, 0, C], [-2.9, 3, 1.3, 0, A], [-.5, 4.2, .85, 0, B]], // hills, gentle on one side and steep on the other
  wool: [-1, 1].flatMap((s) => [[-3.9, A], [-3, B], [-1.2, A], [-.3, B], [1.5, A], [2.4, B]].map(([x, h]) => [x * -s, s < 0 ? -4.2 : 3.4, .45, 1.2, h])), // waves: up, up, drop, one way at the back and the other way in front
  choc: [[-2.5, -4, 1.5, 1.5, A], [-2, -4, 1, 1, B], [-1.5, -4, .5, .5, C], [2, -4, 1.5, 1, A], [2.5, -4, 1, 1, B], [-4, 3.5, .5, 1, A], [-3, 3.5, .5, 1, B], [-2, 3.5, .5, 1, C], [-.5, 3.5, .5, 1, B], [1.5, 3.5, .5, 1, C], [2.5, 3.5, .5, 1, B], [3.5, 3.5, .5, 1, A]], // a crooked pyramid, a broken bar
};
/** The levels of a floor as one mesh around its middle, and their colliders. */
export function levels({ tune }, material, w, d) {
  const solids = [], parts = LEVELS[tune].map(([x, z, hx, hz, top]) => {
    let g; const e = .05;
    if (hz) { g = new RoundedBoxGeometry(hx * 2, top + .1, hz * 2, 3, e); g.translate(0, top / 2 - .05, 0); solids.push({ x, z, hx, hz, yaw: 0, top, h: top }); }
    else { g = new THREE.LatheGeometry([new THREE.Vector2(hx, 0), ...Array.from({ length: 6 }, (_, k) => { const a = k / 5 * Math.PI / 2; return new THREE.Vector2(hx - e + Math.cos(a) * e, top - e + Math.sin(a) * e); }), new THREE.Vector2(0, top)], 48).toNonIndexed(); solids.push({ x, z, r: hx, top, h: top }); }
    // The pattern lies on them in the size of the floor: from above on top, from the side on the sides. Pieces of chocolate begin at their own edge
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + (hz ? hx : 0), Y = p.getY(i), Z = p.getZ(i) + hz, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > .6) u.setXY(i, X / w, -Z / d); else if (ax > az) u.setXY(i, Z / w, (Y - top) / d); else u.setXY(i, X / w, (Y - top) / d); }
    return (g.index ? g.toNonIndexed() : g).translate(x, 0, z);
  });
  const m = material.clone(); m.color.setRGB(1.1, 1.08, 1.05); const mesh = new THREE.Mesh(mergeGeometries(parts), m); mesh.castShadow = mesh.receiveShadow = true; return { mesh, solids };
}
/** The four floors in the order of the slab: far left, far right, near left, near right. `size`: metres one tile covers. */
export const FLOORS = [{ tune: 'wood', snd: 'wood', friends: [0xff5a86, 0xffd93f, 0x45c8f0], paint: planks, size: 3.0 }, { tune: 'meadow', snd: 'grass', friends: [0xffa53d, 0xff86d8, 0x9a78f5], paint: meadow, size: 2.6 }, { tune: 'wool', snd: 'grass', friends: [0x45c8f0, 0xffd93f, 0x6fdc6a], paint: knitting, size: 3.0 }, { tune: 'choc', snd: 'stone', friends: [0xffa53d, 0x6fdc6a, 0xff86d8], paint: chocolate, size: 4.0 }];
const painted = new Map();
/** Painted once; both worlds lay the same picture on their ground. `w`, `d`: how many metres one unit of uv stands for. */
export function pattern({ tune, paint, size }, w = 1, d = 1) {
  if (!painted.has(tune)) { const c = document.createElement('canvas'); c.width = c.height = N; paint(c.getContext('2d')); painted.set(tune, new THREE.CanvasTexture(c)); }
  const map = painted.get(tune).clone(); map.needsUpdate = true; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.repeat.set(w / size, d / size); return map;
}
export function floor(f, w, d) {
  const map = pattern(f, w, d);
  return new THREE.MeshStandardMaterial({ map, roughness: 1 });
}
