// Four places along the course, each made of one of the musical floors: a stranded toy ship, a giant's garden, a land of knitting and a
// chocolate quarry. Every step on them plays the tune of that floor; jelly friends, an echo ball and berries live there.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as K from './candy.js';
import { FLOORS, pattern } from './floors.js';
import { line, measure, skin, topAt } from './ground.js';
import { curve, smooth, lerp } from './geo.js';

const { sin, cos, abs, hypot, PI, max, min, floor } = Math, TAU = PI * 2, V = (...a) => new THREE.Vector3(...a);
const cloth = {}; let first = null;
/** The same picture without colours of its own, so that every patch can have a clean one. */
const grey = (map) => { const { width: w, height: h } = map.image, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.drawImage(map.image, 0, 0); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); map.source = new THREE.TextureSource(c); map.needsUpdate = true; return map; };
/** The painted floor as a material that also takes vertex colours. All four share one program, and one more for dissolving. */
function fabric(tune) {
  if (cloth[tune]) return cloth[tune]; const map = tune === 'wool' ? grey(pattern(FLOORS.find((f) => f.tune === tune))) : pattern(FLOORS.find((f) => f.tune === tune)), make = (n) => { const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1 }); if (!first) first = [K.patch(m, {}), K.patch(new THREE.MeshStandardMaterial(), {}, true)]; m.onBeforeCompile = first[n].onBeforeCompile; m.customProgramCacheKey = first[n].customProgramCacheKey; return m; };
  return cloth[tune] = { solid: make(0), fade: make(1) };
}
/** Dresses a geometry for the painted material: `tint` a colour or f(x, y, z, colour); without its own uv (metres) the picture is laid on from the side it faces. */
function dress(geo, tint = 0xffffff, { at, rot, scale = 1, own = false, size = 1, turn = 0 } = {}) {
  const p = geo.attributes.position, n = geo.attributes.normal, C = new Float32Array(p.count * 3), Q = own ? null : new Float32Array(p.count * 2), k = new THREE.Color(), g = new THREE.BufferGeometry();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (typeof tint === 'function') { k.setRGB(1, 1, 1); tint(x, y, z, k); } else k.set(tint); C.set([k.r, k.g, k.b], i * 3);
    if (Q) { const a = abs(n.getX(i)), b = abs(n.getY(i)), c = abs(n.getZ(i)), [u, v] = b > .6 ? [x, -z] : a > c ? [z, y] : [x, y]; Q.set(turn ? [v / size, u / size] : [u / size, v / size], i * 2); }
  }
  g.setAttribute('position', p.clone()); g.setAttribute('normal', n.clone()); g.setAttribute('uv', Q ? new THREE.BufferAttribute(Q, 2) : geo.attributes.uv.clone()); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(geo.index ? [...geo.index.array] : Array.from({ length: p.count }, (_, i) => i));
  return K.move(g, at, rot, scale);
}
const tube = (pts, r, c, o = {}) => K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), o.closed), o.n || pts.length * 6, r, o.seg || 7, o.closed), c, o);
const ball = (r, c, at, o = {}, s = [1, 1, 1]) => K.part(new THREE.SphereGeometry(r, o.seg || 14, o.seg ? floor(o.seg * .7) : 10).scale(...s), c, { at, ...o });
/** Bends a geometry and gives it new soft normals. */
function shape(g, f) { const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
/** A sheet over a grid, f(i / nu, j / nv) -> [x, y, z], with uv in metres; `back` turns it over. */
function sheet(nu, nv, f, uv, back = false) {
  const P = [], U = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); U.push(...uv(i / nu, j / nv)); if (i && j) { const a = j * (nu + 1) + i, b = a - 1, c = a - nu - 1, d = c - 1; I.push(...(back ? [d, b, c, c, b, a] : [d, c, b, c, a, b])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/** What an island is built with. Everything is given as seen from its own middle, turned by `yaw`. */
function site(W, { x, z, yaw, tune, snd }) {
  const c = cos(yaw), n = sin(yaw), out = (u, v) => [x + u * c + v * n, z + v * c - u * n], back = (X, Z) => [(X - x) * c - (Z - z) * n, (X - x) * n + (Z - z) * c], painted = [], sweet = [], small = [], group = W.group;
  const s = {
    out, back, tune,
    solid(q) { q.snd ||= snd; q.tune = tune; W.solids.push(q); return q; },
    /** A box or a round platform; `high(u, v)`: its height from place to place. */
    box(u, v, hx, hz, top, h, turn = 0, o = {}) { const [X, Z] = out(u, v), { high, ...rest } = o; return s.solid({ x: X, z: Z, hx, hz, yaw: yaw + turn, top, h, ...rest, ...(high && { high: (a, b) => high(...back(a, b)) }) }); },
    disc(u, v, r, top, h, o = {}) { const [X, Z] = out(u, v); return s.solid({ x: X, z: Z, r, top, h, ...o }); },
    block(u, v, r, y0, y1) { const [X, Z] = out(u, v); W.blocks.push({ x: X, z: Z, r, y0, y1 }); },
    /** Ground with a drawn outline: collider and mesh. `high(u, v)` or a number. */
    area(pts, high, h, { rows = [[-.16, 0], [-.05, -.03], [.03, -.12], [.05, -.26]], cell = .3, tint, frill, plain = false, top, ...o } = {}) {
      const f = typeof high === 'function' ? high : () => high, m = measure(pts), M = { ...measure(pts.map(([u, v]) => out(u, v))) };
      let peak = top ?? -9; if (top === undefined) for (let a = -m.wide; a <= m.wide; a += .3) for (let b = -m.wide; b <= m.wide; b += .3) if (m.edge(m.x + a, m.z + b) > -.3) peak = max(peak, f(m.x + a, m.z + b));
      const q = s.solid({ ...M, top: peak + .001, h, ...(typeof high === 'function' && { high: (a, b) => f(...back(a, b)) }), ...o }), g = skin(m, f, rows, cell, frill); if (!plain) s.paint(dress(g, tint, { own: true })); return { solid: q, geo: g, rim: g.rim, edge: m.edge, high: f };
    },
    paint: (...g) => painted.push(...g), add: (...g) => { for (const q of g) sweet.push(K.settle(q, 1)); },
    /** One of the usual props, copied. */
    prop(geo, u, y, v, k = 1, turn = 0, tip = 0) { sweet.push(K.move(K.settle(geo.clone(), k), [u, y, v], [tip, turn, 0], k)); },
    /** Small things that throw no shadow. */
    strew(geo, u, y, v, k = 1, turn = 0, tip = 0) { small.push(K.move(K.settle(geo.clone(), k), [u, y, v], [tip, turn, 0], k)); },
    lamps(a, b, count) { sweet.push(K.settle(K.lights(a, b, count), 1)); },
    gem(u, y, v) { W.gem(...[out(u, v)].map(([a, b]) => [a, y, b])[0]); },
    friends(list) { const f = FLOORS.find((q) => q.tune === tune); list.forEach(([u, y, v, turn], i) => { const [X, Z] = out(u, v), j = W.friend(f.friends[i], X, y - .01, Z, yaw + turn, group); j.play = ['friend', tune, i]; j.solid.tune = tune; W.solids.push(j.solid); W.jellies.push(j); }); },
    home(kind, u, y, v) { const [X, Z] = out(u, v); W.balls[kind] = [X, y, Z]; },
    berry(i, u, y, v) { const [X, Z] = out(u, v); W.berries.push([i, X, y, Z]); },
    /** The highest of the given grounds at a place. */
    over: (list, u, v) => list.reduce((t, a) => (a.edge(u, v) > 0 ? max(t, a.high(u, v)) : t), -9),
    /** Grass that follows the ground: short blades everywhere, longer tufts where `ok(u, v)`. */
    lawn(list, r, ok) {
      const put = new THREE.Matrix4(), top = (X, Z) => s.over(list, ...back(X, Z)), inside = (X, Z) => { const [u, v] = back(X, Z); return list.some((a) => a.edge(u, v) > .12); };
      for (const m of [K.grass(x, 0, z, r, (X, Z) => !inside(X, Z)), ...K.tallGrass(x, 0, z, r, (X, Z) => inside(X, Z) && ok(...back(X, Z)))]) { for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, put); const e = put.elements; if (!e[0] && !e[10]) continue; e[13] = top(e[12], e[14]); m.setMatrixAt(i, put); } m.computeBoundingSphere(); group.add(m); }
    },
    done() {
      const M = fabric(tune), put = (list, m, fade, shade = true) => { if (!list.length) return; const o = new THREE.Mesh(K.merge(list), m); o.position.set(x, 0, z); o.rotation.y = yaw; o.castShadow = shade; o.receiveShadow = true; o.fade = fade; o.updateMatrix(); o.geometry.applyMatrix4(o.matrix); o.position.set(0, 0, 0); o.rotation.y = 0; group.add(o); W.near.push(o); };
      put(painted, M.solid, M.fade); put(sweet, K.candy, K.candyFade); put(small, K.candy, K.candyFade, false);
    },
  };
  return s;
}
/** Rock or anything else hanging below an outline: from the lowest line of its border down to a point, with noise. */
function below(rim, depth, { colours = [0x96626a, 0x5e3b58, 0xc4918f], rows = 9, spine = [0, 0], long = [0, 0], rough = 1, power = 1, o = 0 } = {}) {
  const [A, B, C] = colours.map(K.col), L = rim.length, P = [], I = [], top = rim.reduce((s, p) => s + p.y, 0) / L;
  for (let r = 0; r <= rows; r++) for (let i = 0; i < L; i++) {
    const p = rim[i], t = r / rows, step = floor(t * 5 + .8 * K.noise(p.x * .4 + o, 0, p.z * .4)) / 5, sh = (1 - lerp(t, max(0, step), .45)) ** power, k = max(.02, sh * (1 + rough * (.30 * K.noise(p.x * .55 + o, t * 5, p.z * .55) * smooth(-.05, .25, t) + .22 * (.35 - abs(K.noise(p.x * .9, t * 7 + o, p.z * .9))) * smooth(0, .12, t))));
    const q = max(-1, min(1, (p.x * long[0] + p.z * long[1]) / (hypot(...long) ** 2 || 1))), sx = spine[0] + long[0] * q * (1 - t * .7), sz = spine[1] + long[1] * q * (1 - t * .7); P.push(sx + (p.x - sx) * k, lerp(p.y, top, smooth(0, .3, t)) - t * depth, sz + (p.z - sz) * k);
  }
  for (let r = 0; r < rows; r++) for (let i = 0; i < L; i++) { const e = (i + 1) % L, a = r * L + i, b = r * L + e; I.push(a, b, a + L, b, b + L, a + L); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return K.part(g, (x, y, z, k) => { const m = K.noise(x * 1.3, y * 1.8, z * 1.3); k.copy(A).lerp(B, smooth(-.4, .6, m - ((y - top) / depth + .5) * .7)).lerp(C, smooth(.35, .7, K.noise(x * 2, y * 5, z * 2 + 9)) * .6); }, { rough: .95 });
}
/** Little flags on a string. */
function bunting(a, b, count, sag = .10) {
  const A = V(...a), B = V(...b), at = (t) => A.clone().lerp(B, t).add(V(0, -sin(t * PI) * A.distanceTo(B) * sag, 0)), C = [0xf0446e, 0xffc83a, 0x45b8e8, 0xfff1e0, 0x8ad05a, 0xa77be0], out = [tube([0, .25, .5, .75, 1].map((t) => at(t).toArray()), .014, 0xfff0dc, { n: 20, seg: 4 })];
  for (let i = 0; i < count; i++) { const p = at((i + .5) / count), q = at((i + 1) / count), d = Math.atan2(q.z - p.z, q.x - p.x); const g = new THREE.CylinderGeometry(.17, .17, .025, 3).rotateX(PI / 2).rotateZ(PI).scale(1, 1.25, 1).translate(0, -.13, 0); out.push(K.part(g, C[i % 6], { at: p.toArray(), rot: [.25 * sin(i * 2.3), -d, 0] })); } return out;
}

// ---------------------------------------------------------------- 1. the stranded ship

function ship(W, P) {
  const s = site(W, { x: 20.2, z: .2, yaw: .07, tune: 'wood', snd: 'wood' }), BOW = -6.6, STERN = 6.0, LEN = STERN - BOW, DECK = 1.4, HIGH = 2.3, FORE = 2.0;
  const beam = curve([[0, 1.72], [.15, 2.08], [.4, 2.38], [.62, 2.24], [.78, 1.72], [.9, .98], [.97, .40], [1, .06]]), rail = curve([[0, 3.15], [.20, 2.92], [.29, 2.05], [.45, 1.86], [.68, 1.92], [.77, 2.52], [.865, 2.70], [.93, 2.06], [1, 2.04]]), T = (v) => (STERN - v) / LEN, B = (v) => beam(T(v))[0], R = (v) => rail(T(v))[0];
  // The bank of golden sugar it ran up on, washed up higher along the hull
  const dune = (u, v) => .16 + .10 * sin(u * .9 + v * .5) + .07 * sin(v * 1.3 - u * .4) + .20 * smooth(1.6, .1, abs(u) - (v > BOW - 1 && v < STERN + 1 ? B(max(BOW, min(STERN, v))) : 0));
  const bank = line([[-6.5, 2.2], [-5.6, -.5], [-4.5, -3.1], [-3.0, -5.3], [-.7, -6.9], [1.6, -6.4], [3.9, -4.6], [4.3, -1.2], [5.3, 2.0], [4.1, 5.2], [2.2, 7.4], [-1.2, 7.2], [-3.4, 6.6], [-5.6, 5.0]], 110);
  { const { solid, geo, rim } = s.area(bank, dune, 1.5, { plain: true, snd: 'grass', rows: [[-.3, 0], [-.1, -.03], [.05, -.14], [.02, -.34], [-.14, -.55]] });
    const A = K.col(0xe9bf7c), D = K.col(0xc98f52), Q = K.col(0xf6dca4); s.add(K.part(geo, (x, y, z, k) => { const w = .5 + .5 * sin((x * .6 + z) * 5 + 1.6 * sin(x * 1.1 - z * .5)), h = smooth(.55, -.1, abs(x) - (z > BOW && z < STERN ? B(z) : 0)); k.copy(A).lerp(Q, w * .4 * smooth(-.15, .1, y)).lerp(D, .55 * h + .5 * smooth(0, -.4, y)); }, { fuzz: .35, glitter: .22, rough: 1 }));
    for (const r of rim) s.add(below(r, 6.6, { colours: [0xa9705f, 0x6b4356, 0xd8a684], long: [0, 3.6], o: 3 })); void solid; }
  // Hull: planks along the ship, a painted band below the rail
  const RED = [1.28, .42, .52], CREAM = [1.25, 1.35, 1.5], TEAL = [.42, .98, 1.12];
  for (const q of [-1, 1]) {
    const side = (o) => sheet(46, 12, (a, b) => { const v = STERN - a * LEN, w = B(v), y = lerp(-.75, R(v), b), f = lerp(.30, 1, smooth(0, .62, b)) - .07 * smooth(.7, 1, b); return [q * max(.02, w * f - o), y, v + (a > .93 ? (a - .93) * 7 * (b - .5) * -.9 : 0)]; }, (a, b) => [a * LEN / 1.55, b * 2.9 / 1.55], q < 0);
    s.paint(dress(side(0), (x, y, z, k) => { const h = R(z) - y; if (h < .17) k.setRGB(...CREAM); else if (h < .62) k.setRGB(...RED); else if (h < .74) k.setRGB(...CREAM); else k.setRGB(1, .93, .88).multiplyScalar(.72 + .28 * smooth(.1, .8, y)); }, { own: true }));
    s.paint(dress(sheet(46, 2, (a, b) => { const v = STERN - a * LEN; return [q * max(.02, B(v) * .93 - .12), lerp(R(v) - .75, R(v), b), v]; }, (a, b) => [a * LEN / 1.55, b * .5], q > 0), 0xffe6d0, { own: true }));
    const cap = Array.from({ length: 24 }, (_, i) => { const v = STERN - i / 23 * LEN; return [q * max(.03, B(v) * .965 - .05), R(v) + .02, v - (i > 21 ? (i - 21) * .10 : 0)]; }), open = (v) => q < 0 && v > .85 && v < 2.45; // the way in
    for (const part of q < 0 ? [cap.filter((p) => p[2] >= 2.45), cap.filter((p) => p[2] <= .85)] : [cap]) s.add(tube(part, .085, 0xffe9c9, { n: 60, seg: 8, rough: .8 }));
    for (let v = 5.4; v > -5.3; v -= .62) if (!open(v)) { const w = B(v) - .02, a = Math.atan2(B(v + .1) - B(v - .1), .2) * q; s.add(K.part(new THREE.BoxGeometry(.09, .42, .10), 0xb8794a, { at: [q * (w * .945), R(v) - .22, v], rot: [0, a, 0] })); }
    for (const v of [4.75, 3.95, -1.0, -2.2, 0]) { if (v === 0 && q < 0) continue; const w = B(v) * .985, a = q * PI / 2; s.add(K.part(new THREE.TorusGeometry(.20, .055, 8, 20), 0xffc94a, { at: [q * (w + .01), v > 3 ? 2.02 : .92, v], rot: [0, a, 0], rough: .7 }), K.part(new THREE.SphereGeometry(.19, 16, 8).scale(1, 1, .5), v > 3 ? 0xffd884 : 0x7ac8ee, { at: [q * (w - .01), v > 3 ? 2.02 : .92, v], rot: [0, a, 0], glow: v > 3 ? .75 : .15 })); }
    // Rails as walls: short straight pieces along the curve
    for (let v = 5.7; v > -5.9; v -= .6) { if (open(v) || open(v - .3) || R(v - .3) < FORE + .3) continue; const m = v - .3, w = B(m) * .95 - .06, a = Math.atan2(B(v - .6) - B(v), -.6); s.box(q * w, m, .10, .34, R(m) + .06, .9, q * a); }
  }
  // Transom with lit windows, rudder that broke off
  s.paint(dress(new THREE.BoxGeometry(3.36, 3.0, .16, 6, 6, 1).translate(0, 1.55, STERN + .02), (x, y, z, k) => { if (y > 2.6) k.setRGB(...CREAM); else if (y > 2.32) k.setRGB(...RED); else k.setRGB(1, .93, .88).multiplyScalar(.85); }, { size: 1.55 })); s.box(0, STERN, 1.8, .12, 3.05, 3.0);
  s.add(tube([[-1.72, 3.12, STERN], [-.9, 3.34, STERN + .04], [0, 3.42, STERN + .05], [.9, 3.34, STERN + .04], [1.72, 3.12, STERN]], .10, 0xffe9c9, { rough: .8 }));
  for (const u of [-1.0, 0, 1.0]) s.add(K.part(new THREE.BoxGeometry(.62, .72, .06), 0xffcf74, { at: [u, 1.75, STERN + .10], glow: .7 }), ...[[0, .38, .74, .08], [0, -.38, .74, .08]].map(([a, b, w, h]) => K.part(new THREE.BoxGeometry(w, h, .12), 0xfff0dc, { at: [u + a, 1.75 + b, STERN + .12] })), ...[-.35, 0, .35].map((a) => K.part(new THREE.BoxGeometry(a ? .08 : .05, .74, .12), 0xfff0dc, { at: [u + a, 1.75, STERN + .12] })), K.part(new THREE.BoxGeometry(.62, .05, .12), 0xfff0dc, { at: [u, 1.75, STERN + .12] }));
  s.paint(dress(new THREE.BoxGeometry(.14, 1.9, .85), 0xd9a58a, { at: [.1, .75, STERN + .42], rot: [.10, .35, .05], size: 1.4 }));
  // Decks
  const deck = (v0, v1, y, h) => { const pts = []; for (let i = 0; i <= 14; i++) { const v = lerp(v0, v1, i / 14); pts.push([B(v) * .93 - .1, v]); } for (let i = 14; i >= 0; i--) { const v = lerp(v0, v1, i / 14); pts.push([-B(v) * .93 + .1, v]); } const m = measure(pts.map(([u, v]) => s.out(u, v))); s.solid({ ...m, top: y, h }); s.paint(dress(sheet(8, 16, (a, b) => { const v = lerp(v0, v1, b), w = B(v) * .94; return [(a * 2 - 1) * w, y, v]; }, (a, b) => [lerp(v0, v1, b) / 1.3, (a * 2 - 1) * 2.2 / 1.3], v1 > v0), (x, yy, z, k) => k.setScalar(1.08 - .30 * smooth(.45, 0, B(z) * .93 - abs(x))), { own: true })); };
  deck(3.35, STERN, HIGH, 2.6); deck(-3.4, 3.4, DECK, 1.7); deck(-6.35, -3.4, FORE, 2.2);
  const wall = (v, y0, y1, face) => { const w = B(v) * .93; s.paint(dress(new THREE.BoxGeometry(w * 2, y1 - y0, .10).translate(0, (y0 + y1) / 2, v), 0xf2c9a8, { size: 1.55, turn: 1 })); s.add(K.part(new THREE.BoxGeometry(w * 2, .09, .2), 0xffe9c9, { at: [0, y1 - .02, v + face * .02] })); };
  wall(3.35, DECK, HIGH, -1); wall(-3.4, DECK, FORE, 1);
  const stair = (u, v, w, top) => { s.paint(dress(new RoundedBoxGeometry(w * 2, top - DECK, .5, 2, .04), 0xffe2c6, { at: [u, (top + DECK) / 2, v], size: 1.3 })); s.box(u, v, w, .25, top, top - DECK); };
  stair(0, 3.08, .85, 2.0); stair(0, 2.58, .85, 1.7); stair(0, -3.13, .85, 1.7);
  for (const u of [-1.35, 1.35]) s.add(K.part(new THREE.TorusGeometry(.17, .045, 8, 18), 0xffc94a, { at: [u, 1.73, -3.33], rough: .7 }), K.part(new THREE.CircleGeometry(.16, 16), 0xffd884, { at: [u, 1.73, -3.32], glow: .7 }));
  // Bowsprit: a broad pole one can walk out on, and a lollipop as figurehead
  s.paint(dress(shape(new THREE.CylinderGeometry(.34, .42, 3.9, 14, 6).rotateX(-PI / 2), (p) => { p.y = min(p.y, .16); }), 0xffe2c6, { at: [0, 2.17, -7.5], rot: [.12, 0, 0], size: 1.55, turn: 1 })); s.box(0, -7.6, .46, 1.95, 2.65, .4, 0, { high: (u, v) => 2.33 - (v + 7.5) * .12 });
  for (const v of [-6.4, -7.6, -8.8]) s.add(K.part(new THREE.TorusGeometry(.40, .05, 6, 18).scale(1, .82, 1), 0xfff0dc, { at: [0, 2.03 - (v + 7.5) * .12, v], rot: [.12, 0, 0] })); s.prop(P.pops[0], 0, .85, -7.0, 1.35, 0, -.55);
  // Gangway
  { const a = -5.35, b = -2.12, h = (u) => lerp(.22, DECK + .03, min(1, max(0, (u - a) / (b - a)))); s.box((a + b) / 2, 1.65, (b - a) / 2 + .1, .74, DECK + .03, .25, 0, { high: h }); const tip = Math.atan2(DECK - .19, b - a), l = hypot(b - a, DECK - .19); s.paint(dress(new RoundedBoxGeometry(l + .2, .10, 1.42, 2, .03), 0xffe9d6, { at: [(a + b) / 2, h((a + b) / 2) - .05, 1.65], rot: [0, 0, tip], size: 1.3 })); for (let i = 1; i < 8; i++) { const u = lerp(a, b, i / 8); s.add(K.part(new THREE.BoxGeometry(.09, .05, 1.42), 0xb8794a, { at: [u, h(u) + .02, 1.65], rot: [0, 0, tip] })); } }
  // Mast, crow's nest and a patched sail
  s.add(K.part(new THREE.CapsuleGeometry(.17, 7.6, 5, 16, 46), 0xe8304a, { rough: .85, phase: (x, y, z) => Math.atan2(z, x) + y / .2, at: [0, 5.1, .3], rot: [0, 0, -.04] }), K.part(new THREE.TorusGeometry(.34, .10, 8, 20).rotateX(PI / 2), 0xffc94a, { at: [0, DECK + .06, .3], rough: .8 })); s.block(0, .3, .2, DECK - .2, 8);
  s.paint(dress(new THREE.CylinderGeometry(.62, .46, .55, 16, 2, true), 0xffd9b8, { at: [.14, 8.0, .3], size: 1.2 }), dress(new THREE.CylinderGeometry(.44, .5, .55, 16, 2, true).scale(-1, 1, 1), 0xb98a6a, { at: [.14, 8.0, .3], size: 1.2 }), dress(new THREE.CylinderGeometry(.46, .46, .06, 16), 0xffd9b8, { at: [.14, 7.75, .3], size: 1.2 })); s.add(K.part(new THREE.TorusGeometry(.62, .06, 8, 24).rotateX(PI / 2), 0xf0446e, { at: [.14, 8.28, .3] }));
  s.add(K.part(new THREE.CapsuleGeometry(.09, 3.9, 4, 10).rotateZ(PI / 2), 0xb8794a, { at: [.08, 7.2, .1], rot: [0, 0, .08] }));
  { const g = shape(new THREE.BoxGeometry(3.5, 2.15, .07, 28, 12, 1), (p) => { const u = p.x / 1.75, t = .5 - p.y / 2.15; p.x *= 1 - .10 * t; p.z -= .62 * sin(t * PI * .8) * (1 - .5 * u * u); p.y += .09 * u - .16 * t * (u * u) + t ** 6 * (.16 * sin(p.x * 7) + .42 * smooth(.35, 1, u)); }); s.add(K.part(g, 0xff7fa6, { rough: 1, fuzz: .5, phase: (x) => x * 5.4, at: [.08, 6.08, -.02] })); }
  s.add(K.part(new THREE.BoxGeometry(.55, .5, .03), 0x6fc8ee, { at: [-.72, 6.0, -.52], rot: [.1, .18, .2] }), K.part(new THREE.BoxGeometry(.5, .48, .03), 0x6fc8ee, { at: [-.72, 5.95, -.40], rot: [.05, 0, .2] }));
  s.add(...bunting([.14, 8.9, .3], [0, 3.2, STERN], 13), ...bunting([.14, 8.9, .3], [0, 3.0, -8.9], 15)); s.lamps([.1, 7.3, .3], [-1.75, 3.15, 5.7], 12); s.lamps([.1, 7.3, .3], [1.75, 3.15, 5.7], 12); for (const q of [-1, 1]) { s.lamps([q * 2.45, 2.1, q < 0 ? .7 : 2.7], [q * 1.75, 2.85, -3.9], 9); s.lamps([q * 1.75, 2.85, -3.9], [0, 3.0, -8.9], 9); }
  { const g = shape(new THREE.BoxGeometry(.9, .5, .03, 10, 3, 1).translate(.45, 0, 0), (p) => { p.y *= 1 - p.x * .55; p.z += .12 * sin(p.x * 6); }); s.add(K.part(g, 0xffc83a, { at: [.0, 9.15, .3], rough: 1 }), ball(.12, 0xf0446e, [-.02, 9.42, .3])); }
  // Cargo
  const crate = (u, y, v, k, turn) => { s.paint(dress(new RoundedBoxGeometry(k, k, k, 2, .035), 0xffd6ae, { at: [u, y + k / 2, v], rot: [0, turn, 0], size: 1.1 })); const e = k * .5; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(K.part(new THREE.BoxGeometry(.09, k + .03, .09), 0xb8794a, { at: [u + (a * cos(turn) + b * sin(turn)) * (e - .02), y + e, v + (b * cos(turn) - a * sin(turn)) * (e - .02)], rot: [0, turn, 0] })); s.box(u, v, e, e, y + k, k, turn); };
  const barrel = (u, y, v, r, h, c = 0xffc9a0) => { s.paint(dress(shape(new THREE.CylinderGeometry(r, r, h, 20, 6), (p) => { const t = p.y / h * 2, w = 1 + .16 * (1 - t * t) - .12; p.x *= w; p.z *= w; }), c, { at: [u, y + h / 2, v], size: 1.1, turn: 1 })); for (const t of [-.62, .62]) s.add(K.part(new THREE.TorusGeometry(r * (1 + .16 * (1 - t * t) - .11), .028, 6, 22).rotateX(PI / 2), 0x6b5a78, { at: [u, y + h / 2 + t * h / 2, v] })); s.disc(u, v, r * .98, y + h, h); };
  const D = dune; crate(-4.5, D(-4.5, 4.55) - .04, 4.55, .72, .35); crate(-3.55, D(-3.55, 5.35) - .02, 5.35, 1.18, -.2); barrel(-5.35, D(-5.35, 3.85) - .05, 3.85, .36, .62); crate(1.45, HIGH, 4.9, .62, .25); barrel(-1.25, DECK, -2.55, .33, .7); s.berry(0, 1.45, HIGH + .62, 4.9); s.berry(1, -3.55, D(-3.55, 5.35) + 1.16, 5.35);
  // Anchor in the sugar, with its rope over the side; a spyglass and the wheel
  { const M = 0x7d6a92, X = -4.4, Z = -1.4, Y = D(X, Z); s.add(tube([[X, Y + 1.25, Z], [X + .1, Y + .1, Z + .1]], .075, M, { n: 4 }), tube([[X - .62, Y + .55, Z - .1], [X - .4, Y + .16, Z], [X + .1, Y - .02, Z + .1], [X + .55, Y + .22, Z + .15], [X + .75, Y + .62, Z + .1]], .085, M), K.part(new THREE.TorusGeometry(.17, .05, 8, 16), M, { at: [X, Y + 1.42, Z] }), tube([[X - .38, Y + 1.05, Z], [X + .38, Y + 1.08, Z]], .06, 0xb8794a, { n: 3 }), tube([[X, Y + 1.5, Z], [X + .6, Y + 1.2, Z - .3], [X + 1.5, Y + 1.0, Z - .5], [-B(-2) * .98, 1.95, -2.1]], .035, 0xfff0dc)); s.block(X, Z, .3, Y - .1, Y + 1.4); }
  { const y = HIGH + .72, z = 3.75; s.add(K.part(new THREE.TorusGeometry(.36, .045, 8, 24), 0xb8794a, { at: [-1.1, y, z] }), ...[0, 1, 2, 3].map((i) => K.part(new THREE.CylinderGeometry(.028, .028, 1.0, 6), 0x9a5f38, { at: [-1.1, y, z], rot: [0, 0, i * PI / 4] })), ball(.08, 0xffc94a, [-1.1, y, z + .02]), K.part(new THREE.BoxGeometry(.16, .7, .16), 0x9a5f38, { at: [-1.1, HIGH + .33, z + .1] })); s.block(-1.1, z, .22, HIGH, HIGH + 1); }
  // Candy floss like surf along the shore
  for (const [u, y, v, k, i] of [[4.9, -.25, 4.4, 1.5, 0], [5.4, -.35, 2.0, 1.15, 1], [4.6, -.2, -1.6, 1.3, 3], [4.1, -.25, -4.4, 1.55, 0], [2.4, -.35, -6.6, 1.0, 1], [2.6, -.3, 7.2, 1.35, 1], [-.4, -.4, 7.6, 1.1, 0], [-2.6, -.35, 7.1, .95, 3], [-3.6, -.3, -4.9, 1.25, 0], [-4.9, -.35, -3.0, .9, 1], [-5.7, -.4, 5.6, .85, 0], [-1.6, -.45, -6.8, .9, 3]]) { s.prop(P.wisps[i], u, y, v, k, u * 3 + v); s.block(u, v, k * .62, y - .5, y + k * .7); }
  s.prop(P.small.orange, 2.75, D(2.9, 5.6) - .02, 5.6, .55, 1); s.prop(P.small.pink, -5.5, D(-5.5, 1.0) - .02, .35, .5, 2); s.prop(P.small.blue, 3.2, D(3.3, 3.0), 3.1, .42, 0);
  s.friends([[-1.15, DECK, -1.55, .25], [0, DECK, -1.95, 0], [1.15, DECK, -1.55, -.25]]); s.home('bear', 1.15, DECK, 1.1);
  s.gem(-3.7, .85, 1.65); s.gem(0, HIGH, 5.0); s.gem(0, FORE, -4.8); s.gem(0, 2.45, -8.6); s.gem(-4.6, .3, -3.0 + .9);
  s.done();
}

// ---------------------------------------------------------------- 2. the giant's garden

/** A big leaf from the stalk (z = 0) to its tip (z = l), hollowed a little, with ribs. */
function leaf(l, w, c = 0x5fae3c, bow = .12) {
  const A = K.col(c), B = A.clone().multiplyScalar(.55), D = K.col(0xd4ea8c), wide = (t) => w / 2 * sin(PI * min(1, t * .94 + .05)) ** .62 * (1 - .25 * t), both = [1, -1].map((q) => {
    const g = sheet(12, 18, (a, b) => { const e = a * 2 - 1, u = e * wide(b) * (1 + .03 * sin(b * 40)); return [u, bow * e * e * w - .10 * b * b * l * .5 + .03 * sin(b * 22 + abs(e) * 5) * abs(e) - (q < 0 ? .045 : 0), b * l]; }, (a, b) => [a, b], q < 0);
    return K.part(g, (x, y, z, k) => { const t = z / l, e = abs(x) / max(.02, wide(t)), rib = smooth(.07, .0, abs(x) / w * 2), vein = smooth(.80, 1, cos((t * 9 - e * 1.6) * TAU)) * (1 - rib) * .5; k.copy(A).lerp(B, .5 * smooth(.6, 1, e) + (q < 0 ? .5 : 0)).lerp(D, .75 * rib + vein * .55); }, { fuzz: .3, rough: 1 });
  }); return K.merge(both);
}
/** A flower as tall as a tree: the stalk along `pts`, its open face towards `face` [turn, tip]. */
function bloom(pts, r, c, petals, [turn, tip], heart = 0xffb52e) {
  const out = [tube(pts, r * .085, 0x5b9a3a, { n: 26, seg: 9 })], end = pts.at(-1), A = K.col(c), B = A.clone().multiplyScalar(.62), H = A.clone().lerp(K.col(0xffffff), .35);
  for (const [n, k, y] of [[petals, 1, 0], [petals, .72, .06]]) for (let i = 0; i < n; i++) {
    const g = K.merge([1, -1].map((q) => K.part(sheet(7, 9, (a, b) => { const e = a * 2 - 1, w = r * .46 * k * sin(PI * min(1, b * .80 + .13)) ** .7; return [e * w, r * (.16 * b - .34 * b * b * (y ? .4 : 1) + .08 * e * e + .11 * e * b) + (q < 0 ? -.03 : 0), r * k * (.16 + .84 * b)]; }, (a, b) => [a, b], q < 0), (x, yy, z, m) => { const t = z / (r * k); m.copy(B).lerp(A, smooth(.12, .55, t)).lerp(H, .6 * smooth(.6, 1, t)); }, { fuzz: .35, rough: 1, glow: .05 })));
    out.push(K.move(K.move(g, [0, y * r, 0], [0, (i + (y ? .5 : 0)) / n * TAU, 0]), end, [tip, turn, 0]));
  }
  out.push(K.move(ball(r * .30, (x, y, z, k) => k.set(heart).multiplyScalar(.8 + .35 * K.noise(x * 14 / r, y * 14 / r, z * 14 / r)), [0, .10 * r, 0], { fuzz: .6, rough: 1, seg: 20 }, [1, .55, 1]), end, [tip, turn, 0])); return K.merge(out);
}
/** A brook over the grounds in `list`: along the points, down every step, and over the last edge for `fall` metres. Seen from the middle of the island. */
function brook(s, list, pts, half, fall = 3.2, thick = .015) {
  const path = new THREE.CatmullRomCurve3(pts.map(([u, v]) => V(u, 0, v))), L = path.getLength(), n = Math.round(L / .11), m = 8, P = [], Q = [], I = []; let far = 0, low = 9, last = null;
  const row = (b) => { for (let j = 1; j <= m; j++) { const a = b + j; I.push(a - m - 2, a - m - 1, a - 1, a - m - 1, a, a - 1); } }, rim = (e) => .05 * smooth(.80, .92, abs(e)) * (1 - smooth(.95, 1, abs(e))) + thick * (1 - e ** 4);
  for (let i = 0; i <= n; i++) {
    const p = path.getPointAt(i / n), t = path.getTangentAt(i / n), y = s.over(list, p.x, p.z); if (y > -5) low = min(low, y); far += last === null ? 0 : hypot(L / n, low - last); last = low;
    for (let j = 0; j <= m; j++) { const e = j / m * 2 - 1, u = p.x - t.z * e * half, v = p.z + t.x * e * half, h = s.over(list, u, v); P.push(u, min(low + .15, h > -5 ? h : low) + .012 + rim(e), v); Q.push(e, far); } if (i) row(i * (m + 1));
  }
  const end = P.slice(-3 * (m + 1)), T = path.getTangentAt(1), steps = Math.round(fall / .32); for (let i = 1; i <= steps; i++) { far += .32; const b = P.length / 3; for (let j = 0; j <= m; j++) { const o = .20 * sin(min(1, i / 3) * PI / 2) + .02 * i, e = j / m * 2 - 1, thin = thick > .03 ? 1 - .8 * smooth(.3, 1, i / steps) : 1; P.push(lerp(end[12], end[j * 3], thin) + T.x * (o + rim(e)), lerp(end[13], end[j * 3 + 1], thin) - .32 * i + .16 * (i < 2), lerp(end[14], end[j * 3 + 2], thin) + T.z * (o + rim(e))); Q.push(e, far); } row(b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('st', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(4) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); }
  const at = path.getSpacedPoints(60); return { geo: g, covers: (u, v, d = 0) => at.some((p) => hypot(p.x - u, p.z - v) < half + d) };
}

function garden(W, P) {
  const s = site(W, { x: 20.5, z: -17.6, yaw: 0, tune: 'meadow', snd: 'grass' });
  const lip = [[-.18, 0], [-.04, -.04], [.05, -.15], [.04, -.32], [-.07, -.46]], shag = (b, t) => [0, -t * t * (.10 + .10 * sin(b.far * 5.3) + .07 * sin(b.far * 12.1))];
  const base = (u, v) => 1.5 + .11 * sin(u * .7 + v * .4) + .09 * sin(v * .9 - u * .3) - .32 * smooth(-3.4, -7, v) + .14 * smooth(5, 7.4, v), mid = (u, v) => 2.18 + .10 * sin(v * .8 + u * .6), top = (u, v) => 3.0 + .08 * sin(v + u * .7);
  const up = s.area(line([[3.0, 2.7], [4.6, 3.2], [5.3, 1.6], [4.7, -.6], [5.4, -3.0], [4.4, -4.7], [3.0, -4.1], [3.2, -2.3], [3.6, -.8], [2.5, .8]], 70), top, 1.2, { rows: lip, frill: shag }), foot = (a, u, v) => 1 - .42 * smooth(.62, 0, -a.edge(u, v));
  const half = s.area(line([[1.0, 4.7], [3.2, 5.4], [5.4, 4.4], [5.9, 1.8], [5.2, -.4], [6.0, -3.2], [4.8, -5.5], [2.4, -5.3], [1.4, -3.2], [2.3, -1.4], [1.5, .4], [.3, 2.4]], 90), mid, 1.1, { rows: lip, frill: shag, tint: (x, y, z, k) => k.setScalar(foot(up, x, z)) });
  const all = s.area(line([[-1.2, 7.6], [1.4, 6.5], [3.4, 7.0], [5.7, 5.4], [6.6, 2.4], [5.7, -.5], [6.7, -3.5], [5.1, -6.3], [2.4, -6.5], [-.2, -7.2], [-2.8, -6.9], [-4.4, -4.9], [-3.8, -2.6], [-5.4, -.8], [-5.9, 2.0], [-4.3, 4.0], [-3.4, 6.3]], 130), base, 1.6, { rows: lip, frill: shag, tint: (x, y, z, k) => k.setScalar(foot(half, x, z)) }), G = [all, half, up];
  for (const a of [up, half]) for (const q of a.rim) s.add(below(q, .75, { rows: 4, power: 0, rough: .10, spine: [a === up ? 4 : 3.4, -.4], colours: [0x9c6a5c, 0x75485a, 0xc99a86], o: 5 }));
  for (const q of all.rim) s.add(below(q, 7.4, { long: [0, 3.2], o: 21 }));
  const { geo: flow, covers: wet } = brook(s, G, [[4.3, -2.9], [3.6, -2.7], [2.7, -2.6], [1.7, -2.45], [.6, -2.0], [-.7, -2.5], [-2.1, -2.0], [-3.3, -1.3], [-4.6, -1.35], [-5.42, -1.2]], .42); { const o = new THREE.Mesh(flow, K.water); o.position.set(20.5, 0, -17.6); o.receiveShadow = true; W.group.add(o); }
  // Pebbles along the brook and a spring under a stone
  for (let i = 0; i < 26; i++) { const t = i / 26, q = i % 2 ? 1 : -1, u = lerp(1.4, -4.9, t), v = [-2.4, -2.0, -2.45, -2.1, -1.4, -1.32, -1.2][floor(t * 6)] + q * (.60 + .1 * sin(i * 7)); if (all.edge(u, v) > .2) s.strew(K.part(new THREE.SphereGeometry(1, 8, 6).scale(1, .6, .8), [0xe8c4d4, 0xc9b3e0, 0xf3dfc2][i % 3]), u, s.over(G, u, v), v, .07 + .06 * abs(sin(i * 3)), i); }
  s.prop(P.choc[1], 4.75, 2.9, -3.1, .8, 1); s.block(4.75, -3.1, .45, 2.8, 3.8);
  // Leaves as steps up the terraces: each on its own stalk
  const step = (u, v, y, turn, l = 1.75, w = 1.55, c) => { const g = s.over(G, u, v), a = l * .5; s.add(K.move(leaf(l, w, c), [u - sin(turn) * a, y - .03, v - cos(turn) * a], [0, turn, 0]), tube([[u - sin(turn) * a, y - .05, v - cos(turn) * a], [u - sin(turn) * (a + .25), y - .12, v - cos(turn) * (a + .25)], [u - sin(turn) * (a + .30), g - .1, v - cos(turn) * (a + .30)]], .06, 0x5b9a3a)); s.disc(u, v, w * .46, y, .22); };
  step(-.05, 1.35, 1.93, 1.9, 1.7, 1.5); step(.95, -4.35, 1.80, 1.2, 1.7, 1.5, 0x4c9a4a); step(1.85, 2.0, 2.58, 1.35, 1.6, 1.4, 0x74b83e); step(2.55, -1.15, 2.60, 1.7, 1.5, 1.3);
  // A hollow log to walk through, moss on its back
  { const U = -2.95, Z = 1.35, l = 3.5, y = base(U, Z) + .62, R = (a, t, k) => k * (1 + .05 * sin(a * 5 + t * 3) + .035 * sin(a * 11)) * (1 + .06 * cos(t * PI)), bark = [K.col(0x8a5a45), K.col(0x5e3b3a), K.col(0xc08a68)];
    const pipe = (k, back) => sheet(44, 12, (a, b) => { const t = a * TAU, r = R(t, b, k), e = .16 * sin(t * 4) * (b < .04 || b > .96 ? 1 : 0); return [U + sin(t) * r, y + cos(t) * r, Z + (b - .5) * l + e]; }, (a, b) => [a, b], back);
    s.add(K.part(pipe(1.42, true), (x, yy, z, k) => { const a = Math.atan2(x - U, yy - y), n = .5 + .5 * sin(a * 22 + 2 * sin(z * 2)); k.copy(bark[0]).lerp(bark[1], .7 * n).lerp(bark[2], .3 * (1 - n)); }, { rough: 1 }), K.part(pipe(1.20, false), (x, yy, z, k) => k.set(0xd9a878).multiplyScalar(.78 + .16 * sin(Math.atan2(x - U, yy - y) * 9)), { rough: 1, glow: .06 }));
    for (const q of [-1, 1]) s.add(K.part(sheet(44, 3, (a, b) => { const t = a * TAU, r = lerp(R(t, q > 0 ? 1 : 0, 1.20), R(t, q > 0 ? 1 : 0, 1.42), b); return [U + sin(t) * r, y + cos(t) * r, Z + q * l * .5 + .16 * sin(t * 4)]; }, (a, b) => [a, b], q < 0), (x, yy, z, k) => { const d = hypot(x - U, yy - y); k.set(0xf0cc98).multiplyScalar(.86 + .16 * sin(d * 60)); }, { rough: 1 }));
    s.paint(dress(sheet(20, 14, (a, b) => { const e = a * 2 - 1, f = b * 2 - 1, t = e * (.75 + .12 * sin(b * 9)), r = R(t, b, 1.42) + .07 * (1 - e * e) * (1 - f * f) ** .5 - .02; return [U + sin(t) * r, y + cos(t) * r, Z + f * (l * .44 + .15 * sin(a * 8))]; }, (a, b) => [a * 2.2, b * l], true), 0xf2ffe0, { own: true }));
    s.add(K.move(K.part(new THREE.CylinderGeometry(.20, .30, .6, 12), 0x8a5a45), [U - 1.45, y + .75, Z - .5], [0, 0, .95])); s.prop(P.small.red, U - .7, y + 1.2, Z + .7, .55, 0); s.prop(P.small.orange, U + .55, y + 1.27, Z - .9, .42, 0); s.prop(P.small.peach, U + 1.35, y - .1, Z + 1.75, .8, 0);
    for (const q of [-1, 1]) s.box(U + q * 1.32, Z, .14, l / 2, y + .95, 1.7); s.box(U, Z, .75, l / 2, y + 1.42, .22); s.berry(3, U, base(U, Z), Z - .4); }
  // Flowers for a giant, one of them low enough to stand in
  s.add(bloom([[4.1, 2.9, 2.0], [4.1, 3.2, 1.95], [4.08, 3.42, 1.9]], 1.25, 0xff8fbe, 8, [0, 0])); s.disc(4.08, 1.9, .80, 3.52, .5); s.berry(2, 4.08, 3.5, 1.9);
  s.add(bloom([[5.7, 2.2, 3.6], [5.9, 3.8, 3.5], [5.4, 5.3, 3.5]], 1.15, 0x7a8cff, 7, [-.5, .95])); s.add(bloom([[-4.7, 1.4, -.1 + 3.0], [-5.0, 3.1, 2.9], [-4.5, 4.7, 3.0]], 1.2, 0xffb03a, 9, [.45, .95], 0xc7602c)); s.add(bloom([[5.4, 2.9, -4.0], [5.7, 4.6, -4.2], [5.2, 6.3, -4.0]], 1.35, 0xff7a8e, 8, [-.3, .85])); s.add(bloom([[-3.7, 1.2, -5.0], [-4.0, 2.4, -5.0], [-3.7, 3.4, -4.9]], .85, 0xc58bff, 7, [.4, .9]));
  for (const [u, v, r] of [[5.7, 3.6, .14], [-4.7, 2.9, .14], [5.4, -4.0, .16], [-3.7, -5.0, .12]]) s.block(u, v, r, 0, 6);
  for (const [u, v, turn, l, c] of [[5.2, 3.4, -2.2, 1.7, 0x5fae3c], [-4.6, 3.3, .6, 1.5, 0x4c9a4a], [-3.6, -4.7, 1.0, 1.3, 0x74b83e], [5.1, -4.4, -1.6, 1.6, 0x4c9a4a]]) s.add(K.move(leaf(l, l * .55, c, .2), [u, s.over(G, u, v) + .25, v], [-.55, turn, 0]));
  // What the giant left: a watering can and a trowel
  { const y = mid(3.4, 4.2) - .03, C = [0x45b0d8, 0x2f86b4], at = [3.2, y, 4.35], can = [K.part(new THREE.CylinderGeometry(.58, .66, 1.05, 28, 1), C[0], { at: [0, .52, 0], rough: .95 }), K.part(new THREE.TorusGeometry(.60, .055, 8, 28).rotateX(PI / 2), C[1], { at: [0, 1.05, 0] }), K.part(new THREE.TorusGeometry(.67, .06, 8, 28).rotateX(PI / 2), C[1], { at: [0, .06, 0] }), K.part(new THREE.CircleGeometry(.57, 24).rotateX(-PI / 2), 0x23607f, { at: [0, .98, 0] }), tube([[-.55, .35, 0], [-.95, .62, 0], [-1.25, 1.10, 0]], .11, C[0]), K.part(new THREE.CylinderGeometry(.26, .13, .2, 18), 0xffd23f, { at: [-1.31, 1.20, 0], rot: [0, 0, .55] }), tube([[.55, .95, 0], [1.0, 1.05, 0], [1.05, .55, 0], [.62, .28, 0]], .07, C[1], { n: 20 }), tube([[-.45, 1.05, 0], [-.2, 1.5, 0], [.3, 1.5, 0], [.5, 1.05, 0]], .06, C[1], { n: 18 })]; for (let i = 0; i < 7; i++) can.push(ball(.10, 0xfff3e4, [sin(i * .9) * .635, .55 + .18 * (i % 2), cos(i * .9) * .635], {}, [1, 1, .4])); s.add(K.move(K.merge(can), at, [0, .5, 0])); s.block(3.2, 4.35, .6, y, y + 1.2); }
  s.add(K.move(K.merge([K.part(shape(new THREE.BoxGeometry(.62, 1.1, .06, 8, 10, 1), (p) => { p.x *= sin(PI * min(1, (p.y + .62) / 1.24 * .75 + .22)) ** .6; p.z += .25 * p.x * p.x; }), 0xb9b4d8, { rough: .9 }), K.part(new THREE.CylinderGeometry(.04, .04, .35, 8), 0xb9b4d8, { at: [0, .68, 0] }), K.part(new THREE.CapsuleGeometry(.10, .5, 5, 12), 0xf0446e, { at: [0, 1.1, 0] })]), [1.9, base(1.9, 5.7) + .16, 5.75], [.28, -.4, .2])); s.block(1.9, 5.75, .25, 1, 3);
  // The way on: a long leaf laid across to the island with the bouncing toadstool
  { const a = [-1.75, -6.55], b = [-2.4, -8.85], turn = Math.atan2(b[0] - a[0], b[1] - a[1]), l = 3.1, h = (u, v) => lerp(base(...a) + .04, 1.06, smooth(0, 1, ((u - a[0]) * (b[0] - a[0]) + (v - a[1]) * (b[1] - a[1])) / (hypot(b[0] - a[0], b[1] - a[1]) ** 2))); s.add(K.move(leaf(l + .3, 1.9, 0x5fae3c, .06), [a[0] - sin(turn) * .45, base(...a) + .05, a[1] - cos(turn) * .45], [.0, turn, 0])); s.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .70, l / 2, 1.4, .25, turn, { high: h }); }
  const clear = (u, v) => !wet(u, v, .25) && !(abs(u + 2.95) < 1.6 && abs(v - 1.35) < 2.3) && hypot(u - 4.08, v - 1.9) > 1.1 && [[-.05, 1.35], [.95, -4.35], [1.85, 2], [2.55, -1.15], [3.2, 4.35]].every(([a, b]) => hypot(u - a, v - b) > .95) && [[-1.9, 4.6], [-.6, 4.15], [.75, 4.5]].every(([a, b]) => hypot(u - a, v - b) > .7);
  s.lawn(G, 8, (u, v) => clear(u, v) && K.noise(u * .5 + 4, v * .5) > -.25);
  for (let i = 0, n = 0; i < 400 && n < 74; i++) { const a = K.rnd() * TAU, q = 7.6 * Math.sqrt(K.rnd()), u = cos(a) * q, v = sin(a) * q; if (all.edge(u, v) < .3 || !clear(u, v)) continue; n++; s.strew(P.blossoms[floor(K.rnd() * 6)], u, s.over(G, u, v), v, .7 + K.rnd() * 1.1, (K.rnd() - .5) * 1.8); }
  for (const [kind, u, v, k] of [['blue', 5.0, -1.6, .8], ['pink', 5.6, .8, 1.5], ['lilac', -.6, 6.6, .45], ['mint', 3.4, 6.2, .9], ['orange', -4.4, -3.6, .55], ['red', 4.4, 5.8, .5], ['peach', -5.3, 1.2, .9]]) { s.prop(P.small[kind], u, s.over(G, u, v) - .02, v, k, u); s.block(u, v, .13 * k, 0, s.over(G, u, v) + k); }
  s.friends([[-1.9, base(-1.9, 4.6), 4.6, .22], [-.6, base(-.6, 4.15), 4.15, 0], [.55, base(.55, 4.95), 4.95, -.22]]); s.home('sprout', -.3, base(-.3, -.35), -.35);
  s.gem(-1.1, 1.65, 6.3); s.gem(4.4, 2.2, 4.0 - 7.9); s.gem(3.9, 3.0, -.2); s.gem(-1.6, 1.15, -5.2); s.gem(-2.95, base(-2.95, 2.8), 2.8);
  s.done();
}

// ---------------------------------------------------------------- 3. the knitted land

/** A ball of yarn: thread wound this way and that. */
function yarn(R, c, seg = 56) {
  const A = K.col(c), B = A.clone().multiplyScalar(.5), H = A.clone().lerp(K.col(0xffffff), .3), axes = [[.2, 1, .1], [1, .25, .3], [-.35, .4, 1], [.7, -.6, .6]].map((a) => V(...a).normalize()), wound = (n) => { let best = 9, k = 0; axes.forEach((a, i) => { const d = a.dot(n); if (abs(d) < abs(best) * .92) { best = d; k = i; } }); return .5 + .5 * cos(best * 30 + k * 2); };
  return K.part(shape(new THREE.SphereGeometry(R, seg, floor(seg * .75)), (v) => { const n = v.clone().normalize(); v.copy(n).multiplyScalar(R * (.965 + .05 * wound(n))); }), (x, y, z, k) => { const w = wound(V(x, y, z).normalize()); k.copy(B).lerp(A, smooth(0, .55, w)).lerp(H, .5 * smooth(.6, 1, w)); }, { fuzz: .6, rough: 1 });
}
/** A plump cushion with piping, w by d by h, striped or plain. */
function pillow(w, d, h, c, stripes = 0) {
  const f = (a, b, q) => { const x = a * 2 - 1, z = b * 2 - 1, e = max(0, 1 - abs(x) ** 4) ** .5 * max(0, 1 - abs(z) ** 4) ** .5, pull = 1 - .05 * (1 - x * x) * abs(z) ** 3, side = 1 - .05 * (1 - z * z) * abs(x) ** 3; return [x * w / 2 * side, q * e ** .7 * h / 2, z * d / 2 * pull]; }, edge = Array.from({ length: 28 }, (_, i) => { const t = i / 7, k = floor(t), g = t - k, [a, b] = [[g, 0], [1, g], [1 - g, 1], [0, 1 - g]][k]; return f(a, b, 1).map((q, j) => (j === 1 ? 0 : q)); });
  return K.merge([...[1, -1].map((q) => K.part(sheet(20, 20, (a, b) => f(a, b, q), (a, b) => [a, b], q > 0), c, { fuzz: .4, rough: 1, phase: stripes ? (x) => x * stripes : null })), K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge.map((p) => V(...p)), true, 'catmullrom', .2), 84, .09, 6, true), 0xfff0e0, { fuzz: .4 })]);
}
/** A sewn-on button: lying flat, its top at y = 0. */
function button(r, c, thread = 0xfff3e4) {
  const h = min(.24, r * .3), out = [K.part(shape(new THREE.LatheGeometry([[0, -.35 * h], [r * .66, -.35 * h], [r * .74, 0], [r * .92, 0], [r, -.3 * h], [r, -.75 * h], [r * .9, -h], [0, -h]].reverse().map((q) => new THREE.Vector2(...q)), 40), () => {}), c, { rough: .85 })], e = r * .24;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(K.part(new THREE.CylinderGeometry(r * .10, r * .10, .02, 12), 0x4a2a4a, { at: [a * e, -.35 * h + .005, b * e] }));
  for (const q of [-1, 1]) out.push(K.part(new THREE.CapsuleGeometry(r * .045, e * 2.7, 3, 7).rotateX(PI / 2), thread, { at: [0, -.35 * h + .03, 0], rot: [0, q * PI / 4, 0], fuzz: .5 })); return K.merge(out);
}

