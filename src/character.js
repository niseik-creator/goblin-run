import { BPM } from './audio.js';
import * as THREE from 'three';
import { surface, arcUV, curve, chainSkin, sculpt, smin, ellipsoid, capsule, clamp, lerp, smooth } from './geo.js';
import { makeTextures, makeClothes, dress, FIRST } from './textures.js';
import FIG from './figure.json';
import { FIGURES } from './figures.js';
import * as BOLLE from './bolle.js';
import * as FLORA from './flora.js';

// Measurements of body and motion, fitted against the reference material by tools/fit.mjs
let G = FIG.shape, F = FIGURES[0]; // measurements of the figure being built
const Q = FIG.idle, R = FIG.run;
export { FIG, FIGURES };

/*
 * The goblin wizard, measured from the reference recording (400 px = 1 unit, about 2.36 units tall).
 * It faces +Z, so its own right side is -X.
 */
const OWN = { bolle: BOLLE, flora: FLORA }; // shapes and materials of their own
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
function hatGeometry(nu = 48, nv = 64) {
  const e = 1e-3, cone = F.cap === 'cone';
  return surface(nu, nv, (u, v) => {
    const s = min1(v / .94), [y, z, r0] = HAT(s), a = HAT(Math.min(1, s + e)), b = HAT(Math.max(0, s - e));
    let ty = a[0] - b[0], tz = a[1] - b[1]; const l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l;
    const c = clamp((v - .94) / .06), r = r0 * sqrt(Math.max(0, 1 - c * c)) + 1e-4, push = c * r0;
    const th = u * TAU, k = cone ? 1 + BOLLE.fold(th, s) : 1, x = sin(th) * r * k, n = cos(th) * r * k;
    return [x + (F.cap === 'wizard' ? hatSkew(s)[0] : cone ? BOLLE.lean(s)[0] : 0), y + ty * push + n * -tz + (cone ? BOLLE.arch(th) * (1 - smooth(0, .34, s)) : 0), z + tz * push + n * ty];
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
function earGeometry() {
  const L = G.earL, W = curve(FIG.ear);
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
  const A = [0, .2, -.045], B = [0, -.2, -.045], sdf = (x, y, z) => {
    const shaft = Math.max(capsule(x, y, z, A, B, .108, .150), y - .002 + (z + .045) * .42);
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
  const S = F.own ? .86 : 1, t = F.own ? .010 : 0, melt = F.own ? .022 : .012; // Bolle: short, thick fingers
  const fingers = [[.050, .96], [-.004, 1], [-.058, .92]].map(([q, l]) => [[.014, -.05, q * .8, .050 + t], [.040, -.13 * S, q, .046 + t], [.046, -.20 * l * S, q, .042 + t], [.032, -.265 * l * S, q, .036 + t], [.004, -.318 * l * S, q * .95, .028 + t]]), thumb = [[-.020, .02, .030, .058], [-.046, -.05, .056, .051], [-.066, -.12, .074, .043 + t], [-.074, -.175 * S, .080, .037 + t], [-.072, -.215 * S, .082, .030 + t]];
  const point = [[.046, -.115, .066, .044], [.040, -.20, .068, .042], [.026, -.29, .070, .036], [.012, -.35, .070, .029]], bent = (kind > 1 ? [0, -.064] : [.066, 0, -.064]).map((q) => [[.046, -.115, q, .042], [.004, -.180, q, .042], [-.066, -.164, q, .040], [-.078, -.095, q, .033]]);
  const out = [[-.01, -.02, .070, .046], [-.055, -.075, .125, .040], [-.095, -.135, .165, .034], [-.115, -.185, .185, .028]] /* thumb out as well */, over = [[-.01, -.02, .078, .044], [-.068, -.06, .114, .038], [-.102, -.11, .090, .031]];
  const open = (x, y, z, d) => {
    d = smin(d, ellipsoid(x - .002, y + .06, z, .080, .105, .086), .04); let f = 9; for (let i = 0; i < fingers.length; i++) f = smin(f, chain(x, y, z, fingers[i]), melt);
    return smin(smin(d, f, .022), chain(x, y, z, thumb), .024);
  };
  const fist = (x, y, z, d) => {
    d = smin(d, ellipsoid(x - .004, y + .09, z, .078, .095, .100), .05); let f = 9;
    if (kind > 1) f = Math.min(f, chain(x, y, z, point)); for (let i = 0; i < bent.length; i++) f = Math.min(f, chain(x, y, z, bent[i]));
    d = smin(d, f, .012); return kind === 3 ? smin(d, chain(x, y, z, out), .02) : smin(d, chain(x, y, z, over), .018);
  };
  const q = F.arm.hand || 1, g = sculpt((x, y, z) => { const d = chain(x, y, z, A) / q; return (kind ? fist(x / q, (y + w) / q, z / q, d) : open(x / q, (y + w) / q, z / q, d)) * q; }, [-.16 * Math.max(1, k * .8), -w - (kind === 1 ? .26 : .42), -.155], [.14, .10, kind === 3 ? .235 : .175], .018);
  return chainSkin(g, (x, y) => smooth(-UP() + .09, -UP() - .09, y) + smooth(-w + .075, -w - .055, y));
}

const noseGeometry = () => surface(24, 24, (u, v) => { const th = u * TAU, r = (.058 - .026 * v + .016 * Math.exp(-(((v - .9) / .12) ** 2))) * sqrt(Math.max(0, 1 - pow(v, 9))) + 1e-4; return [sin(th) * r, .03 - .10 * v * v + cos(th) * r, .27 + .40 * v]; });
/** A long leg with a knee, from the hip down along -Y; `a` and `b` are the lengths of thigh and shin. The last bit is inside the boot and turns with it. */
const longLeg = (a, b, top, low) => chainSkin(surface(20, 50, (u, v) => { const th = u * TAU, y = v * (a + b + .13), knee = Math.exp(-(((y - a) / .075) ** 2)), calf = Math.exp(-(((y - a - b * .36) / .13) ** 2)), r = lerp(top, low, Math.min(1, y / (a + b))) + .010 * knee, z = cos(th) * r; return [sin(th) * r, -y, z + (z > 0 ? .010 * knee : -.014 * calf)]; }), (x, y) => smooth(-a + .15, -a - .15, y) + smooth(-a - b + .045, -a - b - .045, y));

// ---------------------------------------------------------------- animation, traced frame by frame

/** The original run cycle: 40 frames at 60 fps. */
export const RUN_CYCLE_SECONDS = 40 / 60;
/* The leg table has 20.5 rows per cycle (as traced from the 30 fps recording) and is played back over RUN_CYCLE_SECONDS.
   t, ankle z, boot pitch (toe up = +), lowest point of the boot over ground */
const CYCLE = 20.5;
const LEG = curve(FIG.leg);
/** With music he takes one step on every eighth note. Whatever figure he is: all have the same rhythm, and a speed of their own. */
export const STEP = 60 / BPM / 2;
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
// ---- Sofie runs in her own way, traced frame by frame from her video
/** One boot through a whole cycle from the moment it lands: ankle in front of the hip, height over the ground, pitch. While it carries her it moves
 * with the ground, and rolls over the toe. */
const SKIP = [[0.172, 0.000, 23], [0.184, 0.000, 0], [0.071, 0.000, 0], [-0.043, 0.000, 0], [-0.118, 0.000, -7], [-0.145, 0.000, -22], [-0.132, 0.000, -42], [-0.281, 0.096, -66], [-0.292, 0.182, -85], [-0.301, 0.218, -91], [-0.260, 0.229, -100], [-0.222, 0.206, -105], [-0.096, 0.147, -94], [0.121, 0.088, -58], [0.295, 0.152, -18], [0.371, 0.217, 25], [0.414, 0.250, 50], [0.414, 0.245, 52], [0.383, 0.179, 46], [0.305, 0.066, 30]];
/** How high she bounces, from one landing to the next: down at once, up slowly. */
const BOUNCE = [.025, .006, .022, .048, .065, .076, .079, .080, .076, .058].map((v) => [v]);
/** A table that goes round, read at `f`. */
const round = (T, f) => { const n = T.length, i = Math.floor(f), t = f - i, [a, b, c, d] = [-1, 0, 1, 2].map((k) => T[((i + k) % n + n) % n]); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
function skipPose(ph) {
  const t = ph - FOOTFALLS[0], r = round(SKIP, t * 20), l = round(SKIP, t * 20 + 10), [bob] = round(BOUNCE, t * 20), w = (k, at) => cos(k * TAU * (t - at)), c = w(1, .31), e = w(1, .34); // the arm is in front a third of a cycle after its own boot has landed
  const arm = (s, b) => [lerp(-64, 14, (1 + s) / 2), lerp(30, 34, (1 + s) / 2), lerp(42, 92, (1 + b) / 2), lerp(8, -18, (1 + s) / 2)];
  const [aRs, aRo, aRe, aRi] = arm(c, e), [aLs, aLo, aLe, aLi] = arm(-c, -e);
  return {
    ...runPose(ph), bob, hipPitch: 6, hipYaw: -5 * c, pitch: 3 + 1.5 * w(2, .06), yaw: 15 * c, roll: -2 * w(1, .05),
    headPitch: -28 + 4 * w(2, .13), headYaw: -5 * c, headRoll: 2.5 * w(1, .12), hat: 1 - 8 * w(2, .22), // the head comes after the body, the pompom after the head
    aRs, aRo, aRe, aRi, aLs, aLo, aLe, aLi, rz: r[0], rl: Math.max(0, r[1]), rp: r[2], lz: l[0], ll: Math.max(0, l[1]), lp: l[2], hipZ: 0,
  };
}
const RUNS = { skip: skipPose };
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
/** Sofie's jumps, after her video: down with the arms stretched back, up long and thin, arms out to the sides, clear of all that hair. `back`: thrown over backwards in the second jump, arms up high; they get there round the side (outwards past 90 degrees), never in front of the face. */
const HOPS = { skip: {
  squat: { ...SQUAT, bob: -.17, hipPitch: 8, pitch: 24, headPitch: -26, hat: -4, earUp: 46, ...both(44, 34, 40, -8), fist: 0 },
  rise: { ...RISE, bob: .06, hipPitch: 1, pitch: -2, headPitch: -18, hat: -8, ...both(46, 62, 36, 6), wrist: 0, rx: .15, lx: .15, rz: -.05, rp: -46, rl: 0, lz: -.08, lp: -50, ll: .02 },
  top: { ...RISE, bob: .02, hipPitch: 5, pitch: 8, headPitch: 0, hat: 2, earUp: 56, earTip: 6, ...both(42, 76, 32, 10), wrist: 0, rx: .15, lx: .15, rz: -.14, rp: -34, rl: .15, lz: -.18, lp: -38, ll: .17 },
  fall: { ...RISE, bob: .03, hipPitch: 1, pitch: 4, headPitch: -4, hat: 8, earUp: 70, earTip: -8, ...both(34, 84, 32, 12), wrist: 0, rx: .16, lx: .16, rz: .02, rp: -14, rl: 0, lz: -.03, lp: -20, ll: .02, toe: 3 },
  back: { ...RISE, bob: .02, hipPitch: -9, pitch: -9, headPitch: -46, hat: -6, earUp: 62, earTip: 10, earFwd: -4, ...both(-64, 134, -44, -4), wrist: 0, twist: -90, rx: .15, lx: .15, rz: -.14, rp: -40, rl: .14, lz: -.18, lp: -46, ll: .16 },
} };
/** Off from a run: the free leg reaches ahead and is the one she lands on, the other trails. [front foot forwards, height, pitch, the same for the back foot] going up, and coming down. */
const OFFRUN = [[.30, .20, 24, -.33, .15, -74], [.25, .02, 16, -.34, .20, -78]];
const mix = (a, b, w) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], w); return o; };
// Always the same jump, but never quite identical: a few degrees of difference, drawn anew at every take-off
const VARY = { aRs: 8, aRo: 9, aRe: 7, aLs: 8, aLo: 9, aLe: 7, roll: 2, headRoll: 2, headYaw: 4 };
const vary = (pose, much = 1) => { const o = { ...pose }; for (const k in VARY) o[k] += much * VARY[k] * (Math.random() * 2 - 1); return o; };
// ---- Stilk moves in his own way, traced frame by frame from his videos
/** His run: 13 pictures for two steps, seen from the side. Ankle in front of the hip, height of the boot over the ground, boot pitch;
 * upper arm forwards, elbow bend, arm outwards, forearm inwards. The other side is half a cycle later; the foot lands in picture 8.9. */
const STRIDE = [
  [-.42, .05, -54, 30, 104, 24, -6], [-.44, .29, -98, 42, 100, 24, -6], [-.38, .40, -114, 40, 100, 24, -6], [-.27, .32, -104, 12, 99, 24, -8], [-.11, .13, -74, -16, 84, 26, -14],
  [.11, .07, -37, -48, 76, 32, -20], [.27, .15, -2, -64, 73, 38, -26], [.35, .13, 28, -67, 71, 40, -28], [.31, .06, 34, -61, 70, 38, -26], [.17, 0, 22, -39, 58, 32, -18],
  [.01, 0, 5, -13, 58, 26, -12], [-.15, 0, 0, 12, 78, 24, -8], [-.31, 0, -16, 24, 96, 24, -6],
];
const PACE = .825; // his cycle compared to the others' (`gait` in figures.js)
const strideAt = (f) => { const n = STRIDE.length, i = Math.floor(f), t = f - i, [a, b, c, d] = [-1, 0, 1, 2].map((k) => STRIDE[((i + k) % n + n) % n]); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
function stridePose(ph) {
  const f = 8.9 + (ph - FOOTFALLS[0]) * 13, r = strideAt(f), l = strideAt(f + 6.5), c = cos((f - 1.2) / 13 * TAU), c2 = cos((f - 8.3) / 6.5 * TAU), late = cos((f - 9.2) / 6.5 * TAU);
  return {
    ...runPose(ph), bob: .01 + .07 * c2, hipPitch: 3, hipYaw: -8 * c, pitch: 4, yaw: 17 * c, roll: 1.5 * c, headPitch: -18 + 1.5 * late, headYaw: -9 * c, headRoll: 0, hat: -3 - 5 * late, hatSide: 0,
    earUp: R.earUp + 4 * late, aRs: r[3], aRe: r[4], aRo: r[5], aRi: r[6], aLs: l[3], aLe: l[4], aLo: l[5], aLi: l[6], fist: 1, rx: .15, lx: .15, toe: 4,
    rz: r[0] / PACE, rl: Math.max(0, r[1]), rp: r[2], lz: l[0] / PACE, ll: Math.max(0, l[1]), lp: l[2], hipZ: 0, sway: 0, lean: 0,
  };
}
/** His jump on the spot, by picture number of the video (60 a second): body, hips, chest, head, hat, ears; upper arms forwards, outwards, elbow
 * bend, forearm outwards, wrist, fists; boots apart; right boot pitch and height, left boot pitch and height; knees outwards. The fists go back
 * while he sinks, swing down past the knees and up in front, the arms float out wide and one knee comes up; he lands deep and rises. */
const LEAP = curve([
  [4, 0, 0, 0, -4, 0, 30, 0, 40, 16, -12, 0, 0, .2, 0, 0, 0, 0, 0], [10, -.03, 1, 4, -6, 0, 34, -14, 50, 26, -10, 0, 0, .2, 0, 0, 0, 0, .04], [14, -.07, 3, 9, -9, -2, 48, -38, 52, 20, -6, 0, 0, .2, 0, 0, 0, 0, .12],
  [18, -.14, 6, 16, -14, -3, 62, -62, 44, 12, 2, 0, 1, .2, 0, 0, 0, 0, .25], [24, -.21, 9, 22, -20, -4, 62.8, -68, 38, 10, 6, 0, 1, .2, 0, 0, 0, 0, .4], [30, -.32, 11, 26, -25, -5, 59.6, -60, 40, 12, 2, 0, 1, .2, 0, 0, 0, 0, .48],
  [38, -.35, 11, 27, -26, -5, 54, -36, 42, 16, -8, 0, 1, .2, 0, 0, 0, 0, .5], [44, -.35, 11, 26, -25, -5, 45, -10, 34, 18, -16, 0, 1, .2, 0, 0, 0, 0, .5], [50, -.3, 9, 21, -21, -3, 38, 16, 28, 30, -18, 0, 1, .2, 0, 0, 0, 0, .42],
  [54, -.15, 6, 12, -15, 0, 34, 30, 30, 56, -14, 0, 1, .2, 0, 0, 0, 0, .28], [57, -.05, 3, 6, -10, 2, 32, 42, 38, 74, -4, 0, 1, .2, -4, 0, -4, 0, .1], [60, .06, 0, 1, -7, 3, 20, 46, 56, 78, 10, 0, 1, .2, -20, 0, -20, 0, 0],
  [64, .07, 0, 0, -6, 4, 8, 40, 74, 66, 24, 0, 1, .19, -32, -.07, -34, -.07, 0], [68, .05, 0, 0, -6, 4, 12, 24, 96.8, 48, 22, -10, 1, .22, -38, -.1, -40, -.08, 0], [74, .03, 0, 0, -5, 4, 26, 12, 116, 27, 14, -24, 0, .22, -40, -.1, -44, -.03, .05],
  [82, .02, 0, 0, -5, 4, 34, 8, 120, 22.907, 12, -30, 0, .22, -40, -.05, -47, .07, .12], [90, .02, 0, 0, -5, 4, 44.174, 8, 121, 22.814, 10, -30, 0, .22, -40, 0, -48, .16, .18], [105, .02, 0, 0, -5, 4, 58, 8, 122, 22.64, 10, -30, 0, .22, -38, .05, -48, .23, .22],
  [130, .02, 0, 0, -5, 8, 75, 8, 123, 22.349, 10, -28, 0, .22, -36, .08, -47, .26, .24], [160, .02, 0, 0, -5, 16, 81.732, 8, 125, 22, 10, -22, 0, .22, -35, .06, -46, .24, .22], [190, .02, 0, 0, -6, 24, 86.463, 8, 125, 22, 12, -10, 0, .22, -33, -.02, -44, .16, .16],
  [200, .02, 0, 0, -6, 28, 88.707, 8, 128, 22, 14, -4, 0, .22, -30, -.05, -42, .09, .1], [206, .03, 0, 0, -6, 32, 89.854, 9, 131, 25, 16, 0, 0, .22, -26, -.07, -36, .01, .05], [212, .04, 0, 0, -7, 34, 91, 10, 134, 33, 20, 4, 0, .19, -16, -.05, -20, -.04, 0],
  [214, .02, 0, 1, -7, 34, 87.25, 10, 131, 30, 20, 4, 0, .195, -6, 0, -8, 0, .04], [217, -.09, 3, 7, -9, 30, 80.125, 8, 118, 24, 14, 0, 0, .2, 0, 0, 0, 0, .18], [220, -.18, 6, 13, -13, 20, 72, 6, 98, 16, 8, -6, 0, .2, 0, 0, 0, 0, .3],
  [224, -.25, 9, 20, -19, 6, 60, 6, 74, 12, -2, -4, 0, .2, 0, 0, 0, 0, .42], [228, -.34, 11, 25, -24, -6, 46, 6, 54, 14, -18, 0, 0, .2, 0, 0, 0, 0, .5], [233, -.35, 11, 26, -25, -7, 40, 6, 50, 16, -34, 0, 0, .2, 0, 0, 0, 0, .5],
  [240, -.32, 10, 22, -21, -4, 36, 6, 46, 18, -36, 0, 0, .2, 0, 0, 0, 0, .45], [246, -.18, 6, 14, -14, -1, 32, 3, 43, 18, -28, 0, 0, .2, 0, 0, 0, 0, .28], [252, -.05, 1, 4, -6, 1, 28, 0, 41, 16, -16, 0, 0, .2, 0, 0, 0, 0, .06], [258, 0, 0, 0, -4, 0, 30, 0, 40, 16, -12, 0, 0, .2, 0, 0, 0, 0, 0],
]);
const leapPose = (n, idle) => { const [bob, hipPitch, pitch, headPitch, hat, earUp, s, o, e, i, wrist, fist, x, rp, rl, lp, ll, knee] = LEAP(n); return { knee, pose: { ...idle, bob, hipPitch, pitch, headPitch, hat, earUp, ...both(s, o, e, i), twist: 0, wrist, fist, rx: x, lx: x, rp, lp, rl, ll, rz: 0, lz: ll > .02 ? ll * .3 : 0, hipZ: -.32 * Math.max(0, -bob), lean: 0, headRoll: 0, headYaw: 0 } }; };
/** His leap while running, traced the same way: body, chest, head, hat, ears, how far the right side is turned forwards; right arm forwards, elbow bend,
 * outwards, forearm in; left arm the same; right foot in front of the hip, height, pitch; left foot the same. He pushes off with the left leg
 * and lands on the right; `bound` swaps the sides when he happens to stand on the right leg. */
const BOUND = curve([
  [80, -.3, 9, -14, 2, 34, 14, 0, 100, 22, -8, -50, 72, 30, -18, -.46, .12, -112, .26, 0, 2], [85, -.36, 13, -15, 0, 36, 10, -4, 98, 22, -8, -40, 68, 28, -16, -.38, .05, -104, .15, 0, 0], [89, -.35, 17, -17, -2, 38, 6, -6, 89, 22, -8, -26, 60, 26, -14, -.3, .03, -99, .05, 0, 0],
  [93, -.3, 21, -20, -4, 40, 2, -10, 78, 22, -8, -10, 56, 24, -12, -.18, .03, -92, -.05, 0, -4], [96, -.18, 21, -20, -6, 38, -2, -16, 67, 22, -8, 0, 56, 24, -10, -.08, .03, -78, -.15, 0, -16], [99, -.07, 19, -19, -8, 34, -5, -24, 56, 24, -6, 8, 56, 24, -10, .04, .05, -54, -.27, 0, -32],
  [102, .02, 16, -17, -10, 30, -8, -30, 38, 26, -6, 14, 54, 26, -10, .18, .22, -32, -.38, 0, -44], [105, .05, 12, -15, -12, 28, -11, -34, 24, 28, -6, 20, 52, 28, -10, .31, .27, -8, -.48, -.05, -56], [108, .05, 10, -14, -13, 28, -12, -37, 19.429, 31.241, -6, 24, 54, 28, -10, .34, .244, 0, -.51, -.067, -60],
  [112, .05, 8, -14, -13, 28, -13, -42, 15, 34.897, -6, 29, 58, 30, -8, .37, .235, 10, -.54, -.05, -67], [116, .04, 6, -15, -12, 30, -14, -47, 15, 38.552, -6, 34, 62, 30, -8, .45, .297, 28, -.55, .026, -78], [121, .04, 4, -17, -10, 33.765, -14, -54.692, 16, 42.621, -6, 38, 70, 32, -8, .56, .22, 45, -.54, .18, -90],
  [127, .02, 3, -19, -8, 37.882, -15, -61.923, 20, 47.103, -8, 40, 78, 32, -8, .61, .265, 57, -.54, .283, -98], [134, .02, 2, -21, -6, 42.353, -15, -69.692, 24.174, 51, -10, 41, 86, 33, -8, .67, .32, 64, -.55, .398, -106], [142, .02, 1, -23, -3, 47.176, -15, -78, 28.087, 55, -12, 41, 92, 34, -8, .725, .37, 69, -.57, .512, -114],
  [150, .02, 1, -24, 0, 52, -15, -81, 29, 58, -14, 41, 96, 34, -8, .78, .4, 71, -.58, .577, -119], [170, .02, 1, -25, 8, 56, -15, -83, 30, 58, -14, 41, 98, 34, -8, .79, .4, 71, -.6, .668, -126], [190, .02, 1, -25, 15, 60, -15, -83, 30, 58, -14, 41, 97, 34, -8, .78, .3, 67, -.59, .72, -130],
  [208, .04, 1, -25, 20, 64, -15, -82, 28, 58, -14, 41, 94, 34, -8, .668, .17, 60, -.55, .695, -132], [219, .1, 2, -24, 23, 66, -14, -80, 25, 52.769, -12, 40, 88, 33, -8, .55, .11, 52, -.5, .668, -133], [228, .11, 3, -22, 24, 68, -13, -70, 24.6, 48.308, -10, 39, 78, 32, -8, .44, .02, 42, -.48, .685, -132],
  [234, .09, 4, -20, 24, 68, -12, -62, 24, 44, -8, 38, 68, 31, -8, .32, 0, 28, -.47, .64, -130],
]);
const boundPose = (n, idle, flip) => {
  const [bob, pitch, headPitch, hat, earUp, yaw, as, ae, ao, ai, bs, be, bo, bi, az, al, ap, bz, bl, bp] = BOUND(n), k = flip ? -1 : 1, [R, L] = flip ? ['l', 'r'] : ['r', 'l'], [A, B] = flip ? ['aL', 'aR'] : ['aR', 'aL'];
  return { knee: 0, pose: { ...idle, bob, hipPitch: 3, hipYaw: -.5 * yaw * k, pitch, yaw: yaw * k, roll: .1 * yaw * k, headPitch, headYaw: -.55 * yaw * k, headRoll: 0, hat, hatSide: 0, earUp, wrist: 0, twist: 0, fist: 1, toe: 4, hipZ: 0, sway: 0, lean: 0,
    [A + 's']: as, [A + 'e']: ae, [A + 'o']: ao, [A + 'i']: ai, [B + 's']: bs, [B + 'e']: be, [B + 'o']: bo, [B + 'i']: bi,
    rx: .15, lx: .15, [R + 'z']: az / PACE, [R + 'l']: al, [R + 'p']: ap, [L + 'z']: bz / PACE, [L + 'l']: bl, [L + 'p']: bp } };
};
/** How far a jump is, 0..1, from the vertical speed (that of a normal jump: 8.7 at take-off). */
const airtime = (vy) => clamp((vy > 2.2 ? (8.7 - vy) / 19 : vy > 0 ? .342 + (2.2 - vy) / 12 : .525 + Math.min(-vy, 2.2) / 12 + Math.max(0, -vy - 2.2) / 23) / 1.03);
/** Picture number at that point of the flight. The videos hang in the air for longer than the game, so the still middle part is what gets shorter. */
const FLOAT = curve([[0, 58], [.03, 61], [.1, 69], [.22, 82], [.45, 120], [.7, 180], [.88, 205], [1, 214]]), OVER = curve([[0, 105], [.12, 114], [.28, 131], [.5, 163], [.72, 200], [.88, 221], [1, 234]]);
/** Seconds he winds up before he leaves the ground: standing, running. */
const WINDUP = [.17, .12];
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
/** Shadows of everything with bones. three's own material would change program each time a plain thing comes in between. */
const BONED = new THREE.MeshDepthMaterial(), REACH = new THREE.Sphere(new THREE.Vector3(), 2.6);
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
    const B = F.own ? OWN[F.id] : null, M = this.mats = B ? B.materials(F) : materials(F.skin), skin = (g, k) => (B && !g.attributes.rest ? B.rest(g, k) : g);
    const node = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Bone(); o.position.set(x, y, z); parent.add(o); return o; };
    const mesh = (geo, mat, parent, cast = true) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
    this.skins = [];
    const skinned = (geo, mat, parent, bones) => {
      const o = new THREE.SkinnedMesh(geo, mat); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = BONED; o.boundingSphere = REACH; // wide enough for any pose, so nobody is drawn (or gets his bones sent) far outside the picture
      parent.add(o); this.skins.push([o, bones]); return o;
    };
    const body = this.body = node(this);
    const hips = this.hips = node(body, 0, .815, 0);
    const chest = this.chest = node(hips);
    const inv = (g) => g.translate(0, -.815, 0);

    // geometry in the hips' space; the skirt follows the hips and the shirt the chest
    this.shirt = skinned(chainSkin(inv(B ? B.shirt() : tunicGeometry()), (x, y) => smooth(-.1, .14, y)), M.cloth, hips, [hips, chest]);
    skinned(chainSkin(inv(B ? B.belt() : beltGeometry()), () => .42), M.leather, hips, [hips, chest]);
    this.unseen = 0; this.shirt.onBeforeRender = this.shirt.onBeforeShadow = () => { this.unseen = 0; };
    this.scarf = node(chest, 0, .4 + F.up, 0);
    mesh(B ? B.scarf(G) : arcUV(scarfGeometry(), 96).translate(0, -1.215, 0), M.scarf, this.scarf); const fuzz = (g, n, long, mat, parent) => mesh(B.shells(g, n, long), mat, parent, false); if (B) fuzz(B.scarf(G, 72, B.head ? 12 : 20), 2, .009, M.scarfFur, this.scarf);

    if (B?.neck) mesh(B.neck(), M.skin, this.scarf);

    // head, hat and ears
    const head = this.head = node(chest, 0, G.headY + F.up, 0);
    const skull = new THREE.SphereGeometry(.335, 48, 32), sp = skull.attributes.position;
    for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) sp.setY(i, sp.getY(i) * .5); // flat below, hidden by the scarf
    if (B?.head) mesh(B.head(), M.face, head); else mesh(skull.translate(0, .03, 0).scale(B ? 1.06 : 1, 1, 1), M.face, head);
    this.eyes = new THREE.Group(); head.add(this.eyes); this.eyes.visible = false;
    const E = F.eyes; for (const s of [-1, 1]) { const e = mesh(B ? B.eye(E.k) : new THREE.SphereGeometry(.036, 16, 12).scale(E.k[0], E.k[1], .5), M.eye, this.eyes, false); e.position.set(s * E.x, E.y, .318); e.rotation.y = s * .33; e.receiveShadow = false; if (B?.eyeAt) { const q = B.eyeAt(E, s); e.position.set(...q.at); e.rotation.set(...q.turn); } }
    if (F.nose) mesh(noseGeometry(), M.skin, head); if (B?.nose) mesh(B.nose(), M.skin, head);
    // Laughing eyes for the party: two little arches
    this.smile = new THREE.Group(); head.add(this.smile); this.smile.visible = false; const glad = M.glad || new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const s of [-1, 1]) { const e = mesh(new THREE.TorusGeometry(.052, .0135, 8, 16, PI * .86).rotateZ(PI * .07).scale(1, .85, 1), glad, this.smile, false); e.position.set(s * .108, .0, .318); e.rotation.set(-.05, s * .33, -s * .12); e.receiveShadow = false; if (B?.eyeAt) { const q = B.eyeAt(E, s, .012); e.position.set(...q.at); e.position.y -= .012; e.rotation.set(q.turn[0], q.turn[1], -s * .12); e.scale.setScalar(.92); } }
    if (F.cap === 'wizard') { mesh(arcUV(brimGeometry(), 72), M.brim, head); mesh(bandGeometry(), M.leather, head); }
    if (B) { mesh(B.brim(), M.brim, head); fuzz(B.brim(72, B.head ? 8 : 9), 2, .008, M.brimFur, head); }
    const joints = B?.joints || [0, .36, .58, .78].map((s) => HAT(s)); let prev = head, pp = [0, 0];
    this.hat = joints.map(([y, z]) => { prev = node(prev, 0, y - pp[0], z - pp[1]); pp = [y, z]; return prev; });
    if (B?.crown) { // her own round hat: only its top gives a little, and the pompom nods
      const soft = (g) => { const uv = g.attributes.uv; return chainSkin(g, (x, y, z, i) => B.give(uv.getY(i))); };
      skinned(soft(B.crown()), M.hat, head, this.hat); skinned(B.shells(soft(B.crown(40, 14)), 2, .007), M.hatFur, head, this.hat).castShadow = false;
      this.pom = new THREE.Group(); this.pom.home = B.pomAt; this.pom.position.set(...B.pomAt); this.hat[3].add(this.pom); mesh(B.pompom(), M.pom, this.pom); fuzz(B.pompom(false), 3, .026, M.pomFur, this.pom);
    } else {
    const crown = (hg) => { const uv = hg.attributes.uv; return chainSkin(hg, (x, y, z, i) => { const s = uv.getY(i) / .94; return B ? smooth(.14, .56, s) + smooth(.36, .80, s) + smooth(.56, 1, s) : smooth(.2, .45, s) + smooth(.45, .66, s) + smooth(.66, .9, s); }); };
    skinned(crown(B ? hatGeometry(48, 44) : hatGeometry()), M.hat, head, this.hat); if (B) skinned(B.shells(crown(hatGeometry(36, 22)), 2, .007), M.hatFur, head, this.hat).castShadow = false;
    if (B) { const [y, z] = HAT(1), [y3, z3] = HAT(.78); const at = [B.lean(1)[0] - .02, y - y3 + .085, z - z3 - .01]; mesh(B.pompom(), M.pom, this.hat[3]).position.set(...at); fuzz(B.pompom(), 2, .016, M.pomFur, this.hat[3]).position.set(...at); }
    }
    if (B?.hair) { this.mane = new B.Mane(head, node); skinned(B.hair(), M.hair, head, this.mane.bones); }
    if (B?.buckle) skinned(chainSkin(inv(B.buckle()), () => .42), M.buckle, hips, [hips, chest]);

    this.ears = [-1, 1].map((s) => {
      const root = new THREE.Group(); root.position.set(s * G.earX, G.earY, G.earZ || 0); root.scale.x = s; head.add(root);
      const a = node(root), b = node(a, ...(B?.earTip?.() || [0, G.earL * .44, 0]));
      skinned(B ? B.ear(G.earL) : earGeometry(), M.ear || M.skin, a, [a, b]); return { a, b, s };
    });

    // arms
    const handG = (k, n) => once(k + F.id, () => skin(armGeometry(n))), openG = handG('open', 0), fistG = handG('fist', 1), pointG = handG('point', 2), pairG = handG('pair', 3), sleeveG = B?.sleeve ? B.sleeve() : sleeveGeometry(); if (B && !B.sleeve) { const uv = sleeveG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .36, .42 + .30 * uv.getY(i)); }
    this.arms = [-1, 1].map((s) => {
      const root = new THREE.Group(); root.position.set(s * G.shX, G.shY + F.up, 0); root.scale.x = s; chest.add(root);
      const a = node(root), b = node(a, 0, -UP(), 0), h = node(b, 0, -FORE(), 0);
      mesh(sleeveG, M.sleeve || M.cloth, a);
      return { a, b, h, open: skinned(openG, M.skin, a, [a, b, h]), fist: skinned(fistG, M.skin, a, [a, b, h]), point: skinned(pointG, M.skin, a, [a, b, h]), pair: skinned(pairG, M.skin, a, [a, b, h]), s };
    });

    // legs
    const legG = skin(new THREE.CylinderGeometry(G.legR * F.leg, .088 * F.leg, 1, 24, 1).translate(0, -.5, 0), .36), bootG = B ? B.boot() : once('boot', bootGeometry), soleG = B ? B.sole() : soleGeometry(), cuffG = B ? B.cuff?.() : cuffGeometry();
    this.legs = [-1, 1].map((s) => {
      const foot = new THREE.Group(); this.add(foot); let leg, shin, ankle;
      if (F.knee) { leg = node(this); shin = node(leg, 0, -F.knee[0], 0); ankle = node(shin, 0, -F.knee[1], 0); skinned(longLeg(...F.knee, G.legR * F.leg, .088 * F.leg), M.skin, leg, [leg, shin, ankle]); } else leg = mesh(legG, M.skin, this);
      mesh(bootG, M.boot, foot); if (cuffG) mesh(cuffG, M.boot, foot); if (B?.bootFur) mesh(B.bootFur(), M.bootFur, foot, false); mesh(soleG, M.sole, foot);
      return { leg, shin, ankle, foot, s };
    });


    this.apply(idlePose(0)); this.updateMatrixWorld(true);
    // Bind in a neutral position
    this.neutral(); for (const L of this.legs) if (L.shin) L.leg.scale.y = 1; this.updateMatrixWorld(true);
    for (const [o, bones] of this.skins) o.bind(new THREE.Skeleton(bones));
    this.style = { rise: RISE, top: TOP, fall: FALL }; this.clip = this.fast = this.bound = this.back = this.goal = this.kick = this.pace = 0; this.aloft = this.flip = false; this.landed = 9; this.wind = 0; this.phase = 0; this.time = 0; this.run = 0; this.air = 0; this.arms01 = 0; this.duck = 0; this.dip = 0; this.dipTo = 0; this.gather = false; this.party = -1; this.act = null; this.cues = NONE; this.hands = null; this.hop = 0; this.turn = 0; this.apply(idlePose(0));
  }

  neutral() { this.traverse((o) => { if (o.isBone) o.rotation.set(0, 0, 0); }); this.body.position.set(0, 0, 0); }
  /** Puts on an outfit from textures.js. */
  wear(o) { this.mats.wear(o); this.rich = this.eyes.visible = true; }
  setTextured(on) { this.mats.setTextured(on); this.eyes.visible = on; }

  happy(on) { this.smile.visible = !!on; this.eyes.visible = !on && !!this.rich; }
  get hops() { return HOPS[this.figure.run]; }
  /** Once more, in the middle of the air: over backwards. */
  again() { this.thrown = true; this.kick = (this.vy || 0) - 7.1; }
  /** Which jump: on the spot or, while running, a long leap off the foot that carries him now. */
  choose() { this.bound = this.run > .5 ? 1 : 0; const f = ((8.9 + (this.phase - FOOTFALLS[0]) * 13) % 13 + 13) % 13; this.flip = !(f > .5 && f < 7); }
  /** Seconds between the button and the take-off, for figures with a jump of their own. */
  get windup() { return WINDUP[this.run > .5 ? 1 : 0]; }
  /** Take-off. `step`: with one foot ahead as from a run, even if she stood still. */
  leap(vy = 8.7, step = false) { if (!this.gather) this.choose(); this.gather = false; const H = this.hops; this.style = H ? { rise: H.rise, top: vary(H.top, .5), fall: vary(H.fall, .5) } : { rise: RISE, top: vary(TOP), fall: vary(FALL) }; this.leapt = vy; if (H) { this.thrown = false; this.sprung = true; this.kick = this.air > .5 ? (this.vy || 0) - vy : 0; this.pace = step ? 1 : this.run; this.left = (this.phase - FOOTFALLS[0] + 1) % 1 < .5; } } // `left`: the leg that swings ahead
  /** Starts the victory hops. */
  cheer() { this.party = 0; this.act = CHEER; this.gather = false; return this.act.seconds; }
  /** Starts the disco dance, DANCE.seconds long. */
  dance() { this.party = 0; this.act = DANCE; this.gather = false; }
  /** Lets go of a dance or victory; the pose fades out. */
  stopParty() { if (this.party >= 0) this.party = Math.max(this.party, this.act.seconds - .01); }
  /** Touch-down: knees give way according to the impact (0..1). */
  land(k) { this.dipTo = k; if (this.leapt || k > .6) this.landed = 0; this.leapt = 0; if (this.hops) (this.soft ||= { x: 0, v: 0, late: 0 }).v += 24 * k; }
  /** How far his hat reaches to the side. */
  get wide() { return this.figure.wide || (this.figure.cap === 'cone' ? .46 : this.shape.brimR); }
  still() { if (this.mane) this.mane.fresh = true; this.since = 9; this.fast = this.bound = 0; this.aloft = this.flip = false; this.clip = this.wind = this.knee = this.leapt = 0; this.landed = 9; this.gather = false; this.weight = this.soft = null; this.back = this.goal = this.kick = this.pace = 0; this.thrown = this.flew = false; if (this.pom) { this.puff = null; this.pom.position.set(...this.pom.home); this.pom.scale.setScalar(1); } this.party = -1; this.fore = this.swing = null; this.edge = this.tip = this.lean = this.over = this.slide = 0; this.whoa = false; this.hands = null; this.turn = this.hop = this.ease = 0; this.happy(false); this.air = this.arms01 = this.duck = this.dip = this.dipTo = 0; }
  /** Flying, stretched out with the arms like wings: `u` goes from 0 to 1 and round again. Only for the pictures of the journey between the worlds (portrait.js); the next update() puts everything back. */
  soar(u, dt, front = false) {
    const w = (k, at = 0) => sin((u * k + at) * TAU), own = this.figure.arm.upper > .3 ? .8 : 1; this.time = u * 2; this.dt = dt; this.air = this.run = this.duck = 0; this.vy = 0; this.gale = { x: 3 * w(1, .1) + 2 * w(2, .4), y: .5 + 1.5 * w(2), z: -6 + 3.5 * w(2, .3) };
    this.apply({ ...idlePose(0), breath: w(1), bob: .02 * w(1), hipPitch: 4, hipYaw: 5 * w(1), pitch: -7 + 2 * w(1, .2), yaw: 5 * w(1, .1), roll: 3 * w(1, .3), headPitch: (front ? -58 : -30) + 3 * w(1, .4), headYaw: 7 * w(1, .55), headRoll: 5 * w(1, .3), hat: -6 + 6 * w(2), hatSide: 5 * w(1),
      earUp: 38 + 6 * w(2, .2), earTip: 7 + 7 * w(2, .05), earFwd: -6 + 3 * w(1, .2), aRs: -14 + 8 * w(1), aRo: (92 + 9 * w(1, .25)) * own, aRe: 14, aRi: 6, aLs: -14 - 8 * w(1), aLo: (92 - 9 * w(1, .25)) * own, aLe: 14, aLi: 6, fist: 0, wrist: 8 * w(2),
      rx: .12, rz: -.20 + .10 * w(2), rp: -62 + 10 * w(2), rl: .07 + .05 * w(2), lx: .12, lz: -.20 - .10 * w(2), lp: -62 - 10 * w(2), ll: .07 - .05 * w(2), toe: 4 }); this.gale = null;
  }
  /** speed: ratio of full running speed (0..1) */
  update(dt, speed, airborne = false, vy = 0) {
    this.time += dt; this.dt = dt; this.vy = vy;
    this.run += (smooth(0, .55, speed) - this.run) * (1 - Math.exp(-dt * 17));
    this.air += ((airborne ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 16));
    // One step on every eighth note, or on every quarter when he strolls. `beat` is the music counted in steps (null: silence). His feet are drawn to it
    this.lazy = speed > .02 && speed < (this.stroll ? .62 : .48) ? (this.lazy || 0) + dt : 0; this.stroll = this.lazy > .15; const slow = this.stroll ? .5 : 1, goal = this.beat == null ? null : this.beat * slow, part = (v) => v - Math.floor(v);
    if (this.run < .0006 && speed < .02) this.phase = goal !== null && part(goal) < .6 ? FOOTFALLS[0] + part(goal) / 2 : .22; // sets off in step with the music, otherwise from a passing pose
    let go = dt / STEP * slow * (airborne ? .35 : 1);
    if (goal !== null && !airborne) { const hurry = this.run > .97 ? .5 : 1.2, off = part(goal - (this.phase - FOOTFALLS[0]) * 2 - go + .5) - .5; go += clamp(off * (1 - Math.exp(-dt * 14)), -.6 * go, hurry * go); }
    this.phase = (this.phase + go / 2) % 1;
    // Arms sink slowly from the open landing pose when he stands still
    const ease = (r) => 1 - Math.exp(-dt * r);
    this.arms01 = airborne ? this.air : this.arms01 * Math.exp(-dt * (this.hops ? 15 : lerp(6.5, 14, this.run)));
    this.duck += ((this.gather && !this.figure.tuck ? 1 : 0) - this.duck) * ease(this.gather ? 60 : 13);
    this.dip += (this.dipTo - this.dip) * ease(40); this.dipTo *= Math.exp(-dt * 9); if (airborne) this.dipTo = 0;
    const own = this.figure.tuck, ground = mix(idlePose(this.time), (own ? stridePose : this.gait)(this.phase), this.run), jump = this.jump ||= {};
    Object.assign(jump, airborne ? jumpPose(this.hops ? vy + (this.kick *= Math.exp(-dt * 9)) : vy, this.style) : this.style.fall); if (this.hops) this.fly(jump, dt, airborne, vy);
    const p = {}; for (const k in ground) p[k] = lerp(lerp(ground[k], jump[k], ARMS.has(k) ? this.arms01 : this.air), (this.hops?.squat || SQUAT)[k], this.duck);
    if (!airborne && this.arms01 > .12 && this.run < .5) p.fist = 0;
    if (own) { // his own jump is played as one long movement: wind-up, flight by the vertical speed, landing by the clock
      const up = airborne, start = this.gather ? !this.wind : up && !this.aloft && !this.leapt; this.landed += dt; this.wind = this.gather ? this.wind + dt : 0;
      if (this.leapAt === undefined) {
        if (start) { this.choose(); this.clip = 1; this.since = 0; Object.assign(this.from ||= {}, this.shown || ground); } if (this.gather || up) this.fast = this.bound;
        else { if (this.aloft && this.bound && this.run > .5) this.phase = (FOOTFALLS[0] + (this.flip ? .5 : 0) + .004) % 1; if (this.run < .5) this.fast += (0 - this.fast) * ease(16); } // runs on from the foot he lands on
      }
      const after = !up && this.landed < .58, w = clamp(this.wind / (this.bound ? WINDUP[1] : WINDUP[0])), a = this.leapt ? airtime(vy * 8.7 / this.leapt) : Math.max(this.bound ? .5 : .8, airtime(vy));
      const to = this.gather || up ? 1 : after ? 1 - this.run : 0; this.clip += (to - this.clip) * ease(to > this.clip ? 38 : after ? 20 : 9);
      if (this.gather || up || after) { this.at = this.gather ? 10 + 47 * w ** .85 : up ? FLOAT(a)[0] : 214 + this.landed * 76; if (this.gather || up) this.reach = this.gather ? 85 + 20 * w : OVER(a)[0]; } if (this.leapAt !== undefined) { this.at = this.reach = this.leapAt; this.clip = 1; }
      const idle = idlePose(this.time), q = leapPose(this.at || 258, idle), b = this.fast > .01 ? boundPose(this.reach || 234, idle, this.flip) : q, f = this.fast; this.knee = lerp(q.knee, b.knee, f) * this.clip; this.aloft = up;
      for (const k in p) p[k] = lerp(ground[k], lerp(q.pose[k], b.pose[k], f), this.clip);
      this.since = (this.since ?? 9) + dt; const h = 1 - smooth(0, .11, this.since); if (h > 0 && this.from) for (const k in p) p[k] = lerp(p[k], this.from[k], h); // glides into the jump from whatever he was doing
      Object.assign(this.shown ||= {}, p);
    }
    if (this.figure.toss) this.nod(p, dt, speed);
    if (this.hops) this.squash(p, dt, airborne, vy);
    const dip = this.dip; if (this.hops) this.dip *= .3; if (own) this.dip *= 1 - this.clip; p.bob -= .13 * this.dip; p.headPitch += 9 * this.dip; p.pitch += 5 * this.dip; p.hat -= 9 * this.dip; p.earUp -= 10 * this.dip;
    this.dip = dip; this.low = own ? this.clip * (airborne ? 0 : 1) : 0;
    // At an edge: the wobble fades in, and out again as soon as he steps back
    // Only one at a time: a wobble to another side waits until the first has faded away, and it never starts over in the middle
    const want = airborne ? 0 : this.edge || 0; this.tip ||= 0; if (want && this.tip < .03) { this.side = want; this.rimT = 0; this.gap = this.brim || 0; } const near = want === this.side ? want : 0;
    this.rimT = (this.rimT || 0) + dt; this.lean = clamp((this.lean || 0) + (near ? dt / .42 : -dt / .32)); this.tip = smooth(0, 1, this.lean);
    this.over = this.slide = 0; const beside = abs(this.side || 0) === 2, t1 = (this.rimT % TOPPLE); if (near && beside && t1 >= .25 && t1 - dt < .25) this.whoa = true;
    if (this.tip > .01 && beside) { const s = this.side / 2, q = topple(this.rimT, s, idlePose(this.time)), k = this.tip * (1 - this.run) * (1 - this.air); for (const n in p) p[n] = lerp(p[n], q.pose[n], k); this.over = q.roll * k * D; this.slide = q.slide * k * s; }
    else if (this.tip > .01) { const q = totter(this.rimT, this.side, idlePose(this.time)), k = this.tip * (1 - this.run) * (1 - this.air); for (const n in p) p[n] = lerp(p[n], q[n], k); }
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
  /** Her pose in the air: leaping from a run, and over backwards the second time. */
  fly(q, dt, up, vy) {
    if (up && !this.flew && !this.leapt) { this.style = { ...this.hops }; this.pace = this.run; this.left = (this.phase - FOOTFALLS[0] + 1) % 1 < .5; } // ran off an edge
    if (!up && this.flew && this.sprung && this.run > .5) this.phase = (FOOTFALLS[0] + (this.left ? .5 : 0) + .004) % 1; this.flew = up; if (!up) this.sprung = false; // runs on from the foot she lands on
    const goal = up && this.thrown && vy > -3 ? 1 : 0; this.goal += (goal - this.goal) * (1 - Math.exp(-dt * 30)); this.back += (this.goal - this.back) * (1 - Math.exp(-dt * (goal ? 17 : 9))); if (!up) this.thrown = false;
    const B = this.back, k = (this.pace || 0) * (1 - .75 * B); if (k > .01) { const w = smooth(1.5, -4, vy), [fz, fl, fp, bz, bl, bp] = OFFRUN[0].map((v, i) => lerp(v, OFFRUN[1][i], w)), [a, b] = this.left ? ['l', 'r'] : ['r', 'l'], c = this.left ? 1 : -1; for (const [n, v] of [[a + 'z', fz], [a + 'l', fl], [a + 'p', fp], [b + 'z', bz], [b + 'l', bl], [b + 'p', bp], ['yaw', 9 * c], ['hipYaw', -5 * c]]) q[n] = lerp(q[n], v, k); }
    if (B > .01) for (const n in this.hops.back) q[n] = lerp(q[n], this.hops.back[n], B);
  }
  /** She lands softly: sinks, swings back a little too far, and the head comes last. The pompom lets go of the hat when she falls, and plops back on after her. */
  squash(p, dt, up, vy) {
    const S = this.soft ||= { x: 0, v: 0, late: 0 }, P = this.puff ||= { x: 0, v: 0, s: 0, w: 0 }, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, far = up ? Math.min(.36, Math.max(0, -vy - .5) * .0165 + (this.thrown || this.back > .1 ? .05 + .06 * this.back : 0)) : 0;
    for (let i = 0; i < n; i++) {
      S.v += (-240 * S.x - 13 * S.v) * h; S.x += S.v * h; S.late += (S.x - S.late) * (1 - Math.exp(-h * 22));
      if (up) P.v += (150 * (far - P.x) - 15 * P.v) * h; else P.v -= P.x > 0 || P.v > 0 ? 20 * h : 0; P.x += P.v * h; if (P.x < 0) { P.x = 0; if (P.v < -.25) P.w += -P.v * 5; P.v = P.v < -.6 ? -.32 * P.v : 0; } if (!up && P.x < .001 && P.v <= 0) P.x = P.v = 0;
      P.w += (-420 * P.s - 17 * P.w) * h; P.s += P.w * h;
    }
    if (up && !this.sprung) { const a = this.arms01, w = 190 * a * (1 - a); p.aRs += w; p.aLs += w; } // stepped off an edge: the arms come out in front of the hair, not through it
    const k = 1 - this.air, x = Math.min(1.15, S.x) * k, l = Math.min(1.15, S.late) * k; p.bob -= .15 * x; p.hipPitch += 5 * x; p.pitch += 13 * x; p.headPitch += 24 * l - 4 * x; p.hat -= 8 * l; for (const a of ['aRs', 'aLs']) p[a] += 16 * x; for (const a of ['aRe', 'aLe']) p[a] += 34 * x;
    if (this.pom) { const H = this.pom.home, l = Math.hypot(...H), q = 1 + P.x / l; this.pom.position.set(H[0], H[1] * q, H[2] * q); const s = clamp(P.s, -.25, .32); this.pom.scale.set(1 + .45 * s, 1 - s, 1 + .45 * s); }
  }
  /** The head is heavy: it stays behind when she sets off and swings on when she brakes, on a soft spring pushed by the change of her speed. The chest leans against it. */
  nod(p, dt, speed) {
    const T = this.weight ||= { x: 0, v: 0, a: 0, was: 0, run: 0 }, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; if (!dt) return; const a = clamp((speed - T.was) / dt, -10, 10); T.was = speed;
    for (let i = 0; i < n; i++) { T.a += ((a > 0 ? a : .72 * a) - T.a) * (1 - Math.exp(-h * 18)); T.v += (-this.figure.toss * T.a - 78 * T.x - 8.6 * T.v) * h; T.x += T.v * h; }
    const x = 28 * Math.tanh(T.x / 28) * (1 - .6 * this.air), run = this.run * (1 - this.air), t = this.time; T.run += (run - T.run) * (1 - Math.exp(-dt * 20)); // and it never finds quite the same place
    p.headPitch += x + 11 * (run - T.run) + T.run * 3 * sin(t * 1.17); p.headRoll += run * 1.6 * sin(t * .83 + 1); p.pitch -= .28 * x; p.hat += .35 * x; p.earFwd -= .5 * x;
  }
  get gait() { return RUNS[this.figure.run] || runPose; }
  pose(phase) { return phase < 0 ? idlePose(0) : this.gait(phase); }
  freeze(phase) { this.phase = phase; this.apply(this.pose(phase)); }

  /** The thighs push the skirt of the shirt in front of them instead of going through it. Works on the 65 x 41 grid of tunicGeometry:
   * every point moves straight out from the middle until it is outside the thigh; its neighbours follow, so that the cloth stays smooth.
   * It is pushed at once but sinks back slowly, ripples while running and lifts when falling. */
  drape(knee) {
    const g = this.shirt.geometry, p = g.attributes.position, n = g.attributes.normal, W = 65, C = this._cloth ||= { p: p.array.slice(), n: n.array.slice(), out: new Float32Array(W), was: new Float32Array(p.count), lift: 0, speed: 0, m: new THREE.Matrix4(), legs: this.legs.map(() => ({ a: new THREE.Vector3(), d: new THREE.Vector3() })), r: Float64Array.from({ length: p.count }, (_, i) => Math.hypot(p.array[i * 3], p.array[i * 3 + 2]) || 1) }, P = C.p, N = C.n, t = C.out, was = C.was;
    this.hips.updateMatrix(); C.m.copy(this.hips.matrix); C.m.elements[12] += this.body.position.x; C.m.elements[13] += this.body.position.y; C.m.elements[14] += this.body.position.z; C.m.invert();
    const dt = Math.min(.05, this.dt || 0), sink = dt ? Math.exp(-dt * 11) : 0, air = this.air || 0, run = (this.run || 0) * (1 - air), hem = -.249 * this.figure.skirt, T = this.time || 0;
    const want = air * clamp(-(this.vy || 0) / 7, -.25, 1) * .085 + run * (this.figure.flare || .012) + (this.hops ? air * (.06 + .22 * clamp(.42 - (this.vy || 0) / 7) + .08 * this.back) + .12 * this.duck + .11 * clamp(this.soft?.x || 0) : 0); C.speed += ((want - C.lift) * 210 - C.speed * 13) * dt; C.lift += C.speed * dt; this.dt = 0;
    const legs = C.legs; this.legs.forEach((L, i) => { legs[i].a.copy(L.leg.position).applyMatrix4(C.m); legs[i].d.set(0, -1, 0).applyQuaternion(L.leg.quaternion).transformDirection(C.m); }); const R = this.shape.legR * this.figure.leg, wide = Math.max((this.fast || 0) * (this.clip || 0), this.figure.flare ? Math.max(run, air, this.duck, clamp(this.soft?.x || 0)) : 0), len = knee + .06, most = this.figure.knee ? .12 + .2 * (this.knee || 0) + .13 * wide : (this.figure.give || .055) + (this.hops ? .15 * Math.max(run, air, this.duck, clamp(this.soft?.x || 0)) : 0); // short legs swing out so flat that the cloth would become a spike
    for (let j = 0; j < p.count / W; j++) {
      const y = P[j * W * 3 + 1]; if (y > -.03) continue; const inner = j > 33, r = R + (inner ? .016 : .040), fade = smooth(-.03, -.12, y);
      for (let i = 0; i < W; i++) {
        const k = (j * W + i) * 3, x = P[k], z = P[k + 2], l = C.r[j * W + i], ex = x / l, ez = z / l, deep = clamp((y + .02) / (hem + .02)), th = i / 64 * TAU; let far = deep * deep * (C.lift + run * .016 * sin(th * 3 + T * 17) + .003 * sin(th * 2 + T * 2.1));
        for (const { a, d } of legs) { // where does the line from the middle through this point leave the thigh?
          const ox = x - a.x, oy = P[k + 1] - a.y, oz = z - a.z, od = ox * d.x + oy * d.y + oz * d.z, ed = ex * d.x + ez * d.z, A = 1 - ed * ed, B = ox * ex + oz * ez - od * ed, Q = ox * ox + oy * oy + oz * oz - od * od - r * r, D = B * B - A * Q;
          if (D <= 0 || A < .02) continue; const e = (-B + sqrt(D)) / A, h = od + e * ed; if (e > far && h > 0) far = e * smooth(len + .10, len, h);
        }
        t[i] = Math.min(far, most) * fade; const w = j * W + i; if (was[w] * sink > t[i]) t[i] = was[w] * sink;
      }
      for (let q = 0; q < 2; q++) { for (let i = 0; i < W * 2; i++) { const a = i % 64, b = (i + 1) % 64; const v = t[a] * .86; if (v > t[b]) t[b] = v; } for (let i = W * 2; i > 0; i--) { const a = i % 64, b = (i + 63) % 64, v = t[a] * .86; if (v > t[b]) t[b] = v; } } t[64] = t[0]; was.set(t, j * W);
      for (let i = 0; i < W; i++) { const k = (j * W + i) * 3, l = C.r[j * W + i], ex = P[k] / l, ez = P[k + 2] / l, s = (t[(i + 1) % 64] - t[(i + 63) % 64]) * 3.2; p.array[k] = P[k] + ex * t[i]; p.array[k + 2] = P[k + 2] + ez * t[i]; if (wide > .01) { const q = Math.max(0, -.03 - P[k + 1]), o = Math.min(t[i], q * .97); p.array[k + 1] = P[k + 1] + (q - sqrt(q * q - o * o)) * wide; } else p.array[k + 1] = P[k + 1]; n.array[k] = N[k] - ez * s; n.array[k + 2] = N[k + 2] + ex * s; }
    }
    p.needsUpdate = n.needsUpdate = true;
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
    const l = d.length(), k = Math.max(1, l / (a + b) * 1.002), n = l / k, u = d.divideScalar(l), w = new THREE.Vector3(L.s * (.22 + 1.1 * (this.knee || 0)), 0, 1); w.addScaledVector(u, -w.dot(u)).normalize();
    const c = clamp((a * a + n * n - b * b) / (2 * a * n), -1, 1), s = sqrt(1 - c * c), y = u.clone().multiplyScalar(-c).addScaledVector(w, -s), z = w.clone().multiplyScalar(c).addScaledVector(u, -s), x = new THREE.Vector3().crossVectors(y, z);
    L.leg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); L.leg.scale.y = k; L.shin.rotation.set(PI - Math.acos(clamp((a * a + b * b - n * n) / (2 * a * b), -1, 1)), 0, 0);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(L.shin.quaternion).applyQuaternion(L.leg.quaternion); return Math.atan2(-up.z, up.y) / D; // the pitch at which the boot continues the shin
  }
  /** The end of the leg turns with the boot. */
  tread(L) { L.ankle.quaternion.copy(L.leg.quaternion).multiply(L.shin.quaternion).invert().multiply(L.foot.quaternion); }

  apply(p) {
    const F = this.figure, G = this.shape, rot = (o, x, y, z, ord = 'YXZ') => o.rotation.set(x * D, y * D, z * D, ord);
    const low = 0; this.body.position.set(p.sway, p.bob + F.rise - low, p.lean); // up on his toes while running
    const swing = this.swing || [0, 0, 0]; rot(this.hips, p.hipPitch, p.hipYaw + swing[1], swing[2]); this.hips.position.x = swing[0];
    rot(this.chest, p.pitch, p.yaw, p.roll);
    rot(this.scarf, (p.headPitch + (F.nod || 0)) * (this.hops ? .5 - .24 * this.back : .5), p.headYaw * .5, p.headRoll * .35); if (this.hops) this.scarf.position.y = .4 + F.up - .025 * this.back; // no gap at the throat
    rot(this.head, p.headPitch + (F.nod || 0), p.headYaw, p.headRoll);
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
      const w = (p.wrist + (F.wrist || 0) + (this.fore ? this.fore[i + 2] : 0)) * D, tw = (p.twist + (this.fore ? this.fore[i] : 0)) * D, out = o + F.splay * clamp(1 - o / 90);
      // k: how far the arm is taken down and folded in
      const put = (k) => { A.a.rotation.set(-lerp(s, Math.min(s, 20), k) * D, 0, lerp(out, Math.min(out, 48), k) * D, 'XYZ'); A.b.rotation.set(-lerp(e, Math.min(e, 30), k) * D, tw, lerp(n, clamp(n, -60, 45), k) * D, 'ZXY'); A.h.rotation.set(0, 0, w); };
      put(0); if (F.roof && this.bumps(A)) { let lo = 0, hi = 1; for (let q = 0; q < 7; q++) { const m = (lo + hi) / 2; put(m); if (this.bumps(A)) lo = m; else hi = m; } put(hi); }
      const hand = this.hands ? this.hands[i] : p.fist > .45 ? 1 : 0; A.open.visible = hand === 0; A.fist.visible = hand === 1; A.point.visible = hand === 2; A.pair.visible = hand === 3;
    }
    const v = this._v ||= new THREE.Vector3(), q = new THREE.Vector3(0, -1, 0);
    for (const [i, L] of this.legs.entries()) {
      const [x, z, pitch, lift] = i ? [p.lx, p.lz, p.lp, p.ll] : [p.rx, p.rz, p.rp, p.rl];
      const up = lift;
      L.leg.position.set(L.s * (lerp(.15, x, .35) + F.hip) + swing[0] + p.sway * .8, .70 + p.bob + F.rise - low - .10 * (this.fast || 0) * (this.clip || 0), p.hipZ + z * F.gait * .12);
      L.foot.scale.set(G.bootW, G.bootH, G.bootL);
      const place = (deg) => { // boot at this pitch, leg down into it
        L.foot.position.set(L.s * (x + F.stance), ankleY(deg, up, G), z * F.gait - .02); L.foot.rotation.set(-deg * D, L.s * p.toe * D, 0, 'YXZ');
        v.set(0, L.shin ? 0 : -.045, -.045 * (L.shin ? G.bootL : 1)).applyEuler(L.foot.rotation).add(L.foot.position).sub(L.leg.position);
        if (L.shin) return this.bend(L, v, F.knee);
        L.leg.scale.y = v.length(); L.leg.quaternion.setFromUnitVectors(q, v.normalize());
      };
      const shin = place(pitch); if (L.shin) { const d = pitch - shin, m = clamp(d, -50, 32 + 50 * (this.low || 0)); if (m !== d) place(shin + lerp(d, m, .85)); this.tread(L); } // an ankle only turns so far, but in a squat the boots stay flat
    }
    if (this.shirt.skeleton && this.unseen++ < 4) { this.mane?.step(this, this.dt || 0); this.drape(F.knee ? F.knee[0] : .34); } else if (this.mane && !this.mane.fresh) { this.mane.fresh = true; this.mane.step(this, 0); this.mane.fresh = true; } // the hair first: drape uses up the time. Out of view it is laid to rest once, and begins from there
  }
}
