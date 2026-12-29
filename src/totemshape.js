// The shapes of the totem pole: thirteen faces on one axle, each a link of its own that can turn alone. Runs beside the game, which only
// gets finished points (see totem.js). Bodies are signed distance functions, hit by rays from the axle, with more of them in front.
import { BufferGeometry } from 'three/src/core/BufferGeometry.js'; import { Float32BufferAttribute } from 'three/src/core/BufferAttribute.js'; import { Object3D } from 'three/src/core/Object3D.js';
import { CylinderGeometry } from 'three/src/geometries/CylinderGeometry.js'; import { SphereGeometry } from 'three/src/geometries/SphereGeometry.js'; import { CatmullRomCurve3 } from 'three/src/extras/curves/CatmullRomCurve3.js'; import { Color } from 'three/src/math/Color.js'; import { Vector3 } from 'three/src/math/Vector3.js';
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { clamp, lerp, smooth, smin, ellipsoid, capsule } from './geo.js';

const { sin, cos, PI, abs, hypot, max, min, pow, sqrt, exp, floor, round, atan2 } = Math, TAU = PI * 2, V = (...a) => new Vector3(...a);
const smax = (a, b, k) => -smin(-a, -b, k), hash = (x, y, z = 0) => { const n = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - floor(n); };
/** Smooth noise 0..1; `m`: repeats after so many cells. */
const cloud = (x, y, z = 0, m = 1e9, n = m) => { const X = floor(x), Y = floor(y), Z = floor(z), e = (t) => t * t * (3 - 2 * t), u = e(x - X), v = e(y - Y), w = e(z - Z), w_ = (a, b) => ((a % b) + b) % b, h = (a, b, c) => hash(w_(X + a, m), w_(Y + b, n), Z + c), s = (c) => lerp(lerp(h(0, 0, c), h(1, 0, c), u), lerp(h(0, 1, c), h(1, 1, c), u), v); return w ? lerp(s(0), s(1), w) : s(0); };

// ---------------------------------------------------------------- what things are made of
/** 0-5 are drawn on tiles; the rest is worked out in the shader. */
const FELT = 0, CHOC = .25, KNIT = 1, WOOD = 2, FUR = 3, WOOL = 4, CRUMB = 5, SATIN = 6, IRIS = 7, BIG = 7.4, BLACK = 8, JELLY = 9;
/** Six small tiles as layers of one texture: height, its slope both ways, and a number for each grain of sugar. */
function tiles(N = 256) {
  const D = new Uint8Array(N * N * 4 * 6), dots = (n, seed) => Array.from({ length: n }, (_, i) => [hash(i, 1, seed), hash(i, 2, seed), hash(i, 3, seed)]), per = (a) => abs(a - round(a));
  const near = (P, u, v) => { let a = 9, b = 9; for (const [x, y] of P) { const d = hypot(per(u - x), per(v - y)); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; };
  const jitter = Array.from({ length: 36 }, (_, i) => [((i % 6) + .5 + .6 * (hash(i, 5) - .5)) / 6, (floor(i / 6) + .5 + .6 * (hash(i, 6) - .5)) / 6]), pits = dots(70, 4);
  const F = [
    (u, v) => .5 * cloud(u * 40, v * 40, 0, 40) + .3 * cloud(u * 85, v * 85, 1, 85) + .2 * cloud(u * 9, v * 9, 2, 9),
    (u, v) => { // knitting: four columns, four rows of plump V's
      let h = 0; const c = u * 4, x = c - floor(c) - .5; for (const s of [-1, 1]) for (const r of [-1, 0, 1]) { const y = v * 4 - floor(v * 4) - .5 + r, X = x - s * .225, a = s * -.42, p = X * cos(a) + y * sin(a), q = -X * sin(a) + y * cos(a), d = (p / .235) ** 2 + (q / .68) ** 2; if (d < 1) h = max(h, sqrt(1 - d)); }
      h *= .12 + .88 * smooth(.50, .30, abs(x)); // a deep groove between the ribs
      return h * .92 + .08 * cloud(u * 60, v * 60, 0, 60); },
    (u, v) => { const b = (cloud(u * 5, v * 3, 0, 5, 3) - .5) * .10, q = u + b, g = cloud(q * 34, v * 3, 0, 34, 3), f = cloud(q * 90, v * 7, 3, 90, 7), k = cloud(q * 15, v * 2, 8, 15, 2); return .52 * smooth(.16, .42, g) + .22 * f + .26 * smooth(.2, .5, k); },
    (u, v) => { const b = (cloud(u * 5, v * 5, 0, 5) - .5) * .14, q = u + b; return .45 * cloud(q * 30, v * 9, 0, 30, 9) + .38 * cloud(q * 84, v * 20, 4, 84, 20) + .17 * cloud(q * 12, v * 7, 7, 12, 7); },
    (u, v) => { const [a, b] = near(jitter, u, v); return (.34 + .66 * pow(max(0, 1 - (a / .135) ** 2), .7) * smooth(-.03, .06, b - a)) * .88 + .12 * cloud(u * 50, v * 50, 0, 50); },
    (u, v) => { const [a] = near(pits, u, v); return .62 * smooth(.004, .030, a) + .24 * cloud(u * 44, v * 44, 0, 44) + .14 * cloud(u * 10, v * 10, 3, 10); },
  ];
  F.forEach((f, l) => { const H = new Float32Array(N * N), o = l * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = f(x / N, y / N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = o + (y * N + x) * 4, a = (X, Y) => H[((Y + N) % N) * N + (X + N) % N]; D[i] = 255 * clamp(H[y * N + x]); D[i + 1] = 128 + 127 * clamp((a(x + 1, y) - a(x - 1, y)) * 3, -1, 1); D[i + 2] = 128 + 127 * clamp((a(x, y + 1) - a(x, y - 1)) * 3, -1, 1); }
    for (let n = 0; n < 420; n++) { const X = hash(n, 1, 5 + l) * N, Y = hash(n, 2, 9 + l) * N, r = 1.1 + 1.7 * hash(n, 3, l) ** 3, k = .02 + .98 * hash(n, 4, l); for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (hypot(x, y) < r) D[o + ((floor(Y + y + N) % N) * N + floor(X + x + N) % N) * 4 + 3] = 255 * k; } });
  return D;
}
// ---------------------------------------------------------------- a workshop for one link
const C = (h) => new Color(h), O = new Object3D(), BACK = V(0, 0, 1);
const mix = (...stops) => { const s = stops.map(([t, h]) => [t, C(h)]); return (t, k) => { let i = 0; while (i < s.length - 2 && t > s[i + 1][0]) i++; k.copy(s[i][1]).lerp(s[i + 1][1], clamp((t - s[i][0]) / (s[i + 1][0] - s[i][0]))); }; };
/** Standing drum with soft edges from y = 0 to h; `r` a number or the radius at height y. */
const drum = (x, y, z, r, h, e) => { const a = hypot(x, z) - r + e, b = abs(y - h / 2) - h / 2 + e; return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - e; };
const toLine = (x, y, pts) => { let d = 9; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i], q = clamp(((x - a) * (c - a) + (y - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2)); d = min(d, hypot(x - a - q * (c - a), y - b - q * (e - b))); } return d; };
/** A furrow drawn on the front, or a ridge if deep < 0. */
const furrow = (x, y, z, pts, wide, deep) => (z > 0 ? deep * exp(-((toLine(x, y, pts) / wide) ** 2)) : 0);