function wool(W, P) {
  const s = site(W, { x: -25.6, z: -24.2, yaw: .10, tune: 'wool', snd: 'grass' }), T = Object.fromEntries(Object.entries({ pink: 0xf07fa6, blue: 0x3f9fd8, sky: 0x8fd0ea, sun: 0xe8a820, mint: 0x7fd6a8, lilac: 0xa98be0, cream: 0xfff0d8, red: 0xd8354f }).map(([k, c]) => [k, K.col(c).multiplyScalar(k === 'cream' ? 3.0 : 2.6).toArray()]));
  const fold = (u, v) => .95 - .085 * v + .36 * sin(v * 1.05 + .35 * sin(u * .55)) + .10 * sin(u * .95 + .4 * v), quilt = line([[6.3, 6.7], [4.6, 6.1], [2.4, 5.7], [-.2, 5.9], [-3.0, 5.6], [-5.0, 6.0], [-6.6, 6.3], [-6.1, 4.4], [-5.7, 2.0], [-6.0, -.6], [-5.8, -3.2], [-6.3, -5.0], [-6.7, -6.6], [-4.8, -6.2], [-2.4, -5.9], [.2, -6.2], [2.8, -5.8], [5.0, -6.2], [6.6, -6.5], [6.1, -4.6], [5.8, -2.2], [6.1, .4], [5.7, 3.0], [6.1, 5.0]], 170, .4);
  // The patchwork: every patch another colour of the same knitting
  const S = 2.15, kinds = ['cream', 'blue', 'mint', 'sun', 'sky', 'pink'], patch = (u, v) => T[kinds[((floor(u / S + .5) * 2 + floor(v / S + .5) * 3 + (floor(u / S + .5) * floor(v / S + .5) % 2)) % 6 + 6) % 6]], shades = [[-4.95, 3.5, 1.4], [3.9, -3.9, 1.0], [4.5, .5, .75]];
  const tint = (x, y, z, k) => { const c = patch(x, z), d = quiltEdge(x, z); let a = 1; for (const [u, v, q] of shades) a *= 1 - .4 * smooth(q * .75, 0, hypot(x - u, z - v) - q * .75); if (d < .1) k.setRGB(...(d < -.05 && y < fold(x, z) - .25 ? T.sky : T.cream)); else k.setRGB(...c); k.multiplyScalar(a * lerp(.62, 1, smooth(-1.7, -.1, y - fold(x, z)))); }, quiltEdge = measure(quilt).edge;
  const all = s.area(quilt, fold, 1.0, { cell: .27, rows: [[-.30, 0], [-.14, .05], [.04, .02], [.14, -.13], [.17, -.45], [.12, -.85], [.05, -1.3], [0, -1.75]], frill: (b, t) => [t * t * .26 * sin(b.far * 2.1) + t * .04 * sin(b.far * 5), .16 * t * t * sin(b.far * 1.05 + 1)], tint });
  const strip = (pts, w, lift, colour, high = fold) => { const c = new THREE.CatmullRomCurve3(pts.map(([u, v]) => V(u, 0, v))), L = c.getLength(), n = Math.round(L / .22); s.paint(dress(sheet(4, n, (a, b) => { const p = c.getPointAt(b), t = c.getTangentAt(b), e = a * 2 - 1, u = p.x + t.z * e * w / 2, v = p.z - t.x * e * w / 2; return [u, high(u, v) + lift * (1 - e * e) - .02 * (abs(e) > .9), v]; }, (a, b) => [a * w * 1.6, b * L], true), (x, y, z, k) => k.setRGB(...colour), { own: true })); };
  const run = (f) => { let from = null; for (let t = -7; t <= 7.01; t += .25) { const [u, v] = f(t), on = quiltEdge(u, v) > .16; if (on && from === null) from = t; if ((!on || t > 6.8) && from !== null) { const pts = []; for (let q = from; q <= t - .24; q += .5) pts.push(f(q)); pts.push(f(t - .25)); if (t - from > 1) strip(pts, .30, .075, T.cream); from = null; } } };
  for (let i = -3; i <= 2; i++) { run((t) => [(i + .5) * S, t]); run((t) => [t, (i + .5) * S]); }
  for (let i = -3; i <= 2; i++) for (let j = -3; j <= 2; j++) { const u = (i + .5) * S, v = (j + .5) * S; if (quiltEdge(u, v) > .5 && !(i === -1 && j < 0)) s.strew(button(.24, [0xf0446e, 0xffc83a, 0x45b8e8, 0x8ad05a, 0xa77be0][(i * 3 + j * 2 + 30) % 5]), u, fold(u, v) + .13, v, 1, i + j, 0); }
  // Soft tassels of yarn under the hem and a pompom at every corner
  const tassel = (c) => { const g = new THREE.SphereGeometry(1, 15, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), t = (1 - p.getY(i)) / 2, a = Math.atan2(z, x), l = hypot(x, z) || 1, q = t < .16 ? .30 + .5 * sin(t / .16 * PI / 2) : t < .34 ? lerp(.80, .52, sin((t - .16) / .18 * PI)) : lerp(.8, 1.30, smooth(.34, .9, t)); const R = .072 * q * (t > .98 || t < .01 ? 0 : 1) * (1 + .20 * cos(a * 5) * smooth(.3, .5, t)); p.setXYZ(i, x / l * R + .05 * t * t, .06 - .56 * t - (t > .8 && t < .98 ? .05 * (.5 + .5 * cos(a * 5)) : 0), z / l * R); } g.computeVertexNormals(); const A = K.col(c); return K.part(g, (x, y, z, k) => k.copy(A).multiplyScalar(lerp(.74, 1.02, smooth(.03, .085, hypot(x - .05 * ((.06 - y) / .56) ** 2, z))) * (y < -.06 && y > -.14 ? .82 : 1)), { fuzz: .9, rough: 1 }); };
  { const yarns = [0xf8ead0, 0xe9b23a, 0x58aede, 0xf8ead0, 0x8adcb0].map(tassel); for (const rim of all.rim) { let tie = 0, i = 0; for (const b of rim) if (b.far >= tie) { tie = b.far + .27; s.strew(yarns[i++ % 5], b.x - b.nx * .01, b.y - .02, b.z - b.nz * .01, .92 + .16 * sin(i * 2.7), Math.atan2(b.nx, b.nz) + sin(i * 1.9)); } } }
  const pom = (r, c) => K.part(shape(new THREE.IcosahedronGeometry(r, 5), (v) => v.multiplyScalar(1 + .16 * K.noise(v.x * 9 / r, v.y * 9 / r, v.z * 9 / r))), (x, y, z, k) => k.set(c).multiplyScalar(.82 + .3 * K.noise(x * 11 / r, y * 11 / r, z * 11 / r)), { fuzz: 1, rough: 1 });
  for (const [u, v, c] of [[6.5, 6.85, 0xf0446e], [-6.8, 6.5, 0x45b8e8], [-6.9, -6.8, 0xffc83a], [6.8, -6.7, 0x8ad05a]]) s.add(K.move(pom(.42, c), [u, fold(u, v) - .50, v]));
  // It lies on a pile of cushions, and they on a cloud
  for (const [u, y, v, w, d, h, c, a, q] of [[.2, -1.35, .2, 11.4, 11.2, 2.3, 0x7fb8ee, .05, 0], [-.5, -2.9, .3, 9.6, 9.8, 2.1, 0xffc65c, .42, 0], [.5, -4.3, -.2, 8.0, 7.8, 2.0, 0xf07aa4, -.25, 5.4], [0, -5.5, .2, 6.0, 6.2, 1.8, 0x9a86ea, .3, 0]]) s.add(K.move(pillow(w, d, h, c, q), [u, y, v], [.03 * sin(u * 9), a, .03 * cos(v * 5)]));
  for (const [u, y, v, k, i] of [[0, -7.6, 0, 3.4, 0], [2.6, -7.0, 1.2, 2.2, 1], [-2.4, -7.0, -.8, 2.4, 3], [.4, -6.9, 2.8, 2.0, 0]]) s.prop(P.wisps[i], u, y, v, k, u + v);
  // Balls of yarn: the great one with two needles in it, others lying about, one to climb
  const roll = (u, v, R, c, sink = .12, turn = 0) => { const y = fold(u, v) + R * (1 - sink); s.add(K.move(yarn(R, c, R > 1 ? 72 : 48), [u, y, v], [turn, turn * 2, 0])); return y; };
  { const y = roll(-4.95, 3.5, 1.4, 0xf0446e, .14, .4); s.block(-4.95, 3.5, 1.25, y - 1.6, y + 1.4); for (const q of [-1, 1]) s.add(K.move(K.merge([K.part(new THREE.CylinderGeometry(.075, .075, 4.6, 10), q > 0 ? 0xffc83a : 0x45b8e8, { rough: .8 }), K.part(new THREE.ConeGeometry(.075, .35, 10), 0xfff0dc, { at: [0, -2.45, 0], rot: [PI, 0, 0] }), ball(.21, q > 0 ? 0xf0446e : 0xffc83a, [0, 2.35, 0], {}, [1, .8, 1])]), [-4.95 + q * .35, y + 1.2, 3.5 - q * .15], [.18, 0, q * -.52])); s.add(tube([[-3.4, fold(-3.4, 4.0) + .04, 4.0], [-2.4, fold(-2.4, 3.5) + .04, 3.5], [-1.5, fold(-1.5, 4.3) + .04, 4.3], [-.3, fold(-.3, 3.6) + .04, 3.6], [.5, fold(.5, 4.6) + .04, 4.6], [1.6, fold(1.6, 4.2) + .04, 4.2]], .05, 0xf0446e, { n: 40, fuzz: .5 })); }
  { let y = roll(4.5, .5, .75, 0x45b8e8, .28, 1); s.disc(4.5, .5, .58, y + .66, 1.3); y = roll(3.9, -3.9, 1.0, 0xffc83a, .12, .2); s.disc(3.9, -3.9, .72, y + .90, 1.9); s.berry(5, 3.9, y + .88, -3.9); y = roll(4.85, -2.45, .62, 0x8ad05a, .25, 2); s.disc(4.85, -2.45, .50, y + .52, 1.1); roll(-2.9, 5.0, .42, 0xa77be0, .2, .7); s.block(-2.9, 5.0, .38, 0, 2.0); }
  // The lost mitten: in through the cuff, a berry in its warm palm
  { const U = -1.55, Z = -2.6, l = 4.7, w = (b) => 1.52 * (b < .20 ? .97 : .97 + .10 * sin((b - .2) / .8 * PI)) * max(0, 1 - smooth(.66, 1.0, b) ** 2.6) ** .5, h = (b) => 2.42 * (b < .2 ? 1 : 1 + .05 * sin((b - .2) * 4)) * max(0, 1 - smooth(.62, 1.0, b) ** 2.4) ** .5, rib = (b, t) => (b < .2 ? .045 * sin(t * 30) : 0) + (b < .215 && b > .17 ? .06 : 0);
    const arch = (off, back) => sheet(60, 40, (a, b) => { const t = (a - .5) * PI * 1.06, p = 1 + rib(b, t) * (off ? .4 : 1), W2 = max(.02, w(b) * p - off), H2 = max(.02, h(b) * p - off), v = Z + l * (.5 - b) - (off && b > .9 ? -off * 2 * (b - .9) * 10 : 0), u = U + W2 * Math.sign(sin(t)) * abs(sin(t)) ** .82; return [u, fold(U, v) - .06 + H2 * (cos(t) < 0 ? cos(t) * .5 : cos(t) ** .9), v]; }, (a, b) => [a * 5.6, b * l], back);
    s.paint(dress(arch(0, false), (x, y, z, k) => { const b = .5 - (z - Z) / l, d = b * l; if (b < .2) k.setRGB(...T.cream); else if ((d > 1.35 && d < 1.62) || (d > 2.95 && d < 3.22)) k.setRGB(...T.sun); else if (d > 1.62 && d < 2.95) k.setRGB(...T.blue); else k.setRGB(...T.red); k.multiplyScalar(lerp(.68, 1, smooth(0, .7, y - fold(U, z)))); }, { own: true }), dress(arch(.16, true), (x, y, z, k) => k.setRGB(...T.pink).multiplyScalar(lerp(.95, .6, smooth(0, 1, .5 - (z - Z) / l))), { own: true }));
    { const pts = []; for (let i = 0; i <= 22; i++) { const t = (i / 22 - .5) * PI; pts.push([U + (w(0) - .08) * Math.sign(sin(t)) * abs(sin(t)) ** .82, fold(U, Z + l / 2) + (h(0) - .08) * max(0, cos(t)) ** .9, Z + l / 2]); } s.add(tube(pts, .12, 0xfff0dc, { n: 44, seg: 8, fuzz: .5 })); }
    // Thumb
    const th = new THREE.CatmullRomCurve3([V(U + 1.1, fold(U + 1.2, Z) + .75, Z + .4), V(U + 2.0, fold(U + 2, Z) + .85, Z - .1), V(U + 2.5, fold(U + 2.5, Z - .8) + .78, Z - .95), V(U + 2.62, fold(U + 2.6, Z - 1.5) + .7, Z - 1.55)]); s.paint(dress(sheet(22, 20, (a, b) => { const p = th.getPointAt(min(.999, b)), t = th.getTangentAt(min(.999, b)), q = V(t.z, 0, -t.x).normalize(), c = a * TAU, k = .74 * max(0, 1 - smooth(.55, 1, b) ** 2.6) ** .5; return [p.x + q.x * cos(c) * k + 0, p.y + sin(c) * k, p.z + q.z * cos(c) * k]; }, (a, b) => [a * 3, b * 2.6]), (x, y, z, k) => k.setRGB(...T.red).multiplyScalar(lerp(.7, 1, smooth(-.4, .6, y - fold(x, z) - .4))), { own: true })); s.block(U + 1.95, Z - .1, .62, 0, 3.2); s.block(U + 2.5, Z - 1.1, .5, 0, 3.2);
    const at = (v) => fold(U, v), side = (q) => { for (const [v, k] of [[Z + 1.75, .6], [Z + .55, .6], [Z - .65, .6]]) s.box(U + q * (w(.5 - (v - Z) / l) - .06), v, .10, k, at(v) + 1.5, 2.2); }; side(-1); side(1); s.box(U, Z - l * .5 + .62, 1.25, .30, at(Z - 1.6) + 1.6, 2.4); s.box(U, Z + .5, .85, l * .36, at(Z) + 2.36, .25); s.berry(4, U, at(Z - .55), Z - .55); s.gem(U, at(Z + 1.4), Z + 1.4); }
  // From the dance glade over a scarf still on its needles
  { const [a, b] = [s.back(-16.05, -18.35), [5.5, 5.35]], turn = Math.atan2(b[0] - a[0], b[1] - a[1]), L = hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, along = (u, v) => ((u - a[0]) * ux + (v - a[1]) * uz) / L, y1 = fold(...b), h = (u, v) => { const t = max(0, min(1, along(u, v))); return lerp(.03, y1 + .05, t) - .16 * sin(t * PI); };
    s.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .80, L / 2 + .1, y1 + .06, .3, turn, { high: h }); strip([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], 1.62, .05, T.mint, h);
    s.paint(dress(sheet(2, 10, (p, q) => { const t = q, e = (1 - p * 2) * .81; return [a[0] + ux * L * t + uz * e, h(a[0] + ux * L * t, a[1] + uz * L * t) - .07, a[1] + uz * L * t - ux * e]; }, (p, q) => [p * 1.6, q * L], false), (x, y, z, k) => k.setRGB(...T.mint).multiplyScalar(.6), { own: true }));
    for (const q of [-1, 1]) { const o = .86 * q, p0 = [a[0] + uz * o - ux * .9, .10, a[1] - ux * o - uz * .9], p1 = [b[0] + uz * o + ux * 1.0, y1 + .22, b[1] - ux * o + uz * 1.0]; s.add(tube([p0, [(p0[0] + p1[0]) / 2, h((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + .12, (p0[2] + p1[2]) / 2], p1], .085, q > 0 ? 0xffc83a : 0x45b8e8, { n: 16, seg: 10 }), ball(.2, 0xf0446e, q > 0 ? p0 : p1, {}, [1, 1, 1])); for (let i = 0; i <= 11; i++) { const t = i / 11, u = a[0] + ux * L * t + uz * o, v = a[1] + uz * L * t - ux * o; s.strew(K.part(new THREE.TorusGeometry(.11, .035, 6, 10), 0xbff0d8, { fuzz: .5 }), u, h(u, v) + .06, v, 1, turn); } } }
  // Buttons on to the chocolate quarry
  { const c = [0xff8a4a, 0x7fd0f0]; [[2.35, -7.45, 1.62], [2.75, -9.2, 1.86]].forEach(([u, v, y], i) => { s.add(K.move(button(.98, c[i]), [u, y, v], [0, .4 + i, 0])); s.disc(u, v, .98, y, .3); s.gem(u, y, v); }); }
  s.friends([[-.70, fold(-.70, 2.05), 2.05, .2], [1.20, fold(1.20, 1.50), 1.50, 0], [3.10, fold(3.10, 1.95), 1.95, -.2]]); s.home('bunny', 2.2, fold(2.2, 4.4), 4.4); s.home('antenna', 2.7, fold(2.7, -1.45), -1.45);
  s.gem(4.4, fold(4.4, 4.6), 4.6); s.gem(2.1, fold(2.1, -5.0), -5.0); s.gem(4.5, fold(4.5, .5) + 1.2, .5);
  s.done();
}

