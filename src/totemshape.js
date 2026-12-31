// The shapes of the totem pole: twelve faces on one axle, each a link of its own that can turn alone. Runs beside the game, which only
// gets finished points (see totem.js). Bodies are signed distance functions, hit by rays from the axle, with more of them in front.
import { BufferGeometry } from 'three/src/core/BufferGeometry.js'; import { Float32BufferAttribute } from 'three/src/core/BufferAttribute.js'; import { Object3D } from 'three/src/core/Object3D.js';
import { SphereGeometry } from 'three/src/geometries/SphereGeometry.js'; import { CatmullRomCurve3 } from 'three/src/extras/curves/CatmullRomCurve3.js'; import { Color } from 'three/src/math/Color.js'; import { Vector3 } from 'three/src/math/Vector3.js';
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { clamp, lerp, smooth, smin, ellipsoid, capsule } from './geo.js';

const { sin, cos, PI, abs, hypot, max, min, pow, sqrt, exp, floor, round, atan2 } = Math, TAU = PI * 2, V = (...a) => new Vector3(...a);
const smax = (a, b, k) => -smin(-a, -b, k), hash = (x, y, z = 0) => { const n = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - floor(n); };
/** Smooth noise 0..1; `m`: repeats after so many cells. */
const cloud = (x, y, z = 0, m = 1e9, n = m) => { const X = floor(x), Y = floor(y), Z = floor(z), e = (t) => t * t * (3 - 2 * t), u = e(x - X), v = e(y - Y), w = e(z - Z), w_ = (a, b) => ((a % b) + b) % b, h = (a, b, c) => hash(w_(X + a, m), w_(Y + b, n), Z + c), s = (c) => lerp(lerp(h(0, 0, c), h(1, 0, c), u), lerp(h(0, 1, c), h(1, 1, c), u), v); return w ? lerp(s(0), s(1), w) : s(0); };

