// Sleepy little sweets that hang in the air above the grey slab, with nothing to hold them: a marshmallow puffer fish, a cookie moon in a nightcap and a bumblebee with wings of sugar glass.
// Jump up and bonk one with the head: it wakes, says its sound, drifts round in a loop and sinks back to sleep in its place. Hit again on the way it goes on, a note higher.
import * as THREE from 'three';
import * as K from './candy.js';
import { smooth } from './geo.js';
import { makeMoonlight } from './moonlight.js';

const { sin, cos, PI, exp, min, max, abs, hypot, atan2, sqrt } = Math, TAU = PI * 2, V = THREE.Vector3;
/** The lowest that any part a head can meet ever hangs. Above the tallest hat, so that one can walk under it; and within the jump of the smallest. */
export const LOW = 3.6;
/** How high the hats reach above the ground they stand on; the last bit of it gives. */
const CROWN = { flora: 2.52, bolle: 2.80, stilk: 3.27 }, DENT = .07;
export const LAST = 3; // the highest note of a chain: four hits
const FAR = 17;

// ---------------------------------------------------------------- shapes
/** A part and what each of its shapes does to it: functions that move a point, in the order of the creature's shapes. */
const piece = (g, ...ways) => ({ g, ways });
/** Puts the parts together to one geometry that glides between its shapes. */
function build(list, shapes) {
  const g = K.settle(K.merge(list.map((q) => q.g)), 1), n = g.attributes.position.count, out = Array.from({ length: shapes }, () => new Float32Array(n * 3)), v = new V(), p = new V(); let at = 0;
  for (const { g: q, ways } of list) { const a = q.attributes.position; for (let i = 0; i < a.count; i++, at++) ways.forEach((f, k) => { if (!f) return; p.fromBufferAttribute(a, i); f(v.copy(p)); v.sub(p).toArray(out[k], at * 3); }); }
  g.morphAttributes.position = out.map((a) => new THREE.BufferAttribute(a, 3)); g.morphTargetsRelative = true; return g;
}
const ball = (a, b, x = 1, y = x, z = x) => new THREE.SphereGeometry(1, a, b).scale(x, y, z);
/** A smooth skin over a net of points, `nu` rows of `nv`; `round`: each row closes on itself. */
function skin(nu, nv, at, round = true, turn = false) {
  const pos = [], idx = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) pos.push(...at(i, j));
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < (round ? nv : nv - 1); j++) { const a = i * nv + j, b = i * nv + (j + 1) % nv, c = a + nv, d = b + nv; if (turn) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A little cone of sugar with a round tip, pointing up. */
const SUGAR = [[1, 0], [.72, .50], [.34, .91], [.01, 1]], sugar = (r, h) => skin(4, 5, (i, j) => { const a = j / 5 * TAU, q = SUGAR[i][0] * r; return [sin(a) * q, SUGAR[i][1] * h, cos(a) * q]; }, true, true);
/** A soft fin: a fan that opens along x from its root at 0, thick at the ribs, with a round edge. */
function fan(long, wide, thick, ribs, nu, nr) {
  const g = new THREE.SphereGeometry(1, nu, nr).rotateX(PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), out = .5 + .5 * x, w = cos(y * PI * (ribs - 1)); p.setXYZ(i, long * (out + .10 * out * (1 - out)), y * wide * (.50 + .55 * smooth(0, .75, out)), z * thick * (1 + .26 * w * smooth(.05, .5, out))); }
  g.computeVertexNormals(); return g;
}
const line = (pts, r, n = 10, k = 4) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), n, r, k);
const DARK = 0x3a1a30;
/** An eye: a sleeping lash that is there first, and an open eye that takes its place. `wake`: which shape opens it. `also(v)`: what the other shapes do to it. */
function eye(x, y, z, r, yaw, wake, shapes, also = {}, iris = DARK) {
  const at = [x, y, z], rot = [0, yaw, 0], back = [x - .05 * sin(yaw), y, z - .05], out = [];
  const lid = K.part(line([-1, -.5, 0, .5, 1].map((t) => [t * r * .95, -r * .38 * (1 - t * t), 0]), r * .15, 7, 3), DARK, { rough: .7, at, rot });
  const ways = (own) => Array.from({ length: shapes }, (_, k) => (k === wake ? own : also[k] || null));
  out.push(piece(lid, ...ways((v) => v.set(...back))));
  for (const [g, c, o, dx, dy, dz] of [[ball(12, 7, r, r * 1.08, r * .55), 0xfffaf2, { rough: .5 }, 0, 0, 0], [ball(8, 5, r * .60, r * .66, r * .30), iris, { rough: .3 }, 0, -.02 * r, r * .40], [ball(5, 3, r * .20), 0xffffff, { glow: .6 }, r * .22, r * .28, r * .66]]) {
    const q = K.part(g, c, { ...o, at: [x + dx * cos(yaw) + dz * sin(yaw), y + dy, z + dz * cos(yaw) - dx * sin(yaw)], rot }), a = q.attributes.position, full = a.array.slice(); for (let i = 0; i < a.count; i++) a.setXYZ(i, ...back); let i = 0;
    const w = ways((v) => { v.fromArray(full, i % a.count * 3); i++; }); out.push(piece(q, ...w));
  }
  return out;
}

