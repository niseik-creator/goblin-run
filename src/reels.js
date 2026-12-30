// The display on the castle tower: four reels as in an old one-armed bandit, behind a heavy frame of wood and iron. The four signs side by side are the name of a world.
// Only the part of each reel that can be seen is a shape: it stands still, and its picture runs over it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as K from './candy.js';
import { smooth } from './geo.js';

const { sin, cos, PI, abs, max, min, floor, hypot } = Math, TAU = PI * 2;
const WIDE = 3.5, HIGH = 1.3, DEEP = .5, REEL = .725, GAP = .045, OPEN = .47, R = 1.02, FRONT = .43, FACES = 8, STEP = TAU / FACES;
/** How long each reel rolls (s), how far at least (faces: a whole round and more), and how it falls into place: speed there, swing, and how soon that is over. */
const TIME = [.7, .95, 1.2, 1.45], FAR = [8, 11, 14, 17], HIT = 3.4, SWING = 19, CALM = 9;

// ---------------------------------------------------------------- the signs
const INK = '#2c1238';
const star = (g, x, y, n, r, q, t = -PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = t + i * PI / n, k = i % 2 ? r * q : r; g.lineTo(x + cos(a) * k, y + sin(a) * k); } g.closePath(); };
const both = (g, c, w = 15) => { g.lineWidth = w * 2; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill(); };
const shape = (g, d, c, w) => { const p = new Path2D(d); g.lineWidth = w ?? 26; g.strokeStyle = INK; g.stroke(p); g.fillStyle = c; g.fill(p); return p; };
/** Each is drawn in a field of 256 by 256 round (0, 0). */
export const SIGNS = {
  toadstool(g) {
    shape(g, 'M-30 -4 C-26 34 -38 62 -46 84 C-22 98 22 98 46 84 C38 62 26 34 30 -4 Z', '#fff0cf'); const p = shape(g, 'M-100 8 C-104 -62 -52 -100 0 -100 C52 -100 104 -62 100 8 C60 26 -60 26 -100 8 Z', '#e4243f');
    g.save(); g.clip(p); g.fillStyle = '#fff6e6'; for (const [x, y, r] of [[-4, -58, 23], [-62, -20, 19], [58, -22, 20], [0, 6, 13]]) { g.beginPath(); g.ellipse(x, y, r, r * .86, 0, 0, TAU); g.fill(); } g.restore();
  },
  spiral(g) {
    g.beginPath(); g.arc(0, 0, 91, 0, TAU); both(g, '#ff62ab', 13); g.beginPath(); for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * TAU * 2.1 - .6, r = 6 + 78 * t; g.lineTo(cos(a) * r, sin(a) * r); } g.lineCap = g.lineJoin = 'round'; g.lineWidth = 19; g.strokeStyle = '#fff3e2'; g.stroke();
  },
  star(g) { g.lineJoin = 'round'; star(g, 0, 8, 5, 100, .50); g.lineWidth = 44; g.strokeStyle = INK; g.stroke(); g.lineWidth = 16; g.strokeStyle = g.fillStyle = '#ffb91c'; g.stroke(); g.fill(); star(g, 0, 8, 5, 52, .5); g.fillStyle = '#ffe58a'; g.fill(); },
  crystal(g) {
    shape(g, 'M0 -104 L66 -34 L0 104 L-66 -34 Z', '#19b8c9'); for (const [d, c] of [['M0 -104 L-24 -30 L-66 -34 Z', '#8df3ee'], ['M0 -104 L24 -30 L-24 -30 Z', '#d4fffa'], ['M-66 -34 L-24 -30 L0 104 Z', '#3fd6dc'], ['M24 -30 L66 -34 L0 104 Z', '#0c8bab']]) { g.fillStyle = c; g.fill(new Path2D(d)); }
  },
  note(g) {
    const d = 'M-52 58 L-52 -74 L70 -98 L70 38 L42 38 L42 -50 L-24 -37 L-24 58 Z'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = INK; const p = new Path2D(d), a = new Path2D(); a.ellipse(-52, 62, 36, 27, -.35, 0, TAU); const b = new Path2D(); b.ellipse(42, 42, 36, 27, -.35, 0, TAU); for (const q of [p, a, b]) g.stroke(q); g.fillStyle = '#7a37e0'; for (const q of [p, a, b]) g.fill(q);
  },
  tiles(g) {
    g.beginPath(); g.roundRect(-92, -92, 184, 184, 16); g.lineWidth = 26; g.strokeStyle = g.fillStyle = INK; g.stroke(); g.fill(); [['#ff9d1f', -88, -88], ['#28b56b', 6, -88], ['#e8407f', -88, 6], ['#3a8df0', 6, 6]].forEach(([c, x, y]) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, 82, 82, 12); g.fill(); });
  },
  totem(g) {
    shape(g, 'M-84 -34 L-104 -88 L-46 -72 Z', '#ffbf2e'); shape(g, 'M84 -34 L104 -88 L46 -72 Z', '#ffbf2e'); g.beginPath(); g.roundRect(-82, -76, 164, 168, 34); both(g, '#17a08c', 13);
    g.fillStyle = '#fff3e2'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 37, -22, 29, 29, 0, 0, TAU); g.fill(); } g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 33, -18, 14, 16, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#ffbf2e'; g.beginPath(); g.moveTo(0, -8); g.lineTo(17, 26); g.lineTo(-17, 26); g.fill(); g.fillStyle = INK; g.beginPath(); g.roundRect(-52, 38, 104, 38, 15); g.fill(); g.fillStyle = '#fff3e2'; for (const x of [-37, -11, 15]) g.fillRect(x, 38, 21, 17);
  },
  drum(g) {
    const p = shape(g, 'M-86 -42 L-74 62 C-60 96 60 96 74 62 L86 -42 Z', '#e4243f'); g.save(); g.clip(p); g.lineWidth = 11; g.strokeStyle = '#ffd34a'; g.lineJoin = 'round'; g.beginPath(); [[-90, -30], [-50, 84], [-14, -14], [18, 90], [50, -14], [78, 74], [96, -40]].forEach((q) => g.lineTo(...q)); g.stroke(); g.restore();
    g.beginPath(); g.ellipse(0, -46, 90, 37, 0, 0, TAU); both(g, '#fff0cf', 13);
  },
};
/** The names of the worlds: the course is all sweets, the playground all music. */
export const NAMES = [['toadstool', 'spiral', 'star', 'crystal'], ['note', 'tiles', 'totem', 'drum']];