// ---------------------------------------------------------------- 4. the chocolate quarry

/** Layers of a cake round an outline, one below the other: [height, colour, how far it bulges]. */
function layers(rim, y0, y1, list) {
  const total = list.reduce((s, q) => s + q[0], 0), out = []; rim = rim.filter((_, i) => i % 2 === 0); const L = rim.length; let done = 0;
  for (const [h, c, bulge, o = {}] of list) {
    const a = done / total, b = (done += h) / total, P = [], I = [], n = 4; for (let r = 0; r <= n; r++) for (const p of rim) { const t = r / n, y = lerp(p.y, y1, lerp(a, b, t)), e = bulge * sin(t * PI) ** .6 - .05 + .05 * K.noise(p.x * 2.2, y * 3, p.z * 2.2); P.push(p.x + p.nx * e, y, p.z + p.nz * e); }
    for (let r = 0; r < n; r++) for (let i = 0; i < L; i++) { const e = (i + 1) % L, k = r * L; I.push(k + i, k + e, k + i + L, k + e, k + e + L, k + i + L); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); out.push(K.part(g, c, { rough: 1, ...o }));
  } return out;
}
const SPONGE = (c, d) => { const A = K.col(c), B = K.col(d); return (x, y, z, k) => k.copy(A).lerp(B, smooth(.1, .5, K.noise(x * 6, y * 6, z * 6))); };
const marsh = (r, h, c) => K.part(new THREE.LatheGeometry([[0, 0], [r * .8, 0], [r * .97, h * .12], [r, h * .5], [r * .97, h * .88], [r * .8, h], [0, h * 1.02]].map((q) => new THREE.Vector2(...q)), 26), c, { fuzz: .35, rough: 1 });

