// The ground that comes out of the pole's lawn in beat 2: more grass, chocolate that has melted and runs out between the blades, and knitting that comes undone at its edge.
// One mesh for all of it. How far every place lies inside each of the three is painted into a small picture; the edges, the thickness and the mixing are done from that in the shader.
import * as THREE from 'three';
import * as K from './candy.js';
import { FLOORS, pattern } from './floors.js';
import { lerp, smooth } from './geo.js';

const { min, max, hypot, abs, sin, cos, exp, sqrt } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const X0 = -11.62, X1 = -1.0, Z0 = -.5, Z1 = 11.0, N = 256, GREY = 0x918a89, EDGE = .30; // the outline that counts for feet lies a little inside
/** Blobs and arms: [x, z, radius, when it is reached (0-1)]. Neighbours in a chain are joined by an arm that tapers. */
const GRASS = [[[-8.0, 1.5, 1.3, 0], [-9.2, 2.9, 1.7, .15], [-9.4, 4.5, 1.45, .35], [-8.7, 5.7, 1.45, .5], [-9.5, 7.3, 1.25, .7], [-10.0, 8.6, .9, .85]], [[-6.6, 1.9, 1.1, 0], [-5.0, 2.4, 1.15, .2], [-3.7, 2.5, .75, .4]], [[-6.7, 2.4, 1.1, .05], [-6.2, 4.2, 1.35, .25], [-6.4, 6.2, 2.05, .45], [-7.0, 8.1, 1.35, .7], [-6.2, 9.4, .85, .85]], [[-9.5, 4.5, .9, .35], [-7.7, 4.2, 1.0, .4], [-6.1, 4.2, .9, .35]], [[-6.4, 6.2, 1.2, .45], [-4.9, 7.3, 1.05, .6], [-3.6, 7.2, .9, .65]]];
const CHOC = [[[-4.6, 2.65, .60, .18], [-4.0, 3.55, .34, .26], [-3.05, 4.65, 1.22, .3], [-3.35, 5.75, .72, .42], [-4.35, 5.65, .34, .5], [-5.05, 5.0, .30, .58], [-5.75, 4.65, .42, .66], [-6.6, 4.62, .19, .78], [-7.15, 4.95, .10, .86]], [[-3.35, 5.75, .30, .45], [-3.15, 6.7, .30, .55], [-3.85, 7.35, .62, .6], [-2.75, 7.75, .20, .72], [-2.25, 8.35, .11, .85]], [[-3.05, 4.65, .40, .35], [-2.15, 3.75, .38, .5], [-1.95, 3.05, .13, .65]], [[-4.6, 2.65, .20, .22], [-5.35, 3.05, .13, .4]],
  [[-7.55, 8.35, .15, .6], [-8.25, 8.75, .72, .68], [-9.05, 9.4, .42, .78], [-9.75, 9.3, .13, .9]], [[-8.25, 8.75, .22, .68], [-8.1, 9.75, .14, .85]], [[-10.45, 3.95, .13, .5], [-10.75, 4.6, .28, .6]],
  [[-5.35, 3.75, .10, .6]], [[-7.65, 5.55, .11, .9]], [[-1.65, 5.2, .15, .6]], [[-1.95, 5.85, .09, .7]], [[-7.35, 3.35, .12, .4]], [[-8.75, 7.6, .13, .75]], [[-10.35, 9.85, .10, .95]], [[-4.75, 4.45, .09, .55]]]; // the last ones are drops
const WOOL = [[[-3.95, 7.95, .75, .6], [-4.6, 8.75, 1.05, .7], [-5.55, 8.95, .55, .82]], [[-4.6, 8.75, .8, .7], [-3.45, 9.25, .55, .85]], [[-10.3, 5.65, .80, .55], [-10.05, 6.55, .85, .65]]];
/** A little hill of grass, and the chocolate that swells where the slab has broken out of it. */
const KNOLL = { x: -9.2, z: 2.9, r: 1.15, h: .27 };

let when = 1; // of the last place asked for: when it is reached. Beside the answer and not in it, for this is asked for hundreds of thousands of times
let deep = -9; const join = (e, t) => { const k = .22, h = clamp(.5 + .5 * (e - deep) / k); if (e > deep - .5) when = lerp(when, t, h); deep = lerp(deep, e, h) + k * h * (1 - h); };
const near = (x, z, list) => { // distance inside
  deep = -9; when = 1;
  for (let n = 0; n < list.length; n++) { const chain = list[n]; if (chain.length === 1) { const s = chain[0], p = x - s[0], q = z - s[1]; join(s[2] - sqrt(p * p + q * q), s[3]); }
    for (let i = 1; i < chain.length; i++) { const s = chain[i - 1], o = chain[i], a = s[0], b = s[1], p = o[0] - a, q = o[1] - b, k = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)), m = k * k * (3 - 2 * k), u = x - a - p * k, v = z - b - q * k; join(lerp(s[2], o[2], m) - sqrt(u * u + v * v), lerp(s[3], o[3], k)); } }
  return deep;
};
/** `x`, `z`: anywhere. How far inside each of the three it is, in metres. */
export const inside = {
  grass: (x, z) => near(x, z, GRASS) + .16 * K.noise(x * 1.5, z * 1.5, 3) + .07 * K.noise(x * 4, z * 4, 5),
  choc: (x, z) => near(x, z, CHOC) + .07 * K.noise(x * 2.3, z * 2.3, 8) + .025 * K.noise(x * 6, z * 6, 2),
  wool: (x, z) => near(x, z, WOOL) + .12 * K.noise(x * 1.7, z * 1.7, 12),
};
export const hill = (x, z) => KNOLL.h * smooth(KNOLL.r, .32, hypot(x - KNOLL.x, z - KNOLL.z));
export const TOP = .034;
const MID = [(X0 + X1) / 2, (Z0 + Z1) / 2];