/** The puffer fish. Shapes: 0 blown up, 1 awake, 2 the fins up. */
function puffer() {
  const R = .37, G = 1.40, list = [], top = K.col(0xff9cc6), mid = K.col(0xffc4dc), low = K.col(0xfff4ee), away = (g) => { g.computeBoundingSphere(); const c = g.boundingSphere.center.clone(), d = c.clone().multiplyScalar(G - 1); return (v) => v.sub(c).multiplyScalar(1.12).add(c).add(d); };
  list.push(piece(K.part(ball(28, 15, R * 1.05, R * .97, R), (x, y, z, k) => k.copy(low).lerp(mid, smooth(-.16, .06, y + .10 * K.noise(x * 6, y * 6, z * 6))).lerp(top, smooth(.02, .30, y + .05 * K.noise(x * 9 + 4, y * 9, z * 9))), { rough: .9, fuzz: .40, glitter: .35, glow: .17 }), (v) => v.multiplyScalar(G)));
  // Sugar spikes all over but not in the face; blown up they stand out
  for (let i = 0; i < 44; i++) {
    const h = 1 - 2 * (i + .5) / 44, a = i * 2.39996, r = sqrt(1 - h * h), d = new V(sin(a) * r, h, cos(a) * r); if (d.z > .52 && abs(d.y - .04) < .60) continue;
    const u = K.noise(i * 1.7, 3.1, i * .9), w = K.noise(i * 2.3, i * 1.1, 8.2), high = .060 * (1 + .45 * u), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), new V(d.x + .30 * u, d.y + .22 * w, d.z - .25 * w).normalize()), red = K.col(0xffb3d2), white = K.col(0xfffaf6);
    const g = K.part(sugar(.029 * (1 + .30 * w), high), (x, y, z, k) => k.copy(red).lerp(white, smooth(.05, .62, y / high)), { rough: .75, glitter: .55, glow: .20, fuzz: .2 }); g.translate(0, -.008, 0).applyQuaternion(q).translate(d.x * R * 1.05, d.y * R * .97, d.z * R);
    list.push(piece(g, (v) => { const l = v.length(), out = max(0, l - R * .97); v.multiplyScalar((R * G + out * 1.75) / l); }));
  }
  for (const s of [-1, 1]) {
    for (const e of eye(s * .135, .075, .345, .066, s * .28, 1, 3, { 0: (v) => { v.x += s * .062; v.y += .034; v.z += .158; } })) list.push(e);
    const cheek = K.part(ball(8, 4, .052, .034, .020), 0xff7fae, { glow: .1, at: [s * .232, -.035, .297], rot: [0, s * .66, 0] }); list.push(piece(cheek, away(cheek)));
    const fin = K.part(fan(.27, .115, .034, 3, 30, 4).scale(s, 1, s), (x, y, z, k) => { const o = abs(x) / .27; k.copy(top).lerp(low, smooth(.25, 1, o) * .75).lerp(mid, .5 * smooth(.1, .5, o) * (.5 - .5 * cos(y / (.115 * (.50 + .55 * smooth(0, .75, o))) * PI * 2))); }, { rough: .85, fuzz: .25, glitter: .3, glow: .12, at: [s * .335, -.02, .02], rot: [0, s * -.25, s * .30] }), blow = away(fin);
    list.push(piece(fin, blow, null, (v) => { const x = s * v.x - .33; v.y += max(0, x) * 1.1; }));
  }
  const nose = K.part(new THREE.TorusGeometry(.032, .015, 6, 14), 0xff6f9f, { rough: .5, at: [0, -.035, .372] }); list.push(piece(nose, (v) => { v.x *= 1.35; v.y = -.035 + (v.y + .035) * 1.5 - .012; v.z += .168; }));
  const hole = K.part(new THREE.CircleGeometry(.03, 12), 0x7a2348, { at: [0, -.035, .376] }); list.push(piece(hole, (v) => { v.x *= 1.35; v.y = -.035 + (v.y + .035) * 1.5 - .012; v.z += .168; }));
  const soft = (long) => (x, y, z, k) => k.copy(top).lerp(low, .65 * smooth(.3, 1, x / long)), o = { rough: .85, fuzz: .25, glitter: .3, glow: .12 }; // a small fan on its back, and one for a tail
  const comb = K.part(fan(.185, .088, .034, 3, 20, 3), soft(.185), o).rotateZ(PI / 2).translate(0, .325, -.02), tail = K.part(fan(.20, .125, .034, 3, 20, 3), soft(.20), o).rotateY(PI / 2).translate(0, .02, -.33); list.push(piece(comb, away(comb)), piece(tail, away(tail)));
  return build(list, 3);
}