class Work {
  constructor(q) { this.q = q; this.P = []; this.N = []; this.C = []; this.K = []; this.T = []; this.I = []; this.field = () => 9; }
  n(k, least = 5) { return max(least, round(k * this.q)); }
  /** Adds a geometry: colour (one, or by place), what it is made of, glitter, softness at the rim, and how strong its relief is. */
  add(g, colour, { kind = FELT, glitter = 0, soft = .5, relief = .5, round: around = 0, scale = 1.1, disc = null } = {}) {
    const p = g.attributes.position, n = g.attributes.normal, o = this.P.length / 3, k = new Color(), base = typeof colour === 'function' ? null : C(colour);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (base) k.copy(base); else colour(x, y, z, k); this.P.push(x, y, z); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); this.C.push(k.r, k.g, k.b); this.K.push(kind, glitter, soft, relief); this.T.push(...(disc ? disc[i] : [around, scale])); }
    if (g.index) for (const i of g.index.array) this.I.push(i + o); else for (let i = 0; i < p.count; i++) this.I.push(i + o); return this;
  }
  /** The surface of `f`, met by rays from the axle: `mid` and `tall` say where along it they begin. */
  body(f, colour, { mid, tall = 0, nu = 64, nv = 34, front = .45, out = 1.6, from = -PI / 2, to = PI / 2, dark = .6, ...o }) {
    nu = this.n(nu, 14); nv = this.n(nv, 9); const P = [], I = [], g = new BufferGeometry(), N = [], e = .012 / sqrt(this.q);
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const w = i / nu * TAU - PI, a = w - front * sin(w) , b = lerp(from, to, j / nv), d = [sin(a) * cos(b), sin(b), cos(a) * cos(b)], y0 = mid + tall * sin(b); let t = out; for (let s = 0; s < 22; s++) { const h = f(d[0] * t, y0 + d[1] * t, d[2] * t); t = max(.001, t - h * .85); if (abs(h) < .0012) break; } P.push(d[0] * t, y0 + d[1] * t, d[2] * t); }
    for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; N.push(a / l, b / l, c / l); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu; if (j) I.push(a, b, d); if (j < nv - 1) I.push(a, d, c); }
    g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setIndex(I); const was = this.field; this.field = (x, y, z) => min(was(x, y, z), f(x, y, z));
    const shade = P.length / 3 && Array.from({ length: P.length / 3 }, (_, i) => { let a = 0; for (const h of [.05, .13]) a += clamp(f(P[i * 3] + N[i * 3] * h, P[i * 3 + 1] + N[i * 3 + 1] * h, P[i * 3 + 2] + N[i * 3 + 2] * h) / h) / 2; return lerp(1 - dark, 1, pow(a, .8)); }), at = this.C.length; // deep corners are darker
    this.add(g, colour, o); for (let i = 0; i < shade.length; i++) for (let c = 0; c < 3; c++) this.C[at + i * 3 + c] *= shade[i]; return this;
  }
  /** Where the front is at (x, y), and which way it looks. */
  front(x, y) { let z = 1.5; for (let i = 0; i < 40; i++) { const h = this.field(x, y, z); if (h < .001) break; z -= max(.004, h * .8); if (z < -.6) break; } return z; }
  way(x, y, z, e = .03) { const f = this.field; return V(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); }
  /** An ellipsoid; what is put on afterwards lies on top of it. */
  ball(at, r, colour, { rot = [0, 0, 0], nu = 18, nv = 12, bend = null, ...o } = {}) {
    const g = new SphereGeometry(1, this.n(nu, 8), this.n(nv, 6)), p = g.attributes.position; if (typeof r === 'number') r = [r, r, r]; for (let i = 0; i < p.count; i++) { let v = [p.getX(i) * r[0], p.getY(i) * r[1], p.getZ(i) * r[2]]; if (bend) v = bend(...v); p.setXYZ(i, ...v); } if (bend) { g.computeVertexNormals(); weld(g, this.n(nu, 8)); } else { const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i) / r[0] ** 2, p.getY(i) / r[1] ** 2, p.getZ(i) / r[2] ** 2).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
    O.position.set(...at); O.rotation.set(...rot); O.scale.set(1, 1, 1); O.updateMatrix(); g.applyMatrix4(O.matrix); const inv = O.matrix.clone().invert(), v = V(), was = this.field; this.field = (x, y, z) => { const a = was(x, y, z); v.set(x, y, z).applyMatrix4(inv); return min(a, ellipsoid(v.x, v.y, v.z, ...r)); }; return this.add(g, colour, o);
  }
  /** A soft pad on the front: middle, half sizes, how thick; `edge(a)` shapes its outline. */
  pad(x, y, rx, ry, lift, colour, { edge = () => 1, rings = 5, na = 26, full = 2.4, ...o } = {}) {
    const P = [], I = [], n = this.n(na, 10), m = this.n(rings, 3); P.push(x, y, this.front(x, y) + lift);
    for (let j = 1; j <= m; j++) for (let i = 0; i < n; i++) { const a = i / n * TAU, q = pow(j / m, .8), k = edge(a) * q, X = x + cos(a) * rx * k, Y = y + sin(a) * ry * k; P.push(X, Y, this.front(X, Y) + lift * pow(max(0, 1 - pow(q, full)), .5) - (j === m ? .012 : 0)); }
    for (let i = 0; i < n; i++) { I.push(0, 1 + i, 1 + (i + 1) % n); for (let j = 1; j < m; j++) { const a = 1 + (j - 1) * n + i, b = 1 + (j - 1) * n + (i + 1) % n; I.push(a, a + n, b + n, a, b + n, b); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, colour, o);
  }
  /** A cord through points in space; `r` one thickness or one per point; round ends. */
  cord(pts, r, colour, { nu = 7, n = pts.length * 4, closed = false, flat = 1, along = null, ...o } = {}) {
    n = this.n(n, pts.length > 3 ? 7 : 4); nu = this.n(nu, 5); const c = new CatmullRomCurve3(pts.map((p) => V(...p)), closed), F = c.computeFrenetFrames(n, closed), P = [], I = [], R = (t) => { if (typeof r === 'number') return r; const f = t * (r.length - 1), i = min(r.length - 2, floor(f)); return lerp(r[i], r[i + 1], smooth(0, 1, f - i)); }, caps = closed ? [] : [.35, .8], rows = [];
    if (!closed) for (const k of [0, ...caps]) rows.push([0, -1, k]); for (let i = 0; i <= n; i++) rows.push([i, 0, 1]); if (!closed) for (const k of [...caps].reverse().concat(0)) rows.push([n, 1, k]);
    for (const [i, s, k] of rows) { const p = c.getPointAt(i / n), T = F.tangents[i], a = F.normals[i], b = F.binormals[i], q = R(i / n); p.addScaledVector(T, s * q * sqrt(1 - k * k)); for (let j = 0; j < nu; j++) { const w = j / nu * TAU; P.push(p.x + (a.x * cos(w) + b.x * sin(w)) * q * k, p.y + (a.y * cos(w) + b.y * sin(w)) * q * k, p.z + (a.z * cos(w) + b.z * sin(w)) * q * k * flat); } }
    for (let i = 1; i < rows.length; i++) for (let j = 0; j < nu; j++) { const a = (i - 1) * nu + j, b = (i - 1) * nu + (j + 1) % nu; I.push(a, b, b + nu, a, b + nu, a + nu); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); let j = 0; const by = along && ((x, y, z, k) => along(rows[floor(j++ / nu)][0] / n, k, x, y, z)); return this.add(g, by || colour, o);
  }
  /** A line drawn on the front through [x, y]. */
  line(pts, r, colour, { out = .3, ...o } = {}) { const t = typeof r === 'number' ? r : r[0]; return this.cord(pts.map(([x, y]) => [x, y, this.front(x, y) + t * out]), r, colour, { kind: SATIN, soft: .08, nu: 6, ...o }); }
  /** A glossy eye: a dome on the front. `kind` IRIS has a white and a colour, BLACK only a glimmer of it. */
  eye(x, y, rx, ry, colour, { kind = BLACK, deep = .45, ahead = .5, sink = 0, na = 18 } = {}) {
    const z = this.front(x, y), g = new SphereGeometry(1, this.n(na, 10), this.n(6, 3), 0, TAU, 0, PI / 2).rotateX(PI / 2), p = g.attributes.position, D = []; for (let i = 0; i < p.count; i++) D.push([p.getX(i), p.getY(i)]); const d = min(rx, ry) * deep; g.scale(rx, ry, d);
    O.position.set(x, y, z); O.scale.set(1, 1, 1); O.rotation.set(0, 0, 0); const w = this.way(x, y, z).lerp(BACK, ahead).normalize(); O.position.addScaledVector(w, -sink); O.lookAt(O.position.clone().add(w)); O.updateMatrix(); g.applyMatrix4(O.matrix); const f = this.field; return this.add(g, colour, { kind, disc: D }) && (this.field = f, this);
  }
  /** A bow, open below (ry > 0) or above. */
  bow(x, y, rx, ry, r, colour, o = {}) { return this.line(Array.from({ length: 7 }, (_, i) => { const a = PI * i / 6; return [x - cos(a) * rx, y + (sin(a) - .5) * ry]; }), [r * .7, r, r, r * .7], colour, { n: 12, ...o }); }
  both(f) { f(-1); f(1); return this; }
  geometry() {
    const g = new BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new Float32BufferAttribute(a, k)); set('position', this.P, 3); set('normal', this.N, 3); set('color', this.C, 3); g.setAttribute('tk', new Float32BufferAttribute(this.K, 4)); set('td', this.T, 2); g.setIndex(this.I); g.computeBoundingSphere(); return g;
  }
}
/** Makes the seam of a bent ball smooth again. */
function weld(g, nu) { const n = g.attributes.normal, w = nu + 1, a = V(), b = V(); for (let j = 0; j * w < n.count; j++) { a.fromBufferAttribute(n, j * w); b.fromBufferAttribute(n, j * w + nu); a.add(b).normalize(); n.setXYZ(j * w, a.x, a.y, a.z); n.setXYZ(j * w + nu, a.x, a.y, a.z); } }
/** An open, laughing mouth: dark, with a tongue. */
const laugh = (w, x, y, rx, ry, tongue = '#ef7a86') => { const e = (a) => (sin(a) > 0 ? 1 / hypot(cos(a), sin(a) * 4.2) : 1); w.pad(x, y, rx, ry, .012, '#5c1f24', { edge: e, kind: SATIN, soft: .05, na: 28 }); w.pad(x, y - ry * .62, rx * .56, ry * .30, .026, tongue, { kind: SATIN, soft: .15, na: 16, rings: 3 }); };
const blush = (w, x, y, r, c = '#f58a9c', o = {}) => w.both((s) => w.pad(s * x, y, r, r * .86, .012, c, { kind: FELT, relief: .15, soft: .4, na: 18, rings: 3, scale: 2, ...o }));

