// Flora, after her design sheet: a round knitted beanie with zigzags, a ribbed collar, a dotted dress, suede boots, an open friendly face
// and long golden hair, modelled lock by lock. Skeleton, arms and movements are the ones in character.js; wool, skin and textures come from bolle.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, chainSkin, sculpt, smin, ellipsoid, capsule, curve, lerp, clamp, smooth } from './geo.js';
import { seq, canvas, weave, grain, fluff, patch, fuzz, mix, shift, contrast, wool, skinOf, shells, rest } from './bolle.js';

const { sin, cos, PI, abs, sign, pow, sqrt, hypot, max, min, floor } = Math, TAU = PI * 2, D = PI / 180, V3 = THREE.Vector3;
const memo = {}, once = (k, f) => (memo[k] ||= f());
export { shells, rest };
const round = (a, p, q) => [sign(cos(a)) * pow(abs(cos(a)), p), sign(sin(a)) * pow(abs(sin(a)), q)];
/** Even steps along a rounded box, w wide and h high. */
const box = (w, h, p, q) => { const P = [], N = 720; let l = 0, o; for (let i = 0; i <= N; i++) { const c = round(i / N * TAU - PI, p, q); if (o) l += hypot((c[0] - o[0]) * w, (c[1] - o[1]) * h); P.push([l, ...c]); o = c; } return (v) => { let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (P[m][0] < v * l) a = m; else b = m; } const k = (v * l - P[a][0]) / (P[b][0] - P[a][0] || 1); return [lerp(P[a][1], P[b][1], k), lerp(P[a][2], P[b][2], k)]; }; };

// ---------------------------------------------------------------- hat

/** The hat sits tilted, up in front: height along its own axis, from the middle of its edge. */
const TILT = .41, MID = .160, tilt = (x, h, z) => [x, MID + h * cos(TILT) + z * sin(TILT), z * cos(TILT) - h * sin(TILT)];
const DOME = [[-.05, .322], [.03, .338], [.10, .341], [.17, .335], [.24, .315], [.30, .285], [.355, .245], [.405, .193], [.445, .133], [.466, .070], [.475, .001]];
const WAY = [0]; for (let i = 1; i < DOME.length; i++) WAY.push(WAY[i - 1] + hypot(DOME[i][0] - DOME[i - 1][0], DOME[i][1] - DOME[i - 1][1]));
const HIGH = WAY.at(-1), CROWN = curve(DOME.map((q, i) => [WAY[i] / HIGH, ...q])), UPTO = curve(DOME.map(([h], i) => [h, WAY[i] / HIGH]));
export const crown = (nu = 52, nv = 26) => surface(nu, nv, (u, v) => { const [h, r] = CROWN(v), th = u * TAU, k = 1 + .010 * sin(th * 3 + 1) * smooth(.9, .3, v); return tilt(sin(th) * r * k, h, cos(th) * r * k); });
/** How far a point follows the joints of the hat: only the top gives a little. */
export const give = (v) => smooth(.25, 1, v);
const up = (h) => { const [, y, z] = tilt(0, h, 0); return [y, z]; };
export const joints = [up(0), up(.16), up(.45), up(.46)];
export const pomAt = [0, .075 * cos(TILT), -.075 * sin(TILT)];
const PANELS = 21, EDGE = box(.045, .15, .42, .5), puff = (q, n) => { const k = abs((q * n) % 1 - .5) * 2; return 1 - pow(k, 5); };
/** The inside of the hat: seen from below when she throws her head back. */
const lid = () => { const g = surface(32, 3, (u, v) => { const th = u * TAU, r = .335 * v; return tilt(sin(th) * r, .05 * (1 - v), cos(th) * r); }), n = g.attributes.normal; g.index.array.reverse(); for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; return g; };
export const brim = (nu, nv, grow) => (nu ? band(nu, nv, grow) : mergeGeometries([band(), lid()]));
const band = (nu = PANELS * 6, nv = 12, grow = 0) => surface(nu, nv, (u, v) => {
  const th = u * TAU, [ca, sa] = EDGE(v), face = smooth(-.2, .6, ca), r = .334 + ca * (.024 + grow) + face * (.013 * puff(u, PANELS) - .006) + .006 * face * (1 - sa * sa);
  return tilt(sin(th) * r, sa * (.076 + grow) + .003 * sin(th * 5 + 1), cos(th) * r);
});
/** One ball of short, thick wool: lumpy, no two tufts alike; the yarn itself is drawn by its material. */
export const pompom = (fine = true) => once('pom' + fine, () => { const g = new THREE.IcosahedronGeometry(.128, fine ? 10 : 7), p = g.attributes.position, bump = (x, y, z, f, o) => sin(x * f + 2.1 * sin(y * f * .7 + o)) * sin(y * f + 1.7 * sin(z * f * .8 + o)) * sin(z * f + 1.9 * sin(x * f * .6 + o)); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .128, y = p.getY(i) / .128, z = p.getZ(i) / .128, k = 1 + .08 * bump(x, y, z, 9, 1) + .08 * bump(x, y, z, 17, 4); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return g; });

// ---------------------------------------------------------------- collar, dress, belt

const RIBS = 20, RING = box(.05, .22, .40, .45);
/** The collar: panels side by side with deep seams, wide at the top, higher at the back. Seen from its joint. */
export const scarf = (G, nu = RIBS * 5, nv = 16, grow = 0) => surface(nu, nv, (u, v) => {
  const th = u * TAU, [ca, sa] = RING(v), f = (cos(th) + 1) / 2, face = smooth(-.2, .6, ca), hh = lerp(.112, .108, f), cy = lerp(.092, .010, f);
  const r = .248 + .030 * sa + ca * (.028 + grow) + face * (.012 * puff(u, RIBS) - .005) + .012 * face * (1 - sa * sa) + .005 * sin(th * 3 + 2);
  return [sin(th) * r, cy + sa * (hh + grow) + .004 * sin(th * 4), cos(th) * r * .98 + .006 + .012 * f];
});
/** Her neck, seen from the joint of the collar: it closes the collar and goes up into the head, so that nobody looks down into the dress when she throws the head back. */
const NECK = curve([[0, .262, .000], [.22, .235, .040], [.42, .190, .066], [.58, .160, .100], [.74, .150, .150], [1, .146, .240]]);
export const neck = () => rest(surface(36, 14, (u, v) => { const [r, y] = NECK(v), th = u * TAU; return [sin(th) * r, y, cos(th) * r * .96 + .008]; }), 1);
/** Height from the hips and radius. */
const LINE = [[.47, .12], [.455, .19], [.42, .238], [.35, .262], [.24, .264], [.10, .276], [0, .290], [-.12, .315], [-.22, .338], [-.29, .348], [-.325, .347], [-.347, .334], [-.354, .315]];
const ARC = [0]; for (let i = 1; i < LINE.length; i++) ARC.push(ARC[i - 1] + hypot(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1]));
const LONG = ARC.at(-1), SHAPE = curve(LINE.map((q, i) => [ARC[i] / LONG, ...q])), GIRTH = curve([...LINE].reverse()), DEEP = .93, FORTH = .012;
const along = (y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (SHAPE(m)[0] > y) a = m; else b = m; } return a; };
/** On the grid of tunicGeometry (65 x 41, the last rows inside), which drape() relies on. */
export function shirt() {
  const g = surface(64, 40, (u, v) => {
    const th = u * TAU, out = v <= .825, s = out ? min(1, v / .825) : 1; let [y, r] = SHAPE(s);
    if (!out) { const q = (v - .825) / .175; y = lerp(-.346, -.16, q); r = lerp(.296, .285, q); }
    r *= 1 + .008 * smooth(.6, 1, s) * sin(th * 5 + .7); return [sin(th) * r, y + .815, cos(th) * r * DEEP + FORTH];
  });
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - min(1, uv.getY(i) / .825)); return g;
}
const WAIST = .004, strapAt = (th, out) => { const r = GIRTH(WAIST)[0] + out; return [sin(th) * r, WAIST + .815, cos(th) * r * DEEP + FORTH]; };
export const belt = () => surface(56, 10, (u, v) => {
  const th = u * TAU, [cx, cy] = round(v * TAU - PI, .5, .5), y = WAIST + cy * .025, r = GIRTH(y)[0] + .005 + cx * .010; return [sin(th) * r, y + .815, cos(th) * r * DEEP + FORTH];
});
/** A square buckle with a pin. */
export const buckle = () => {
  const [, y, z] = strapAt(0, 0), a = surface(44, 6, (u, v) => { const [x, q] = round(u * TAU, .32, .32), b = v * TAU, R = 1 + .115 * cos(b); return [x * .056 * R, y + q * .041 * (1 + .155 * cos(b)), z + .024 + .0085 * sin(b)]; });
  const b = new THREE.CapsuleGeometry(.0042, .05, 3, 8).rotateZ(PI / 2).translate(-.022, y, z + .027), c = new THREE.CylinderGeometry(.0085, .0085, .082, 10).translate(-.056, y, z + .024); return mergeGeometries([a, b, c].map((g) => g.index ? g.toNonIndexed() : g));
};
/** A little cap sleeve with a rolled edge. */
export const sleeve = () => { const S = curve([[0, .100], [.5, .102], [.8, .108], [.93, .110], [1, .100]]), g = surface(28, 14, (u, v) => {
  const th = u * TAU, out = v < .74, s = out ? v / .74 : 1, q = out ? 0 : (v - .74) / .26, r = (s < .6 ? pow(max(0, 1 - pow(1 - s / .6, 2.2)), .62) : 1) * S(s)[0] * (1 - .20 * q); return [sin(th) * r * .92, .078 - (.170 - .035 * sin(th)) * s + .06 * q, cos(th) * r * .95];
}); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - min(1, uv.getY(i) / .74)); return g; };

