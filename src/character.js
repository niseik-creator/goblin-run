import * as THREE from 'three';
import { surface, arcUV, curve, chainSkin, sculpt, smin, ellipsoid, capsule, clamp, lerp, smooth } from './geo.js';
import { makeTextures, makeClothes, dress, FIRST } from './textures.js';
import FIG from './figure.json';
import { FIGURES } from './figures.js';

// Measurements of body and motion, fitted against the reference material by tools/fit.mjs
let G = FIG.shape, F = FIGURES[0]; // measurements of the figure being built
const Q = FIG.idle, R = FIG.run;
export { FIG, FIGURES };

/*
 * The goblin wizard, measured from the reference recording (400 px = 1 unit, about 2.36 units tall).
 * It faces +Z, so its own right side is -X.
 */
const TAU = Math.PI * 2, D = Math.PI / 180;
const { sin, cos, PI, sqrt, pow, abs, sign } = Math;

function materials(skin) {
  const T = { ...once('textures', makeTextures), ...makeClothes() };
  const m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: 0, ...o });
  const M = {
    hat: m(0x6628a4, { bumpMap: T.feltBump, bumpScale: 2, roughness: .8 }),
    brim: m(0x6628a4, { bumpMap: T.brimBump, bumpScale: 2, roughness: .85 }),
    cloth: m(0x6628a2, { bumpMap: T.clothBump, bumpScale: .7, roughness: .85, side: THREE.DoubleSide }),
    skin: m(0x3ab1d7, { roughness: .52 }),
    scarf: m(0x57921f, { bumpMap: T.knitBump, map: T.knitMap, bumpScale: 2, roughness: .95 }),
    leather: m(0x6d381f, { bumpMap: T.hideBump, bumpScale: 1.1, roughness: .6 }),
    boot: m(0x4b2924, { roughness: .55 }),
    sole: m(0x7d4122, { roughness: .65 }),
    face: m(0x070707, { roughness: 1 }),
    eye: new THREE.MeshBasicMaterial({ color: F.eyes.c }),
  };
  const plain = new Map(), rich = new Map([
    [M.hat, { map: T.hatMap, color: 0xffffff }],
    [M.brim, { map: T.brimMap, color: 0xffffff, bumpMap: T.weaveBump, bumpScale: .6 }],
    [M.cloth, { map: T.clothMap, color: 0xffffff, bumpMap: T.weaveBump, bumpScale: 1 }],
    [M.skin, { map: T.skinMap, color: skin }],
    [M.scarf, { map: T.scarfMap, color: FIRST.scarf }],
    [M.leather, { map: T.leatherMap, color: FIRST.belt, bumpMap: T.leatherMap, bumpScale: 2 }],
    [M.boot, { map: T.leatherMap, color: FIRST.boot, bumpMap: T.leatherMap, bumpScale: 2 }],
    [M.sole, { map: T.leatherMap, color: 0xd08a52 }],
  ]);
  for (const [mat, r] of rich) plain.set(mat, { map: mat.map, bumpMap: mat.bumpMap, bumpScale: mat.bumpScale, color: mat.color.getHex() });
  M.setTextured = (on) => {
    for (const [mat, v] of on ? rich : plain) {
      const { color, ...o } = v; Object.assign(mat, o); mat.color.set(color); mat.needsUpdate = true;
      // A little light of its own keeps the colours clear beside the candy world
      mat.emissive.set(on ? mat.color : 0); mat.emissiveMap = on ? mat.map : null; mat.emissiveIntensity = .16;
    }
  };
  M.wear = (o) => { dress(T, o); rich.get(M.scarf).color = o.scarf; rich.get(M.leather).color = o.belt; rich.get(M.boot).color = o.boot; M.setTextured(true); };
  return M;
}

// ---------------------------------------------------------------- geometry

const HATS = new Map(), HAT = (s) => { let c = HATS.get(F); if (!c) HATS.set(F, c = curve(F.hat || FIG.hat)); return c(s); };
const hatSkew = curve([[0, 0], [.16, 0], [.30, .012], [.42, .026], [.62, .024], [1, .05]]); // the crown leans a little to its left
function hatGeometry() {
  const e = 1e-3;
  return surface(48, 64, (u, v) => {
    const s = min1(v / .94), [y, z, r0] = HAT(s), a = HAT(Math.min(1, s + e)), b = HAT(Math.max(0, s - e));
    let ty = a[0] - b[0], tz = a[1] - b[1]; const l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l;
    const c = clamp((v - .94) / .06), r = r0 * sqrt(Math.max(0, 1 - c * c)) + 1e-4, push = c * r0;
    const th = u * TAU, x = sin(th) * r, n = cos(th) * r;
    return [x + (F.cap === 'wizard' ? hatSkew(s)[0] : 0), y + ty * push + n * -tz, z + tz * push + n * ty];
  });
}
const min1 = (x) => Math.min(1, x);

function brimGeometry() {
  // v goes along the top, round the lip and back underneath
  const T = G.brimT;
  return surface(72, 30, (u, v) => {
    const th = u * TAU, top = v < .5, q = top ? v * 2 : (1 - v) * 2;
    const t = sin(q * PI / 2), r = lerp(.27, G.brimR, t);
    const side = sin(th) * sin(th), drop = lerp(G.brimFront, G.brimSide, side) * pow(t, G.brimPow);
    const lip = T * (top ? 1 : -1) * sqrt(Math.max(0, 1 - pow(t, 14))) * lerp(.62, 1.75, pow(t, 4));
    return [sin(th) * r, G.brimY - drop + lip + cos(th) * r * G.brimTilt, cos(th) * r * G.brimLen + G.brimZ];
  });
}

function bandGeometry() {
  return surface(160, 16, (u, v) => {
    const a = v * TAU, th = u * TAU, wob = .005 * sin(th * 3 + 1) + .004 * sin(th * 7);
    const cut = .055 * Math.exp(-pow((th - .84) / .05, 2)) + .012 * smooth(.8, .9, th) * smooth(1.25, 1.1, th); // where the ends of the band meet
    const cy = sign(sin(a)) * pow(abs(sin(a)), .4), cx = sign(cos(a)) * pow(abs(cos(a)), .4);
    const r = G.bandR + cx * .026 - cy * .006;
    return [sin(th) * r, G.bandY + cy * G.bandH + (cy > 0 ? wob - cut : 0), cos(th) * r - .004];
  });
}

function scarfGeometry() {
  return surface(96, 36, (u, v) => {
    const th = u * TAU, a = v * TAU, f = (cos(th) + 1) / 2; // f: 1 in front, 0 at the back
    const ca = sign(cos(a)) * pow(abs(cos(a)), .42), sa = sign(sin(a)) * pow(abs(sin(a)), .46);
    const hh = lerp(G.scarfHB, G.scarfHF, pow(f, .8)), cy = lerp(G.scarfYB, G.scarfYF, f), th2 = G.scarfT;
    const r = G.scarfR + ca * th2 - G.scarfTaper * pow(Math.max(0, -sa), 4) - .008 * Math.max(0, sa);
    return [sin(th) * r, cy + sa * hh, cos(th) * r * .98 + .012 + (sa < 0 ? sa * .02 * f : 0)];
  });
}

/** Gives the shirt and the belt the figure's own waist, belly and length. */
const form = ([x, y, z]) => { if (!F.girth) return [x, y, z]; const [w, d, f] = F.girth(y); return [x * w, y < .815 ? .815 + (y - .815) * F.skirt : .815 + (y - .815) * (1 + F.up / .4), z * d + f]; };
const TUNIC = curve(FIG.tunic);
function tunicGeometry() {
  return surface(64, 40, (u, v) => {
    const th = u * TAU, out = v < .82, s = out ? v / .82 : 1 - (v - .82) / .18 * .3;
    let [rx, rz] = TUNIC(s);
    if (!out) { rx -= .024; rz -= .024; }
    let y = lerp(1.215, G.hemY, s);
    const n = Math.min(abs(th), abs(th - TAU)), k = smooth(.86, 1, s);
    y += k * G.notch * Math.max(0, 1 - n / .17);                       // V-notch in the front hem
    y += k * .012 * sin(th * 5 + .6);
    const fold = 1 + smooth(.72, 1, s) * .022 * sin(th * 5 + 1);
    const back = 1 + .13 * Math.max(0, -cos(th)) * smooth(.6, 1, s); // the hem flares out at the back
    return form([sin(th) * rx * fold, y, cos(th) * rz * fold * back]);
  });
}
function beltGeometry() {
  return surface(56, 12, (u, v) => {
    const th = u * TAU, a = v * TAU, cy = sign(sin(a)) * pow(abs(sin(a)), .6), cx = sign(cos(a)) * pow(abs(cos(a)), .6);
    return form([sin(th) * (G.beltX + cx * .021 - cy * .006), .815 + cy * G.beltH, cos(th) * (G.beltZ + cx * .021 - cy * .006)]);
  });
}

const SLEEVE = curve(FIG.sleeve);
function sleeveGeometry() {
  return surface(28, 18, (u, v) => {
    const th = u * TAU, out = v < .72, s = out ? v / .72 : 1 - (v - .72) / .28 * .75;
    const r = SLEEVE(s)[0] - (out ? 0 : .02);
    const [w, l] = F.arm.sleeve;
    return [sin(th) * r * w, .07 - s * G.sleeveL * l + (s > .98 && !out ? -.004 : 0), cos(th) * r * w];
  });
}

