// Building blocks of the candy world. Every prop is a vertex-coloured geometry that shares one material,
// so whole islands can be merged into a single draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, smooth, surface, sculpt, smin, ellipsoid, capsule } from './geo.js';

const { sin, cos, PI, abs, sqrt, hypot, floor, max } = Math, TAU = PI * 2;
let seed = 23; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Builds something without disturbing the chance of everything that comes after it. */
export const aside = (f) => { const s = seed; f(); seed = s; };
export const col = (h) => new THREE.Color(h);
const hash = (x, y, z = 0) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
export function noise(x, y, z = 0) {
  const X = floor(x), Y = floor(y), Z = floor(z), a = x - X, b = y - Y, c = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  return lerp(lerp(lerp(hash(X, Y, Z), hash(X + 1, Y, Z), u), lerp(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), lerp(lerp(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), lerp(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}

/** Shared uniforms: time and the player's position (props between camera and player dissolve). */
export const U = { time: { value: 0 }, focus: { value: new THREE.Vector3() }, tall: { value: 0 }, px: { value: 800 }, party: { value: 0 }, beat: { value: 0 }, lamps: { value: 0 } };
const HASH = 'float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}';
// Clears the view from the camera to the player and round his head, so that it never sticks into a roof or a branch
const FADE = `{ vec3 ab=uFocus-cameraPosition; float k=dot(vW-cameraPosition,ab)/dot(ab,ab); vec3 e=vW-cameraPosition-ab*clamp(k,0.,1.);e.y-=clamp(e.y,0.,uTall);float d=length(e);
  float keep=vW.y>uFocus.y-.55?max(smoothstep(.45,1.05,d),smoothstep(.98,1.09,k)):1.;  if(keep<.99&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>keep*.92+.05)discard; }`;
// While the disco plays, plants and sweets bend and bounce with the beat about their own foot. `sway` is the height above that
// foot; rocks, ground, bridges and houses have none and stand still
const DANCE = (height, where) => `if(uParty>.001){ float pb=uBeat*3.14159,ph=${height};vec2 pc=${where};
  transformed.x+=uParty*ph*.13*sin(pb+pc.x*.9+pc.y*.5);transformed.z+=uParty*ph*.05*cos(pb+pc.x*.7);transformed.y+=uParty*ph*.13*(abs(cos(pb+pc.x*.9))-.6); }`;
const OWN = `
  #ifdef USE_INSTANCING
    instanceMatrix[3].xz
  #else
    (modelMatrix*vec4(transformed,1.)).xz*.12
  #endif
  `;
/** Marks a geometry that stands on y = 0 as one that dances. */
export function lively(g) { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = max(0, p.getY(i)); g.setAttribute('sway', new THREE.BufferAttribute(a, 1)); return g; }
/** Gives a copy its sway at scale k, or none, so that all geometries of an area can be merged. */
export function settle(g, k) { const a = g.attributes.sway; if (a) { for (let i = 0; i < a.count; i++) a.array[i] *= k; } else g.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; }
let patched = 0;
/** `fade`: may dissolve in front of the player. Expensive on phones (no early depth test), so only used where needed. */
export function patch(m, { vertex = '', head = '', color = '', emissive = '', rough = '', dance = '' }, fade = false) {
  const id = `candy${patched++}`; m.customProgramCacheKey = () => id;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uFocus = U.focus; s.uniforms.uTall = U.tall; s.uniforms.uParty = U.party; s.uniforms.uBeat = U.beat; s.uniforms.uLamps = U.lamps;
    s.vertexShader = `uniform float uTime,uParty,uBeat;uniform vec3 uFocus;varying vec3 vW;${head}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${vertex}
      ${dance}
      { vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q=instanceMatrix*q;
      #endif
      vW=(modelMatrix*q).xyz; }`);
    s.fragmentShader = `uniform float uTime,uParty,uBeat,uLamps;uniform vec3 uFocus;uniform float uTall;varying vec3 vW;${head.replace(/attribute[^;]*;/g, '')}${HASH}\n` + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fade ? FADE : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`);
  };
  return m;
}

/** fx = glitter, swirl arms (or -1 for stripes), disc u, disc v (stripes: cos and sin of the phase); fy = roughness, glow, fuzz */
const SWEET = {
  head: 'attribute vec4 fx;attribute vec3 fy;attribute float sway;varying vec4 vX;varying vec3 vY;varying float vD;', vertex: 'vX=fx;vY=fy;vD=step(.001,sway);', dance: DANCE('sway', OWN),
  color: `if(vX.y<-.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.93,.88),smoothstep(-.12,.12,vX.w));if(vX.y>.5){float r=length(vX.zw),s=sin(atan(vX.w,vX.z)*vX.y+mix(12.,21.,step(4.5,vX.y))*pow(r,.6)),soft=step(4.5,vX.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(1.,.93,.87),vec3(1.,.80,.50),soft),smoothstep(mix(-.1,.35,soft),mix(.3,1.,soft),s)*mix(.9,.75,soft));diffuseColor.rgb*=.80+.22*smoothstep(-1.,.2,s);}
    diffuseColor.rgb*=1.+(.10+.22*vY.z)*(h3(floor(vW*150.))-.5);`,
  rough: 'roughnessFactor=vY.x;',
  emissive: `{ float far=step(13.,vViewPosition.z);vec3 g=vW*mix(92.,42.,far),c=floor(g);float h=h3(c)*step(length(fract(g)-.5),.45);
    totalEmissiveRadiance+=step(1.-.11*vX.x,h)*(1.-.45*far)*(.25+.75*pow(.5+.5*sin(uTime*2.5+h*900.),3.))*mix(vec3(1.,.62,.86),vec3(.95,.95,1.),fract(h*77.));
    vec3 V=normalize(vViewPosition);float f=pow(1.-max(0.,dot(normalize(vNormal),V)),2.5);vec3 R=inverseTransformDirection(reflect(-V,normalize(vNormal)),viewMatrix);
    totalEmissiveRadiance+=(1.-vY.x)*(.03+.6*f)*mix(vec3(.45,.25,.4),vec3(.62,.6,1.),smoothstep(-.1,.5,R.y))*.55*min(vec3(1.),diffuseColor.rgb*5.+.12);
    totalEmissiveRadiance+=(1.-vY.x)*smoothstep(.62,.8,R.y)*smoothstep(.25,.4,R.x)*(1.-smoothstep(.55,.7,R.x))*.35;
    float shine=vY.y;if(shine>9.){float p=mod(uLamps+2.*floor(shine-9.5),4.),w=smoothstep(0.,.22,p)*(1.-smoothstep(2.,2.3,p))*(1.-.12*p);shine=.03+1.8*w;diffuseColor.rgb*=.26+.74*w;} // fairy lights: every other one is lit, and they change places on every bass note (first and third beat)
    totalEmissiveRadiance+=diffuseColor.rgb*(shine+vY.z*(.10+.55*f)); totalEmissiveRadiance+=vY.z*f*step(.62,h3(floor(vW*120.)))*vec3(.55,.45,.6);
    if(uParty>.001)totalEmissiveRadiance+=vD*uParty*diffuseColor.rgb*(.03+.20*pow(1.-fract(uBeat),2.))*vec3(1.,.72,.92); }`,
};
export const candy = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), SWEET), /** The same for sets of many: one material for both would be set up anew all the time. */ crowd = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), SWEET), candyFade = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), SWEET, true);

/** The same sweets, but this one can shine from within, through `emissive`; what is dark on it stays dark. */
export const lamp = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...SWEET, emissive: `totalEmissiveRadiance*=smoothstep(.05,.5,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));${SWEET.emissive}` });

/** As `glow`: a fairy light that breathes with the music, in group 0 or 1. */
const LAMP = 10;
/** Gives a geometry its colour (constant or per vertex) and surface properties. */
export function part(geo, c, { glitter = 0, swirl = 0, phase = null, rough = .85, glow = 0, fuzz = 0, flat = false, at, rot, scale } = {}) {
  if (flat) { geo = geo.index ? geo.toNonIndexed() : geo; geo.computeVertexNormals(); }
  const p = geo.attributes.position, n = p.count, C = new Float32Array(n * 3), X = new Float32Array(n * 4), Y = new Float32Array(n * 3), k = new THREE.Color();
  const fn = typeof c === 'function' ? c : null, base = fn ? null : col(c); let R = 0; if (swirl) for (let i = 0; i < n; i++) R = max(R, hypot(p.getX(i), p.getY(i)));
  for (let i = 0; i < n; i++) {
    if (fn) fn(p.getX(i), p.getY(i), p.getZ(i), k); else k.copy(base);
    C.set([k.r, k.g, k.b], i * 3); const f = phase && phase(p.getX(i), p.getY(i), p.getZ(i));
    X.set(phase ? [glitter, -1, cos(f), sin(f)] : [glitter, swirl, swirl ? p.getX(i) / R : 0, swirl ? p.getY(i) / R : 0], i * 4); Y.set([.42 + .58 * rough, glow, fuzz], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', p.clone()); g.setAttribute('normal', geo.attributes.normal.clone());
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('fx', new THREE.BufferAttribute(X, 4)); g.setAttribute('fy', new THREE.BufferAttribute(Y, 3));
  if (geo.index) g.setIndex([...geo.index.array]); else g.setIndex(Array.from({ length: n }, (_, i) => i));
  return move(g, at, rot, scale);
}
const O = new THREE.Object3D();
export function move(g, at = [0, 0, 0], rot = [0, 0, 0], scale = 1) { O.position.set(...at); O.rotation.set(...rot); Array.isArray(scale) ? O.scale.set(...scale) : O.scale.setScalar(scale); O.updateMatrix(); return g.applyMatrix4(O.matrix); }
export const merge = (list) => mergeGeometries(list);

const lathe = (rows, seg = 28, fine = 3) => { if (rows[0][1] > rows.at(-1)[1]) rows = [...rows].reverse(); const c = new THREE.CatmullRomCurve3(rows.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal'); return new THREE.LatheGeometry(c.getPoints(Math.round(rows.length * fine)).map((v) => new THREE.Vector2(max(0, v.x), v.y)), seg); };
/** Moves every vertex and recomputes smooth normals, closing the seam of round shapes. */
function bend(g, fn) {
  const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const n = g.attributes.normal, map = new Map();
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => Math.round(q * 1000) + 0).join(); (map.get(k) || map.set(k, []).get(k)).push(i); }
  for (const l of map.values()) if (l.length > 1) { v.set(0, 0, 0); for (const i of l) v.add(new THREE.Vector3().fromBufferAttribute(n, i)); v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

// Colours: top, middle and rim of the cap, glitter, spots; and which of the three shapes it has
export const CAPS = {
  pink: [0xf57fae, 0xf06a9f, 0xe0558c, .12, 1, 'tall'], mint: [0x46bd9e, 0x58cbaa, 0x8fdcc0, .8, .5, 'bell'], blue: [0x5862cc, 0x3f95e2, 0xd08ae0, 1, 0, 'fat'], lilac: [0xa77be0, 0xc68be6, 0xf0a8dc, .7, 0, 'fat'],
  orange: [0xf08a2e, 0xf79d3c, 0xffc680, .8, .4, 'fat'], red: [0xd8344a, 0xe0455a, 0xf07a86, .3, 1, 'fat'], peach: [0xf58f86, 0xf7a08c, 0xffc3a8, .15, 1, 'tall'],
};
const SHAPES = {
  // outline of the cap [share of the radius, share of the height], measured in the picture
  tall: { W: .315, cap: .27, rim: .73, r: [.128, .10, .088, .085], lean: .02, out: [[0, 1], [.2, .975], [.42, .90], [.64, .75], [.83, .52], [.95, .26], [1, .03], [.985, -.09], [.93, -.13], [.87, -.09]], gill: [[.87, -.09], [.6, .10], [.24, .20]], skirt: .57 },
  fat: { W: .64, cap: .53, rim: .47, r: [.27, .215, .18, .185], lean: .02, out: [[0, 1], [.24, .98], [.48, .89], [.71, .72], [.90, .46], [.99, .18], [.985, -.03], [.9, -.17], [.74, -.21], [.6, -.17]], gill: [[.6, -.17], [.45, -.08], [.24, -.02]] },
  bell: { W: .32, cap: .37, rim: .63, r: [.095, .078, .062, .056], lean: .075, out: [[0, 1], [.15, .98], [.32, .89], [.53, .72], [.74, .48], [.91, .23], [1, .02], [.98, -.09], [.91, -.12], [.85, -.08]], gill: [[.85, -.08], [.55, .06], [.17, .12]] },
};
/** Radius in which nobody can walk below the cap, for a mushroom of height 1. */
export const reach = (kind) => (CAPS[kind][5] === 'fat' ? .46 : CAPS[kind][5] === 'tall' ? .13 : .1);
/** Toadstool of height 1. */
export function mushroom(kind = 'pink', { seg = 36, q = 1 } = {}) {
  const [a, m, b, glitter, dots, shape] = CAPS[kind], F = SHAPES[shape], A = col(a), Mi = col(m), B = col(b), out = [], n = q < .5 ? 1 : 1 + q, at = ([x, y]) => [x * F.W, F.rim + y * F.cap];
  const bow = (y) => F.lean * (sin(y * 3.1 - .4) - sin(-.4)), shift = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bow(Math.min(p.getY(i), F.rim))); return g; };
  const wob = (v) => { const t = Math.atan2(v.z, v.x), y = (v.y - F.rim) / F.cap, k = 1 + .02 * sin(t * 3 + 1) + .012 * sin(t * 5) + (shape === 'fat' && q > .5 ? .012 * sin(t * 44) * smooth(.3, -.05, y) : 0); v.x *= k; v.z *= k; v.y += .012 * sin(t * 2 + 2) * smooth(.5, 0, y); };
  out.push(part(shift(bend(lathe(F.out.map(at), shape === 'fat' && q > .5 ? seg * 2 : seg, n), wob)), (x, y, z, k) => { const h = (y - F.rim) / F.cap; k.copy(B).lerp(Mi, smooth(-.12, .3, h)).lerp(A, smooth(.35, .85, h)); }, { glitter, rough: .9, fuzz: .4 }));
  const g2 = q < 1 ? seg : seg * 2; out.push(part(shift(new THREE.LatheGeometry([...F.gill].reverse().map((e) => new THREE.Vector2(...at(e))), g2)), (x, y, z, k) => k.set(0xffe2c4).multiplyScalar(floor((Math.atan2(z, x - bow(F.rim)) / TAU + 1) * g2 + .5) % 2 ? .5 : 1.05), { glow: .3 }));
  const top = F.rim + F.cap * .16, stem = F.r.map((e, i) => [e, [-.02, .22, .62, 1][i] * top]);
  out.push(part(shift(bend(lathe(stem, q < .5 ? 7 : 10 + q * 12, q < .5 ? 1 : 3), (v) => { const t = Math.atan2(v.z, v.x), k = 1 + (q > .5 ? .035 * noise(cos(t) * 2.5, v.y * 9, sin(t) * 2.5) + .012 * sin(t * 13) : 0) + .05 * sin(t * 4) * smooth(.12, 0, v.y); v.x *= k; v.z *= k; })), (x, y, z, k) => k.set(0xfff0d8).lerp(col(0xdcb795), smooth(.10, 0, y) * .6 + smooth(top - .12, top, y) * .5), { rough: .95, glow: .10 }));
  if (F.skirt && q >= .5) out.push(part(shift(bend(new THREE.CylinderGeometry(F.r[2] * .98, F.r[2] * 1.32, .085, q < 1 ? 18 : 40, q < 1 ? 1 : 3, true).translate(0, F.skirt, 0), (v) => { const t = Math.atan2(v.z, v.x), d = smooth(F.skirt + .04, F.skirt - .05, v.y); v.y -= d * .022 * abs(sin(t * 4.5)); const k = 1 + d * .05 * sin(t * 9); v.x *= k; v.z *= k; })), 0xffe6cc));
  if (dots) for (const [i, [t, e, w]] of [[.2, .16, .115], [1.35, .42, .13], [2.5, .5, .1], [3.5, .36, .12], [4.7, .47, .135], [5.6, .5, .085], [.45, .74, .12], [1.75, .78, .085], [2.95, .78, .125], [4.1, .75, .09], [5.15, .8, .12], [6.0, .84, .07]].entries()) {
    if (q < .5 && i > 6) continue; let j = 0; while (F.out[j + 1][0] < e) j++; const [x0, y0] = F.out[j], [x1, y1] = F.out[j + 1], p = at([e, lerp(y0, y1, (e - x0) / (x1 - x0))]), tilt = Math.atan2((y0 - y1) * F.cap, (x1 - x0) * F.W);
    const d = part(new THREE.SphereGeometry(w * F.W * (dots === 1 ? 1.05 : .5), q < .5 ? 6 : q < 1 ? 8 : 16, q < .5 ? 2 : q < 1 ? 3 : 6).scale(1, .26, 1), 0xfff3ea, { rot: [0, 0, -tilt], fuzz: .3 }); d.translate(p[0], p[1] + .002, 0).rotateY(t).translate(bow(F.rim), 0, 0); out.push(d);
  }
  return merge(out);
}
/** Lollipop about 1 high. `wide` ones are flat ovals on two short sticks. */
export function lollipop(color, arms = 3, seg = 30, wide = false) {
  const disc = bend(new THREE.SphereGeometry(.24, seg, seg * .6 | 0), (v) => { const e = hypot(v.x, v.y) / .24; v.z *= .34; if (seg > 20) v.z *= 1 + (arms > 4 ? .26 : .16) * sin(Math.atan2(v.y, v.x) * arms + (arms > 4 ? 21 : 12) * e ** .6); });
  if (wide) return merge([part(disc, color, { swirl: arms, rough: .22, glitter: .15, at: [0, .62, 0], scale: [1.95, 1.55, 1.7] }), ...[-.1, .12].map((x) => part(new THREE.CylinderGeometry(.03, .034, .42, 10), 0xfff0dc, { at: [x, .14, x * .3], rot: [0, 0, x * .3], rough: .5 }))]);
  return merge([part(new THREE.CylinderGeometry(.02, .022, .8, 8), 0xfff4ea, { at: [0, .36, 0], rough: .5 }), part(disc, color, { swirl: arms, rough: .22, at: [0, .92, 0] })]);
}
const rounder = (g) => { g.deleteAttribute('uv'); return g; };
/** A heap of cotton candy, about 1 in radius and .85 high: soft lumps that have melted together. */
export function cotton(tint = 0xffb3d2, { step = .075, o = rnd() * 60 } = {}) {
  const L = [[0, .42, -.05, .50], [.42, .36, .12, .40], [-.45, .34, .05, .42], [.1, .26, .45, .36], [-.2, .62, -.05, .30], [.24, .60, -.12, .29], [.74, .20, .18, .27], [-.76, .18, .22, .28], [-.36, .20, .50, .28], [.46, .18, .48, .27], [0, .22, -.5, .36], [.55, .2, -.36, .3], [-.55, .2, -.36, .32]].map(([x, y, z, q], i) => [x + .07 * sin(o + i * 2), y, z + .07 * cos(o + i * 3), q * (1 + .12 * sin(o * 2 + i * 5))]);
  const g = sculpt((x, y, z) => { let d = 9; for (let i = 0; i < L.length; i++) { const l = L[i], a = x - l[0], b = (y - l[1]) * 1.12, c = z - l[2]; d = smin(d, Math.sqrt(a * a + b * b + c * c) - l[3], .045); } return max(d - .035 * noise(x * 5 + o, y * 5, z * 5) - .014 * noise(x * 14, y * 14 + o, z * 14), -.06 - y); }, [-1.15, -.1, -1], [1.15, 1.05, 1], step);
  const P = col(tint), W = col(0xfff8fa), B = col(0xc9dcff);
  return part(rounder(g), (x, y, z, k) => { const m = noise(x * 1.7 + o, y * 1.7, z * 1.7 + o) + .3 * noise(x * 5, y * 5 + o, z * 5); k.copy(W).lerp(P, smooth(.02, .75, m)).lerp(B, smooth(.25, .65, -m) * .75); }, { rough: 1, fuzz: .5, glitter: .3 });
}
/** Melted chocolate, about 1 high: roots that twist down from a folded top, with openings between them. */
export function chocolate({ step = .04, o = rnd() * 50 } = {}) {
  const S = [], add = (pts, r0, r1) => { for (let k = 1; k < pts.length; k++) S.push([pts[k - 1], pts[k], lerp(r0, r1, (k - 1) / (pts.length - 1)), lerp(r0, r1, k / (pts.length - 1))]); };
  const polar = (a, q, y) => [cos(a) * q, y, sin(a) * q], line = (n, fn) => Array.from({ length: n + 1 }, (_, k) => fn(k / n));
  const body = [[.94, .17], [.72, .23], [.45, .32], [.2, .44], [-.1, .62]], wide = (y) => { let k = 0; while (k < 3 && y < body[k + 1][0]) k++; const p = body[k], q = body[k + 1]; return lerp(q[1], p[1], max(0, Math.min(1, (y - q[0]) / (p[0] - q[0])))); };
  // Folds lying on the body like thick cloth: they waver, cross each other and spread a little at the foot
  for (let i = 0; i < 21; i++) { const a = i / 21 * TAU + .1 * sin(o + i * 4), w = .042 + .02 * abs(sin(o + i * 5)), foot = .05 + .11 * abs(sin(o * 2 + i * 2.7)); add(line(11, (t) => { const y = .93 - .98 * t; return polar(a + .24 * sin(t * 4.2 + i * 1.9 + o) * smooth(0, .3, t), wide(y) + .012 + foot * smooth(.75, 1, t) + .03 * sin(t * 8 + i * 2), y); }), w, w * 1.45); }
  // Arches standing out in front of dark hollows, each with a small curl on the shoulder
  const arch = [[o + .35, .56], [o + 2.5, .46], [o + 4.5, .52]]; for (const [a, h] of arch) {
    add(line(12, (t) => { const u = t * 2 - 1, y = h * (1 - abs(u) ** 2.6) + .02; return polar(a + .34 * u, wide(y) + .10 + .05 * abs(u), y); }), .055, .06);
    add(line(9, (t) => { const b = t * 6.2, q = .07 * (1 - t * .5); return polar(a - .30, wide(h - .1) + .12 + q * sin(b), h - .10 + q * (1 - cos(b))); }), .038, .03);
  }
  // Folded top
  add(line(14, (t) => polar(t * 10 + o, .17 * (1 - t * .8), .93 + .06 * t)), .055, .04);
  const hollow = arch.map(([a, h]) => [cos(a) * wide(h * .45), h * .42, sin(a) * wide(h * .45)]), g = sculpt((x, y, z) => {
    let d = max((Math.sqrt(x * x + z * z) - wide(y) + .03) * .8, y - .94);
    for (let i = 0; i < 3; i++) { const o = hollow[i]; d = max(d, -ellipsoid(x - o[0], y - o[1], z - o[2], .17, o[1], .17)); }
    for (let i = 0; i < S.length; i++) { const s = S[i], a = s[0], b = s[1], m = max(abs(x - (a[0] + b[0]) / 2), abs(y - (a[1] + b[1]) / 2), abs(z - (a[2] + b[2]) / 2)) - .2; if (m > d) continue; d = smin(d, capsule(x, y, z, a, b, s[2], s[3]), .02); } return max(d, -.08 - y);
  }, [-1.02, -.12, -1.02], [1.02, 1.12, 1.02], step);
  // Darker down in the folds than on their backs
  const D = col(0x1d0c07), H = col(0x4a2418); return part(rounder(g), (x, y, z, k) => k.copy(D).lerp(H, smooth(-.05, .09, hypot(x, z) - wide(y)) * (.8 + .2 * noise(x * 6, y * 6, z * 6))), { rough: .34 });
}
/** A tube that gets thinner towards its end. */
function branch(pts, r0, r1, seg = 22, c = 0x3a2230) {
  const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(path, seg, 1, 7), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const t = floor(i / 8) / seg, m = path.getPointAt(t); v.fromBufferAttribute(p, i).sub(m).multiplyScalar(lerp(r0, r1, t ** .8) * (1 + .12 * sin(i * 3.1))).add(m); p.setXYZ(i, v.x, v.y, v.z); } return part(g, c, { rough: .6 });
}
/** Bare tree with curled twigs, for the strings of lights. */
export function deadTree() {
  const curl = (x, y, z, dx, up, s) => { const P = [[x, y, z], [x + dx * .45, y + up * .75, z], [x + dx, y + up, z]]; for (let i = 1; i < 8; i++) { const a = i * .8, r = s * (1 - i * .09); P.push([x + dx + Math.sign(dx) * r * sin(a), y + up - r * (1 - cos(a)), z + i * .008]); } return P; };
  return merge([branch([[0, -.15, 0], [.1, .35, .03], [-.05, .8, 0], [.09, 1.25, -.03], [.02, 1.6, 0]], .17, .06), branch(curl(.0, .85, 0, .55, .45, .13), .075, .018), branch(curl(-.02, 1.0, 0, -.5, .5, .12), .07, .018), branch(curl(.06, 1.35, 0, .3, .55, .1), .055, .016), branch(curl(.03, 1.5, 0, -.2, .5, .08), .05, .016),
    ...[.6, 2.4, 4.4].map((a) => branch([[0, .12, 0], [cos(a) * .2, .02, sin(a) * .2], [cos(a) * .4, -.1, sin(a) * .4]], .1, .03, 8))]);
}
/** Ball tree of the island in the sky. */
export const ballTree = () => merge([branch([[0, -.05, 0], [.02, .3, 0], [0, .62, 0]], .06, .045, 8, 0x6b3b2a), part(rounder(sculpt((x, y, z) => smin(smin(hypot(x, y - .78, z) - .24, hypot(x + .13, y - .66, z) - .17, .05), hypot(x - .13, y - .68, z - .03) - .17, .05) - .02 * noise(x * 14, y * 14, z * 14), [-.4, .4, -.35], [.4, 1.1, .35], .05)), 0x2f7d46, { fuzz: .2 })]);
/** Pastel meringue tower in the distance. */
export function tower(cs = [0xff8f7a, 0xffd9cf, 0xf57f8e, 0xffe7dc]) { return merge(cs.map((c, i) => part(bend(new THREE.SphereGeometry(.3 - i * .055, 14, 9), (v) => { v.y *= .55; const t = Math.atan2(v.z, v.x), k = 1 + .06 * sin(t * 5 + i + v.y * 9); v.x *= k; v.z *= k; }), c, { at: [.02 * sin(i * 3), .13 + i * .235, 0], fuzz: .2 }))); }
/** Round, dark sugar hill. */
export const mound = (c = 0x5b3f78) => { const A = col(c), B = A.clone().multiplyScalar(.5); return part(bend(new THREE.SphereGeometry(.6, 20, 14, 0, TAU, 0, 1.9), (v) => { const t = Math.atan2(v.z, v.x), k = 1 + .05 * sin(t * 9) + .08 * sin(t * 3 + 1); v.x *= k; v.z *= k; v.y = v.y * 1.45 + .1; }), (x, y, z, k) => k.copy(B).lerp(A, smooth(0, .8, y)), { fuzz: .3, glitter: .3 }); };

/** Gingerbread house of the reference picture, about 4.8 high with its crooked chimney: a swooping roof under thick icing
 * tiles, a curled top, lit windows, a teal arch round the door, a bright pillared side and a lean-to on the left. */
export function house() {
  const out = [], ice = 0xfff3ea, S = [0xff5a86, 0x5cc4ff, 0xffd23f, 0x86dc72, 0xb583ff, 0xff9a4a], put = (g, c, o) => out.push(part(g, c, o)), V = (...p) => new THREE.Vector3(...p);
  const box = (w, h, d, c, o) => put(new THREE.BoxGeometry(w, h, d), c, o), ball = (r, c, at, o = {}) => put(new THREE.SphereGeometry(r, 7, 5), c, { rough: .6, at, ...o });
  const arch = (w, h) => { const q = new THREE.Shape(); q.moveTo(-w, 0); q.lineTo(w, 0); q.lineTo(w, h - w); q.absarc(0, h - w, w, 0, PI); return q; }, slab = (sh, d, c, o) => put(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 9 }), c, o);
  /** Lumpy squeezed icing along a line. */
  const icing = (pts, r, c, { seg = 26, lump = .22, rate = 1.7, ring = 7, ...o } = {}) => { const path = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), g = new THREE.TubeGeometry(path, seg, 1, ring), p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { const k = floor(i / (ring + 1)), t = k / seg, m = path.getPointAt(t); v.fromBufferAttribute(p, i).sub(m).multiplyScalar(r * (1 + lump * sin(k * rate)) * (k === 0 || k === seg ? .35 : 1)).add(m); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); put(g, c, { rough: .7, fuzz: .12, ...o }); };

  // The swoop: steep below the ridge, flaring out over the eaves. The ridge sags a little in the middle
  const line = new THREE.CatmullRomCurve3([[0, 3.56], [.27, 2.98], [.55, 2.36], [.84, 1.80], [1.16, 1.40], [1.58, 1.20]].map(([x, y]) => V(x, y, 0))), Z = (v) => 1.10 + .16 * v, sag = (v, z) => -.13 * (1 - v) * cos(z * 1.25);
  const roof = (s, nz, nv, tiles) => surface(nz, nv, (u, v) => {
    const p = line.getPointAt(v), t = line.getTangentAt(v), z = lerp(-Z(v), Z(v), u), h = tiles ? tiles(u, v)[0] : -.07; return [s * (p.x - t.y * h), p.y + t.x * h + sag(v, z), z];
  }, false);
  const ROWS = 6, tile = (u, v) => { // rounded icing tiles in overlapping rows: height, and how much of the red candy underneath shows
    const w = v * ROWS + .10 * sin(u * 9) + .07 * sin(u * 23 + 2); let r = floor(w), f = w - r, x = 0; const look = () => { const c = u * 4.6 + (r % 2) * .5 + .13 * sin(r * 2.3), k = floor(c); x = (c - k) * 2 - 1; return f + .30 * x * x; }; let q = look(); if (q > 1.04) { r++; f -= 1; q = look(); }
    const puff = smooth(-.25, .55, q) * (1 - smooth(.86, 1.04, q)) * (1 - .55 * abs(x) ** 5); return [.05 + .135 * puff, max(smooth(.34, .10, puff), r < 2 ? .55 * smooth(.2, .7, hash(r, floor(u * 4.6))) : .25 * smooth(.75, 1, hash(r, floor(u * 4.6 + r * .5))))];
  };
  for (const s of [-1, 1]) {
    const nz = 36, nv = 48, g = roof(s, nz, nv, tile), red = col(0xf0586a), white = col(0xffefe2), peach = col(0xffcfae); let i = 0;
    put(g, (x, y, z, k) => { const u = (i % (nz + 1)) / nz, v = floor(i++ / (nz + 1)) / nv, m = tile(u, v)[1]; k.copy(white).lerp(peach, .5 * smooth(-.2, .8, noise(x * 3, y * 3, z * 3))).lerp(red, m); }, { rough: .75, fuzz: .15 });
    put(roof(s, 2, 14, null), 0x8a4a35, { rough: .9 }); put(roof(s, 2, 14, () => [-.09]), 0x6f3a2c, { rough: .9 });
    const edge = (z, off, n = 12) => Array.from({ length: n + 1 }, (_, k) => { const v = k / n, p = line.getPointAt(v), t = line.getTangentAt(v); return [s * (p.x - t.y * off), p.y + t.x * off, z * Z(v)]; });
    icing(edge(1.01, .05), .115, ice, { seg: 30, rate: 2.1 }); icing(edge(1.0, -.09), .075, s < 0 ? 0xa9623e : 0xb4693f, { seg: 16, lump: .1, ring: 6 }); icing(edge(-1.01, .03), .11, ice, { seg: 18, ring: 6 });
    // Thick rolled icing at the eaves, with drops
    icing(Array.from({ length: 9 }, (_, k) => [s * (1.60 + .03 * sin(k * 2)), 1.17 + .03 * sin(k * 2.7), lerp(-1.26, 1.26, k / 8)]), .135, ice, { seg: 30, rate: 1.3, lump: .26 });
    for (let k = 0; k < 8; k++) put(new THREE.SphereGeometry(.075, 7, 5).scale(1, 1.1 + (k * 5 % 4) * .35, 1), ice, { rough: .7, at: [s * 1.62, 1.05, -1.1 + k * .315] });
    [[.28, .7, 0xff5a6e], [.62, .82, 0xffa13d], [.9, .84, 0xffa13d], [.45, .2, 0xff8fb0], [.8, .25, 0x8fd4ff]].forEach(([v, u, c]) => { const p = line.getPointAt(v), t = line.getTangentAt(v), z = lerp(-Z(v), Z(v), u); ball(.085, c, [s * (p.x - t.y * .19), p.y + t.x * .19 + sag(v, z), z]); });

    // Side wall, bright as if lit from within: creamy pillars, tall windows with white frames, red sweets
    box(.05, 1.18, 1.86, 0xe2924a, { glow: .22, at: [s * 1.0, .59, 0] });
    for (const z of [-.90, -.30, .30, .90]) { put(new THREE.CylinderGeometry(.07, .085, 1.0, 8), 0xffd879, { glow: .2, at: [s * 1.06, .56, z] }); ball(.105, 0xffc93f, [s * 1.07, 1.08, z], { glow: .2 }); ball(.10, 0xffe9b8, [s * 1.07, .08, z]); }
    for (const z of [-.6, 0, .6]) { slab(arch(.155, .74), .05, 0xfff1dc, { glow: .15, rot: [0, s * PI / 2, 0], at: [s * 1.015, .24, z] }); slab(arch(.095, .60), .07, z ? 0xffc45a : 0xbfe4ff, { glow: z ? .8 : .35, rot: [0, s * PI / 2, 0], at: [s * 1.015, .30, z] }); ball(.055, 0xf0506a, [s * 1.07, 1.08, z]); ball(.05, S[(z * 5 + 9) % 6 | 0], [s * 1.07, .14, z]); }
  }
  // Body: a gable that follows the roof
  const G = [[-1, 0], [1, 0], [1, 1.45]]; for (const v of [.52, .38, .24, .1, 0]) { const p = line.getPointAt(v); G.push([p.x, p.y - .12]); } for (const v of [.1, .24, .38, .52]) { const p = line.getPointAt(v); G.push([-p.x, p.y - .12]); } G.push([-1, 1.45]);
  slab(new THREE.Shape(G.map((p) => new THREE.Vector2(...p))), 1.9, 0x7c3a48, { at: [0, 0, -.95] }); box(2.02, 1.16, .03, 0x8d4a3c, { at: [0, .58, .955] });
  // Sweets pressed into the front, icing curls and dots above
  for (let i = 0; i < 74; i++) { const x = -.93 + (i * .618 % 1) * 1.86, y = .08 + (i * .7549 % 1) * 1.0; if (abs(x) < .43 && y < 1.02) continue; put(new THREE.SphereGeometry(.045 + .02 * (i % 3), 6, 4).scale(1, 1, .5), S[i % 6], { rough: .6, at: [x, y, .975] }); }
  for (let i = 0; i < 44; i++) { const y = 1.36 + (i * .618 % 1) * 1.25, w = .86 - (y - 1.36) * .56, x = w * ((i * .7549 % 1) * 2 - 1); if (abs(x) < .30 && y < 2.24) continue; put(new THREE.SphereGeometry(.028 + .014 * (i % 3), 6, 4).scale(1, 1, .5), [0xe9c4e8, 0x8f86ff, 0xff8fa8, 0xffb36a][i % 4], { rough: .6, at: [x, y, .96] }); }
  const curl = (x, y, r, s, c = 0xe4bfdc) => icing(Array.from({ length: 9 }, (_, k) => { const a = k * .75, q = r * (1 - k * .095); return [x + s * q * cos(a), y + q * sin(a), .975]; }), .026, c, { seg: 16, lump: .1, ring: 4 });
  curl(-.17, 2.42, .13, 1); curl(.17, 2.42, .13, -1); curl(-.52, 1.72, .11, -1, 0xb9a2ff); curl(.52, 1.72, .11, 1, 0xb9a2ff); curl(-.4, 2.02, .08, 1); curl(.4, 2.02, .08, -1);
  // Little dark opening under the ridge, framed with icing
  slab(new THREE.Shape([[-.17, 0], [.17, 0], [0, .40]].map((p) => new THREE.Vector2(...p))), .03, 0x2c1a2c, { at: [0, 2.74, .95] }); icing([[-.27, 2.70, .99], [0, 2.73, 1.0], [.27, 2.70, .99]], .055, ice, { seg: 12 }); icing([[-.21, 2.72, .98], [-.1, 2.98, .98], [0, 3.22, .98]], .04, ice, { seg: 9, ring: 5 }); icing([[.21, 2.72, .98], [.1, 2.98, .98], [0, 3.22, .98]], .04, ice, { seg: 9, ring: 5 });
  // Attic window with four amber panes
  slab(arch(.29, .74), .05, 0x5b2a24, { at: [0, 1.44, .95] }); slab(arch(.225, .62), .07, 0xffa825, { glow: 1.0, at: [0, 1.50, .95] }); box(.035, .62, .04, 0x6e3420, { at: [0, 1.81, 1.03] }); box(.45, .035, .04, 0x6e3420, { at: [0, 1.80, 1.03] });
  // Wavy icing between the floors, lilac with violet drops
  icing(Array.from({ length: 15 }, (_, k) => [-1.02 + k * .1457, 1.23 + .035 * sin(k * 1.9), 1.0]), .075, 0xf0dcf2, { seg: 40, rate: 1.1 }); for (let i = 0; i < 13; i++) put(new THREE.SphereGeometry(.062, 7, 5).scale(1, 1 + (i * 7 % 3) * .4, .8), i % 3 ? 0xf0dcf2 : 0x8878f0, { rough: .6, at: [-.96 + i * .16, 1.14 - .015 * (i * 7 % 3), 1.0] });
  // Door: orange planks, red frame, thick teal arch
  slab(arch(.44, 1.16), .06, 0x5fa8a2, { at: [0, 0, .95] }); slab(arch(.32, 1.0), .09, 0xc43246, { at: [0, 0, .95] }); slab(arch(.25, .90), .115, 0xe8841f, { glow: .22, at: [0, 0, .95] }); for (const x of [-.12, 0, .12]) box(.014, .74, .02, 0xa8540f, { at: [x, .39, 1.066] }); ball(.035, 0xffe28a, [.17, .42, 1.09]);
  for (let i = 0; i < 13; i++) { const t = i / 12, x = t < .3 ? -.38 : t > .7 ? .38 : -.38 * cos((t - .3) / .4 * PI), y = t < .3 ? .06 + t / .3 * .64 : t > .7 ? .06 + (1 - t) / .3 * .64 : .72 + .38 * sin((t - .3) / .4 * PI); ball(.034, i % 2 ? 0xbfe9e2 : 0x8fcfc8, [x, y, 1.02]); }
  // Yellow lamp posts, and a climbing plant on the left
  for (const x of [.60, -.72]) { put(new THREE.CylinderGeometry(.03, .035, x > 0 ? 1.06 : .8, 7), 0xf2c04a, { at: [x, x > 0 ? .53 : .4, 1.06] }); ball(.085, 0xffcf3a, [x, x > 0 ? 1.12 : .86, 1.06], { glow: .7 }); }
  for (let i = 0; i < 16; i++) put(new THREE.SphereGeometry(.075 + .03 * (i % 3), 6, 4), i % 5 === 4 ? 0xffc34a : i % 2 ? 0x6f8a3a : 0x8a9a3e, { fuzz: .2, at: [-.72 + .11 * sin(i * 2.4), .06 + i * .043, 1.05 + .05 * cos(i * 3.1)] });
  // The big soft curl on top, with blue and pink sugar pearls beside it
  put(new THREE.SphereGeometry(.17, 10, 7), ice, { rough: .7, at: [0, 3.60, 1.02] }); put(new THREE.SphereGeometry(.13, 10, 7), 0xffd9b8, { rough: .7, at: [.01, 3.76, 1.02] });
  icing(Array.from({ length: 13 }, (_, k) => { const a = -1.9 + k * .62, r = .235 * (1 - k * .066); return [.04 + r * cos(a), 4.06 + r * sin(a), 1.02 + k * .006]; }), .115, (x, y, z, k) => k.set(0xfff3e4).lerp(col(0xffa77c), .75 * smooth(.2, .9, sin(Math.atan2(y - 4.06, x - .04) * 5 + hypot(x, y - 4.06) * 16))), { seg: 36, lump: .07, ring: 8 });
  [[-.17, 3.70, 0x59c8ff, .075], [-.15, 3.90, 0x6f9bff, .06], [-.22, 3.56, 0x59c8ff, .085], [-.20, 4.20, 0xffa6cf, .06], [-.13, 4.30, 0xffc2dd, .045]].forEach(([x, y, c, r]) => ball(r, c, [x, y, 1.06], { glow: .35 }));
  // Crooked chimney: violet foot, teal pot and a twisted dark branch with fairy lights
  const C = [.50, -.38]; put(bend(new THREE.CylinderGeometry(.27, .33, .85, 9, 4), (v) => { const k = 1 + .09 * sin(v.y * 14 + v.x * 6); v.x *= k; v.z *= k; }), 0x3f2850, { rough: .8, at: [C[0], 3.02, C[1]] }); put(new THREE.CylinderGeometry(.33, .30, .11, 9), 0x2b1b3c, { at: [C[0], 3.46, C[1]] }); put(new THREE.CylinderGeometry(.12, .17, .42, 8), 0x3f8f90, { at: [C[0] + .02, 3.70, C[1]] });
  out.push(branch([[C[0] + .02, 3.85, C[1]], [C[0] - .07, 4.15, C[1] + .02], [C[0] + .03, 4.42, C[1]], [C[0] + .20, 4.56, C[1]], [C[0] + .26, 4.80, C[1]], [C[0] + .16, 4.98, C[1]]], .10, .035, 14, 0x1f1626));
  for (const [x, y, dx, dy] of [[-.05, 4.2, -.16, .14], [.05, 4.4, -.10, .2], [.2, 4.55, .17, .02], [.25, 4.8, .15, .12]]) out.push(branch([[C[0] + x, y, C[1]], [C[0] + x + dx * .6, y + dy * .3, C[1]], [C[0] + x + dx, y + dy, C[1]]], .04, .012, 5, 0x1f1626));
  for (let i = 0; i < 11; i++) ball(.045 + .015 * (i % 2), [0xffc6dc, 0xfff0c4, 0xc4e4ff][i % 3], [C[0] + .15 * sin(i * 1.9) + .012 * i, 3.62 + i * .115, C[1] + .15 * cos(i * 1.9)], { glow: LAMP + i % 2 });
  // Lean-to on the left: dark red boards, striped posts, a thick straw roof with a red cap
  box(.92, .86, 1.15, 0x6e2438, { at: [-1.46, .43, -.12] }); for (let i = 0; i < 5; i++) box(.02, .8, .02, 0x4c1828, { at: [-1.84 + i * .19, .42, .465] });
  for (const x of [-1.86, -1.46, -1.08]) out.push(cane(.05, .8, { at: [x, .44, .50] }));
  put(bend(new THREE.BoxGeometry(1.20, .17, 1.5, 12, 2, 12), (v) => { v.y += -.10 * (v.x / .6) ** 2 + .04 * sin(v.z * 21) * smooth(-.1, .1, v.y) - .05 * smooth(.45, .75, abs(v.z)); }), (x, y, z, k) => k.set(0xe0b27c).lerp(col(0xb98050), .5 + .5 * noise(x * 6, y * 6, z * 17)), { rough: .95, rot: [0, 0, .27], at: [-1.48, .99, -.1] });
  icing([[-1.0, 1.24, .35], [-1.2, 1.20, .2], [-1.45, 1.13, .3], [-1.62, 1.08, .1]], .10, 0xe2405a, { seg: 14 }); icing([[-1.02, 1.25, -.3], [-1.3, 1.18, -.4], [-1.55, 1.11, -.3]], .09, 0xff7f96, { seg: 12 }); icing([[-1.7, 1.03, .45], [-1.5, 1.10, .52], [-1.25, 1.18, .5]], .08, 0xe2405a, { seg: 10 });
  // Steps, and flowers all the way round
  for (const [x, z, r] of [[0, 1.30, .50], [.04, 1.68, .40], [-.06, 2.0, .28]]) put(new THREE.SphereGeometry(1, 14, 6).scale(r, .06, r * .42), 0xf3dfe4, { rough: .8, at: [x, .03, z] });
  for (let i = 0; i < 92; i++) { const a = i * 2.39996, e = 1 + .30 * hash(i, 3), x = cos(a) * 1.62 * e, z = sin(a) * 1.42 * e; if (z > .85 && abs(x) < .52) continue; ball(.055 + .055 * hash(i, 7), [0xff6f94, 0xff9ab8, 0xff5a6e, 0xffa24a, 0xffc7da, 0xe58bff][i % 6], [x - (x < -.6 ? .55 : 0), .05 + .16 * hash(i, 9), z], { fuzz: .2 }); }
  return merge(out);
}
/** Candy cane bar along Y. */
export const cane = (r, l, o) => part(new THREE.CapsuleGeometry(r, l, 5, 18, Math.ceil(l / r * 1.5)), 0xe8304a, { rough: .25, phase: (x, y, z) => Math.atan2(z, x) + y / r, ...o });

/** Rounded box, for biscuits and wafers. */
export function biscuit(w, h, l, c, icing) {
  const g = (W, H, L, r, color, o) => { const b = new THREE.BoxGeometry(W, H, L, 10, 4, 10); return part(bend(b, (v) => { const q = new THREE.Vector3(max(-W / 2 + r, Math.min(W / 2 - r, v.x)), max(-H / 2 + r, Math.min(H / 2 - r, v.y)), max(-L / 2 + r, Math.min(L / 2 - r, v.z))), d = v.clone().sub(q); if (d.lengthSq() > 1e-9) v.copy(q).add(d.setLength(r)); }), color, o); };
  const out = [g(w, h, l, Math.min(.12, h * .4), c, { rough: .8 })];
  if (icing) { out.push(g(w * .93, .1, l * .93, .045, icing, { rough: .35, glitter: .4, at: [0, h / 2 - .045, 0] })); const S = [0xff4f79, 0x4fc3ff, 0xffd23f, 0x7fdc6a, 0xb070ff]; for (let i = 0; i < 22; i++) out.push(part(new THREE.CapsuleGeometry(.022, .08, 3, 6), S[i % 5], { rough: .3, at: [(rnd() - .5) * w * .82, h / 2 + .008, (rnd() - .5) * l * .82], rot: [PI / 2, 0, rnd() * 6] })); }
  return merge(out);
}
/** A jelly friend to jump on, .52 wide each way and .32 high, flat on top: the body with its eyes, and the mouth apart so that it can open. It looks towards +z. */
export function jelly(c) {
  const A = col(c), B = A.clone().multiplyScalar(.55), lite = A.clone().lerp(col(0xffffff), .45), out = [];
  out.push(part(lathe([[0, .32], [.26, .318], [.40, .295], [.475, .235], [.515, .14], [.52, .05], [.49, 0]], 32), (x, y, z, k) => k.copy(B).lerp(A, smooth(-.02, .2, y)).lerp(lite, .6 * smooth(.2, .33, y)), { rough: .55, glitter: .25, glow: .06 }));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .33 * sqrt((i + .5) / 9); out.push(part(new THREE.SphereGeometry(.026, 6, 4).scale(1, .5, 1), 0xfff3ea, { at: [cos(a) * q, .316, sin(a) * q - .05] })); }
  for (const s of [-1, 1]) out.push(part(new THREE.SphereGeometry(.105, 14, 10), 0xfffaf2, { rough: .5, at: [s * .155, .275, .385] }), part(new THREE.SphereGeometry(.058, 10, 8), 0x2a1626, { rough: .3, at: [s * .145, .29, .452] }), part(new THREE.SphereGeometry(.018, 6, 5), 0xffffff, { glow: .6, at: [s * .145 + .022, .322, .498] }), part(new THREE.SphereGeometry(.055, 8, 6).scale(1, .6, .5), 0xff8fb0, { at: [s * .30, .13, .425], rot: [0, s * .6, 0] }));
  out.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -.5, 0, .5, 1].map((t) => new THREE.Vector3(t * .115, .125 + .05 * t * t, .528 - .03 * t * t))), 12, .013, 6), 0x3a1024, { rough: .6 })); // a smile while it is quiet
  return merge(out);
}
export const mouth = () => merge([part(new THREE.SphereGeometry(.085, 14, 8).scale(1.25, 1, .35), 0x3a1024), part(new THREE.SphereGeometry(.05, 10, 6).scale(1.2, .7, .4), 0xff6f8f, { at: [0, -.035, .018] })]);
export function macaron(r, c) {
  const half = [[0, .0], [r * .8, -.005], [r * .95, -.06], [r, -.17], [r * .98, -.24]], shell = (o) => part(lathe(half, 44), c, { rough: .7, fuzz: .15, ...o });
  const foot = (y) => part(bend(new THREE.TorusGeometry(r * .96, .06, 8, 70).rotateX(PI / 2), (v) => { v.y += .02 * sin(Math.atan2(v.z, v.x) * 37); }), c, { at: [0, y, 0] });
  return merge([shell(), foot(-.26), part(new THREE.CylinderGeometry(r * .93, r * .93, .22, 44), 0xfff0e0, { at: [0, -.38, 0] }), foot(-.5), shell({ at: [0, -.76, 0], rot: [PI, 0, 0] })]);
}

// ---------------------------------------------------------------- meadow

/** A thick, soft carpet of short blades, painted from the dark bottom up to the bright tips. */
let mown = 0; const LAWN = 23;
const greens = new THREE.CanvasTexture(document.createElement('canvas')); greens.wrapS = greens.wrapT = THREE.RepeatWrapping; greens.colorSpace = THREE.SRGBColorSpace; greens.anisotropy = 8;
export function paintLawn() { // painted once, always the same, by the first world that needs it; the chance goes on from there in either case
  if (mown) { seed = mown; return; } seed = LAWN;
  const Z = 1024, c = greens.image; c.width = c.height = Z; const g = c.getContext('2d'); g.fillStyle = '#4c6a2a'; g.fillRect(0, 0, Z, Z); g.lineCap = 'round';
  const wrap = (x, y, r, f) => { for (const a of [-Z, 0, Z]) for (const b of [-Z, 0, Z]) if (x + a > -r && x + a < Z + r && y + b > -r && y + b < Z + r) f(x + a, y + b); };
  const blob = (n, r0, r1, cs, al) => { for (let i = 0; i < n; i++) { const x = rnd() * Z, y = rnd() * Z, r = lerp(r0, r1, rnd()), k = cs[i % cs.length]; wrap(x, y, r, (X, Y) => { const q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgba(${k},${al})`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2); }); } };
  for (const [n, len, w, cs] of [[9000, 15, 3, ['#3f5a22', '#587a30', '#4a6828']], [13000, 13, 2.4, ['#668a38', '#74983f', '#5b7d31']], [13000, 11, 1.8, ['#84a64a', '#92b055', '#789b42']], [6000, 9, 1.3, ['#a9c169', '#b9cc7c', '#9ab75a']]]) for (const k of cs) {
    g.strokeStyle = k; g.lineWidth = w; g.beginPath();
    for (let i = 0; i < n / 3; i++) { const x = rnd() * Z, y = rnd() * Z, t = PI / 2 + .7 * sin(x / Z * TAU * 2 + 2 * sin(y / Z * TAU)) + (rnd() - .5) * 1.5, l = len * (.6 + rnd() * .7); wrap(x, y, 18, (X, Y) => { g.moveTo(X, Y); g.lineTo(X + cos(t) * l, Y + sin(t) * l); }); } g.stroke();
  }
  blob(34, 50, 130, ['190,205,110', '40,72,24', '150,185,80', '52,84,28'], .24); blob(5, 12, 26, ['122,78,48'], .55);
  greens.needsUpdate = true; mown = seed;
}
/** Large soft light and dark patches, and the pale bloom of a lawn seen along the blades. */
const SOFT = { head: '', vertex: '', color: 'diffuseColor.rgb*=1.+.13*sin(vW.x*1.7+1.6*sin(vW.z*1.3))*sin(vW.z*2.1+1.2*sin(vW.x*.9));', emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,1.,.8)*pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),3.)*.16;' };
export const turf = patch(new THREE.MeshStandardMaterial({ map: greens, bumpMap: greens, bumpScale: 1.2, color: new THREE.Color(1.22, 1.42, 1.1), roughness: 1 }), SOFT), turfFade = patch(turf.clone(), SOFT, true);
/** Turf that runs out into bare ground of the colour `c`: the attribute `fade` is 1 in the lawn and 0 where it has ended. The light tips of the painted blades reach furthest. */
export function fringe(c) {
  const m = turf.clone(); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; const k = col(c), f = (v) => v.toFixed(4);
  return patch(m, { ...SOFT, head: 'attribute float fade;varying float vF;', vertex: 'vF=fade;', color: `${SOFT.color} float tip=clamp(dot(diffuseColor.rgb,vec3(.4,.8,.1))*2.2,0.,1.);diffuseColor.rgb=mix(vec3(${f(k.r)},${f(k.g)},${f(k.b)}),diffuseColor.rgb,smoothstep(.03,.85,vF));diffuseColor.a=smoothstep(.04,.80,vF+.40*(tip-.45)*(1.-vF))*smoothstep(0.,.12,vF);` });
}
/** Grassy top with a soft, shaggy lip. y = 0 is the walking surface. */
export function meadow(r) {
  const g = bend(new THREE.LatheGeometry([[0, 0], [r * .5, 0], [r * .8, 0], [r - .16, 0], [r - .03, -.05], [r + .05, -.18], [r + .05, -.36], [r - .08, -.55]].reverse().map((q) => new THREE.Vector2(...q)), 84), (v) => { const a = Math.atan2(v.z, v.x), k = smooth(-.1, -.5, v.y); v.y -= k * (.16 + .16 * sin(a * 9) + .13 * sin(a * 23 + 1)); });
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), e = hypot(p.getX(i), p.getZ(i)) - p.getY(i) * 1.2; uv.setXY(i, cos(a) * e / 3.4, sin(a) * e / 3.4); }
  return g;
}
/** Earth and rock below an island: a bank standing in the valley, or a hanging cone. */
export function earth(r, depth, hang) {
  const o = rnd() * 40, rows = hang ? 18 : 10, g = new THREE.CylinderGeometry(1, 1, 1, 46, rows, false).translate(0, -.5, 0), A = col(0x96626a), B = col(0x5e3b58), C = col(0xc4918f), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), t = -p.getY(i), a = Math.atan2(z, x), cx = cos(a), cz = sin(a), step = floor(t * 5 + .8 * noise(cx * 1.5 + o, 0, cz * 1.5)) / 5;
    const k = hypot(x, z) > .5 ? (hang ? r * (.98 * (1 - lerp(t, step, .45)) ** 1.05 + .01) : r * (lerp(.95, 1.08, t * t) - .10 * sin(t * PI))) * (1 + (hang ? .34 : .16) * noise(cx * 2.4 + o, t * 5, cz * 2.4) * smooth(-.05, .25, t) + .20 * (.35 - abs(noise(cx * 3.5, t * 7 + o, cz * 3.5))) * smooth(0, .12, t) + .07 * noise(cx * 9, t * 16 + o, cz * 9)) : 0;
    p.setXYZ(i, cx * k + (hang ? t * t * r * .16 * sin(o) : 0), -.3 - t * depth, cz * k + (hang ? t * t * r * .16 * cos(o) : 0));
  }
  return part(g, (x, y, z, k) => { const m = noise(x * 1.3, y * 1.8, z * 1.3); k.copy(A).lerp(B, smooth(-.4, .6, m - (y / depth + .5) * .7)).lerp(C, smooth(.35, .7, noise(x * 2, y * 5, z * 2 + 9)) * .6); }, { rough: .95 });
}
/** A flat piece of cliff, like the rock below the islands: `edge(a)` is the outline of its level top at height h, the foot stands on y = 0. `foot`: something heavy of that radius stands on it. */
export function cliff(edge, h, foot = 0, n = 80) {
  const o = 7.3, A = col(0x96626a), B = col(0x5e3b58), D = col(0xc4918f), P = [], I = [], rows = [[0, 0], [.34, 0], [.60, 0], [.82, 0], [.975, 0], ...Array.from({ length: 11 }, (_, i) => [1, i / 10])];
  rows.forEach(([q, t], j) => { for (let i = 0; i < n; i++) {
    const a = i / n * TAU, cx = cos(a), cz = sin(a), ledge = floor(t * 3.2 + .9 * noise(cx * 1.8 + o, 2, cz * 1.8)) / 3.2, crack = max(0, .22 - abs(noise(cx * 3.6 + o, t * .8, cz * 3.6))) / .22;
    const k = j < 5 ? q : 1 + .10 * lerp(t, ledge, .75) + smooth(0, .22, t) * (.085 * noise(cx * 2.6 + o, t * 2.2, cz * 2.6) + .045 * noise(cx * 7, t * 6 + o, cz * 7) - .075 * crack) - .015 * smooth(.12, 0, t);
    P.push(cx * edge(a) * k, j < 5 ? h - (j === 4 ? .004 : 0) : h * (1 - t) - (t ? .02 + .02 * noise(cx * 5, t * 4, cz * 5 + o) * (1 - t) : .02) - .04 * (t === 1), cz * edge(a) * k); } });
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) { const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n; if (j > 1) I.push(a, b, b + n); I.push(a, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals();
  return part(g, (x, y, z, k) => { const r = hypot(x, z), top = smooth(h - .06, h - .01, y); k.copy(A).lerp(B, smooth(-.4, .6, noise(x * 1.9, y * 3, z * 1.9) + .55 - y / h * .8)).lerp(D, smooth(.25, .65, noise(x * 2.4, y * 7, z * 2.4 + 9)) * .6 * (1 - top) + top * (.42 + .34 * noise(x * 1.7, 3, z * 1.7))); k.multiplyScalar((1 - .42 * smooth(foot + .22, foot - .06, r) * top * (foot ? 1 : 0)) * (1 - .30 * smooth(.16, 0, y))); }, { rough: .95 });
}
const wind = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), {
  dance: DANCE('clamp(transformed.y,0.,1.5)*1.6', OWN),
  vertex: 'vec3 ip=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float w=sin(uTime*1.7+ip.x*.8+ip.z*.6)*.10;transformed.x+=w*position.y*9.*position.y;', head: '',
  emissive: 'normal=normalize(vNormal);', // blades are lit like the lawn, whichever side is seen
});
const tuft = (() => {
  const P = [], C = [], N = [], I = []; const lo = col(0x6f9440), hi = col(0xaec56c);
  for (let i = 0; i < 8; i++) { const a = i * 2.4, r = .02 + .12 * sqrt(i / 8), h = .028 + .026 * hash(i, 3), x = cos(a) * r, z = sin(a) * r, b = a + 1.3, w = .0075, n = P.length / 3; P.push(x - cos(b) * w, -.02, z - sin(b) * w, x + cos(b) * w, -.02, z + sin(b) * w, x + cos(a) * .022, h, z + sin(a) * .022 - .012); C.push(lo.r, lo.g, lo.b, lo.r, lo.g, lo.b, hi.r, hi.g, hi.b); for (let k = 0; k < 3; k++) N.push(0, 1, 0); I.push(n, n + 1, n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
})();
const lawns = [], herds = [];
/** Blades stand in random order, so drawing only the first part of them thins the lawn evenly. */
const thin = (m, x, z, r) => { lawns.push({ m, n: m.count, x, z, r }); return m; };
const V = new THREE.Matrix4(), frustum = new THREE.Frustum(), ball = new THREE.Sphere(), looked = new THREE.Quaternion(), stood = new THREE.Vector3(); let tick = 0;
/** Called for every frame: thins grass by distance and leaves out valley props that are behind the camera. */
export function economise(camera, share = 1) {
  const c = camera.position; for (const L of lawns) L.m.count = Math.ceil(L.n * share * lerp(1, .12, smooth(7, 38, hypot(c.x - L.x, c.z - L.z) - L.r)));
  if (tick++ % 4 && Math.abs(looked.dot(camera.quaternion)) > .99999 && stood.distanceToSquared(c) < .09) return; looked.copy(camera.quaternion); stood.copy(c); /* at once when he looks round, or they would come late into the picture */ camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(V.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const h of herds) {
    let n = 0, same = true; for (let i = 0; i < h.n; i++) { ball.center.fromArray(h.at, i * 4); ball.radius = h.at[i * 4 + 3] + 1.5; if (!frustum.intersectsSphere(ball)) continue; if (h.shown[n] !== i) { h.shown[n] = i; same = false; } n++; }
    if (same && n === h.m.count) continue; h.m.count = n; h.m.visible = n > 0; const M = h.m.instanceMatrix, C = h.m.instanceColor;
    for (let k = 0; k < n; k++) { const i = h.shown[k]; for (let q = 0; q < 16; q++) M.array[k * 16 + q] = h.all[i * 16 + q]; if (C) for (let q = 0; q < 3; q++) C.array[k * 3 + q] = h.tint[i * 3 + q]; }
    M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); M.needsUpdate = true; if (C) { C.clearUpdateRanges(); C.addUpdateRange(0, n * 3); C.needsUpdate = true; }
  }
}
/** Hands a finished set of valley props over to economise(). */
export function herd(m) {
  const n = m.count, at = new Float32Array(n * 4), s = new THREE.Vector3(); if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
  for (let i = 0; i < n; i++) { m.getMatrixAt(i, V); ball.copy(m.geometry.boundingSphere).applyMatrix4(V); ball.center.toArray(at, i * 4); at[i * 4 + 3] = ball.radius; }
  m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); herds.push({ m, n, at, all: m.instanceMatrix.array.slice(), tint: m.instanceColor?.array.slice(), shown: new Int32Array(n).fill(-1) }); return m;
}
export function grass(x, y, z, r, open = null) {
  const n = Math.round(PI * r * r * (z > -20 ? 36 : 22)), m = new THREE.InstancedMesh(tuft, wind, n), c = new THREE.Color();
  let k0 = 0; for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = sqrt(rnd()) * (r + .02); O.position.set(x + cos(a) * q, y - max(0, q - r + .16) * .4, z + sin(a) * q); O.rotation.set(0, rnd() * TAU, 0); O.scale.setScalar(open?.(O.position.x, O.position.z) ? 0 : .65 + rnd() * .65); O.updateMatrix(); const k = .86 + .24 * noise(O.position.x * .7, O.position.z * .7) * .6 + rnd() * .16; if (O.scale.x) { m.setMatrixAt(k0, O.matrix); m.setColorAt(k0++, c.setRGB(k * 1.12, k * 1.28, k)); } } m.count = k0;
  m.receiveShadow = true; m.computeBoundingSphere(); return thin(m, x, z, r);
}
/** Longer grass: an arching tuft, and a lower plant with broad leaves. */
const bushes = [[16, .24, .46, .027, .75], [9, .15, .24, .062, 1.05]].map(([n, h0, h1, w, bow], kind) => {
  const P = [], C = [], N = [], I = [], lo = col(kind ? 0x2f5a26 : 0x3a6228), hi = col(kind ? 0x7fbf4a : 0xc6dc78), k = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, h = lerp(h0, h1, hash(i, 5)), out = h * bow * (.35 + .75 * hash(i, 8)), r = .07 * sqrt(i / n), b = P.length / 3, sx = -sin(a), sz = cos(a);
    for (let j = 0; j <= 3; j++) { const t = j / 3, q = r + out * t * t, y = h * (t - .28 * t * t * (out / h)), e = j === 3 ? 0 : w * (kind ? .35 + 1.5 * t * (1 - t) * 2 : 1 - t * .55); k.copy(lo).lerp(hi, t ** .8 * (.75 + .25 * hash(i, 2))); for (const s of j === 3 ? [0] : [-1, 1]) { P.push(cos(a) * q + sx * e * s, y - .015, sin(a) * q + sz * e * s); C.push(k.r, k.g, k.b); N.push(cos(a) * .35, .94, sin(a) * .35); } }
    for (let j = 0; j < 2; j++) { const m = b + j * 2; I.push(m, m + 1, m + 2, m + 1, m + 3, m + 2); } I.push(b + 4, b + 5, b + 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
});
/** Blades at chosen places: [x, y, z, size, turn, colour]. `kind`: 0 short, 1 an arching tuft, 2 broad leaves. */
export function sown(kind, list) {
  const m = new THREE.InstancedMesh([tuft, ...bushes][kind], wind, list.length); list.forEach(([x, y, z, s, turn, c], i) => { O.position.set(x, y, z); O.rotation.set(0, turn, 0); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, c); });
  m.receiveShadow = true; m.computeBoundingSphere(); return m;
}
/** Groups of longer grass; every group has its own height. `ok(x, z)` tells where it may grow. */
export function tallGrass(x, y, z, r, ok) {
  const spots = [[], []]; for (let i = 0; i < r * r * 1.5; i++) {
    const a = rnd() * TAU, q = sqrt(rnd()) * (r - .15), X = x + cos(a) * q, Z = z + sin(a) * q, tall = .6 + 1.2 * rnd() ** 1.5, n = 2 + floor(rnd() * 6), kind = rnd() < .3 ? 1 : 0;
    for (let j = 0; j < n; j++) { const b = rnd() * TAU, d = .34 * sqrt(rnd()) * (kind ? 1.3 : 1), u = X + cos(b) * d, v = Z + sin(b) * d; if (hypot(u - x, v - z) < r - .08 && ok(u, v)) spots[kind].push([u, v, tall * (.7 + .5 * rnd()) * (1 - d * .8)]); }
  }
  for (const L of spots) for (let i = L.length - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  return spots.map((L, kind) => { const m = new THREE.InstancedMesh(bushes[kind], wind, max(1, L.length)), c = new THREE.Color(); m.count = L.length; L.forEach(([u, v, s], i) => { O.position.set(u, y, v); O.rotation.set(0, rnd() * TAU, 0); O.scale.set(s * .9 + .15, s, s * .9 + .15); O.updateMatrix(); m.setMatrixAt(i, O.matrix); const k = .82 + rnd() * .3; m.setColorAt(i, c.setRGB(k * (1.02 + rnd() * .2), k * 1.25, k * .95)); }); m.receiveShadow = true; m.computeBoundingSphere(); return thin(m, x, z, r); }).filter((m) => m.count);
}
export const wildGrass = (n) => { const m = scatter(bushes[0], n, 1.6, 4.2, 0, wind); for (let i = 0, c = new THREE.Color(); i < m.count; i++) { const k = .7 + rnd() * .3; m.setColorAt(i, c.setRGB(k, k, k)); } return herd(m); };
/** One open flower lying in the meadow, .17 in radius: broad petals that nearly touch, and a big seeded centre. */
export function flower(color, petals = 5, tilt = .6) {
  const n = petals * 8, P = [], I = [], A = col(color), D = A.clone().multiplyScalar(.62), R = [0, .3, .68, 1];
  for (const q of R) for (let i = 0; i < n; i++) { const a = i / n * TAU, e = abs(cos(a * petals / 2)), r = .172 * q * lerp(1, .60 + .40 * e ** .45, q), y = .018 + .035 * q * (1 - .5 * q) - .012 * (1 - e) * q + .006 * sin(a * petals * 3) * q; P.push(cos(a) * r, y, sin(a) * r); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; if (k) I.push(a, b, a + n); I.push(b, b + n, a + n); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); const N = q.attributes.normal; if (N.getY(n * 2) < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; q.setIndex(I); q.computeVertexNormals(); }
  const head = [part(q, (x, y, z, k) => { const t = Math.atan2(z, x); k.copy(D).lerp(A, smooth(.02, .09, hypot(x, z)) * (.86 + .14 * cos(t * petals * 4))); }, { rough: .85, at: [0, .10, 0], glow: .12 }), part(bend(new THREE.SphereGeometry(.042, 9, 6), (v) => { v.y *= .75; }), color === 0xffb52e ? 0xe8641e : 0xffb21e, { at: [0, .125, 0] })];
  for (const g of head) g.translate(0, -.1, 0).rotateX(tilt).translate(0, .115, 0);
  return merge([...head, part(new THREE.CylinderGeometry(.008, .01, .13, 4), 0x4c8a2c, { at: [0, .05, 0] })]);
}

// ---------------------------------------------------------------- valley, sky and everything that floats

const RIVER = 'float river(float z){return -8.5+7.*sin(z*.095+.9)+3.*sin(z*.21);} float river2(float z){return 30.+8.*sin(z*.07+2.);}';
const river = (z) => -8.5 + 7 * sin(z * .095 + .9) + 3 * sin(z * .21), river2 = (z) => 30 + 8 * sin(z * .07 + 2);
export function ground(x, z) {
  const d = hypot(x - 4, (z + 27) / 1.35), far = smooth(24, 62, d), w = Math.min(abs(x - river(z)), abs(x - river2(z)));
  return lerp(-6.6, -2.2, far) + (noise(x * .06, z * .06) * lerp(.7, 5.5, far) + noise(x * .17 + 9, z * .17) * lerp(.35, 1.2, far)) * smooth(3, 10, w) - (1 - smooth(3.2, 5.5, w)) * .9 * (1 - far * .3);
}
export function valley() {
  const g = new THREE.PlaneGeometry(280, 280, 150, 150).rotateX(-PI / 2).translate(4, 0, -27), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { p.setY(i, ground(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); } g.computeVertexNormals();
  const m = patch(new THREE.MeshStandardMaterial({ map: greens, color: new THREE.Color(1.15, 1.3, 1.05), roughness: 1 }), {
    head: 'varying float vR;varying vec3 vRb;', vertex: 'vR=0.;vRb=vec3(0.);',
    color: `float ra=vW.x-river(vW.z),rb=vW.x-river2(vW.z);float q=abs(ra)<abs(rb)?ra:rb;float wv=sin(vW.z*.42+uTime*.7+sin(vW.x*.5+uTime*.2)*1.2)*.55+sin(vW.z*1.1-uTime*.9+vW.x*.7)*.16;
      float u=clamp((q+wv)/3.7*.5+.5,0.,1.);float wet=1.-smoothstep(3.3,3.75,abs(q+wv*.4));
      vec3 rain=clamp(abs(mod(u*5.1+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);rain=mix(rain,vec3(.95,.93,1.),.22)*(.82+.2*sin(q*5.+wv*6.+vW.z*.5));
      float bank=smoothstep(3.3,3.8,abs(q))*(1.-smoothstep(4.,5.2,abs(q)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.08,.10),bank);diffuseColor.rgb=mix(diffuseColor.rgb,rain*.72,wet);`,
    emissive: 'totalEmissiveRadiance+=rain*wet*.12+wet*step(.98,h3(floor(vec3(vW.xz*16.+vec2(0.,uTime*2.),1.))))*.8;',
  });
  const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = RIVER + s.fragmentShader; };
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o;
}
/** Rainbow stream on top of an island: a ribbon along the points [x, z], running over the edge of radius r. */
export const water = patch(new THREE.MeshStandardMaterial({ roughness: .22 }), {
  head: 'attribute vec2 st;varying vec2 vS;', vertex: 'vS=st;',
  color: `float q=vS.x+.05*sin(vS.y*2.3+uTime*.8)+.03*sin(vS.y*5.1-uTime);float u=clamp(q*.5+.5,0.,1.);vec3 rain=clamp(abs(mod((1.-u)*5.1+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
    rain=mix(rain,vec3(.95,.93,1.),.06)*(.85+.18*sin(q*26.+sin(vS.y*1.7+uTime*.5)*3.));float wet=1.-smoothstep(.80,.86,abs(vS.x));diffuseColor.rgb=mix(vec3(.055,.022,.022),rain,wet);`,
  emissive: 'totalEmissiveRadiance+=rain*wet*.10+wet*.9*step(.972,h3(vec3(floor(vec2(vS.x*1.4,vS.y*.55-uTime*.08)*34.),1.)))*(1.-smoothstep(.2,.5,length(fract(vec2(vS.x*1.4,vS.y*.55-uTime*.08)*34.)-.5)));',
});
export function stream(pts, half, r) {
  const path = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = 60, m = 10, P = [], Q = [], I = [], L = path.getLength();
  for (let i = 0; i <= n; i++) { const p = path.getPointAt(i / n), t = path.getTangentAt(i / n); for (let j = 0; j <= m; j++) { const u = j / m * 2 - 1, x = p.x - t.z * u * half, z = p.z + t.x * u * half, e = abs(u); P.push(x, .012 + .05 * smooth(.84, .93, e) * (1 - smooth(.95, 1, e)) - max(0, hypot(x, z) - r + .16) * 1.6, z); Q.push(u, i / n * L); if (i && j) { const a = (i - 1) * (m + 1) + j; I.push(a - 1, a, a + m, a, a + m + 1, a + m); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('st', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); g.computeVertexNormals();
  if (g.attributes.normal.getY(5 + (m + 1) * 30) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); }
  const o = new THREE.Mesh(g, water), at = path.getSpacedPoints(50); o.receiveShadow = true; o.covers = (x, z, d = 0) => at.some((p) => hypot(p.x - x, p.z - z) < half + d); return o;
}
/** Same prop many times, spread through the valley outside the course. */
export function scatter(geo, n, s0, s1, sink = .05, mat = crowd) {
  const m = new THREE.InstancedMesh(geo, mat, n); let i = 0, guard = 0;
  while (i < n && guard++ < 9000) {
    const x = 4 + (rnd() - .5) * 170, z = -27 + (rnd() - .5) * 190, d = hypot(x - 4, (z + 27) / 1.35); if (d < 21 || rnd() < (d - 40) / 90 || Math.min(abs(x - river(z)), abs(x - river2(z))) < 5.6) continue;
    const s = lerp(s0, s1, rnd()) * lerp(.75, 1.25, smooth(20, 70, d)); O.position.set(x, ground(x, z) - s * sink, z); O.rotation.set(0, rnd() * TAU, 0); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i++, O.matrix);
  }
  m.count = i; return m;
}

/** The gradient and the nebula are painted once into a small texture; only the stars are alive. */
export function sky(fog) {
  const W = 512, H = 160, Y0 = -.1, data = new Uint8Array(W * H * 4), c = new THREE.Color(), k = new THREE.Color(), stops = [[0, 0x9aa6dc, 0xb49cdc], [.05, 0x6ea4d8, 0xa898dc], [.08, 0x4a8cca, 0x8c8ed8], [.12, 0x2f68ac, 0x6272c6], [.16, 0x1f5290, 0x3f56a6], [.22, 0x123468, 0x22397a], [.36, 0x0b2350, 0x152656], [1, 0x071434, 0x0b1238]].map(([h, l, q]) => [h, col(l), col(q)]);
  for (let j = 0; j < H; j++) { const y = Y0 + (1 - Y0) * (j / (H - 1)) ** 1.6, r = sqrt(max(0, 1 - y * y)); for (let i = 0; i < W; i++) {
    const a = i / W * TAU - PI, x = cos(a) * r, z = sin(a) * r, side = smooth(-.3, .35, x + .15 * noise(x * 3, y * 3, z * 3)), cl = noise(x * 4, y * 9, z * 4) * .6 + noise(x * 9, y * 20, z * 9) * .4;
    let n = 0; while (n < stops.length - 2 && y > stops[n + 1][0]) n++; const [h0, l0, r0] = stops[n], [h1, l1, r1] = stops[n + 1], t = max(0, Math.min(1, (y - h0) / (h1 - h0)));
    c.copy(l0).lerp(l1, t).lerp(k.copy(r0).lerp(r1, t), side).lerp(k.copy(fog), 1 - smooth(-.02, .03, y));
    const m = smooth(.05, .6, cl) * smooth(0, .05, y) * (1 - smooth(.08, .20, y)); c.r += (.06 + .22 * side) * m; c.g += .07 * m; c.b += .16 * m; c.convertLinearToSRGB();
    data.set([c.r, c.g, c.b, 1].map((v) => Math.min(255, v * 255 + (v < 1 ? rnd() : 0))), (j * W + i) * 4);
  } }
  const map = new THREE.DataTexture(data, W, H); map.wrapS = THREE.RepeatWrapping; map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const back = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: map } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}',
    fragmentShader: `uniform sampler2D map;varying vec3 d;void main(){vec3 v=normalize(d);float j=pow(max(0.,(v.y+.1)/1.1),.625);float a=atan(v.z,v.x)/6.2831853+.5;
      gl_FragColor=vec4(textureLod(map,vec2(a+.5/512.,j*(159./160.)+.5/160.),0.).rgb,1.);}`,
  }));
  const n = 2200, P = new Float32Array(n * 3), Q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const y = .05 + .95 * rnd() ** 1.5, a = rnd() * TAU, r = sqrt(1 - y * y); P.set([cos(a) * r, y, sin(a) * r], i * 3); Q.set([rnd() ** 5, rnd()], i * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('q', new THREE.BufferAttribute(Q, 2));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: U.time, px: U.px },
    vertexShader: 'attribute vec2 q;uniform float t,px;varying float a;void main(){vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.99998,p.w);gl_PointSize=px*(.0034+.009*q.x);a=(.4+.6*q.x)*(.65+.35*sin(t*(1.+q.y*2.)+q.y*60.))*smoothstep(.03,.10,position.y);}',
    fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(.95,.92,1.,a*max(0.,1.-r)*(1.6-r));}',
  }));
  const o = new THREE.Group(); back.frustumCulled = stars.frustumCulled = false; back.renderOrder = 10; /* after everything solid: only paints what is still empty */ stars.renderOrder = -9; o.add(back, stars); return o;
}