// ---------------------------------------------------------------- face

const NOSE = [0, -.050, .322];
const face = (x, y, z) => {
  const ax = abs(x); let d = ellipsoid(x, y + .005, z, .286, .262, .292); d = smin(d, ellipsoid(ax - .135, y + .075, z - .150, .135, .115, .125), .08); d = smin(d, ellipsoid(x, y + .15, z - .17, .13, .075, .11), .08);
  const n = smin(capsule(x, y, z, [0, .075, .262], [NOSE[0], NOSE[1] + .015, NOSE[2] - .005], .020, .054), ellipsoid(x, y - NOSE[1], z - NOSE[2], .070, .062, .068), .03); return smin(smin(d, ellipsoid(ax - .050, y + .062, z - .288, .038, .034, .040), .035), n, .045);
};
/** How far forward her skin is at this place. */
const front = (x, y) => { let a = 0, b = .5; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (face(x, y, m) < 0) a = m; else b = m; } return a; };
export const head = () => once('head', () => rest(sculpt((x, y, z) => max(face(x, y, z), -.10 - z, y - .275), [-.33, -.30, -.13], [.33, .30, .44], .022)));
export const eyeAt = (E, s, out = 0) => { const z = front(E.x, E.y), e = .02, nx = (front(E.x + e, E.y) - front(E.x - e, E.y)) / (2 * e), ny = (front(E.x, E.y + e) - front(E.x, E.y - e)) / (2 * e); return { at: [s * E.x, E.y, z + out], turn: [Math.atan(ny) * .8, s * Math.atan(-nx) * .8, 0] }; };
/** A round, pale disc that glows. */
export const eye = () => { const g = new THREE.SphereGeometry(.0395, 24, 10), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(0xfff6b4), b = new THREE.Color(0xe9cf6c), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .0395, y = p.getY(i) / .0395; q.copy(a).lerp(b, smooth(.86, 1, hypot(x, y)) * .8 + .12 * smooth(.2, -.9, y)); q.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.scale(1, 1, .34); };
/** The edge of her left ear, traced from the sheet: how far out (front view), the height, how far back (side view); pixels from the middle of the head. From the tip round behind and below, then up along the hat. */
const EDGE3 = [[250, 950, 121], [261, 962, 131], [257, 980, 130], [249, 1005, 124], [242, 1030, 118], [236, 1048, 112], [227, 1068, 102], [213, 1085, 87], [197, 1094, 72], [181, 1097, 54], [174, 1092, 37], [174, 1080, 24], [180, 1063, 16], [184, 1042, 12], [185, 1018, 11], [185, 1000, 14], [185, 984, 24], [189, 973, 43], [200, 965, 62], [217, 957, 82], [236, 951, 104]];
/** Where the ears sit and how they are turned at rest; the outline is laid out for that. */
export const EAR = { at: [.362, .037, -.075], rest: [13, 0, -38] };
/** Across the ear, from the bottom of the hollow over the thick rim to the round back: [how far out towards the edge, height, light through the rim]. */
const CUP = curve([[0, 0, -.058, 1], [.12, .30, -.053, 1], [.24, .56, -.036, .9], [.35, .73, -.014, .55], [.44, .84, .004, .1], [.52, .925, .010, -.1], [.60, .985, .003, -.5], [.67, 1, -.012, -.6], [.74, .965, -.027, -.2], [.82, .84, -.044, 0], [.91, .52, -.066, 0], [1, 0, -.076, 0]]);
const earShape = () => once('earShape', () => {
  const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...EAR.rest.map((a) => a * D), 'YXZ')).invert(), P = EDGE3.map(([x, y, z]) => new V3((x - (x - 184) * .03) * .00213 - EAR.at[0], (1892 - (y - 1020) * .97 - 1020) * .00213 - 1.72 - EAR.at[1], -(z + 5 + max(0, z - 60) * .10) * .00213 - EAR.at[2]).applyMatrix4(R)), C = new THREE.CatmullRomCurve3(P, true, 'centripetal'), O = C.getSpacedPoints(40).slice(0, 40), M = O.reduce((a, q) => a.add(q), new V3()).divideScalar(40), n = new V3();
  O.forEach((q, i) => { const a = q.clone().sub(M), b = O[(i + 1) % 40].clone().sub(M); n.add(a.cross(b)); }); n.normalize(); const tip = P[0].clone().sub(M), front = new V3(.6, 0, .8).applyMatrix4(R); if (n.dot(front) < 0) n.negate(); M.addScaledVector(tip, -.10);
  const into = new V3(-1, 0, .10).applyMatrix4(R).normalize(), to = new V3(-.56, 0, .83).applyMatrix4(R).normalize(), most = Math.max(...O.map((q) => q.clone().sub(M).dot(to))); return { O, M, n, tip, into, to, most }; // into the head; and the side of the ear that is turned to the hat
});
/** A middle joint of the ear, for its soft tip. */
export const earTip = () => { const { M, tip } = earShape(); return M.clone().addScaledVector(tip, .25).toArray(); };
/** Across the ear at the share u of its edge and v of the way over it. */
const leaf = ({ O, M, n, tip }, u, v) => { const [k, h] = CUP(v), q = O[Math.round(u * 40) % 40], x = q.x - M.x, y = q.y - M.y, z = q.z - M.z, far = clamp((x * tip.x + y * tip.y + z * tip.z) / tip.lengthSq()), t = lerp(1, .62, far * k); return [M.x + x * k + n.x * h * t, M.y + y * k + n.y * h * t, M.z + z * k + n.z * h * t]; };
/** The root behind the ear, hidden by the leaf: it begins on the back of the ear itself, all the way round, draws together softly and goes into the hat as a round stem. No edge and no gap: the ear is fast there. */
const root = (E, turned) => {
  const { M, n, into, to, most } = E, A = M.clone().addScaledVector(to, most * .30).addScaledVector(n, -.062), a = new V3(), b = new V3(), c = new V3(), g = surface(40, 14, (u, v) => {
    a.set(...leaf(E, turned ? 1 - u : u, .895)).addScaledVector(n, .006); b.copy(a).sub(A); b.addScaledVector(into, -b.dot(into)).setLength(.074).add(A); c.copy(b).addScaledVector(into, .21); b.addScaledVector(into, .012);
    return a.multiplyScalar((1 - v) * (1 - v)).addScaledVector(b, 2 * v * (1 - v)).addScaledVector(c, v * v).toArray(); }), p = g.attributes.position, m = g.attributes.normal, at = 7 * 41 + 5;
  b.set(p.getX(at), p.getY(at), p.getZ(at)).sub(A); b.addScaledVector(into, -b.dot(into)); if (!turned && b.x * m.getX(at) + b.y * m.getY(at) + b.z * m.getZ(at) < 0) return root(E, true); return rest(chainSkin(g, () => 0));
};
/** Her own ears: a plump leaf, hollow in front, with a soft rolled rim and a round back. */
export const ear = () => {
  const E = earShape(), { O, M, n, tip } = E, N = 40, L = tip.lengthSq(), g = surface(N, 18, (u, v) => leaf(E, u, v));
  { const a = O[0].clone().sub(M).cross(O[1].clone().sub(M)); if (a.dot(n) > 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } const m = g.attributes.normal.array; for (let i = 0; i < m.length; i++) m[i] *= -1; } }
  { const m = g.attributes.normal; for (let i = 0; i <= N; i++) { m.setXYZ(i, n.x, n.y, n.z); m.setXYZ(18 * (N + 1) + i, -n.x, -n.y, -n.z); } } // the two middles
  const uv = g.attributes.uv; chainSkin(g, (x, y, z) => smooth(-.25, .85, ((x - M.x) * tip.x + (y - M.y) * tip.y + (z - M.z) * tip.z) / L)); return mergeGeometries([rest(g, 1, (i) => CUP(uv.getY(i))[2]), root(E)]);
};