// ---------------------------------------------------------------- the thirteen, from the foot up. `h`: where the next one stands
const LINKS = [
  { id: 'gorilla', h: 1.10, make(w) { // dark chocolate, angry, with two tusks
    const c = '#5a3531', o = { kind: CHOC, relief: .22, glitter: .66, soft: .35, scale: 1.2 }, black = { kind: SATIN, soft: .12 };
    const f = (x, y, z) => { const X = abs(x), a = atan2(x, z); let d = drum(x, y, z, .715 - .07 * smooth(.5, 1.1, y) - .05 * smooth(.2, .7, z), 1.12, .20) + .014 * sin(a * 17 + 2 * sin(y * 7)) * smooth(.6, .15, y) * smooth(.45, .1, z);
      d = smin(d, capsule(X, y, z, [.10, .765, .74], [.47, .900, .53], .080, .120), .05); d = smin(d, capsule(X, y, z, [.55, .87, .44], [.62, .58, .36], .09, .07), .06); // the brow comes down in a V
      d = smax(d, -ellipsoid(X - .285, y - .655, z - .74, .175, .120, .14), .04); d = smin(d, ellipsoid(X - .37, y - .47, z - .56, .15, .085, .13), .05);
      d = smin(d, capsule(x, y, z, [0, .77, .68], [0, .62, .80], .06, .10), .04);
      if (z > 0) { d += furrow(X, y, z, [[.21, .60], [.36, .545], [.50, .42], [.56, .24]], .022, .040); d += furrow(X, y, z, [[.045, .84], [.07, .99]], .020, .028) + furrow(X, y, z, [[.16, .94], [.25, 1.03]], .020, .022) + furrow(X, y, z, [[.15, .57], [.24, .52], [.36, .535]], .013, .020); }
      return d; };
    w.body(f, (x, y, z, k) => k.set('#4f2f2c').lerp(C('#7d5046'), .55 * smooth(.62, .92, z) * smooth(.78, .3, y) + .20 * cloud(x * 4 + 9, y * 4, z * 4 + 9)), { ...o, mid: .52, tall: .34, nu: 82, nv: 46, front: .62, dark: .80 });
    const lip = { ...o, dark: 0 }, tan = (x, y, z, k) => k.set('#5b3833').lerp(C('#91604f'), smooth(.74, .98, z) * .85); // muzzle, lower lip and nose are pieces of their own, so their edges are clear
    w.ball([0, .385, .57], [.485, .235, .415], tan, { ...lip, nu: 28, nv: 16 }); w.ball([0, .165, .565], [.345, .158, .425], tan, { ...lip, nu: 24, nv: 12 }); w.ball([0, .600, .880], [.125, .100, .125], '#4a2b29', { ...lip, glitter: .1 }); w.both((s) => w.ball([s * .118, .560, .900], [.100, .082, .105], '#4a2b29', { ...lip, glitter: .1 }));
    w.both((s) => { w.ball([s * .715, .63, -.02], [.125, .205, .17], c, { ...o, rot: [0, 0, s * .12] }); w.ball([s * .765, .625, .085], [.080, .130, .10], '#38211f', { ...o, glitter: 0 }); w.eye(s * .280, .655, .158, .118, '#ee951f', { kind: IRIS, ahead: .85, sink: -.030, deep: .55, na: 24 });
      w.cord([[s * .075, .690], [s * .20, .728], [s * .36, .812], [s * .50, .800]].map(([x, y]) => [x, y, .825 - .62 * x * x]), [.034, .062, .066, .030], '#4f2f2c', { ...o, nu: 9, n: 10 }); // the lid cuts the eye
      w.pad(s * .106, .552, .046, .038, .005, '#170b0c', { ...black, na: 16, rings: 3 }); const z = w.front(s * .285, .235); w.cord([[s * .290, .185, z - .02], [s * .285, .26, z + .045], [s * .262, .350, z + .045]], [.050, .045, .009], '#f3e2c4', { kind: SATIN, soft: .35, nu: 10, n: 8 }); });
    w.line([[-.425, .030], [-.365, .130], [-.235, .268], [0, .325], [.235, .268], [.365, .130], [.425, .030]], [.011, .020, .024, .020, .011], '#1f0f10', { ...black, n: 26, out: 0 });
    const crease = { ...o, glitter: 0, soft: .1, nu: 5, n: 7, out: -.25 }; w.both((s) => { // the creases of his temper
      for (const [r, ...p] of [[.012, [.045, .700], [.055, .790], [.035, .880]], [.012, [.115, .800], [.150, .870], [.250, .930], [.380, .955]], [.010, [.085, .905], [.170, .975], [.300, 1.015]], [.012, [.205, .545], [.330, .520], [.430, .560]], [.013, [.500, .500], [.555, .390], [.560, .250]], [.010, [.590, .620], [.640, .520], [.650, .400]]]) w.line(p.map(([x, y]) => [s * x, y]), [r * .3, r, r * .3], '#2c1516', crease); });
  } },
  { id: 'grandfather', h: .97, make(w) { // turned from a log
    const o = { kind: WOOD, round: 8, scale: 1.0, relief: .55, soft: .3 };
    w.body((x, y, z) => { let d = drum(x, y, z, .665 - .035 * smooth(0, 1, y), .99, .09); if (z > 0) for (const X of [abs(x)]) d = smax(d, -ellipsoid(X - .25, y - .63, z - .70, .15, .085, .13), .04); return d + .012 * smooth(.62, .3, cloud(atan2(x, z) * 9 + 40, y * 1.2)); }, (x, y, z, k) => k.set('#b9783f').lerp(C('#d29a60'), smooth(.3, .8, cloud(x * 3 + 8, y * 1.3, z * 3 + 8))), { ...o, mid: .49, tall: .40, nu: 64, nv: 26 });
    w.both((s) => { w.ball([s * .68, .56, -.03], [.085, .17, .12], '#b9783f', { ...o, round: 0, relief: .3, scale: .6 }); w.ball([s * .725, .56, .04], [.045, .10, .07], '#96592c', { kind: FELT, relief: .2 });
      w.pad(s * .33, .47, .15, .125, .055, '#d97f55', { kind: FELT, relief: .2, soft: .5 }); w.eye(s * .235, .61, .052, .046, '#5a2f1a'); w.line([[s * .15, .655], [s * .24, .685], [s * .36, .635]], .012, '#6b3a1c');
      w.cord([[s * .15, .795], [s * .27, .85], [s * .40, .83], [s * .475, .74]].map(([x, y]) => [x, y, w.front(x, y) + .02]), [.045, .062, .064, .040], '#f6ece0', { kind: FUR, relief: .8, scale: 1.4, nu: 10, n: 14, soft: .5 });
      w.cord([[s * .03, .385], [s * .20, .335], [s * .38, .285], [s * .52, .36], [s * .555, .475]].map(([x, y]) => [x, y, w.front(x, y) + .035]), [.085, .125, .115, .070, .018], '#f7eee3', { kind: FUR, relief: .85, scale: 1.3, nu: 12, n: 22, soft: .5 }); });
    w.ball([0, .515, .70], [.145, .122, .130], '#d08a50', { ...o, round: 0, relief: .25, scale: .5 }); w.pad(0, .240, .100, .078, .016, '#8f2f30', { kind: SATIN, soft: .1 }); w.pad(0, .215, .065, .040, .026, '#d8685f', { kind: SATIN, soft: .2, na: 14, rings: 3 });
  } },
  { id: 'cat', h: .77, make(w) { // knitted
    const pink = '#f68dbb', o = { kind: KNIT, round: 12, scale: 2.7, relief: .85, soft: .7 }, cream = '#fbf0e4', c = { kind: FELT, relief: .55, scale: 1.0, soft: .65 };
    w.body((x, y, z) => smax(smax(ellipsoid(x, y - .36, z, .68, .53, .66), -y, .12), y - .79, .10), pink, { ...o, mid: .38, tall: .16, nu: 44, nv: 24, front: .3, dark: .3 });
    w.both((s) => { // thick ears, cream inside; they stand outside the stem of the mushroom
      const ear = (k) => (x, y, z) => { const t = clamp((y + k) / (2 * k)); return [x * (1.10 - .92 * t) + s * .13 * t, y, z * (1.1 - .4 * t)]; }, rot = [-.10, s * .40, 0];
      w.ball([s * .450, .745, .395], [.330, .265, .085], pink, { ...o, round: 0, scale: 2.6, rot, bend: ear(.255), nu: 18, nv: 13 }); w.ball([s * .474, .735, .462], [.185, .155, .045], cream, { ...c, rot, bend: ear(.150), nu: 16 }); });
    const f = w.field, lay = (k) => (w.field = (x, y, z) => f(x, y, z) - k);
    w.pad(0, .205, .335, .175, .055, cream, { ...c, na: 40, rings: 7, full: 3, edge: (a) => 1 - .10 * abs(cos(a)) ** 6 + .05 * cos(a * 4) }); lay(.030); w.pad(0, .315, .125, .095, .035, cream, c); lay(.058);
    w.pad(0, .325, .050, .036, .030, '#f07a98', { kind: SATIN, soft: .3 }); w.both((s) => w.line([[0, .285], [0, .235], [s * .045, .198], [s * .105, .205], [s * .135, .235]], .011, '#6b2f3c', { n: 14 })); w.field = f;
    w.both((s) => { w.eye(s * .300, .395, .122, .124, '#3f9fd8', { kind: BIG, ahead: .4, deep: .4 }); w.line([[s * .185, .470], [s * .245, .545], [s * .335, .560], [s * .425, .515], [s * .475, .455]], [.004, .009, .011, .009, .004], '#6b2f48', { out: 1.0, n: 14 }); w.line([[s * .23, .650], [s * .30, .680], [s * .385, .655]], [.004, .009, .004], '#b04a78', { out: .8 });
      for (const [y, d] of [[.27, .05], [.20, .0], [.13, -.05]]) { const z = w.front(s * .52, y); w.cord([[s * .52, y, z], [s * .67, y + d * .7, z - .02], [s * .81, y + d * 1.6, z - .08]], [.008, .007, .003], '#4a2233', { kind: SATIN, soft: .05, nu: 5, n: 5 }); } });
  } },
  { id: 'mushroom', h: .92, make(w) { // a smiling stem under a starry cap
    w.body((x, y, z) => smax(hypot(x, z) - (.430 + .030 * smooth(.35, 0, y)), max(-y, y - .75), .05), (x, y, z, k) => k.set('#fdf5ee').lerp(C('#e6d2cf'), smooth(.36, .47, y)), { kind: FELT, relief: .22, soft: .6, mid: .35, tall: .3, nu: 44, nv: 14, dark: 0 });
    const tone = mix([.0, '#93dde8'], [.17, '#58a9e0'], [.40, '#4f66cc'], [.72, '#8064cf'], [1, '#9268d0']), pink = C('#c878d6'), Y0 = .465;
    w.body((x, y, z) => { const r = hypot(x, z), a = atan2(x, z), Y = (y - Y0) / .53, R = .80 * pow(max(0, 1 - pow(max(0, Y), 2.0)), .52); if (Y > 0) return max((r - R) * (Y > .7 ? .40 : .70), (y - (Y0 + .52)) * .9); return max(hypot(max(0, r - .755), y - Y0) - .045, .425 + .08 * smooth(.77, .40, r) + .012 * abs(sin(a * 24)) * smooth(.45, .6, r) * smooth(.79, .74, r) - y); },
      (x, y, z, k) => { const r = hypot(x, z); if (y < Y0 - .005 && r < .775) return k.set('#f3e6e2').lerp(C('#a5d4e8'), smooth(.60, .77, r)); if (y < Y0 + .035 && r > .74) return k.set('#8fcfe8').lerp(C('#f2f0f2'), .75 * smooth(.2, .8, .5 + .5 * cos(atan2(x, z) * 48))); tone(clamp((y - Y0 + .03) / .54 + .16 * (cloud(x * 4 + 9, y * 4, z * 4 + 9) - .5)), k); k.lerp(pink, .8 * smooth(.55, .72, cloud(x * 2.9 + 5, y * 2.9, z * 2.9 + 3)) * smooth(Y0 + .04, Y0 + .2, y)); }, { kind: FELT, relief: .25, glitter: .70, soft: .6, scale: 1.35, mid: .52, tall: .06, nu: 96, nv: 34, front: .1, from: -1.42, dark: .35 });
    w.field = (x, y, z) => hypot(x, z) - .443; blush(w, .255, .175, .090, '#f7828f'); w.both((s) => { w.bow(s * .175, .315, .075, .055, .017, '#4c2a2c'); w.pad(s * .022, .262, .011, .010, .008, '#eaa79f', { na: 8, rings: 2 }); }); w.bow(0, .150, .125, -.085, .018, '#8d3036', { n: 14 });
  } },
  { id: 'bear', h: .86, make(w) { // a gingerbread biscuit on a round gingerbread body
    const o = { kind: CRUMB, relief: .55, scale: 1.0, soft: .3 }, plate = (x, y) => pow(pow(abs(x) / .60, 3.2) + pow(abs(y - .45) / .415, 3.2), 1 / 3.2);
    w.body((x, y, z) => smin(drum(x, y, z - 0, .56, .88, .20), drum(x, y - .0, z, .60, .13, .06), .03), (x, y, z, k) => k.set('#b56e36').lerp(C('#c88447'), cloud(x * 4 + 5, y * 4, z * 4 + 5)), { ...o, mid: .44, tall: .28, nu: 44, nv: 22, front: 0 });
    { const was = w.field, slab = (x, y, z) => { const q = (plate(x, y) - 1) * .42, d = abs(z - .52) - .075; return smax(q, d, .07); }; // the biscuit
      const n = w.n(48, 16), rows = [[0, 1], [.5, 1], [.8, 1], [.93, .93], [.99, .62], [1.015, 0], [.99, -.62], [.93, -1], [.55, -1]], P = [], I = []; for (const [q, d] of rows) for (let i = 0; i < n; i++) { const a = i / n * TAU, r = q / plate(cos(a), .45 + sin(a)); P.push(cos(a) * r, .45 + sin(a) * r, .52 + d * .085); } for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) { const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n; I.push(a, a + n, b + n, a, b + n, b); }
      const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); w.field = (x, y, z) => min(was(x, y, z), slab(x, y, z)); w.add(g, '#bd7a40', o); }
    const ice = { kind: SATIN, soft: .16, nu: 7 }, loop = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + .06, r = (.87 + .026 * cos(i * PI)) / plate(cos(a), .45 + sin(a)); loop.push([cos(a) * r, .45 + sin(a) * r, .615]); } w.cord(loop, .021, '#fff8f0', { ...ice, closed: true, n: 104 });
    w.both((s) => { w.ball([s * .47, .815, .50], [.145, .135, .085], '#bd7a40', o); const a = Array.from({ length: 7 }, (_, i) => { const t = lerp(-.7, 2.9, i / 6); return [s * (.475 + cos(t) * .085), .815 + sin(t) * .082, .585]; }); w.cord(a, .019, '#fff8f0', ice); w.ball([s * .48, .815, .545], [.062, .058, .045], '#e3b78c', { kind: FELT, relief: .2 });
      w.pad(s * .17, .735, .034, .030, .022, '#fff8f0', { kind: SATIN, soft: .2, na: 12 }); w.eye(s * .215, .580, .070, .072, '#8a4a22', { ahead: 1 }); w.ball([s * .47, .05, .46], [.13, .085, .13], '#b56e36', o); });
    w.ball([0, .375, .60], [.235, .195, .115], '#fdf1e6', { kind: FELT, relief: .3, soft: .4 }); w.pad(0, .475, .076, .052, .045, '#6d3a2a', { kind: SATIN, soft: .35 }); w.line([[-.095, .345], [-.05, .300], [0, .287], [.05, .300], [.095, .345]], .013, '#8f4a30', { n: 10 });
    for (const [x, y, c, r] of [[-.37, .50, '#f59aa8', .020], [-.31, .66, '#fff8f0', .015], [.36, .46, '#fff8f0', .019], [.33, .30, '#fff8f0', .021], [-.36, .33, '#fff8f0', .014], [-.29, .24, '#f7dfc8', .012], [.40, .36, '#f59aa8', .013], [.30, .69, '#f7dfc8', .013]]) w.pad(x, y, r, r, .016, c, { kind: SATIN, soft: .2, na: 9, rings: 2 });
  } },
  { id: 'fox', h: .68, make(w) {
    const o = { kind: FUR, relief: .5, scale: 1.5, soft: .85 }, red = '#ea6416', cream = '#fff3e6';
    w.body((x, y, z) => { const X = abs(x); let d = smax(smax(ellipsoid(x, y - .28, z + .02, .60, .46, .56), -y, .10), y - .70, .10); d = smin(d, ellipsoid(X - .34, y - .20, z - .28, .32, .18, .27), .10); d = smin(d, capsule(x, y, z, [0, .23, .40], [0, .21, .60], .20, .125), .10); return d; }, (x, y, z, k) => k.set(red).lerp(C('#c94f10'), .5 * smooth(.35, .75, cloud(x * 5 + 9, y * 5, z * 5 + 9))).lerp(C('#f3863a'), .5 * smooth(.1, .5, z) * smooth(.1, .5, y)), { ...o, mid: .27, tall: .09, nu: 60, nv: 30 });
    // the cream mask: a line from under the eyes up along the nose
    w.pad(0, .150, .625, .20, .016, cream, { ...o, relief: .3, na: 56, rings: 10, edge: (a) => { const c = abs(cos(a)), s = sin(a); return s > 0 ? min(1, .78 + .55 * c ** 2 - .55 * c * (1 - c)) : min(1, .78 + .22 * c); } });
    w.both((s) => { const ear = (h) => (x, y, z) => { const t = clamp((y + h) / (2 * h)); return [x * (1.10 - .95 * t) + s * .10 * t, y, z * (1.15 - .5 * t)]; }, rot = [-.08, s * .38, 0];
      w.ball([s * .425, .69, .32], [.250, .290, .075], (x, y, z, k) => k.set(red).lerp(C('#2b1b1d'), smooth(.62, .68, y + .9 * max(0, abs(x) - .52) + .5 * max(0, .36 - abs(x)))), { ...o, rot, bend: ear(.265), nu: 18, nv: 13 }); w.ball([s * .446, .665, .382], [.145, .185, .040], cream, { ...o, relief: .3, rot, bend: ear(.175) });
      w.eye(s * .235, .375, .080, .050, '#7a3a14', { ahead: .3, sink: -.008 }); w.line([[s * .125, .350], [s * .19, .405], [s * .28, .418], [s * .350, .385]], [.010, .016, .017, .006], '#2b1b1d', { out: 1.2 }); });
    w.ball([0, .305, .715], [.078, .056, .050], '#241517', { kind: SATIN, soft: .5 }); w.both((s) => w.line([[0, .265], [0, .205], [s * .055, .160], [s * .125, .165], [s * .165, .200]], .013, '#3a2020', { n: 14, out: 1.7 }));
    // The tail leaves the back and hangs outside the bear, with its tip up
    w.cord([[.10, .24, -.42], [.34, .20, -.78], [.74, -.06, -.90], [1.08, -.30, -.60], [1.19, -.32, -.22], [1.20, -.08, .02], [1.17, .16, .06]], [.09, .10, .17, .27, .29, .235, .03], red, { ...o, relief: .9, nu: 16, n: 30, along: (t, k, x, y, z) => k.set('#dd5812').lerp(C('#f8842c'), .6 * cloud(x * 7 + 9, y * 7 + 9, z * 7 + 9)).lerp(C(cream), smooth(.68, .73, t + .07 * (cloud(atan2(z + .1, x - 1.18) * 5 + 20, y * 3 + 9) - .5))) });
  } },
  { id: 'dino', h: .66, make(w) { // jelly
    const tone = mix([0, '#e3e05a'], [.28, '#cfe060'], [.58, '#86cf90'], [.85, '#52b3a4'], [1, '#48a59f']), o = { kind: JELLY, soft: 1 }, c = (x, y, z, k) => tone(clamp(y / .68 + .10 * sin(x * 5)), k);
    w.body((x, y, z) => { let d = smax(ellipsoid(x, y - .38, z + .02, .43, .335, .41), -y, .06); d = smin(d, ellipsoid(x, y - .10, z, .33, .15, .33), .10); d = smin(d, ellipsoid(x, y - .31, z - .27, .36, .20, .26), .10); d = smin(d, ellipsoid(abs(x) - .19, y - .53, z - .22, .15, .13, .14), .08); return max(d, y - .68); }, c, { ...o, mid: .33, tall: .06, nu: 48, nv: 28, dark: .15 });
    w.cord([[.16, .42, -.28], [.46, .44, -.42], [.72, .47, -.34], [.90, .62, -.22]], [.19, .15, .085, .012], c, { ...o, nu: 11, n: 16 });
    for (let i = 0; i < 6; i++) { const a = lerp(.35, 1.9, i / 5), y = .375 + sin(a) * .315, z = cos(a) * .36 - .03; w.ball([0, min(.62, y), z], [.040, .070, .070], c, { ...o, nu: 8, nv: 6 }); } for (const [x, y, z, r] of [[-.24, .60, .10, .045], [.24, .60, .10, .045], [.32, .56, -.30, .060], [.49, .59, -.40, .054], [.65, .58, -.37, .044]]) w.ball([x, y, z], [r, r * 1.35, r * .7], c, { ...o, nu: 8, nv: 6 });
    w.both((s) => { w.eye(s * .190, .500, .076, .082, '#4f8a7a', { ahead: .5, deep: .6 }); w.pad(s * .290, .335, .052, .038, .010, '#f6bfc8', { kind: SATIN, soft: .4, na: 12, rings: 3 }); });
    laugh(w, 0, .335, .165, .150, '#f39a88'); w.both((s) => { const z = w.front(s * .115, .335); w.cord([[s * .115, .366, z + .01], [s * .112, .322, z + .022]], [.020, .004], '#fffaf0', { kind: SATIN, soft: .4, n: 4 }); w.ball([s * .20, .06, .22], [.11, .07, .12], c, { ...o, nu: 12, nv: 7 }); });
  } },
  { id: 'rabbit', h: 1.06, make(w) { // lilac, with mint in its ears. They stand upright under the ape's plank, which rests on a post behind them: so both can turn freely
    const c = (x, y, z, k) => k.set('#b184e2').lerp(C('#d9a0ea'), smooth(.35, .75, cloud(x * 3 + 4, y * 3, z * 3 + 4))).lerp(C('#8fd6e2'), .8 * smooth(.62, .76, cloud(x * 2.6 + 9, y * 3.4 + 2, z * 2.6)) * smooth(.15, .45, y)), o = { kind: FELT, relief: .22, soft: .8, glitter: .10 };
    w.body((x, y, z) => { const X = abs(x); let d = smax(ellipsoid(x, y - .30, z + .02, .50, .33, .46), -y, .07); d = smin(d, ellipsoid(x, y - .24, z - .36, .27, .19, .24), .12); return smin(d, ellipsoid(X - .27, y - .06, z - .36, .12, .075, .15), .03); }, c, { ...o, mid: .30, tall: .06, nu: 52, nv: 26 });
    w.add(new CylinderGeometry(.235, .235, .62, w.n(14, 10), 1, true).translate(0, .77, -.10), '#c06f3e', { kind: WOOD, relief: .3, scale: .8 });
    { const f = w.field; w.both((s) => { // long, plump and close together, leaning a little to one side
      const lean = s * .13 - .08, bend = (k) => (x, y, z) => { const t = clamp((y + k) / (2 * k)); return [x * (.72 + .45 * sin(t * 2.6)) - lean * -.55 * t, y, z]; }, rot = [-.03, s * .16, 0], x0 = s * .150 - .015;
      w.ball([x0, .775, .245], [.128, .285, .078], (x, y, z, k) => { c(x, y, z, k); k.lerp(C('#86dfe0'), .75 * smooth(.86, 1.04, y)); }, { ...o, rot, bend: bend(.285), nu: 18, nv: 14 }); w.ball([x0 + s * .003, .775, .312], [.078, .215, .034], (x, y, z, k) => k.set('#a6f0d2').lerp(C('#8f8be0'), smooth(.74, .58, y)), { ...o, soft: 1, rot, bend: bend(.215), nu: 14, nv: 10 }); }); w.field = f; }
    w.both((s) => { w.eye(s * .245, .370, .072, .080, '#5b3f9a', { ahead: .4 }); w.line([[0, .235], [0, .195], [s * .04, .170], [s * .085, .188]], .009, '#6b3f96', { n: 10 }); });
    w.pad(0, .265, .040, .028, .028, '#f08fc0', { kind: SATIN, soft: .3, na: 14 }); blush(w, .335, .240, .058, '#f29ad0');
  } },
  { id: 'ape', h: .76, make(w) { // milk chocolate, leaning on its arms on a wooden rim
    const o = { kind: CHOC, relief: .25, soft: .35, scale: 1.2 }, dark = '#74453d', skin = '#ab7466';
    w.body((x, y, z) => drum(x, y, z, .625, .13, .06), '#c06f3e', { kind: WOOD, round: 6, scale: .8, relief: .3, mid: .065, tall: .02, nu: 40, nv: 10, front: 0, dark: 0 });
    w.body((x, y, z) => { const X = abs(x); let d = smax(drum(x, y - .08, z + .10, .47 - .05 * smooth(.3, .7, y), .68, .16), -y + .08, .02); d = smin(d, ellipsoid(x, y - .46, z - .22, .37, .33, .32), .04);
      d = smin(d, capsule(X, y, z, [0, .635, .515], [.24, .615, .44], .048, .055), .035); d = smax(d, -ellipsoid(X - .145, y - .525, z - .575, .098, .075, .075), .03); d = smin(d, capsule(x, y, z, [0, .55, .52], [0, .465, .63], .04, .065), .025); d = smin(d, ellipsoid(X - .048, y - .440, z - .675, .060, .048, .055), .02);
      return max(d, y - .775); }, (x, y, z, k) => k.set(dark).lerp(C(skin), smooth(.40, .52, z) * smooth(.60, .54, y) * smooth(.30, .22, abs(x))), { ...o, mid: .42, tall: .22, nu: 76, nv: 44, front: .6, dark: .62 });
    w.ball([0, .325, .50], [.250, .152, .225], '#a87364', { ...o, nu: 28, nv: 16 });
    w.both((s) => { w.ball([s * .395, .52, .17], [.065, .100, .075], dark, o); w.ball([s * .425, .52, .215], [.036, .062, .045], skin, o); w.eye(s * .142, .528, .084, .076, '#8a4a20', { kind: IRIS, ahead: .85, sink: -.004, deep: .55 });
      w.cord([[s * .40, .52, -.10], [s * .565, .36, .03], [s * .565, .22, .22], [s * .42, .195, .42]], [.15, .145, .118, .10], dark, { ...o, nu: 13, n: 20 }); for (let i = 0; i < 4; i++) w.ball([s * (.475 - i * .062), .165, .455 + .024 * i], [.037, .056, .056], dark, { ...o, nu: 9, nv: 7 }); });
    w.both((s) => w.pad(s * .040, .432, .020, .016, .003, '#2c1716', { kind: SATIN, soft: .1, na: 10, rings: 2 })); w.line([[-.185, .335], [-.12, .300], [0, .290], [.12, .300], [.185, .335]], [.004, .009, .010, .009, .004], '#3f211f', { n: 18 });
    for (const [x, y] of [[0, .690], [-.09, .682], [.09, .682], [-.175, .655], [.175, .655], [-.045, .725], [.045, .725]]) w.pad(x, y, .022, .019, .016, '#9a6053', { ...o, na: 9, rings: 2 });
  } },
  { id: 'sheep', h: .75, make(w) {
    const o = { kind: FELT, relief: .16, scale: 1.0, soft: .7 }, wool = '#fff4e2'; // little knots of wool, sculpted and drawn
    const knots = Array.from({ length: 150 }, (_, i) => { const y = 1 - 2 * (i + .5) / 150, r = sqrt(1 - y * y), a = i * 2.39996; return [sin(a) * r, y, cos(a) * r]; });
    w.body((x, y, z) => { const X = x / .61, Y = (y - .37) / .44, Z = z / .58, l = hypot(X, Y, Z) || 1; let m = -1; for (const [a, b, c] of knots) m = max(m, (a * X + b * Y + c * Z) / l); let d = ellipsoid(x, y - .37, z, .568, .443, .538) - .072 * pow(max(0, 1 - (1 - m) / .021), .7) * (1 - .8 * smooth(.42, .52, z) * smooth(.36, .20, abs(x))); return smax(smax(d, -y, .10), y - .77, .05); }, (x, y, z, k) => k.set(wool).lerp(C('#e3cdb2'), .5 * smooth(.25, .0, y)), { ...o, mid: .37, tall: .10, nu: 128, nv: 60, front: .2, dark: .60 });
    w.both((s) => { w.ball([s * .675, .500, .10], [.175, .115, .070], wool, { kind: FUR, relief: .3, soft: .6, rot: [0, s * -.3, s * -.55] }); w.ball([s * .705, .482, .150], [.115, .066, .044], '#ef9a98', { kind: FELT, relief: .2, rot: [0, s * -.3, s * -.55] }); w.ball([s * .53, .775, .08], [.082, .075, .085], wool, { ...o, scale: 2, nu: 12, nv: 9 }); });
    w.ball([0, .270, .53], [.195, .165, .14], '#fbeadb', { kind: FELT, relief: .25, soft: .5 }); w.pad(0, .335, .060, .042, .032, '#7b4a38', { kind: SATIN, soft: .3 }); w.both((s) => { w.line([[0, .300], [0, .250], [s * .035, .222], [s * .080, .238]], .008, '#6d3f30', { n: 10 }); w.eye(s * .205, .430, .048, .052, '#5a3a2a', { ahead: .7, sink: -.014 }); w.pad(s * .265, .315, .036, .028, .012, '#f3a48f', { na: 12, rings: 3 }); });
  } },
  { id: 'cookie', h: .47, make(w) { // gingerbread grandfather
    const o = { kind: CRUMB, relief: .5, scale: 1.1, soft: .3 }; w.body((x, y, z) => drum(x, y, z, .435 - .05 * smooth(0, .5, y), .50, .06), (x, y, z, k) => k.set('#c17f42').lerp(C('#d49a5a'), cloud(x * 5 + 5, y * 5, z * 5 + 5)), { ...o, mid: .25, tall: .17, nu: 44, nv: 18 });
    w.pad(0, .285, .25, .125, .014, '#e9b283', { kind: FELT, relief: .2 }); w.both((s) => { w.eye(s * .095, .300, .030, .032, '#5a2f1a', { sink: -.014 }); w.pad(s * .165, .235, .050, .038, .020, '#ee7f55', { kind: FELT, relief: .2, na: 14, rings: 3 });
      w.cord([[s * .055, .372], [s * .13, .405], [s * .21, .385], [s * .255, .325]].map(([x, y]) => [x, y, w.front(x, y) + .01]), [.020, .031, .030, .016], '#fff8ef', { kind: FUR, relief: .5, nu: 8, n: 10 }); w.cord([[s * .012, .205], [s * .09, .175], [s * .18, .145], [s * .25, .185], [s * .275, .24]].map(([x, y]) => [x, y, w.front(x, y) + .016]), [.040, .056, .052, .032, .008], '#fff8ef', { kind: FUR, relief: .6, nu: 9, n: 14 });
      w.cord([.06, .16, .26, .36, .44].map((y) => { const a = s * .98, r = .435 - .05 * smooth(0, .5, y); return [sin(a) * r, y, cos(a) * r]; }), .011, '#fff3e4', { kind: SATIN, soft: .2, nu: 5, n: 8 }); });
    w.ball([0, .255, .445], [.055, .048, .048], '#ee6a3a', { kind: SATIN, soft: .25, nu: 14, nv: 10 }); w.pad(0, .125, .045, .024, .012, '#9c3a34', { kind: SATIN, soft: .2, na: 14 });
  } },
  { id: 'cloud', h: .56, make(w) { // candyfloss
    const L = [[0, .40, 0, .36]]; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + PI / 7 * 0; L.push([sin(a) * .40, .22 + .02 * cos(i * 2), cos(a) * .36, .255]); } for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * TAU; L.push([sin(a) * .27, .43, cos(a) * .25, .24]); } L.push([-.50, .20, .06, .20], [.50, .20, .06, .20], [0, .27, .30, .30]);
    w.body((x, y, z) => { let d = 9; for (const [a, b, c, r] of L) d = smin(d, hypot(x - a, y - b, z - c) - r, .035); return smax(smax(d, -y, .05), hypot(x, y - .38, z) > 9 ? 9 : y - .765, .03) - .012 * (cloud(x * 9 + 9, y * 9, z * 9 + 9) - .5); }, (x, y, z, k) => { const m = cloud(x * 2.2 + 7, y * 2.2 + 3, z * 2.2 + 5); k.set('#fbe6f0').lerp(C('#f6b0d2'), .75 * smooth(.46, .74, m)).lerp(C('#a2dcec'), .95 * smooth(.06, -.34, x + .5 * (m - .5) + .25 * (y - .4))).lerp(C('#ffffff'), .5 * smooth(.3, .6, y) * smooth(.4, .6, m)).lerp(C('#f3b7d4'), .55 * smooth(.2, -.3, z)); }, { kind: FELT, relief: .22, soft: .9, glitter: .16, mid: .34, tall: .04, nu: 72, nv: 34, front: .3 });
    blush(w, .235, .245, .095, '#f78ba6', { soft: .7 }); w.both((s) => { w.bow(s * .150, .385, .072, .062, .020, '#3a86bd'); w.bow(s * .150, .485, .045, .020, .007, '#b06a86'); }); laugh(w, 0, .270, .105, .115);
  } },
  { id: 'star', h: 1.12, make(w) { // rainbow gummy; the feet stand beside the top of the cloud
    const tone = mix([-.70, '#f0604e'], [-.48, '#f79a4e'], [-.26, '#f5da62'], [-.06, '#9ad88e'], [.10, '#5cc8cc'], [.27, '#6f9ce2'], [.45, '#a076d8'], [.66, '#e07cc4']);
    const edge = (a) => .430 + .235 * pow(.5 + .5 * cos(5 * a), 1.2); // plump, rounded points; a = 0 is up
    const nu = w.n(80, 30), nv = w.n(16, 8), P = [], I = [], D = (q) => .215 * pow(max(0, 1 - pow(q, 2.6)), .5); for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const t = j / nv * PI, q = pow(sin(t), .75), a = i / nu * TAU, r = edge(a) * q; P.push(sin(a) * r * 1.04, .535 + cos(a) * r, (j < nv / 2 ? 1 : -1) * D(min(1, q))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu; I.push(a, b, b + nu, a, b + nu, a + nu); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    w.field = (x, y, z) => { const r = hypot(x / 1.04, y - .535), a = atan2(x / 1.04, y - .535), q = r / edge(a); return q >= 1 ? .3 : abs(z) - D(q); }; w.add(g, (x, y, z, k) => tone(x * .92 - (y - .5) * .42, k), { kind: JELLY });
    w.both((s) => { w.eye(s * .155, .592, .046, .048, '#7a4a30', { ahead: 1 }); w.bow(s * .155, .705, .055, .026, .009, '#6a4a5a'); w.bow(s * .155, .622, .062, .036, .009, '#3a2430'); w.pad(s * .245, .475, .062, .052, .010, '#f27fa8', { kind: SATIN, soft: .3, na: 14, rings: 3 }); }); w.bow(0, .440, .088, -.062, .013, '#b0393f');
  } },
];

