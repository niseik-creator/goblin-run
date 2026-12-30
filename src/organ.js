// The candy orchestra: a round accordion of red and cream paper with a padded top and five golden horns round it. After the ONE of a bar it lies there flat and spent, and one can walk on it.
// Beat by beat it fills: the bellows swell, the horns stand up, every third lamp round the hoop comes on, and golden sparks are drawn in. With the fourth beat a crown of light stands over it: now!
// On the ONE it shoots up whoever is on it, with an orchestra stab. Three draws: the body, which knows its shape when it is squashed, the horns, and the light.
import * as THREE from 'three';
import * as K from './candy.js';
import { clamp, lerp, smooth } from './geo.js';

const { sin, cos, PI, exp, min, max, hypot, abs, floor } = Math, TAU = PI * 2, SIZE = 1.15, STEP = 1 / 120;
const FOOT = .075, HIGH = .37, FLAT = .11, PAD = .195; // the height of the foot, of the bellows at rest and squashed, and of the cushion
/** The horns, the lowest first: where round it, how large, how far it leans out. The large ones stand at the back. */
const HORNS = [[PI + .36, 1.0, .40], [PI - .66, .87, .46], [PI + 1.56, .76, .54], [.98, .67, .60], [-.62, .59, .66]].map(([at, size, lean]) => ({ at, size, lean, wait: 0, loud: 0, e: 0, m: new THREE.Matrix4() }));
const GAP = .034, S8 = 60 / 96 / 4, BAR = 16, OPEN = 12; // seconds from horn to horn, and in a sixteenth of the pole's beat; sixteenths in a bar, and where in it the light stands
const GRIP = .30, LATE = .15, SOON = .09, DOWN = 12.5; // seconds before the ONE when he who stands on it is pressed down and the stab is ordered; how long after the ONE it still throws, and how soon then; the sixteenth of the bar in which he comes down again
/** How flat it lies in each beat of the bar: 1 is squashed, below 0 swollen. A little over 1: low enough to walk up on it. */
const FILL = [1.06, .62, .16, -.40], LAMPS = 12;