// ---------------------------------------------------------------- boots, origin at the ankle, sole at y = -.33 like the others

const side = (x, y, z) => [(x * .9 + z * .9 + y * .3) / .3, (y * 1.1 - z * .5 + x * .2) / .3];
const cast = (step) => sculpt((x, y, z) => {
  const q = (z + .045) / 1.22, shaft = max(capsule(x, y, q, [0, .2, 0], [0, -.24, 0], .124, .150), y - .012), toe = ellipsoid(x, y + .205, z - .195, .166, .140, .172), mid = ellipsoid(x, y + .24, z - .05, .146, .13, .2);
  let d = smin(shaft, mid, .08); d = smin(d, toe, .06); d = smin(d, hypot(hypot(x, q) - .122, y + .006) - .024, .018); d = max(d, -.285 - y); return max(d, -max(hypot(x, q) - .102, -(y + .1)));
}, [-.21, -.32, -.26], [.21, .07, .42], step, side);
export const boot = () => once('boot', () => cast(.026));
export const bootFur = () => once('bootFur', () => shells(cast(.042), 2, .010));
const plan = (th, grow) => { const z = .082 + cos(th) * (.286 + grow), w = z > .1 ? .166 : lerp(.146, .166, smooth(-.12, .1, z)); return [sign(sin(th)) * pow(abs(sin(th)), .82) * (w + grow), z]; };
export const sole = () => once('sole', () => { const g = surface(52, 12, (u, v) => {
  if (v === 0 || v === 1) return [0, v ? -.33 : -.27, .05]; const a = (v - 1 / 12) / (10 / 12) * PI - PI / 2, [x, z] = plan(u * TAU, -.002 + .013 * pow(max(0, cos(a)), .3)); return [x, lerp(-.274, -.33, (sign(sin(a)) * pow(abs(sin(a)), .4) + 1) / 2), z];
}); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, ...side(p.getX(i), p.getY(i), p.getZ(i))); return g; });

// ---------------------------------------------------------------- hair

/** The hair lies on a mantle round the head and down the back: angle (0 straight behind, 90 to her left, 180 in front), height from the middle of the head. */
const WIDE = curve([[-1.12, .27], [-.95, .31], [-.82, .365], [-.65, .410], [-.48, .420], [-.34, .405], [-.22, .378], [-.10, .345], [0, .334], [.2, .325]]), BACK = curve([[-1.12, .37], [-.95, .405], [-.8, .415], [-.6, .425], [-.42, .405], [-.25, .372], [-.14, .345], [0, .325], [.2, .32]]), FRONT = curve([[-.4, .33], [-.2, .30], [0, .298], [.1, .296], [.2, .282], [.3, .25]]);
const reach = curve([[-1.05, 46], [-.75, 54], [-.48, 66], [-.25, 86], [0, 100]]);
const edge = (z) => MID - .076 * cos(TILT) + z * sin(TILT); // the lower edge of the hat at this depth
const on = (a, y, o = 0) => { const s = sin(a * D), c = cos(a * D), q = edge(-c * .33), out = o - (o + .058) * smooth(q - .10, q + .015, y), w = WIDE(y)[0] + out, d = (c > 0 ? BACK(y)[0] : FRONT(y)[0]) + out; return new V3(s * w, y, -c * d); };
const LEVELS = [-.12, -.34, -.56, -.78, -1.0], CHAINS = 7;
const jointAt = (c, j) => on((c / (CHAINS - 1) * 2 - 1) * reach(LEVELS[j])[0], LEVELS[j], -.02);

/** One lock along points [angle, height, out] or places in space; `w` half its width. The strands in it, and where each of them ends, come from the material:
 * `lock` holds tone, light (0 deep between the others), place across and place along; `along` is the direction of the strands. */
