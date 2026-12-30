// Things in the castle yard: the two buttons in the floor, the well and the big scroll.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as K from './candy.js';
import { smooth, surface } from './geo.js';

const { sin, cos, PI, abs, max, hypot, exp } = Math, TAU = PI * 2, GOLD = 0xf2b23a, IRON = 0x4a4560;
const wood = (a, b, axis = 1, o = 0) => { const A = K.col(a), B = K.col(b); return (x, y, z, k) => { const p = [x, y, z], l = p[axis], [m, n] = p.filter((_, i) => i !== axis); k.copy(A).lerp(B, smooth(-.4, .5, K.noise(l * 1.4 + o, m * 14, n * 14) + .3 * K.noise(l * 5, m * 30 + o, n * 30))); }; };
const V = (...p) => new THREE.Vector3(...p), tube = (pts, r, n = 24, m = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, m);
const prop = (out, mat = K.candy) => { const m = new THREE.Mesh(K.settle(K.merge(out), 1), mat); m.castShadow = m.receiveShadow = true; return m; };
/** A turned shape from its outline [radius, height], with soft corners as drawn. */
const turned = (rows, seg = 48) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), seg);

/** A block of a round wall: between two radii and two angles, a cushion of stone with worn corners. */
function stone(r0, r1, y0, y1, a0, a1, o) {
  const g = new RoundedBoxGeometry(1, 1, 1, 2, .16), p = g.attributes.position, w = (a1 - a0) * r1, h = y1 - y0, d = r1 - r0;
  for (let i = 0; i < p.count; i++) { const n = 1 + .05 * sin(p.getX(i) * 5 + o * 3) * cos(p.getY(i) * 4 + o); const u = p.getX(i) * n, v = p.getY(i), q = p.getZ(i) * n, a = (a0 + a1) / 2 + u * (a1 - a0), r = (r0 + r1) / 2 + q * d; p.setXYZ(i, sin(a) * r, (y0 + y1) / 2 + v * h, cos(a) * r); }
  g.computeVertexNormals(); g.deleteAttribute('uv'); return smoothed(g);
}
/** One normal for all points in the same place. */
function smoothed(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => Math.round(q * 2e3)).join(); (m.get(k) || m.set(k, []).get(k)).push(i); }
  for (const l of m.values()) { const v = V(0, 0, 0); for (const i of l) v.add(V(n.getX(i), n.getY(i), n.getZ(i))); v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); } return g;
}
const LILAC = [0xa99ac0, 0x9486b0, 0xbcabc8, 0xa08fae, 0xb39cb4];

/** A round pressure plate in the floor with an arrow: -1 points to the left, 1 to the right. */
export function makeButton(dir = 1) {
  const group = new THREE.Group(), base = [], top = [], lamp = K.lamp(); lamp.emissive.set(0xff9ad0); lamp.emissiveIntensity = 0;
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, g = .02; base.push(K.part(stone(.515, .62, -.03, .125 + .008 * sin(i * 5), a + g, a + TAU / 12 - g, i), LILAC[i % 5], { rough: .9 })); }
  base.push(K.part(turned([[0, .02], [.53, .02]], 40), 0x35243f));
  top.push(K.part(turned([[0, .180], [.36, .180], [.405, .186], [.43, .200], [.462, .198], [.488, .182], [.498, .150], [.498, -.02]], 56), (x, y, z, k) => { const r = hypot(x, z); k.set(0xe8528f).lerp(K.col(0xf58ab6), smooth(.42, 0, r)); if (r > .395) k.set(r > .49 ? 0xb87a22 : GOLD); }, { rough: .45, glow: .10 }));
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; top.push(K.part(new THREE.SphereGeometry(.021, 8, 6), 0xfff0d6, { rough: .4, glow: .2, at: [cos(a) * .447, .203, sin(a) * .447] })); }
  const s = new THREE.Shape(); [[.29, 0], [.02, .27], [.02, .115], [-.26, .115], [-.26, -.115], [.02, -.115], [.02, -.27]].forEach(([x, y], i) => (i ? s.lineTo(x * dir, y) : s.moveTo(x * dir, y)));
  const arrow = (grow, h, c, o) => K.part(new THREE.ExtrudeGeometry(s, { depth: h, bevelThickness: .016, bevelSize: grow, bevelSegments: 3 }), c, { rot: [-PI / 2, 0, 0], ...o }); top.push(arrow(.032, .012, 0x7a1f56, { at: [0, .180, 0], rough: .6 }), arrow(.008, .034, 0xfff2d2, { at: [0, .182, 0], rough: .5, glow: .30 }));
  const plate = prop(top, lamp); group.add(prop(base), plate); let t = 9, y = 0;
  const me = {
    group, /** Height to stand on now. */ top: .2,
    press() { t = 0; },
    update(dt) { if (t > 3) return; t += dt; const k = t < .09 ? smooth(0, .09, t) : exp(-max(0, t - .16) * 5) * (1 + max(0, t - .16) * 5); y = -.10 * k; plate.position.y = y; me.top = .2 + y; const l = smooth(0, .06, t) * (1 - smooth(.35, 1.5, t)); lamp.emissiveIntensity = .75 * l; if (t > 3) { plate.position.y = 0; me.top = .2; lamp.emissiveIntensity = 0; } },
  };
  return me;
}

