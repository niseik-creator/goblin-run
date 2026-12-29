import * as THREE from 'three';
import { surface, arcUV, curve, chainSkin, sculpt, smin, ellipsoid, capsule, clamp, lerp, smooth } from './geo.js';
import { makeTextures } from './textures.js';
import FIG from './figure.json';

// Measurements of body and motion, fitted against the reference material by tools/fit.mjs
const G = FIG.shape, Q = FIG.idle, R = FIG.run;
export { FIG };

/*
 * The goblin wizard, measured from the reference recording (400 px = 1 unit, about 2.36 units tall).
 * It faces +Z, so its own right side is -X.
 */
const TAU = Math.PI * 2, D = Math.PI / 180;
const { sin, cos, PI, sqrt, pow, abs, sign } = Math;

function materials() {
  const T = once('textures', makeTextures);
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
    eye: new THREE.MeshBasicMaterial({ color: 0xffe36b }),
  };
  const plain = new Map(), rich = new Map([
    [M.hat, { map: T.hatMap, color: 0xffffff }],
    [M.brim, { map: T.brimMap, color: 0xffffff, bumpMap: T.weaveBump, bumpScale: .6 }],
    [M.cloth, { map: T.clothMap, color: 0xffffff, bumpMap: T.weaveBump, bumpScale: 1 }],
    [M.skin, { map: T.skinMap }],
    [M.scarf, { map: T.scarfMap, color: 0x62a026 }],
    [M.leather, { map: T.leatherMap, color: 0xa65a2c, bumpMap: T.leatherMap, bumpScale: 2 }],
    [M.boot, { map: T.leatherMap, color: 0x7d4837, bumpMap: T.leatherMap, bumpScale: 2 }],
    [M.sole, { map: T.leatherMap, color: 0xc07c49 }],
  ]);
  for (const [mat, r] of rich) plain.set(mat, { map: mat.map, bumpMap: mat.bumpMap, bumpScale: mat.bumpScale, color: mat.color.getHex() });
  M.setTextured = (on) => {
    for (const [mat, v] of on ? rich : plain) {
      const { color, ...o } = v; Object.assign(mat, o); mat.color.set(color); mat.needsUpdate = true;
    }
  };
  return M;
}

// ---------------------------------------------------------------- geometry

const HAT = curve(FIG.hat);
const hatSkew = curve([[0, 0], [.16, 0], [.30, .012], [.42, .026], [.62, .024], [1, .05]]); // the crown leans a little to its left
function hatGeometry() {
  const e = 1e-3;
  return surface(48, 64, (u, v) => {
    const s = min1(v / .94), [y, z, r0] = HAT(s), a = HAT(Math.min(1, s + e)), b = HAT(Math.max(0, s - e));
    let ty = a[0] - b[0], tz = a[1] - b[1]; const l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l;
    const c = clamp((v - .94) / .06), r = r0 * sqrt(Math.max(0, 1 - c * c)) + 1e-4, push = c * r0;
    const th = u * TAU, x = sin(th) * r, n = cos(th) * r;
    return [x + hatSkew(s)[0], y + ty * push + n * -tz, z + tz * push + n * ty];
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
    return [sin(th) * rx * fold, y, cos(th) * rz * fold * back];
  });
}
function beltGeometry() {
  return surface(56, 12, (u, v) => {
    const th = u * TAU, a = v * TAU, cy = sign(sin(a)) * pow(abs(sin(a)), .6), cx = sign(cos(a)) * pow(abs(cos(a)), .6);
    return [sin(th) * (G.beltX + cx * .021 - cy * .006), .815 + cy * G.beltH, cos(th) * (G.beltZ + cx * .021 - cy * .006)];
  });
}

const SLEEVE = curve(FIG.sleeve);
function sleeveGeometry() {
  return surface(28, 18, (u, v) => {
    const th = u * TAU, out = v < .72, s = out ? v / .72 : 1 - (v - .72) / .28 * .75;
    const r = SLEEVE(s)[0] - (out ? 0 : .02);
    return [sin(th) * r, .07 - s * G.sleeveL + (s > .98 && !out ? -.004 : 0), cos(th) * r];
  });
}

