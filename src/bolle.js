// Bolle, after his design sheet: a tall knitted cone hat with candy swirls, a braided scarf, a barrel of a shirt with felt dots, freckles and
// round leather boots. His shapes and materials are his own; skeleton, arms and movements are the ones in character.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, chainSkin, sculpt, smin, ellipsoid, capsule, curve, lerp, clamp, smooth } from './geo.js';

const { sin, cos, PI, abs, sign, pow, sqrt, hypot, max, min, floor } = Math, TAU = PI * 2;
export const seq = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const memo = {}, once = (k, f) => (memo[k] ||= f());

// ---------------------------------------------------------------- shapes

/** The hat: height above the middle of the head, backwards, radius. The parameter is the height itself, so that the pattern is not stretched. */
const Y0 = .17, TALL = .965;
export const HAT = [[0, 0, .352], [.10, 0, .358], [.18, -.002, .350], [.25, -.004, .336], [.38, -.008, .302], [.52, -.012, .260], [.64, -.018, .222], [.76, -.026, .180], [.87, -.036, .138], [.95, -.044, .102], [1, -.05, .07]].map(([s, z, r]) => [s, Y0 + s * TALL, z, r]);
/** It leans to his right on the way up. */
export const lean = curve(Array.from({ length: 21 }, (_, i) => [i / 20, -.155 * pow(i / 20, 1.9)]));
const HATS = curve(HAT);
/** The edge of the hat arches up over the eyes and comes down at the ears. */
export const arch = (th) => .034 * cos(th) - .054 * sin(th) * sin(th);
/** Soft folds near the tip, where the wool sinks a little. */
export const fold = (th, s) => { const f = (at, tilt, th0, wide, h, a) => { const d = ((th - th0 + PI) % TAU + TAU) % TAU - PI, q = (s - at - tilt * d) / h; return a * Math.exp(-q * q) * Math.exp(-(d * d) / (wide * wide)); }; return f(.80, .035, .5, 1.1, .020, -.065) + f(.845, .045, .7, 1.0, .022, .045) + f(.70, -.03, 1.0, .9, .022, -.050) + f(.655, -.03, 1.1, .8, .025, .022) + f(.77, -.03, -1.9, 1.1, .022, -.040) + f(.60, .03, 3, 1, .025, -.025) + f(.88, 0, 2.8, 1.2, .02, -.035); };
/** The rolled edge: a round roll. */
export const brim = (nu = 96, nv = 12, grow = 0) => surface(nu, nv, (u, v) => {
  const th = u * TAU, a = v * TAU - PI, ca = cos(a), sa = sign(sin(a)) * pow(abs(sin(a)), .92), r = .347 + ca * (.043 + grow) + .003 * sin(th * 3 + 1);
  return [sin(th) * r, .216 + sa * (.058 + grow) + arch(th) + .003 * sin(th * 5), cos(th) * r];
});

/** The shirt from the neck to the hem, seen from the hips: height, radius, a little more belly in front. */
const BARREL = [[.45, .02], [.445, .20], [.41, .285], [.34, .335], [.24, .378], [.13, .412], [.02, .432], [-.08, .436], [-.165, .418], [-.225, .384], [-.262, .338], [-.275, .295]];
const ARC = [0]; for (let i = 1; i < BARREL.length; i++) ARC.push(ARC[i - 1] + hypot(BARREL[i][0] - BARREL[i - 1][0], BARREL[i][1] - BARREL[i - 1][1]));
const LONG = ARC.at(-1), SHAPE = curve(BARREL.map((q, i) => [ARC[i] / LONG, ...q])), GIRTH = curve([...BARREL].reverse().map(([y, r]) => [y, r]));
const along = (y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (SHAPE(m)[0] > y) a = m; else b = m; } return a; };
/** On the grid of tunicGeometry (65 x 41, the last rows inside), which drape() relies on. */
export function shirt() {
  const g = surface(64, 40, (u, v) => {
    const th = u * TAU, out = v <= .825, s = out ? min(1, v / .825) : 1; let [y, r] = SHAPE(s);
    if (!out) { const q = (v - .825) / .175; y = lerp(-.268, -.08, q); r = lerp(.27, .39, q); }
    r *= 1 + .010 * smooth(.5, 1, s) * sin(th * 4 + .7); const f = max(0, cos(th));
    return [sin(th) * r, y + .815 + .006 * sin(th * 3 + 1) * smooth(.8, 1, s), cos(th) * r * .985 + .012 * f * smooth(.2, .6, s)];
  });
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - min(1, uv.getY(i) / .825)); return g;
}
export const belt = () => surface(72, 14, (u, v) => {
  const th = u * TAU, a = v * TAU - PI, cy = sign(sin(a)) * pow(abs(sin(a)), .55), cx = sign(cos(a)) * pow(abs(cos(a)), .55), y = -.022 + cy * .031, r = GIRTH(y)[0] + .004 + cx * .013;
  return [sin(th) * r, y + .815 + .004 * sin(th * 2), cos(th) * r * .985 + .012 * max(0, cos(th))];
});
/** Scarf: rows of braid all round the ring, raised where the strands lie on top. */
const ROWS = 14, OVAL = (() => { // even steps along the outline of the ring, so that all rows are equally high
  const at = (a) => [sign(cos(a)) * pow(abs(cos(a)), .5), sign(sin(a)) * pow(abs(sin(a)), .62)], P = [], N = 720; let l = 0, q = at(-PI); for (let i = 0; i <= N; i++) { const p = at(i / N * TAU - PI); l += hypot((p[0] - q[0]) * .05, (p[1] - q[1]) * .15); P.push([l, ...p]); q = p; }
  return (v) => { const goal = v * l; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (P[m][0] < goal) a = m; else b = m; } const k = (goal - P[a][0]) / (P[b][0] - P[a][0] || 1); return [lerp(P[a][1], P[b][1], k), lerp(P[a][2], P[b][2], k)]; };
})();
export function scarf(G, nu = 76, nv = 38) {
  const g = surface(nu, nv, (u, v) => {
    const th = u * TAU, f = (cos(th) + 1) / 2, [ca, sa] = OVAL(v), row = v * ROWS, q = abs(row % 1 - .5) * 2, side = smooth(-.2, .5, ca) * smooth(1, .7, abs(sa));
    const hh = lerp(G.scarfHB, G.scarfHF, pow(f, .8)), cy = lerp(G.scarfYB, G.scarfYF, f) - .012 * pow(f, 6) * max(0, sa), lift = (.006 * sqrt(max(0, 1 - q * q)) - .003) * side, loose = .020 * (1 - pow(sa + .25, 2)) * smooth(-.3, .6, ca) * (.6 + .4 * f);
    const r = G.scarfR + ca * G.scarfT + lift + loose - .022 * pow(max(0, -sa), 4) - .010 * pow(max(0, sa), 3) + .006 * sin(th * 3 + 2);
    return [sin(th) * r, cy + sa * hh - 1.215 + .005 * sin(th * 4) + .004 * sin(th * 7 + 1), cos(th) * r * .98 + .012 + .026 * f * f];
  });
  const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = p.getZ(i) > 0 ? Math.exp(-pow(max(0, hypot(abs(p.getX(i)) - .105, p.getY(i) - .20) - .05) / .045, 2)) : 0;
  g.setAttribute('glow', new THREE.BufferAttribute(a, 1)); return g;
}
/** Fuzz: a few see-through layers outside a shape, on which only the hairs are drawn. `fur`: how far out, 0 to 1. */
export function shells(g, layers, long) {
  return mergeGeometries(Array.from({ length: layers }, (_, l) => { const c = g.clone(), p = c.attributes.position, n = c.attributes.normal, k = (l + 1) / layers; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * long * k, p.getY(i) + n.getY(i) * long * k, p.getZ(i) + n.getZ(i) * long * k); c.setAttribute('fur', new THREE.BufferAttribute(new Float32Array(p.count).fill(k), 1)); return c; }));
}

