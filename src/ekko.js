// The five echo balls: velvet balls with sugar frost, after a picture. Each is two meshes that all share two materials: the solid
// body, and a thin see-through coat with the fuzz, the shine round the star and the four-pointed sparkles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from './candy.js';
import { smooth, surface } from './geo.js';

const { sin, cos, PI, sqrt, max, abs, pow, sign } = Math, TAU = PI * 2, V = THREE.Vector3;
const W = .36, H = .372, UP = .05;   // half width and half height of the body, and how far its middle lies above the origin
// What a surface is made of
const VELVET = 0, GALAXY = 1, SMOOTH = 2, PUPIL = 3, FELT = 4, GOLD = 5, HALO = 6, SPARK = 7;
/** The colours of each, from the crown down to the belly, the feet, the light that catches the fur, the rings; and the fur: layers, length, how hairy. */
export const LOOKS = {
  antenna: { crown: '#13256a', top: '#1a50a6', mid: '#3c7ccb', low: '#c49ade', foot: '#6f86d2', iris: '#5b86b8', frost: '#6f7fd0', ring: '#6f8cff', fur: [1, .008, .12] },
  bear: { crown: '#f9c0a2', top: '#ee8a55', mid: '#f4ab86', low: '#ffdcc4', foot: '#e4813c', iris: '#8a6a62', frost: '#ffe6d6', ring: '#ff9a55', fur: [3, .017, .75] },
  sprout: { crown: '#f7b4d0', top: '#ec86b0', mid: '#f3abc3', low: '#ffdddb', foot: '#f19ab8', iris: '#5a8fa0', frost: '#ffe6ef', ring: '#ff86bf', fur: [2, .011, .40] },
  bunny: { crown: '#a3d6ea', top: '#5cb0d4', mid: '#74bfdc', low: '#b9e4f2', foot: '#5aafd2', iris: '#3f9fc4', frost: '#e6f7fd', ring: '#5cc4f2', fur: [4, .025, 1] },
  horns: { crown: '#bfe0a4', top: '#84be60', mid: '#a5cf80', low: '#e0f0b8', foot: '#80bd4e', iris: '#4f86a0', frost: '#f1fadd', ring: '#8fdc5a', fur: [3, .016, .65] },
};

/** Smooth noise that is the same every time: in space, and tiled over a square. */
const hash = (x, y, z) => { const n = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }, mix = (a, b, t) => a + (b - a) * t;
const cloud = (x, y, z, m = 1e9, k = m) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), e = (t) => t * t * (3 - 2 * t), u = e(x - X), v = e(y - Y), w = e(z - Z), h = (a, b, c) => hash((X + a) % m, (Y + b) % k, Z + c); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), w && mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w); };
/** One small tile for them all: soft tufts, single hairs brushed this way and that, grains of sugar, and a number for each grain. */
function tile(N = 256) {
  const d = new Uint8Array(N * N * 4), wrap = (a) => ((a % 1) + 1) % 1;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    const u = x / N, v = y / N, bend = (cloud(u * 5, v * 5, 0, 5) - .5) * .13 + (cloud(u * 11, v * 11, 0, 11) - .5) * .022, q = wrap(u + bend);
    const tuft = .6 * cloud(q * 24, v * 16, 0, 24, 16) + .4 * cloud(u * 8, v * 8, 3, 8), hair = .62 * cloud(q * 84, v * 34, 0, 84, 34) + .38 * cloud(q * 120, v * 60, 7, 120, 60);
    d[i] = 255 * max(0, Math.min(1, (tuft - .5) * 1.6 + .5)); d[i + 1] = 255 * max(0, Math.min(1, (hair - .5) * 1.9 + .5)); d[i + 3] = 128;
  }
  for (let n = 0; n < 300; n++) { const X = hash(n, 1, 5) * N, Y = hash(n, 2, 9) * N, r = 1 + 2.4 * hash(n, 3, 1) ** 5, k = hash(n, 4, 2); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const px = Math.floor(X) + x, py = Math.floor(Y) + y, q = Math.hypot(px + .5 - X, py + .5 - Y), i = (((py + N) % N) * N + (px + N) % N) * 4, a = 255 * smooth(r + .7, r - .7, q); if (a > d[i + 2]) d[i + 2] = a; if (q < r + 2) d[i + 3] = 255 * k; } }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