// ---------------------------------------------------------------- what things are made of
/** Below 6 there is a pattern on it: cut out of the picture (STUFF in totem.js), or for FELT and SMOOTH drawn on tiles. The rest is worked out in the shader. */
const FELT = 0, CHOC = .25, SMOOTH = .4, CAP = .6, KNIT = 1, WOOD = 2, FUR = 3, WOOL = 4, CRUMB = 5, SATIN = 6, IRIS = 7, BIG = 7.4, BLACK = 8, JELLY = 9;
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
  constructor(q, at) { this.Y = (p) => (at - p) / 275; this.p = (x, y, z) => [(x - 727) / 275, (at - y) / 275, z]; this.q = q; this.P = []; this.N = []; this.C = []; this.K = []; this.T = []; this.S = []; this.I = []; this.field = () => 9; }
  n(k, least = 5) { return max(least, round(k * this.q)); }
  /** Adds a geometry: colour (one, or by place), what it is made of, glitter, softness at the rim, and how strong its relief is. */
  add(g, colour, { kind = FELT, glitter = 0, soft = .5, relief = .5, round: around = 0, scale = 1.1, disc = null, big = 2, sure = false } = {}) {
    const p = g.attributes.position, n = g.attributes.normal, o = this.P.length / 3, k = new Color(), base = typeof colour === 'function' ? null : C(colour);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (base) k.copy(base); else colour(x, y, z, k); this.P.push(x, y, z); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); this.C.push(k.r, k.g, k.b); this.K.push(kind, glitter, soft, relief); this.T.push(...(disc ? disc[i] : [around, scale])); this.S.push(sure ? 3 : big); }
    if (g.index) for (const i of g.index.array) this.I.push(i + o); else for (let i = 0; i < p.count; i++) this.I.push(i + o); return this;
  }
  /** The surface of `f`, met by rays from the axle: `mid` and `tall` say where along it they begin. */
  body(f, colour, { mid, tall = 0, nu = 64, nv = 34, front = .45, out = 1.6, from = -PI / 2, to = PI / 2, dark = .6, even = 1, ...o }) {
    nu = this.n(nu, 14); nv = this.n(nv, 9); const P = [], I = [], g = new BufferGeometry(), N = [], e = .012 / sqrt(this.q);
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const w = i / nu * TAU - PI, a = w - front * sin(w) , q = j / nv * 2 - 1, b = lerp(from, to, .5 + .5 * Math.sign(q) * pow(abs(q), even)), d = [sin(a) * cos(b), sin(b), cos(a) * cos(b)], y0 = mid + tall * sin(b); let t = out; for (let s = 0; s < 22; s++) { const h = f(d[0] * t, y0 + d[1] * t, d[2] * t); t = max(.001, t - h * .85); if (abs(h) < .0012) break; } P.push(d[0] * t, y0 + d[1] * t, d[2] * t); }
    for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; N.push(a / l, b / l, c / l); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu; if (j) I.push(a, b, d); if (j < nv - 1) I.push(a, d, c); }
    g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setIndex(I); const was = this.field; this.field = (x, y, z) => min(was(x, y, z), f(x, y, z));
    const shade = P.length / 3 && Array.from({ length: P.length / 3 }, (_, i) => { let a = 0; for (const h of [.05, .13]) a += clamp(f(P[i * 3] + N[i * 3] * h, P[i * 3 + 1] + N[i * 3 + 1] * h, P[i * 3 + 2] + N[i * 3 + 2] * h) / h) / 2; return lerp(1 - dark, 1, pow(a, .8)); }), at = this.C.length; // deep corners are darker
    this.add(g, colour, { big: 1, ...o }); for (let i = 0; i < shade.length; i++) for (let c = 0; c < 3; c++) this.C[at + i * 3 + c] *= shade[i]; return this;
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
  /** Something turned on a lathe: [radius, height] from the one end to the other; `place` puts each point where it belongs. */
  turned(rows, place, colour, { nu = 48, ...o } = {}) {
    const c = new CatmullRomCurve3(rows.map(([r, y]) => V(r, y, 0)), false, 'centripetal'), nv = rows.length * 3, P = [], I = []; for (let j = 0; j <= nv; j++) { const q = c.getPoint(j / nv); for (let i = 0; i < nu; i++) { const a = i / nu * TAU; P.push(...place(sin(a) * max(1e-4, q.x), q.y, cos(a) * max(1e-4, q.x))); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu; I.push(a, b, b + nu, a, b + nu, a + nu); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, colour, { big: 1, ...o });
  }
  /** A plump cushion with a drawn outline (pixels of the picture): `middle` line z(x, y), `thick` half its thickness, `full` how square its edge is. */
  slab(pts, z, thick, colour, { big = 1.3, n = pts.length * 3, rings = 6, full = 2.5, middle = null, ...o } = {}) {
    n = this.n(n, 14); rings = this.n(rings, 3); const c = new CatmullRomCurve3(pts.map(([x, y]) => V(...this.p(x, y, 0))), true), E = Array.from({ length: n }, (_, i) => c.getPointAt(i / n)), m = middle ? V(...this.p(...middle, 0)) : E.reduce((s, e) => s.addScaledVector(e, 1 / n), V()), P = [], I = [], turn = E.reduce((s, e, i) => { const f = E[(i + 1) % n]; return s + e.x * f.y - f.x * e.y; }, 0) > 0;
    const put = (x, y, t) => P.push(x, y, z(x, y) + t); put(m.x, m.y, thick); for (let j = 1; j < rings * 2; j++) { const q = sin(j / rings * PI / 2) ** .85, t = thick * (j === rings ? 0 : (j < rings ? 1 : -1) * pow(1 - pow(q, full), 1 / max(2, full * .8))); for (const e of E) put(lerp(m.x, e.x, q), lerp(m.y, e.y, q), t); } put(m.x, m.y, -thick);
    const last = P.length / 3 - 1, tri = (a, b, c) => (turn ? I.push(a, b, c) : I.push(a, c, b)); for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(0, 1 + i, 1 + k); for (let j = 0; j < rings * 2 - 2; j++) { const a = 1 + j * n + i, b = 1 + j * n + k; tri(a, a + n, b + n); tri(a, b + n, b); } tri(last, last - n + k, last - n + i); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, colour, { big, ...o });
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

// ---------------------------------------------------------------- the thirteen, from the foot up, measured in the pixels of the picture they are made after:
// 275 to a unit, the axle at 727. `at`: the pixel on which the link stands. What lies behind the front is measured in the film of it.
const X = (p) => (p - 727) / 275, R = (p) => p / 275;
const LINKS = [
  { id: 'gorilla', at: 2395, make(w) { // dark chocolate, angry, with two tusks
    const { Y, p } = w, o = { kind: CHOC, relief: .22, glitter: .62, soft: .35, scale: 1.9 }, c = '#462826', f = (x, y, z) => { const X = abs(x - .015), a = atan2(x, z);
      let d = drum(x, y, z, .70 - .07 * smooth(.42, .74, y) - .05 * smooth(.26, .0, y) + .02 * smooth(.1, .4, y) * smooth(.6, .4, y), 1.05, .19) + .020 * sin(a * 17 + 2 * sin(y * 7)) * smooth(.55, .15, y) * smooth(.45, .1, z);
      d = smin(d, capsule(X, y, z, [.10, .765, .66], [.42, .895, .50], .070, .080), .05); d = smin(d, capsule(X, y, z, [.46, .87, .43], [.53, .60, .38], .07, .05), .05); // the brow comes down in a V
      d = smax(d, -ellipsoid(X - .265, y - .675, z - .66, .165, .11, .16), .04); d = smin(d, ellipsoid(X - .33, y - .49, z - .48, .14, .075, .13), .05);
      d = smin(d, ellipsoid(x - .015, y - .30, z - .46, .43, .24, .36), .05); d = smin(d, ellipsoid(X - .10, y - .565, z - .70, .10, .085, .12), .04); d = smin(d, capsule(x - .01, y, z, [0, .80, .58], [0, .62, .70], .05, .09), .04);
      if (z > 0) { d += furrow(X, y, z, [[.20, .60], [.34, .54], [.45, .40], [.46, .24]], .020, .034) + furrow(X, y, z, [[.045, .80], [.06, .95]], .018, .026) + furrow(x - .015, y, z, [[-.37, .155], [-.24, .24], [0, .295], [.24, .24], [.37, .155]], .018, .035); d = smax(d, -ellipsoid(X - .085, y - .545, z - .81, .038, .036, .06), .015); }
      return d; };
    w.body(f, (x, y, z, k) => k.set(c).lerp(C('#673c34'), .4 * cloud(x * 4 + 9, y * 4, z * 4 + 9)), { ...o, mid: .52, tall: .34, nu: 96, nv: 70, front: .5, dark: .6 });
    for (const [x, s] of [[535, -1], [918, 1]]) { w.ball([X(x - s * 5), Y(2214), .02], [.125, .172, .12], c, { ...o, rot: [0, 0, s * .1] }); }
    for (const x of [655, 805]) w.ball([X(x + (x < 700 ? 0 : 3)), Y(2210), .52], [.135, .095, .095], '#d9a05a', { kind: SATIN, soft: .3 });
    for (const [x, s] of [[664, -1], [808, 1]]) { const z = w.front(X(x), Y(2325)); w.cord([[X(x), Y(2333), z], [X(x + s), Y(2315), z + .03], [X(x - s * 1), Y(2310), z + .03]], [.040, .034, .012], '#f0dfc0', { kind: SATIN, soft: .3, nu: 9, n: 6 }); }
  } },
  { id: 'grandfather', at: 2117, make(w) { // turned from a log
    const { Y, p } = w, o = { kind: WOOD, round: 8, scale: 1.0, relief: .55, soft: .3 }, white = { kind: FUR, relief: .7, scale: 1.4, soft: .5 };
    w.body((x, y, z) => drum(x, y, z, .628 - .055 * smooth(.2, .9, y), .90, .13) + .008 * smooth(.62, .3, cloud(atan2(x, z) * 9 + 40, y * 1.2)), (x, y, z, k) => k.set('#b1764f').lerp(C('#cd9669'), smooth(.3, .8, cloud(x * 3 + 8, y * 1.3, z * 3 + 8))), { ...o, mid: .45, tall: .30, nu: 120, nv: 72 });
    w.ball(p(557, 1970, -.03), [.075, .160, .10], '#ab7048', { ...o, round: 0, relief: .3, scale: .6 }); w.ball(p(897, 1973, -.03), [.075, .155, .10], '#ab7048', { ...o, round: 0, relief: .3, scale: .6 });
    for (const x of [650, 828]) w.pad(X(x), Y(1996), R(33), R(24), .045, '#d97f55', { kind: FELT, relief: .2, soft: .5, na: 20, rings: 4 });
    for (const L of [[[626, 1934], [640, 1910], [666, 1898], [692, 1906]], [[830, 1934], [815, 1909], [788, 1897], [764, 1907]]]) w.cord(L.map(([x, y]) => p(x, y, w.front(X(x), Y(y)) + .02)), [.058, .068, .068, .060], '#e2d6ca', { ...white, nu: 10, n: 12 });
    for (const L of [[[729, 2016], [700, 2030], [655, 2041], [618, 2030], [603, 2006]], [[738, 2016], [768, 2030], [812, 2041], [850, 2030], [864, 2006]]]) w.cord(L.map(([x, y]) => p(x, y, w.front(X(x), Y(y)) + .045)), [.050, .118, .134, .096, .046], '#e2d6ca', { ...white, nu: 12, n: 20 });
    w.ball(p(737, 1985, .665), [R(37), R(29.5), .115], '#c07a4c', { ...o, round: 0, relief: .25, scale: .5, nu: 22, nv: 14 });
  } },
  { id: 'cat', at: 1876, make(w) { // knitted
    const { Y, p } = w, pink = '#dd8fab', o = { kind: KNIT, round: 12, scale: 2.7, relief: .85, soft: .7 };
    w.body((x, y, z) => { const r = hypot(x / .628, z / .615), h = y - .26, n = h > 0 ? 2.3 + .9 * smooth(.45, .9, abs(z) / (r * .615 + .001)) : 2.1, q = pow(pow(r, n) + pow(abs(h) / (h > 0 ? .53 : .42), n), 1 / n); let d = (q - 1) * .42; d = smin(d, ellipsoid(x - .015, y - .17, z - .50, .30, .155, .19), .05); return smax(d, -y, .06); }, pink, { ...o, mid: .30, tall: .20, nu: 72, nv: 44, front: .35, dark: .3 });
    for (const [L, t] of [[[[566, 1640], [578, 1627], [600, 1634], [640, 1660], [668, 1683], [640, 1716], [604, 1742], [572, 1748], [562, 1710], [560, 1670]], -1], [[[893, 1645], [880, 1632], [862, 1636], [822, 1660], [792, 1682], [820, 1712], [856, 1738], [886, 1745], [897, 1710], [899, 1670]], 1]]) w.slab(L, (x, y) => .40 - .9 * max(0, abs(x) - .42) - .10 * smooth(.6, .95, y), .075, pink, { ...o, round: 0, scale: 2.6 });
    for (const x of [664.5, 800]) w.ball(p(x, 1773, w.front(X(x), Y(1773)) - .035), [R(29), R(27), .075], '#3f9fd8', { kind: SATIN, soft: .5, rot: [0, X(x) * 1.1, 0], nu: 20 });
    w.ball(p(732, 1790, w.front(X(732), Y(1790)) - .008), [R(13), R(9), .03], '#e27b8d', { kind: SATIN, soft: .2, nu: 12, nv: 8 });
    for (const [a, b, c, d, e, f, s] of [[618, 1799, 586, 1789, 550, 1784, -1], [613, 1811, 576, 1812, 541, 1822, -1], [617, 1826, 586, 1836, 556, 1857, -1], [843, 1802, 880, 1794, 918, 1789, 1], [847, 1814, 882, 1819, 917, 1832, 1], [842, 1827, 872, 1841, 904, 1865, 1]]) { const z = w.front(X(a), Y(b)); w.cord([p(a, b, z), p(c, d, z - .02), p(e, f, z - .10)], [.008, .007, .003], '#4a2233', { kind: SATIN, soft: .05, nu: 5, n: 5, own: true }); }
  } },
  { id: 'mushroom', at: 1672, make(w) { // a smiling stem under a starry cap, which leans back a little
    const a = .27, c = cos(a), s = sin(a), M = .545, F = .06, stem = (x, y, z) => smax(hypot(x - .003, z) - lerp(.465, .372, smooth(-.05, .70, y)), max(-y - .07, y - .80), .03);
    w.body(stem, '#ded0c9', { kind: FELT, relief: .22, soft: .6, mid: .35, tall: .3, nu: 44, nv: 30, dark: 0, sure: true });
    const place = (x, y, z) => [x, M + y * c + z * s, F + z * c - y * s], up = (x, y, z) => (y - M) * c - (z - F) * s, tone = mix([.0, '#7fa6c4'], [.17, '#5f7ab4'], [.40, '#5c4fa0'], [.72, '#6f55ae'], [1, '#7f61b8']);
    w.turned([[.0, .09], [.30, .05], [.45, -.01], [.60, -.075], [.69, -.095], [.735, -.05], [.738, .03], [.70, .15], [.61, .29], [.48, .43], [.32, .54], [.15, .605], [.0, .62]], place, (x, y, z, k) => { const v = up(x, y, z); tone(clamp((v + .06) / .6 + .16 * (cloud(x * 4 + 9, y * 4, z * 4 + 9) - .5)), k); k.lerp(C('#a765b9'), .7 * smooth(.55, .72, cloud(x * 2.9 + 5, y * 2.9, z * 2.9 + 3)) * smooth(.02, .2, v)); }, { kind: CAP, glitter: .66, soft: .6, nu: 72 });
    w.turned([[.0, .08], [.30, .04], [.45, -.022], [.60, -.083], [.685, -.100]], place, '#cbb6aa', { kind: FELT, relief: .2, soft: .3, nu: 60, big: 2, sure: false });
  } },
  { id: 'bear', at: 1420, make(w) { // a gingerbread face on the round body of the fox
    const { Y, p } = w, o = { kind: CRUMB, relief: .55, scale: 1.0, soft: .3 }, felt = { kind: FUR, relief: .3, scale: 1.4, soft: .5 }, brown = '#b06a34';
    w.body((x, y, z) => ellipsoid(x, y - .53, z + .16, .59, .46, .50), '#b9561c', { ...felt, mid: .53, nu: 36, nv: 20, front: 0, big: 0 });
    w.body((x, y, z) => drum(x, y + .02, z + .19, .53, .22, .09), '#b26b38', { ...o, mid: .09, tall: .02, even: 1.6, nu: 40, nv: 30, front: 0, dark: 0, big: 0 });
    w.slab([[572, 1262], [588, 1212], [640, 1190], [729, 1184], [815, 1190], [868, 1212], [888, 1262], [893, 1310], [884, 1370], [866, 1405], [800, 1425], [729, 1428], [655, 1425], [596, 1405], [574, 1370], [567, 1310]], () => .28, .125, brown, { ...o, full: 7 });
    for (const [x, y] of [[617, 1208], [847, 1209]]) w.ball(p(x, y, .30), [R(45), R(43), .105], brown, { ...o });
    for (const [x, y] of [[592, 1412], [862, 1402]]) w.ball(p(x, y, .27), [R(28), R(38), .13], brown, o);
    const ice = { kind: SATIN, soft: .16, nu: 6 }, z = .405, line = (L, r = .019) => w.cord(L.map(([x, y, q = z]) => p(x, y, q)), r, '#ddd0c6', { ...ice, n: L.length * 3 });
    line([[668, 1197], [690, 1189], [705, 1194], [720, 1187], [742, 1192], [762, 1187], [782, 1194], [803, 1197]]); line([[601, 1249], [600, 1262], [588, 1285], [596, 1312], [588, 1335], [610, 1350], [630, 1356], [652, 1376], [676, 1358], [695, 1368]]); line([[866, 1249], [866, 1262], [877, 1285], [870, 1312], [875, 1335], [852, 1350], [832, 1356], [815, 1374], [795, 1358], [775, 1368]]);
    line([[610, 1231], [597, 1213], [605, 1193], [628, 1185], [648, 1192], [651, 1204]]); line([[858, 1231], [870, 1213], [862, 1193], [843, 1187], [828, 1193], [826, 1204]]);
    w.ball(p(734.5, 1305, .37), [R(66.5), R(47), .125], '#efe2d6', { kind: FELT, relief: .3, soft: .4, nu: 24, nv: 14 }); w.ball(p(736, 1275, .475), [R(22), R(14.5), .045], '#6d3a2a', { kind: SATIN, soft: .35 });
    for (const x of [680, 795]) w.ball(p(x, 1251, .40), [R(15.5), R(15), .045], '#221412', { kind: SATIN, soft: .5 });
    for (const [x, y, r] of [[695, 1214, 10], [779, 1216, 9], [656, 1229, 4], [633, 1291, 6], [622, 1315, 4], [628, 1336, 4], [650, 1339, 4], [835, 1291, 6], [852, 1310, 5], [816, 1346, 6]]) w.ball(p(x, y, .405), [R(r), R(r * .9), .016], '#ddd0c6', { kind: SATIN, soft: .2, nu: 9, nv: 6 });
  } },
  { id: 'fox', at: 1180, make(w) { // its head and shoulders, and the tail beside the bear
    const { Y, p } = w, o = { kind: FUR, relief: .5, scale: 1.5, soft: .85 }, red = '#d3591a', cream = '#efe4da';
    w.body((x, y, z) => { const h = x - .058, H = abs(h); let d = ellipsoid(h, y - .235, z - .10, .50, .315, .46); d = smin(d, ellipsoid(H - .33, y - .165, z - .14, .245, .155, .24), .10); d = smin(d, capsule(h, y, z, [0, .19, .38], [0, .19, .62], .19, .10), .10); return smin(smax(d, -y - .045, .05), drum(x, y - .02, z + .18, .42, .50, .14), .06); }, (x, y, z, k) => k.set(red).lerp(C('#b8440f'), .5 * smooth(.35, .75, cloud(x * 5 + 9, y * 5, z * 5 + 9))).lerp(C(cream), smooth(.24, .19, y) * smooth(.05, .2, z)), { ...o, mid: .22, tall: .05, nu: 72, nv: 34 });
    const ear = (x, y, z, k) => k.set(red).lerp(C('#201417'), smooth(.36, .44, y));
    for (const L of [[[586, 1006], [596, 993], [614, 997], [650, 1020], [684, 1048], [650, 1080], [612, 1100], [596, 1092], [588, 1055]], [[894, 1004], [884, 992], [866, 996], [830, 1018], [798, 1045], [830, 1078], [868, 1098], [884, 1090], [892, 1053]]]) w.slab(L, (x, y) => .22 - .5 * max(0, abs(x - .058) - .34), .06, ear, { ...o, soft: .25, big: 2 });
    w.ball(p(749, 1111, .715), [R(19), R(13), .055], '#201417', { kind: SATIN, soft: .5 });
    w.slab([[872, 1392], [884, 1362], [905, 1328], [945, 1296], [975, 1262], [997, 1257], [1016, 1274], [1034, 1315], [1040, 1350], [1030, 1405], [1000, 1452], [945, 1475], [905, 1458], [880, 1425]], () => -.36, .26, (x, y, z, k) => k.set(red).lerp(C(cream), smooth(-.03, .05, y + .62 * (x - .92) + .47 + .03 * sin(x * 70))), { ...o, relief: .9, n: 36, rings: 9 });
    w.cord([[.42, -.64, -.36], [.56, -.70, -.36], [.72, -.72, -.36]], [.08, .10, .14], '#b8440f', { ...o, nu: 9, n: 6 });
  } },
  { id: 'dino', at: 1030, make(w) { // jelly, before the post
    const { Y, p } = w, tone = mix([-.05, '#b9b638'], [.18, '#a9b545'], [.38, '#6fae7d'], [.62, '#3f9a98']), o = { kind: JELLY, soft: 1, big: 1.3 }, c = (x, y, z, k) => tone(y, k);
    w.ball(p(742, 950, .36), [R(97), R(84), .33], c, { ...o, nu: 30, nv: 20 }); w.ball(p(745, 1010, .16), [R(78), R(47), .16], c, { ...o, nu: 20, nv: 10 });
    for (const [x, y] of [[684, 1003], [803, 1006]]) w.ball(p(x, y, .32), [R(17), R(28), .11], c, { ...o, nu: 12, nv: 8 });
    const spikes = (L, z, t) => w.slab(L, z, t, c, { ...o, rings: 4, n: 34 });
    spikes([[672, 890], [688, 872], [706, 866], [722, 874], [735, 874], [750, 856], [761, 850], [772, 862], [778, 872], [800, 866], [812, 876], [822, 876], [828, 892], [834, 906], [832, 930], [800, 950], [742, 958], [690, 950], [658, 925], [656, 905]], (x, y) => .47 + .13 * max(0, 1 - ((x - X(742)) / R(97)) ** 2 - ((y - Y(950)) / R(84)) ** 2), .06); // only its edge shows, all round the head
    w.ball(p(842, 908, .10), [R(10), R(13), .04], c, { ...o, nu: 9, nv: 7 }); w.ball(p(864, 945, .05), [R(18), R(18), .045], c, { ...o, nu: 11, nv: 8 });
    w.slab([[806, 975], [835, 958], [860, 962], [886, 978], [897, 976], [903, 962], [910, 975], [928, 961], [938, 963], [937, 980], [920, 1010], [897, 1030], [860, 1038], [810, 1036]], (x) => .10 - .45 * max(0, x - .3), .13, c, { ...o, full: 3 });
    for (const x of [698, 794]) w.ball(p(x, 921, w.front(X(x), Y(921)) - .022), [R(16.5), R(17.5), .045], '#10131a', { kind: SATIN, soft: .5, rot: [0, X(x - 15) * 1.2, 0] });
  } },
  { id: 'rabbit', at: 1180, make(w) { // the post and the rim of the ape's seat; on its left the rabbit, who looks out to that side
    const { Y, p } = w, o = { kind: FELT, relief: .22, soft: .8 }, wood = { kind: WOOD, round: 6, scale: .8, relief: .3 }, c = (x, y, z, k) => k.set('#9468b8').lerp(C('#b47cc6'), smooth(.35, .75, cloud(x * 3 + 4, y * 3, z * 3 + 4)));
    w.body((x, y, z) => drum(x, y - .38, z + .19, .47, .66, .04), '#b5876a', { ...wood, mid: .72, tall: .2, nu: 40, nv: 30, front: 0, dark: 0 });
    w.body((x, y, z) => drum(x + .008, y - Y(925), z + .12, .568, .135, .062), '#a8532c', { ...wood, mid: Y(906), tall: .0, even: 2, nu: 48, nv: 36, front: 0, dark: 0 });
    w.ball(p(531, 1106, -.24), [R(73), R(76.5), .32], c, { ...o, nu: 24, nv: 16 });
    w.cord([p(552, 1042, -.24), p(522, 1000, -.20), p(494, 966, -.18)], [.050, .085, .095], c, { ...o, nu: 12, n: 10, flat: 1 }); w.cord([p(580, 1035, -.36), p(562, 985, -.36), p(548, 940, -.36)], [.055, .095, .098], c, { ...o, nu: 12, n: 10 });
    w.cord([p(590, 1160, -.32), p(604, 1215, -.36), p(610, 1262, -.38)], [.16, .15, .12], c, { ...o, nu: 13, n: 9 }); w.cord([p(588, 1178, -.06), p(596, 1212, .0), p(606, 1236, .04)], [.065, .07, .075], c, { ...o, nu: 9, n: 7 }); w.cord([p(588, 1178, -.60), p(600, 1215, -.62), p(616, 1240, -.60)], [.07, .075, .08], c, { ...o, nu: 9, n: 7 });
    w.cord([p(554, 1165, -.20), p(564, 1215, -.22), p(573, 1258, -.22)], .034, '#c09050', { ...wood, round: 0, nu: 8, n: 5 });
    w.ball(p(551, 1306, -.12), [R(29), R(33), .145], c, { ...o, nu: 14, nv: 10 }); w.ball(p(556, 1300, -.40), [R(29), R(33), .145], c, { ...o, nu: 14, nv: 10 });
  } },
  { id: 'ape', at: 895, make(w) { // milk chocolate, leaning on its arms
    const { Y, p } = w, o = { kind: SMOOTH, relief: .25, soft: .35, scale: 1.2 }, dark = '#633c38', skin = '#8a5b55';
    w.body((x, y, z) => { const H = abs(x); let d = smax(ellipsoid(x, y - .28, z + .16, .47, .52, .42), -y, .04); d = smin(d, ellipsoid(x - .015, y - .44, z - .14, .395, .43, .36), .03);
      d = smin(d, capsule(H, y, z, [0, .555, .455], [.24, .53, .375], .04, .045), .04); d = smax(d, -ellipsoid(H - .125, y - .455, z - .50, .09, .07, .06), .03); d = smin(d, ellipsoid(x - .015, y - .245, z - .40, .24, .175, .19), .03); d = smin(d, ellipsoid(x - .015, y - .375, z - .47, .115, .075, .12), .04); return max(d, y - .80); }, (x, y, z, k) => k.set(dark).lerp(C(skin), smooth(.45, .52, z) * smooth(.45, .40, y)), { ...o, mid: .36, tall: .18, nu: 80, nv: 50, front: .5, dark: .5 });
    for (const x of [703, 776]) w.ball(p(x, 768, .435), [R(18), R(15.5), .055], '#e8d9c8', { kind: SATIN, soft: .4 });
    for (const [x, s] of [[613, -1], [849, 1]]) w.ball(p(x, 773, .10), [R(12), R(21), .06], dark, { ...o, nu: 12, nv: 9 });
    for (const [L, s] of [[[[630, 800, -.12], [606, 838, .02], [605, 870, .20], [622, 872, .36]], -1], [[[826, 800, -.12], [852, 838, .02], [855, 870, .20], [838, 872, .36]], 1]]) w.cord(L.map((q) => p(...q)), [.105, .118, .115, .088], dark, { ...o, nu: 13, n: 16 });
  } },
  { id: 'sheep', at: 785, make(w) { // little knots of wool, sculpted and drawn; it sits like a cap, open in front
    const { Y, p } = w, o = { kind: FELT, relief: .16, scale: 1.0, soft: .7 }, wool = '#ddd0c3', low = (x, z) => .305 * smooth(.02, .20, z) * max(0, 1 - pow(abs(x) / .48, 5)), hem = Array.from({ length: 15 }, (_, i) => { const x = (i - 7) * .066; return [x, low(x, 1) + .035, .555 * sqrt(max(.1, 1 - (x / .57) ** 2)), .042 + .008 * (i % 2)]; });
    const knots = Array.from({ length: 170 }, (_, i) => { const y = 1 - 2 * (i + .5) / 170, r = sqrt(1 - y * y), a = i * 2.39996; return [sin(a) * r, y, cos(a) * r]; });
    w.body((x, y, z) => { x = (x - .004) / .965; const X = x / .57, Yy = (y - .30) / .48, Z = z / .58, l = hypot(X, Yy, Z) || 1; let m = -1; for (const [a, b, c] of knots) m = max(m, (a * X + b * Yy + c * Z) / l); const r = hypot(x / .55, z / .56), h = y - .27; let d = (pow(pow(r, 2.3) + pow(abs(h) / (h > 0 ? .515 : .60), 2.3), 1 / 2.3) - 1) * .42 - .010 * max(0, 1 - (1 - m) / .019); d = smin(d, hypot(hypot(x, z) - .41, y - .66) - .12 - .015 * cos(atan2(x, z) * 13) , .05); d = smax(d, low(x, z) - y, .07); return smin(d, ellipsoid(x - .035, y - .43, z - .50, .178, .132, .165), .015); }, wool, { ...o, mid: .36, tall: .10, nu: 124, nv: 74, front: .4, dark: .3, big: 1.4, kind: WOOL, round: 6, scale: 1.55, relief: 1 });
    for (const [a, b, r] of hem.map(([a, b, , r]) => [a, b + .02, r * 1.55])) w.ball([a, b, min(.56, w.front(a, b + .05)) - r * .72], [r * 1.1, r, r], wool, { ...o, kind: WOOL, nu: 14, nv: 10, big: 4 });
    for (const L of [[[604, 612], [582, 608], [556, 622], [541, 645], [541, 668], [556, 682], [576, 680], [596, 662], [610, 640]], [[858, 606], [878, 606], [900, 624], [912, 645], [910, 668], [893, 680], [874, 676], [860, 658], [850, 634]]]) w.slab(L, (x, y) => .14, .075, wool, { ...o, kind: FELT });
    w.ball(p(620, 594, .20), [R(25), R(20), .10], wool, { ...o, nu: 14, nv: 10 }); w.ball(p(838, 598, .16), [R(22), R(20), .10], wool, { ...o, nu: 14, nv: 10 });
    w.ball(p(740, 649, .655), [R(17), R(12), .03], '#6d4637', { kind: SATIN, soft: .3, nu: 12, nv: 8 }); for (const x of [686, 786]) w.ball(p(x, 637, w.front(X(x), Y(637)) - .012), [R(10.5), R(10.5), .032], '#201417', { kind: SATIN, soft: .5, nu: 12, nv: 8 });
  } },
  { id: 'cookie', at: 590, make(w) { // gingerbread grandfather
    const { Y, p } = w, o = { kind: CRUMB, relief: .5, scale: 1.1, soft: .3 }, z0 = .40; w.body((x, y, z) => drum(x - .02, y, z, .425 - .055 * smooth(0, .42, y), .47, .05), '#b57240', { ...o, mid: .23, tall: .14, nu: 48, nv: 40 });
    const lie = (L, r, up) => w.cord(L.map(([x, y]) => p(x, y, w.front(X(x), Y(y)) + up)), r, '#d9cdc3', { kind: SATIN, soft: .3, nu: 9, n: 12 });
    lie([[736, 546], [715, 555], [690, 554], [675, 546], [677, 532]], [.030, .052, .052, .038, .012], .015); lie([[742, 546], [765, 556], [788, 558], [800, 548], [800, 534]], [.030, .052, .052, .036, .012], .015); lie([[682, 520], [694, 510], [708, 504], [723, 505]], [.018, .026, .026, .020], .012); lie([[758, 506], [772, 508], [784, 518], [795, 530]], [.022, .026, .026, .018], .012);
    w.ball(p(740, 532, z0 + .02), [R(16.5), R(13.5), .055], '#e07850', { kind: SATIN, soft: .25, nu: 14, nv: 10 });
  } },
  { id: 'cloud', at: 555, make(w) { // candyfloss, down over the cookie, open a little in front
    const { Y, p } = w, L = [[733, 430, .02, 92], [648, 420, .06, 50], [815, 424, .06, 52], [612, 492, .08, 55], [845, 492, .06, 57], [730, 452, .26, 78], [660, 455, .24, 52], [795, 455, .24, 52], [656, 432, -.20, 54], [805, 432, -.22, 56], [622, 488, -.22, 54], [832, 490, -.24, 54], [690, 478, -.34, 55], [768, 478, -.34, 55], [728, 425, -.24, 66]].map(([x, y, z, r]) => [X(x), Y(y), z, R(r)]);
    w.body((x, y, z) => { let d = 9; for (const [a, b, c, r] of L) d = smin(d, hypot(x - a, y - b, z - c) - r, .06); return smax(d, .185 * smooth(-.15, .30, z) * smooth(.50, .22, abs(x)) - y + .01, .06); }, (x, y, z, k) => k.set('#d6c6d0').lerp(C('#d0a2ba'), .6 * smooth(.40, .74, cloud(x * 2.2 + 7, y * 2.2 + 3, z * 2.2 + 5))), { kind: FELT, relief: .22, soft: .9, mid: .36, tall: .04, nu: 84, nv: 46, front: .3, big: 1.4 });
  } },
  { id: 'star', at: 375, make(w) { // rainbow gummy; its feet stand beside the top of the cloud
    const tone = mix([-.70, '#c9423c'], [-.48, '#c77a35'], [-.26, '#b8a545'], [-.06, '#6fa287'], [.10, '#4f9aa8'], [.27, '#5f7cb8'], [.45, '#8a5ba8'], [.66, '#a9609f']);
    w.slab([[728, 101], [746, 112], [768, 150], [784, 180], [796, 187], [830, 188], [866, 193], [884, 206], [888, 222], [876, 244], [845, 272], [834, 288], [840, 312], [851, 345], [850, 364], [836, 378], [815, 380], [780, 364], [732, 354], [690, 364], [655, 380], [630, 380], [612, 364], [609, 348], [616, 318], [622, 296], [617, 286], [585, 254], [566, 226], [567, 208], [582, 196], [625, 190], [660, 186], [672, 174], [690, 142], [710, 112]], () => 0, .27, (x, y, z, k) => tone(x * .92 - (y - .5) * .42, k), { kind: JELLY, n: 140, rings: 12, full: 2.2, middle: [728, 250] });
  } },
];

/** Beside each point's two numbers a third: 0 if the link itself hides the point from straight ahead, so that the picture may not be laid on it; else 1 on a body and 2 on what sits on it, where the picture goes all the way out. */
function seen({ P, T, S, I }, n) {
  const q = .02, W = 200, D = new Float32Array(W * W).fill(-9), out = new Float32Array(n * 3), at = (x) => x / q + W / 2, up = (y) => y / q + W / 2 - 20;
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ax = at(P[a]), ay = up(P[a + 1]), bx = at(P[b]), by = up(P[b + 1]), cx = at(P[c]), cy = up(P[c + 1]), d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (d <= 1e-6) continue;
    for (let y = max(0, floor(min(ay, by, cy))); y <= max(ay, by, cy); y++) for (let x = max(0, floor(min(ax, bx, cx))); x <= max(ax, bx, cx); x++) { const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d; if (u < 0 || v < 0 || u + v > 1) continue; const z = P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2]), k = y * W + x; if (z > D[k]) D[k] = z; } }
  for (let i = 0; i < n; i++) { const x = round(at(P[i * 3])), y = round(up(P[i * 3 + 1])), z = P[i * 3 + 2]; let far = 9; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) far = min(far, D[(y + b) * W + x + a] - z); out[i * 3] = T[i * 2]; out[i * 3 + 1] = T[i * 2 + 1]; out[i * 3 + 2] = S[i] > 2 ? S[i] - 2 : far < .06 ? S[i] : 0; }
  for (let q = 0; q < 2; q++) { const has = new Uint16Array(n), all = new Uint16Array(n); for (let i = 0; i < I.length; i++) { const a = I[i], b = I[i % 3 === 2 ? i - 2 : i + 1]; all[a]++; all[b]++; if (out[b * 3 + 2]) has[a]++; if (out[a * 3 + 2]) has[b]++; } for (let i = 0; i < n; i++) if (S[i] <= 2 && has[i] < all[i] * .45) out[i * 3 + 2] = 0; } // no lonely spots
  return out;
}
/** How far, in metres, each version may be from the full shape. */
const ERRORS = [.0013, .0035, .008, .018];
/** Two of these share the links, every other one each; the first also makes the tiles. Given a name instead, it makes that one link and the tiles. */
onmessage = async ({ data: half }) => {
  const one = typeof half === 'string'; await M.ready; if (one || !half) { const D = tiles(); postMessage({ tiles: D }, [D.buffer]); }
  for (const { id, at: foot, make } of LINKS.filter((l, i) => (one ? l.id === half : i % 2 === half))) {
    const w = new Work(1, foot); make(w); const position = new Float32Array(w.P), n = position.length / 3, look = new Float32Array(n * 7), scale = M.getScale(position, 3); let index = new Uint32Array(w.I), top = 0, radius = 0;
    for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) { look[i * 7 + q] = w.N[i * 3 + q]; look[i * 7 + 3 + q] = sqrt(max(0, w.C[i * 3 + q])); } top = max(top, w.P[i * 3 + 1]); radius = max(radius, hypot(w.P[i * 3], w.P[i * 3 + 2])); }
    const paint = seen(w, n), k = .035 / scale; for (let i = 0; i < n; i++) look[i * 7 + 6] = paint[i * 3 + 2] > 0 ? 1 : 0; const c = .05 / scale, full = index.length / 3, lists = []; for (const e of ERRORS) lists.push(M.simplifyWithAttributes(index, position, 3, look, 7, [k, k, k, c, c, c, .03 / scale], null, 3, e / scale, [])[0]);
    // Only the points that are still used, and all the versions one after the other
    const all = new Uint32Array(lists.reduce((s, l) => s + l.length, 0)), ranges = []; let at = 0; for (const l of lists) { all.set(l, at); ranges.push([at, l.length]); at += l.length; }
    const to = new Map(); for (let i = 0; i < all.length; i++) { let j = to.get(all[i]); if (j === undefined) to.set(all[i], j = to.size); all[i] = j; } const keep = [...to.keys()], take = (a, s) => { const o = new Float32Array(keep.length * s); keep.forEach((i, j) => { for (let q = 0; q < s; q++) o[j * s + q] = a[i * s + q]; }); return o; };
    const m = { id, top, radius, full, ranges, index: keep.length < 65536 ? new Uint16Array(all) : all, position: take(w.P, 3), normal: take(w.N, 3), color: take(w.C, 3), tk: take(w.K, 4), td: take(paint, 3) }; postMessage(m, ['index', 'position', 'normal', 'color', 'tk', 'td'].map((q) => m[q].buffer));
  }
  close();
};