export function makePatch(parent) {
  // The picture: grass, chocolate, knitting, and how much is left of it towards the grey
  const F = [0, 1, 2].map(() => new Float32Array(N * N)), px = new Uint16Array(N * N * 4), half = THREE.DataUtils.toHalfFloat, w = X1 - X0, d = Z1 - Z0; const far = (x, z) => smooth(6.45, 5.35, hypot((x + 6.35) * 1.06, (z - 5.2) * 1.0) + .35 * K.noise(x * 1.2, z * 1.2, 21));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + .5) / N * w, z = Z0 + (j + .5) / N * d, rim = min(1, min(x - X0, X1 - x, z - Z0, Z1 - z) / .3); for (let k = 0; k < 4; k++) { const v = k === 0 ? inside.grass(x, z) : k === 1 ? inside.choc(x, z) : k === 2 ? inside.wool(x, z) : rim * far(x, z); if (k < 3) F[k][j * N + i] = v; px[(j * N + i) * 4 + k] = half(clamp(v, -1.5, 1.5)); } }
  const map = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  // The cloth: only where there is something, a little raised; every point knows when the ground gets there
  const cell = .30, nx = Math.round(w / cell), nz = Math.round(d / cell), P = [], B = [], I = [], id = new Map(), full = (x, z) => max(inside.grass(x, z), inside.choc(x, z), inside.wool(x, z));
  const put = (i, j) => { const k = i * 999 + j; if (!id.has(k)) { const x = X0 + i / nx * w, z = Z0 + j / nz * d, all = [GRASS, CHOC, WOOL].map((l) => [near(x, z, l), when]), c = all[1][0], best = c > -.12 ? all[1] : all[2][0] > all[0][0] ? all[2] : all[0]; id.set(k, P.length / 3); P.push(x, .006 + .028 * smooth(0, .35, full(x, z)) + hill(x, z), z); B.push(best[1]); } return id.get(k); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (![0, 1].some((a) => [0, 1].some((b) => full(X0 + (i + a) / nx * w, Z0 + (j + b) / nz * d) > -.22))) continue; const a = put(i, j), b = put(i, j + 1), c = put(i + 1, j + 1), e = put(i + 1, j); I.push(a, b, c, a, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('born', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I); g.computeVertexNormals(); g.userData.far = null; // stays as it is in every distance
  const U = { uGrow: { value: 0 }, uMap: { value: map }, uChoc: { value: pattern(FLOORS[3]) }, uWool: { value: pattern(FLOORS[2]) }, uBox: { value: new THREE.Vector4(X0, Z0, w, d) } }, grey = new THREE.Color(GREY), f = (v) => v.toFixed(4);
  const m = K.patch(new THREE.MeshStandardMaterial({ map: K.turf.map, color: K.turf.color, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), {
    head: 'attribute float born;varying float vB;uniform float uGrow;uniform sampler2D uMap,uChoc,uWool;uniform vec4 uBox;', vertex: 'vB=born;transformed.y=mix(.004,transformed.y,smoothstep(0.,.35,uGrow*1.45-born));',
    color: `diffuseColor.rgb*=1.+.13*sin(vW.x*1.7+1.6*sin(vW.z*1.3))*sin(vW.z*2.1+1.2*sin(vW.x*.9)); vec4 tP; float mG,mC,mW,thick; vec2 slope=vec2(0.); {
      float come=uGrow*1.45-vB,late=1.4*(1.-smoothstep(0.,.45,come)); vec2 at=(vW.xz-uBox.xy)/uBox.zw; tP=texture2D(uMap,at); vec3 grass=diffuseColor.rgb;
      float tip=clamp(dot(grass,vec3(.4,.8,.1))*2.2,0.,1.),vF=clamp((tP.r-late)/1.05,0.,1.)*tP.a; mG=smoothstep(.04,.80,vF+.40*(tip-.45)*(1.-vF))*smoothstep(0.,.12,vF); grass=mix(vec3(${f(grey.r)},${f(grey.g)},${f(grey.b)}),grass,smoothstep(.03,.85,vF));
      // Chocolate: a thick, smooth edge; the pieces of the bar still show further in. The blades nearest to it bend over it
      float c=tP.g-late*.8; vec2 e=vec2(.05,0.); slope=vec2(texture2D(uMap,at+e.xy/uBox.zw).g-texture2D(uMap,at-e.xy/uBox.zw).g,texture2D(uMap,at+e.yx/uBox.zw).g-texture2D(uMap,at-e.yx/uBox.zw).g)/.1;
      mC=smoothstep(0.,.022,c-.024*smoothstep(.45,.95,tip)*smoothstep(-.3,.25,tP.r))*smoothstep(.0,.35,tP.a); thick=1.-smoothstep(0.,.17,c); slope*=thick*mC;
      vec3 bar=texture2D(uChoc,vec2(vW.x,-vW.z)*1.35+.13*slope).rgb,melt=vec3(.200,.088,.044)*(1.+.25*sin(vW.x*5.+3.*sin(vW.z*3.1))*sin(vW.z*4.3)); vec3 choc=mix(melt,bar,smoothstep(.16,.46,c));
      // Knitting: whole stitches, or none. Row after row has come undone, one further than the next; where it is loose the blades come up between the stitches
      vec2 knit=vec2(vW.x,-vW.z)*1.6,st=knit*8.; st.y-=.95*abs(fract(st.x)-.5)-.2; vec2 cell=floor(st),mid=(cell+.5)/12.8; mid.y=-mid.y; float row=h3(vec3(3.,cell.y,1.)),q=texture2D(uMap,(mid-uBox.xy)/uBox.zw).b-late-.40*row*row-.07*h3(vec3(cell,3.)); vec3 yarn=texture2D(uWool,knit).rgb;
      float loose=smoothstep(.42,.0,q),bit=h3(vec3(cell,7.)); mW=step(0.,q)*step(bit*.35,tP.a)*step(.30*loose,bit+.12); mW*=1.-smoothstep(.50-.12*loose,.62-.12*loose,tip)*smoothstep(.25,1.,loose)*mG;
      vec3 all=grass; float a=mG; all=mix(all,yarn*(.78+.22*smoothstep(0.,.25,q)),mW/max(1e-3,mW+a*(1.-mW))); a=mW+a*(1.-mW); float shade=smoothstep(.10,0.,-c)*(1.-mC); all*=1.-.42*shade; all=mix(all,choc,mC/max(1e-3,mC+a*(1.-mC))); a=mC+a*(1.-mC); if(a<.004)discard; diffuseColor=vec4(all,a); }`,
    rough: 'roughnessFactor=mix(1.,.34+.36*(1.-thick),mC);',
    emissive: `{ normal=normalize(normal+mat3(viewMatrix)*vec3(-slope.x*1.5,0.,-slope.y*1.5)); vec3 V=normalize(vViewPosition),R=inverseTransformDirection(reflect(-V,normal),viewMatrix); totalEmissiveRadiance+=mC*smoothstep(.55,.85,R.y)*(.05+.16*thick)*vec3(1.,.86,.74);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,1.,.8)*pow(1.-max(0.,dot(normal,V)),3.)*.16*(1.-mC)*(1.-mW); }`,
  });
  const before = m.onBeforeCompile; m.onBeforeCompile = (s) => { before(s); Object.assign(s.uniforms, U); };
  const u = new Float32Array(P.length / 3 * 2); for (let i = 0; i < u.length / 2; i++) { u[i * 2] = P[i * 3] / 3.4; u[i * 2 + 1] = -P[i * 3 + 2] / 3.4; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = -1; parent.add(mesh);
  // What the feet feel, from the same picture
  const read = (k, x, z) => { const a = clamp((x - X0) / w * N - .5, 0, N - 1.001), b = clamp((z - Z0) / d * N - .5, 0, N - 1.001), i = Math.floor(a), j = Math.floor(b), q = j * N + i, G = F[k]; return lerp(lerp(G[q], G[q + 1], a - i), lerp(G[q + N], G[q + N + 1], a - i), b - j); };
  const ground = (kind, snd, tune, top, x, z, wide) => ({ x, z, wide, edge: (X, Z) => read(kind, X, Z) - (kind ? .02 : EDGE), top, h: top, snd, tune });
  const solids = [ground(1, 'stone', 'choc', TOP + .002, MID[0], MID[1], 5.8), ground(2, 'grass', 'wool', TOP + .001, MID[0], MID[1], 5.8), ground(0, 'grass', 'meadow', TOP, MID[0], MID[1], 5.8), { x: KNOLL.x, z: KNOLL.z, r: KNOLL.r - .12, top: KNOLL.h + TOP, h: KNOLL.h, high: (x, z) => TOP + hill(x, z), snd: 'grass', tune: 'meadow' }];
  return { mesh, solids: solids.slice(0, 3), /** This one waits until nobody stands there. */ knoll: solids[3], set grow(v) { U.uGrow.value = v; mesh.visible = v > 0; }, get grow() { return U.uGrow.value; } };
}