/** Gives a geometry what the materials need: colour (one, or by place), where it lies at rest, and [fuzz layer, glitter, own light, material]. */
function dress(g, colour, kind, { glitter = 0, glow = 0, uv = null, hair = 0 } = {}) {
  const p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), K = new Float32Array(n * 4), D = new Float32Array(n * 2), c = new THREE.Color(), base = typeof colour === 'function' ? null : new THREE.Color(colour);
  for (let i = 0; i < n; i++) { if (base) c.copy(base); else colour(p.getX(i), p.getY(i), p.getZ(i), c); c.toArray(C, i * 3); K.set([0, glitter, glow, kind], i * 4); D.set(uv ? uv(i) : [hair, 0], i * 2); }
  const q = new THREE.BufferGeometry(); q.setIndex(g.index ? [...g.index.array] : Array.from({ length: n }, (_, i) => i)); q.setAttribute('position', p.clone()); q.setAttribute('normal', g.attributes.normal.clone()); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.setAttribute('ek', new THREE.BufferAttribute(K, 4)); q.setAttribute('disc', new THREE.BufferAttribute(D, 2)); q.setAttribute('rest', new THREE.BufferAttribute(p.array.slice(), 3)); return q;
}
/** Thin layers further and further out. Every other one is only there close up: disc.y tells the material which. */
function fuzz(g, layers, long) {
  return Array.from({ length: layers }, (_, l) => { const c = g.clone(), p = c.attributes.position, n = c.attributes.normal, e = c.attributes.ek, k = (l + 1) / layers; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + n.getX(i) * long * k, p.getY(i) + n.getY(i) * long * k, p.getZ(i) + n.getZ(i) * long * k); e.setX(i, k); c.attributes.disc.setY(i, (layers - 1 - l) % 2); } c.near = (layers - 1 - l) % 2; return c; });
}
/** A half ball towards +z. */
const dome = (a, b, x, y, z) => new THREE.SphereGeometry(1, a, b, 0, TAU, 0, PI / 2).rotateX(PI / 2).scale(x, y, z);
const ball = (a, b, x = 1, y = x, z = x) => new THREE.SphereGeometry(1, a, b).scale(x, y, z), O = new THREE.Object3D();
const put = (g, at, rot = [0, 0, 0]) => { O.position.set(...at); O.rotation.set(...rot); O.scale.set(1, 1, 1); O.updateMatrix(); return g.applyMatrix4(O.matrix); };
/** A flat dome on the front of the body, looking the way the body does there. */
const onFace = (g, x, y, out = 0) => { const z = W * sqrt(1 - (x / W) ** 2 - ((y - UP) / H) ** 2), n = new V(x / W / W, (y - UP) / H / H, z / W / W).normalize(); O.position.set(x, y, z).addScaledVector(n, out); O.scale.set(1, 1, 1); O.rotation.set(0, 0, 0); O.lookAt(O.position.clone().add(n)); O.updateMatrix(); return g.applyMatrix4(O.matrix); };
const EMBER = new THREE.Color('#d98a8c'), CYAN = new THREE.Color('#4fb9dc');
const disc = (g, r) => { const p = g.attributes.position, a = []; for (let i = 0; i < p.count; i++) a.push([p.getX(i) / r, p.getY(i) / r]); return (i) => a[i]; };

