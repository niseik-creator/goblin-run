// The candy orchestra: a round accordion of red and cream paper with a padded top and five golden horns round it. He who lands on it squashes the bellows flat; the horns blow
// an orchestra stab, one after another, and it throws him up again, so that one can go on without pressing. Two draws: the body, which knows its shape when it is squashed, and the horns.
import * as THREE from 'three';
import * as K from './candy.js';
import { clamp, lerp, smooth } from './geo.js';

const { sin, cos, PI, exp, min, max, hypot, abs, floor } = Math, TAU = PI * 2, SIZE = 1.15, STEP = 1 / 120;
const FOOT = .075, HIGH = .37, FLAT = .11, PAD = .195; // the height of the foot, of the bellows at rest and squashed, and of the cushion
/** The horns, the lowest first: where round it, how large, how far it leans out. The large ones stand at the back. */
const HORNS = [[PI + .36, 1.0, .40], [PI - .66, .87, .46], [PI + 1.56, .76, .54], [.98, .67, .60], [-.62, .59, .66]].map(([at, size, lean]) => ({ at, size, lean, wait: 0, loud: 0, e: 0, m: new THREE.Matrix4() }));
const HOLD = .12, GAP = .034, FLY = [.88, 1.16], LEAST = [.76, 1.0]; // seconds: pressed flat, from horn to horn, in the air by itself and when one presses, and the shortest of those when he comes down in time with the pole

/** What it is made of. `sort`: 0 plain, 1 gold, 2 pleated paper, 3 velvet, 4 the dark inside of a horn; then how far round it in turns, and how far along the folds. */
const LOOK = {
  head: 'attribute vec3 sort;varying vec3 vS;', vertex: 'vS=sort;',
  color: `if(vS.x>1.5&&vS.x<2.5){ float a=vS.y*16.,w=fwidth(a)*.75+.012,q=abs(fract(a)-.5),k=smoothstep(.25-w,.25+w,q),fold=abs(fract(vS.z)-.5)*2.;
      diffuseColor.rgb=mix(vec3(.44,.006,.022),vec3(1.,.80,.56),k)*(1.+.035*sin(vS.y*603.19));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.012,.02),smoothstep(.22,.90,fold)*.95); }
    if(vS.x>2.5&&vS.x<3.5)diffuseColor.rgb*=.93+.14*h3(floor(vW*190.));`,
  rough: 'roughnessFactor=vS.x>.5&&vS.x<1.5?.46:vS.x>2.5&&vS.x<3.5?1.:.62;',
  emissive: `{ vec3 V=normalize(vViewPosition),N=normalize(vNormal);float f=pow(1.-max(0.,dot(N,V)),2.2);vec3 R=inverseTransformDirection(reflect(-V,N),viewMatrix);
    if(vS.x>.5&&vS.x<1.5){ float sky=smoothstep(-.55,.95,R.y),band=smoothstep(.30,.62,R.y)*(1.-smoothstep(.70,.95,R.y))*smoothstep(-.5,.5,R.x+.25);
      totalEmissiveRadiance+=mix(vec3(.13,.030,.004),vec3(.46,.235,.035),sky)*.62+vec3(1.,.80,.42)*band*.30+vec3(1.,.55,.18)*f*.16; }
    else if(vS.x>2.5&&vS.x<3.5)totalEmissiveRadiance+=diffuseColor.rgb*(.05+.75*f)+vec3(.30,.04,.09)*f*f;
    else if(vS.x<3.5)totalEmissiveRadiance+=(diffuseColor.rgb*.5+.04)*vec3(.9,.75,1.)*f*.42+vec3(.32)*smoothstep(.62,.8,R.y)*smoothstep(.2,.4,R.x)*(1.-smoothstep(.55,.72,R.x))*step(vS.x,.5); }`,
};