function lock(pts, w, { thick = .5, tone = .5, deep = 0, seed = 1, nu = 7, nv = 24, root = .7, turn = .22, curl = 0, melt = .34, ends = 1, rim = 0 } = {}) {
  const P = pts.map((q) => (q.isVector3 ? q : on(...q))), C = new THREE.CatmullRomCurve3(P, false, 'centripetal'), L = C.getLength(), T = new V3(), N = new V3(), B = new V3(), Q = new V3(), F = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, e = min(.04, v, 1 - v); C.getPointAt(v, Q); if (e > 0) Q.multiplyScalar(.4).addScaledVector(C.getPointAt(v - e, T), .3).addScaledVector(C.getPointAt(v + e, T), .3); C.getPointAt(min(1, v + .025), T).sub(C.getPointAt(max(0, v - .025), N)).normalize(); /* bends are round */ N.set(Q.x / .2, 0, Q.z / .16).normalize(); const O = N.clone(); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    const t = turn * sin(v * 5 + seed) + curl * v * v, ca = cos(t), sa = sin(t); const n = N.clone().multiplyScalar(ca).addScaledVector(B, sa), b = B.clone().multiplyScalar(ca).addScaledVector(N, -sa);
    F.push([Q.clone(), n, b, w * lerp(root, 1, smooth(0, .3, v)) * (1 + .07 * sin(v * 9 + seed * 2)) * (ends ? pow(max(0, 1 - pow(v, 2.1)), .92) : lerp(1, .55, pow(abs(v * 2 - 1), 3))) + .0008, T.clone(), O]);
  }
  const A = (u) => lerp(-.55, PI + .55, u), g = surface(nu, nv, (u, v) => { const [q, n, b, r] = F[Math.round(v * nv)], a = A(u), x = cos(a) * r, z = sin(a) * r * thick; return [q.x + b.x * x + n.x * z, q.y + b.y * x + n.y * z, q.z + b.z * x + n.z * z]; }, false);
  const uv = g.attributes.uv, no = g.attributes.normal, a = new Float32Array(uv.count * 4), d = new Float32Array(uv.count * 3), wrap = w * 2.6 / .13;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), f = F[Math.round(v * nv)], up = sin(A(u)); a[i * 4] = tone; a[i * 4 + 1] = (1 - deep) * lerp(.16, 1, smooth(-.62, 1.02 + .1 * rim, up)) * lerp(.55, 1, smooth(0, .14, v)); a[i * 4 + 2] = u; a[i * 4 + 3] = ends ? v : min(v, .5); f[3 + 1].toArray(d, i * 3);
    N.set(no.getX(i), no.getY(i), no.getZ(i)).lerp(f[5], melt).normalize().toArray(no.array, i * 3); uv.setXY(i, u * wrap + seed * .37, v * L / 1.3 + seed * .213); // neighbours share a part of their light, so that they melt together
  }
  g.setAttribute('lock', new THREE.BufferAttribute(a, 4)); g.setAttribute('along', new THREE.BufferAttribute(d, 3)); return g;
}
/** The back as on the sheet, read off the picture: points in pixels, half width, how far out, options. */
const BACKS = [
  [[[540, 60], [570, 150], [610, 240], [660, 330]], 60, .012], [[[830, 190], [775, 268], [720, 330], [650, 395], [580, 465], [520, 540]], 54, .044, { tip: 0, turn: .1, arc: 1 }], [[[560, 280], [505, 380], [500, 470], [590, 550], [670, 610], [690, 700]], 52, .026],
  [[[430, 60], [400, 220], [335, 400], [365, 540], [480, 640], [555, 740], [560, 830]], 74, .016], [[[330, 300], [270, 470], [290, 620], [400, 710], [510, 790]], 72, .006], [[[715, 420], [760, 560], [745, 700], [680, 830], [600, 960]], 66, .022],
  [[[640, 600], [610, 720], [545, 850], [545, 960], [600, 1050], [605, 1120], [550, 1190]], 46, .018], [[[200, 400], [185, 570], [250, 720], [310, 850], [290, 960], [245, 1050]], 56, .010], [[[860, 400], [950, 540], [910, 690], [840, 820], [835, 930], [850, 1020]], 62, .010],
  [[[240, 60], [225, 170], [270, 260], [330, 320]], 58, .022], [[[170, 30], [140, 190], [150, 330], [120, 460]], 48, .012], [[[930, 20], [965, 190], [945, 330], [900, 400]], 54, .012], [[[790, 60], [830, 210], [880, 330], [850, 400]], 58, .020], [[[690, 50], [740, 160], [760, 280], [800, 420]], 46, .006],
  [[[330, 740], [370, 880], [365, 1000], [310, 1070], [235, 1100]], 42, .006], [[[430, 760], [425, 920], [490, 1070], [575, 1210]], 48, .010], [[[720, 860], [765, 980], [755, 1080], [700, 1150]], 40, .006], [[[800, 940], [848, 1020], [835, 1100], [775, 1135]], 22, .012, { nu: 6 }],
  [[[115, 400], [85, 560], [150, 720], [225, 850], [215, 930]], 52, .012], [[[1000, 420], [1035, 550], [985, 690], [905, 810], [880, 900]], 54, .012], [[[610, 930], [590, 1010], [560, 1090], [600, 1150]], 36, .0], [[[480, 560], [470, 700], [500, 830], [500, 960], [470, 1060]], 50, -.006], [[[640, 380], [625, 470], [660, 560], [640, 660]], 48, .0],
];
const back = ([px, py], out) => { const x = -(px - 565) * .000852, y = .035 - py * .000852, r = WIDE(y)[0] + out; return [Math.asin(clamp(x / r, -.985, .985)) / D, y, out]; };
/** The hair parts in front, a little to her left, frames the face and falls down behind the shoulders. */
const FACE = [
  [[[172, .262, .004], [190, .222, .020], [212, .150, .024], [234, .062, .020], [250, -.030, .016], [262, -.120, .016], [268, -.215, .010]], .046], [[[176, .280, .006], [198, .240, .030], [222, .170, .034], [246, .080, .034], [262, -.020, .032], [270, -.130, .026], [270, -.24, .008]], .050], [[[182, .275, .0], [206, .200, .012], [226, .105, .012], [240, .010, .008], [250, -.085, .004], [256, -.17, .0]], .030],
  [[[170, .268, .004], [154, .225, .020], [134, .155, .024], [116, .060, .022], [104, -.050, .020], [98, -.150, .018], [94, -.235, .010]], .040], [[[166, .285, .006], [146, .238, .032], [124, .165, .036], [106, .070, .036], [95, -.040, .034], [92, -.140, .024], [91, -.25, .006]], .048], [[[166, .262, .0], [146, .195, .010], [128, .110, .010], [114, .015, .006], [106, -.080, .002], [101, -.17, .0]], .026],
];
const SIDES = [ // behind the braids, on her left, mirrored with small differences on the right
  [[[92, .10, .0], [84, -.06, .022], [90, -.20, .034], [78, -.36, .036], [68, -.50, .030], [72, -.64, .02], [60, -.80, .01], [62, -.90, .012]], .058], [[[74, .06, .0], [66, -.10, .026], [76, -.25, .034], [64, -.40, .034], [52, -.54, .030], [58, -.68, .02], [48, -.86, .01]], .056],
];
/** A loose braid from under the hat, past the ear and down over the shoulder; its last part comes undone. `s`: 1 her left, -1 her right. */
const PLAIT = curve([[0, 116, .12, -.02], [.12, 112, .02, -.012], [.28, 106, -.12, .008], [.45, 99, -.27, .022], [.62, 91, -.42, .022], [.78, 83, -.57, .016], [.9, 75, -.70, .01], [1, 68, -.82, .008]]);
function plait(s, k) {
  const n = 22, X = new V3(), R = new V3(), at = (q) => { const [a, y, o] = PLAIT(q); return on(s * a, y, o); };
  return Array.from({ length: n + 1 }, (_, i) => {
    const q = i / n, c = at(q), f = TAU * (1.5 * q + k / 3 + (s < 0 ? .22 : 0)), open = smooth(.66, 1, q), A = .047 * smooth(-.05, .14, q) * lerp(1, .8, open), B = .026 * smooth(0, .14, q) * (1 - open * .7);
    X.copy(at(min(1, q + .02))).sub(at(max(0, q - .02))).normalize(); R.set(c.x / .2, 0, c.z / .16).normalize(); X.cross(R).normalize(); const w = -.80 * s, ca = cos(w), sa = sin(w), x = A * sin(f), z = B * sin(2 * f); // its broad side looks half forwards, to be seen as a braid from in front too
    return c.addScaledVector(X, x * ca - z * sa).addScaledVector(R, (x * sa) * 1 + z * ca);
  });
}
function wig() {
  const G = [], r = seq(23), add = (...a) => G.push(lock(...a));
  { // a dark lining, so that no light shows between the locks
    const g = surface(24, 10, (u, v) => { const y = lerp(.12, -.80, v), a = (u * 2 - 1) * (reach(y)[0] * lerp(1.02, .80, v) + 34 * smooth(-.09, .06, y)); return on(a, y, -.018 - .030 * v).toArray(); }, false), n = g.attributes.position.count, a = new Float32Array(n * 4), d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 4] = .3; a[i * 4 + 1] = .34; a[i * 4 + 2] = .5; a[i * 4 + 3] = lerp(.5, 1, floor(i / 25) / 10) /* 0 would be cut away as a root */; d[i * 3 + 1] = -1; } g.setAttribute('along', new THREE.BufferAttribute(d, 3)); g.attributes.uv.array.forEach((q, i, A) => { A[i] = i % 2 ? q * 1.6 : q * 6; }); g.setAttribute('lock', new THREE.BufferAttribute(a, 4)); G.push(g);
  }
  for (let i = 0; i < 18; i++) { // long waves underneath
    const f = (i + .5) / 18 * 2 - 1, s = 3 + i * 1.7, end = lerp(-1.0, -.74, pow(abs(f), 1.6)) + (r() - .5) * .08, n = 7, A = 4 + r() * 4, q = r() * 6; add(Array.from({ length: n + 1 }, (_, k) => { const v = k / n, y = lerp(.08, end, v); return [f * reach(y)[0] * .93 + A * sin(v * 9 + q) * smooth(0, .2, v), y, -.028 + .010 * sin(v * 7 + s)]; }), .058 + r() * .014, { seed: s, tone: .30 + r() * .2, deep: .34, nu: 4, nv: 14, melt: .6 });
  }
  BACKS.forEach(([Q, w, out, o], i) => { // those that come up from below begin far up under the others
    const arc = o?.arc, low = Q[0][1] > 200 && !arc, P = low ? [[Q[0][0] * 1.4 - Q[1][0] * .4, Q[0][1] - 150], ...Q] : Q, n = P.length - 1; add(P.map(([x, y], k) => back([x, y], out + (arc ? 0 : .013 * sin(y * .0125 + i * 1.9)) - (low ? [.092, .044, .008][k] || 0 : 0) - (arc ? .062 * pow(1 - sin(PI * k / n), 1.3) : 0))), w * 1.16 * .000852, { seed: 50 + i * 2.3, tone: .42 + r() * .2, thick: .46, nu: 7, nv: 32, ends: arc ? 0 : 1, turn: arc ? .1 : .22, root: low ? .35 : .75 });
  });
  for (let i = 0; i < 16; i++) { const [Q, w, out, o] = BACKS[(i * 5 + 3) % BACKS.length]; if (o?.arc) continue; const d = (i % 2 ? 1 : -1) * (.45 + r() * .4), e = r() * 9; add(Q.map(([x, y], k) => back([x + d * w + 10 * sin(k * 2 + e), y + 14 * sin(k + e)], out + .010 * sin(k * 1.7 + e) - ([.085, .030][k] || 0))), w * .30 * .000852, { seed: 80 + i * 1.3, tone: .5 + r() * .25, thick: .55, nu: 3, nv: 16, melt: .5 }); } // finer ones lie across
  FACE.forEach(([P, w], i) => add(P, w * 1.05, { seed: 90 + i * 1.9, tone: .48 + r() * .12, thick: .40, nu: 6, nv: 22, turn: .08, root: .85 }));
  for (const s of [1, -1]) for (const Q of [[[152, .25], [131, .16], [109, .07], [99, -.04], [93, -.16]], [[128, .24], [113, .14], [101, .04], [95, -.08], [90, -.20]]]) add(Q.map(([a, y]) => [s * a, y, -.004]), .046, { seed: 170 + Q[0][0] + s, tone: .42, thick: .35, deep: .2, nu: 4, nv: 10, turn: .05, root: 1, melt: .6 }); // closes the temple under the hat, behind the hair in front
  for (const s of [1, -1]) { SIDES.forEach(([P, w], i) => add(P.map(([a, y, q]) => [s * (a + (s < 0 ? 4 * sin(i * 3 + y * 9) : 0)), y, q]), w, { seed: 120 + i * 3.1 + s * 5, tone: .42 + r() * .16, thick: .62, nu: 7, nv: 24 })); for (const k of [0, 1, 2]) add(plait(s, k), .064, { seed: 150 + k * 2.7 + s * 4, tone: .48 + .07 * k, thick: .66, nu: 8, nv: 40, turn: 0, root: .7, melt: .24, rim: 1 }); }
  for (let i = 0; i < 9; i++) { // single hairs that will not lie down
    const f = (i % 2 ? 1 : -1) * (.70 + .3 * r()), y0 = lerp(.0, -.5, r()), l = .24 + r() * .26, o = .02 + r() * .015, w = .015 + r() * .04, n = 4, q = r() * 6; G.push(lock(Array.from({ length: n + 1 }, (_, k) => { const v = k / n, y = max(-1.02, y0 - l * v); return [f * reach(y)[0] + 9 * sin(v * 5 + q), y, o + w * sin(v * PI * .8)]; }), .0009 + r() * .0004, { seed: 200 + i, tone: .8, thick: 1, nu: 2, nv: 14, turn: 0, root: 1, ends: 0, deep: -2, melt: .9 }));
  }
  const g = mergeGeometries(G), p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { // between two chains and two joints
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x / WIDE(y)[0], -z / BACK(y)[0]) / D, f = clamp((clamp(a / reach(y)[0], -1, 1) + 1) / 2 * (CHAINS - 1), 0, CHAINS - 1 - 1e-4), c = floor(f), u = f - c; let k = 0; for (let j = 0; j < 4; j++) k += smooth(LEVELS[j] + .10, LEVELS[j] - .10, y);
    k = min(k, 4 - 1e-4); const j = floor(k), t = k - j, id = (c, j) => (j < 0 ? 0 : 1 + c * 4 + j); [[c, j - 1, (1 - u) * (1 - t)], [c, j, (1 - u) * t], [c + 1, j - 1, u * (1 - t)], [c + 1, j, u * t]].forEach(([c, j, w], q) => { si[i * 4 + q] = id(c, j); sw[i * 4 + q] = w; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g;
}
export const hair = () => once('hair', wig);

/** Moves the hair: seven chains of four joints. Each joint is a weight on a string that is drawn to its place, hangs, lags behind and is kept out of dress, collar and arms. */
const SIDE = new V3(1, 0, 0);
export class Mane {
  constructor(head, node) {
    this.head = head; this.set = Array.from({ length: CHAINS }, (_, c) => { const at = LEVELS.map((_, j) => jointAt(c, j)); let up = head, o = new V3(); const bones = at.slice(0, 4).map((q) => { up = node(up, ...q.clone().sub(o).toArray()); o = q; return up; }); return { at, bones, p: at.map(() => new V3()), q: at.map(() => new V3()), len: at.map((q, j) => (j ? q.distanceTo(at[j - 1]) : 0)) }; });
    this.bones = [head, ...this.set.flatMap((s) => s.bones)]; this.was = new THREE.Matrix4(); this.fresh = true;
  }
  /** `g`: the figure, posed but with its matrices not yet worked out. */
  step(g, dt) {
    const m = this.m ||= { H: new THREE.Matrix4(), C: new THREE.Matrix4(), P: new THREE.Matrix4(), I: new THREE.Matrix4(), A: new THREE.Matrix4(), q: new THREE.Quaternion(), hq: new THREE.Quaternion(), pq: new THREE.Quaternion(), cq: new THREE.Quaternion(), s: new V3(), a: new V3(), b: new V3(), d: new V3(), e: new V3(), o: new V3(), wind: new V3(), f: new V3() };
    const of = (M, o) => { o.updateMatrix(); return M.multiply(o.matrix); }; m.C.identity(); for (const o of [g.body, g.hips]) of(m.C, o); m.P.copy(m.C); m.I.copy(m.P).invert(); of(m.C, g.chest); m.H.copy(m.C); of(m.H, g.head); m.H.decompose(m.a, m.hq, m.s); m.C.decompose(m.a, m.cq, m.s); g.updateMatrix();
    // The arms as rods
    const rods = g.arms.map((A) => { const M = m.A.copy(m.C); of(M, A.a.parent); of(M, A.a); const a = new V3().setFromMatrixPosition(M); of(M, A.b); const b = new V3().setFromMatrixPosition(M); of(M, A.h); const c = new V3(0, -.10, 0).applyMatrix4(M); return [a, b, c, new V3(0, -.20, 0).applyMatrix4(M)]; }); m.A.copy(m.H).invert(); rods.forEach((q, i) => [q[0], q[1], q[3]].forEach((v, k) => g.mats.hair.userData.rods[i * 3 + k].copy(v).applyMatrix4(m.A)));
    { const c = g.mats.hair.userData.collar, M = m.A.copy(m.C); of(M, g.scarf); c.back.copy(m.H).invert().multiply(M); c.to.copy(c.back).invert(); } // the collar, seen from the head
    // What the figure itself has moved: the hair takes part in most of it and feels the rest
    const moved = m.d.setFromMatrixPosition(g.matrix).distanceTo(m.e.setFromMatrixPosition(this.was)); if (moved > 1.2) this.fresh = true;
    const wind = m.wind.set(0, 0, 0); if (!this.fresh && dt > 0) { wind.copy(m.e).sub(m.d).divideScalar(dt).clampLength(0, 12); m.q.setFromRotationMatrix(g.matrix).invert(); wind.applyQuaternion(m.q); if (g.air > .01 && dt < .1) wind.y += g.air * clamp(1.6 - (g.vy || 0) * .35, 0, 3); if (g.gale) wind.set(g.gale.x, g.gale.y, g.gale.z); } // weightless at the top: it goes on up a little
    if (dt) this.rise = this.fresh ? 0 : (this.rise || 0) + (max(clamp((1.5 - (g.vy || 0)) / 8.5), .85 * (g.back || 0), .36) * min(1, (g.air || 0) + (g.duck || 0)) - (this.rise || 0)) * (1 - Math.exp(-dt * ((g.vy || 0) > 2 || g.duck > .1 ? 16 : 7))); // when she falls it stands up behind her, and comes down after her
    const goal = (S, j, out) => { const w = [0, .72, .50, .36, .28][j]; out.copy(S.at[j]).applyMatrix4(m.H); if (!j) return out; m.o.copy(S.at[j]).sub(S.at[0]).applyQuaternion(m.cq); if (this.rise > .01) m.o.applyAxisAngle(SIDE, this.rise * 1.7); m.s.copy(S.at[0]).applyMatrix4(m.H).add(m.o); return out.lerp(m.s, 1 - w * (1 - (this.rise || 0))); };
    const up = min(1, (g.air || 0) + (g.duck || 0)), front = up < .01 ? 9 : .02 + .5 * pow(1 - up, 2) + .5 * smooth(-1.5, -5, g.vy || 0), blow = min(1, wind.length() / 4), still = this.fresh || !dt, n = still ? 1 : clamp(Math.ceil(dt * 90), 1, 5), h = still ? 1 / 90 : min(dt, .06) / n;
    if (!still) { m.A.copy(g.matrix).invert().multiply(this.was); for (const S of this.set) for (let j = 1; j < 5; j++) { m.o.copy(S.p[j]).applyMatrix4(m.A); m.s.copy(m.o).sub(S.p[j]).multiplyScalar(.30).clampLength(0, .016 * j); S.p[j].add(m.s); S.q[j].add(m.s); } }
    if (dt || this.fresh) this.was.copy(g.matrix); this.fresh = false;
    for (let k = 0; k < n; k++) for (const S of this.set) {
      goal(S, 0, S.p[0]);
      for (let j = 1; j < 5; j++) {
        const p = S.p[j], q = S.q[j], to = goal(S, j, m.a); if (still) { p.copy(to); q.copy(to); } else {
          const loose = j / 4, pull = lerp(230, 110, loose), hold = Math.exp(-h * lerp(16, 12, loose)); m.b.copy(p).sub(q).multiplyScalar(hold); q.copy(p); p.add(m.b).addScaledVector(m.b.copy(to).sub(p), min(.5, pull * h * h * 1)).addScaledVector(wind, h * h * lerp(.6, 2.6, loose) * (1 + 2.8 * blow));
        }
        const free = m.f.copy(p); this.clear(p, m, rods, j, up); goal(S, j, m.a); m.b.copy(p).sub(m.a); if (m.b.z > front) { m.b.z = front; p.copy(m.a).add(m.b); } /* in the air it stays behind the arms */ { const far = (.03 + .085 * j) * (1 + (.9 + .9 * (g.air || 0)) * blow), l = m.b.length(); if (l > far) p.copy(m.a).addScaledVector(m.b, far / l); } if (!still) p.sub(free).clampLength(0, h * (.28 + 2.2 * up)).add(free); /* slides aside, never jumps */ const l = m.b.copy(p).sub(S.p[j - 1]).length() || 1; p.copy(S.p[j - 1]).addScaledVector(m.b, S.len[j] / l); if (still) q.copy(p);
      }
    }
    for (const S of this.set) { m.pq.copy(m.hq); for (let j = 0; j < 4; j++) { m.a.copy(S.at[j + 1]).sub(S.at[j]).normalize().applyQuaternion(m.hq); m.b.copy(S.p[j + 1]).sub(S.p[j]).normalize(); m.q.setFromUnitVectors(m.a, m.b).multiply(m.hq); const to = m.pq.invert().multiply(m.q); if (still) S.bones[j].quaternion.copy(to); else S.bones[j].quaternion.rotateTowards(to, dt * (4.9 + 12 * max(g.run || 0, g.air || 0))); m.pq.copy(m.q); } }
  }
  clear(p, m, rods, j, up) {
    const v = m.e.copy(p).applyMatrix4(m.I); // dress and collar, seen from the hips
    { const r = lerp(GIRTH(clamp(v.y, -.35, .30))[0] + .012, .315, smooth(.24, .52, v.y)) + .055, l = hypot(v.x, v.z / DEEP); if (l < r && v.y > -.5) { const k = l > .01 ? r / l : 1; v.x *= k; v.z *= k; p.copy(v).applyMatrix4(m.P); } }
    for (const [a, b, c] of rods) for (const [s, t, r] of [[a, b, .125 + .06 * up], [b, c, .13 + .07 * up]]) { const d = m.d.copy(t).sub(s), k = clamp(m.o.copy(p).sub(s).dot(d) / d.lengthSq()); m.o.copy(p).sub(s).addScaledVector(d, -k); const l = m.o.length(); if (l < r && l > 1e-4) { m.o.multiplyScalar((r - l) / l); if (m.o.z > 0) m.o.z *= -.6; p.add(m.o); } }
    if (p.y < .07) p.y = .07;
  }
}

// ---------------------------------------------------------------- textures

/** A ribbed panel: wrinkled rows of yarn across it and a dark seam at its edge. Two panels, each a little different. */
const panel = (rows, red) => () => { const w = 512, H = 512, c = w / 2, h = H / rows, r = seq(rows * 7), S = []; for (let y = rows - 1; y >= 0; y--) for (let x = 0; x < 2; x++) for (let k = 0; k < 3; k++) S.push([(x + .18 + k * .32 + (r() - .5) * .08) * c, (y + .5 + (r() - .5) * .30) * h, (r() - .5) * .20, c * (.27 + r() * .1), h * (.50 + r() * .14), clamp(red((y + .5) / rows) + (r() - .5) * .22, .03, .97), .16 + r() * .14, .05]); return weave(w, H, S, { fibre: .7, low: .58, groove: (x, y) => { const e = (x * 2 + .012 * sin(y * 40) + .010 * sin(y * 91 + 1)) % 1, k = min(e, 1 - e); return smooth(.0, .055, k) * .9 + .1; } }); };
/** Coarse, felted wool with ridges running down across it, each a row of short thick stitches. */
const twill = () => { const n = 384, k = 6, q = 13, r = seq(19), S = []; for (let a = 0; a < k; a++) for (let i = 0; i < q; i++) { const t = (i + (a % 2) * .5 + (r() - .5) * .25) / q; S.push([(t + a / k) * n, t * n, PI / 4 + .16 + (r() - .5) * .16, n / q * 1.5, n / k * .36, .5, r() * .07, .07]); } return weave(n, n, S, { fibre: .45, low: .40 }); };
/** Strands of hair, along the lock, of every width. Red: light and dark, green: the soft relief of the bundles, blue: how far each strand goes on where the lock ends. */
const strands = (g, w, h) => {
  const r = seq(41), at = (n) => { const q = Float32Array.from({ length: n }, () => r()); return (x) => { const i = floor(x), f = x - i; return lerp(q[((i % n) + n) % n], q[(((i + 1) % n) + n) % n], f * f * (3 - 2 * f)); }; }, A = at(7), B = at(26), C = at(74), E = at(190), O = at(6), P = at(48), I = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h, s = u + .012 * sin(v * TAU) + .005 * sin(v * TAU * 2 + 1) + .003 * sin(v * TAU * 3 + u * TAU), b = B(s * 26), k = (y * w + x) * 4, way = O(v * 6 + floor(s * 26) * .37); I.data[k] = 255 * clamp(.5 + .20 * (A(s * 7) - .5) + .20 * (b - .5) + .40 * (C(s * 74 + .5 * sin(v * TAU)) - .5) + .55 * (E(s * 190) - .5) + (way - .5) * .18); I.data[k + 1] = 255 * clamp(.5 * A(s * 7) + .5 * b); I.data[k + 2] = 255 * clamp(.55 * P(s * 48) + .45 * b); I.data[k + 3] = 255; } g.putImageData(I, 0, 0);
};
const suede = (g, w, h) => { const r = seq(13); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = 30 + r() * 60, c = r() > .5 ? '0,0,0' : '255,255,255'; for (const X of [-w, 0, w]) for (const Y of [-h, 0, h]) { const k = g.createRadialGradient(x + X, y + Y, 0, x + X, y + Y, q); k.addColorStop(0, `rgba(${c},.16)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x + X - q, y + Y - q, q * 2, q * 2); } } for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, l = 5 + r() * 8; g.strokeStyle = r() > .5 ? 'rgba(255,255,255,.42)' : 'rgba(0,0,0,.42)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); } };
const strap = (g, w, h) => { const r = seq(4); g.fillStyle = '#dedede'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = r() * w; g.fillStyle = `rgba(${r() > .5 ? '30,10,0' : '255,230,200'},.08)`; g.fillRect(x, 0, 20 + r() * 90, h); } grain(g, w, h, 6000, .2, r); };

/** Dots on the dress, front and back read off the sheet: angle, height from the hips, radius; the sides are filled in. */
const DOTS = (() => {
  const f = [[441, 162, 32], [695, 172, 26], [598, 88, 30], [326, 275, 26], [621, 284, 32], [472, 370, 34], [733, 378, 21], [326, 425, 19], [616, 538, 33], [788, 553, 20], [269, 612, 24], [500, 650, 33], [714, 680, 27], [384, 754, 35], [600, 780, 34], [799, 762, 21], [202, 755, 20], [762, 280, 17], [352, 72, 15], [288, 496, 13], [364, 573, 6], [718, 498, 15]].map(([x, y, r]) => { const Y = (1885 - 1250 - y / 2) * .00213 - .865; return [Math.asin(clamp((x - 520) * .001065 / GIRTH(Y)[0], -.98, .98)), Y, r * .00106]; });
  const b = [[222, 1194, 27], [706, 1204, 41], [908, 1058, 14], [946, 1187, 13], [430, 1290, 34], [884, 1290, 24], [425, 1100, 36]].map(([x, y, r]) => { const X = -(x - 565) * .000852, Y = .035 - y * .000852 + 1.68 - .865; return [PI - Math.asin(clamp(X / GIRTH(max(-.35, Y))[0], -.98, .98)), Y, r * .00085]; });
  const all = [...f, ...b], r = seq(29); for (let n = 0; n < 6000; n++) { const a = r() * TAU, Y = lerp(-.30, .38, r()); if (abs(Y - WAIST) > .055 && all.every(([q, y]) => hypot((abs(((a - q + PI) % TAU + TAU) % TAU - PI)) * GIRTH((Y + y) / 2)[0], Y - y) > .135)) all.push([a, Y, .023 + .012 * r()]); } return all;
})();
const spot = (g, w, h, a, y, r, R, tall, colour, V) => { const x = ((a / TAU) % 1 + 1) % 1 * w, sx = w / (TAU * R), sy = h / tall; for (const d of [-w, 0, w]) if (x + d > -120 && x + d < w + 120) { const k = seq(Math.round(900 + y * 900 + a * 70) + 1); g.save(); g.translate(x + d, V); patch(g, r, sx, sy, colour, k); fuzz(g, r, sx, sy, k, 60); g.restore(); } };
/** Paints an outfit: always zigzags on the hat and dots on the dress, in its own colours. */
export function dress(T, o) {
  const on = (t, f) => { const c = t.image; f(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; };
  on(T.hatMap, (g, w, h) => {
    g.fillStyle = o.hat; g.fillRect(0, 0, w, h); const Y = (q) => h * (1 - UPTO(q)[0]), n = 13; g.lineJoin = 'miter';
    for (const [at, high, wide] of [[.215, .021, .031], [.330, .019, .030], [.422, .011, .024]]) for (const [c, k, d] of at > .4 ? [[o.gold, 1, 0]] : [['rgba(0,40,30,.22)', 1.18, 3], [o.gold, 1, 0]]) { // the band keeps its width although the hat grows narrower
      const line = (s) => Array.from({ length: n * 2 + 3 }, (_, i) => [(i - 1) / (n * 2) * w, Y(at + (i % 2 ? high : -high) * (1 + .18 * sin((i % (n * 2)) * 2.4)) + s * wide * k / 2) + d]); g.fillStyle = c; g.save(); if (at > .4) { g.beginPath(); g.rect(0, 0, w * 3.5 / n, h); g.rect(w * (1 - 3.5 / n), 0, w, h); g.clip(); } g.beginPath(); for (const p of line(1)) g.lineTo(...p); for (const p of line(-1).reverse()) g.lineTo(...p); g.fill(); g.restore();
    }
    for (let i = 0; i < n; i++) spot(g, w, h, (i + .5 + .1 * sin(i * 5)) / n * TAU, .1, .0135 + .003 * sin(i * 3), .338, HIGH, o.gold, Y(.092)); for (let i = 0; i < 4; i++) spot(g, w, h, PI + (i - 1.5) * .72, .4, .010, .19, HIGH, o.gold, Y(.402)); fluff(g, w, h);
  });
  on(T.clothMap, (g, w, h) => {
    g.fillStyle = o.cloth; g.fillRect(0, 0, w, h); const V = (y) => along(y) * h, dusk = (y0, y1, a) => { const k = g.createLinearGradient(0, V(y0), 0, V(y1)); k.addColorStop(0, `rgba(0,20,30,${a})`); k.addColorStop(1, 'rgba(0,20,30,0)'); g.fillStyle = k; g.fillRect(0, min(V(y0), V(y1)), w, abs(V(y1) - V(y0))); };
    for (const [a, y, r] of DOTS) spot(g, w, h, a, y, r, GIRTH(y)[0], LONG, o.gold, V(y)); dusk(.40, .30, .34); g.fillStyle = 'rgba(0,20,30,.34)'; g.fillRect(0, 0, w, V(.40)); dusk(WAIST - .022, WAIST - .055, .32); dusk(WAIST + .022, WAIST + .045, .20); fluff(g, w, h);
  });
  on(T.sleeveMap, (g, w, h) => { g.fillStyle = o.cloth; g.fillRect(0, 0, w, h); const r = seq(6), P = []; for (let n = 0; n < 900 && P.length < 18; n++) { const a = r() * TAU, y = r(); if (P.every(([b, q]) => hypot((abs(((a - b + PI) % TAU + TAU) % TAU - PI)) * .1, (y - q) * .22) > .058)) P.push([a, y]); } for (const [a, y] of P) spot(g, w, h, a, y, .0085 + .006 * r(), .1, .25, o.gold, y * h); g.drawImage(T.clothMap.image, 0, 0, 1, 1, 0, 0, 1, 1); });
}

// ---------------------------------------------------------------- materials

const HAIR = { dark: 0x7d5022, mid: 0xdcae68, light: 0xf8dfa8 };
/** Silky hair: soft bundles of fine strands. The light runs in broad bands across the bends, where the strands lie square to it, and each strand ends in its own place. */
function hairOf(map) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, map, side: THREE.DoubleSide, alphaTest: .5, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor /* soft edges, but the picture itself stays opaque */ }), rods = m.userData.rods = Array.from({ length: 6 }, () => new V3(0, 9, 0)), collar = m.userData.collar = { to: new THREE.Matrix4().makeTranslation(0, 9, 0), back: new THREE.Matrix4().makeTranslation(0, -9, 0) }, C = (c) => ({ value: new THREE.Color(c) }); m.customProgramCacheKey = () => 'hair';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDark: C(HAIR.dark), uMid: C(HAIR.mid), uLight: C(HAIR.light), uRod: { value: rods }, uTo: { value: collar.to }, uBack: { value: collar.back } }); contrast(s, 1.0, .80);
    s.vertexShader = 'attribute vec4 lock;attribute vec3 along;varying vec4 vLock;varying vec3 vAlong;uniform vec3 uRod[6];uniform mat4 uTo,uBack;\nvec3 aside(vec3 p,vec3 a,vec3 b){vec3 d=b-a,o=p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);float l=max(length(o),1e-4);return l<.096?a+d*clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.)+normalize(o+vec3(0.,0.,-.05))*.096:p;}\n' // locks lie round a raised arm, not through it
      + 'vec3 over(vec3 p){vec3 q=(uTo*vec4(p,1.)).xyz;float l=length(q.xz),f=.5-.5*q.z/max(l,1e-4),y=mix(.0,.092,f),w=smoothstep(y+.20,y+.13,q.y)*smoothstep(y-.24,y-.12,q.y)*smoothstep(.16,.0,q.z);if(l>.4536||w<=0.)return p;q.xz*=mix(1.,(.335+.45*max(l-.19,0.))/max(l,.02),w);return(uBack*vec4(q,1.)).xyz;}\n' // and over the collar, layer upon layer, when she tips her head back
      + s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed=aside(aside(aside(aside(over(transformed),uRod[0],uRod[1]),uRod[1],uRod[2]),uRod[3],uRod[4]),uRod[4],uRod[5]);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLock=lock;')
        .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n{vec3 t=along;\n#ifdef USE_SKINNING\nt=(skinMatrix*vec4(t,0.)).xyz;\n#endif\nvAlong=normalMatrix*t;}');
    s.fragmentShader = `varying vec4 vLock;varying vec3 vAlong;uniform vec3 uDark,uMid,uLight;vec3 gStrand=vec3(.5);
      float band(vec3 T,vec3 L,vec3 V,float p){float d=dot(T,normalize(L+V));return pow(max(0.,1.-d*d),p);}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `{gStrand=texture2D(map,vMapUv).rgb;float k=gStrand.r,t=clamp(.55+(k-.5)*.52+(vLock.x-.5)*.35,0.,1.),a=clamp(vLock.y,0.,1.);vec3 c=mix(mix(uDark,uMid,smoothstep(.02,.46,t)),uLight,smoothstep(.46,.98,t));
        c*=mix(vec3(.36,.245,.115),vec3(1.),a*(1.5-.5*a))*vec3(.80,.79,.80); /* shade is a deeper gold, never grey */ diffuseColor.rgb=c;
        float end=mix(.80,1.04,gStrand.b),side=min(vLock.z,1.-vLock.z)*2.;diffuseColor.a=clamp(.5+(end-vLock.w)*14.,0.,1.)*clamp(.5+(vLock.w-.13*gStrand.b*gStrand.b)*30.,0.,1.)*clamp(.5+(side-.16*gStrand.b*smoothstep(.3,.8,vLock.w))*9.,0.,1.);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec3 V=normalize(vViewPosition),T=normalize(normalize(vAlong)+normal*(gStrand.r-.5)*.42+normal*(gStrand.g-.5)*.22),U=normalize((viewMatrix*vec4(.1,.62,.0,0.)).xyz+vec3(0.,0.,.75));float f=1.-abs(dot(normal,V)),a=clamp(vLock.y,0.,1.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.06,1.,.84)*(.18+pow(f,2.5)*.30*a)+vec3(1.,.84,.56)*a*a*(.30*band(T,U,V,16.)*(.78+.44*gStrand.r));}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {vec3 w=vec3(.3,.6,.1);float l=dot(reflectedLight.indirectDiffuse,w)/max(.01,dot(diffuseColor.rgb,w));reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*l*vec3(1.05,1.,.82),.8);} // the sky does not grey the gold
        #if NUM_DIR_LIGHTS>0
        {float k=clamp((dot(normal,directionalLights[0].direction)+.75)/1.75,0.,1.);reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,diffuseColor.rgb*directionalLights[0].color*RECIPROCAL_PI*mix(vec3(.34,.27,.16),vec3(.92,.94,.96),k*k*(3.-2.*k)),.66);} // light goes round and softly through the locks
        {vec3 V=normalize(vViewPosition),T=normalize(normalize(vAlong)+normal*(gStrand.r-.5)*.5+normal*(gStrand.g-.5)*.25);float lit=clamp(reflectedLight.directDiffuse.g/max(.02,diffuseColor.g)*1.2,0.,1.),a=clamp(vLock.y,0.,1.);reflectedLight.directDiffuse+=lit*a*vec3(1.,.86,.60)*(.26*band(T,directionalLights[0].direction,V,18.)*(.72+.56*gStrand.r));}
        #endif`);
  }; return m;
}
/** Cheeks, smile, brows and lashes, painted straight onto the skin; `p` is the place in the head. */
const paint = (E) => `if(p.z>.05){vec2 q=vec2(abs(p.x),p.y);a*=clamp(1.15*exp(-pow(length((q-vec2(.02,.0))/vec2(.085,.085)),2.))+.75*exp(-pow(length((q-vec2(.17,-.035))/vec2(.07,.06)),2.)),0.,1.);
  float w=fwidth(p.y)+fwidth(p.x)+.0006;diffuseColor.rgb*=mix(vec3(1.),vec3(1.08,.44,.38),.88*exp(-pow(length((q-vec2(.172,-.045))/vec2(.070,.062)),2.4)));diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.84,.80),exp(-pow(length((p.xy-vec2(0.,-.06))/vec2(.07,.06)),2.)));
  vec2 c=p.xy-vec2(0.,-.040);float g=clamp(atan(c.x,-c.y),-1.08,1.08),d=length(c-.1125*vec2(sin(g),-cos(g)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.014,.008),(1.-smoothstep(.0030-w*.5,.0030+w,d))*.95);diffuseColor.rgb*=1.-.22*exp(-pow(d/.011,2.));
  vec2 e=q-vec2(${E.x.toFixed(4)},${E.y.toFixed(4)});diffuseColor.rgb*=1.-.42*exp(-pow(max(0.,length(e)-.036)/.012,2.));float l=length(e-vec2(.034,.020)-vec2(.022,.012)*clamp(dot(e-vec2(.034,.020),vec2(.022,.012))/.000628,0.,1.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.03,.015),(1.-smoothstep(.0020,.0020+w,l))*.9);
  float b=clamp((q.x-.070)/.105,0.,1.),y=.112+.014*sin(b*2.6)-.034*b+.010*exp(-b*14.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.085,.035),(1.-smoothstep(.0012,.0012+.0042*(1.-.6*b)+w*.5,length(q-vec2(.070+.105*b,y))))*.75);
  float lid=abs(length(e)-.0435);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.035,.018),(1.-smoothstep(.0010,.0022+w,lid))*smoothstep(-.004,.020,e.y+.35*e.x)*.75);}`;