/** [the solid geometry, the coat]. */
export function ekko(kind) {
  const L = LOOKS[kind], c = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, new THREE.Color(v)])), body = [], coat = [], star = kind === 'antenna';
  const [layers, long, hair] = L.fur, add = (g, colour, k, o) => { const q = dress(g, colour, k, { hair, ...o }); body.push(q); return q; };
  const soft = (q, n, long, frost = .35) => { const g = q.clone(), a = g.attributes.ek; for (let i = 0; i < a.count; i++) a.setZ(i, frost); coat.push(...fuzz(g, n, long)); };
  const night = (x, y, z, k) => { // the galaxy: midnight on top, bright round the face, violet low down
    const n = cloud(x * 7 + 9, y * 7 + 9, z * 7 + 9), m = cloud(x * 13 + 30, y * 13 + 30, z * 13 + 30), h = (y - UP) / H + .42 * (n - .5) + .25 * (m - .5), face = Math.exp(-17 * (x * x + (y + .07) ** 2 + (z - .33) ** 2));
    k.copy(c.low).lerp(c.mid, smooth(-.72, -.16, h)).lerp(c.top, smooth(-.34, .10, h)).lerp(c.crown, smooth(.02, .52, h)).lerp(EMBER, .42 * smooth(.62, .85, m) * smooth(.5, .9, (y - UP) / H)).lerp(CYAN, .95 * smooth(.10, .72, face) * smooth(.50, -.02, (y - UP) / H) * smooth(-.80, -.30, h)); };
  const tone = star ? night : (x, y, z, k) => { const h = (y - UP) / H + .16 * (cloud(x * 6 + 9, y * 6 + 9, z * 6 + 9) - .5); k.copy(c.low).lerp(c.mid, max(smooth(-.62, .10, h), .55 * smooth(.35, -.6, z / W))).lerp(c.top, smooth(.0, .40, h)).lerp(c.crown, .9 * smooth(.62, 1.0, h)); };
  add(ball(30, 20, W, H, W).translate(0, UP, 0), tone, star ? GALAXY : VELVET, { glitter: star ? .62 : kind === 'bunny' ? .22 : .5 });
  soft(dress(ball(26, 14, W, H, W).translate(0, UP, 0), tone, VELVET, { hair }), layers, long, star ? .30 : .45);
  for (const s of [-1, 1]) {
    // The face: flat white domes, glassy pupils a little towards the nose, felt cheeks
    add(onFace(dome(22, 5, .087, .090, .034), s * .137, .112), '#fdf8f1', SMOOTH, {});
    const pupil = dome(24, 4, .063, .067, .022), at = disc(pupil, .065); add(onFace(pupil, s * .121, .108, .0215), c.iris, PUPIL, { uv: at });
    add(onFace(dome(14, 4, .051, .051, .019), s * .219, -.010), '#fb98a2', FELT, { glow: 0 });
    const foot = add(put(ball(12, 8, .096, .080, .096), [s * .184, -.283, .042], [0, s * .25, 0]), c.foot, VELVET, { glitter: 1 }); soft(foot, 1, .010, .4);
    if (kind === 'bear') { // round ears with a cream hollow
      const at = [s * .262, .352, -.01], rot = [-.05, s * .20, -s * .1]; soft(add(put(ball(16, 9, .109, .109, .066), at, rot), '#e67a2e', VELVET, { glitter: .3, hair: .8 }), 3, .018, .40);
      add(put(dome(16, 4, .058, .060, .016).translate(-s * .006, -.010, .058), at, rot), '#fbe7cd', FELT, { glow: 0 });
    }
    if (kind === 'bunny') {
      const at = [s * .166, .520, -.02], rot = [-.04, s * .16, -s * .30], g = surface(14, 8, (u, v) => { const t = u * TAU, a = v * PI, y = -cos(a) * .215, r = .107 * pow(sin(a), .62) * (.80 + .22 * smooth(-.2, .12, y)); return [sin(t) * r, y, cos(t) * .060 * pow(sin(a), .6)]; });
      soft(add(put(g, at, rot), c.mid, VELVET, { glitter: .12 }), 4, .027, 1.1); add(put(dome(16, 5, .050, .148, .022).translate(0, -.015, .061), at, rot), '#f9a3b2', FELT, { glow: 0 });
    }
    if (kind === 'horns') {
      const g = surface(14, 8, (u, w) => { const v = 1 - (1 - w) ** 1.7, t = u * TAU, r = .088 * pow(max(0, 1 - pow(v, 1.45)), .66); return [cos(t) * r + s * .045 * v * v, v * .205, sin(t) * r * .92]; });
      add(put(g, [s * .192, .285, .0], [0, 0, -s * .12]), '#f6ecd8', FELT, {});
    }
    if (kind === 'sprout') {
      const g = ball(12, 9, .102, .060, .036).translate(s * .100, 0, 0).rotateX(-.35); // two plump leaves, one a little forward and one a little back
      soft(add(put(g, [s * .004, .515, 0], [0, .62, s * .62]), (x, y, z, k) => k.set('#5a9834').lerp(new THREE.Color('#8dbf56'), smooth(.50, .64, y)), VELVET, { glitter: .1, hair: .45 }), 1, .007, .25);
    }
  }
  if (kind === 'sprout') { const e = add(new THREE.CapsuleGeometry(.022, .13, 3, 10).translate(0, .478, 0), '#528f30', VELVET, {}); soft(e, 1, .008, .15); }
  if (star) {
    const line = new THREE.CatmullRomCurve3([[-.012, .39, 0], [-.010, .435, .022], [.036, .468, .026], [.048, .505, -.016], [.004, .538, -.034], [-.016, .574, .006], [.020, .606, .032], [.090, .625, .008]].map((p) => new V(...p))); add(new THREE.TubeGeometry(line, 30, .0165, 6), '#4a3f9c', VELVET, { glitter: .7 });
    const g = surface(30, 7, (u, v) => { const t = u * TAU, a = v * PI, k = pow(.5 + .5 * cos(5 * t), 1.25), r = (.056 + .062 * k) * pow(sin(a), .85); return [sin(t) * r, cos(t) * r, cos(a) * .050]; }); // five plump, rounded points
    add(put(g, [.168, .668, 0], [0, .35, -.12]), '#ffd382', GOLD, { glitter: 1, glow: .30 });
    const quad = (kind, colour, at, n) => { const q = new THREE.PlaneGeometry(1e-4, 1e-4), uv = [[-1, 1], [1, 1], [-1, -1], [1, -1]], d = dress(q, colour, kind, { uv: (i) => uv[i], glitter: n }); for (let i = 0; i < 4; i++) d.attributes.position.setXYZ(i, ...at); for (let i = 0; i < 4; i++) d.attributes.rest.setXYZ(i, ...at); return d; };
    coat.push(quad(HALO, '#ffbe3c', [.168, .668, 0], .23));
    for (const [yaw, h, n] of [[-1.35, .22, .085], [-.95, .42, .06], [.45, .60, .06], [-1.9, .05, .06], [2.1, .42, .075], [1.1, -.35, .055], [3.2, .62, .06], [4.0, -.05, .075], [1.5, .10, .085], [-.6, .62, .05], [2.6, -.05, .08], [3.6, .30, .07], [2.95, -.42, .07], [4.3, -.2, .05], [.9, .55, .05]]) { const r = sqrt(1 - h * h) * W * 1.03, at = [sin(yaw) * r, UP + h * H * 1.03, cos(yaw) * r], q = quad(SPARK, '#ffd9a0', at, n), m = new V(sin(yaw) * sqrt(1 - h * h), h, cos(yaw) * sqrt(1 - h * h)); for (let i = 0; i < 4; i++) q.attributes.normal.setXYZ(i, m.x, m.y, m.z); coat.push(q); }
  }
  const smile = new THREE.CatmullRomCurve3([-1, -.6, -.2, .2, .6, 1].map((t) => { const x = t * .054, y = -.022 + .026 * t * t; return new V(x, y, W * sqrt(1 - (x / W) ** 2 - ((y - UP) / H) ** 2) + .002); })); add(new THREE.TubeGeometry(smile, 12, .0054, 5), '#5a1f34', SMOOTH);
  // The layers that are only there close up lie last, so that they can be left out
  const far = coat.filter((g) => !g.near), all = mergeGeometries([...far, ...coat.filter((g) => g.near)]); all.userData.far = far.reduce((n, g) => n + g.index.count, 0);
  return [mergeGeometries(body), all];
}