/** What it is made of. `sort`: 0 plain, 1 gold, 2 pleated paper, 3 velvet, 4 the dark inside of a horn, 5 to 7 a lamp of the first, second and third beat; then how far round it in turns, and how far along the folds. */
const LOOK = {
  head: 'attribute vec3 sort;varying vec3 vS;uniform vec3 uLamp;uniform float uFull;', vertex: 'vS=sort;',
  color: `if(vS.x>1.5&&vS.x<2.5){ float a=vS.y*16.,w=fwidth(a)*.75+.012,q=abs(fract(a)-.5),k=smoothstep(.25-w,.25+w,q),fold=abs(fract(vS.z)-.5)*2.;
      diffuseColor.rgb=mix(vec3(.44,.006,.022),vec3(1.,.80,.56),k)*(1.+.035*sin(vS.y*603.19));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.012,.02),smoothstep(.22,.90,fold)*.95); }
    if(vS.x>2.5&&vS.x<3.5)diffuseColor.rgb*=.93+.14*h3(floor(vW*190.));`,
  rough: 'roughnessFactor=vS.x>.5&&vS.x<1.5?.46:vS.x>2.5&&vS.x<3.5?1.:.62;',
  emissive: `{ vec3 V=normalize(vViewPosition),N=normalize(vNormal);float f=pow(1.-max(0.,dot(N,V)),2.2);vec3 R=inverseTransformDirection(reflect(-V,N),viewMatrix);
    if(vS.x>.5&&vS.x<1.5){ float sky=smoothstep(-.55,.95,R.y),band=smoothstep(.30,.62,R.y)*(1.-smoothstep(.70,.95,R.y))*smoothstep(-.5,.5,R.x+.25);
      totalEmissiveRadiance+=mix(vec3(.13,.030,.004),vec3(.46,.235,.035),sky)*.62+vec3(1.,.80,.42)*band*.30+vec3(1.,.55,.18)*f*.16; }
    else if(vS.x>2.5&&vS.x<3.5)totalEmissiveRadiance+=diffuseColor.rgb*(.05+.75*f)+vec3(.30,.04,.09)*f*f;
    if(vS.x>4.5){ float on=vS.x<5.5?uLamp.x:vS.x<6.5?uLamp.y:uLamp.z; diffuseColor.rgb*=.35+.65*on; totalEmissiveRadiance+=mix(vec3(.05,.022,.008),vec3(1.25,.62,.10),on)+vec3(.55,.42,.22)*uFull*on; }
    if(vS.x>2.5&&vS.x<3.5)totalEmissiveRadiance+=vec3(.95,.36,.06)*(uFull*(.42+.5*f)+.10*(uLamp.x+uLamp.y+uLamp.z));
    if(vS.x>1.5&&vS.x<2.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.24)*(.10*(uLamp.x+uLamp.y+uLamp.z)+.35*uFull);
    if(vS.x<.5||(vS.x>1.5&&vS.x<2.5))totalEmissiveRadiance+=(diffuseColor.rgb*.5+.04)*vec3(.9,.75,1.)*f*.42+vec3(.32)*smoothstep(.62,.8,R.y)*smoothstep(.2,.4,R.x)*(1.-smoothstep(.55,.72,R.x))*step(vS.x,.5); }`,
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
  for (let i = 0; i < LAMPS; i++) { const a = (i + .5) / LAMPS * TAU, k = 5 + i % 3; list.push(turn([[.044, 0, k, 0, '#ffd9a0'], [.050, .018, k, 0, '#ffd9a0'], [.036, .044, k, 0, '#ffe9c4'], [0, .056, k, 0, '#ffe9c4']], 8).rotateX(.9).rotateY(a).translate(sin(a) * .645, Y + .020, cos(a) * .645)); }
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

/** The light: a crown that stands over the cushion while it is ready, a shine on the ground round it, and sparks that are drawn in to it beat by beat. All of it follows from the place in the bar: nothing is reckoned here for each picture. */
function shine() {
  const A = [], I = [], quad = (a, b, c, d) => I.push(a, b, c, b, d, c), N = 48, sheet = (rows, kind) => { const n = A.length / 4; for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) A.push(i / N * TAU, j / rows, 0, kind); for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const a = n + j * (N + 1) + i; quad(a, a + 1, a + N + 1, a + N + 2); } };
  sheet(1, 1); sheet(6, 0); for (let i = 0; i < 44; i++) { const n = A.length / 4, u = (i * .61803) % 1; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.push(u, x, y, 2 + i); quad(n, n + 1, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(A.length / 4 * 3), 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
  const U = { uStep: { value: 0 }, uFill: { value: 0 }, uFull: { value: 0 }, uTop: { value: .6 }, uTime: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 a;uniform float uStep,uFill,uFull,uTop,uTime;varying vec2 q;varying float kind,on;
      void main(){ kind=min(a.w,2.); q=a.xy; on=1.; vec4 p;
        if(a.w<.5){ float r=.60+.26*a.y*a.y,h=1.62*(.35+.65*uFull); p=modelViewMatrix*vec4(sin(a.x)*r,uTop-.06+a.y*h,cos(a.x)*r,1.); }
        else if(a.w<1.5){ float r=mix(.62,1.75,a.y); p=modelViewMatrix*vec4(sin(a.x)*r,.062,cos(a.x)*r,1.); }
        else { float i=a.w-2.,u=fract(sin(i*12.99)*4375.5),w=fract(sin(i*78.23)*1291.7),k=fract(uStep*.25+a.x),in_=k*k,full=step(.5,uFull);
          float r=mix(mix(2.0+.5*u,.58,in_),.18+.46*sqrt(u),full),t=w*6.2832+mix(1.5*in_,.5*k,full); // drawn in from all round; once it is full they rise in the crown
          p=modelViewMatrix*vec4(sin(t)*r,mix(mix(.12+1.1*u,uTop,in_),uTop+1.75*k,full),cos(t)*r,1.);
          on=smoothstep(0.,.25,k)*(1.-smoothstep(.86,1.,k))*step(w,mix(uFill,1.,full)); q=a.yz; p.xy+=a.yz*(.050+.045*u)*(.7+.6*in_)*on; }
        gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform float uFill,uFull,uTime;varying vec2 q;varying float kind,on;
      void main(){ vec3 gold=vec3(1.,.66,.16),pale=vec3(1.,.93,.70); float v; vec3 c;
        if(kind<.5){ float ray=.5+.5*sin(q.x*12.+uTime*.9),fine=.5+.5*sin(q.x*31.-uTime*1.7),top=.62+.38*ray; v=uFull*pow(max(0.,1.-q.y/top),1.25)*(.56+.34*ray+.14*fine)*smoothstep(0.,.05,q.y); c=mix(gold,pale,pow(1.-q.y,2.)*.8); }
        else if(kind<1.5){ float k=1.-q.y; v=k*k*(.16*uFill+.50*uFull); c=gold; }
        else { vec2 p=abs(q); float d=p.x+p.y+5.*p.x*p.y; v=on*(smoothstep(1.,.35,d)+.35*max(0.,1.-length(q))); c=mix(gold,pale,smoothstep(.7,.1,d)); }
        gl_FragColor=vec4(c*v,v*.62); }` }));
  m.frustumCulled = false; m.renderOrder = 2; m.visible = false; return { m, U };
}

/** How long he flies from height `a` until he comes down to `b`, when he leaves with `v`; the pull is that of the game. */
const flight = (v, a, b) => { let y = a, t = 0; do { v -= (abs(v) < 2.2 ? 12 : v > 0 ? 19 : 23) * STEP; y += v * STEP; t += STEP; } while ((v > 0 || y > b) && t < 3); return t; };
const speed = (T, a, b) => { let lo = 4, hi = 24; for (let i = 0; i < 16; i++) { const v = (lo + hi) / 2; if (flight(v, a, b) < T) lo = v; else hi = v; } return hi; };

/** Stands at (x, z). `pole`: it breathes along while that plays. */
export function makeOrgan(parent, solids, x, z, pole) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.scale.setScalar(SIZE); parent.add(group);
  const glow = { uLamp: { value: new THREE.Vector3() }, uFull: { value: 0 } }, paint = (more) => { const m = K.patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...LOOK, ...more }), made = m.onBeforeCompile; m.onBeforeCompile = (s) => { made(s); Object.assign(s.uniforms, glow); }; return m; };
  const shape = body(0), flat = body(1); shape.morphAttributes.position = [flat.attributes.position]; shape.morphAttributes.normal = [flat.attributes.normal];
  const bag = new THREE.Mesh(shape, paint()); bag.castShadow = bag.receiveShadow = true; group.add(bag);
  bag.customDepthMaterial = new THREE.MeshDepthMaterial(); // its own: all others share one, and a thing that squashes among them would change the shader of whatever comes after it
  const brass = horn(), blow = new THREE.InstancedBufferAttribute(new Float32Array(HORNS.length), 1); brass.setAttribute('blow', blow);
  const horns = new THREE.InstancedMesh(brass, paint({ head: `${LOOK.head}attribute float flare,blow;varying float vB;`, vertex: `${LOOK.vertex}vB=blow;transformed.xz+=(transformed.xz-vec2(0.,.045))*flare*blow*.34;`, emissive: `${LOOK.emissive}totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.35)*max(0.,vB)*(vS.x>3.5?2.2:.34);` }), HORNS.length); horns.customDepthMaterial = new THREE.MeshDepthMaterial(); horns.castShadow = horns.receiveShadow = true; group.add(horns);
  const air = gust(), light = shine(); group.add(air.m, light.m);
  const solid = { x, z, r: .74 * SIZE, top: height(0), h: height(0), snd: 'grass', tune: 'grey', throws: true }; // The party puts it among the solid things while it is there
  const O = new THREE.Object3D(), rnd = (a, b) => a + (b - a) * Math.random();
  let held = false, on = false, push = -1, blown = 9, due = -1, note = null, lead = 0, warm = false, still = false, count = 0, puff = 0, there = 0;
  let bar = 0, last = 0, sag = FILL[0], slip = 0, beat = 0, stand = 0, full = 0, popped = 9; // the sixteenth it is, the bar whose ONE has been; how flat it is, and how fast that changes; the beat it has filled to, how far the horns stand up, the light
  const lamp = glow.uLamp.value, phase = () => clamp(bar - last * BAR, 0, BAR);
  const NONE = {}, near = (a, b, k) => { const c = a + (b - a) * k; return abs(c - b) < .002 ? b : c; };
  const order = (stab) => { note = stab() || NONE; lead = note.m === undefined ? (note.i ?? count) % 5 : clamp(floor((note.m - 74) / 2.4), 0, 4); };
  /** Up with him: so fast that he comes down while it is ready again. */
  const go = (at) => { held = on = false; push = -1; note = null; slip = -34; beat = 0; return speed(clamp((DOWN + BAR - at) * S8 % (BAR * S8), 1.70, 2.0), solid.top, height(FILL[3])); };
  const place = () => {
    for (let i = 0; i < HORNS.length; i++) { const h = HORNS[i], w = h.e, e = w + .34 * full, s = h.size * (.90 + .13 * stand + .21 * w) * (1 + .02 * puff), r = .70 + .05 * w; O.position.set(sin(h.at) * r, .02, cos(h.at) * r); O.rotation.set(h.lean + .30 * (1 - stand) + .26 * w + full * .03 * sin(light.U.uTime.value * 34 + i * 2), h.at, 0, 'YXZ'); O.scale.set(s, s * (1 + .10 * w), s); O.updateMatrix(); h.m.copy(O.matrix); horns.setMatrixAt(i, h.m); blow.setX(i, e); }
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
    group, solid, horns: HORNS, x, z, get squash() { return sag; }, /** It has him in its grip, until the ONE. */ get held() { return held; }, /** Where in the bar it is, in sixteenths; how much of it is lit, and the crown. */ get phase() { return phase(); }, get lamps() { return lamp.toArray(); }, get crown() { return full; }, /** Seconds since it went off with nobody on it. */ get popped() { return popped; }, /** Seconds since the horns blew, and which one led. */ get blown() { return blown; }, get lead() { return lead; }, get still() { return still && !air.m.visible; }, /** All of it has come up: only then it throws him. */ get ready() { return there === 1; },
    warm(v) { warm = air.m.visible = light.m.visible = v; group.visible = v || there > 0; group.scale.setScalar(SIZE * (v ? 1 : max(.001, there))); },
    /** How much of it is there, 0 to 1 (a little more while it bounces); `up`: is it to stay? */
    show(k, up) { group.visible = k > 0 || warm; if (!up && there === 1) { held = on = false; due = push = -1; } if (k === 1 && there < 1) { last = floor(bar / BAR); on = false; } there = k; if (!warm) group.scale.setScalar(SIZE * max(.001, k)); if (k === 0) organ.clear(); },
    clear() { held = on = still = false; blown = popped = 9; due = push = -1; sag = FILL[0]; slip = beat = stand = full = 0; lamp.set(0, 0, 0); glow.uFull.value = 0; light.m.visible = warm; for (const h of HORNS) h.e = 0; air.clear(); solid.top = height(sag); },
    /** One step of the game. `here`: he is on it. `stab()`: orders the sound for the ONE, or for now if that has just gone by, and tells in how many seconds it is heard, and which note it is. Gives the speed with which he is thrown up, or 0. */
    step(dt, here, stab) {
      bar += dt / S8; popped += dt; const one = floor(bar / BAR) > last; if (one) last = floor(bar / BAR);
      if (there !== 1) { sag = FILL[0]; slip = 0; solid.top = height(sag) * min(1, there); return 0; }
      let v = 0; const at = phase(), left = (BAR - at) * S8, came = here && !on; on = here;
      if (came) slip += 5; // it gives a little under his feet
      if (!here) { held = false; push = -1; if (one) { popped = 0; slip = -9; beat = 0; } }
      else if (one) { if (!note) order(stab); due = 0; v = go(at); } // the ONE, and he is on it
      else if (push >= 0) { if ((push -= dt) < 0) v = go(at); }
      else if (came && at * S8 <= LATE) { order(stab); held = true; due = max(0, note.heard ?? 0); push = clamp(due, SOON, .17); } // a moment too late is still in time
      else { held = left <= GRIP || (held ? left < (BAR - OPEN) * S8 + .1 : came && at >= OPEN); if (left <= GRIP && !note) order(stab); }
      if (!here && note && !held) note = null;
      if (due >= 0 && (due -= dt) < 0) { due = -1; sound(); }
      // The bellows: every beat pumps them up a little further; under him they are pressed flat
      const now = held ? 0 : floor(at / 4); if (now > beat && now < 4) slip -= 1.2; beat = held ? beat : now;
      const goal = held ? 1.04 : FILL[now], stiff = held ? 2600 : 420; slip += ((goal - sag) * stiff - slip * (held ? 74 : 21)) * dt; sag += slip * dt; if (sag < -.62 || sag > 1.10) { sag = clamp(sag, -.62, 1.10); slip *= -.2; }
      solid.top = height(sag); return v;
    },
    /** `pole.step` is what is heard, or the pole's own clock without sound: the bar follows it. */
    update(dt, view) {
      if (pole?.on && pole.step !== null) { const leap = pole.step - bar; bar = pole.step; if (leap < -1.5 || leap > 8) { last = floor(bar / BAR); if (push < 0) { held = false; note = null; } } }
      if (!group.visible) return;
      const at = phase(), whole = there === 1, open = whole && at >= OPEN, ease = 1 - exp(-dt * (at >= 4 ? 26 : 34));
      for (let k = 0; k < 3; k++) lamp.setComponent(k, near(lamp.getComponent(k), whole && at >= 4 * (k + 1) ? 1 : 0, ease));
      full = near(full, open ? .90 + .10 * cos(at * PI / 2) : 0, 1 - exp(-dt * (open ? 16 : 45))); glow.uFull.value = full; stand = near(stand, whole ? floor(at / 4) / 3 : 0, 1 - exp(-dt * 11));
      const U = light.U; U.uTime.value += dt; U.uStep.value = at; U.uFill.value = whole ? smooth(2, OPEN, at) * (at < BAR ? 1 : 0) : 0; U.uFull.value = full; U.uTop.value = solid.top / SIZE; light.m.visible = warm || U.uFill.value > 0 || full > 0;
      blown += dt; const throb = pole?.on && pole.step !== null ? .5 - .5 * cos(pole.step / 4 * TAU) : 0; puff = near(puff, throb, 1 - exp(-dt * 12)); let busy = whole;
      for (const h of HORNS) { const t = blown - h.wait; h.e = t < 0 || t > 1.4 ? 0 : h.loud * smooth(0, .045, t) * (exp(-t * 6.5) + .30 * exp(-t * 3.2) * sin(t * 26)); if (popped < .5) h.e += .22 * exp(-popped * 12) * sin(min(PI, popped * 26)); if (t < 1.4) busy = true; }
      air.update(dt, view, warm); if (!busy && still) return; bag.morphTargetInfluences[0] = sag + .05 * puff; place(); still = !busy;
    },
  };
  place(); horns.computeBoundingSphere(); horns.boundingSphere.radius *= 1.3; /* they swell */ return organ;
}