function whole(P, S, C, I, seam) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('sort', new THREE.Float32BufferAttribute(S, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); seam?.(g.attributes.normal.array); return g; }
/** A turned shape from rows of [radius, height, sort, along, colour], from below upwards; `wave(angle, row)` moves a point: [outwards, up]. */
function turn(rows, n, wave = null) {
  const P = [], S = [], C = [], I = [], c = new THREE.Color();
  for (const [j, [r, y, sort, v, colour]] of rows.entries()) for (let i = 0; i <= n; i++) { const a = i / n * TAU, [dr, dy] = wave ? wave(a, j) : [0, 0]; P.push(sin(a) * (r + dr), y + dy, cos(a) * (r + dr)); S.push(sort, i / n, v); c.set(colour).toArray(C, C.length); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; if (rows[j][0] > 0) I.push(a, b, d); if (rows[j + 1][0] > 0) I.push(b, e, d); }
  return whole(P, S, C, I, (N) => { for (let j = 0; j < rows.length; j++) { const a = j * (n + 1) * 3, b = a + n * 3, s = [0, 1, 2].map((k) => N[a + k] + N[b + k]), l = hypot(...s) || 1; for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = s[k] / l; } });
}

/** The body, squashed by `s` (0 to 1). Always the same points, so that one shape can turn into the other. */
function body(s) {
  const out = .055 * s, y0 = FOOT, y1 = y0 + lerp(HIGH, FLAT, s), DARK = '#26090f', GOLD = '#c9801d', RED = '#96091f', folds = 4, list = [];
  list.push(turn([[.70, 0, 0, 0, DARK], [.745, .018, 0, 0, DARK], [.745, .048, 0, 0, DARK], [.72, FOOT - .004, 0, 0, DARK], [.695, FOOT + .006, 1, 0, GOLD], [.655, FOOT + .012, 1, 0, GOLD], [.54, FOOT + .004, 0, 0, DARK]], 40));
  const rows = []; for (let i = 0; i <= folds; i++) { const y = lerp(y0, y1, i / folds); rows.push([.535 - out * .4, y, 2, i, '#fff']); if (i < folds) for (const [k, r] of [[.30, .632], [.44, .668], [.56, .668], [.70, .632]]) rows.push([r + out * (r > .65 ? 1 : .6), lerp(y, lerp(y0, y1, (i + 1) / folds), k), 2, i + k, '#fff']); }
  list.push(turn(rows, 48));
  // The cushion sits in a golden hoop; seams run to the button in the middle. Under a weight it is hollow
  const Y = y1 + .004, soft = .035 * s, seam = (a, k) => -(max(0, 1 - abs(sin(a * 4)) * 2.4) ** 2) * k;
  list.push(turn([[.56, Y - .012, 1, 0, GOLD], [.632, Y - .004, 1, 0, GOLD], [.652, Y + .018, 1, 0, GOLD], [.640, Y + .040, 1, 0, GOLD], [.600, Y + .046, 1, 0, GOLD]], 40));
  const puff = [[.605, .044], [.640 + soft, .080], [.632 + soft, .122], [.575 + soft * .6, .162], [.47, .188], [.34, .195], [.21, .186], [.115, .165], [.075, .150]], deep = [0, .016, .026, .034, .036, .034, .028, .012, 0];
  list.push(turn(puff.map(([r, y]) => [r, Y + y - soft * smooth(.62, .1, r) * 1.6, 3, 0, RED]), 48, (a, j) => [seam(a, deep[j] * .6), seam(a, deep[j])]));
  const B = Y + .150 - soft * 1.6; list.push(turn([[.082, B - .004, 1, 0, GOLD], [.080, B + .016, 1, 0, GOLD], [.05, B + .030, 1, 0, GOLD], [0, B + .034, 1, 0, GOLD]], 14));
  return K.merge(list);
}
/** How high he stands on it. */
const height = (s) => (FOOT + lerp(HIGH, FLAT, s) + PAD - .056 * s) * SIZE;

