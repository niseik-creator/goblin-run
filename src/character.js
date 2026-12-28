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
    sole: m(0x91502f, { roughness: .65 }),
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
    const lip = T * (top ? 1 : -1) * sqrt(Math.max(0, 1 - pow(t, 13))) * lerp(.7, 1.12, pow(t, 3));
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
    const ca = sign(cos(a)) * pow(abs(cos(a)), .55), sa = sign(sin(a)) * pow(abs(sin(a)), .6);
    const hh = lerp(G.scarfHB, G.scarfHF, pow(f, .8)), cy = lerp(G.scarfYB, G.scarfYF, f), th2 = G.scarfT;
    const r = G.scarfR + ca * th2 - G.scarfTaper * pow(Math.max(0, -sa), 2.2) - .008 * Math.max(0, sa);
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

const UP = () => G.upper, FORE = .22;
const ARM = curve(FIG.arm);
function armGeometry() {
  const L = UP() + FORE;
  return chainSkin(surface(24, 34, (u, v) => {
    const th = u * TAU, r = ARM(v)[0];
    return [sin(th) * r, -v * L, cos(th) * r * 1.04];
  }), (x, y) => smooth(-UP() + .05, -UP() - .05, y));
}

function earGeometry() {
  const L = G.earL, W = curve(FIG.ear);
  return chainSkin(surface(36, 36, (u, v) => {
    const th = u * TAU, w = W(v)[0], c = cos(th), s = sin(th), t = lerp(G.earT, .030, v) * sqrt(Math.min(1, (1 - v) / .05 + .02));
    let z = s * t * sqrt(Math.min(1, v / .02 + .3));
    if (s > 0) z -= .098 * smooth(.04, .26, v) * smooth(.94, .5, v) * smooth(.62, 0, abs(c - .3));   // hollow inside of the ear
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
    const shaft = Math.max(capsule(x, y, z, [0, .2, -.045], [0, -.2, -.055], .104, .146), y - .002 + (z + .045) * .42);
    const foot = ellipsoid(x, y + .235, z - .13, .152, .178, .232);
    const heel = ellipsoid(x, y + .24, z + .07, .138, .15, .152);
    let d = smin(shaft, foot, .11); d = smin(d, heel, .06);
    d = Math.max(d, -.31 - y);
    return Math.max(d, -Math.max(Math.hypot(x, z + .045) - .078, -(y + .1)));
  };
  return sculpt(sdf, [-.2, -.35, -.27], [.2, .15, .42], .0165, (x, y, z) => [z * 1.5 + x, y * 1.5]);
}
const soleGeometry = () => surface(48, 14, (u, v) => {
  if (v === 0 || v === 1) return [0, v ? SOLE_Y : -.27, .07];
  const a = (v - 1 / 14) / (12 / 14) * PI - PI / 2, y = -.3 - sign(sin(a)) * pow(abs(sin(a)), .6) * .03;
  const [x, z] = outline(u * TAU, .004 + .02 * pow(Math.max(0, cos(a)), .45) - .012); return [x, y, z];
});
const cuffGeometry = () => surface(36, 12, (u, v) => {
  const t = u * TAU, a = v * TAU, r = .103 + cos(a) * .023, z = cos(t) * r; return [sin(t) * r, -.004 - z * .42 + sin(a) * .026, z - .045];
});

// Hands are sculpted as one piece. Origin at the wrist, fingers towards -Y, thumb in front (+Z), palm towards the body (-X).
const wrist = (x, y, z) => capsule(x, y, z, [0, FORE, 0], [0, -.02, 0], .078, .083);
const chain = (x, y, z, pts) => { let d = 9; for (let i = 1; i < pts.length; i++) d = Math.min(d, capsule(x, y, z, pts[i - 1], pts[i], pts[i - 1][3], pts[i][3])); return d; };
function openHand() {
  return sculpt((x, y, z) => {
    let d = smin(wrist(x, y, z), ellipsoid(x - .004, y + .06, z, .070, .125, .084), .03), f = 9;
    for (const [q, l] of [[.052, .95], [-.004, 1], [-.058, .9]])
      f = smin(f, chain(x, y, z, [[.010, -.05, q * .7, .052], [.018, -.12, q * .85, .049], [.018, -.20 * l, q, .044], [.006, -.27 * l, q, .037], [-.014, -.335 * l, q * .92, .029]]), .012);
    d = smin(d, f, .02);
    return smin(d, chain(x, y, z, [[-.006, .02, .026, .062], [-.034, -.06, .056, .054], [-.060, -.145, .076, .042], [-.080, -.245, .082, .028]]), .025);
  }, [-.15, -.40, -.15], [.13, .32, .16], .0145);
}
function fistHand() {
  return sculpt((x, y, z) => {
    let d = smin(wrist(x, y, z), ellipsoid(x - .004, y + .09, z, .074, .092, .098), .05), f = 9;
    for (const q of [.064, 0, -.062])
      f = Math.min(f, chain(x, y, z, [[.044, -.115, q, .040], [.004, -.176, q, .040], [-.062, -.160, q, .038], [-.074, -.095, q, .032]]));
    d = smin(d, f, .012);
    return smin(d, chain(x, y, z, [[-.01, -.03, .078, .042], [-.066, -.062, .112, .036], [-.098, -.11, .088, .030]]), .016);
  }, [-.16, -.25, -.15], [.13, .32, .18], .0145);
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
    aRs: -2 + b, aRo: Q.armOut + .8 * b, aRe: Q.armBend, aRi: Q.armIn, aLs: -2 + b, aLo: Q.armOut + .8 * b, aLe: Q.armBend, aLi: Q.armIn, fist: 0,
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
    aRs, aRo, aRe, aRi, aLs, aLo, aLe, aLi, fist: 1,
    rx: R.feet, rz: r[0] * R.stride + R.legZ, rp: r[1], rl: Math.max(0, r[2]), lx: R.feet, lz: l[0] * R.stride + R.legZ, lp: l[1], ll: Math.max(0, l[2]), toe: R.toe, hipZ: R.hipZ, sway: R.sway * w(1, R.swayBody), lean: R.lean,
  };
}
function jumpPose(vy) {
  const u = clamp(vy / 7, -1, 1);
  return {
    bob: .04, hipPitch: 8, hipYaw: 0, pitch: 4 - 4 * u, yaw: 0, roll: 0, headPitch: -10 - 8 * u, headYaw: 0, headRoll: 0,
    hat: 14 * u, hatSide: 0, earUp: 54 - 16 * u, earTip: 12 + 26 * u, earFwd: 14,
    aRs: 20, aRo: 62 - 18 * u, aRe: 55, aRi: 0, aLs: 20, aLo: 62 - 18 * u, aLe: 55, aLi: 0, fist: 1,
    rx: .16, rz: .22, rp: 14, rl: .16, lx: .16, lz: -.24, lp: -48, ll: .1, toe: 3, hipZ: 0, sway: 0, lean: 0,
  };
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
    const armG = armGeometry(), openG = once('open', openHand), fistG = once('fist', fistHand), sleeveG = sleeveGeometry();
    this.arms = [-1, 1].map((s) => {
      const root = new THREE.Group(); root.position.set(s * G.shX, G.shY, 0); root.scale.x = s; chest.add(root);
      const a = node(root), b = node(a, 0, -UP(), 0), h = node(b, 0, -FORE, 0);
      mesh(sleeveG, M.cloth, a); skinned(armG, M.skin, a, [a, b]);
      return { a, b, h, open: mesh(openG, M.skin, h), fist: mesh(fistG, M.skin, h), s };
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
    this.phase = 0; this.time = 0; this.run = 0; this.air = 0; this.apply(idlePose(0));
  }

  neutral() { this.traverse((o) => { if (o.isBone) o.rotation.set(0, 0, 0); }); this.body.position.set(0, 0, 0); }
  setTextured(on) { this.mats.setTextured(on); this.eyes.visible = on; }

  /** speed: ratio of full running speed (0..1) */
  update(dt, speed, airborne = false, vy = 0) {
    this.time += dt;
    this.run += (smooth(0, .55, speed) - this.run) * (1 - Math.exp(-dt * 17));
    this.air += ((airborne ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 16));
    if (this.run < .02 && speed < .02) this.phase = .22; // first step starts from a passing pose
    this.phase = (this.phase + dt / RUN_CYCLE_SECONDS * lerp(.62, 1, clamp(speed)) * (airborne ? .35 : 1)) % 1;
    this.apply(this.blend(idlePose(this.time), runPose(this.phase), this.run, jumpPose(vy), this.air));
  }
  blend(a, b, w, c, w2) { const o = {}; for (const k in a) o[k] = lerp(lerp(a[k], b[k], w), c[k], w2); return o; }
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
      A.b.rotation.set(-e * D, 0, n * D, 'ZXY');
      A.h.rotation.set(0, 0, lerp(-4, 0, p.fist) * D);
      A.fist.visible = p.fist > .45; A.open.visible = !A.fist.visible; A.fist.scale.setScalar(lerp(.86, G.fist, p.fist)); A.open.scale.setScalar(G.hand);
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