const UP = () => F.arm.upper, FORE = () => F.arm.fore;
const EARS = { round: [[0, .10], [.15, .135], [.4, .165], [.62, .155], [.8, .115], [.92, .065], [1, .003]], elf: [[0, .05], [.15, .075], [.35, .085], [.6, .06], [.85, .025], [1, .003]] };
function earGeometry() {
  const L = G.earL, W = curve(EARS[F.ears] || FIG.ear);
  return chainSkin(surface(36, 36, (u, v) => {
    const th = u * TAU, w = W(v)[0], c = cos(th), s = sin(th), t = lerp(G.earT, .030, v) * sqrt(Math.min(1, (1 - v) / .05 + .02));
    let z = s * t;
    if (s > 0) z -= G.earFold * Math.exp(-(((c - .30) / .30) ** 2)) * smooth(0, .16, v) * smooth(.92, .55, v) + t * .30 * smooth(.3, .9, c);
    return [c * w + .035 * sin(v * PI), v * L, z + .035 * c * c * (w / .128) + .05 * v * v];
  }), (x, y) => smooth(.31 * L, .77 * L, y));
}

// Boot, origin at the ankle, sole at y = -.33
const SOLE_Y = -.33;
const footWidth = curve([[-.235, .02], [-.21, .085], [-.12, .13], [.02, .138], [.16, .155], [.28, .142], [.355, .085], [.378, .02]]);
const outline = (th, grow) => { // superellipse-ish foot outline
  const z0 = .07, rz = .305 + grow, z = z0 + cos(th) * rz, rx = (.13 + .028 * smooth(-.1, .22, z)) + grow;
  return [sign(sin(th)) * pow(abs(sin(th)), .82) * rx, z];
};
const memo = {}, once = (k, f) => (memo[k] ||= f()); // sculpted parts are shared between instances
function bootGeometry() {
  const sdf = (x, y, z) => {
    const shaft = Math.max(capsule(x, y, z, [0, .2, -.045], [0, -.2, -.045], .108, .150), y - .002 + (z + .045) * .42);
    const foot = ellipsoid(x, y + .20, z - .12, .153, .200, .238);
    const heel = ellipsoid(x, y + .24, z + .07, .138, .15, .152);
    let d = smin(shaft, foot, .15); d = smin(d, heel, .06);
    d = Math.max(d, -.31 - y);
    return Math.max(d, -Math.max(Math.hypot(x, z + .045) - .078, -(y + .1)));
  };
  return sculpt(sdf, [-.2, -.35, -.27], [.2, .15, .42], .021, (x, y, z) => [z * 1.5 + x, y * 1.5]);
}
const soleGeometry = () => surface(48, 14, (u, v) => {
  if (v === 0 || v === 1) return [0, v ? SOLE_Y : -.276, .07];
  const a = (v - 1 / 14) / (12 / 14) * PI - PI / 2, y = -.303 - sign(sin(a)) * pow(abs(sin(a)), .6) * .027;
  const [x, z] = outline(u * TAU, .004 + .02 * pow(Math.max(0, cos(a)), .45) - .012); return [x, y, z];
});
const cuffGeometry = () => surface(36, 12, (u, v) => {
  const t = u * TAU, a = v * TAU, r = .112 + cos(a) * .026, z = cos(t) * r; return [sin(t) * r, -.004 - z * .42 + sin(a) * .032, z - .045];
});

// Arm and hand are sculpted as one piece and skinned to shoulder, elbow and wrist.
// Origin in the shoulder, hand towards -Y, thumb in front (+Z), palm towards the body (-X).
const chain = (x, y, z, pts) => { let d = 9; for (let i = 1; i < pts.length; i++) d = Math.min(d, capsule(x, y, z, pts[i - 1], pts[i], pts[i - 1][3], pts[i][3])); return d; };
/** kind: 0 open hand, 1 fist, 2 fist with the index finger stretched */
function armGeometry(kind) {
  const w = UP() + FORE(), k = F.arm.thick, A = [[0, .02, 0, .060 * k], [0, -.10, 0, .073 * k], [0, -UP(), 0, .083 * k], [0, -w + .03, 0, .086 * lerp(1, k, .7)]];
  const open = (x, y, z, d) => {
    d = smin(d, ellipsoid(x - .002, y + .06, z, .080, .105, .086), .04); let f = 9;
    for (const [q, l] of [[.050, .96], [-.004, 1], [-.058, .92]])
      f = smin(f, chain(x, y, z, [[.014, -.05, q * .8, .050], [.040, -.13, q, .046], [.046, -.20 * l, q, .042], [.032, -.265 * l, q, .036], [.004, -.318 * l, q * .95, .028]]), .012);
    d = smin(d, f, .022);
    return smin(d, chain(x, y, z, [[-.020, .02, .030, .058], [-.046, -.05, .056, .051], [-.066, -.12, .074, .043], [-.074, -.175, .080, .037], [-.072, -.215, .082, .030]]), .024);
  };
  const fist = (x, y, z, d) => {
    d = smin(d, ellipsoid(x - .004, y + .09, z, .078, .095, .100), .05); let f = 9;
    if (kind === 2) f = chain(x, y, z, [[.046, -.115, .066, .044], [.040, -.20, .068, .042], [.026, -.29, .070, .036], [.012, -.35, .070, .029]]);
    if (kind === 3) f = Math.min(f, chain(x, y, z, [[.046, -.115, .066, .044], [.040, -.20, .068, .042], [.026, -.29, .070, .036], [.012, -.35, .070, .029]]));
    for (const q of kind > 1 ? [0, -.064] : [.066, 0, -.064])
      f = Math.min(f, chain(x, y, z, [[.046, -.115, q, .042], [.004, -.180, q, .042], [-.066, -.164, q, .040], [-.078, -.095, q, .033]]));
    d = smin(d, f, .012);
    if (kind === 3) return smin(d, chain(x, y, z, [[-.01, -.02, .070, .046], [-.055, -.075, .125, .040], [-.095, -.135, .165, .034], [-.115, -.185, .185, .028]]), .02); // thumb out as well
    return smin(d, chain(x, y, z, [[-.01, -.02, .078, .044], [-.068, -.06, .114, .038], [-.102, -.11, .090, .031]]), .018);
  };
  const g = sculpt((x, y, z) => (kind ? fist : open)(x, y + w, z, chain(x, y, z, A)), [-.16 * Math.max(1, k * .8), -w - (kind === 1 ? .26 : .42), -.155], [.14, .10, kind === 3 ? .235 : .175], .018);
  return chainSkin(g, (x, y) => smooth(-UP() + .09, -UP() - .09, y) + smooth(-w + .075, -w - .055, y));
}