/** The moon. Shapes: 0 one eye open, 1 the cap swings out. Its thick side with the face lies to the left; the cap sits on the upper end, the lower one runs out round. */
function moon() {
  const list = [], RING = .285, SHIFT = .075, A0 = 1.26, A1 = TAU - .44, FRONT = .78, BACK = .62, fat = (a) => .070 + .142 * max(0, cos((a - 3.2) * .62)) ** 1.3;
  const tip = (a) => { const e = min(a - A0, A1 - a) * RING / .085; return e >= 1 ? 1 : sqrt(max(0, 1 - (1 - e) ** 2)); }, body = (a) => max(.0006, fat(a) * tip(a)), CAP = .085 / RING, turns = []; // both ends as round as a finger
  for (let i = 0; i < 4; i++) turns.push(A0 + CAP * (1 - cos(i / 4 * PI / 2))); for (let i = 0; i <= 24; i++) turns.push(A0 + CAP + (A1 - A0 - 2 * CAP) * i / 24); for (let i = 3; i >= 0; i--) turns.push(A1 - CAP * (1 - cos(i / 4 * PI / 2)));
  const brown = K.col(0xe2a558), baked = K.col(0xb9712f), gold = K.col(0xf2c47c);
  list.push(piece(K.part(skin(turns.length, 12, (i, j) => { const a = turns[i], q = body(a), b = j / 12 * TAU, d = RING + cos(b) * q; return [cos(a) * d + SHIFT, sin(a) * d, sin(b) * q * (sin(b) > 0 ? FRONT : BACK)]; }), (x, y, z, k) => {
    const X = x - SHIFT, d = hypot(X, y), a = (atan2(y, X) + TAU) % TAU, rim = 1 - min(1, abs(z) / (max(.03, body(a)) * .7)), n = K.noise(x * 34, y * 34, z * 34), m = K.noise(x * 9 + 2, y * 9, z * 9); // golden, darker where the heat got at it: the edge and the ends
    k.copy(brown).lerp(gold, .45 * max(0, m + .2)).lerp(baked, min(1, .62 * rim * rim * (d > RING ? 1 : .6) + .30 * max(0, -n) + .35 * (1 - tip(a)))); }, { rough: .95, fuzz: .18, glitter: .10 })));
  // The icing: one thick cushion that follows the crescent, with a round edge that runs down in soft drops
  const I0 = 1.42, I1 = A1 - .26, THICK = .034, NV = 9, reach = (a, s) => (s > 0 ? .93 + .10 * sin(a * 6.1 + .4) + .04 * sin(a * 10.3) : .90 + .075 * sin(a * 4.3 + 2)), pale = K.col(0xfff1cc), cream = K.col(0xffdf9e);
  const lay = (a, w, h) => { const q = fat(a), n = hypot(sin(w), cos(w) / FRONT), d = RING + sin(w) * q + h * sin(w) / n; return [cos(a) * d + SHIFT, sin(a) * d, cos(w) * q * FRONT + h * cos(w) / FRONT / n]; };
  list.push(piece(K.part(skin(43, NV, (i, j) => { const u = i / 42, e = 1 - cos(PI * u), a = I0 + (I1 - I0) * (.75 * u + .25 * e / 2), end = min(a - I0, I1 - a) / .30, E = end >= 1 ? 1 : sqrt(max(0, 1 - (1 - end) ** 2)), v = sin((j / (NV - 1) - .5) * PI), w = v * E * reach(a, v); return lay(a, w, -.010 + (THICK + .010) * sqrt(max(0, 1 - v ** 6)) * sqrt(E)); }, false, true),
    (x, y, z, k) => k.copy(pale).lerp(cream, .55 * smooth(-.05, .30, K.noise(x * 5 + 3, y * 5, 0)) + .35 * smooth(.13, .06, z)), { rough: .38, glitter: .40, glow: .10 })));
  /** How far to the front the icing lies at this place, and which way it looks. */
  const front = (x, y) => { const X = x - SHIFT, a = (atan2(y, X) + TAU) % TAU, w = Math.asin(max(-1, min(1, (hypot(X, y) - RING) / fat(a)))); return cos(w) * fat(a) * FRONT + THICK * .97; };
  const SWEETS = [0xff7fa8, 0x7fd0ff, 0xc29bff, 0x8fe0a0, 0xffb45e]; [[1.95, .03], [2.12, -.055], [2.34, .09], [2.42, .0], [4.02, .10], [4.12, -.04], [4.38, .045], [4.62, -.035], [4.88, .03], [5.16, -.01]].forEach(([a, o], i) => { const d = RING + o, x = cos(a) * d + SHIFT, y = sin(a) * d; list.push(piece(K.part(ball(6, 4, .0125, .029, .0125), SWEETS[i % 5], { rough: .35, glow: .06, at: [x, y, front(x, y) + .004], rot: [0, 0, i * 1.9] }))); });
  const X = -RING + SHIFT; for (const e of eye(X - .068, .058, front(X - .068, .058) - .004, .052, -.26, 0, 2)) list.push(e); for (const e of eye(X + .074, .058, front(X + .074, .058) + .003, .052, .28, 9, 2).slice(0, 1)) list.push(e); // the other eye sleeps on
  list.push(piece(K.part(line([-1, -.5, 0, .5, 1].map((t) => { const x = X + .004 + t * .036, y = -.040 + .020 * t * t; return [x, y, front(x, y) + .003]; }), .0085, 8, 4), DARK, { rough: .7 })));
  for (const s of [-1, 1]) { const x = X + .004 + s * .115; list.push(piece(K.part(ball(8, 4, .030, .021, .011), 0xff9a8a, { at: [x, -.010, front(x, -.010) - .002], rot: [0, s * .55, 0] }))); }
  // A nightcap pulled over the upper end: it stands up a little, folds over softly and hangs down with a bobble
  const c = new THREE.CatmullRomCurve3([[.030, .283, 0], [.125, .350, 0], [.222, .388, .005], [.305, .358, .015], [.348, .280, .028], [.355, .205, .040]].map(([x, y, z]) => new V(x + SHIFT, y, z))), n = 21, m = 12, lilac = K.col(0x8f7bea), sky = K.col(0xd6ccff), axis = new V(), q = new V(), t = new V();
  const sock = skin(n + 1, m, (i, j) => { const u = i / n, b = j / m * TAU; c.getPointAt(u, q); c.getTangentAt(u, t); axis.set(-t.y, t.x, 0).normalize(); const fold = bump(u, .42, .74), wide = (.140 * (1 - u) ** .72 + .020) * (1 + .035 * sin(u * 31) * smooth(.15, .5, u)), k = cos(b) < 0 ? 1 - .20 * fold : 1 + .06 * fold; return [q.x + axis.x * cos(b) * wide * k, q.y + axis.y * cos(b) * wide * k, q.z + sin(b) * wide * (1 + .08 * fold)]; }, true, true);
  const hang = (v) => { const k = smooth(.20, .37, v.x - SHIFT); v.x += .055 * k; v.y += .085 * k; v.z += .06 * k; }; let row = 0;
  list.push(piece(K.part(sock, (x, y, z, k) => k.copy(((row++ / m) | 0) % 6 < 3 ? lilac : sky), { rough: .95, fuzz: .35, glow: .05 }), null, hang));
  c.getTangentAt(0, t); const brim = K.part(new THREE.TorusGeometry(.137, .036, 7, 20), 0xfffaf6, { fuzz: .5, glow: .05 }).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), t)).translate(.034 + SHIFT, .286, 0), bob = K.part(ball(12, 8, .056), 0xfffaf6, { fuzz: .5, glow: .06, at: [.356 + SHIFT, .178, .044] }); const felt = K.part(new THREE.CircleGeometry(.137, 14), 0x6d5bc4, { rough: 1 }).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 0, -1), t)).translate(.034 + SHIFT, .286, 0); list.push(piece(brim), piece(felt), piece(bob, null, hang)); // the felt closes the cap round the biscuit
  return build(list.map(({ g: q, ways }) => piece(q, ways[0] || null, ways[1] || null)), 2);
}