/** One horn, 1 high: a tube that comes out of the foot, makes a loop and opens upwards into a wide bell. `flare`: how much of the bell a point is. */
function horn() {
  const path = new THREE.CatmullRomCurve3([[0, .0, -.10], [0, .10, -.03], [.02, .24, .085], [.075, .36, .10], [.085, .43, .0], [.055, .37, -.095], [.0, .24, -.075], [-.035, .22, .03], [-.02, .36, .075], [0, .52, .05], [0, .64, .045]].map((p) => new THREE.Vector3(...p))), GOLD = '#d18a22', EDGE = '#e6a63a', IN = '#6b2c08';
  const T = new THREE.TubeGeometry(path, 30, .044, 7), n = T.attributes.position.count, tone = new THREE.Color(GOLD).toArray(), tube = whole([...T.attributes.position.array], Array.from({ length: n * 3 }, (_, i) => (i % 3 ? 0 : 1)), Array.from({ length: n * 3 }, (_, i) => tone[i % 3]), [...T.index.array]); tube.setAttribute('normal', T.attributes.normal.clone());
  const bell = turn([[.046, .0, 1, 0, GOLD], [.068, .012, 1, 0, EDGE], [.068, .036, 1, 0, EDGE], [.053, .048, 1, 0, GOLD], [.068, .12, 1, 0, GOLD], [.105, .195, 1, 0, GOLD], [.172, .262, 1, 0, GOLD], [.262, .312, 1, 0, EDGE], [.286, .326, 1, 0, EDGE], [.280, .345, 1, 0, EDGE], [.254, .338, 1, 0, EDGE], [.160, .282, 1, 0, '#b06a18'], [.092, .205, 1, 0, IN], [.092, .205, 4, 0, IN], [.042, .10, 4, 0, '#2a0d04'], [0, .09, 4, 0, '#1c0803']], 20).translate(0, .62, .045);
  const g = K.merge([tube, bell]), p = g.attributes.position, f = new Float32Array(p.count); for (let i = 0; i < p.count; i++) f[i] = smooth(.70, .97, p.getY(i)); g.setAttribute('flare', new THREE.BufferAttribute(f, 1)); return g;
}
const MOUTH = new THREE.Vector3(0, .95, .045);