/** Leaves out the layers that have already faded away when the ball is small on the screen. */
const AT = new V(); export function thin(coat) { coat.onBeforeRender = (r, s, camera, g) => { AT.setFromMatrixPosition(coat.matrixWorld).applyMatrix4(camera.matrixWorldInverse); g.setDrawRange(0, camera.projectionMatrix.elements[5] / max(.01, -AT.z) < .24 ? g.userData.far : Infinity); }; return coat; }

const HEAD = `varying vec4 vE;varying vec3 vR;varying vec2 vD;varying vec3 vN;`;
// The tile laid on from the side that the surface faces; the sizes are taken before the choice, so there is no seam
const TILE = `uniform float uTime;uniform sampler2D uTile;vec4 tile(vec3 p,float s){vec3 a=abs(vN);p*=s;vec3 x=dFdx(p),y=dFdy(p);return a.z>=a.x&&a.z>=a.y?textureGrad(uTile,p.xy,x.xy,y.xy):a.x>=a.y?textureGrad(uTile,p.zy+.37,x.zy,y.zy):textureGrad(uTile,p.xz+.71,x.xz,y.xz);}`;
// Their own light, the same wherever they are: a large soft lamp up to the right in front, a warm bounce from below, a darker side to the left
const LAMP = `vec3 N=normalize(vNormal),E=normalize(vViewPosition);float key=dot(N,normalize(vec3(.74,.44,.50)));
  vec3 lamp=mix(vec3(.12,.115,.15),vec3(.95,.94,.92),smoothstep(-.95,.85,key))+vec3(.17,.12,.09)*smoothstep(.0,-1.,N.y);float sheen=pow(max(0.,dot(N,normalize(vec3(.40,.60,.70)))),11.);`;