/** How far, in metres, each version may be from the full shape. */
const ERRORS = [.0013, .0035, .008, .018];
onmessage = async () => {
  await M.ready; const D = tiles(); postMessage({ tiles: D }, [D.buffer]);
  for (const { id, h, make } of LINKS) {
    const w = new Work(1); make(w); const position = new Float32Array(w.P), n = position.length / 3, look = new Float32Array(n * 6), scale = M.getScale(position, 3); let index = new Uint32Array(w.I), top = 0, radius = 0;
    for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) { look[i * 6 + q] = w.N[i * 3 + q]; look[i * 6 + 3 + q] = sqrt(max(0, w.C[i * 3 + q])); } top = max(top, w.P[i * 3 + 1]); radius = max(radius, hypot(w.P[i * 3], w.P[i * 3 + 2])); }
    const k = .035 / scale, c = .05 / scale, full = index.length / 3, lists = []; for (const e of ERRORS) lists.push(M.simplifyWithAttributes(index, position, 3, look, 6, [k, k, k, c, c, c], null, 3, e / scale, [])[0]);
    // Only the points that are still used, and all the versions one after the other
    const all = new Uint32Array(lists.reduce((s, l) => s + l.length, 0)), ranges = []; let at = 0; for (const l of lists) { all.set(l, at); ranges.push([at, l.length]); at += l.length; }
    const to = new Map(); for (let i = 0; i < all.length; i++) { let j = to.get(all[i]); if (j === undefined) to.set(all[i], j = to.size); all[i] = j; } const keep = [...to.keys()], take = (a, s) => { const o = new Float32Array(keep.length * s); keep.forEach((i, j) => { for (let q = 0; q < s; q++) o[j * s + q] = a[i * s + q]; }); return o; };
    const m = { id, h, top, radius, full, ranges, index: keep.length < 65536 ? new Uint16Array(all) : all, position: take(w.P, 3), normal: take(w.N, 3), color: take(w.C, 3), tk: take(w.K, 4), td: take(w.T, 2) }; postMessage(m, ['index', 'position', 'normal', 'color', 'tk', 'td'].map((q) => m[q].buffer));
  }
  close();
};