/** How far the bumblebee stands turned aside, so that one sees how long it is; its head looks back at us. */
const ASIDE = -1.02;
/** The bumblebee, flying along z: [its solid parts, the wings]. Shapes: 0 awake, 1 yawns. Of the wings: 0 they hang, 1 they are thrown up. */
function bumble() {
  const list = [], honey = K.col(0xffbe3d), light = K.col(0xffdc7a), black = K.col(0x40252c), MID = -.115, LONG = .345, R = .268, fur = { rough: 1, fuzz: .55, glow: .07 };
  // The body: a chubby egg with bands of liquorice. Two rows lie close together where the colour changes, so that the edge is clean
  const edges = [-.325, -.215, -.105, .005, .115], rows = [-1, -.985, -.94, -.86, -.76]; for (const e of edges) rows.push((e - .007 - MID) / LONG, (e + .007 - MID) / LONG); for (let i = 0; i < 4; i++) rows.push((edges[i] + .055 - MID) / LONG); rows.push(.80, .90, .97, 1); rows.sort((a, b) => a - b);
  const N = 20, band = (z) => { let k = 0; for (const e of edges) if (z > e) k++; return k % 2 === 0; }; let at = 0;
  const body = skin(rows.length, N, (i, j) => { const w = rows[i], a = j / N * TAU, z = MID + w * LONG, q = R * max(1e-6, 1 - abs(w) ** 2.35) ** .5 * (1 - .05 * w) * (band(z) ? .985 : 1.01); return [sin(a) * q, cos(a) * q * .98, z + .006 * K.noise(sin(a) * 5, cos(a) * 5, i >> 1)]; }, true);
  list.push(piece(K.part(body, (x, y, z, k) => { const w = rows[(at++ / N) | 0]; if (band(MID + w * LONG)) k.copy(black); else k.copy(honey).lerp(light, .55 * smooth(-.05, .25, y) + .25 * max(0, K.noise(x * 9, y * 9, z * 9))); }, fur)));
  { const f = list[0].g.attributes.fy; for (let i = 0; i < f.count; i++) if (band(MID + rows[(i / N) | 0] * LONG)) f.setXYZ(i, .92, .02, .16); } // the dark bands are shorter in the fur
  // The head, and a soft ruff where it sits on the body
  const HR = .196, hy = .035, hz = .262, LOOK = .62, on = (az, el, out = 0) => { const q = (HR + out) * cos(el); return [sin(LOOK + az) * q, hy + sin(el) * (HR + out), hz + cos(LOOK + az) * q]; };
  list.push(piece(K.part(ball(20, 12, HR, HR * .97, HR).translate(0, hy, hz), (x, y, z, k) => k.copy(honey).lerp(light, .75 * smooth(-.10, .20, y)), fur)));
  list.push(piece(K.part(new THREE.TorusGeometry(.172, .058, 6, 20).translate(0, .012, .150), 0xfff0cf, { rough: 1, fuzz: .6, glow: .08 })));
  for (const s of [-1, 1]) {
    for (const e of eye(...on(s * .40, .09, .004), .054, LOOK + s * .40, 0, 2)) list.push(e);
    list.push(piece(K.part(ball(8, 4, .036, .025, .013), 0xff7f8f, { glow: .1, at: on(s * .74, -.18, -.001), rot: [0, LOOK + s * .74, 0] })));
    // Feelers of liquorice: they hang a little while it sleeps
    const base = on(s * .42, 1.02, -.012), out = [sin(LOOK) * .10 + s * cos(LOOK) * .055, cos(LOOK) * .10 - s * sin(LOOK) * .055], pts = [[0, 0], [.10, .075], [.45, .135], [.95, .130], [1.25, .075], [1.12, .030]].map(([o, y]) => [base[0] + out[0] * o, base[1] + y, base[2] + out[1] * o]), perk = (v) => { const h = max(0, v.y - base[1]), d = hypot(v.x - base[0], v.z - base[2]); v.y += .75 * d + .15 * h; v.x -= (v.x - base[0]) * .25; v.z -= (v.z - base[2]) * .25; };
    list.push(piece(K.part(line(pts, .0115, 11, 4), black, { rough: .45 }), perk), piece(K.part(ball(8, 5, .027), black, { rough: .35, glow: .03, at: pts.at(-1) }), perk));
    for (const [z, x] of [[.045, .115], [-.085, .125], [-.215, .105]]) list.push(piece(K.part(ball(7, 4, .030, .040, .036), black, { rough: .6, at: [s * x, -.252, z], rot: [.25, 0, s * .30] })));
  }
  list.push(piece(K.part(line([-1, -.5, 0, .5, 1].map((t) => on(t * .20, -.30 + .075 * t * t, .004)), .0085, 8, 4), DARK, { rough: .7 }), null, (v) => { v.x -= sin(LOOK) * .03; v.y += .012; v.z -= cos(LOOK) * .03; }));
  { const c = on(0, -.33, -.006), b = on(0, -.33, -.06), g = K.part(ball(10, 5, .036, .046, .016), 0x8a2f48, { at: c, rot: [.33, LOOK, 0] }), a = g.attributes.position, full = a.array.slice(); for (let i = 0; i < a.count; i++) a.setXYZ(i, ...b); let i = 0; list.push(piece(g, null, (v) => { v.fromArray(full, i++ % a.count * 3); })); } // the yawn
  const solid = build(list.map(({ g, ways }) => piece(g, ways[0] || null, ways[1] || null)), 2);
  // The wings: a large and a small one on each side
  const wings = [], poses = [[], []], q = new V(), e = new THREE.Euler(), tint = K.col(0xcfe6ff), pink = K.col(0xffd9ee), white = K.col(0xffffff);
  for (const s of [-1, 1]) for (const [long, wide, back, x, y, z, nu] of [[.43, .160, .42, .100, .222, -.02, 26], [.28, .112, .95, .095, .215, -.11, 18]]) {
    const g = fan(long, wide, .020, 3, nu, 4), p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), k = new THREE.Color();
    for (let i = 0; i < n; i++) { const o = p.getX(i) / long, v = p.getY(i) / wide; k.copy(pink).lerp(tint, smooth(.1, .7, o)).lerp(white, .7 * smooth(.72, 1, hypot(o * 2 - 1, v)) + .30 * (.5 + .5 * cos(v * PI * 4))); C.set([k.r, k.g, k.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('uv'); g.rotateX(-PI / 2); // flat, pointing out along x
    const pose = (up) => (v) => { e.set(0, s * back, s * up, 'YZX'); if (s < 0) v.x = -v.x; return v.applyEuler(e).add(q.set(s * x, y, z)); }, rest = pose(.62), v = new V(), w = new V(), N = g.attributes.normal, all = [pose(-.68), pose(1.30)];
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); const home = rest(v.clone()); all.forEach((f, h) => { f(w.copy(v)).sub(home); poses[h].push(w.x, w.y, w.z); }); p.setXYZ(i, home.x, home.y, home.z); }
    if (s < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } g.computeVertexNormals(); wings.push(g);
  }
  const glass = K.merge(wings); glass.morphAttributes.position = poses.map((a) => new THREE.Float32BufferAttribute(a, 3)); glass.morphTargetsRelative = true;
  return [solid, glass];
}
/** Clear sugar glass: the more of it one looks through, the more colour. */
function sugarGlass() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }); m.customProgramCacheKey = () => 'sugar glass';
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `vec3 gn=normalize(vNormal),ge=normalize(vViewPosition);float rim=1.-abs(dot(gn,ge));vec3 gr=inverseTransformDirection(reflect(-ge,gn),viewMatrix);
    float gl=smoothstep(.45,.08,length(gr-vec3(.38,.78,.50)));outgoingLight=outgoingLight*.55+diffuseColor.rgb*(.38+.30*rim)+vec3(1.)*gl*.45;diffuseColor.a=min(1.,.50+.45*pow(rim,1.5)+gl*.35);\n#include <opaque_fragment>`); };
  return m;
}

