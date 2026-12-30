// The ground that comes out of the pole's lawn in beat 2: more grass, chocolate that has melted and runs out between the blades, and knitting that comes undone at its edge.
// One mesh for all of it. How far every place lies inside each of the three is painted into a small picture; the edges, the thickness and the mixing are done from that in the shader.
import * as THREE from 'three';
import * as K from './candy.js';
import { FLOORS, pattern } from './floors.js';
import { lerp, smooth } from './geo.js';

const { min, max, hypot, abs, sin, cos, exp, sqrt } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const X0 = -11.62, X1 = -3.0, Z0 = -5.5, Z1 = 4.9, N = 256, GREY = 0x918a89, EDGE = .30; // the outline that counts for feet lies a little inside
/** Blobs and arms: [x, z, radius, when it is reached (0-1)]. Neighbours in a chain are joined by an arm that tapers. */
const GRASS = [[[-8.9, 1.2, 1.5, 0], [-8.75, 2.45, 1.55, .3], [-7.3, 3.2, .95, .55], [-6.6, 2.7, .6, .6]], [[-8.75, 2.45, 1.3, .3], [-10.35, 1.5, 1.35, .5]], [[-6.9, -2.2, 1.0, 0], [-6.15, -3.1, 1.15, .3]], [[-9.4, -2.6, 1.2, 0], [-9.7, -4.1, 1.15, .4]], [[-5.7, .4, .9, 0], [-4.75, .55, .75, .35]], [[-6.75, 3.05, 1.2, .3], [-6.0, 1.5, 1.25, .1], [-5.45, 2.35, 1.15, .4], [-4.1, 1.85, .95, .6], [-3.95, 3.1, .85, .7], [-5.0, 3.75, .8, .7]]];
const CHOC = [[[-5.75, -1.55, .55, .02], [-4.95, -1.45, 1.12, .2], [-4.45, -.55, .72, .32], [-4.55, .35, .34, .45], [-4.95, 1.05, .30, .55], [-5.35, 1.62, .40, .65], [-5.95, 1.98, .20, .78], [-6.25, 2.42, .10, .86]], [[-4.95, 1.05, .22, .55], [-4.35, 1.55, .20, .72], [-4.2, 2.05, .13, .8]], [[-5.35, 1.62, .3, .65], [-5.2, 2.3, .15, .82]],
  [[-7.2, -4.0, .16, .30], [-7.85, -4.15, .82, .4], [-8.8, -4.35, .42, .5], [-9.55, -3.75, .40, .58], [-10.25, -3.2, .85, .66], [-10.75, -2.2, .24, .78], [-10.7, -1.55, .12, .86]],
  [[-5.0, 2.72, .11, .9]], [[-6.42, 2.78, .09, .92]], [[-4.05, 2.45, .09, .9]], [[-5.95, -2.35, .16, .4]], [[-6.55, -3.75, .20, .46]], [[-6.05, -4.0, .10, .5]], [[-10.55, -1.05, .10, .92]], [[-9.05, -3.45, .12, .7]], [[-3.55, -.2, .13, .6]]]; // the last ones are drops
const WOOL = [[[-5.45, 2.62, .72, .35], [-4.75, 2.85, .98, .5], [-4.15, 2.35, .55, .65]], [[-4.75, 2.95, .8, .5], [-5.35, 3.55, .5, .7]]];
/** A little hill of grass, and the chocolate that swells where the slab has broken out of it. */
const KNOLL = { x: -8.62, z: 2.42, r: 1.15, h: .27 };

const near = (x, z, list) => { // distance inside, and when that place is reached
  let d = -9, at = 1; const join = (e, t) => { const k = .22, h = clamp(.5 + .5 * (e - d) / k); if (e > d - .5) at = lerp(at, t, h); d = lerp(d, e, h) + k * h * (1 - h); };
  for (const chain of list) { if (chain.length === 1) { const [a, b, r, t] = chain[0]; join(r - hypot(x - a, z - b), t); }
    for (let i = 1; i < chain.length; i++) { const [a, b, r, t] = chain[i - 1], [c, e, s, u] = chain[i], p = c - a, q = e - b, k = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)), m = k * k * (3 - 2 * k); join(lerp(r, s, m) - hypot(x - a - p * k, z - b - q * k), lerp(t, u, k)); } }
  return [d, at];
};
/** `x`, `z`: anywhere. How far inside each of the three it is, in metres. */
export const inside = {
  grass: (x, z) => near(x, z, GRASS)[0] + .16 * K.noise(x * 1.5, z * 1.5, 3) + .07 * K.noise(x * 4, z * 4, 5),
  choc: (x, z) => near(x, z, CHOC)[0] + .07 * K.noise(x * 2.3, z * 2.3, 8) + .025 * K.noise(x * 6, z * 6, 2),
  wool: (x, z) => near(x, z, WOOL)[0] + .12 * K.noise(x * 1.7, z * 1.7, 12),
};
export const hill = (x, z) => KNOLL.h * smooth(KNOLL.r, .32, hypot(x - KNOLL.x, z - KNOLL.z));
export const TOP = .034;

export function makePatch(parent) {
  // The picture: grass, chocolate, knitting, and how much is left of it towards the grey
  const F = [0, 1, 2].map(() => new Float32Array(N * N)), px = new Uint16Array(N * N * 4), half = THREE.DataUtils.toHalfFloat, w = X1 - X0, d = Z1 - Z0; const far = (x, z) => smooth(5.75, 4.55, hypot((x + 7.75) * 1.12, (z + .55) * .98) + .35 * K.noise(x * 1.2, z * 1.2, 21));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + .5) / N * w, z = Z0 + (j + .5) / N * d, rim = min(1, min(x - X0, X1 - x, z - Z0, Z1 - z) / .3); [inside.grass(x, z), inside.choc(x, z), inside.wool(x, z), rim * far(x, z)].forEach((v, k) => { if (k < 3) F[k][j * N + i] = v; px[(j * N + i) * 4 + k] = half(clamp(v, -1.5, 1.5)); }); }
  const map = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  // The cloth: only where there is something, a little raised; every point knows when the ground gets there
  const cell = .30, nx = Math.round(w / cell), nz = Math.round(d / cell), P = [], B = [], I = [], id = new Map(), full = (x, z) => max(inside.grass(x, z), inside.choc(x, z), inside.wool(x, z));
  const put = (i, j) => { const k = i * 999 + j; if (!id.has(k)) { const x = X0 + i / nx * w, z = Z0 + j / nz * d, all = [GRASS, CHOC, WOOL].map((l) => near(x, z, l)), c = all[1][0], best = c > -.12 ? all[1] : all[2][0] > all[0][0] ? all[2] : all[0]; id.set(k, P.length / 3); P.push(x, .006 + .028 * smooth(0, .35, full(x, z)) + hill(x, z), z); B.push(best[1]); } return id.get(k); };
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
  const solids = [ground(1, 'stone', 'choc', TOP + .002, -7.4, -.9, 4.6), ground(2, 'grass', 'wool', TOP + .001, -4.9, 2.9, 2.2), ground(0, 'grass', 'meadow', TOP, -7.6, -.4, 5.2), { x: KNOLL.x, z: KNOLL.z, r: KNOLL.r - .12, top: KNOLL.h + TOP, h: KNOLL.h, high: (x, z) => TOP + hill(x, z), snd: 'grass', tune: 'meadow' }];
  return { mesh, solids: solids.slice(0, 3), /** This one waits until nobody stands there. */ knoll: solids[3], set grow(v) { U.uGrow.value = v; mesh.visible = v > 0; }, get grow() { return U.uGrow.value; } };
}