function quarry(W, P) {
  const s = site(W, { x: -24.6, z: -42.5, yaw: 0, tune: 'choc', snd: 'stone' }), rows = [[-.08, 0], [-.01, -.03], [.02, -.10], [.02, -.42]];
  // Straight edges where the bar is whole, crumbled ones where it broke
  const broken = (pts, rough = .10) => { const out = []; pts.forEach(([a, b], i) => { const [c, d] = pts[(i + 1) % pts.length], n = Math.round(hypot(c - a, d - b) / .22); for (let k = 0; k < n; k++) { const u = lerp(a, c, k / n), v = lerp(b, d, k / n); out.push([u + rough * K.noise(u * 1.9, v * 1.9, 3) * 1.6, v + rough * K.noise(u * 1.9, v * 1.9, 9) * 1.6]); } }); return out; };
  const tone = (list) => (x, y, z, k) => { let a = 1; for (const q of list) a *= 1 - .40 * smooth(.55, 0, -q.edge(x, z)); k.setRGB(1.12, 1.06, 1.02).multiplyScalar(a * (1 + .05 * K.noise(x * .7, z * .7))); };
  const E = s.area(broken([[2.6, -5.6], [6.6, -5.6], [6.6, 4.7], [4, 4.7], [4, 2], [3.7, 2], [3.7, 0], [4, 0], [4, -2], [2.6, -2]]), (u, v) => 4.32 + .012 * (v + 5.6), 2.2, { rows, cell: .22, tint: tone([]) });
  const N = s.area(broken([[-6.6, -1.3], [-2, -1.3], [-2, -2], [1, -2], [1, -3], [2.9, -3], [2.9, -6.4], [-2.6, -6.4], [-2.6, -5.8], [-6.6, -5.8]]), (u) => lerp(3.58, 4.12, smooth(-6, 2.8, u)), 1.9, { rows, cell: .22, tint: tone([E]) });
  const Q = s.area(broken([[-6.6, 4.4], [-5, 4.4], [-5, 5], [-3.1, 5], [-3.1, 3], [-2.1, 3], [-2.1, -1.5], [-6.6, -1.5]]), (u, v) => lerp(2.36, 3.54, min(1, max(0, (5 - v) / 6.4))), 1.6, { rows, cell: .22, tint: tone([N]) });
  const F = s.area(broken([[-2, 7], [3, 7], [3, 6], [5, 6], [5, 5], [7, 5], [7, -4], [6, -4], [6, -6], [3, -6], [3, -7], [-3, -7], [-3, -6], [-6, -6], [-6, -4], [-7, -4], [-7, 2], [-6, 2], [-6, 5], [-4, 5], [-4, 6], [-2, 6]]), (u, v) => 2.06 + .03 * sin(u * .9) * sin(v * .8), 1.2, { rows, cell: .25, tint: tone([E, N, Q]) }), G = [F, Q, N, E];
  const CREAM = 0xffe9d2, PINK = 0xf7a6c0, WAFFLE = 0xdca05c, COCOA = 0x7a4a34;
  for (const [a, list] of [[E, [[.5, SPONGE(0x8a563c, 0x6b3f2c), .03], [.28, CREAM, .10], [.55, SPONGE(0xd99a5e, 0xb87842), .04], [.24, PINK, .10], [.6, SPONGE(0x8a563c, 0x6b3f2c), .05]]], [N, [[.45, SPONGE(0xd99a5e, 0xb87842), .03], [.26, PINK, .10], [.6, SPONGE(0x8a563c, 0x6b3f2c), .05]]], [Q, [[.3, SPONGE(0x8a563c, 0x6b3f2c), .03], [.2, CREAM, .08], [.3, SPONGE(0xd99a5e, 0xb87842), .04]]]]) for (const q of a.rim) s.add(...layers(q, 0, 2.0, list));
  for (const q of F.rim) { s.add(...layers(q, 0, .15, [[.34, WAFFLE, .05], [.24, CREAM, .13], [.46, SPONGE(0x8a563c, 0x6b3f2c), .04], [.24, PINK, .13], [.34, WAFFLE, .06]])); s.add(below(q.map((p) => ({ ...p, y: .2, x: p.x - p.nx * .15, z: p.z - p.nz * .15 })), 7.6, { colours: [0x7a4a38, 0x4a2c34, 0xa87456], o: 40, rough: .9 })); }
  // Waffle stairs
  for (let i = 0; i < 7; i++) { const y = 2.38 + i * .285, u = 1.02 + i * .42, g = [K.part(new RoundedBoxGeometry(.50, y - 1.95, 1.5, 2, .05), WAFFLE, { at: [u, (y + 1.95) / 2, 1.0], rough: 1 })]; for (let k = -3; k <= 3; k++) g.push(K.part(new THREE.BoxGeometry(.46, .05, .05), 0xf0bd78, { at: [u, y + .005, 1 + k * .22] })); for (const e of [-.16, .02, .20]) g.push(K.part(new THREE.BoxGeometry(.05, .05, 1.4), 0xf0bd78, { at: [u + e, y + .005, 1] })); for (let k = -2; k <= 2; k++) g.push(K.part(new THREE.BoxGeometry(.03, y - 2.0, .05), 0xf0bd78, { at: [u - .25, (y + 2.0) / 2, 1 + k * .3] })); s.add(...g); s.box(u, 1.0, .22, .75, y + .02, y - 1.9); }
  // Caramel from the shelf through the floor and over the edge, with marshmallows to hop on
  const { geo, covers } = brook(s, G, [[-.2, -4.6], [-.3, -3.4], [-.4, -2.2], [-.5, -1.4], [-1.2, .2], [-.8, 1.9], [-1.6, 3.6], [-2.7, 4.95 + .4], [-3.1, 6.12]], .55, 2.4, .10); { const A = K.col(0xe39a3e), B = K.col(0xb8651f), H = K.col(0xffc873); s.add(K.part(geo, (x, y, z, k) => { const w = K.noise(x * 1.8 + .6 * sin(z * 2), y, z * .8); k.copy(A).lerp(B, smooth(.05, .5, w) * .7).lerp(H, smooth(.1, .5, -w) * .6); }, { rough: .75 })); }
  for (const [u, v, r, h, c] of [[-1.2, .15, .46, .30, 0xfff4ec], [-.75, 1.95, .50, .32, 0xffc4d6], [-2.0, 4.1, .44, .30, 0xfff4ec]]) { const y = s.over(G, u, v); s.add(K.move(marsh(r, h, c), [u, y, v])); s.disc(u, v, r * .95, y + h, h); }
  // The cake with one slice gone: an alcove with a berry in it
  { const U = -4.55, Z = -3.75, y = s.over(G, U, Z) - .03, R = 1.62, a0 = .30, a1 = TAU - 1.22 + .30, st = [[.42, SPONGE(0x8a563c, 0x6b3f2c)], [.13, CREAM], [.42, SPONGE(0xf0c07c, 0xd99a5e)], [.13, PINK], [.42, SPONGE(0x8a563c, 0x6b3f2c)], [.26, CREAM]]; let h = 0;
    for (const [i, [t, c]] of st.entries()) { const g = K.part(new THREE.CylinderGeometry(R - (i % 2 ? 0 : .04), R - (i % 2 ? 0 : .04), t, 48, 1, false, a0, a1 - a0), c, { at: [U, y + h + t / 2, Z], rough: 1 }); s.add(g); for (const a of [a0, a1]) s.add(K.part(sheet(6, 1, (p, q) => [U + sin(a) * R * .985 * p, y + h + t * q, Z + cos(a) * R * .985 * p], (p, q) => [p, q], a === a0), c, { rough: 1 })); h += t; }
    for (let i = 0; i < 30; i++) { const a = lerp(a0 + .05, a1 - .05, i / 29), d = .10 + .22 * abs(sin(i * 2.1)); s.add(K.part(new THREE.CapsuleGeometry(.105, d, 4, 8), CREAM, { at: [U + sin(a) * (R + .0), y + h - .06 - d / 2, Z + cos(a) * (R + .0)], rough: 1 })); }
    for (let i = 0; i < 8; i++) { const a = lerp(a0 + .3, a1 - .3, i / 7), X = U + sin(a) * (R - .34), O = Z + cos(a) * (R - .34); s.add(K.part(shape(new THREE.SphereGeometry(.21, 18, 10), (v) => { const t = Math.atan2(v.z, v.x) + v.y * 5, k = 1 + .14 * cos(t * 6); v.x *= k * (1 - v.y * 1.6); v.z *= k * (1 - v.y * 1.6); }), 0xfff4ec, { at: [X, y + h + .08, O], fuzz: .2 }), ball(.13, 0xd8203c, [X, y + h + .32, O], { rough: .7 })); }
    for (const [a, c] of [[2.4, 0xf0446e], [3.4, 0x45b8e8], [4.4, 0xffc83a]]) { const X = U + sin(a) * .7, O = Z + cos(a) * .7; s.add(K.part(new THREE.CapsuleGeometry(.055, .7, 4, 10, 14), c, { at: [X, y + h + .38, O], phase: (x, yy, z) => Math.atan2(z, x) + yy * 22 }), ball(.075, 0xffd46a, [X, y + h + .90, O], { glow: .9 }, [1, 1.6, 1])); }
    for (let i = 0; i <= 9; i++) { const a = lerp(a0 + .30, a1 - .30, i / 9); s.block(U + sin(a) * (R - .34), Z + cos(a) * (R - .34), .34, y - .3, y + 2.6); } s.block(U + sin(a0 + PI + .6 - .61) * .55, Z + cos(a0 + PI - .61 + .6) * .55, .35, y - .3, y + 2.6); const m = a0 - .61; s.berry(6, U + sin(m) * .78, y + .03, Z + cos(m) * .78); }
  // The great bar itself, leaning at the back in its torn wrapper, and pieces that broke off
  const bar = (w, h, d, at, rot, tint = 0xffffff) => s.paint(dress(new RoundedBoxGeometry(w, h, d, 3, .07).translate(0, h / 2, 0), tint, { at, rot }));
  { const at = [.1, 3.0, -6.15], rot = [-.20, .05, .04], M = (g) => K.move(g, at, rot); bar(4, 7.2, .62, at, rot, 0xfff4ec); s.box(.1, -6.4, 2.0, .42, 9.5, 6.4);
    const torn = (a, k) => 2.55 + k + .42 * sin(a * 9 + k * 3) + .30 * abs(((a * 14 + k) % 2) - 1), wrap = (o, k, c, opt) => K.part(sheet(72, 14, (a, b) => { const t = a * TAU, X = (2 + o) * max(-1, min(1, 1.35 * cos(t))), Z2 = (.31 + o) * max(-1, min(1, 1.35 * sin(t))), y = b * torn(a, k), flare = .30 * smooth(.72, 1, b) * (1 + .5 * sin(a * 40)); return [X * (1 + flare * .10) + (o > .05 ? .02 * K.noise(X * 3, y * 3, 1) : .035 * K.noise(X * 5, y * 5, 2)), y, Z2 + Math.sign(sin(t)) * flare * (abs(sin(t)) > .3 ? 1 : 0) + .03 * K.noise(X * 4, y * 4, 7)]; }, (a, b) => [a, b], true), c, { rough: .85, ...opt });
    s.add(M(wrap(.045, .55, (x, y, z, k) => k.set(0xd9d2ea).multiplyScalar(.86 + .22 * K.noise(x * 6, y * 6, z * 6)))), M(wrap(.09, -.25, 0xd92f5c, { phase: (x, y) => (y > .55 && y < .95 ? 1.5 : -1.5) })), M(wrap(.012, .56, 0x8d86a8))); for (const z of [.40]) for (const [i, x] of [-1.2, -.4, .4, 1.2].entries()) s.add(M(ball(.24, [0xffd23f, 0xfff0dc][i % 2], [x, 1.35 + .1 * sin(i * 2), z + .05], { rough: 1 }, [1, 1, .22]))); }
  bar(2, 3.1, .55, [-6.1, 2.9, -5.35], [-.30, .62, .12]); s.block(-6.2, -5.4, .7, 3, 6); bar(2, 2.2, .5, [6.0, 4.0, -5.2], [-.35, -.55, -.16]); s.block(6.1, -5.3, .75, 4, 6.4); bar(2, 1.6, .5, [-6.35, 1.7, 3.3], [-.2, 1.35, .35]); bar(1, 1.3, .5, [4.6, 1.85, 5.4], [.5, .5, -.5]); s.block(4.6, 5.4, .55, 2, 3.2);
  for (let i = 0; i < 46; i++) { const u = (K.rnd() - .5) * 13, v = (K.rnd() - .5) * 13, a = s.over(G, u, v), k = .06 + .13 * K.rnd() ** 2; if (a < 0 || covers(u, v, .2) || hypot(u + 4.5, v + 3.75) < 1.9) continue; s.strew(K.part(new RoundedBoxGeometry(1, .7, .85, 1, .12), [0x8b5b3f, 0x6b4630, 0xa06a48, 0xf3dfc2][i % 4], { rough: 1 }), u, a + k * .3, v, k, i, .2 * sin(i)); }
  // Tools of the quarry: a pick with a candy handle, a barrow of marshmallows, lamps on canes
  { const y = s.over(G, 3.0, 3.6); s.add(K.move(K.merge([K.part(new THREE.CapsuleGeometry(.055, 1.35, 4, 12, 18), 0xe8304a, { phase: (x, yy, z) => Math.atan2(z, x) + yy * 16, rough: .85 }), tube([[-.62, .50, 0], [-.3, .68, 0], [0, .74, 0], [.3, .68, 0], [.62, .50, 0]], .075, 0x8f86b0, { n: 18 })]), [2.7, y + .55, 3.3], [.2, .5, 2.7])); s.block(2.7, 3.3, .22, y, y + 1.2); }
  const post = (u, v) => { const y = s.over(G, u, v); s.add(K.part(new THREE.CapsuleGeometry(.06, 2.2, 4, 12, 26), 0xe8304a, { phase: (x, yy, z) => Math.atan2(z, x) + yy * 14, at: [u, y + 1.1, v], rough: .85 })); s.block(u, v, .1, y, y + 2.2); return [u, y + 2.25, v]; }; { const a = post(-6.2, 3.9), b = post(-6.3, -1.9), c = post(2.55, 6.4), d = post(6.3, 4.2), e = post(6.2, -1.6); s.lamps(a, b, 14); s.lamps(b, [-1.6, 6.6, -6.4], 14); s.lamps([1.9, 6.6, -6.4], e, 13); s.lamps(e, d, 13); s.lamps(d, c, 11); }
  for (const [u, v, r, h, c, o] of [[5.75, -3.55, .52, .42, 0xfff4ec, 0], [5.75, -3.55, .44, .38, 0xffc4d6, .42], [4.75, -4.35, .46, .36, 0xffc4d6, 0], [-5.9, 1.7, .34, .30, 0xfff4ec, 0], [2.4, 5.5, .32, .28, 0xffc4d6, 0]]) { const y = s.over(G, u, v) + o; s.add(K.move(marsh(r, h, c), [u, y - .01, v])); s.disc(u, v, r * .95, y + h, h); } s.berry(7, 5.75, s.over(G, 5.75, -3.55) + .80, -3.55);
  for (const [u, y, v, k, i] of [[-7.3, 1.2, -2.6, 1.2, 0], [7.4, 1.5, -5.2, 1.3, 1], [-4.8, 1.3, 6.1, 1.0, 3], [-3.9, 2.0, -7.6, 1.5, 1], [3.6, 2.4, -7.4, 1.7, 0]]) s.prop(P.wisps[i], u, y, v, k, u + v);
  // A wafer over to the island with the portal
  { const a = [6.3, 3.9], b = [10.75, 5.75], turn = Math.atan2(b[0] - a[0], b[1] - a[1]), L = hypot(b[0] - a[0], b[1] - a[1]), y0 = 4.40, y1 = 4.95, h = (u, v) => lerp(y0, y1, max(0, min(1, ((u - a[0]) * (b[0] - a[0]) + (v - a[1]) * (b[1] - a[1])) / (L * L)))), tip = Math.atan2(y1 - y0, L), g = [K.part(new RoundedBoxGeometry(1.7, .16, L + .7, 2, .05), WAFFLE, { rough: 1 }), K.part(new THREE.BoxGeometry(1.6, .10, L + .6), CREAM, { at: [0, -.12, 0] }), K.part(new RoundedBoxGeometry(1.7, .14, L + .7, 2, .05), WAFFLE, { at: [0, -.23, 0], rough: 1 })]; for (let i = -3; i <= 3; i++) g.push(K.part(new THREE.BoxGeometry(.05, .04, L + .6), 0xf0bd78, { at: [i * .25, .085, 0] })); for (let v = -L / 2; v <= L / 2 + .1; v += .3) g.push(K.part(new THREE.BoxGeometry(1.6, .04, .05), 0xf0bd78, { at: [0, .085, v] })); s.add(K.move(K.move(K.merge(g), [0, 0, 0], [-tip, 0, 0]), [(a[0] + b[0]) / 2, (y0 + y1) / 2 - .09, (a[1] + b[1]) / 2], [0, turn, 0])); s.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .85, L / 2 + .32, y1, .35, turn, { high: h }); s.gem((a[0] + b[0]) / 2, 4.65, (a[1] + b[1]) / 2); }
  s.friends([[.35, F.high(.35, 4.95), 4.95, .22], [1.7, F.high(1.7, 4.5), 4.5, 0], [3.05, F.high(3.05, 4.95), 4.95, -.22]]); s.home('horns', .9, F.high(.9, -.7), -.7);
  s.gem(1.2, 2.1, 6.3); s.gem(-4.4, 3.0, 1.6); s.gem(.9, 4.0, -4.3); s.gem(5.2, 4.35, .6);
  s.done();
}

/** Builds them one after the other; yields so that the loading screen can follow. `W`: the world's lists and builders, `P`: its props. */
export function* islands(W, P) {
  P.wisps = [0xffa9cc, 0xd9b3ff, 0xffc0b0, 0xf3c6ff].map((c) => K.lively(K.cotton(c, { step: .12 }))); yield;
  // East: from the first meadow to the ship, over the bowsprit into the garden, and on to the island with the bouncing toadstool
  ship(W, P); W.bridge(5.0, 1.75, 13.75, 2.35, 0, 1.9); W.gem(8, 0, 1.95); W.gem(11, 0, 2.15); yield; garden(W, P); yield;
  // West: from the dance glade to the knitting, over two buttons to the chocolate, and up to the portal
  wool(W, P); yield; quarry(W, P); yield;
}