/** Large pointed ears with a round lobe below; hollow in front. The fourth number of `rest` darkens the hollow. */
const EAR = curve([[0, .062], [.10, .104], [.24, .140], [.40, .150], [.56, .132], [.72, .094], [.86, .050], [.95, .021], [1, .003]]);
export function ear(L, nu = 40, nv = 40) {
  const g = chainSkin(surface(nu, nv, (u, v) => {
    const th = u * TAU, w = EAR(v)[0], c = cos(th), s = sin(th), t = lerp(.085, .032, v) * sqrt(min(1, (1 - v) / .06 + .02)); let z = s * t;
    if (s > 0) z -= (.085 * smooth(0, .2, v) * smooth(1, .5, v)) * pow(max(0, 1 - pow(abs(c - .02) / .80, 2.2)), 1.1) * s;
    return [c * w * .98 + .050 * sin(pow(v, .8) * PI) - .02 * v, v * L, z + .05 * c * c * (w / .15) - .03 * v * v];
  }), (x, y) => smooth(.31 * L, .77 * L, y));
  const uv = g.attributes.uv; return rest(g, 1, (i) => { const th = uv.getX(i) * TAU, v = uv.getY(i); return sin(th) > 0 ? smooth(.95, .15, abs(cos(th))) * smooth(0, .12, v) * smooth(1, .25, v) : 0; });
}
/** A wide, low hill: the bridge between the eyes, soft wings, and the lower side inside the scarf. The light of the eyes falls on it. */
export const nose = () => { const g = finer(sculpt((x, y, z) => smin(smin(ellipsoid(x, y + .020, z - .314, .055, .058, .055), ellipsoid(abs(x) - .052, y + .044, z - .300, .041, .038, .040), .040), capsule(x, y, z, [0, .070, .292], [0, .0, .312], .010, .036), .045), [-.15, -.15, .20], [.15, .13, .44], .0135)), p = g.attributes.position, a = g.attributes.rest; for (let i = 0; i < p.count; i++) a.setW(i, -Math.exp(-pow(max(0, hypot(abs(p.getX(i)) - .118, p.getY(i) - .068) - .05) / .035, 2))); return g; };
const finer = (g) => { rest(g); const a = g.attributes.rest.array; for (let i = 0; i < a.length; i++) if (i % 4 < 3) a[i] = a[i] * 1.7 + .31; return g; };
/** Remembers where every point is when he stands still, so that freckles stay in their places. */
export function rest(g, stretch = 1, tone = () => 0) { const p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { a[i * 4] = p.getX(i); a[i * 4 + 1] = p.getY(i) * stretch; a[i * 4 + 2] = p.getZ(i); a[i * 4 + 3] = tone(i); } g.setAttribute('rest', new THREE.BufferAttribute(a, 4)); return g; }