export function makeWell() {
  const group = new THREE.Group(), out = [], put = (g, c, o) => out.push(K.part(g, c, o));
  [[0, .30, 13, .74, 1.05], [.29, .58, 12, .74, 1.00]].forEach(([y0, y1, n, r0, r1], j) => { for (let i = 0; i < n; i++) { const a = (i + j * .5) / n * TAU, w = .035; put(stone(r0, r1 + .025 * sin(i * 7 + j), y0 - (j ? 0 : .05), y1, a + w / 2, a + TAU / n - w / 2, i + j * 9), (x, y, z, k) => { k.set(LILAC[(i * 3 + j) % 5]).multiplyScalar(.78 + .22 * smooth(0, .5, y) + .10 * K.noise(x * 6, y * 6, z * 6)); }, { rough: .9 }); } });
  put(turned([[1.0, 0], [.97, .56]], 40), 0x55425f); // the mortar behind them
  for (let i = 0, n = 11; i < n; i++) { const a = i / n * TAU + .2, w = .03; put(stone(.68, 1.09 + .02 * sin(i * 5), .57, .85 + .015 * sin(i * 3), a + w / 2, a + TAU / n - w / 2, i * 2), (x, y, z, k) => { k.set([0xd9c4d6, 0xcbb4d0, 0xe4d0d8][i % 3]).multiplyScalar(.92 + .14 * K.noise(x * 5, y * 5, z * 5)); }, { rough: .85, fuzz: .08 }); }
  { const g = new THREE.CylinderGeometry(.75, .75, .86, 40, 5, true), I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; }); put(g, (x, y, z, k) => k.set(0x2a1c3e).lerp(K.col(0x6d5a86), smooth(-.1, .43, y)), { at: [0, .42, 0] }); }
  // Dark water that holds a piece of the evening sky
  put(new THREE.CircleGeometry(.75, 48, 0, TAU).rotateX(-PI / 2), 0x14264e, { rough: .1, at: [0, .52, 0], glow: .2 });
  const ripple = (x, z, r, w, a0, a1, c, glow) => put(new THREE.RingGeometry(r - w, r + w, 28, 1, a0, a1).rotateX(-PI / 2), c, { rough: .1, glow, at: [x, .526, z] });
  ripple(.05, 0, .50, .014, .3, 2.2, 0x5f8fe0, .5); ripple(.05, 0, .50, .012, 3.5, 1.7, 0x4a72c8, .4); ripple(.05, 0, .30, .014, 4.4, 2.6, 0x7fb4f5, .6); put(new THREE.SphereGeometry(.075, 14, 6).scale(1.7, .05, 1), 0xd9ecff, { glow: .8, at: [-.24, .53, .30], rot: [0, .5, 0] }); put(new THREE.SphereGeometry(.035, 10, 6).scale(1.6, .08, 1), 0xd9ecff, { glow: .8, at: [-.04, .53, .43], rot: [0, .3, 0] });
  // Two posts a little out of line, and the roller across them
  const Y = 2.12; for (const s of [-1, 1]) {
    const g = new RoundedBoxGeometry(.17, 2.36, .19, 3, .045), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - .06 * y) - s * .025 * y); }
    const h = new THREE.CylinderGeometry(.085, .09, 2.32, 10, 12), q = h.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + .10 * sin(a * 3 + y * 2); q.setXYZ(i, q.getX(i) * k + .02 * sin(y * 2.4 + s), y, q.getZ(i) * k); } h.computeVertexNormals();
    put(h, wood(0x9a5c38, 0x64352a, 1, s * 3), { rough: .85, at: [s * .90, 1.18, 0], rot: [0, 0, s * .02] });
    put(new THREE.TorusGeometry(.10, .03, 8, 18).rotateX(PI / 2), IRON, { rough: .45, at: [s * .90, .93, 0] }); put(new THREE.TorusGeometry(.135, .045, 9, 22).rotateY(PI / 2), wood(0x8a4a30, 0x5a2b26, 2), { rough: .8, at: [s * .92, Y, 0] });
    put(new THREE.SphereGeometry(.10, 14, 10), GOLD, { rough: .35, glow: .1, at: [s > 0 ? .866 : -.858, 2.39, 0] });
  }
  put(new THREE.CylinderGeometry(.085, .085, 2.14, 16, 22).rotateZ(PI / 2), wood(0xb3743f, 0x7d482c, 0, 5), { rough: .8, at: [0, Y, 0] }); for (const s of [-1, 1]) put(new THREE.CylinderGeometry(.105, .105, .05, 16).rotateZ(PI / 2), IRON, { rough: .45, at: [s * 1.08, Y, 0] });
  const ROPE = (x, y, z, k) => k.set(0xe2c08a).multiplyScalar(.86 + .2 * sin((x * 1.2 + y + z) * 70)); { const P = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 7; P.push([-.20 + i / 90 * .40, Y + cos(a) * .108, sin(a) * .108]); } put(tube(P, .029, 126, 6), ROPE, { rough: .95 }); put(tube([[.20, Y + .10, .04], [.20, Y + .02, .112], [.203, Y - .1, .114], [.20, Y - .3, .11], [.20, 1.47, .11]], .024, 26, 6), ROPE, { rough: .95 }); }
  put(tube([[1.08, Y, 0], [1.22, Y, 0], [1.25, Y - .03, .01], [1.27, Y - .19, .13], [1.29, Y - .22, .155], [1.34, Y - .23, .16], [1.50, Y - .23, .16]], .027, 40, 8), IRON, { rough: .4 }); put(new THREE.CapsuleGeometry(.048, .14, 5, 12).rotateZ(PI / 2), 0xe05a86, { rough: .5, at: [1.44, Y - .23, .16] });
  // The bucket
  const bx = .20, bz = .11, by = .98; put(turned([[0, 0], [.15, 0], [.165, .02], [.205, .30], [.185, .305], [.15, .05], [0, .05]], 22), (x, y, z, k) => k.set(0xb3743f).multiplyScalar((Math.round((Math.atan2(z, x) + PI) / TAU * 22) % 3 ? 1 : .72)), { rough: .85, at: [bx, by, bz] }); for (const [r, y] of [[.172, .05], [.200, .235]]) put(new THREE.TorusGeometry(r, .014, 6, 26).rotateX(PI / 2), IRON, { rough: .4, at: [bx, by + y, bz] }); put(tube([[bx - .20, by + .27, bz], [bx - .15, by + .42, bz], [bx, by + .49, bz], [bx + .15, by + .42, bz], [bx + .20, by + .27, bz]], .013, 18, 6), IRON, { rough: .4 });
  // Moss at the foot and a few drops of candy colour
  for (let i = 0; i < 20; i++) { const a = i * 2.39996, r = 1.06 + .05 * sin(i * 4); if (abs(sin(a)) < .1) continue; put(new THREE.SphereGeometry(.07 + .04 * abs(sin(i * 3)), 9, 6).scale(1.3, .6, 1), i % 2 ? 0x6f9440 : 0x86a94c, { fuzz: .3, at: [cos(a) * r, .02, sin(a) * r] }); }
  for (const [a, y, s] of [[.5, .85, .11], [.75, .84, .08], [3.6, .85, .10], [4.9, .57, .07]]) put(new THREE.SphereGeometry(s, 10, 6).scale(1.4, .35, 1), 0x7fa348, { fuzz: .3, at: [sin(a) * .98, y, cos(a) * .98] });
  group.add(prop(out)); return { group };
}