const UP = () => G.upper, FORE = .20;
function earGeometry() {
  const L = G.earL, W = curve(FIG.ear);
  return chainSkin(surface(36, 36, (u, v) => {
    const th = u * TAU, w = W(v)[0], c = cos(th), s = sin(th), t = lerp(G.earT, .030, v) * sqrt(Math.min(1, (1 - v) / .05 + .02));
    let z = s * t;
    if (s > 0) z -= G.earFold * Math.exp(-(((c - .30) / .30) ** 2)) * smooth(0, .16, v) * smooth(.92, .55, v) + t * .30 * smooth(.3, .9, c);
    return [c * w + .035 * sin(v * PI), v * L, z + .035 * c * c * (w / .128) + .05 * v * v];
  }), (x, y) => smooth(.17, .42, y));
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
  return sculpt(sdf, [-.2, -.35, -.27], [.2, .15, .42], .0165, (x, y, z) => [z * 1.5 + x, y * 1.5]);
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
function armGeometry(closed) {
  const w = UP() + FORE, A = [[0, .02, 0, .060], [0, -.10, 0, .073], [0, -UP(), 0, .083], [0, -w + .03, 0, .086]];
  const open = (x, y, z, d) => {
    d = smin(d, ellipsoid(x - .002, y + .06, z, .080, .105, .086), .04); let f = 9;
    for (const [q, l] of [[.050, .96], [-.004, 1], [-.058, .92]])
      f = smin(f, chain(x, y, z, [[.014, -.05, q * .8, .050], [.040, -.13, q, .046], [.046, -.20 * l, q, .042], [.032, -.265 * l, q, .036], [.004, -.318 * l, q * .95, .028]]), .012);
    d = smin(d, f, .022);
    return smin(d, chain(x, y, z, [[-.020, .02, .030, .058], [-.046, -.05, .056, .051], [-.066, -.12, .074, .043], [-.074, -.175, .080, .037], [-.072, -.215, .082, .030]]), .024);
  };
  const fist = (x, y, z, d) => {
    d = smin(d, ellipsoid(x - .004, y + .09, z, .078, .095, .100), .05); let f = 9;
    for (const q of [.066, 0, -.064])
      f = Math.min(f, chain(x, y, z, [[.046, -.115, q, .042], [.004, -.180, q, .042], [-.066, -.164, q, .040], [-.078, -.095, q, .033]]));
    d = smin(d, f, .012);
    return smin(d, chain(x, y, z, [[-.01, -.02, .078, .044], [-.068, -.06, .114, .038], [-.102, -.11, .090, .031]]), .018);
  };
  const g = sculpt((x, y, z) => (closed ? fist : open)(x, y + w, z, chain(x, y, z, A)), [-.16, -w - (closed ? .26 : .38), -.155], [.14, .10, .175], .0145);
  return chainSkin(g, (x, y) => smooth(-UP() + .09, -UP() - .09, y) + smooth(-w + .075, -w - .055, y));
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
const ankleY = (deg, lift) => {
  const a = deg * D; let lo = 9;
  for (const [y, z] of [[SOLE_Y, -.19], [SOLE_Y, .30], [-.30, .365], [-.29, -.235], [-.2, .35]]) lo = Math.min(lo, y * G.bootH * cos(a) + z * G.bootL * sin(a));
  return lift - lo;
};

// Everything is expressed as a flat pose so that idle, run and jump can be blended
function idlePose(t) {
  const b = sin(t * 2.1), s = sin(t * 1.05);
  return {
    bob: .006 * b, hipPitch: 0, hipYaw: 0, pitch: .4 + .5 * b, yaw: s * .8, roll: 0,
    headPitch: Q.headPitch + 1.1 * b, headYaw: s * 1.6, headRoll: .5 * s, hat: 1.2 * sin(t * 2.1 - .8), hatSide: s * 1.2,
    earUp: Q.earUp + 1.8 * b, earTip: Q.earTip + 2 * sin(t * 2.1 - .6), earFwd: Q.earFwd,
    aRs: -2 + b, aRo: Q.armOut + .8 * b, aRe: Q.armBend, aRi: Q.armIn, aLs: -2 + b, aLo: Q.armOut + .8 * b, aLe: Q.armBend, aLi: Q.armIn, fist: 0, wrist: Q.wrist, twist: 0,
    rx: Q.feet, rz: 0, rp: 0, rl: 0, lx: Q.feet, lz: 0, lp: 0, ll: 0, toe: Q.toe, hipZ: -.01, sway: 0, lean: Q.lean,
  };
}
function runPose(ph) {
  const w = (k, lag) => cos(k * TAU * (ph - lag)), c = w(1, R.twistLag), c2 = w(2, R.bobLag), h = w(1, R.headLag), ear = w(2, R.earLag), tip = w(2, R.tipLag);
  const r = legAt(ph), l = legAt(ph + .5), k = w(1, R.armLag), e = w(1, R.elbowLag);
  const arm = (f, g) => [lerp(R.armBack, R.armFront, f), lerp(R.outBack, R.outFront, f), lerp(R.bendBack, R.bendFront, g), lerp(R.inBack, R.inFront, f)];
  const [aRs, aRo, aRe, aRi] = arm((1 - k) / 2, (1 - e) / 2), [aLs, aLo, aLe, aLi] = arm((1 + k) / 2, (1 + e) / 2);
  return {
    bob: R.bob0 + R.bob * c2, hipPitch: R.hipPitch, hipYaw: R.hipYaw * c, pitch: R.pitch + R.pitch2 * c2, yaw: R.yaw * c, roll: R.roll * c,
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
  bob: -.15, hipPitch: 6, hipYaw: 0, pitch: 7, yaw: 0, roll: 0, headPitch: -8, headYaw: 0, headRoll: 0, hat: -5, hatSide: 0,
  earUp: 40, earTip: 4, earFwd: 12, ...both(4, 54, 44, -98), fist: 1, wrist: 0, twist: 0,
  rx: Q.feet, rz: 0, rp: 0, rl: 0, lx: Q.feet, lz: 0, lp: 0, ll: 0, toe: Q.toe, hipZ: -.03, sway: 0, lean: 0,
};
const RISE = {
  bob: .05, hipPitch: 4, hipYaw: 0, pitch: -3, yaw: 0, roll: 0, headPitch: -20, headYaw: 0, headRoll: 0, hat: 12, hatSide: 0,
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
// What the arms do differs from jump to jump: [at the top, on the way down], each as [forward, out, elbow, inward]
const arms = (r, l, more) => ({ aRs: r[0], aRo: r[1], aRe: r[2], aRi: r[3], aLs: l[0], aLo: l[1], aLe: l[2], aLi: l[3], ...more });
const level = { roll: 0, headRoll: 0, hatSide: 0 }, tilt = { roll: 7, headRoll: 5, hatSide: -6 };
const wide = [4, 122, 10, 0], high = [6, 80, 24, 74], hip = [-14, 56, 50, -96];
const JUMPS = [
  [{}, {}],                                                                                    // right arm reaches, then both wide
  [arms([-6, 72, 12, 0], [12, 138, 10, 0], tilt), {}],                                          // left arm reaches
  [arms([150, 24, 8, 0], hip, { fist: 1, roll: -4, headRoll: -3 }), arms([120, 40, 14, 0], [0, 84, 20, 0], { fist: 1 })],  // right fist first, like a hero
  [arms(hip, [150, 24, 8, 0], { fist: 1, roll: 4, headRoll: 3, hatSide: -4 }), arms([0, 84, 20, 0], [120, 40, 14, 0], { fist: 1 })], // left fist first
  [arms(high, high, { ...level, twist: 112 }), arms([4, 104, 14, 18], [4, 104, 14, 18], { twist: 60 })], // both palms up
  [arms(wide, wide, level), arms([4, 96, 8, 0], [4, 96, 8, 0]), 30],                             // flaps like a bird
  [arms([74, 26, 62, -14], [-62, 30, 46, 0], { ...level, fist: 1 }), arms([-50, 40, 40, 0], [66, 36, 50, -10], { fist: 1 })],   // runs on in the air
].map(([top, fall, flap = 0]) => ({ top: { ...TOP, ...top }, fall: { ...FALL, ...fall }, flap }));
function jumpPose(vy, { top, fall, flap }, t) {
  const p = vy > 2.5 ? mix(top, RISE, smooth(2.5, 6.5, vy)) : mix(fall, top, smooth(-3, 2.5, vy));
  if (flap) { const f = flap * sin(t * 24) * (1 - smooth(3, 7, vy)); p.aRo += f; p.aLo += f; }
  return p;
}
const ARMS = new Set(['aRs', 'aRo', 'aRe', 'aRi', 'aLs', 'aLo', 'aLe', 'aLi', 'wrist', 'twist']);

// The victory: three happy little hops with both palms in the air
const CHEER = {
  ...RISE, hipPitch: 0, pitch: -2, headPitch: -20, hat: 6, earUp: 48, earTip: 8, earFwd: 12, ...both(6, 78, 24, 74), wrist: 0, twist: 112,
  rx: .205, rz: .03, rp: -12, rl: .02, lx: .205, lz: .03, lp: -12, ll: .02, toe: 15,
};
const HOPS = [[.28, .80], [1.02, 1.60], [1.98, 2.56]], HOP_HEIGHT = .34, CHEER_SECONDS = 3.1;
function cheerPose(t, idle) {
  let up = 0, down = 0, y = 0;
  HOPS.forEach(([a, b], i) => {
    const f = clamp((t - a) / (b - a)); y += 4 * f * (1 - f) * HOP_HEIGHT;
    up = Math.max(up, smooth(a - .04, a + .2, t) * (1 - smooth(b - .16, b + .08, t)));
    down = Math.max(down, smooth(a - .26, a - .08, t) * (1 - smooth(a - .04, a + .06, t)) * (i ? 1 : .5), smooth(b - .02, b + .08, t) * (1 - smooth(b + .14, b + .42, t)) * .85);
  });
  return [mix(mix(idle, SQUAT, down), CHEER, up), y];
}

// ---------------------------------------------------------------- rig

export class Goblin extends THREE.Group {
  constructor(mats) {
    super();
    const M = this.mats = mats || materials();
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
    skinned(chainSkin(inv(tunicGeometry()), (x, y) => smooth(-.1, .14, y)), M.cloth, hips, [hips, chest]);
    skinned(chainSkin(inv(beltGeometry()), () => .42), M.leather, hips, [hips, chest]);
    this.scarf = node(chest, 0, .4, 0);
    mesh(arcUV(scarfGeometry(), 96).translate(0, -1.215, 0), M.scarf, this.scarf);

    // head, hat and ears
    const head = this.head = node(chest, 0, G.headY, 0);
    const skull = new THREE.SphereGeometry(.335, 48, 32), sp = skull.attributes.position;
    for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) sp.setY(i, sp.getY(i) * .5); // flat below, hidden by the scarf
    mesh(skull.translate(0, .03, 0), M.face, head);
    this.eyes = new THREE.Group(); head.add(this.eyes); this.eyes.visible = false;
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(.036, 16, 12).scale(1, 1.3, .5), M.eye, this.eyes, false); e.position.set(s * .1, .02, .318); e.rotation.y = s * .33; e.receiveShadow = false; }
    mesh(arcUV(brimGeometry(), 72), M.brim, head);
    mesh(bandGeometry(), M.leather, head);
    const joints = [0, .36, .58, .78].map((s) => HAT(s)); let prev = head, pp = [0, 0];
    this.hat = joints.map(([y, z]) => { prev = node(prev, 0, y - pp[0], z - pp[1]); pp = [y, z]; return prev; });
    const hg = hatGeometry(), uv = hg.attributes.uv;
    skinned(chainSkin(hg, (x, y, z, i) => { const s = uv.getY(i) / .94; return smooth(.2, .45, s) + smooth(.45, .66, s) + smooth(.66, .9, s); }), M.hat, head, this.hat);

    this.ears = [-1, 1].map((s) => {
      const root = new THREE.Group(); root.position.set(s * G.earX, G.earY, 0); root.scale.x = s; head.add(root);
      const a = node(root), b = node(a, 0, G.earL * .44, 0);
      skinned(earGeometry(), M.skin, a, [a, b]); return { a, b, s };
    });

    // arms
    const openG = once(`open${G.upper}`, () => armGeometry(false)), fistG = once(`fist${G.upper}`, () => armGeometry(true)), sleeveG = sleeveGeometry();
    this.arms = [-1, 1].map((s) => {
      const root = new THREE.Group(); root.position.set(s * G.shX, G.shY, 0); root.scale.x = s; chest.add(root);
      const a = node(root), b = node(a, 0, -UP(), 0), h = node(b, 0, -FORE, 0);
      mesh(sleeveG, M.cloth, a);
      return { a, b, h, open: skinned(openG, M.skin, a, [a, b, h]), fist: skinned(fistG, M.skin, a, [a, b, h]), s };
    });

    // legs
    const legG = new THREE.CylinderGeometry(G.legR, .088, 1, 24, 1).translate(0, -.5, 0), bootG = once('boot', bootGeometry), soleG = soleGeometry(), cuffG = cuffGeometry();
    this.legs = [-1, 1].map((s) => {
      const leg = mesh(legG, M.skin, this), foot = new THREE.Group(); this.add(foot);
      mesh(bootG, M.boot, foot); mesh(cuffG, M.boot, foot); mesh(soleG, M.sole, foot);
      return { leg, foot, s };
    });

    this.apply(idlePose(0)); this.updateMatrixWorld(true);
    // Bind in a neutral position
    this.neutral(); this.updateMatrixWorld(true);
    for (const [o, bones] of this.skins) o.bind(new THREE.Skeleton(bones));
    this.style = 0; this.airTime = 0; this.phase = 0; this.time = 0; this.run = 0; this.air = 0; this.arms01 = 0; this.duck = 0; this.dip = 0; this.dipTo = 0; this.gather = false; this.party = -1; this.hop = 0; this.apply(idlePose(0));
  }

  neutral() { this.traverse((o) => { if (o.isBone) o.rotation.set(0, 0, 0); }); this.body.position.set(0, 0, 0); }
  setTextured(on) { this.mats.setTextured(on); this.eyes.visible = on; }

  /** Take-off: picks another arm movement than last time. */
  leap(style) { this.gather = false; this.style = style ?? (this.style + 1 + Math.floor(Math.random() * (JUMPS.length - 1))) % JUMPS.length; this.airTime = 0; }
  /** Starts the victory hops. */
  cheer() { this.party = 0; this.gather = false; }
  /** Touch-down: knees give way according to the impact (0..1). */
  land(k) { this.dipTo = k; }
  still() { this.gather = false; this.party = -1; this.hop = 0; this.air = this.arms01 = this.duck = this.dip = this.dipTo = 0; }
  /** speed: ratio of full running speed (0..1) */
  update(dt, speed, airborne = false, vy = 0) {
    this.time += dt;
    this.run += (smooth(0, .55, speed) - this.run) * (1 - Math.exp(-dt * 17));
    this.air += ((airborne ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 16));
    if (this.run < .02 && speed < .02) this.phase = .22; // first step starts from a passing pose
    this.phase = (this.phase + dt / RUN_CYCLE_SECONDS * lerp(.62, 1, clamp(speed)) * (airborne ? .35 : 1)) % 1;
    // Arms sink slowly from the open landing pose when he stands still
    const ease = (r) => 1 - Math.exp(-dt * r);
    this.arms01 = airborne ? this.air : this.arms01 * Math.exp(-dt * lerp(6.5, 14, this.run));
    this.duck += ((this.gather ? 1 : 0) - this.duck) * ease(this.gather ? 60 : 13);
    this.dip += (this.dipTo - this.dip) * ease(40); this.dipTo *= Math.exp(-dt * 9); if (airborne) this.dipTo = 0;
    const ground = mix(idlePose(this.time), runPose(this.phase), this.run), jump = this.jump ||= {}, style = JUMPS[this.style]; this.airTime += dt;
    Object.assign(jump, airborne ? jumpPose(vy, style, this.airTime) : style.fall);
    const p = {}; for (const k in ground) p[k] = lerp(lerp(ground[k], jump[k], ARMS.has(k) ? this.arms01 : this.air), SQUAT[k], this.duck);
    if (!airborne && this.arms01 > .12 && this.run < .5) p.fist = 0;
    p.bob -= .13 * this.dip; p.headPitch += 9 * this.dip; p.pitch += 5 * this.dip; p.hat -= 9 * this.dip; p.earUp -= 10 * this.dip;
    this.hop = 0; this.touched = false;
    if (this.party >= 0) {
      const t0 = this.party, t = this.party += dt, [q, y] = cheerPose(t, idlePose(this.time)), w = smooth(0, .2, t);
      for (const k in p) p[k] = lerp(p[k], q[k], w); this.hop = y; this.touched = HOPS.some(([, b]) => t0 < b && t >= b); if (t > CHEER_SECONDS) this.party = -1;
    }
    this.apply(p);
  }
  pose(phase) { return phase < 0 ? idlePose(0) : runPose(phase); }
  freeze(phase) { this.phase = phase; this.apply(phase < 0 ? idlePose(0) : runPose(phase)); }

  apply(p) {
    const rot = (o, x, y, z, ord = 'YXZ') => o.rotation.set(x * D, y * D, z * D, ord);
    this.body.position.set(p.sway, p.bob, p.lean);
    rot(this.hips, p.hipPitch, p.hipYaw, 0);
    rot(this.chest, p.pitch, p.yaw, p.roll);
    rot(this.scarf, p.headPitch * .5, p.headYaw * .5, p.headRoll * .35);
    rot(this.head, p.headPitch, p.headYaw, p.headRoll);
    this.hat.forEach((h, i) => i && rot(h, p.hat * i * .5, p.hatSide * i * .5, 0));
    for (const e of this.ears) {
      e.a.rotation.set(p.earFwd * D, G.earYaw * D, (p.earUp - 90) * D, 'YXZ');
      e.b.rotation.set(p.earTip * 1.1 * D, 0, -p.earTip * D);
    }
    for (const [i, A] of this.arms.entries()) {
      const [s, o, e, n] = i ? [p.aLs, p.aLo, p.aLe, p.aLi] : [p.aRs, p.aRo, p.aRe, p.aRi];
      A.a.rotation.set(-s * D, 0, o * D, 'XYZ');
      A.b.rotation.set(-e * D, p.twist * D, n * D, 'ZXY');
      A.h.rotation.set(0, 0, p.wrist * D);
      A.fist.visible = p.fist > .45; A.open.visible = !A.fist.visible;
    }
    const v = this._v ||= new THREE.Vector3(), q = new THREE.Vector3(0, -1, 0);
    for (const [i, L] of this.legs.entries()) {
      const [x, z, pitch, lift] = i ? [p.lx, p.lz, p.lp, p.ll] : [p.rx, p.rz, p.rp, p.rl];
      L.foot.position.set(L.s * x, ankleY(pitch, lift), z - .02);
      L.foot.scale.set(G.bootW, G.bootH, G.bootL); L.foot.rotation.set(-pitch * D, L.s * p.toe * D, 0, 'YXZ');
      L.leg.position.set(L.s * lerp(.15, x, .35), .70 + p.bob, p.hipZ + z * .12);
      v.set(0, .02, -.045).applyEuler(L.foot.rotation).add(L.foot.position).sub(L.leg.position);
      L.leg.scale.y = v.length(); L.leg.quaternion.setFromUnitVectors(q, v.normalize());
    }
  }
}