// ---------------------------------------------------------------- life
/** Where they sleep; how far, how high and how long they drift; how low the lowest part that counts lies below the middle, and how wide it is; from how far away the camera begins to look up (less for the one that is seen from the start anyway). */
const KINDS = [
  { id: 'puffer', at: [-1.5, -2.4], make: puffer, wide: .42, low: .36, round: 1.45, up: 1.35, time: 5.4, look: 3.6 },
  { id: 'moon', at: [4.5, -1.3], make: moon, wide: .43, low: .46, round: 2.0, up: 1.05, time: 5.8, look: 5.2 },
  { id: 'bee', at: [8.3, 2.5], make: bumble, wide: .42, low: .32, round: 1.6, up: 1.38, time: 5.2, look: 6 },
];
/** They never drift into these: [x, z, radius]. The pole with room for more round it, the play board in front of it, the box with its stairs, the nearest cake, the other figures, the floors (as a wall at x = 12). */
const KEEP = [[-8.3, -1.2, 6], [-6.3, 5.4, 6], [2, -6.4, 2.3], [-.4, -5.7, 1.9], [-4.2, -4.4, 1.9], [7.2, -9.6, 1.6], [9.5, -9.6, 1.6]], EDGE = 11.3;
const swing = (a) => atan2(sin(a), cos(a)), bump = (t, a, b) => smooth(0, a, t) * smooth(b, a + (b - a) * .25, t);

