// The eight berries as shapes: they throw the shadows, and stand in until the film of the real ones runs (film.js). Built after the two reference videos. Sizes were read off the pictures: PX turns their pixels into the size here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PX = .00234, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, GREEN = 0x7fa650;

/** Felt, sugar, fruit skin, chocolate and gold in one: `surf` = matt, light fuzzy edge, metal, kind (1 sugar glints, 2 blueberry, 3 cocoa dust, 4 chocolate, 5 a bead: only the outline of the whole berry is light). */
export const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
skin.customProgramCacheKey = () => 'fruit';
skin.onBeforeCompile = (s) => {
  s.vertexShader = 'attribute vec4 surf;varying vec4 vS;varying vec3 vO,vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=surf;vO=position;vR=normalMatrix*vec3(position.x,position.y*.8,position.z);');
  s.fragmentShader = `varying vec4 vS;varying vec3 vO,vR;
    float fh(vec3 p){p=fract(p*.3183+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float dots(vec3 p,float s,float most){vec3 c=floor(p*s);return step(1.-most,fh(c+7.))*(1.-smoothstep(.22,.42,length(fract(p*s)-.5)));}
    float fn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}
  ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float kind=floor(vS.w+.5),grain=fh(floor(vO*190.)),crumb=0.;
    diffuseColor.rgb*=.95+.10*grain*(1.-vS.z);
    if(kind==2.){float m=fn(vO*7.+3.)*.55+fn(vO*15.)*.3+fn(vO*38.)*.15;diffuseColor.rgb=mix(diffuseColor.rgb*.40,mix(diffuseColor.rgb,vec3(.12,.22,.60),.38),smoothstep(.22,.85,m+.55*vO.y));}
    if(kind==3.){float near=smoothstep(.02,.19,vO.y+.06*(fn(vO*14.)-.5));near*=near;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.022,.014),max(dots(vO,105.,.50*near),dots(vO+.31,170.,.45*near)));}
    if(kind==4.){crumb=smoothstep(.185,.225,vO.y+.02*fn(vO*30.));float n=fn(vO*95.);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.030,.008,.006),vec3(.13,.034,.022),n),crumb);}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vS.x,1.,crumb);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vS.z*.55;')
    .replace('#include <emissivemap_fragment>', `{ vec3 N=normalize(vNormal),V=normalize(vViewPosition);float f=1.-max(0.,dot(N,V)),up=max(0.,dot(N,normalize(vec3(.40,.44,.80)))),soft=1.-vS.x;vec3 c=diffuseColor.rgb;
      totalEmissiveRadiance+=c*.13+mix(c,vec3(1.,.95,.93),.55)*vS.y*pow(f,2.6)*(.55+.45*grain)*(kind==5.?1.5*smoothstep(.45,1.,1.-dot(normalize(vR),V)):1.);
      if(kind==5.){diffuseColor.rgb*=1.-.35*pow(f,3.)*smoothstep(.1,.7,dot(normalize(vR),V));totalEmissiveRadiance+=mix(c,vec3(1.),.5)*(.10+.55*soft)*pow(up,48.)+c*.16*max(0.,N.y*.6+.4);}
      totalEmissiveRadiance+=mix(c,vec3(1.),.6)*soft*(1.-crumb)*(kind==4.?.95*pow(up,60.):.34*pow(up,kind==5.?14.:18.));
      if(kind==1.)totalEmissiveRadiance+=vec3(1.,.90,.74)*(.20*pow(up,26.)+dots(vO,150.,.5)*1.5*(.75*pow(up,22.)+.10*pow(max(0.,dot(N,normalize(vec3(-.35,.5,.8)))),5.)));
      if(kind==2.)totalEmissiveRadiance+=vec3(.62,.42,.56)*.34*pow(max(0.,dot(N,normalize(vec3(.44,.40,.80)))),20.)+vec3(.55,.03,.12)*.42*pow(max(0.,dot(N,normalize(vec3(-.78,.06,.62)))),26.);
      if(vS.z>.5){vec3 R=reflect(-V,N);totalEmissiveRadiance+=vec3(1.,.56,.28)*(.02+.50*smoothstep(.25,.9,R.y)*smoothstep(-.6,.6,R.x)+.35*smoothstep(.75,.95,-R.x));} }`);
};

/** Gives a geometry its colour (one, or a function of the place) and surface. */
function part(g, colour, { matt = .8, edge = .35, metal = 0, kind = 0 } = {}, move) {
  if (move) g.applyMatrix4(move); g.deleteAttribute('uv'); const p = g.attributes.position, C = new Float32Array(p.count * 3), F = new Float32Array(p.count * 4), c = new THREE.Color(), fixed = typeof colour === 'function' ? null : new THREE.Color(colour);
  for (let i = 0; i < p.count; i++) { if (fixed) c.copy(fixed); else colour(p.getX(i), p.getY(i), p.getZ(i), c); C.set([c.r, c.g, c.b], i * 3); F.set([matt, edge, metal, kind], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('surf', new THREE.BufferAttribute(F, 4)); return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
const FELT = { matt: .97, edge: .5 };

/** One thick leaf along x, rounder at its root than at its tip. */
const leaf = () => { const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = 1 - .34 * smooth(-.2, 1, x); p.setXYZ(i, x * .112, p.getY(i) * .044 * k, p.getZ(i) * .074 * k); } g.computeVertexNormals(); return g; };
/** Five thick felt leaves that point up and out, and a stem. */
function top(y, out, { stem = true, spin = -Math.PI / 2 } = {}) {
  for (let i = 0; i < 5; i++) out.push(part(leaf(), (x, q, z, c) => c.set(GREEN).multiplyScalar(.74 + 1.3 * clamp(q - y, 0, .22)), FELT, new THREE.Matrix4().makeRotationY(spin + i * TAU / 5).multiply(M(.112, y + .056, 0, 0, 0, .66))));
  if (stem) { const line = new THREE.CatmullRomCurve3([[0, y, 0], [.004, y + .07, 0], [-.012, y + .125, 0], [-.026, y + .162, 0]].map((p) => new THREE.Vector3(...p))); out.push(part(new THREE.TubeGeometry(line, 10, .034, 14), 0x88ae56, FELT)); out.push(part(new THREE.SphereGeometry(.034, 14, 8).scale(1, .45, 1), 0x92b860, FELT, M(-.026, y + .162, 0, 0, 0, .35))); }
}
/** Rows of beads. `from`: leaves out what lies under it. */
function beads(colour, out, surface, from = -9) {
  [[.216, .140, 8], [.140, .206, 10], [.033, .214, 10], [-.072, .184, 9], [-.162, .118, 7], [-.216, 0, 1]].forEach(([y, d, n], j) => { if (y < from) return; for (let i = 0; i < n; i++) {
    const a = (i + (j % 2) / 2) / n * TAU + .03 * Math.sin(i * 4.3 + j), s = (n === 1 ? .078 : .0685) * (1 + .05 * Math.sin(i * 5.1 + j * 2.3)); out.push(part(new THREE.SphereGeometry(s, 16, 11), (x, q, z, c) => c.set(colour).multiplyScalar(.80 + .20 * smooth(.7, 1.02, Math.hypot(x, z) / (d + s * .9)) + .05 * Math.sin(i * 3.7 + j)), { ...surface, kind: 5 }, M(Math.sin(a) * d, y + .006 * Math.sin(i * 2.9 + j), Math.cos(a) * d))); } });
  out.push(part(new THREE.SphereGeometry(1, 24, 16).scale(.205, .235, .205), (x, y, z, c) => c.set(colour).multiplyScalar(.42), { matt: 1, edge: 0 }));
}
/** A turned body: [half width, height] from the top down, in pixels of the picture. `reach(a, y, r)` may move its surface. */
function body(profile, rows, turns, reach) {
  const line = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r * PX, y * PX, 0)), false, 'centripetal'), P = [], I = [];
  for (let j = 0; j <= rows; j++) { const p = line.getPointAt(j / rows), t = line.getTangentAt(j / rows); for (let i = 0; i < turns; i++) { const a = i / turns * TAU, d = reach ? reach(a, p.y, p.x) : 0, r = Math.max(0, p.x - t.y * d); P.push(Math.sin(a) * r, p.y + t.x * d, Math.cos(a) * r); if (j) { const q = (i + 1) % turns, u = (j - 1) * turns, v = j * turns; I.push(u + i, v + i, v + q, u + i, v + q, u + q); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const lumps = (a, y) => .017 * smooth(-.02, -.12, y) * Math.sin(a * 4 + 9 * y) * smooth(-.27, -.2, y) + .011 * Math.sin(a * 7 + 1.3) * Math.sin(y * 34) * smooth(.02, -.08, y) * smooth(-.27, -.2, y);
const HEART = [[0, 112], [40, 113], [76, 108], [102, 86], [114, 56], [117, 24], [113, -10], [101, -42], [81, -72], [54, -98], [27, -115], [0, -120]];

const MAKE = {
  wood(out, round) {
    if (!round) { beads(0xd8203c, out, { matt: .72, edge: .42 }); top(.262, out); return; }
    out.push(part(body([[0, 100], [38, 108], [72, 105], [101, 86], [119, 52], [125, 12], [118, -28], [99, -64], [69, -92], [35, -109], [0, -113]], 40, 56), (x, y, z, c) => c.set(0xe8893a).lerp(new THREE.Color(0xb43c14), smooth(.14, -.24, y) * .85), { matt: .70, edge: .55, kind: 1 })); top(.232, out);
  },
  meadow(out, round) {
    if (!round) {
      beads(0x45187a, out, { matt: .50, edge: .40 }); top(.262, out, { stem: false, spin: -Math.PI / 2 + .55 });
      const curl = (pts) => { const v = pts.map(([x, y]) => new THREE.Vector3((x - 611) * PX, .262 + (252 - y) * PX, 0)), line = new THREE.CatmullRomCurve3(v); out.push(part(new THREE.TubeGeometry(line, 64, .025, 12), 0x78a848, FELT)); const end = v.at(-1); out.push(part(new THREE.SphereGeometry(.025, 12, 9), 0x78a848, FELT, M(end.x, end.y, end.z))); };
      curl([[615, 262], [611, 232], [611, 200], [621, 172], [643, 155], [665, 160], [674, 178], [664, 191], [650, 186], [651, 174]]); curl([[575, 262], [548, 250], [530, 236], [525, 215], [535, 201], [551, 203], [557, 217], [547, 227], [539, 219]]); return;
    }
    out.push(part(body([[0, 88], [30, 94], [64, 95], [94, 80], [115, 50], [125, 10], [122, -28], [107, -65], [80, -92], [46, -106], [16, -108], [0, -103]], 40, 56), 0x1836a8, { matt: .78, edge: .42, kind: 2 }));
    // The star of the blueberry, the golden crown and one leaf
    for (let i = 0; i < 5; i++) { const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = (p.getY(k) + 1) / 2; p.setXYZ(k, p.getX(k) * .072 * (1 - .72 * u) * 1.25, u * .108, p.getZ(k) * .014 + .05 * u * u); } g.computeVertexNormals(); out.push(part(g, (x, y, z, c) => c.set(0x24357c).multiplyScalar(.65 + 5 * clamp(y - .2, 0, .1)), { matt: .9, edge: .5 }, new THREE.Matrix4().makeRotationY(.3 + i * TAU / 5).multiply(M(0, .190, .100, .16)))); }
    { const n = 100, P = [], I = [], base = .240, gold = { matt: .30, edge: .15, metal: 1 }; for (const [k, w] of [[0, .009], [1, -.009]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, t = Math.abs(((a / TAU * 6) % 1) - .5) * 2, tip = base + .055 + .068 * t ** 1.7; for (const [y, r] of [[base, .092], [base + .04, .093], [tip, .104]]) P.push(Math.sin(a) * (r + w), y, Math.cos(a) * (r + w)); const q = (i + 1) % n, o = k * n * 3; for (let j = 0; j < 2; j++) { const A = o + i * 3 + j, B = o + q * 3 + j; if (k) I.push(A, A + 1, B, B, A + 1, B + 1); else I.push(A, B, A + 1, B, B + 1, A + 1); } if (!k) { const u = i * 3 + 2, v = q * 3 + 2, h = n * 3; I.push(u, v, u + h, v, v + h, u + h); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); out.push(part(g, 0xb06a30, gold)); out.push(part(new THREE.TorusGeometry(.096, .013, 10, 44).rotateX(Math.PI / 2), 0xb06a30, gold, M(0, base + .004, 0)));
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; out.push(part(new THREE.SphereGeometry(.0205, 14, 10), 0xb87238, gold, M(Math.sin(a) * .105, base + .135, Math.cos(a) * .105))); } }
    { const g = new THREE.SphereGeometry(1, 28, 16), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); p.setXYZ(k, x * .120, y * .017 + (y > 0 ? -.007 * Math.exp(-((z / .09) ** 2)) : 0) + .03 * z * z - .02 * x * x, z * .080); } g.computeVertexNormals(); out.push(part(g, (x, y, z, c) => c.set(0x5f9a40), FELT, new THREE.Matrix4().makeRotationY(2.5).multiply(M(.19, .325, 0, 1.0, 0, .5)))); out.push(part(new THREE.CylinderGeometry(.014, .017, .1, 10), 0x5f9a40, FELT, new THREE.Matrix4().makeRotationY(2.5).multiply(M(.10, .238, 0, 0, 0, -.95)))); }
  },
  wool(out, round) { beads(round ? 0x5fb0a8 : 0xee92ba, out, { matt: round ? .80 : .92, edge: round ? .40 : .50 }); top(.262, out); },
  choc(out, round) {
    if (!round) { // dipped in caramel
      beads(0xe03a2c, out, { matt: .62, edge: .42 }, -.10); top(.262, out); out.push(part(body(HEART, 80, 100, (a, y) => { const rim = -.088 + .012 * Math.sin(a * 5 + .6) + .009 * Math.sin(a * 9), d = rim - y; return d > 0 ? .014 * Math.sqrt(clamp(d / .03)) + 1.1 * lumps(a, y) : Math.max(-.15, d * 3); }), (x, y, z, c) => c.set(0xd9853f).lerp(new THREE.Color(0xa8561f), smooth(-.12, -.28, y) * .5), { matt: .58, edge: .22 })); return;
    }
    out.push(part(body(HEART, 44, 72, lumps), 0x92b25c, { matt: .82, edge: .40, kind: 3 })); top(.268, out);
    // Chocolate that ran down: tongues of different length, thick and round at the end
    const run = [[-.22, .10, .034], [.56, .066, .037], [1.42, .055, .036], [2.2, .105, .031], [3.0, .06, .037], [3.8, .09, .034], [4.75, .05, .037]].map(([a, y, w]) => ({ a, y, w }));
    out.push(part(body(HEART.slice(0, 8), 84, 180, (a, y, r) => { let d = y - (.178 + .012 * Math.sin(a * 3)); for (const t of run) { const da = Math.atan2(Math.sin(a - t.a), Math.cos(a - t.a)) * Math.max(r, .16), q = t.w - Math.hypot(da, Math.min(0, y - t.y)), k = clamp(.5 + .5 * (q - d) / .07); d = d * (1 - k) + q * k + .07 * k * (1 - k) * .8; } return d > 0 ? .024 * Math.sqrt(clamp(1 - (1 - clamp(d / .030)) ** 2)) : Math.max(-.03, d); }), 0x2c100c, { matt: .30, edge: .10, kind: 4 }));
  },
};
/** The berry of a floor: `shape` is cluster (first video) or round (second one). */
export function berry({ floor, shape }) {
  const out = []; MAKE[floor](out, shape === 'round'); const m = new THREE.Mesh(mergeGeometries(out.map((g) => { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g; })), skin); m.geometry.computeBoundingSphere(); return m;
}