function paint(signs) {
  const n = signs.length, W = 256, H = 280, c = document.createElement('canvas'); c.width = W * 4; c.height = H * n; const g = c.getContext('2d'); g.fillStyle = '#f7e3b6'; g.fillRect(0, 0, c.width, c.height);
  signs.forEach((name, j) => name.forEach((s, i) => {
    const X = W * i, Y = H * j; g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
    for (let k = 0; k < 26; k++) { const x = X + (k * .618 % 1) * W, y = Y + (k * .7549 % 1) * H, r = 24 + 40 * (k * .41 % 1), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, k % 3 ? 'rgba(205,150,80,.16)' : 'rgba(255,250,225,.4)'); q.addColorStop(1, 'rgba(205,150,80,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.fillStyle = 'rgba(150,90,40,.5)'; g.fillRect(X, Y, W, 2.5); g.fillRect(X, Y + H - 2.5, W, 2.5);
    g.translate(X + W / 2, Y + H / 2); g.lineJoin = 'round'; (SIGNS[s] || s)(g); g.restore();
  }));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------------------------------------------------------------- the frame
const wood = (a, b, axis = 0, o = 0) => { const A = K.col(a), B = K.col(b); return (x, y, z, k) => { const [l, m] = axis ? [y, x] : [x, y]; k.copy(A).lerp(B, smooth(-.35, .55, K.noise(l * 1.3 + o, m * 13, z * 11) + .35 * K.noise(l * 5, m * 34 + o, z * 30))); }; };
const box = (w, h, d, r, s = 3) => new RoundedBoxGeometry(w, h, d, s, r);
function frame() {
  const out = [], put = (g, c, o) => out.push(K.part(g, c, o)), IRON = 0x4a4560, GOLD = 0xf2b23a, W = WIDE / 2, H = HIGH / 2, B = H - OPEN + .015;
  put(box(WIDE - .1, HIGH - .1, .06, .02, 1), 0x2a1420, { at: [0, 0, .03] });
  // Long beams of several pieces, so that the grain has points enough to follow; the posts stand out a little before them
  const beam = (x, y, w, h, d, o) => { const g = new THREE.BoxGeometry(w, h, d, 36, 5, 3), p = g.attributes.position, r = .055; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], q = [w, h, d].map((e, k) => max(-e / 2 + r, min(e / 2 - r, v[k]))), l = hypot(...v.map((e, k) => e - q[k])) || 1; if (l > 1e-6) { const f = min(1, r / l); v.forEach((e, k) => { v[k] = q[k] + (e - q[k]) * f; }); } p.setXYZ(i, v[0], v[1] + .008 * sin(v[0] * 5 + o), v[2]); } g.computeVertexNormals(); put(g, wood(0x7a3f2a, 0x4e2422, 0, o), { rough: .8, at: [x, y, d / 2] }); };
  beam(0, H - B / 2, WIDE - .06, B, DEEP - .03, 1); beam(0, -H + B / 2, WIDE - .06, B, DEEP - .03, 7);
  for (const s of [-1, 1]) {
    put(box(.25, HIGH + .10, DEEP, .06, 3), wood(0x8a4a30, 0x5a2b26, 1, s), { rough: .8, at: [s * (W - .125), 0, DEEP / 2] });
    for (const y of [-H + .13, H - .13]) { put(box(.29, .13, DEEP + .03, .03, 1), IRON, { rough: .45, at: [s * (W - .125), y, DEEP / 2] }); put(new THREE.SphereGeometry(.045, 12, 8), GOLD, { rough: .3, glow: .12, at: [s * (W - .125), y, DEEP + .02] }); }
    put(new THREE.SphereGeometry(.105, 16, 12), GOLD, { rough: .3, glow: .1, at: [s * (W - .125), H + .13, DEEP / 2] }); put(new THREE.CylinderGeometry(.075, .115, .06, 16), IRON, { rough: .45, at: [s * (W - .125), H + .05, DEEP / 2] });
    put(box(.035, .24, .02, .008, 1), IRON, { rough: .45, at: [s * (W - .125), 0, DEEP + .004] }); // a forged diamond in the middle of the post
    put(new THREE.OctahedronGeometry(.085).scale(1, 1.35, .5), 0xff5aa0, { rough: .25, glow: .25, flat: true, at: [s * (W - .125), 0, DEEP + .015] });
  }
  for (const x of [-.77, 0, .77]) for (const s of [-1, 1]) { put(box(.10, B + .02, DEEP + .005, .025, 1), IRON, { rough: .45, at: [x, s * (H - B / 2), DEEP / 2] }); put(new THREE.SphereGeometry(.032, 10, 7), GOLD, { rough: .3, glow: .12, at: [x, s * (H - B / 2), DEEP + .008] }); }
  // Gold between the reels and round the opening
  const y = OPEN - .005, full = 4 * REEL + 3 * GAP; for (const i of [-1, 0, 1]) put(box(GAP + .012, OPEN * 2 + .02, .075, .018, 2), GOLD, { rough: .35, glow: .14, at: [i * (REEL + GAP), 0, FRONT - .025] });
  for (const s of [-1, 1]) { put(box(full + .06, .035, .06, .014, 2), GOLD, { rough: .35, glow: .14, at: [0, s * y, FRONT + .015] }); put(box(.035, OPEN * 2, .06, .014, 2), GOLD, { rough: .35, glow: .14, at: [s * (full / 2 + .012), 0, FRONT + .015] }); }
  // The carved top: a low wave with two curls and a jewel in a gold setting
  const w = new THREE.Shape(); w.moveTo(-1.18, 0); w.bezierCurveTo(-1.0, .05, -.86, .16, -.62, .13); w.bezierCurveTo(-.42, .10, -.36, .30, 0, .33); w.bezierCurveTo(.36, .30, .42, .10, .62, .13); w.bezierCurveTo(.86, .16, 1.0, .05, 1.18, 0);
  put(new THREE.ExtrudeGeometry(w, { depth: .20, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 14 }), wood(0x8a4a30, 0x5a2b26, 0, 3), { rough: .8, at: [0, H - .01, .14] });
  for (const s of [-1, 1]) { const P = Array.from({ length: 22 }, (_, k) => { const a = -1.75 - k * .40, r = .115 * (1 - k * .036); return new THREE.Vector3(s * (.60 + r * cos(a)), H + .125 + r * sin(a), .39); }); P.unshift(new THREE.Vector3(s * 1.08, H + .035, .38), new THREE.Vector3(s * .84, H + .06, .385)); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 44, .021, 6), GOLD, { rough: .35, glow: .1 }); put(new THREE.SphereGeometry(.036, 10, 8), 0x3fd6dc, { rough: .25, glow: .4, at: [s * .60, H + .125, .40] }); }
  put(new THREE.TorusGeometry(.115, .028, 10, 28), GOLD, { rough: .3, glow: .12, at: [0, H + .15, .385] }); put(new THREE.SphereGeometry(.105, 18, 12).scale(1, 1, .55), 0xff4f97, { rough: .2, glow: .35, at: [0, H + .15, .385] });
  const g = K.settle(K.merge(out), 1), m = new THREE.Mesh(g, K.candy); m.castShadow = m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- the reels