let shared = null;
/** The two materials of them all: the body and its coat. */
export const skins = () => { if (shared) return shared; const uTile = { value: tile() }; return shared = [false, true].map((coat) => {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: coat, depthWrite: !coat }); m.customProgramCacheKey = () => `ekko${coat}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uTile = uTile;
    s.vertexShader = `attribute vec4 ek;attribute vec3 rest;attribute vec2 disc;${HEAD}varying float vNear;\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=ek;vR=rest;vD=disc;vN=normal;');
    if (coat) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvNear=mix(1.,smoothstep(.25,.42,projectionMatrix[1][1]/max(.01,-mvPosition.z)),disc.y);if(ek.w>5.5){vNear=1.;mvPosition.xy+=disc*ek.y;mvPosition.z+=ek.w>6.5?.03:-.02;gl_Position=projectionMatrix*mvPosition;}');
    s.fragmentShader = `${HEAD}varying float vNear;${TILE}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${LAMP} vec3 shine=vec3(0.);float edge=1.-abs(dot(N,E));
      ${coat ? `if(vE.w>6.5){vec2 q=abs(vD);float d=length(vD),k=max(0.,1.-d),a=pow(k,5.)+.8*k*(exp(-q.x*26.)+exp(-q.y*26.))*exp(-d*2.2);a*=smoothstep(.75,.35,edge)*step(0.,dot(N,E))*(.75+.25*sin(uTime*2.+vR.x*40.));diffuseColor=vec4(0.,0.,0.,min(1.,a*1.2));shine=vec3(1.,.80,.50);}
        else if(vE.w>5.5){float k=max(0.,1.-length(vD));diffuseColor=vec4(0.,0.,0.,pow(k,2.1)*.75);shine=vec3(1.,.70,.32);}
        else{float h=vD.x,open=mix(.30,.06,h);if(edge<open||vNear<.01)discard; // the smoother ones have no hair to see from above
          vec4 k=tile(vR+vec3(.006,.022,.006)*vE.x*h,3.3);float tip=k.g*.72+k.r*.28;
          diffuseColor.a=smoothstep(vE.x*.60+.05,vE.x*.60+.27,tip)*(1.05-.40*vE.x)*smoothstep(open,open+.24,edge)*mix(.42*h,1.,smoothstep(open+.22,.80,edge))*vNear;
          diffuseColor.rgb=mix(diffuseColor.rgb*(.80+.36*tip),vec3(1.),min(.9,vE.z*edge*edge));shine=diffuseColor.rgb*(.10+.50*edge*edge)*(.2+.8*smoothstep(-.5,.7,key));}`
    : `float t=vE.w,h=vD.x;
      if(t<1.5||t>3.5){vec4 k=tile(vR,3.3);
        if(t<.5){float lit=k.g-tile(vR+vec3(.0035,.0045,.0035),3.3).g;diffuseColor.rgb*=1.+h*((k.r-.5)*.26+(k.g-.5)*.24+lit*.32)+(1.-h)*(k.r-.5)*.16;diffuseColor.rgb+=(vec3(1.)-diffuseColor.rgb)*h*.26*smoothstep(.55,.95,k.g)*(.4+.6*k.r); // each hair is lit on the side to the lamp
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),(.04+.24*k.g)*smoothstep(.45,1.,vN.y)*(.35+.65*h));}
        else diffuseColor.rgb*=.94+.12*k.r;
        float on=k.b*smoothstep(vE.y,vE.y-.06,k.a*.96),tw=.5+.5*sin(uTime*(1.+k.a)+k.a*60.+vViewPosition.x*9.);on*=1.+2.6*sheen;
        if(t>.5&&t<1.5)shine+=on*(.55+.75*tw)*mix(vec3(1.,.66,.34),vec3(.86,.92,1.),step(.36,k.a))+vec3(.13,.21,.32)*sheen*(.55+.7*k.r);else shine+=on*(.35+.55*tw)+(diffuseColor.rgb*.4+.6)*sheen*(.14+.30*k.g);}
      else if(t>2.5){float r=length(vD),low=smoothstep(.30,-.85,vD.y+.2*vD.x)*smoothstep(1.,.72,r);vec3 iris=diffuseColor.rgb;
        diffuseColor.rgb=vec3(.008,.006,.016);shine=iris*low*(.55+.75*smoothstep(-.35,-.75,vD.y))+vec3(.34,.13,.07)*.55*smoothstep(.42,.0,length(vD-vec2(.34,-.38)))+vec3(.02,.03,.06)*smoothstep(1.,.2,r)
          +vec3(1.)*(smoothstep(.215,.150,length(vD-vec2(.32,.42)))+.75*smoothstep(.11,.06,length(vD-vec2(-.40,.36)))+.30*smoothstep(.13,.02,length(vD-vec2(-.12,-.68))));}
      if(t<1.5)shine+=(diffuseColor.rgb*.8+.04)*edge*edge*(t>.5?.30:.55)*(.10+.90*smoothstep(-.4,.7,key)); // light through the fur at the rim`}`)
      .replace('#include <opaque_fragment>', `outgoingLight=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*.24+diffuseColor.rgb*(lamp*.80${coat ? '' : '+vE.z'})+shine;\n#include <opaque_fragment>`);
  }; return m;
}); };