/** Golden notes, rings and stars that fly out of the horns. */
const MANY = 48;
function gust() {
  const at = new THREE.BufferAttribute(new Float32Array(MANY * 3), 3), way = new THREE.BufferAttribute(new Float32Array(MANY * 3), 3), life = new THREE.BufferAttribute(new Float32Array(MANY * 4).fill(-99), 4), g = new THREE.BufferGeometry(); g.setAttribute('position', at); g.setAttribute('way', way); g.setAttribute('life', life);
  const uniforms = { t: { value: 0 }, px: { value: 800 } }, m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px;attribute vec3 way;attribute vec4 life;varying float a,sort,lean;
      void main(){float k=(t-life.x)/max(.01,life.y),e=1.-pow(1.-clamp(k,0.,1.),2.6);sort=life.w;vec3 q=position+way*e;q.y+=.30*k*k;q.x+=.07*sin(k*9.+life.x*40.)*k;
        a=k>0.&&k<1.?smoothstep(0.,.10,k)*(1.-smoothstep(.62,1.,k)):0.;lean=.30*sin(k*7.+life.x*31.);vec4 p=modelViewMatrix*vec4(q,1.);gl_Position=a>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);
        gl_PointSize=life.z*(.45+.55*min(1.,k*5.)+(sort<.5?1.1*k:0.))*projectionMatrix[1][1]*px/gl_Position.w;}`,
    fragmentShader: `varying float a,sort,lean;
      float bar(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
      float head(vec2 p){p=mat2(.9,-.42,.42,.9)*p;return (length(p/vec2(.21,.155))-1.)*.155;}
      void main(){vec2 p=(gl_PointCoord*2.-1.)*vec2(1.,-1.);float c=cos(lean),s=sin(lean),d;p=mat2(c,-s,s,c)*p;
        if(sort<.5)d=abs(length(p)-.62)-.055;
        else if(sort<1.5)d=min(min(head(p-vec2(-.16,-.48)),bar(p,vec2(.02,-.42),vec2(.02,.55),.045)),bar(p,vec2(.03,.52),vec2(.33,.18),.07));
        else if(sort<2.5)d=min(min(min(head(p-vec2(-.44,-.48)),head(p-vec2(.26,-.40))),min(bar(p,vec2(-.27,-.42),vec2(-.27,.42),.045),bar(p,vec2(.43,-.34),vec2(.43,.50),.045))),bar(p,vec2(-.27,.42),vec2(.43,.50),.085));
        else{vec2 q=abs(p);d=(q.x+q.y+5.*q.x*q.y-.62)*.4;}
        float w=fwidth(d)+.012,m=1.-smoothstep(-w,w,d),halo=exp(-max(0.,d)*7.)*.42*(1.-smoothstep(.72,1.,length(p)));
        vec3 gold=mix(vec3(1.,.55,.05),vec3(1.,.93,.62),smoothstep(-.5,.6,p.y+p.x*.4));gl_FragColor=vec4(mix(vec3(1.,.52,.06),gold,m),max(m,halo)*a);}` }));
  m.frustumCulled = false; m.renderOrder = 3; m.visible = false; let next = 0, till = -1;
  return { m, fire(p, d, size, sort, wait, long) { const i = next++ % MANY, t = uniforms.t.value; at.setXYZ(i, p.x, p.y, p.z); way.setXYZ(i, d.x, d.y, d.z); life.setXYZW(i, t + wait, long, size, sort); at.needsUpdate = way.needsUpdate = life.needsUpdate = true; till = max(till, t + wait + long); m.visible = true; },
    update(dt, height, held) { uniforms.t.value += dt; uniforms.px.value = height / 2; if (!held && uniforms.t.value > till) m.visible = false; }, clear() { life.array.fill(-99); life.needsUpdate = true; till = -1; m.visible = false; } };
}

/** How long he flies from height `a` until he comes down to `b`, when he leaves with `v`; the pull is that of the game. */
const flight = (v, a, b) => { let y = a, t = 0; do { v -= (abs(v) < 2.2 ? 12 : v > 0 ? 19 : 23) * STEP; y += v * STEP; t += STEP; } while ((v > 0 || y > b) && t < 3); return t; };
const speed = (T, a, b) => { let lo = 4, hi = 12; for (let i = 0; i < 16; i++) { const v = (lo + hi) / 2; if (flight(v, a, b) < T) lo = v; else hi = v; } return hi; };

/** Stands at (x, z). `pole`: it breathes along while that plays. */
export function makeOrgan(parent, solids, x, z, pole) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.scale.setScalar(SIZE); parent.add(group);
  const paint = (more) => K.patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...LOOK, ...more });
  const shape = body(0), flat = body(1); shape.morphAttributes.position = [flat.attributes.position]; shape.morphAttributes.normal = [flat.attributes.normal];
  const bag = new THREE.Mesh(shape, paint()); bag.castShadow = bag.receiveShadow = true; group.add(bag);
  bag.customDepthMaterial = new THREE.MeshDepthMaterial(); // its own: all others share one, and a thing that squashes among them would change the shader of whatever comes after it
  const brass = horn(), blow = new THREE.InstancedBufferAttribute(new Float32Array(HORNS.length), 1); brass.setAttribute('blow', blow);
  const horns = new THREE.InstancedMesh(brass, paint({ head: `${LOOK.head}attribute float flare,blow;varying float vB;`, vertex: `${LOOK.vertex}vB=blow;transformed.xz+=(transformed.xz-vec2(0.,.045))*flare*blow*.34;`, emissive: `${LOOK.emissive}totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.35)*max(0.,vB)*(vS.x>3.5?2.2:.34);` }), HORNS.length); horns.customDepthMaterial = new THREE.MeshDepthMaterial(); horns.castShadow = horns.receiveShadow = true; group.add(horns);
  const air = gust(); group.add(air.m);
  const solid = { x, z, r: .74 * SIZE, top: height(0), h: height(0), snd: 'grass', tune: 'grey', throws: true }; // `throws`: nobody can stay on it. The party puts it among the solid things while it is there
  const O = new THREE.Object3D(), rnd = (a, b) => a + (b - a) * Math.random();
  let since = 9, held = false, on = false, push = 0, blown = 9, due = -1, note = {}, lead = 0, warm = false, still = false, count = 0, puff = 0, there = 0;
  /** How flat it is: 1 under him, then it springs up past its height and comes to rest. */
  const squash = () => (held ? smooth(0, .075, since) : since < 2 ? exp(-since * 5.2) * cos(since * 19) : 0);
  const place = () => {
    for (const [i, h] of HORNS.entries()) { const e = h.e, s = h.size * (1 + .21 * e) * (1 + .02 * puff), r = .70 + .05 * e; O.position.set(sin(h.at) * r, .02, cos(h.at) * r); O.rotation.set(h.lean + .26 * e, h.at, 0, 'YXZ'); O.scale.set(s, s * (1 + .10 * e), s); O.updateMatrix(); h.m.copy(O.matrix); horns.setMatrixAt(i, h.m); blow.setX(i, e); }
    horns.instanceMatrix.needsUpdate = blow.needsUpdate = true;
  };
  /** The horns blow, `lead` first and loudest, the others round the ring after it. */
  const sound = () => {
    blown = 0; for (const [i, h] of HORNS.entries()) {
      const k = (i - lead + 5) % 5, p = MOUTH.clone().applyMatrix4(h.m), d = new THREE.Vector3(0, 1, 0).transformDirection(h.m); h.wait = k * GAP; h.loud = k ? .52 : 1.12; d.y += .5;
      for (let n = 0; n < (k ? 2 : 5); n++) { const w = d.clone().multiplyScalar(rnd(.65, 1.25) * (k ? .8 : 1.15)); w.x += rnd(-.3, .3); w.z += rnd(-.3, .3); air.fire(p, w, n ? rnd(.20, .30) * (k ? 1 : 1.2) : .34, n ? 1 + (n + i + count) % 3 : 0, h.wait + n * .045, rnd(.85, 1.3)); }
    }
    count++;
  };
  const organ = {
    group, solid, horns: HORNS, x, z, get squash() { return squash(); }, get held() { return held; }, /** Seconds since the horns blew, and which one led. */ get blown() { return blown; }, get lead() { return lead; }, get still() { return still && !air.m.visible; }, /** All of it has come up: only then it throws him. */ get ready() { return there === 1; },
    warm(v) { warm = air.m.visible = v; group.visible = v || there > 0; group.scale.setScalar(SIZE * (v ? 1 : max(.001, there))); },
    /** How much of it is there, 0 to 1 (a little more while it bounces); `up`: is it to stay? */
    show(k, up) { group.visible = k > 0 || warm; if (!up && there === 1) { held = on = false; due = -1; } there = k; if (!warm) group.scale.setScalar(SIZE * max(.001, k)); if (k === 0) organ.clear(); },
    clear() { held = on = still = false; since = blown = 9; due = -1; for (const h of HORNS) h.e = 0; air.clear(); solid.top = height(0); },
    /** One step of the game. `here`: he is on it. `press`: jump was pressed. `stab()`: plays the sound and tells in how many seconds it is heard, and which note it is. `next(least)`: how long until he should come down again to be in time, or null. Gives the speed with which he is thrown up, or 0. */
    step(dt, here, press, stab, next) {
      if (there !== 1) { since += dt; solid.top = height(clamp(squash())) * min(1, there); return 0; }
      since += dt; let v = 0; if (here && !on) { note = stab() || {}; since = 0; held = true; due = note.wait ?? HOLD; push = clamp(due, .10, .17); } on = here;
      if (due >= 0 && (due -= dt) < 0) { lead = note.m === undefined ? (note.i ?? count) % 5 : clamp(floor((note.m - 74) / 2.4), 0, 4); sound(); }
      if (held && since >= push) { const k = press ? 1 : 0; held = false; since = 0; if (here) { v = speed(next(LEAST[k]) ?? FLY[k], solid.top, height(0)); on = false; } }
      solid.top = height(clamp(squash())); return v;
    },
    update(dt, view) {
      if (!group.visible) return;
      blown += dt; let busy = held || since < 1.6; const beat = pole?.on && pole.step !== null ? .5 - .5 * cos(pole.step / 4 * TAU) : 0; puff += (beat - puff) * (1 - exp(-dt * 12)); if (puff < .002) puff = 0;
      for (const h of HORNS) { const t = blown - h.wait; h.e = t < 0 || t > 1.4 ? 0 : h.loud * smooth(0, .045, t) * (exp(-t * 6.5) + .30 * exp(-t * 3.2) * sin(t * 26)); if (t < 1.4) busy = true; }
      air.update(dt, view, warm); if (!busy && !puff && still) return; bag.morphTargetInfluences[0] = max(-.45, squash()) + .10 * puff; place(); still = !busy && !puff;
    },
  };
  place(); horns.computeBoundingSphere(); horns.boundingSphere.radius *= 1.3; /* they swell */ return organ;
}