/** Pale gills under the mushroom cap, from the head out to the rim. */
const gillGeometry = () => { const [y0, , r1] = HAT(0); return surface(144, 10, (u, v) => { const th = u * TAU, r = lerp(.26, r1 + .012, v), rib = (u * 144 % 2 < 1 ? .012 : -.012) * sin(v * PI); return [sin(th) * r, y0 + .035 + .10 * (1 - v) + rib - .035 * v * v, cos(th) * r]; }); };
/** Rolled-up knitted edge of the woolly hat. */
const cuffRoll = () => surface(96, 24, (u, v) => { const th = u * TAU, a = v * TAU, ca = sign(cos(a)) * pow(abs(cos(a)), .6), sa = sign(sin(a)) * pow(abs(sin(a)), .6); return [sin(th) * (.358 + ca * .05), .205 + sa * .072, cos(th) * (.358 + ca * .05)]; });
const pompom = () => { const g = new THREE.IcosahedronGeometry(.135, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .085 * sin(x * 74 + y * 31) * sin(y * 69 + z * 37) * sin(z * 71 + x * 29) + .05 * sin(x * 38) * sin(y * 41) * sin(z * 36); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
const noseGeometry = (kind) => kind === 'long'
  ? surface(24, 24, (u, v) => { const th = u * TAU, r = (.058 - .026 * v + .016 * Math.exp(-(((v - .9) / .12) ** 2))) * sqrt(Math.max(0, 1 - pow(v, 9))) + 1e-4; return [sin(th) * r, .03 - .10 * v * v + cos(th) * r, .27 + .40 * v]; })
  : surface(32, 28, (u, v) => { // a drop: thin between the eyes, heavy and round at the bottom
    const th = u * TAU, t = v * PI, r = .146 * sin(t) * pow(sin(t / 2), 1.5) + 1e-4, k = (1 - cos(t)) / 2; return [sin(th) * r, .135 - .285 * k, .318 + .08 * k + cos(th) * r * .95];
  });
/** A long leg with a knee, from the hip down along -Y; `a` and `b` are the lengths of thigh and shin. The last bit is inside the boot and turns with it. */
const longLeg = (a, b, top, low) => chainSkin(surface(20, 50, (u, v) => { const th = u * TAU, y = v * (a + b + .13), knee = Math.exp(-(((y - a) / .075) ** 2)), calf = Math.exp(-(((y - a - b * .36) / .13) ** 2)), r = lerp(top, low, Math.min(1, y / (a + b))) + .010 * knee, z = cos(th) * r; return [sin(th) * r, -y, z + (z > 0 ? .010 * knee : -.014 * calf)]; }), (x, y) => smooth(-a + .15, -a - .15, y) + smooth(-a - b + .045, -a - b - .045, y));

/** Outline of a wing leaf: along 0..1, across in units of its width. */
const leafAt = (t, r) => [cos(t) * .5 * r + .5, sin(t) * r * (.55 + .45 * cos(t - .5))];
/** A large upper and a small lower leaf: length, width, angle, height. The upper half of the picture is for the upper one. */
export const LEAVES = [[1.08, .24, .20, 0], [.74, .20, -.55, -.08]];
const onLeaf = (k, t, v) => { const [len, wide, a, drop] = LEAVES[k], [x, y] = leafAt(t, v), x0 = x * len, y0 = y * wide; return [x0 * cos(a) - y0 * sin(a), drop + x0 * sin(a) + y0 * cos(a), -.05 * x0 * x0 + .012 * (1 - v)]; };
/** Points all over a leaf except at its root, to see whether it touches something. */
const PROBES = LEAVES.map((_, k) => [1, .55].flatMap((v) => Array.from({ length: v < 1 ? 7 : 18 }, (_, i, n = v < 1 ? 7 : 18) => onLeaf(k, i / n * TAU, v))).filter((p) => Math.hypot(p[0], p[1]) > .2));
function wingGeometry(k) {
  const g = surface(40, 8, (u, v) => onLeaf(k, u * TAU, v)), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const [x, y] = leafAt(uv.getX(i) * TAU, uv.getY(i)); uv.setXY(i, .02 + x * .96, (k ? .25 : .75) + y * .235); n.setXYZ(i, 0, 0, -1); }
  return g;
}
/** Insect wings: a thin clear skin with a net of veins, a strong front edge and a rainbow sheen that changes with the angle. */
function wingMaterial() {
  const W = 1024, H = 512, c = document.createElement('canvas'), q = c.getContext('2d'); c.width = W; c.height = H; q.lineCap = q.lineJoin = 'round';
  for (const k of [0, 1]) {
    const mid = k ? H * .75 : H * .25, at = ([x, y]) => [(.02 + x * .96) * W, mid - y * .235 * H], line = (pts, w, a) => { q.beginPath(); pts.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...at(p))); q.lineWidth = w; q.strokeStyle = `rgba(10,84,112,${a})`; q.stroke(); };
    const skin = q.createLinearGradient(0, 0, W, 0); skin.addColorStop(0, 'rgba(110,240,230,.78)'); skin.addColorStop(.35, 'rgba(176,255,246,.60)'); skin.addColorStop(1, 'rgba(222,250,255,.66)'); q.fillStyle = skin; q.fillRect(0, k * H / 2, W, H / 2);
    // Long veins fan out from the root to the edge; short ones between them make the cells
    const ends = [1.75, 1.05, .55, .12, -.38, -1.0, -1.8], veins = ends.map((t) => { const [x, y] = leafAt(t, 1); return (u) => [x * u, y * (u * .55 + .45 * u * u * (3 - 2 * u)) + .05 * sin(u * PI) * sign(y)]; });
    for (const v of veins) line(Array.from({ length: 25 }, (_, i) => v(i / 24)), 7, .95);
    for (let i = 0; i < veins.length - 1; i++) for (let n = 0; n < 5; n++) { const u = .30 + n * .145 + (i % 2) * .07, a = veins[i](u), b = veins[i + 1](Math.min(.97, u + .03 * (n % 2 ? 1 : -1))); line([a, [(a[0] + b[0]) / 2 + .012, (a[1] + b[1]) / 2], b], 4.5, .85); }
    line(Array.from({ length: 81 }, (_, i) => leafAt(i / 80 * TAU, .98)), 10, .95); line(Array.from({ length: 31 }, (_, i) => leafAt(.35 + i / 30 * 2.6, .965)), 17, .97);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: .35, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .55 });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    { float f = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); vec3 film = .5 + .5 * cos(6.2832 * (vMapUv.x * 1.1 + vMapUv.y * 1.6 + f * 1.4 + vec3(0., .33, .67)));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, film, .30 * (1. - smoothstep(.8, .95, diffuseColor.a))); gl_FragColor.a = min(1., gl_FragColor.a + .10 * f); }`); };
  return m;
}

// ---------------------------------------------------------------- animation, traced frame by frame

/** The original run cycle: 40 frames at 60 fps. */
export const RUN_CYCLE_SECONDS = 40 / 60;
/* The leg table has 20.5 rows per cycle (as traced from the 30 fps recording) and is played back over RUN_CYCLE_SECONDS.
   t, ankle z, boot pitch (toe up = +), lowest point of the boot over ground */
const CYCLE = 20.5;
const LEG = curve(FIG.leg);
/** World speed that makes the planted foot stand still, exactly as in the video. */
export const RUN_SPEED = .154 * R.stride * CYCLE / RUN_CYCLE_SECONDS;

/** Phases where the right and the left boot land. */
export const FOOTFALLS = [4 / CYCLE, 4 / CYCLE + .5];

const legAt = (ph) => LEG((((ph % 1) + 1) % 1) * CYCLE);
/** Ankle height that puts the lowest point of a pitched boot `lift` above the ground. */
const ankleY = (deg, lift, G) => {
  const a = deg * D; let lo = 9;
  for (const [y, z] of [[SOLE_Y, -.19], [SOLE_Y, .30], [-.30, .365], [-.29, -.235], [-.2, .35]]) lo = Math.min(lo, y * G.bootH * cos(a) + z * G.bootL * sin(a));
  return lift - lo;
};

// Everything is expressed as a flat pose so that idle, run and jump can be blended
function idlePose(t) {
  const b = sin(t * 2.1), s = sin(t * 1.05);
  return {
    breath: b, bob: .010 * b, hipPitch: 0, hipYaw: 0, pitch: .4 - 1.1 * b, yaw: s * .8, roll: 0,
    headPitch: Q.headPitch - .9 * b, headYaw: s * 1.6, headRoll: .5 * s, hat: 1.2 * sin(t * 2.1 - .8), hatSide: s * 1.2,
    earUp: Q.earUp + 1.8 * b, earTip: Q.earTip + 2 * sin(t * 2.1 - .6), earFwd: Q.earFwd,
    aRs: -2 + b, aRo: Q.armOut + 2.6 * b, aRe: Q.armBend, aRi: Q.armIn, aLs: -2 + b, aLo: Q.armOut + 2.6 * b, aLe: Q.armBend, aLi: Q.armIn, fist: 0, wrist: Q.wrist, twist: 0,
    rx: Q.feet, rz: 0, rp: 0, rl: 0, lx: Q.feet, lz: 0, lp: 0, ll: 0, toe: Q.toe, hipZ: -.01, sway: 0, lean: Q.lean,
  };
}
function runPose(ph) {
  const w = (k, lag) => cos(k * TAU * (ph - lag)), c = w(1, R.twistLag), c2 = w(2, R.bobLag), h = w(1, R.headLag), ear = w(2, R.earLag), tip = w(2, R.tipLag);
  const r = legAt(ph), l = legAt(ph + .5), k = w(1, R.armLag), e = w(1, R.elbowLag);
  const arm = (f, g) => [lerp(R.armBack, R.armFront, f), lerp(R.outBack, R.outFront, f), lerp(R.bendBack, R.bendFront, g), lerp(R.inBack, R.inFront, f)];
  const [aRs, aRo, aRe, aRi] = arm((1 - k) / 2, (1 - e) / 2), [aLs, aLo, aLe, aLi] = arm((1 + k) / 2, (1 + e) / 2);
  return {
    breath: 0, bob: R.bob0 + R.bob * c2, hipPitch: R.hipPitch, hipYaw: R.hipYaw * c, pitch: R.pitch + R.pitch2 * c2, yaw: R.yaw * c, roll: R.roll * c,
    headPitch: R.headPitch + R.headNod * c2, headYaw: R.headYaw * h, headRoll: R.headRoll * h, hat: R.hatLift + R.hatNod * w(2, R.hatLag), hatSide: R.hatSway * w(1, R.swayLag),
    earUp: R.earUp + R.earFlap * ear, earTip: R.tip + R.tipFlap * tip, earFwd: R.earFwd + R.earFwdFlap * ear,
    aRs, aRo, aRe, aRi, aLs, aLo, aLe, aLi, fist: 1, wrist: 0, twist: 0,
    rx: R.feet, rz: r[0] * R.stride + R.legZ, rp: r[1], rl: Math.max(0, r[2]), lx: R.feet, lz: l[0] * R.stride + R.legZ, lp: l[1], ll: Math.max(0, l[2]), toe: R.toe, hipZ: R.hipZ, sway: R.sway * w(1, R.swayBody), lean: R.lean,
  };
}
// The jump: gather in a squat with the fists in front of the belt, shoot up with the boots together and one
// arm reaching, open both arms wide on the way down.
const both = (s, o, e, n) => ({ aRs: s, aRo: o, aRe: e, aRi: n, aLs: s, aLo: o, aLe: e, aLi: n });
const SQUAT = {
  breath: 0, bob: -.15, hipPitch: 6, hipYaw: 0, pitch: 7, yaw: 0, roll: 0, headPitch: -8, headYaw: 0, headRoll: 0, hat: -5, hatSide: 0,
  earUp: 40, earTip: 4, earFwd: 12, ...both(4, 54, 44, -98), fist: 1, wrist: 0, twist: 0,
  rx: Q.feet, rz: 0, rp: 0, rl: 0, lx: Q.feet, lz: 0, lp: 0, ll: 0, toe: Q.toe, hipZ: -.03, sway: 0, lean: 0,
};
const RISE = {
  breath: 0, bob: .05, hipPitch: 4, hipYaw: 0, pitch: -3, yaw: 0, roll: 0, headPitch: -20, headYaw: 0, headRoll: 0, hat: 12, hatSide: 0,
  earUp: 36, earTip: 20, earFwd: 8, ...both(-8, 38, 14, -8), fist: 0, wrist: -10, twist: 0,
  rx: .125, rz: -.02, rp: -34, rl: 0, lx: .125, lz: -.09, lp: -46, ll: .03, toe: 2, hipZ: 0, sway: 0, lean: 0,
};
const TOP = {
  ...RISE, pitch: 4, roll: -7, headPitch: -14, headRoll: -5, hat: 2, hatSide: 6, earUp: 50, earTip: 10,
  aRs: 12, aRo: 138, aRe: 10, aRi: 0, aLs: -6, aLo: 72, aLe: 12, aLi: 0, wrist: 0, rx: .14, rz: .08, rp: -14, rl: .10, lx: .14, lz: -.10, lp: -34, ll: .02,
};
const FALL = {
  ...RISE, hipPitch: 2, pitch: 3, headPitch: -12, hat: -13, earUp: 62, earTip: -10, ...both(4, 122, 10, 0), wrist: 0,
  rx: .19, rz: .02, rp: 4, rl: .04, lx: .19, lz: -.02, lp: -4, ll: .02, toe: 8,
};
const mix = (a, b, w) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], w); return o; };
// Always the same jump, but never quite identical: a few degrees of difference, drawn anew at every take-off
const VARY = { aRs: 8, aRo: 9, aRe: 7, aLs: 8, aLo: 9, aLe: 7, roll: 2, headRoll: 2, headYaw: 4 };
const vary = (pose, much = 1) => { const o = { ...pose }; for (const k in VARY) o[k] += much * VARY[k] * (Math.random() * 2 - 1); return o; };
// Stilk's own jump, from his video: a deep squat with the fists out to the sides, off with long straight legs, knees pulled up and
// open hands beside the hat at the top, legs out again for a soft deep landing. `up` is how far the boots are pulled up.
const HANG = { ...RISE, hipPitch: 0, pitch: 0, headPitch: -4, hat: 4, earUp: 44, earTip: 8, wrist: 0 };
const TUCK = {
  squat: { ...SQUAT, bob: -.27, hipZ: -.10, hipPitch: 8, pitch: 6, headPitch: 6, hat: -4, earUp: 48, ...both(6, 88, 8, 6), rx: .20, lx: .20 },
  rise: { ...HANG, ...both(14, 34, 34, -8), rx: .15, lx: .15, rz: 0, lz: 0, rp: -24, lp: -24, rl: 0, ll: 0 },
  top: { ...HANG, headPitch: -2, ...both(6, 94, 8, 62), twist: -70, rx: .13, lx: .13, rz: .02, lz: .02, rp: -44, lp: -44, rl: 0, ll: 0 },
  fall: { ...HANG, hat: 14, earUp: 58, ...both(4, 94, 8, 54), twist: -70, rx: .17, lx: .17, rz: .02, lz: .02, rp: -14, lp: -14, rl: 0, ll: 0 },
  up: [-.08, .34, -.08], dip: .27, vary: .35,
};
const JUMP = { squat: SQUAT, rise: RISE, top: TOP, fall: FALL, up: null, dip: .13, vary: 1 };
const jumpPose = (vy, { rise: RISE, top, fall }) => vy > 2.5 ? mix(top, RISE, smooth(2.5, 6.5, vy)) : mix(fall, top, smooth(-3, 2.5, vy));
const ARMS = new Set(['aRs', 'aRo', 'aRe', 'aRi', 'aLs', 'aLo', 'aLe', 'aLi', 'wrist', 'twist']);

/** Out of balance at an edge: tips over it (dir 1: in front of him, -1: behind him), arms going up and down like a seesaw,
 * the hat lagging behind. Wild at first, then he nearly has it under control; traced from the video. */
function totter(t, dir, idle) {
  const k = .42 + .58 * Math.exp(-Math.max(0, t - 1.1) * .8), w = sin(t * 6.1) * k, late = sin(t * 6.1 - 1.1) * k, tip = .72 + .28 * sin(t * 3.7 + .6), f = dir > 0;
  return {
    ...idle, bob: -.05 - .02 * abs(w), hipPitch: dir * (f ? 9 : 7) * tip, pitch: dir * (f ? 15 : 12) * tip, roll: 8 * w, yaw: 5 * late, sway: .035 * w, lean: dir * .075 * tip, hipZ: dir * .03,
    headPitch: f ? 7 + 4 * late : -9 + 4 * late, headRoll: -7 * late, headYaw: 4 * w, hat: f ? -10 : 9, hatSide: -20 * sin(t * 6.1 - 1.9) * k, earUp: Q.earUp + 7 + 6 * late, earTip: 10 * late,
    aRs: f ? 12 + 10 * late : 34 + 26 * late, aLs: f ? 12 - 10 * late : 34 - 26 * late, aRo: 76 + 27 * w, aLo: 76 - 27 * w, aRe: 14, aLe: 14, aRi: 6, aLi: 6, fist: 0, wrist: 0, twist: 0,
    rp: f ? -5 * tip : 9 * tip, lp: f ? -5 * tip : 9 * tip, rl: .05 * Math.max(0, w - .35), ll: .05 * Math.max(0, -w - .35),
  };
}
/** An edge beside him (s: -1 his right, 1 his left): he is just a little out of balance: lifts the other leg a bit, leans
 * slightly, steadies himself with his arms and finds his feet again. Then he stands still for a while. `roll` tips the whole body about the boot on the edge. */
const TOPPLE = 7.5;
function topple(time, s, idle) {
  const t = (time % TOPPLE) - .2, over = smooth(.12, .62, t) ** 1.5 * (1 - smooth(2.2, 2.85, t)), hold = smooth(.45, .7, t) * (1 - smooth(1.95, 2.15, t)), tuck = smooth(1.98, 2.2, t) * (1 - smooth(3.1, 3.6, t)), fling = smooth(0, .25, t) * (1 - smooth(1.98, 2.2, t)), calm = 1 - .45 * smooth(.7, 1.9, t);
  const flap = sin(t * 9) * calm, back = 1.5 * smooth(2.6, 2.95, t) * (1 - smooth(2.95, 3.4, t)), leg = smooth(.25, .65, t) * (1 - smooth(2.15, 2.6, t)), slip = smooth(0, .2, t) * (1 - smooth(.3, .6, t));
  const out = [4 + 5 * flap * hold, lerp(62, 56, over) + 9 * flap * hold, 14, 4], inn = [4 - 5 * flap * hold, lerp(66, 80, over) + 10 * sin(t * 9 + 1.3) * calm * hold, 16, 4], fist = [8, 44, 24, -14];
  const arm = (a, k) => { const base = k ? [idle.aRs, idle.aRo, idle.aRe, idle.aRi] : [idle.aLs, idle.aLo, idle.aLe, idle.aLi]; return base.map((v, i) => lerp(lerp(v, a[i], fling), fist[i], tuck)); }, right = s < 0, z = right ? 1 : -1;
  const near = { x: Q.feet + .02 * leg, l: 0, p: -14 * slip }, far = { x: Q.feet + .07 * leg, l: .11 * leg, p: 6 * leg }, [r, l] = right ? [near, far] : [far, near];
  return {
    pose: { ...idle, ...arms(arm(right ? out : inn, true), arm(right ? inn : out, false)), bob: idle.bob - .06 * slip - .04 * tuck, roll: z * (2.5 * over - 1.5 * tuck * (1 - over)), headRoll: -z * (5 * over + 1.5 * tuck * (1 - over)), headPitch: idle.headPitch - 2 * hold + 2 * tuck, headYaw: s * 5 * hold,
      hat: idle.hat + 2 * flap * hold, hatSide: z * (6 * over - 5 * tuck), earUp: idle.earUp + 6 * hold + 2 * flap * hold, earTip: idle.earTip + 4 * flap * hold, rx: r.x, rl: r.l, rp: r.p, lx: l.x, ll: l.l, lp: l.p, fist: 0 },
    roll: z * (7 * over + 1.6 * sin(t * 4.5) * hold - back), slide: smooth(0, .3, t) * (1 - smooth(2.9, 3.6, t)),
  };
}
// ---------------------------------------------------------------- party: the victory and the disco dance

/** Shows key poses one after the other. Row: time, pose, hands [right, left] (0 open, 1 fist, 2 index finger up). */
function track(rows, t) {
  let i = 0; while (i < rows.length - 1 && t >= rows[i + 1][0]) i++;
  const [t0, a, hands, soft = .5] = rows[i], b = rows[i + 1]; if (!b) return [a, hands];
  return [mix(a, b[1], smooth(lerp(t0, b[0], soft), b[0], t)), t > lerp(t0, b[0], .8) ? b[2] : hands];
}
const arms = (r, l) => ({ aRs: r[0], aRo: r[1], aRe: r[2], aRi: r[3], aLs: l[0], aLo: l[1], aLe: l[2], aLi: l[3] });
const STAND = { ...SQUAT, bob: 0, hipPitch: 0, pitch: 0, headPitch: Q.headPitch, hat: 0, earUp: Q.earUp, earTip: Q.earTip, hipZ: -.01, ...both(-2, Q.armOut, Q.armBend, Q.armIn) };

// Victory: fists ready, deep squat, one turn in the air with the finger towards the sky, and a proud pose
const READY = { ...STAND, bob: -.03, ...both(30, 34, 72, -64), headPitch: 6, earUp: 44 };
const DEEP = { ...SQUAT, bob: -.17, ...both(6, 50, 34, -62), headPitch: 10, earUp: 48 };
const SKY = {
  ...RISE, bob: .02, pitch: -4, roll: -11, headPitch: -12, headRoll: -9, hat: -8, hatSide: -9, earUp: 46, earTip: 12, ...arms([10, 152, 8, 6], [34, 34, 78, -58]), wrist: 0,
  rx: .13, rz: -.26, rp: -72, rl: .30, lx: .10, lz: .02, lp: -26, ll: .0, toe: 8,
};
const PROUD = {
  ...STAND, bob: -.05, sway: .02, pitch: -2, roll: -13, headPitch: 0, headRoll: -11, headYaw: -4, hat: -3, hatSide: -8, earUp: 44, earTip: 8, ...arms([14, 82, 14, 84], [-14, 58, 26, -112]),
  rx: .27, lx: .27, toe: 24,
};
const NONE = [], FISTS = [1, 1];
const CHEER = {
  seconds: 4.9, cues: [[1.04, 'lift'], [2.42, 'land'], [2.95, 'pose']],
  frame(t) {
    const shift = sin(t * 13) * smooth(.15, .3, t) * smooth(.95, .8, t), up = clamp((t - 1.04) / 1.38), [p, hands] = track([[0, STAND, [0, 0], .1], [.24, READY, FISTS, .3], [.80, READY, FISTS, 0], [1.0, DEEP, FISTS, .1], [1.24, SKY, [2, 1]], [2.16, SKY, [2, 1], .1], [2.46, DEEP, FISTS, .35], [2.86, PROUD, FISTS, .2]], t);
    const o = { ...p, bob: p.bob + .02 * abs(shift), sway: p.sway + .012 * shift, ll: p.ll + .05 * Math.max(0, shift), rl: p.rl + .05 * Math.max(0, -shift) };
    if (t > 2.86) { const b = sin((t - 2.86) * 4.2); o.bob += .008 * b; o.earUp += 2 * b; o.aRi += 3 * b; }
    // Up quickly, floating at the top, down briskly
    return { pose: o, hands, y: t > 1.04 && t < 2.42 ? .60 * (1 - pow(abs(up * 2 - 1), 3.2)) : 0, turn: TAU * smooth(1.12, 2.02, t), smile: t > 2.7 };
  },
};

// The dance: 32 beats, laid over the video picture by picture. The boots stay planted and the head stays level; the arms snap from
// one side to the other and rest there. Index finger and thumb up, arms from side to side, a quick turn, a finger in the air.
// f0/f1: twist of the right and left forearm, f2/f3: bend of the wrists
const BEAT = 60 / 126;
const fore = (r, l, wr = 0, wl = 0) => ({ f0: r, f1: l, f2: wr, f3: wl });
const LEVEL = { ...STAND, ...fore(0, 0) };
const UP2 = { ...LEVEL, ...both(16, 62, 18, 112), ...fore(95, 95), earUp: 46 };
const sweep = (s) => { const near = [26, 56, 40, -112], far = [16, 80, 6, -8]; return { ...LEVEL, ...(s > 0 ? arms(near, far) : arms(far, near)), ...(s > 0 ? fore(-100, 0, 20, -45) : fore(0, -100, -45, 20)), roll: -3.5 * s, headRoll: 3.5 * s, yaw: 3 * s, headYaw: -2 * s, sway: .03 * s, hatSide: 4 * s }; };
const FINGER = { ...LEVEL, ...arms([4, 56, 26, -92], [24, 46, 20, 124]), ...fore(-60, 50, 20, 0), bob: -.03, roll: 4, headRoll: 1, headPitch: -9, earUp: 46, rx: .23, lx: .23, toe: 20 };
const OPEN = [0, 0], POINTS = [3, 3], LAST = [0, 2];
const ROUND = [[0, UP2, POINTS, .9], [4, sweep(1), OPEN], [5, sweep(-1), OPEN], [6, sweep(1), OPEN], [7, sweep(-1), OPEN], [8, sweep(1), OPEN], [9, sweep(-1), OPEN], [10, sweep(1), OPEN], [11, sweep(-1), OPEN, .74], [13.05, FINGER, LAST, .88], [16, UP2, POINTS]];
export const DANCE = {
  seconds: BEAT * 32 + .9, beat: BEAT, cues: [[BEAT * 13.35, 'glint'], [BEAT * 29.35, 'glint']],
  frame(t) {
    const b = t / BEAT, r = b >= 32 ? 15 : b % 16, [p, hands] = track(ROUND, r), f = r % 1, fingers = r < 3.7, sweeping = r >= 4 && r < 12, spin = smooth(12, 13, r), mid = 4 * spin * (1 - spin);
    // Up on the beat with the fingers, a little dip while the arms change sides
    const bob = fingers ? .034 * cos(f * TAU) - .012 : sweeping ? -.045 * Math.max(0, sin((f - .5) * TAU)) : 0, tilt = fingers ? 2.2 * sin(r * PI) : 0;
    const lift = sweeping && r > 4.3 && r < 11.2 ? 30 * Math.max(0, sin((f - .5) * TAU)) : 0; // the arms pass in front of the belly
    const o = { ...p, aRs: p.aRs + lift, aLs: p.aLs + lift, aRe: p.aRe + lift * 1.2, aLe: p.aLe + lift * 1.2, bob: p.bob + bob, roll: p.roll + tilt, headRoll: p.headRoll - tilt, hat: p.hat - (fingers || sweeping ? 3 * sin((f - .2) * TAU) : 0), hatSide: p.hatSide + 22 * mid, earTip: p.earTip + 4 * sin(f * TAU), rl: p.rl + .13 * mid, rp: p.rp - 34 * mid, rz: p.rz - .12 * mid };
    // The hips dance too: they swing against the arms, and in small circles while the fingers are up
    const h = fingers ? -sin(r * PI) * .9 : sweeping || (r >= 3.7 && r < 4) ? clamp(p.roll / 3.5, -1, 1) : r > 13 && r < 15.6 ? .45 * sin((r - 13) * PI) : 0, thrust = fingers ? 5 * cos(f * TAU) : sweeping ? 6 * sin((f - .25) * TAU) : 0; o.hipPitch += thrust; o.pitch -= thrust; o.roll -= 9 * h; o.yaw -= 13 * h; o.sway -= .02 * h;
    return { pose: o, hands, swing: [.062 * h, 13 * h, 9 * h], fore: [o.f0, o.f1, o.f2, o.f3], y: 0, turn: b >= 32 ? 0 : -TAU * spin };
  },
};

export class Goblin extends THREE.Group {
  /** `figure`: one of FIGURES */
  constructor(figure = FIGURES[0]) {
    super(); F = this.figure = figure; G = this.shape = { ...FIG.shape, ...F.shape };
    const M = this.mats = materials(F.skin);
    const node = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Bone(); o.position.set(x, y, z); parent.add(o); return o; };
    const mesh = (geo, mat, parent, cast = true) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
    this.skins = [];
    const skinned = (geo, mat, parent, bones) => {
      const o = new THREE.SkinnedMesh(geo, mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      parent.add(o); this.skins.push([o, bones]); return o;
    };
    const body = this.body = node(this);
    const hips = this.hips = node(body, 0, .815, 0);
    const chest = this.chest = node(hips);
    const inv = (g) => g.translate(0, -.815, 0);

    // geometry in the hips' space; the skirt follows the hips and the shirt the chest
    this.shirt = skinned(chainSkin(inv(tunicGeometry()), (x, y) => smooth(-.1, .14, y)), M.cloth, hips, [hips, chest]);
    skinned(chainSkin(inv(beltGeometry()), () => .42), M.leather, hips, [hips, chest]);
    this.scarf = node(chest, 0, .4 + F.up, 0);
    mesh(arcUV(scarfGeometry(), 96).translate(0, -1.215, 0), M.scarf, this.scarf);

    // head, hat and ears
    const head = this.head = node(chest, 0, G.headY + F.up, 0);
    const skull = new THREE.SphereGeometry(.335, 48, 32), sp = skull.attributes.position;
    for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) sp.setY(i, sp.getY(i) * .5); // flat below, hidden by the scarf
    mesh(skull.translate(0, .03, 0), M.face, head);
    this.eyes = new THREE.Group(); head.add(this.eyes); this.eyes.visible = false;
    const E = F.eyes; for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(.036, 16, 12).scale(E.k[0], E.k[1], .5), M.eye, this.eyes, false); e.position.set(s * E.x, E.y, .318); e.rotation.y = s * .33; e.receiveShadow = false; }
    if (F.nose) mesh(noseGeometry(F.nose), M.skin, head);
    // Laughing eyes for the party: two little arches
    this.smile = new THREE.Group(); head.add(this.smile); this.smile.visible = false; const glad = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const s of [-1, 1]) { const e = mesh(new THREE.TorusGeometry(.052, .0135, 8, 16, PI * .86).rotateZ(PI * .07).scale(1, .85, 1), glad, this.smile, false); e.position.set(s * .108, .0, .318); e.rotation.set(-.05, s * .33, -s * .12); e.receiveShadow = false; }
    if (F.cap === 'wizard') { mesh(arcUV(brimGeometry(), 72), M.brim, head); mesh(bandGeometry(), M.leather, head); }
    if (F.cap === 'mushroom') mesh(gillGeometry(), new THREE.MeshStandardMaterial({ color: 0xffe9d2, roughness: .9, side: THREE.DoubleSide, emissive: 0xffc9b0, emissiveIntensity: .16 }), head);
    if (F.cap === 'beanie') mesh(arcUV(cuffRoll(), 96), M.scarf, head);
    const joints = [0, .36, .58, .78].map((s) => HAT(s)); let prev = head, pp = [0, 0];
    this.hat = joints.map(([y, z]) => { prev = node(prev, 0, y - pp[0], z - pp[1]); pp = [y, z]; return prev; });
    const hg = hatGeometry(), uv = hg.attributes.uv;
    skinned(chainSkin(hg, (x, y, z, i) => { const s = uv.getY(i) / .94; return F.cap === 'mushroom' ? 0 : smooth(.2, .45, s) + smooth(.45, .66, s) + smooth(.66, .9, s); }), M.hat, head, this.hat);
    if (F.cap === 'beanie') { const [y, z] = HAT(1), [y3, z3] = HAT(.78); mesh(pompom(), M.scarf, this.hat[3]).position.set(0, y - y3 + .085, z - z3); }

    this.ears = [-1, 1].map((s) => {
      const root = new THREE.Group(); root.position.set(s * G.earX, G.earY, 0); root.scale.x = s; head.add(root);
      const a = node(root), b = node(a, 0, G.earL * .44, 0);
      skinned(earGeometry(), M.skin, a, [a, b]); return { a, b, s };
    });

    // arms
    const openG = once(`open${F.id}`, () => armGeometry(0)), fistG = once(`fist${F.id}`, () => armGeometry(1)), pointG = once(`point${F.id}`, () => armGeometry(2)), pairG = once(`pair${F.id}`, () => armGeometry(3)), sleeveG = sleeveGeometry();
    this.arms = [-1, 1].map((s) => {
      const root = new THREE.Group(); root.position.set(s * G.shX, G.shY + F.up, 0); root.scale.x = s; chest.add(root);
      const a = node(root), b = node(a, 0, -UP(), 0), h = node(b, 0, -FORE(), 0);
      mesh(sleeveG, M.cloth, a);
      return { a, b, h, open: skinned(openG, M.skin, a, [a, b, h]), fist: skinned(fistG, M.skin, a, [a, b, h]), point: skinned(pointG, M.skin, a, [a, b, h]), pair: skinned(pairG, M.skin, a, [a, b, h]), s };
    });

    // legs
    const legG = new THREE.CylinderGeometry(G.legR * F.leg, .088 * F.leg, 1, 24, 1).translate(0, -.5, 0), bootG = once('boot', bootGeometry), soleG = soleGeometry(), cuffG = cuffGeometry();
    this.legs = [-1, 1].map((s) => {
      const foot = new THREE.Group(); this.add(foot); let leg, shin, ankle;
      if (F.knee) { leg = node(this); shin = node(leg, 0, -F.knee[0], 0); ankle = node(shin, 0, -F.knee[1], 0); skinned(longLeg(...F.knee, G.legR * F.leg, .088 * F.leg), M.skin, leg, [leg, shin, ankle]); } else leg = mesh(legG, M.skin, this);
      mesh(bootG, M.boot, foot); mesh(cuffG, M.boot, foot); mesh(soleG, M.sole, foot);
      return { leg, shin, ankle, foot, s };
    });

    if (F.wings) {
      const m = wingMaterial(), g = [wingGeometry(0), wingGeometry(1)];
      this.wings = [-1, 1].flatMap((s) => [0, 1].map((k) => { const w = new THREE.Group(); w.position.set(s * .05, .24 + F.up, -.215); w.scale.x = s; w.userData = { s, k }; chest.add(w); const o = mesh(g[k], m, w); o.receiveShadow = o.castShadow = false; return w; }));
    }

    this.apply(idlePose(0)); this.updateMatrixWorld(true);
    // Bind in a neutral position
    this.neutral(); for (const L of this.legs) if (L.shin) L.leg.scale.y = 1; this.updateMatrixWorld(true);
    for (const [o, bones] of this.skins) o.bind(new THREE.Skeleton(bones));
    this.jumps = this.figure.tuck ? TUCK : JUMP; this.style = this.jumps; this.phase = 0; this.time = 0; this.run = 0; this.air = 0; this.arms01 = 0; this.duck = 0; this.dip = 0; this.dipTo = 0; this.gather = false; this.party = -1; this.act = null; this.cues = NONE; this.hands = null; this.hop = 0; this.turn = 0; this.apply(idlePose(0));
  }

  neutral() { this.traverse((o) => { if (o.isBone) o.rotation.set(0, 0, 0); }); this.body.position.set(0, 0, 0); }
  /** Puts on an outfit from textures.js. */
  wear(o) { this.mats.wear(o); this.rich = this.eyes.visible = true; }
  setTextured(on) { this.mats.setTextured(on); this.eyes.visible = on; }

  happy(on) { this.smile.visible = !!on; this.eyes.visible = !on && !!this.rich; }
  /** Take-off */
  leap() { this.gather = false; const J = this.jumps; this.style = { rise: J.rise, top: vary(J.top, J.vary), fall: vary(J.fall, J.vary) }; }
  /** Starts the victory hops. */
  cheer() { this.party = 0; this.act = CHEER; this.gather = false; return this.act.seconds; }
  /** Starts the disco dance, DANCE.seconds long. */
  dance() { this.party = 0; this.act = DANCE; this.gather = false; }
  /** Lets go of a dance or victory; the pose fades out. */
  stopParty() { if (this.party >= 0) this.party = Math.max(this.party, this.act.seconds - .01); }
  /** Touch-down: knees give way according to the impact (0..1). */
  land(k) { this.dipTo = k; }
  still() { this.gather = false; this.party = -1; this.fore = this.swing = null; this.edge = this.rim = this.tip = this.over = this.slide = 0; this.whoa = false; this.hands = null; this.turn = this.hop = this.ease = 0; this.happy(false); this.air = this.arms01 = this.duck = this.dip = this.dipTo = 0; }
  /** speed: ratio of full running speed (0..1) */
  update(dt, speed, airborne = false, vy = 0) {
    this.time += dt; this.dt = dt; this.vy = vy;
    this.run += (smooth(0, .55, speed) - this.run) * (1 - Math.exp(-dt * 17));
    this.air += ((airborne ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 16));
    if (this.run < .02 && speed < .02) this.phase = .22; // first step starts from a passing pose
    this.phase = (this.phase + dt / RUN_CYCLE_SECONDS * lerp(.62, 1, clamp(speed)) * (airborne ? .35 : 1) / this.figure.gait) % 1; // longer legs, slower steps
    // Arms sink slowly from the open landing pose when he stands still
    const ease = (r) => 1 - Math.exp(-dt * r);
    this.arms01 = airborne ? this.air : this.arms01 * Math.exp(-dt * lerp(6.5, 14, this.run));
    this.duck += ((this.gather ? 1 : 0) - this.duck) * ease(this.gather ? 60 : 13);
    this.dip += (this.dipTo - this.dip) * ease(40); this.dipTo *= Math.exp(-dt * 9); if (airborne) this.dipTo = 0;
    const ground = mix(idlePose(this.time), runPose(this.phase), this.run), jump = this.jump ||= {};
    Object.assign(jump, airborne ? jumpPose(vy, this.style) : this.style.fall);
    const p = {}; for (const k in ground) p[k] = lerp(lerp(ground[k], jump[k], ARMS.has(k) ? this.arms01 : this.air), this.jumps.squat[k], this.duck);
    if (!airborne && this.arms01 > .12 && this.run < .5) p.fist = 0;
    p.bob -= this.jumps.dip * this.dip; p.headPitch += 9 * this.dip; p.pitch += 5 * this.dip; p.hat -= 9 * this.dip; p.earUp -= 10 * this.dip;
    this.low = this.figure.tuck ? clamp(2 * Math.max(this.duck, this.dip)) * (1 - this.air) : 0; p.hipZ -= .09 * this.dip * (this.low > 0);
    // At an edge: the wobble fades in, and out again as soon as he steps back
    const near = airborne ? 0 : this.edge || 0; if (near && near !== this.rim) { if (abs(near) + abs(this.rim || 0) > 2) this.tip = 0; this.rimT = 0; this.side = near; } this.rim = near; if (near) this.side = near; this.rimT = (this.rimT || 0) + dt;
    this.tip = (this.tip || 0) + ((near ? 1 : 0) - (this.tip || 0)) * ease(near ? 9 : 6); this.tilt = (this.tilt || 0) + ((this.side || 1) - (this.tilt || 0)) * ease(8);
    this.over = this.slide = 0; const beside = abs(this.side || 0) === 2, t1 = (this.rimT % TOPPLE); if (near && beside && t1 >= .25 && t1 - dt < .25) this.whoa = true;
    if (this.tip > .01 && beside) { const s = this.side / 2, q = topple(this.rimT, s, idlePose(this.time)), k = this.tip * (1 - this.run) * (1 - this.air); for (const n in p) p[n] = lerp(p[n], q.pose[n], k); this.over = q.roll * k * D; this.slide = q.slide * k * s; }
    else if (this.tip > .01) { const q = totter(this.rimT, this.tilt > 0 ? 1 : -1, idlePose(this.time)), k = this.tip * (1 - this.run) * (1 - this.air) * Math.min(1, abs(this.tilt) * 1.3); for (const n in p) p[n] = lerp(p[n], q[n], k); }
    this.hop = 0; this.cues = NONE;
    const on = this.party >= 0; this.ease = (this.ease || 0) + ((on ? 1 : 0) - (this.ease || 0)) * ease(on ? 16 : 9);
    if (on) {
      const t0 = this.party, t = this.party += dt; this.last = this.act.frame(t, idlePose(this.time)); this.hop = this.last.y; this.turn = this.last.turn; this.cues = this.act.cues.filter(([c]) => t0 < c && t >= c).map((c) => c[1]);
      if (t > this.act.seconds) { this.party = -1; this.turn = 0; }
    }
    if (this.ease > .01 && this.last) for (const k in p) p[k] = lerp(p[k], this.last.pose[k], this.ease);
    this.hands = this.ease > .5 && this.last ? this.last.hands : null; this.swing = this.last?.swing && this.ease > .01 ? this.last.swing.map((v) => v * this.ease) : null; this.fore = this.last?.fore && this.ease > .01 ? this.last.fore.map((v) => v * this.ease) : null; this.happy(on && this.last.smile);
    this.apply(p);
  }
  pose(phase) { return phase < 0 ? idlePose(0) : runPose(phase); }
  freeze(phase) { this.phase = phase; this.apply(phase < 0 ? idlePose(0) : runPose(phase)); }

  /** The thighs push the skirt of the shirt in front of them instead of going through it. Works on the 65 x 41 grid of tunicGeometry:
   * every point moves straight out from the middle until it is outside the thigh; its neighbours follow, so that the cloth stays smooth.
   * It is pushed at once but sinks back slowly, ripples while running and lifts when falling. */
  drape(knee) {
    const g = this.shirt.geometry, p = g.attributes.position, n = g.attributes.normal, W = 65, C = this._cloth ||= { p: p.array.slice(), n: n.array.slice(), out: new Float32Array(W), was: new Float32Array(p.count), lift: 0, speed: 0, m: new THREE.Matrix4(), a: new THREE.Vector3(), d: new THREE.Vector3() }, P = C.p, N = C.n, t = C.out;
    this.hips.updateMatrix(); C.m.copy(this.hips.matrix); C.m.elements[12] += this.body.position.x; C.m.elements[13] += this.body.position.y; C.m.elements[14] += this.body.position.z; C.m.invert();
    const dt = Math.min(.05, this.dt || 0), sink = dt ? Math.exp(-dt * 11) : 0, air = this.air || 0, run = (this.run || 0) * (1 - air), hem = -.249 * this.figure.skirt, T = this.time || 0;
    const want = air * clamp(-(this.vy || 0) / 7, -.25, 1) * .085 + run * .012; C.speed += ((want - C.lift) * 210 - C.speed * 13) * dt; C.lift += C.speed * dt; this.dt = 0;
    const legs = this.legs.map((L) => { const a = L.leg.position.clone().applyMatrix4(C.m), d = new THREE.Vector3(0, -1, 0).applyQuaternion(L.leg.quaternion).transformDirection(C.m); return { a, d }; }), R = this.shape.legR * this.figure.leg, len = knee + .06, most = this.figure.knee ? .22 : .055; // short legs swing out so flat that the cloth would become a spike
    for (let j = 0; j < p.count / W; j++) {
      const y = P[j * W * 3 + 1]; if (y > -.03) continue; const inner = j > 33, r = R + (inner ? .016 : .040), fade = smooth(-.03, -.12, y);
      for (let i = 0; i < W; i++) {
        const k = (j * W + i) * 3, x = P[k], z = P[k + 2], l = Math.hypot(x, z) || 1, ex = x / l, ez = z / l, deep = clamp((y + .02) / (hem + .02)), th = i / 64 * TAU; let far = deep * deep * (C.lift + run * .016 * sin(th * 3 + T * 17) + .003 * sin(th * 2 + T * 2.1));
        for (const { a, d } of legs) { // where does the line from the middle through this point leave the thigh?
          const ox = x - a.x, oy = P[k + 1] - a.y, oz = z - a.z, od = ox * d.x + oy * d.y + oz * d.z, ed = ex * d.x + ez * d.z, A = 1 - ed * ed, B = ox * ex + oz * ez - od * ed, Q = ox * ox + oy * oy + oz * oz - od * od - r * r, D = B * B - A * Q;
          if (D <= 0 || A < .02) continue; const e = (-B + sqrt(D)) / A, h = od + e * ed; if (e > far && h > 0) far = e * smooth(len + .10, len, h);
        }
        t[i] = Math.min(far, most) * fade; const w = j * W + i; if (C.was[w] * sink > t[i]) t[i] = C.was[w] * sink;
      }
      for (let q = 0; q < 2; q++) { for (let i = 0; i < W * 2; i++) { const a = i % 64, b = (i + 1) % 64; t[b] = Math.max(t[b], t[a] * .86); } for (let i = W * 2; i > 0; i--) { const a = i % 64, b = (i + 63) % 64; t[b] = Math.max(t[b], t[a] * .86); } } t[64] = t[0]; C.was.set(t, j * W);
      for (let i = 0; i < W; i++) { const k = (j * W + i) * 3, l = Math.hypot(P[k], P[k + 2]) || 1, ex = P[k] / l, ez = P[k + 2] / l, s = (t[(i + 1) % 64] - t[(i + 63) % 64]) * 3.2; p.array[k] = P[k] + ex * t[i]; p.array[k + 2] = P[k + 2] + ez * t[i]; n.array[k] = N[k] - ez * s; n.array[k + 2] = N[k + 2] + ex * s; }
    }
    p.needsUpdate = n.needsUpdate = true;
  }

  /** Wings flutter in the free space only: swept back past arms and dress, and low enough to stay below the hat. */
  fold() {
    const F = this.figure, C = this._w ||= { arm: Array.from({ length: 8 }, () => new THREE.Vector3()), v: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), back: [0, 0], low: [0, 0] }, { v, q, e } = C, H = this.head, [y0, r0] = F.roof, { upper, fore, thick } = F.arm;
    for (const [i, A] of this.arms.entries()) { // both arms as three straight pieces in the space of the chest
      const P = C.arm.slice(i * 4, i * 4 + 4), S = A.a.parent.position, put = (p) => { p.x *= A.s; p.add(S); };
      P[0].copy(S); put(P[1].set(0, -upper, 0).applyQuaternion(A.a.quaternion));
      P[2].set(0, -fore, 0).applyQuaternion(A.b.quaternion); P[2].y -= upper; put(P[2].applyQuaternion(A.a.quaternion));
      P[3].set(0, -.36, 0).applyQuaternion(A.h.quaternion); P[3].y -= fore; P[3].applyQuaternion(A.b.quaternion); P[3].y -= upper; put(P[3].applyQuaternion(A.a.quaternion));
    }
    q.copy(H.quaternion).invert();
    const at = (p, s, a, d) => v.set(p[0], p[1], p[2]).applyEuler(e.set(0, a * D, -d * D)).multiply(C.m.set(s, 1, 1)).add(C.root.set(s * .05, .24 + F.up, -.215)); C.m ||= new THREE.Vector3(); C.root ||= new THREE.Vector3();
    const arm = (P, i) => { const a = P[i], b = P[i + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, t = clamp(((v.x - a.x) * x + (v.y - a.y) * y + (v.z - a.z) * z) / (x * x + y * y + z * z)); return Math.hypot(v.x - a.x - x * t, v.y - a.y - y * t, v.z - a.z - z * t) < (i ? i > 1 ? .13 : .115 * thick + .03 : lerp(.19, .12, t)); };
    const hits = (k, a, d) => { for (const s of [-1, 1]) for (const p of PROBES[k]) { at(p, s, a, d); if (Math.hypot(v.x, v.z) < .25 + .75 * clamp(-v.y - .02, 0, .5)) return true; const P = s < 0 ? C.arm.slice(0, 4) : C.arm.slice(4); if (arm(P, 0) || arm(P, 1) || arm(P, 2)) return true; } return false; };
    const roof = (k, a, d) => { for (const s of [-1, 1]) for (const p of PROBES[k]) { at(p, s, a, d).sub(H.position).applyQuaternion(q).divideScalar(F.head); if (v.y > y0 - .06 + Math.max(0, Math.hypot(v.x, v.z) - r0 - .1) * 2.2) return true; } return false; };
    const t = this.time, air = this.air || 0, beat = lerp(13, 20, air), flap = .5 + .5 * lerp(sin(t * 3.1), sin(t * 34), air), dt = Math.min(.05, this.dt || 0), slow = Math.exp(-dt * 5);
    const first = (from, to, bad) => { if (!bad(from)) return from; let lo = from, hi = to; for (let x = from + 6; x < to; x += 6) { if (!bad(x)) { hi = x; break; } lo = x; } for (let n = 0; n < 4; n++) { const m = (lo + hi) / 2; if (bad(m)) lo = m; else hi = m; } return hi; };
    for (const k of [0, 1]) {
      let a = 14 + 5 * k, d = 0;
      for (let n = 0; n < 2; n++) { d = first(0, 46, (x) => roof(k, a, x) || roof(k, a + beat, x)); a = first(14 + 5 * k, 70, (x) => hits(k, x, d)); }
      a = C.back[k] = Math.max(a, a + (C.back[k] - a) * slow); d = C.low[k] = Math.max(d, d + (C.low[k] - d) * slow);
      for (const w of this.wings) if (w.userData.k === k) w.rotation.set(0, w.userData.s * (a + beat * flap) * D, -w.userData.s * d * D, 'YXZ');
    }
  }

  /** Would this arm go up through the hat? Looks at elbow, wrist, palm and finger tips in the space of the head. */
  bumps(A) {
    const [y0, r0] = this.figure.roof, H = this.head, S = A.a.parent, v = this._b ||= new THREE.Vector3(), inv = (this._q ||= new THREE.Quaternion()).copy(H.quaternion).invert(), { upper, fore } = this.figure.arm;
    for (const [d, bone] of [[0, 1], [fore * .5, 1], [0, 2], [.16, 2], [.33, 2]]) {
      v.set(0, -d, 0); if (bone === 2) { v.applyQuaternion(A.h.quaternion); v.y -= fore; } v.applyQuaternion(A.b.quaternion); v.y -= upper; v.applyQuaternion(A.a.quaternion); v.x *= A.s; v.add(S.position).sub(H.position).applyQuaternion(inv).divideScalar(this.figure.head);
      if (v.y > y0 - .05 + Math.max(0, Math.hypot(v.x, v.z) - r0 - .08) * 2.2) return true;
    }
    return false;
  }

  /** Thigh and shin reach from the hip to the ankle (d away); the knee points forwards and a little out. */
  bend(L, d, [a, b]) {
    const l = d.length(), k = Math.max(1, l / (a + b) * 1.002), n = l / k, u = d.divideScalar(l), w = new THREE.Vector3(L.s * .22, 0, 1); w.addScaledVector(u, -w.dot(u)).normalize();
    const c = clamp((a * a + n * n - b * b) / (2 * a * n), -1, 1), s = sqrt(1 - c * c), y = u.clone().multiplyScalar(-c).addScaledVector(w, -s), z = w.clone().multiplyScalar(c).addScaledVector(u, -s), x = new THREE.Vector3().crossVectors(y, z);
    L.leg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); L.leg.scale.y = k; L.shin.rotation.set(PI - Math.acos(clamp((a * a + b * b - n * n) / (2 * a * b), -1, 1)), 0, 0);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(L.shin.quaternion).applyQuaternion(L.leg.quaternion); return Math.atan2(-up.z, up.y) / D; // the pitch at which the boot continues the shin
  }
  /** The end of the leg turns with the boot. */
  tread(L) { L.ankle.quaternion.copy(L.leg.quaternion).multiply(L.shin.quaternion).invert().multiply(L.foot.quaternion); }

  apply(p) {
    const F = this.figure, G = this.shape, rot = (o, x, y, z, ord = 'YXZ') => o.rotation.set(x * D, y * D, z * D, ord);
    const low = F.knee ? -.015 * (this.run || 0) : 0; this.body.position.set(p.sway, p.bob + F.rise - low, p.lean); // up on his toes while running
    const swing = this.swing || [0, 0, 0]; rot(this.hips, p.hipPitch, p.hipYaw + swing[1], swing[2]); this.hips.position.x = swing[0];
    rot(this.chest, p.pitch, p.yaw, p.roll);
    rot(this.scarf, p.headPitch * .5, p.headYaw * .5, p.headRoll * .35);
    rot(this.head, p.headPitch, p.headYaw, p.headRoll);
    // Breathing: the chest swells, everything attached to it keeps its size and is only carried along
    const bx = 1 + .035 * p.breath, by = 1 + .016 * p.breath, bz = 1 + .055 * p.breath;
    this.chest.scale.set(bx, by, bz); this.head.scale.set(F.head / bx, F.head / by, F.head / bz); this.scarf.scale.set(F.scarf / bx, 1 / by, F.scarf / bz);
    for (const A of this.arms) A.a.parent.scale.set(A.s / bx, 1 / by, 1 / bz);
    this.hat.forEach((h, i) => i && rot(h, p.hat * i * .5, p.hatSide * i * .5, 0));
    for (const e of this.ears) {
      e.a.rotation.set(p.earFwd * D, G.earYaw * D, (p.earUp + F.droop - 90) * D, 'YXZ');
      e.b.rotation.set(p.earTip * 1.1 * D, 0, -p.earTip * D);
    }
    for (const [i, A] of this.arms.entries()) {
      const [s, o, e, n] = i ? [p.aLs, p.aLo, p.aLe, p.aLi] : [p.aRs, p.aRo, p.aRe, p.aRi];
      const w = (p.wrist + (this.fore ? this.fore[i + 2] : 0)) * D, tw = (p.twist + (this.fore ? this.fore[i] : 0)) * D, out = o + F.splay * clamp(1 - o / 90);
      // k: how far the arm is taken down and folded in
      const put = (k) => { A.a.rotation.set(-lerp(s, Math.min(s, 20), k) * D, 0, lerp(out, Math.min(out, 48), k) * D, 'XYZ'); A.b.rotation.set(-lerp(e, Math.min(e, 30), k) * D, tw, lerp(n, clamp(n, -60, 45), k) * D, 'ZXY'); A.h.rotation.set(0, 0, w); };
      put(0); if (F.roof && this.bumps(A)) { let lo = 0, hi = 1; for (let q = 0; q < 7; q++) { const m = (lo + hi) / 2; put(m); if (this.bumps(A)) lo = m; else hi = m; } put(hi); }
      const hand = this.hands ? this.hands[i] : p.fist > .45 ? 1 : 0; A.open.visible = hand === 0; A.fist.visible = hand === 1; A.point.visible = hand === 2; A.pair.visible = hand === 3;
    }
    const v = this._v ||= new THREE.Vector3(), q = new THREE.Vector3(0, -1, 0);
    for (const [i, L] of this.legs.entries()) {
      const [x, z, pitch, lift] = i ? [p.lx, p.lz, p.lp, p.ll] : [p.rx, p.rz, p.rp, p.rl];
      let up = lift;
      if (F.knee) { // long legs: swing through high, reach forward stretched, and pull both knees up at the top of a jump
        const air = this.air || 0, vy = this.vy || 0, rise = smooth(2, 6.5, vy), fall = smooth(-2, -6.5, vy), U = TUCK.up, g = (((this.phase || 0) + i * .5) * CYCLE - 9 + CYCLE * 2) % CYCLE / 14.5 / .74;
        up = lerp(up + .17 * (this.run || 0) * (g < 1 ? sin(g * PI) ** 1.3 : 0), U[0] * rise + U[2] * fall + U[1] * (1 - rise - fall), air);
      }
      L.leg.position.set(L.s * (lerp(.15, x, .35) + F.hip) + swing[0] + p.sway * .8, .70 + p.bob + F.rise - low, p.hipZ + z * F.gait * .12);
      L.foot.scale.set(G.bootW, G.bootH, G.bootL);
      const place = (deg) => { // boot at this pitch, leg down into it
        L.foot.position.set(L.s * (x + F.stance), ankleY(deg, up, G), z * F.gait - .02); L.foot.rotation.set(-deg * D, L.s * p.toe * D, 0, 'YXZ');
        v.set(0, L.shin ? 0 : -.045, -.045 * (L.shin ? G.bootL : 1)).applyEuler(L.foot.rotation).add(L.foot.position).sub(L.leg.position);
        if (L.shin) return this.bend(L, v, F.knee);
        L.leg.scale.y = v.length(); L.leg.quaternion.setFromUnitVectors(q, v.normalize());
      };
      const shin = place(pitch); if (L.shin) { const d = pitch - shin, m = clamp(d, -30, 24 + 50 * (this.low || 0)); if (m !== d) place(shin + lerp(d, m, .85)); this.tread(L); } // an ankle only turns so far, but in a squat the boots stay flat
    }
    if (this.wings) this.fold();
    if (this.shirt.skeleton) this.drape(F.knee ? F.knee[0] : .34);
  }
}