export function makeScroll() {
  const group = new THREE.Group(), tilt = new THREE.Group(), out = [], put = (g, c, o) => out.push(K.part(g, c, o)), Y = 2.42, L = 1.95, HALF = .92, RR = .125;
  /** The sheet: down from the roller, blown out softly, and curled forward at the end. u across, v along it. Its lower end hangs askew. */
  const curl = .80, sheet = (u, v, off = 0) => {
    const long = L * (1 + .035 * sin(u * 5 + .6) + .07 * (u - .5)), w = (u - .5) * 2, x = w * HALF * (1 - .05 * sin(v * PI) + .02 * sin(v * 9 + u * 2)), wave = .055 * sin(w * 2.5 + v * 3) * smooth(0, .5, v) + .09 * sin(v * 2.6) * (1 - .3 * w * w);
    if (v <= curl) return [x, Y - .02 - long * v, RR + wave + off]; const r0 = .115 + .02 * sin(w * 2 + 1), a = (v - curl) / (1 - curl) * 5.0, r = r0 * (1 - .07 * a), y = Y - .02 - long * curl, z = RR + .055 * sin(w * 2.5 + curl * 3) + .09 * sin(curl * 2.6) * (1 - .3 * w * w); return [x, y - sin(a) * (r - off) , z + r0 - cos(a) * (r - off)];
  };
  const PAPER = (k, x, y) => k.set(0xf6e2b8).lerp(K.col(0xdcb079), .62 * smooth(HALF - .22, HALF, abs(x)) + .35 * smooth(.0, .6, K.noise(x * 2.4, y * 2.4)) + .25 * smooth(.75, .45, y));
  for (const [off, flip] of [[.012, 0], [-.012, 1]]) { const g = surface(22, 46, (u, v) => sheet(u, v, off), false), I = g.index.array, n = g.attributes.normal; const front = n.getZ(23 * 10 + 11) > 0; if (front === !!flip) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; n.array.forEach((v, i, a) => { a[i] = -v; }); } put(g, (x, y, z, k) => { PAPER(k, x, y); if (flip) k.multiplyScalar(.80); }, { rough: .9, glow: .10 }); }
  { // the thin edges at the sides, a little darker and worn
    for (const s of [0, 1]) put(tube(Array.from({ length: 40 }, (_, i) => sheet(s, i / 39)), .015, 50, 5), 0xc99a62, { rough: .9 }); put(tube(Array.from({ length: 16 }, (_, i) => sheet(i / 15, 1)), .015, 24, 5), 0xc99a62, { rough: .9 }); }
  // Writing nobody can read: flat ribbons of ink that lie on the sheet
  const ink = (pts, w, c = 0x9a6a5e) => { const P = [], I = [], N = []; pts.forEach(([u, v, k = 1], i) => { const [a, b] = [pts[max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]], dx = (b[0] - a[0]) * HALF * 2, dy = -(b[1] - a[1]) * L, l = hypot(dx, dy) || 1, q = w * k / 2, px = -dy / l * q, py = dx / l * q; for (const s of [-1, 1]) { P.push(...sheet(u + s * px / (HALF * 2), v - s * py / L, .017)); N.push(0, 0, 1); } if (i) { const j = i * 2; I.push(j - 2, j, j - 1, j - 1, j, j + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); put(g, c, { rough: 1 }); };
  const curlAt = (u, v, r, s = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * 9, q = r * (1 - i / n * .85); return [u + s * q * cos(a) / (HALF * 2), v + q * sin(a) / L, .5 + .5 * sin(i / n * PI)]; });
  ink(curlAt(.5, .145, .11), .034, 0x8c3f6c); ink(curlAt(.35, .15, .065, -1), .022, 0x8c3f6c); ink(curlAt(.65, .15, .065), .022, 0x8c3f6c);
  for (let j = 0; j < 6; j++) { let u = j ? .15 : .33; const v = .275 + j * .073, end = j === 5 ? .46 : .85; let w = 0; while (u < end - .03) { const len = Math.min(end - u, .06 + .11 * abs(sin(j * 5.3 + w * 2.1))), n = Math.ceil(len * 260), b = w + j * 3; ink(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [u + t * len, v + .0105 * sin(t * len * 190 + b) * (.6 + .5 * sin(b * 1.7 + t * 5)), .62 + .30 * sin(t * 40 + b)]; }), .024); u += len + .028; w++; } }
  { // The initial, and the wax seal on two ribbons
    const at = (u, v, o) => sheet(u, v, o); ink([[.16, .245], [.23, .245], [.23, .305], [.16, .305], [.16, .245]], .02, 0xd08a2a); ink(curlAt(.195, .275, .04), .02, 0xd8436f);
    const p = at(.70, .70, .03); for (const [s, c] of [[-1, 0xd8436f], [1, 0xb52d5a]]) ink(Array.from({ length: 9 }, (_, i) => [.70 + s * i * .0045, .70 + i * .0125, 1]), .075, c); const w = turned([[0, .035], [.085, .035], [.10, .05], [.125, .05], [.145, .03], [.15, 0]], 40), q = w.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = hypot(x, z), a = Math.atan2(z, x), k = 1 + smooth(.09, .15, r) * (.07 * sin(a * 5 + 1) + .05 * sin(a * 8)); q.setX(i, x * k); q.setZ(i, z * k); } w.computeVertexNormals();
    put(w, 0xc8203c, { rough: .3, at: p, rot: [PI / 2, 0, 0] }); const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? .028 : .062; i ? s.lineTo(cos(a) * r, sin(a) * r) : s.moveTo(cos(a) * r, sin(a) * r); } put(new THREE.ExtrudeGeometry(s, { depth: .012, bevelThickness: .006, bevelSize: .006, bevelSegments: 1 }), 0xf0607a, { rough: .35, at: [p[0], p[1], p[2] + .034] }); }
  // The roller with what is still rolled up, and its gold knobs
  { const g = new THREE.CylinderGeometry(RR, RR, HALF * 2 + .02, 26, 6).rotateZ(PI / 2); put(g, (x, y, z, k) => { PAPER(k, x, 2); k.multiplyScalar(.93); }, { rough: .9, glow: .08, at: [0, Y, 0] }); for (const s of [-1, 1]) for (const r of [.05, .08, .11]) put(new THREE.TorusGeometry(r, .007, 5, 22).rotateY(PI / 2), 0xb98650, { at: [s * (HALF + .012), Y, 0] }); }
  put(new THREE.CylinderGeometry(.055, .055, 2.5, 14, 20).rotateZ(PI / 2), wood(0x9a5c38, 0x64352a, 0), { rough: .8, at: [0, Y, 0] });
  for (const s of [-1, 1]) { put(turned([[0, .24], [.035, .23], [.05, .19], [.035, .165], [.075, .155], [.105, .130], [.122, .095], [.122, .06], [.10, .025], [.06, 0]], 22), GOLD, { rough: .3, glow: .12, rot: [0, 0, -s * PI / 2], at: [s * 1.20, Y, 0] }); }
  // The stand: two forked poles behind it and a bar between them; it leans a little back
  for (const s of [-1, 1]) { put(tube([[s * 1.10, -.05, -.10], [s * 1.07, .8, -.11], [s * 1.09, 1.6, -.09], [s * 1.075, 2.27, -.06]], .062, 26, 9), wood(0x8a4a30, 0x5a2b26, 1, s), { rough: .85 }); put(tube([[s * 1.075, 2.22, -.05], [s * 1.075, 2.27, .06], [s * 1.075, 2.40, .115], [s * 1.075, 2.52, .10]], .036, 14, 7), IRON, { rough: .45 }); put(tube([[s * 1.075, 2.20, -.07], [s * 1.075, 2.36, -.11], [s * 1.075, 2.54, -.10]], .04, 10, 7), IRON, { rough: .45 }); put(tube([[s * 1.08, .52, -.10], [s * 1.12, .2, -.36], [s * 1.14, -.04, -.55]], .045, 12, 7), wood(0x8a4a30, 0x5a2b26, 1, s + 4), { rough: .85 }); put(new THREE.SphereGeometry(.13, 12, 8).scale(1.4, .6, 1.2), LILAC[s + 1], { rough: .9, at: [s * 1.10, .02, -.08] }); put(new THREE.SphereGeometry(.10, 12, 8).scale(1.4, .6, 1.2), LILAC[s + 2], { rough: .9, at: [s * 1.20, .01, .05] }); }
  put(tube([[-1.09, .42, -.12], [0, .40, -.13], [1.09, .42, -.12]], .04, 14, 7), wood(0x9a5c38, 0x64352a, 0, 2), { rough: .85 });
  tilt.add(prop(out)); tilt.rotation.z = -.05; group.add(tilt); return { group };
}