// Boot, origin at the ankle, sole at y = -.33 like the others
const side = (x, y, z) => [(z - .35 * abs(x) + .28) / .72, (y + .36) / .45];
export const boot = () => once('boot', () => sculpt((x, y, z) => {
  const shaft = max(capsule(x, y, z, [0, .2, -.05], [0, -.24, -.045], .112, .150), y - .004), toe = ellipsoid(x, y + .215, z - .215, .164, .132, .160), mid = ellipsoid(x, y + .245, z - .07, .150, .125, .2);
  let d = smin(shaft, mid, .10); d = smin(d, toe, .075);
  d += .004 * sin(y * 55 + z * 9) * smooth(-.02, -.10, y) * smooth(-.24, -.14, y) * smooth(.12, 0, z); d = max(d, -.298 - y);
  return max(d, -max(hypot(x, z + .05) - .092, -(y + .1)));
}, [-.22, -.33, -.27], [.22, .06, .42], .0205, side));
const plan = (th, grow) => { const z = .087 + cos(th) * (.291 + grow), w = z > .1 ? .161 : lerp(.150, .161, smooth(-.1, .1, z)); return [sign(sin(th)) * pow(abs(sin(th)), .80) * (w + grow), z]; };
export const sole = () => once('sole', () => { const g = surface(72, 14, (u, v) => {
  const low = (z) => -.33 + .016 * smooth(-.045, -.03, z) * smooth(.10, .02, z); if (v === 0 || v === 1) return [0, v ? low(0) : -.27, .05];
  const a = (v - 1 / 14) / (12 / 14) * PI - PI / 2, [x, z] = plan(u * TAU, -.004 + .011 * pow(max(0, cos(a)), .4)), top = -.294, b = low(z), k = (sign(sin(a)) * pow(abs(sin(a)), .55) + 1) / 2; return [x, lerp(top, b, k), z];
}); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, ...side(p.getX(i), p.getY(i), p.getZ(i))); return g; });
export const cuff = () => once('cuff', () => { const g = surface(44, 14, (u, v) => { const t = u * TAU, a = v * TAU, r = .121 + cos(a) * .026 + .002 * sin(t * 4); return [sin(t) * r, -.004 + sin(a) * .031 + .004 * sin(t * 3), cos(t) * r - .05]; }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .46 + .13 * sin(uv.getX(i) * TAU), .74 + .16 * uv.getY(i)); return g; });

/** The pompom: thick, loose pieces of yarn in whorls round a ball, with fuzz. `yarn`: pink 0, white 1, mint 2. */
export const pompom = () => once('pom', () => {
  const R = .112, N = 78, parts = [], r = seq(12), V = THREE.Vector3;
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + .5) / N, a = i * 2.39996, n = new V(cos(a) * sqrt(1 - y * y), y, sin(a) * sqrt(1 - y * y)), hub = [[-.15, .25, 1], [.8, .5, -.4], [-.75, .1, -.6], [.35, -.5, .8]].map((q) => new V(...q).normalize()).reduce((p, q) => (q.dot(n) > p.dot(n) ? q : p)), t = hub.clone().addScaledVector(n, -hub.dot(n)); // the pieces run out from a few middles
    if (t.length() < .05) t.set(1, 0, 0).cross(n); t.normalize().applyAxisAngle(n, (r() - .5) * .7); const b = new V().crossVectors(t, n), band = sin(n.x * 3.1 + n.y * 2.4 + .2) + .8 * sin(n.z * 3.4 - n.y * 2.6 + 2.6) + (r() - .5) * .5, c = band > -.15 ? 0 : band > -1.35 ? 1 : 2, W = .0225 + .006 * r(), half = .054 + .020 * r(), up = .004 + .013 * r();
    const out = (v) => { const d = (v * 2 - 1) * half / R; return n.clone().multiplyScalar(cos(d)).addScaledVector(t, sin(d)); };
    const g = surface(5, 5, (u, v) => { const e = v * 2 - 1, w = W * sqrt(max(0, 1 - pow(abs(e), 2.1))) + 1e-4, th = u * TAU; return out(v).multiplyScalar(R + up + cos(th) * w * .85).addScaledVector(b, sin(th) * w).toArray(); });
    const p = g.attributes.normal, uv = g.attributes.uv; for (let k = 0; k < p.count; k++) { const u = uv.getX(k) * TAU, e = uv.getY(k), m = out(e).multiplyScalar(cos(u) + .25).addScaledVector(b, sin(u)).addScaledVector(t, (e * 2 - 1) * .5).normalize(); p.setXYZ(k, m.x, m.y, m.z); }
    g.setAttribute('yarn', new THREE.BufferAttribute(new Float32Array(p.count).fill(c), 1)); for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k), uv.getY(k) + i); parts.push(g);
  }
  return mergeGeometries(parts);
});

// ---------------------------------------------------------------- textures