/** Rockets bursting far away, soap bubbles and folded paper stars. All motion happens in the shaders. */
export function festive() {
  const group = new THREE.Group(), add = (m, order = 4) => { m.frustumCulled = false; m.renderOrder = order; group.add(m); };
  { const P = [], A = [], C = [], tint = [0xff7aa8, 0x7fd8ff, 0xffd27a, 0xb88cff, 0x8affc8];
    const at = [[-17, 17, -72], [1, 13, -84], [15, 21, -78], [-40, 18, -52], [46, 18, -62], [-7, 24, -80], [31, 14, -86], [-58, 18, -12], [60, 18, -16], [0, 19, 62], [-30, 17, 52], [32, 20, 50]];
    at.forEach((c, b) => { for (let i = 0; i < 64; i++) { const y = 1 - 2 * (i + .5) / 64, r = sqrt(1 - y * y), a = i * 2.4, k = col(tint[(b + (i % 3 ? 0 : 1)) % 5]); for (const e of [0, 1]) { P.push(cos(a) * r, y, sin(a) * r); A.push(...c, b * .37 + e * 10); C.push(k.r, k.g, k.b); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('c', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('k', new THREE.Float32BufferAttribute(C, 3));
    add(new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.time },
      vertexShader: `attribute vec4 c;attribute vec3 k;uniform float t;varying vec4 v;void main(){float e=step(9.5,c.w),b=c.w-e*10.,f=fract(t*.19+b*1.7),q=clamp(f/.55,0.,1.),r=6.5*(1.-pow(1.-q,3.));
        vec3 p=c.xyz+position*r*mix(.45+.4*q,1.,e);p.y-=q*q*1.8;v=vec4(k*1.05,(1.-q)*step(f,.55)*mix(.15,1.,e));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying vec4 v;void main(){gl_FragColor=v;}' }))); }
  const cloud = (geo, mat, n, y0, y1, s0, s1) => { const m = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { O.position.set(4 + (rnd() - .5) * 52, lerp(y0, y1, rnd()), -26 + (rnd() - .5) * 84); O.rotation.set(rnd() * 6, rnd() * 6, 0); O.scale.setScalar(lerp(s0, s1, rnd() ** 2)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, col([0xff6f8f, 0x4fd6a8, 0xffa24d, 0x6fb8ff, 0xb6e04f][i % 5])); } add(m); };
  // Bubbles: each a card facing the player with a ball drawn on it
  cloud(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time },
    vertexShader: 'uniform float t;varying vec2 u;varying vec3 e;void main(){vec3 c=instanceMatrix[3].xyz;float s=length(instanceMatrix[0].xyz);c.y+=mod(t*.35+c.x*3.,9.)-4.5;c.x+=sin(t*.5+c.z)*.5;vec4 p=modelViewMatrix*vec4(c,1.);u=position.xy*1.04;p.xy+=u*s;e=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec2 u;varying vec3 e;void main(){float d=dot(u,u);if(d>1.)discard;vec3 n=vec3(u,sqrt(1.-d));float f=1.-clamp(dot(normalize(n),normalize(e)),0.,1.);vec3 r=.5+.5*cos(6.28*(f*1.3+n.y*.4+vec3(0.,.33,.67)));float h=smoothstep(.93,.98,dot(normalize(n),normalize(vec3(-.5,.6,.65))));gl_FragColor=vec4(mix(vec3(.85,.92,1.),r,.5)+h,pow(f,2.6)*.75+.05+h);}' }), 90, 1.2, 8, .07, .34);
  const star = (() => { const P = []; for (let i = 0; i < 5; i++) { const a = i * TAU / 5, b = a + TAU / 10, c = a - TAU / 10, tip = [cos(a), sin(a), 0], l = [cos(c) * .36, sin(c) * .36, 0], r = [cos(b) * .36, sin(b) * .36, 0]; for (const s of [.22, -.22]) P.push(0, 0, s, ...l, ...tip, 0, 0, s, ...tip, ...r); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
  cloud(star, patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, emissive: 0x555066, emissiveIntensity: .6 }), { vertex: '{float a=uTime*.7+instanceMatrix[3].x;float c=cos(a),s=sin(a);transformed.xz=mat2(c,s,-s,c)*transformed.xz;transformed.y+=sin(uTime*.9+instanceMatrix[3].z)*1.2;}' }), 110, 2.5, 8.5, .11, .28);
  return group;
}
/** Sagging string of coloured bulbs between two points. */
export function lights(a, b, n = 16) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), at = (t) => A.clone().lerp(B, t).add(new THREE.Vector3(0, -sin(t * PI) * A.distanceTo(B) * .12, 0)), C = [0xffd36b, 0xff6b8b, 0x7fe0ff, 0xffa94d, 0xb0ff8a];
  const out = [part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(at)), 24, .015, 4), 0x3a2a3a)];
  for (let i = 1; i < n; i++) { const p = at(i / n); out.push(part(new THREE.SphereGeometry(.09, 8, 6), C[i % 5], { glow: LAMP + i % 2, at: [p.x, p.y - .08, p.z] })); } return merge(out);
}