export function makeFloaters(parent) {
  const list = KINDS.map((k, i) => {
    const g = new THREE.Group(), body = new THREE.Group(), made = k.make(), [solid, clear] = Array.isArray(made) ? made : [made], mesh = new THREE.Mesh(solid, K.candy); g.add(body); body.add(mesh); parent.add(g); mesh.userData.slim = true; solid.computeBoundingSphere(); solid.boundingSphere.radius *= 1.6;
    let skin = null; if (clear) { skin = new THREE.Mesh(clear, sugarGlass()); skin.userData.slim = true; skin.renderOrder = 1; body.add(skin); clear.computeBoundingSphere(); clear.boundingSphere.radius *= 1.8; mesh.rotation.set(0, ASIDE, 0, 'YXZ'); skin.rotation.copy(mesh.rotation); }
    const home = new V(k.at[0], LOW + k.low, k.at[1]); return { ...k, i, g, body, mesh, skin, home, p: home.clone(), v: new V(), t: 0, n: -1, awake: false, cool: 0, hit: 99, dx: 0, dz: 1, side: 1, far: 1, yaw: 0, let: false, turn: 0 };
  });
  // A soft round shadow on the slab straight below each: that is where to stand
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 u;varying float a;void main(){u=uv*2.-1.;a=length(instanceMatrix[1].xyz);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;varying float a;void main(){float d=1.-smoothstep(0.,1.,length(u));gl_FragColor=vec4(.05,.04,.1,a*d*d*(3.-2.*d));}' }), list.length); shade.renderOrder = 1; shade.frustumCulled = false; shade.userData.slim = true; parent.add(shade);
  const M = new THREE.Matrix4(), one = new V(1, 1, 1), moonlight = makeMoonlight(parent), lamp = list.find((f) => f.id === 'moon');

  const free = (x, z, r) => abs(x) < EDGE - r && abs(z) < EDGE - r && KEEP.every((q) => hypot(x - q[0], z - q[1]) > q[2] + r);
  /** The place on the loop at the share u of the way, seen from its home. */
  const loopX = (f, u) => f.far * f.round * (f.dx * sin(PI * u) + f.side * f.dz * .55 * sin(TAU * u)), loopZ = (f, u) => f.far * f.round * (f.dz * sin(PI * u) - f.side * f.dx * .55 * sin(TAU * u));
  const clear = (f) => { for (let u = .08; u < .95; u += .08) { const x = f.home.x + loopX(f, u), z = f.home.z + loopZ(f, u); if (!free(x, z, .45)) return false; for (const o of list) if (o !== f && hypot(x - o.home.x, z - o.home.z) < 1.3) return false; } return true; };
  function wake(f, dx, dz) {
    const l = hypot(dx, dz); if (l > 1e-3) { f.dx = dx / l; f.dz = dz / l; }
    f.n = f.awake ? min(LAST, f.n + 1) : 0; f.awake = true; f.t = 0; f.hit = 0; f.cool = .34; f.let = false; f.far = 1; if (f.n) f.side = -f.side; if (f === lamp) moonlight.fire(f.n);
    for (let k = 0; k < 12; k++) { if (clear(f)) return; if (k % 2 === 0) f.side = -f.side; else if (k < 8) f.far *= .72; else { const x = f.dx; f.dx = f.dz; f.dz = -x; } } f.far = .15; // nowhere to go: nearly on the spot
  }
  /** How high above its home it is meant to be. */
  const height = (f) => { const u = f.t / f.time; if (f.id === 'bee') return f.up * smooth(0, .62, f.t) * smooth(1, .42, u) + .085 * sin(f.t * 7.2) * bump(u, .3, .78); if (f.id === 'moon') return f.up * smooth(0, .20, u) * smooth(1, .60, u); return f.up * smooth(0, .30, u) * smooth(1, .34, u) + .10 * sin(f.t * 5.5) * bump(u, .1, .5); };
  function sleep(f) { f.awake = false; f.n = -1; f.t = 0; f.cool = 0; }

  return {
    list, LOW, moonlight, warm: moonlight.warm,
    home() { moonlight.clear(); for (const f of list) { sleep(f); f.p.copy(f.home); f.v.set(0, 0, 0); f.hit = 99; f.turn = f.yaw = 0; } },
    /** How much the camera should look up: near one of them, asleep or on its way. */
    near(x, z) { let k = 0; for (const f of list) k = max(k, smooth(f.look, f.look * .42, min(hypot(x - f.p.x, z - f.p.z), hypot(x - f.home.x, z - f.home.z)))); return k; },
    /** One step of the physics. `who`: the figure's id. Changes the player's speed when he meets one in the air; `sound(f)`: it has been hit, note f.n; `sigh(f)`: the fish lets its air out. */
    step(dt, time, pos, vel, grounded, who, heading, sound, sigh) {
      const crown = pos.y + (CROWN[who] || 2.6) - DENT;
      for (const f of list) {
        const ex = f.p.x - pos.x, ez = f.p.z - pos.z, d = hypot(ex, ez); if (!f.awake && d > FAR) continue;
        f.cool -= dt; f.hit += dt;
        if (f.awake) {
          f.t += dt; if (f.id === 'puffer' && !f.let && f.t > 1.75) { f.let = true; if (d < FAR) sigh(f); }
          const u = min(1, f.t / f.time), x = f.home.x + loopX(f, u), z = f.home.z + loopZ(f, u), y = f.home.y + height(f), k = 26, c = 2 * sqrt(k); // a soft spring pulls it along its way, so that a new hit bends the way instead of breaking it
          f.v.x += ((x - f.p.x) * k - f.v.x * c) * dt; f.v.y += ((y - f.p.y) * k * 1.6 - f.v.y * c * 1.265) * dt; f.v.z += ((z - f.p.z) * k - f.v.z * c) * dt; f.p.addScaledVector(f.v, dt); f.p.y = max(f.home.y, f.p.y);
          if (u >= 1 && hypot(f.p.x - f.home.x, f.p.y - f.home.y, f.p.z - f.home.z) < .03 && f.v.length() < .1) sleep(f);
        } else { const k = 1 - exp(-dt * 3); f.p.x += (f.home.x - f.p.x) * k; f.p.z += (f.home.z - f.p.z) * k; f.p.y += (f.home.y + .06 + .06 * sin(time * 1.5 + f.i * 2.1) - f.p.y) * k; } // bobs in its sleep, never below its place
        // His hat, or his side while he is in the air. Only a jump reaches: they hang above every hat
        if (grounded || f.cool > 0) continue; const w = f.wide + .20; if (d > w) continue; const under = f.p.y - f.low * sqrt(max(0, 1 - (max(0, d - .12) / w) ** 2)); if (crown < under || pos.y + .5 > f.p.y + f.low) continue;
        const sp = hypot(vel.x, vel.z), hx = ex + (sp > .4 ? vel.x / sp : sin(heading)) * .5, hz = ez + (sp > .4 ? vel.z / sp : cos(heading)) * .5; wake(f, hx, hz); f.v.y = max(f.v.y, 1.2); f.v.x += f.dx * .9; f.v.z += f.dz * .9;
        if (vel.y > .6) vel.y = .6; vel.x *= .72; vel.z *= .72; sound(f); // the jump ends softly against it; the rest of it he keeps
      }
    },
    /** Once for every picture. `yaw`: where the camera stands; they show it their faces. */
    show(dt, time, at, yaw, height = 800) {
      moonlight.update(dt, lamp.p, lamp.awake ? smooth(.96, .7, lamp.t / lamp.time) : 0, height);
      for (const f of list) {
        const { mesh, body, g, hit, t } = f, m = mesh.morphTargetInfluences, u = f.awake ? min(1, t / f.time) : 1; if (abs(f.p.x - at.x) + abs(f.p.z - at.z) > 40) continue;
        g.position.copy(f.p); f.yaw += swing(yaw + .22 * sin(time * .37 + f.i * 2) - f.yaw) * (1 - exp(-dt * 3)); const jolt = exp(-hit * 5.5) * sin(hit * 24), breath = sin(time * 1.5 + f.i * 2.1); body.scale.set(1, 1, 1); body.position.set(0, 0, 0);
        const open = f.awake ? smooth(0, .07, t) * smooth(1, .90, u) : 0, lean = min(.35, hypot(f.v.x, f.v.z) * .13);
        if (f.id === 'puffer') {
          const fat = f.awake ? (1 - exp(-t * 16) * cos(t * 19)) * smooth(4.4, 1.7, t) : 0, s = 1 + .012 * breath * (1 - open); m[0] = max(0, fat + .03 + .03 * breath); m[1] = open; m[2] = f.awake ? .5 + .5 * sin(t * (t < 1.7 ? 26 : 13)) : .22 + .18 * sin(time * 1.9);
          body.scale.set(s - jolt * .10, s + jolt * .16, s - jolt * .10); body.rotation.set(.05 * breath, f.yaw, sin(t * 7) * .22 * bump(u, .06, .8) * open + .05 * sin(time * .9), 'YXZ'); if (f.let && u < .85) body.position.x = .02 * sin(t * 47); // it trembles while the air goes out
        } else if (f.id === 'moon') {
          m[0] = open; m[1] = .5 + .5 * sin(time * 1.3) * .5 + (f.awake ? .9 * exp(-t * .9) * sin(t * 6.2) : 0); const spin = f.awake ? TAU * smooth(.10, 2.3, t) : 0, ring = f.awake ? .52 * exp(-t * .85) * sin(t * 6.2) : 0; // rings like a bell and turns once
          body.rotation.set(.06 * breath * .4, f.yaw + spin, ring + .05 * breath, 'YXZ'); body.position.set(-ring * .22, 0, 0); body.scale.setScalar(1 + jolt * .05);
        } else {
          // Shoots up in a wobbling spiral, one loop, then in little dips; the wings hang while it sleeps, and its chest rises as it snores
          const fly = f.awake ? smooth(0, .05, t) * smooth(1, .88, u) : 0, beat = sin(time * 74), wing = f.skin.morphTargetInfluences, turn = f.awake ? TAU * smooth(.74, 1.46, t) : 0, whirl = f.awake ? smooth(0, .12, t) * smooth(.95, .55, t) : 0, fwd = f.yaw + ASIDE;
          m[0] = open; m[1] = f.awake ? smooth(.74, .81, u) * smooth(.95, .88, u) : 0; wing[0] = (1 - fly) * (.88 + .10 * breath) + fly * (.22 - .22 * beat); wing[1] = fly * (.34 + .34 * beat); mesh.rotation.x = f.skin.rotation.x = -turn + (1 - fly) * (.10 + .05 * breath);
          body.rotation.set(0, f.yaw + .55 * whirl * sin(t * 13), .20 * whirl * sin(t * 17) + .07 * fly * sin(t * 7.2 + 1), 'YXZ'); body.position.set(.13 * whirl * sin(t * 15) + .17 * sin(turn) * sin(fwd), .17 * (1 - cos(turn)), .13 * whirl * (1 - cos(t * 15)) + .17 * sin(turn) * cos(fwd));
          const chest = (1 - fly) * .022 * breath; body.scale.set(1 + chest - jolt * .08, 1 + chest + jolt * .13, 1 + chest - jolt * .08);
        }
        if (lean > .01 && f.id !== 'moon') { const a = atan2(f.v.x, f.v.z) - f.yaw; body.rotation.x += lean * cos(a); body.rotation.z -= lean * sin(a); }
        const high = f.p.y - f.low - LOW, s = 1.15 + .28 * high; M.makeScale(s, .52 - .16 * min(1.6, high), s); M.setPosition(f.p.x, .028, f.p.z); shade.setMatrixAt(f.i, M);
      }
      shade.instanceMatrix.needsUpdate = true;
    },
  };
}