/** Her face lies in the shade of the hat: it takes less from the sun and has a warm, even light of its own, most on nose, cheeks and forehead. */
const lit = (m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); const a = 'reflectedLight.directDiffuse*=1.12;'; if (!s.fragmentShader.includes(a)) console.error('face'); s.fragmentShader = s.fragmentShader.replace(a, 'reflectedLight.directDiffuse*=.24;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 L=normalize((viewMatrix*vec4(0.,.16,0.,0.)).xyz+vec3(.14,.0,.9));float k=.5+.5*dot(normal,L);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.04,1.,.96)*(.04+.60*k*k);}'); }; return m; };
export function materials(F) {
  const S = once('textures', () => ({ stitch: canvas(384, 384, twill()), brim: canvas(512, 512, panel(20, (y) => .95 * Math.exp(-pow((y - .365) / .040, 2)) + .5 * Math.exp(-pow((y - .65) / .035, 2)))(), false, [PANELS / 2, 1]), scarf: canvas(512, 512, panel(26, (y) => .95 * Math.exp(-pow((y - .40) / .035, 2)) + .5 * Math.exp(-pow((y - .57) / .03, 2)))(), false, [RIBS / 2, 1]), strands: canvas(1024, 512, strands), suede: canvas(512, 512, suede), strap: canvas(1024, 64, strap, true) }));
  const knit = (x, y) => { const t = S.stitch.clone(); t.repeat.set(x, y); t.needsUpdate = true; return t; };
  const T = { hatMap: canvas(2048, 1024, null, true), clothMap: canvas(1024, 1024, null, true), sleeveMap: canvas(512, 256, null, true) };
  const m = (o) => { const q = new THREE.MeshStandardMaterial({ roughness: 1, ...o }); if (q.map) { q.emissiveMap = q.map; q.emissive.set(0xffffff); } q.emissiveIntensity = .14; return q; }, C = () => ({ value: new THREE.Color() });
  const hat = { base: C() }, cloth = { base: C() }, rib = { a: C(), b: C(), c: C() }, pomC = { a: C(), b: C() }, spot = 'vec3(.095,.022,.010)';
  const felt = (u) => ({ uniforms: u, head: 'uniform vec3 base;', color: 'gFelt=smoothstep(.10,.30,distance(normalize(diffuseColor.rgb+.001),normalize(base+.001)))*.75;' });
  const ribbed = { id: 'rib', uniforms: rib, head: 'uniform vec3 a,b,c;', color: 'diffuseColor.rgb=mix(mix(a,b,smoothstep(.25,.75,knit.y)),c,1.-smoothstep(.06,.30,knit.z));', own: .13 };
  const pom = { id: 'pomF', uniforms: pomC, vert: '', head: 'uniform vec3 a,b;varying vec3 vN;', vertex: 'vN=normalize(position);', color: `float tuft=0.,sum=0.;for(int o=0;o<2;o++){float q=o==0?12.:23.;vec3 P=vN*q+.55*sin(vN.yzx*q*.9+float(o)*2.)+.25*sin(vN.zxy*q*2.3),c0=floor(P);float d=9.;for(int i=0;i<27;i++){vec3 c=c0+vec3(float(i%3),float((i/3)%3),float(i/9))-1.,o3=vec3(h21(c.xy+c.z*7.1),h21(c.yz+c.x*3.7),h21(c.zx+c.y*5.3));d=min(d,length(P-c-o3)-.22*o3.x);}
    float near=smoothstep(1.3,.4,fwidth(P.x)+fwidth(P.y)),h=o==0?.48:.52;tuft+=h*mix(.58,1.-smoothstep(-.05,.80,d),near);}diffuseColor.rgb=mix(b,a,smoothstep(.10,.78,tuft))*(.90+.26*tuft)*(.92+.16*h21(floor(vN.xy*170.)+floor(vN.z*170.)));`, own: .14 };
  const M = {
    hat: wool(m({ map: T.hatMap, bumpMap: knit(11, 5), bumpScale: 3 }), { low: .52, hairs: .62, ...felt(hat) }), hatFur: wool(m({ map: T.hatMap }), { hairs: .45, id: 'hat', fur: '620.,300.' }),
    brim: wool(m({ bumpMap: S.brim, bumpScale: 3.2 }), { low: .46, hairs: .34, ...ribbed }), brimFur: wool(m({ bumpMap: S.brim, bumpScale: 2 }), { low: .30, hairs: .15, ...ribbed, fur: '620.,120.' }),
    scarf: wool(m({ bumpMap: S.scarf, bumpScale: 3.2 }), { low: .46, hairs: .34, ...ribbed }), scarfFur: wool(m({ bumpMap: S.scarf, bumpScale: 2 }), { low: .30, hairs: .15, ...ribbed, fur: '620.,170.' }),
    cloth: wool(m({ map: T.clothMap, bumpMap: knit(11, 8), bumpScale: 3, side: THREE.DoubleSide }), { low: .52, hairs: .62, ...felt(cloth) }), sleeve: wool(m({ map: T.sleeveMap, bumpMap: knit(4, 2), bumpScale: 3, side: THREE.DoubleSide }), { low: .52, hairs: .62, ...felt(cloth) }),
    pom: wool(m({}), { hairs: .4, ...pom }), pomFur: wool(m({}), { hairs: .30, ...pom, fur: '230.,130.' }),
    skin: skinOf(F.skin, { id: 'flora', spot, many: 1.5 }), face: lit(skinOf(F.skin, { id: 'face', spot, many: 1.5, own: paint(F.eyes) })), ear: skinOf(F.skin, { id: 'ear', own: 'a=max(speck(p,.034,.62,.12)*.9,max(speck(p+3.3,.022,.6,.13)*.75,speck(p+8.1,.014,.5,.13)*.5));diffuseColor.rgb*=mix(vec3(.94,.90,.88),vec3(.80,.60,.52),smoothstep(-.1,1.,vRest.w));', spot, many: 1 }), hair: hairOf(S.strands), eye: new THREE.MeshBasicMaterial({ vertexColors: true }), glad: new THREE.MeshBasicMaterial({ color: 0xffefa0 }),
    leather: m({ map: S.strap, bumpMap: S.strap, bumpScale: 1.4, roughness: .85 }), buckle: m({ roughness: .62 }), boot: wool(m({ bumpMap: S.suede, bumpScale: 6 }), { low: .34, hairs: .50, id: 'suede', own: .10 }), bootFur: wool(m({ bumpMap: S.suede }), { low: .5, hairs: .30, id: 'suede', fur: '110.,110.', own: .10 }), sole: m({ map: S.strap, bumpMap: S.suede, bumpScale: 1, roughness: .9 }),
  };
  for (const k of ['sole', 'leather', 'buckle']) { M[k].customProgramCacheKey = () => 'strap'; M[k].onBeforeCompile = (s) => contrast(s, 1.12, .80); }
  M.setTextured = () => {};
  M.wear = (o) => {
    dress(T, o); const metal = mix(o.belt, '#e0935a', .4); for (const [k, c] of [['leather', o.belt], ['buckle', metal], ['sole', o.sole || mix(o.belt, '#a06a48', .5)]]) { M[k].color.set(c); M[k].emissive.set(c); } for (const k of ['boot', 'bootFur']) M[k].color.set(o.boot);
    hat.base.value.set(o.hat); cloth.base.value.set(o.cloth); const red = o.red || shift(o.scarf, .06, .05, .02); rib.a.value.set(o.scarf); rib.b.value.set(red); rib.c.value.set(mix(o.scarf, '#2a0812', .72)); pomC.a.value.set(o.pom || o.scarf); pomC.b.value.set(mix(o.pom || o.scarf, '#4a0a20', .62));
  };
  return M;
}