export function makeReels(signs = NAMES) {
  const n = signs.length, group = new THREE.Group(), roll = { value: new THREE.Vector4() }, haste = { value: new THREE.Vector4() }, P = [], N = [], U = [], I = [], A = Math.asin((OPEN + .02) / R), M = 14;
  for (let r = 0; r < 4; r++) { const x = (r - 1.5) * (REEL + GAP), b = P.length / 3; for (let j = 0; j <= M; j++) { const a = (j / M * 2 - 1) * A; for (const s of [-1, 1]) { P.push(x + s * REEL / 2, R * sin(a), FRONT - R + R * cos(a)); N.push(0, sin(a), cos(a)); U.push((s + 1) / 2, a / STEP, r); } if (j) { const k = b + j * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('cell', new THREE.Float32BufferAttribute(U, 3)); geo.setIndex(I);
  const mat = K.patch(new THREE.MeshStandardMaterial({ roughness: .8 }), {
    head: 'attribute vec3 cell;varying vec3 vC;', vertex: 'vC=cell;',
    color: `int ri=int(vC.z+.5);float at=vC.y+uRoll[ri],sp=uHaste[ri];vec2 dx=vec2(dFdx(vC.x)*.25,dFdx(vC.y)/uMany),dy=vec2(dFdy(vC.x)*.25,dFdy(vC.y)/uMany);vec3 sum=vec3(0.);
      for(int i=0;i<9;i++){float v=at+sp*(float(i)-4.)*.0022,f=floor(v+.5),w=mod(f,uMany);sum+=textureGrad(uSigns,vec2((vC.x+floor(vC.z+.5))*.25,1.-(w+.5-(v-f))/uMany),dx,dy).rgb;}
      diffuseColor.rgb=sum/9.;float edge=abs(vC.y)/${(A / STEP).toFixed(4)},dim=1.-.68*smoothstep(.45,1.,edge);dim*=.80+.20*smoothstep(0.,.07,min(vC.x,1.-vC.x));diffuseColor.rgb*=mix(vec3(.62,.34,.30),vec3(1.),dim)*dim;`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.80)*.40;',
  }), was = mat.onBeforeCompile, atlas = paint(signs);
  mat.onBeforeCompile = (s) => { was(s); Object.assign(s.uniforms, { uRoll: roll, uHaste: haste, uSigns: { value: atlas }, uMany: { value: n } }); s.fragmentShader = `uniform vec4 uRoll,uHaste;uniform sampler2D uSigns;uniform float uMany;\n${s.fragmentShader}`; };
  const face = new THREE.Mesh(geo, mat); group.add(frame(), face);

  /** Each reel: where it is (in faces), its speed, and its journey. */
  const reels = TIME.map(() => ({ x: 0, v: 0, on: false, t: 0, T: 1, x0: 0, v0: 0, x1: 0, hit: 0, down: true }));
  const me = {
    group, index: 0, onTick: null, onStop: null,
    /** Still on their way; not counting the last trembling. */ get rolling() { return reels.some((r) => !r.down); },
    /** For tests: where the reels are, in faces. */ get at() { return reels.map((r) => r.x); },
    set(i) { me.index = i; for (const r of reels) { r.x = i; r.v = 0; r.on = false; r.down = true; } send(); },
    turn(i, dir = 1) {
      me.index = i; const d = dir < 0 ? -1 : 1;
      reels.forEach((r, k) => { let to = Math.round(r.x + d * FAR[k]); while (((to - i) % n + n) % n) to += d; Object.assign(r, { on: true, down: false, t: 0, T: TIME[k], x0: r.x, v0: r.v, x1: to, hit: d * HIT }); });
    },
    update(dt) {
      let moved = false; for (const [k, r] of reels.entries()) {
        if (!r.on) continue; moved = true; const was = r.x; r.t += dt;
        if (r.t < r.T) { // a soft curve from the place and the speed it had to the place where it falls in
          const s = r.t / r.T, s2 = s * s, s3 = s2 * s, L = r.x1 - r.x0; r.x = r.x0 + (3 * s2 - 2 * s3) * L + (s3 - 2 * s2 + s) * r.T * r.v0 + (s3 - s2) * r.T * r.hit;
          r.v = (6 * s - 6 * s2) * L / r.T + (3 * s2 - 4 * s + 1) * r.v0 + (3 * s2 - 2 * s) * r.hit; const a = floor(was + .5), b = floor(r.x + .5); if (a !== b) me.onTick?.(k, abs(r.v));
        } else {
          const q = r.t - r.T, e = Math.exp(-CALM * q) * r.hit; r.x = r.x1 + e * sin(SWING * q) / SWING; r.v = e * (cos(SWING * q) - CALM / SWING * sin(SWING * q));
          if (!r.down) { r.down = true; me.onStop?.(k, k === 3); } if (q > .8) { r.x = ((r.x1 % n) + n) % n; r.v = 0; r.on = false; }
        }
      }
      if (moved) send();
    },
  };
  const send = () => { reels.forEach((r, k) => { roll.value.setComponent(k, ((r.x % n) + n) % n); haste.value.setComponent(k, min(14, abs(r.v))); }); };
  me.set(0); return me;
}