export const canvas = (w, h, draw, srgb, repeat = [1, 1]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw?.(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
/** Lays strands of yarn over each other, the highest on top, on a tile. Each: x, y, angle, half length, half width, colour, height, tilt. Red is the height, green the colour, blue light and shadow. */
export function weave(w, h, strands, { fibre = 1, low = .30, groove = () => 1 } = {}) {
  const Z = new Float32Array(w * h), C = new Float32Array(w * h), B = new Float32Array(w * h), r = seq(31), hair = Float32Array.from({ length: 256 }, () => r());
  const fine = (x) => { const i = floor(x), f = x - i; return lerp(hair[i & 255], hair[(i + 1) & 255], f * f * (3 - 2 * f)); };
  strands.forEach(([X, Y, a, L, W, c, up, tilt], n) => {
    const ca = cos(a), sa = sin(a), q = Math.ceil(hypot(L, W));
    for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) {
      const s = (i * ca + j * sa) / L; if (abs(s) >= 1) continue; const wide = sqrt(1 - pow(abs(s), 2.6)), t = (-i * sa + j * ca) / (W * wide); if (abs(t) >= 1) continue;
      const round = sqrt(1 - t * t), turn = Math.asin(t) * 1.3 + s * L / W * .75, f = fine(turn * 5.5 + n * 17.3) * .6 + fine(turn * 12 + n * 7.7 + s * 3) * .4, ply = .5 + .5 * cos(turn * 2.2 + n), z = up + round * wide * .62 + s * tilt + .05 * ply + .05 * f, k = ((floor(Y + j) % h + h) % h) * w + ((floor(X + i) % w + w) % w);
      if (z > Z[k]) { Z[k] = z; C[k] = clamp(c + (f - .5) * .22 + s * .05); B[k] = lerp(1, .70 + .42 * f + .10 * ply, fibre) * lerp(low, 1, smooth(0, .95, round * wide)) * lerp(.62, 1.08, (s * sign(tilt) + 1) / 2) * (1 + .16 * (t * ca + s * .3 * sa) * -sign(ca)); }
    }
  });
  return (g) => { const o = g.createImageData(w, h), d = o.data; for (let k = 0; k < Z.length; k++) { const q = groove(k % w / w, floor(k / w) / h); d[k * 4] = 255 * clamp(Z[k] * q); d[k * 4 + 1] = 255 * C[k]; d[k * 4 + 2] = 255 * clamp((B[k] || low * .5) * q * .84); d[k * 4 + 3] = 255; } g.putImageData(o, 0, 0); };
}
/** Fine stocking stitch: four columns side by side, every stitch a V of two loops. */
export const stitch = () => { const n = 256, c = n / 4, h = n / 6, r = seq(8), S = []; for (let y = 5; y >= 0; y--) for (let x = 0; x < 4; x++) for (const s of [-1, 1]) S.push([(x + .5 + s * .235) * c, (y + .5) * h, PI / 2 + s * (-.42 + (r() - .5) * .1), h * .98, c * .235,   .5, .10, .36]); return weave(n, n, S, { fibre: 1, low: .32, groove: (x) => lerp(.42, 1, pow(abs(sin(x * 4 * PI)), .6)) }); };
/** The rolled edge: narrow ribs up and down with deep grooves between them, and the stitches just visible on them. */
const ribs = () => { const w = 256, H = 512, c = w / 4, h = H / 16, r = seq(6), S = []; for (let y = 15; y >= 0; y--) for (let x = 0; x < 4; x++) for (const s of [-1, 1]) S.push([(x + .5 + s * .21) * c, (y + .5) * h, PI / 2 + s * (-.75 + (r() - .5) * .3), h * 1.15, c * .23,   .5, .22, .34]); return weave(w, H, S, { fibre: 1, low: .50, groove: (x) => { const k = abs(((x * 4) % 1) - .5) * 2; return lerp(1, .30, smooth(.60, .98, k)) * (1 - .15 * k * k); } }); };
/** The braid of the scarf: seven rows of thick strands that dive under each other, none quite like the next; the violet comes and goes along the yarn. */
const braid = () => { const w = 1024, H = 560, rows = 8, n = 19, c = w / n, R = H / rows, r = seq(9), S = []; for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) for (const s of [-1, 1]) { const q = .44 + .20 * sin(x * .8 + y * 1.9 + s * .5) + .14 * sin(x * .27 - y * 2.3 + 1) + (r() - .5) * .62; S.push([(x + .5 + y * .41 + (r() - .5) * .40) * c, (y + .5 + s * .245 + (r() - .5) * .16) * R, s * (-.62 + (r() - .5) * .40), c * (1.06 + (r() - .5) * .34), R * (.262 + (r() - .5) * .07), clamp(q, .05, .95), .04 + r() * .14, .24]); } return weave(w, H, S, { low: .26 }); };
export const grain = (g, w, h, n, a, r, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '0,0,0'},${a * r()})`; g.fillRect(r() * w, r() * h, s, s); } };
/** The same grain on every outfit, drawn once. */
export const fluff = (g, w, h) => { const c = once('fluff', () => { const q = document.createElement('canvas'); q.width = q.height = 1024; grain(q.getContext('2d'), 1024, 1024, 11000, .07, seq(17)); return q; }); for (let x = 0; x < w; x += 1024) g.drawImage(c, x, 0); };
/** The boot from the side: heel left, toe right. Seams, stitches, soft wear. */
const HX = (w) => (z) => (z + .28) / .72 * w, HY = (h) => (y) => (1 - (y + .36) / .45) * h, CAP = (y) => .118 + (y + .2) * .28, HEEL = (y) => -.135 + .01 * sin(y * 9);
function hide(g, w, h) {
  const r = seq(3), X = HX(w), Y = HY(h); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, q = 40 + r() * 140, k = g.createRadialGradient(x, y, 0, x, y, q), c = r() > .5 ? '70,26,6' : '255,232,204'; k.addColorStop(0, `rgba(${c},.24)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
  grain(g, w, h, 30000, .20, r, 3);
  for (const [f, a, b, k] of [[CAP, -.30, -.03, 9], [HEEL, -.30, -.03, 8]]) { const line = (d) => { g.beginPath(); for (let i = 0; i <= 24; i++) { const y = lerp(a, b, i / 24); g.lineTo(X(f(y)) + d, Y(y)); } g.stroke(); }; for (const [q, o] of [[12, .10], [6, .16]]) { g.strokeStyle = `rgba(80,30,8,${o})`; g.lineWidth = q; line(0); } g.strokeStyle = 'rgba(255,214,160,.55)'; g.lineWidth = 5; g.setLineDash([15, 10]); line(k + 3); g.setLineDash([]); }
  const q = g.createLinearGradient(0, Y(-.295), 0, Y(-.23)); q.addColorStop(0, 'rgba(70,26,6,.34)'); q.addColorStop(1, 'rgba(70,26,6,0)'); g.fillStyle = q; g.fillRect(0, Y(-.23), w, h);
}
/** The relief of the leather: fine grain, creases over the instep, sunk seams with raised stitches. */
function grit(g, w, h) {
  const r = seq(5), X = HX(w), Y = HY(h); g.fillStyle = '#999'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
  for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, l = 2 + r() * 5; g.strokeStyle = r() > .5 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.12)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); }
  for (let i = 0; i < 26; i++) { const x = X(-.02 + r() * .13), y = Y(-.17 + r() * .13), l = 30 + r() * 70; g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(x - l / 2, y - l * .15); g.quadraticCurveTo(x, y + 8 - r() * 16, x + l / 2, y + l * .22); g.stroke(); }
  for (const [f, k] of [[CAP, 9], [HEEL, 8]]) { const line = (d) => { g.beginPath(); for (let i = 0; i <= 24; i++) { const y = lerp(-.30, -.03, i / 24); g.lineTo(X(f(y)) + d, Y(y)); } g.stroke(); }; for (const [q, o] of [[14, .22], [6, .35]]) { g.strokeStyle = `rgba(0,0,0,${o})`; g.lineWidth = q; line(0); } g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 6; g.setLineDash([15, 10]); line(k + 3); g.setLineDash([]); }
}
const strap = (g, w, h) => { const r = seq(4); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = r() * w; g.fillStyle = `rgba(${r() > .5 ? '30,10,0' : '255,230,200'},.08)`; g.fillRect(x, 0, 20 + r() * 90, h); } grain(g, w, h, 5000, .16, r); for (const y of [.36, .64]) { g.strokeStyle = 'rgba(20,8,2,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); g.strokeStyle = 'rgba(255,220,180,.35)'; g.lineWidth = 1.5; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(0, h * y + 3); g.lineTo(w, h * y + 3); g.stroke(); g.setLineDash([]); } };

/** Candy swirls and dots on the hat as on the sheet: angle (0 in front, + to his left), height above the edge (0..1), radius. */
const SWIRLS = [[-.66, .15, .080], [.50, .20, .088], [1.32, .19, .080], [.05, .44, .094], [-1.24, .42, .078], [.95, .59, .080], [-.52, .735, .076], [.72, .875, .060], [2.77, .14, .084], [-2.62, .13, .078], [-1.72, .15, .080], [2.88, .42, .092], [-2.72, .53, .074], [-2.0, .40, .070], [1.95, .40, .076], [1.98, .665, .070], [-2.95, .775, .066], [2.02, .14, .070], [-1.55, .67, .066]];
const SPOTS = [[-.40, .335, .026, 0], [1.02, .41, .026, 1], [-.42, .59, .030, 2], [-1.02, .29, .022, 3], [.52, .72, .020, 2], [-2.45, .27, .020, 1], [-2.1, .24, .020, 3], [2.35, .28, .022, 2], [2.4, .58, .020, 3], [3.0, .62, .018, 1], [-2.2, .62, .02, 0], [1.6, .55, .022, 1], [1.62, .30, .02, 3], [-.1, .70, .016, 3], [.1, .10, .018, 3], [-1.15, .63, .02, 1], [-1.9, .80, .018, 2], [1.7, .82, .018, 2]];
/** Dots on the shirt: angle, height from the hips, radius, colour. Front and back are read off the sheet, the sides are filled in. */
const DOTS = (() => {
  const front = [[380, 1072, 21, 0], [533, 1090, 17, 1], [480, 1140, 24, 2], [622, 1173, 22, 2], [397, 1216, 24, 2], [545, 1233, 21, 3], [673, 1126, 19, 1], [602, 1058, 19, 4], [687, 1052, 18, 0], [303, 1160, 17, 1], [307, 1047, 13, 4], [728, 1185, 18, 4], [477, 1350, 24, 0], [348, 1302, 17, 5], [290, 1332, 16, 6], [605, 1300, 13, 1], [668, 1328, 19, 4], [735, 1310, 12, 6], [253, 1205, 12, 0]].map(([x, y, r, c]) => { const Y = (1250 - y) * .00167 - .02; return [Math.asin(clamp((x - 495) * .00167 / GIRTH(Y)[0], -.98, .98)), Y, r * .00165, c]; });
  const back = [[302, 610, 11, 4], [235, 592, 10, 0], [184, 631, 11, 4], [260, 634, 15, 3], [341, 650, 11, 2], [215, 683, 14, 4], [144, 680, 11, 2], [307, 689, 12, 5], [376, 693, 11, 2], [163, 594, 9, 0], [354, 590, 9, 5], [147, 754, 9, 4], [221, 759, 11, 2], [282, 750, 8, 5], [332, 779, 10, 0], [270, 795, 10, 0], [372, 753, 9, 5], [124, 777, 9, 6], [180, 788, 9, 5]].map(([x, y, r, c]) => { const Y = (722 - y) * .0029 - .02; return [PI + Math.asin(clamp((x - 250) * .0029 / GIRTH(Y)[0], -.98, .98)), Y, r * .0029, c]; });
  const all = [...front, ...back], r = seq(21); for (let n = 0; n < 6000; n++) { const a = r() * TAU, Y = lerp(-.24, .30, r()); if (abs(Y + .02) > .055 && all.every(([b, q]) => { const d = abs(((a - b + PI) % TAU + TAU) % TAU - PI) * GIRTH((Y + q) / 2)[0]; return hypot(d, Y - q) > .125; })) all.push([a, Y, .026 + .011 * r(), floor(r() * 7)]); } return all;
})();
/** A round piece of felt with ragged edges, and its hairs. */
export const patch = (g, r, sx, sy, colour, q) => { g.save(); g.scale(sx, sy); g.fillStyle = 'rgba(0,30,20,.28)'; g.beginPath(); g.arc(0, r * .05, r * 1.06, 0, 7); g.fill(); g.fillStyle = colour; g.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, k = r * (1 + .008 * sin(a * 3 + r * 90)); g.lineTo(cos(a) * k, sin(a) * k); } g.fill(); g.restore(); };
export const fuzz = (g, r, sx, sy, q, n = 120) => { g.save(); g.scale(sx, sy); g.lineWidth = r * .036; for (let i = 0; i < n; i++) { const a = q() * TAU, d = sqrt(q()) * r * .96, t = q() * TAU, l = r * .10; g.strokeStyle = q() > .5 ? 'rgba(255,255,255,.18)' : 'rgba(90,0,50,.10)'; g.beginPath(); g.moveTo(cos(a) * d, sin(a) * d); g.lineTo(cos(a) * d + cos(t) * l, sin(a) * d + sin(t) * l); g.stroke(); } g.restore(); };
function swirl(g, r, sx, sy, dark, light, q, turn) {
  patch(g, r, sx, sy, dark, q); g.save(); g.scale(sx, sy); g.rotate(q() * 6); g.fillStyle = light; g.strokeStyle = mix(light, dark, .45); g.lineWidth = r * .03; const n = 5, twist = 3.0 * turn, edge = r * .945, at = (p, k) => { const a = k / n * TAU + twist * pow(1 - p, 1.15); g.lineTo(cos(a) * p * edge, sin(a) * p * edge); };
  for (let k = 0; k < n; k++) { g.beginPath(); for (let i = 0; i <= 26; i++) at(i / 26, k); for (let i = 1; i < 8; i++) at(1, k + .54 * i / 8); for (let i = 26; i >= 0; i--) at(i / 26, k + .54); g.closePath(); g.fill(); g.stroke(); }
  g.restore(); fuzz(g, r, sx, sy, q, 170);
}
export const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
export const shift = (c, h, s, l) => '#' + new THREE.Color(c).offsetHSL(h, s, l).getHexString();
const far = (a, b) => { const p = new THREE.Color(a), q = new THREE.Color(b); return hypot(p.r - q.r, p.g - q.g, p.b - q.b); };
/** The colour of the swirls: whichever stands out best from both the cream in them and the hat. */
const candy = (o) => o.sweet || [o.scarf, o.gold, o.belt, '#d8407c'].reduce((a, c) => { const v = min(far(c, '#fbe3e6'), far(c, o.hat)); return v > a[1] + .05 ? [c, v] : a; }, ['', 0])[0];
/** Paints an outfit. The one from the sheet brings its colours for swirls and dots along; others mix them from their own. */
export function dress(T, o) {
  const on = (t, f) => { const c = t.image; f(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; }, sweet = candy(o), dots = o.dots || [o.gold, o.scarf, mix(o.gold, '#ffffff', .4), mix(o.scarf, '#ffffff', .35), o.belt, '#fff3dc', mix(o.gold, o.scarf, .5)], spots = o.spots || [mix(sweet, '#ffffff', .3), '#fff0c0', mix(o.hat, '#ffffff', .3), mix(o.hat, '#ffffc0', .4)];
  on(T.hatMap, (g, w, h) => {
    const len = TALL / .94; g.fillStyle = o.hat; g.fillRect(0, 0, w, h); const soft = g.createLinearGradient(0, h * .80, 0, h * .70); soft.addColorStop(0, 'rgba(0,20,30,.18)'); soft.addColorStop(1, 'rgba(0,20,30,0)'); g.fillStyle = soft; g.fillRect(0, h * .6, w, h * .4);
    const at = (th, t, r, f) => { const s = lerp(.10, 1, t), R = HATS(s)[2], y = h * (1 - s * .94), x = (th / TAU + 1) % 1 * w, sx = w / (TAU * R), sy = h / len; for (const d of [-w, 0, w]) if (x + d > -r * sx && x + d < w + r * sx) { g.save(); g.translate(x + d, y); f(r, sx, sy, seq(Math.round(1000 + th * 90 + t * 700))); g.restore(); } };
    SPOTS.forEach(([th, t, r, c]) => at(th, t, r, (R, x, y, k) => { patch(g, R, x, y, mix(spots[c], o.hat, .08), k); fuzz(g, R, x, y, k, 40); }));
    SWIRLS.forEach(([th, t, r], i) => at(th, t, r, (R, x, y, k) => swirl(g, R, x, y, sweet, o.cream || '#fbe3e6', k, i % 3 ? 1 : -1))); fluff(g, w, h);
  });
  on(T.clothMap, (g, w, h) => {
    g.fillStyle = o.cloth; g.fillRect(0, 0, w, h); const V = (y) => along(y) * h, dusk = (y0, y1, a) => { const k = g.createLinearGradient(0, V(y0), 0, V(y1)); k.addColorStop(0, `rgba(0,20,30,${a})`); k.addColorStop(1, 'rgba(0,20,30,0)'); g.fillStyle = k; g.fillRect(0, min(V(y0), V(y1)), w, abs(V(y1) - V(y0))); };
    DOTS.forEach(([a, y, r, c]) => { const R = GIRTH(y)[0], x = ((a / TAU) % 1 + 1) % 1 * w, sx = w / (TAU * R), sy = h / LONG; for (const d of [-w, 0, w]) if (x + d > -99 && x + d < w + 99) { const k = seq(Math.round(900 + y * 900 + a * 70)); g.save(); g.translate(x + d, V(y)); patch(g, r, sx, sy, dots[c], k); fuzz(g, r, sx, sy, k, 60); g.restore(); } });
    dusk(.36, .22, .34); g.fillStyle = 'rgba(0,20,30,.34)'; g.fillRect(0, 0, w, V(.36)); dusk(-.05, -.085, .34); dusk(.008, .03, .2); dusk(-.275, -.20, .30); fluff(g, w, h);
  });
}

// ---------------------------------------------------------------- materials

/** The sheet is lit harder than the game: more of the sun and less of the sky on his materials, the global lights stay as they are. */
export const contrast = (s, sun, sky) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse*=${sun.toFixed(2)};reflectedLight.indirectDiffuse*=${sky.toFixed(2)};`); };
/** Wool: the stitches are darker in their gaps, felt lies smooth on top, and fine hairs catch light at the outline. `fur`: the see-through layers of fuzz. */
export function wool(m, { low = .5, hairs = .3, id = '', uniforms, vert = '', head = '', vertex = '', color = '', fur = 0, own = 0 }) {
  m.customProgramCacheKey = () => `wool${low}${hairs}${id}${fur}`; if (fur) { m.transparent = true; m.depthWrite = false; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms); contrast(s, 1.28, .70);
    s.vertexShader = `${vert}${head}varying vec2 vW;${fur ? 'attribute float fur;varying float vFur;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}vW=uv;${fur ? 'vFur=fur;' : ''}`);
    s.fragmentShader = `${head}varying vec2 vW;${fur ? 'varying float vFur;' : ''}float gFelt=0.;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 knit=vec3(1.);\n#ifdef USE_BUMPMAP\nknit=texture2D(bumpMap,vBumpMapUv).xyz;\n#endif\n${color}
        diffuseColor.rgb*=mix(mix(${low.toFixed(2)},1.62,pow(knit.z,1.8)),mix(.88,1.06,knit.z),gFelt);
        ${fur ? `vec2 q=vW*vec2(${fur});float w=max(fwidth(q.x),fwidth(q.y));diffuseColor.a=mix(step(vFur*.8+.1,h21(floor(q)))*(1.-vFur*.45),(1.-vFur)*.30+.06,smoothstep(.7,1.8,w))*mix(.10,.85,pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6));` : ''}}`)
      .replace('#include <normal_fragment_maps>', '#ifdef USE_BUMPMAP\nnormal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd()*(1.-.8*gFelt),faceDirection);\n#endif')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{float f=1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);totalEmissiveRadiance+=diffuseColor.rgb*${own.toFixed(2)}+(diffuseColor.rgb*.8+.05)*pow(f,2.2)*${hairs.toFixed(2)};${id === 'scarf' ? 'totalEmissiveRadiance+=vec3(1.,.42,.12)*vGlow*.30;' : ''}}`);
  }; return m;
}
/** `spot`: colour of the freckles. `many`: bigger and closer together. `own`: more to paint, with the place in `p` and the freckles in `a`; needs an `id`. */
export function skinOf(color, { id = '', spot = 'vec3(.40,.085,.045)', own = '', many = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .72 }); m.customProgramCacheKey = () => 'freckles' + id;
  m.onBeforeCompile = (s) => {
    contrast(s, 1.12, .84); s.vertexShader = 'attribute vec4 rest;varying vec4 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;');
    s.fragmentShader = `varying vec4 vRest;vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
      float speck(vec3 p,float s,float n,float r){vec3 q=p/s,c=floor(q),h=h33(c+7.),k=h33(c+91.);float w=max(fwidth(q.x),max(fwidth(q.y),fwidth(q.z)));r*=.5+k.x;return step(h.x,n)*(1.-smoothstep(r-.02-w,r+.02+w,length(q-c-.5-(k-.5)*.45)))*(1.-smoothstep(.25,.6,w));}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 p=vRest.xyz;float a=${many ? `max(speck(p*vec3(1.,.8,1.),.046,.80,.15)*.9,max(speck(p*vec3(.8,1.,1.)+3.3,.030,.80,.15)*.8,speck(p+8.1,.019,.65,.15)*.6))` : 'max(speck(p,.050,.55,.105)*.92,max(speck(p+3.3,.032,.55,.11)*.75,speck(p+8.1,.022,.40,.12)*.5))'};
        diffuseColor.rgb*=1.+.07*sin(p.x*23.+2.*sin(p.y*17.))*sin(p.y*19.+p.z*21.);diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.66,.60),max(0.,vRest.w));${own}diffuseColor.rgb=mix(diffuseColor.rgb,${spot},a);}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float f=1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);totalEmissiveRadiance+=vec3(.42,.13,.07)*pow(f,2.2)*.38+diffuseColor.rgb*.10+vec3(1.,.40,.10)*max(0.,-vRest.w)*.34;}'); // light that comes through the skin at the edges
  }; return m;
}
/** The dark face, with the warm light of the eyes on it. */
function faceOf(E) {
  const m = new THREE.MeshStandardMaterial({ color: 0x1c1311, roughness: .95 }); m.customProgramCacheKey = () => 'glowing';
  m.onBeforeCompile = (s) => { s.uniforms.uEye = { value: new THREE.Vector3(E.x, E.y, .318) }; s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = 'varying vec3 vP;uniform vec3 uEye;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float d=length(vec3(abs(vP.x),vP.yz)-uEye);totalEmissiveRadiance+=vec3(1.,.42,.10)*(.95*exp(-pow(max(0.,d-.045)/.018,1.3))+.12*exp(-max(0.,d-.05)/.05));}'); };
  return m;
}
export function materials(F) {
  const S = once('textures', () => ({ stitch: canvas(256, 256, stitch()), ribs: canvas(256, 512, ribs(), false, [21, 1]), braid: canvas(1024, 560, braid(), false, [3, 14 / 8]), hide: canvas(1024, 640, hide, true), grit: canvas(1024, 640, grit), strap: canvas(1024, 64, strap, true) }));
  const knit = (x, y) => { const t = S.stitch.clone(); t.repeat.set(x, y); t.needsUpdate = true; return t; };
  const T = { hatMap: canvas(2048, 1024, null, true), clothMap: canvas(1024, 1024, null, true) };
  const m = (o) => { const q = new THREE.MeshStandardMaterial({ roughness: 1, ...o }); if (q.map) { q.emissiveMap = q.map; q.emissive.set(0xffffff); } q.emissiveIntensity = .16; return q; };
  const C = (n) => Object.fromEntries([...n].map((k) => [k, { value: new THREE.Color() }])), pomC = C('abc'), yarnC = C('abc'), wear = { base: { value: new THREE.Color() } }, cloth = { base: { value: new THREE.Color() } };
  const felt = (u) => ({ uniforms: u, head: 'uniform vec3 base;', color: 'gFelt=smoothstep(.10,.30,distance(normalize(diffuseColor.rgb+.001),normalize(base+.001)));' });
  const pom = { id: 'pom', uniforms: pomC, vert: 'attribute float yarn;', head: 'uniform vec3 a,b,c;varying float vY;', vertex: 'vY=yarn;', color: 'vec3 y=vY<.5?a:vY<1.5?b:c;float turn=vW.x*14.+vW.y*7.,n=h21(vec2(floor(turn*3.),floor(vW.y)));y=mix(y,b,smoothstep(.55,1.,sin(vW.y*2.1+floor(vW.y)*4.))*.35);diffuseColor.rgb=y*(.68+.07*sin(turn*6.2832)+.22*n)*mix(.38,1.04,smoothstep(-.35,.8,cos(vW.x*6.2832)));', own: .16 };
  const yarn = { id: 'scarf', uniforms: yarnC, vert: 'attribute float glow;', head: 'uniform vec3 a,b,c;varying float vGlow;', vertex: 'vGlow=glow;', color: 'float t=knit.y;diffuseColor.rgb=mix(mix(a,b,smoothstep(.10,.55,t)),c,smoothstep(.66,.90,t));', own: .16 };
  const M = {
    hat: wool(m({ map: T.hatMap, bumpMap: knit(28, 13), bumpScale: 3 }), { low: .22, hairs: .26, ...felt(wear) }), brim: wool(m({ bumpMap: S.ribs, bumpScale: 3 }), { low: .20, hairs: .30, own: .16 }),
    hatFur: wool(m({ map: T.hatMap }), { hairs: .12, id: 'hat', fur: '620.,300.' }), brimFur: wool(m({}), { hairs: .12, id: 'brim', fur: '620.,90.', own: .16 }),
    cloth: wool(m({ map: T.clothMap, bumpMap: knit(29, 11), bumpScale: 3, side: THREE.DoubleSide }), { low: .22, hairs: .26, ...felt(cloth) }),
    scarf: wool(m({ bumpMap: S.braid, bumpScale: 4 }), { low: .16, hairs: .34, ...yarn }), scarfFur: wool(m({ bumpMap: S.braid, bumpScale: 2 }), { low: .30, hairs: .15, ...yarn, fur: '620.,190.' }),
    pom: wool(m({}), { hairs: .4, ...pom }), pomFur: wool(m({}), { hairs: .1, ...pom, fur: '30.,26.' }),
    skin: skinOf(F.skin), leather: m({ map: S.strap, bumpMap: S.strap, bumpScale: 1, roughness: .72 }), boot: m({ map: S.hide, bumpMap: S.grit, bumpScale: 11, roughness: .50 }), sole: m({ map: S.hide, roughness: .75 }),
    face: faceOf(F.eyes), eye: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  for (const k of ['boot', 'sole', 'leather']) { M[k].customProgramCacheKey = () => 'hide'; M[k].onBeforeCompile = (s) => contrast(s, 1.18, .66); }
  M.setTextured = () => {};
  M.wear = (o) => {
    dress(T, o); for (const [k, c] of [['brim', o.hat], ['brimFur', o.hat], ['leather', o.belt], ['boot', o.boot], ['sole', mix(o.boot, '#6a3a08', .35)]]) M[k].color.set(c);
    for (const [k, c] of [['leather', o.belt], ['boot', o.boot], ['sole', o.boot]]) { M[k].emissive.set(c); M[k].emissiveIntensity = k === 'leather' ? .16 : .12; } // warm light in the shadows of the leather
    wear.base.value.set(o.hat); cloth.base.value.set(o.cloth); const y = o.yarn || [shift(o.scarf, .015, 0, .04), o.scarf, shift(o.scarf, -.13, -.1, -.04)], set = (u, l) => ['a', 'b', 'c'].forEach((k, i) => u[k].value.set(l[i]));
    set(yarnC, y); set(pomC, [candy(o), mix(o.cream || '#fbe9e8', '#c9a0a8', .28), o.mint || mix(o.hat, '#ffffff', .55)]);
  };
  return M;
}
/** The eye glows: nearly white in the middle, orange at its edge. */
export const eye = (k) => { const g = new THREE.SphereGeometry(.036, 20, 12), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(0xfff3b4), b = new THREE.Color(0xffa63a), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { q.copy(a).lerp(b, smooth(.78, 1, hypot(p.getX(i), p.getY(i)) / .036)); q.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.scale(k[0], k[1], .5); };
