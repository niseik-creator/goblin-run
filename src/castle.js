// The castle at the end of the arena: towers of soft lilac stone under pink and violet tiles, the logo of the game, and the portal, whose spiral shows which world lies behind it.
// Its small sibling, the gate that leads back from the worlds, is made of the same things.
import * as THREE from 'three';
import * as K from './candy.js';
import { lerp, smooth, surface } from './geo.js';
import { makeLogo } from './logo3d.js';
import { stone, outline, shaft, block, curtain, finish } from './stone.js';

const { sin, cos, PI, abs, hypot, floor, max, min } = Math, TAU = PI * 2, V = (...p) => new THREE.Vector3(...p);
const GROUND = 1.1, FOOT = GROUND - .35, GOLD = 0xf2b544, PLUM = 0x3b2048;
const hash = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };

/** Stone: darker at the foot, and darker again below `eaves`, where something stands out over it. */
const WALL = new THREE.Color(0xe3cfdc), LOW = new THREE.Color(0x9a80a6), FAR = new THREE.Color(0xa78fc4);
const walls = (eaves, far = 0, ground = GROUND) => (x, y, z, k) => { k.copy(WALL).lerp(FAR, far).lerp(LOW, .75 * smooth(ground + 1.3, ground - .1, y)); k.multiplyScalar(1 - .42 * smooth(eaves - .75, eaves - .02, y)); };
const pale = (n) => new THREE.Color(0xf0dfe6).lerp(new THREE.Color(0xc3a9cf), hash(n, 4)).getHex(), dark = (n) => new THREE.Color(0x4a2a58).lerp(new THREE.Color(0x6d4478), hash(n, 6)).getHex();

const star = (R, r, deep) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: deep, bevelSize: R * .14, bevelThickness: R * .16, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -deep / 2); };

/** A tall roof that flares over the eaves, laid with rounded tiles, its tip a little askew; what is not stone goes to `out`. Returns where the tip is. */
function roof(S, out, x, y, z, R, H, { rows = 12, round = 20, a = 0xd0479f, b = 0x7a45cc, lean = .3, turn = 0, trim = true } = {}) {
  const line = new THREE.CatmullRomCurve3([[1.0, 0], [.80, .10], [.58, .28], [.37, .52], [.17, .78], [.035, 1]].map(([r, h]) => V(r * R, h * H, 0))), nu = max(24, round * 2), A = K.col(a), B = K.col(b), lip = .045 * min(1.4, R / 1.6), P = [], st = [], I = [], at = (h) => lean * smooth(.25, 1, h) ** 1.5;
  let n = 0; for (let j = 0; j <= rows; j++) for (const o of j === 0 ? [lip] : j === rows ? [0] : [0, lip]) { // every row stands out a little over the one below
    const v = j / rows, p = line.getPointAt(v), t = line.getTangentAt(v); for (let i = 0; i <= nu; i++) { const an = (i % nu) / nu * TAU, r = p.x + t.y * o, h = p.y - t.x * o; P.push(sin(an) * r + at(v) * cos(turn), h, cos(an) * r + at(v) * sin(turn)); st.push(i / nu * round, v * rows, 2); if (n && i) { const c = (n - 1) * (nu + 1) + i - 1; I.push(c, c + 1, c + nu + 2, c, c + nu + 2, c + nu + 1); } } n++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const q = g.attributes.normal, m = new THREE.Vector3();
  for (let j = 0; j < n; j++) { const c = j * (nu + 1), d = c + nu; m.set(q.getX(c) + q.getX(d), q.getY(c) + q.getY(d), q.getZ(c) + q.getZ(d)).normalize(); q.setXYZ(c, m.x, m.y, m.z); q.setXYZ(d, m.x, m.y, m.z); }
  S.push(K.move(finish(g, (X, Y, Z, k) => k.copy(A).lerp(B, smooth(.02, .85, Y / H)), new Float32Array(st)), [x, y, z]));
  out.push(K.part(new THREE.ConeGeometry(R + lip, .16, nu, 1, true).rotateX(PI), 0x4a2a58, { at: [x, y - .08, z] })); // from below
  if (trim) for (let k = 0; k < round; k++) { const t = (k + .5) / round * TAU; out.push(K.part(new THREE.SphereGeometry(.052 + .011 * R, 7, 5), k % 2 ? GOLD : 0xffe6f0, { rough: .4, glow: .15, at: [x + sin(t) * R * 1.0, y - .035 * R, z + cos(t) * R * 1.0] })); }
  return [x + lean * cos(turn), y + H, z + lean * sin(turn)];
}
const finial = (out, [x, y, z], k = 1) => out.push(K.part(new THREE.SphereGeometry(.17 * k, 12, 8), GOLD, { rough: .2, glow: .2, at: [x, y + .06, z] }), K.part(new THREE.CylinderGeometry(.03 * k, .035 * k, .9 * k, 6), GOLD, { rough: .3, at: [x, y + .5 * k, z] }), K.part(new THREE.SphereGeometry(.075 * k, 8, 6), 0xffe6f0, { rough: .3, glow: .3, at: [x, y + .98 * k, z] }));
/** A swallow-tailed flag that hangs in soft folds. */
function flag(out, [x, y, z], k, c, d) {
  const n = 14, m = 5, A = K.col(c), B = K.col(d);
  for (const s of [1, -1]) {
    const g = surface(n, m, (u, v) => { const l = u * (1 - .26 * (1 - abs(v * 2 - 1)) * smooth(.4, 1, u)); return [l * 1.15 * k, ((v - .5) * .60 * (1 - .15 * u) - .16 * u * u) * k, .10 * k * sin(u * 7 + v) * u + s * .004]; }, false);
    if (g.attributes.normal.getZ(9) * s < 0) { g.index.array.reverse(); g.computeVertexNormals(); } let i = 0;
    out.push(K.part(g, (X, Y, Z, q) => { const v = floor(i++ / (n + 1)) / m; q.copy(abs(v - .5) < .16 ? B : A); }, { rough: .8, glow: .12, at: [x + .03, y + .66 * k, z] }));
  }
}
/** Arched window, lit from inside, in a frame of loose blocks, with a sill and a box of flowers. Its foot is at (0, 0) and it looks towards +z. */
function windowSet(w, h, box = true) {
  const s = [], c = [], arch = (q, e) => { const f = new THREE.Shape(); f.moveTo(-q, -e); f.lineTo(q, -e); f.lineTo(q, h - w); f.absarc(0, h - w, q, 0, PI); f.closePath(); return new THREE.ShapeGeometry(f, 10); };
  c.push(K.part(arch(w + .05, .04), 0x5b2a3c, { at: [0, 0, .03] }), K.part(arch(w, 0), (x, y, z, k) => k.set(0xf07a1e).lerp(K.col(0xffd873), smooth(h * .72, 0, hypot(x, y - h * .36))), { glow: .75, at: [0, 0, .06] }));
  for (const x of [-w / 3, w / 3]) c.push(K.part(new THREE.BoxGeometry(.035, h - .06, .04), 0x5b2a3c, { at: [x, h / 2 - .05, .08] })); for (let y = .24; y < h - .1; y += .3) c.push(K.part(new THREE.BoxGeometry(w * 2, .035, .04), 0x5b2a3c, { at: [0, y, .08] }));
  const n = 7; for (let i = 0; i <= n; i++) { const a = i / n * PI, r = w + .13; s.push(block(.27, .24, .24, pale(i), { at: [cos(a) * r, h - w + sin(a) * r, .06], rot: [0, 0, a], soft: .35 })); } for (let y = h - w - .25, i = 0; y > -.05; y -= .27, i++) for (const q of [-1, 1]) s.push(block(.25 + .06 * (i % 2), .25, .24, pale(i + q * 9), { at: [q * (w + .13), y, .06], soft: .35 }));
  s.push(block(w * 2 + .75, .17, .42, 0xf0dfe6, { at: [0, -.14, .1], soft: .4 }));
  if (box) for (let i = 0; i < 15; i++) { const x = (i / 14 - .5) * (w * 2 + .42), y = -.02 + .09 * hash(i, 3); c.push(K.part(new THREE.IcosahedronGeometry(.085 + .03 * hash(i, 5), 1), i % 3 ? [0xff6f9f, 0xffc6dd, 0xffd255][i % 7 % 3] : 0x5f9a48, { fuzz: .3, at: [x, y, .23 + .05 * hash(i, 8)] })); }
  return { s, c };
}
const merlons = (S, [ax, az], [bx, bz], n, y0, y1, { w = .6, h = .62, d = .42, seed = 0 } = {}) => { const yaw = Math.atan2(-(bz - az), bx - ax); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = lerp(y0, y1, t); S.push(block(w, h, d, pale(i + seed), { at: [x, y + h / 2 - .06, z], rot: [0, yaw + .04 * (hash(i, seed) - .5), .04 * (hash(i, seed + 2) - .5)], soft: .24, seg: 2 }), block(w * 1.16, h * .2, d * 1.2, 0xf6e8ee, { at: [x, y + h - .02, z], rot: [0, yaw, 0], soft: .45 })); } };
/** Little blocks that carry what stands out over the wall. */
const corbels = (line, y, k, n, size = .24) => { const long = [0]; for (let i = 1; i < line.length; i++) long.push(long[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); return Array.from({ length: n }, (_, q) => { const l = (q + .5) / n * long.at(-1); let i = 1; while (long[i] < l) i++; const f = (l - long[i - 1]) / (long[i] - long[i - 1]), a = line[i - 1], b = line[i], yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); return block(size, size * 1.35, size * 1.5, pale(q), { at: [lerp(a[0], b[0], f) * k, y, lerp(a[1], b[1], f) * k], rot: [0, yaw, 0], soft: .38 }); }); };
const rows = (y0, y1, n, k = () => 1) => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(y0, y1, i / n); return [y, k(y)]; });
const into = (list, x, y, z, yaw) => (g) => list.push(K.move(g, [x, y, z], [0, yaw, 0]));
/** The outline of an opening `w` wide and `h` high with a round top, up one side and down the other. */
const around = (w, h, z) => { const r = w / 2, up = h - r; return [[-r, 0], [-r, up * .5], [-r, up], ...Array.from({ length: 13 }, (_, i) => { const a = PI - (i + 1) / 14 * PI; return [cos(a) * r, up + sin(a) * r]; }), [r, up], [r, up * .5], [r, 0]].map(([x, y]) => V(x, y, z)); };

// ---------------------------------------------------------------- the spiral

/** `size`: width and height of the opening. arch(): distance to its edge, positive inside; x from its middle, y from its foot. Each of the two palettes has a broad arm, a thin one, and what lies between. */
const SHARED = `uniform vec2 size;uniform vec3 ink[6];float arch(vec2 p){vec2 q=vec2(abs(p.x),p.y-size.y+size.x*.5);return size.x*.5-(q.y>0.?length(q):q.x);} vec3 c1(float k){return mix(ink[0],ink[3],k);} vec3 c2(float k){return mix(ink[1],ink[4],k);} vec3 c3(float k){return mix(ink[2],ink[5],k);}`;
const FLAT = 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const BANE = [0xff4fb0, 0xffd878, 0x7a2fd0], PLAYGROUND = [0x35dcd6, 0xd8f78a, 0x56647e], HOME = [0xa868f0, 0xffcf6a, 0x4a2492];
/** The surface of a portal with its glow and sparks, foot at (0, 0, 0), looking towards +z. `deep`: how far the frame stands out. */
function spiral(w, h, deep, inks, sparksN = 64) {
  const u = { t: { value: 0 }, k: { value: 0 }, wave: { value: 9 }, from: { value: 0 }, px: K.U.px, size: { value: new THREE.Vector2(w, h) }, ink: { value: inks.map((c) => { const q = new THREE.Color().setHex(c, THREE.LinearSRGBColorSpace); return new THREE.Vector3(q.r, q.g, q.b); }) } }, r = w / 2, group = new THREE.Group(), y0 = h * .47;
  const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI); s.closePath();
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), new THREE.ShaderMaterial({ uniforms: u, vertexShader: FLAT,
    // Arms of candy that wind into the middle; when the world changes, the new colours come out of it like a ring in water
    fragmentShader: `uniform float t,k,wave,from;varying vec2 p;${SHARED}
      float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
      void main(){float z=size.y/3.3;vec2 q=(p-vec2(0.,size.y*.47))/z;q.y*=.90;float r=length(q),a=atan(q.y,q.x),e=arch(p)/z;
        float K=mix(from,k,1.-smoothstep(wave-.45,wave,r+.08*sin(a*5.+t)));
        float w=pow(r,.8)+.030*sin(a*3.-t*1.3)+.022*sin(a*5.+t*.9+r*6.),ph=a/6.2831853*2.+w*2.3-t*.30,f=fract(ph);
        float band=smoothstep(.0,.07,f)*(1.-smoothstep(.50,.58,f)),thin=smoothstep(.60,.67,f)*(1.-smoothstep(.80,.87,f));
        vec3 c=mix(c3(K)*(.55+.5*r),c1(K)*(.72+.40*sin(clamp(f/.54,0.,1.)*3.1416)),band);c=mix(c,c2(K),thin);
        c=mix(c,vec3(1.,.97,.98),.60*smoothstep(.07,.15,f)*(1.-smoothstep(.15,.23,f))*smoothstep(.15,.5,r)); // a gloss along each arm
        c=mix(c,vec3(1.,.96,.90),exp(-r*r*14.)*(.9+.1*sin(t*2.)));
        vec2 st=vec2(ph*4.,r*7.-t*.4),i=floor(st);float n=h2(i),d=length((fract(st)-.5)*vec2(.785*r,.143));c+=step(.82,n)*smoothstep(.038,.0,d)*smoothstep(.2,.5,r)*(.5+.5*sin(t*4.+n*90.))*.8;
        c+=c2(k)*exp(-abs(r-wave+.2)*9.)*step(wave,3.)*.8;
        c*=mix(.45,1.,smoothstep(.0,.26,e));gl_FragColor=vec4(c,1.);}` }));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w + 3.2, h + 2.4).translate(0, h / 2 + .1, 0), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: FLAT,
    fragmentShader: `uniform float t,k;varying vec2 p;${SHARED} void main(){float e=arch(p),d=max(max(0.,-e),max(0.,-p.y)*1.5),a=(e>0.?.30*exp(-e*4.):.30*exp(-d*2.8))*(.88+.12*sin(t*1.7))*smoothstep(1.4,.8,d)*smoothstep(-.5,.1,p.y);gl_FragColor=vec4(mix(c1(k),c2(k),.25)*a,1.);}` }));
  glow.position.z = deep; glow.renderOrder = 3;
  const n = sparksN, P = new Float32Array(n * 3), Q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { // on their way out from the frame and upwards
    const a = (i + .5) / n * (PI + 3.2) - 1.6, R = r + .1, side = a < 0 || a > PI; P.set(side ? [a < 0 ? R : -R, (h - r) * (1 - (a < 0 ? -a : a - PI) / 1.7), 0] : [cos(a) * R, h - r + sin(a) * R, 0], i * 3); Q.set([hash(i, 1), hash(i, 2), hash(i, 3)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('q', new THREE.BufferAttribute(Q, 3));
  const sparks = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 q;uniform float t,px;uniform vec2 size;varying float a,h;void main(){float f=fract(t*(.09+.10*q.x)+q.y),w=q.z*6.283+t*.6;vec2 o=normalize(position.xy-vec2(0.,size.y*.47));vec3 p=position+vec3(o*f*(.25+.55*q.z),f*(.3+.9*q.x));p.x+=.10*sin(w+f*5.);p.y+=f*.45;
      vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=(.05+.13*q.y*q.y)*projectionMatrix[1][1]*px/gl_Position.w*.5;a=sin(f*3.1416)*(.7+.3*sin(t*7.+q.x*60.));h=q.z;}`,
    fragmentShader: `uniform float k;varying float a,h;${SHARED} void main(){vec2 q=abs(gl_PointCoord*2.-1.);float d=length(q),s=max(0.,1.-(q.x+q.y)*.95-6.*q.x*q.y),m=max(pow(max(0.,1.-d),2.6)*.8,s*s*1.6);gl_FragColor=vec4(mix(mix(c1(k),c2(k),step(.5,h)),vec3(1.),clamp(m*1.1,0.,1.))*a*m*1.3,1.);}` }));
  sparks.position.z = deep; sparks.renderOrder = 4; sparks.frustumCulled = false; group.add(pane, glow, sparks);
  let to = 0;
  return { group, width: w, height: h,
    show(k, snap = false) { if (snap) { to = u.k.value = u.from.value = k; u.wave.value = 9; return; } if (k === to) return; u.from.value = to; to = u.k.value = k; u.wave.value = 0; },
    update(dt, t) { u.t.value = t ?? u.t.value + dt; if (u.wave.value < 4) u.wave.value += dt * 4.2; else u.from.value = to; },
  };
}

// ---------------------------------------------------------------- the castle

const WIDE = 2.5, HIGH = 3.3, FRONT = -11.4;
const mesh = (group, geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; group.add(o); return o; };
const joined = (C) => { for (const g of C) K.settle(g, 1); return K.merge(C); };

export function makeCastle() {
  const group = new THREE.Group(), S = [], C = [], blocks = [], name = { y0: 0, y1: 0 };
  K.aside(() => {
    // The middle tower
    const HALF = 2.3, TOP = 8.42, mz = FRONT - HALF, taper = (y) => (y < GROUND ? 1 : 1 - .13 * (y - GROUND) / (TOP - GROUND)), at = into(S, 0, 0, mz, 0), sq = outline(HALF, .55), face = (y) => mz + HALF * taper(y);
    at(shaft(sq, rows(FOOT, TOP, 14, taper), walls(TOP))); corbels(sq, TOP - .16, .90, 26, .27).filter((g) => { g.computeBoundingSphere(); const c = g.boundingSphere.center; return c.z < 1 || abs(c.x) > 1.55; }).forEach(at); /* at the front the logo has their place */ at(shaft(outline(2.16, .75), [[TOP, .8], [TOP, .99], [TOP + .03, 1.05], [TOP + .34, 1.05], [TOP + .36, 1.0]], 0xeedce6, 0));
    for (const q of [-1, 1]) for (let i = 0; i < 16; i++) { const y = GROUND + .1 + i * .445; if (y > TOP - .5) break; const k = taper(y), w = i % 2 ? .62 : .44; at(block(w, .425, .98 - w, pale(i + q * 40), { at: [q * (HALF * k - w / 2 + .035), y, HALF * k - (.98 - w) / 2 + .045], soft: .24 })); } // corner stones
    const tip = roof(S, C, 0, TOP + .30, mz, 2.95, 4.1, { rows: 12, round: 24, lean: .42, turn: .3 }); finial(C, tip, 1.15); flag(C, tip, 1.15, 0xff5fa2, 0xffd76a);
    // Its gate: dark blocks round the opening, a golden line inside, a star on the keystone
    const gate = (w, h, x, y, a, n) => S.push(block(w, h, .86, dark(n), { at: [x, GROUND + y, FRONT + .17 + .03 * hash(n, 9)], rot: [0, 0, a], soft: .16, seg: 2 })), r = WIDE / 2 + .27, up = HIGH - WIDE / 2;
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) gate(.60 + .08 * (i % 2), .53, q * (r + .02 * (i % 2)), .24 + i * .525, 0, i + q * 10); for (let i = 0; i < 11; i++) { if (i === 5) continue; const a = (i + .5) / 11 * PI; gate(.60 + .07 * (i % 2), .435, cos(a) * r, up + sin(a) * r, a, i + 30); }
    S.push(block(.54, .72, 1.0, 0x7d4f8c, { at: [0, GROUND + HIGH + .20, FRONT + .20], soft: .2, seg: 2 })); C.push(K.part(star(.19, .09, .08), GOLD, { rough: .2, glow: .35, at: [0, GROUND + HIGH + .24, FRONT + .74] }));
    C.push(K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(around(WIDE, HIGH, 0), false, 'centripetal'), 48, .055, 7), GOLD, { rough: .2, glow: .28, at: [0, GROUND, FRONT + .61] })); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) C.push(K.part(new THREE.SphereGeometry(.075, 8, 5), GOLD, { rough: .25, glow: .2, at: [q * (r + .02), GROUND + .24 + i * .525, FRONT + .62] }));
    for (const [w, y, z] of [[3.7, .055, .52], [3.2, .14, .16]]) S.push(block(w, .16, .8, 0xd9c2d6, { at: [0, GROUND + y - .06, FRONT + z], soft: .4, seg: 2 })); // threshold
    // The name of the game, as on the start screen, close above the arch
    const sign = makeLogo(), foot = 4.80; sign.position.set(0, foot, face(foot) + .02); sign.rotation.x = -Math.atan2(face(5) - face(8), 3); group.add(sign); name.y0 = foot + .6; name.y1 = foot + 3.2;

    // The left tower with its battlements, turned to the podium
    const L = { x: -5.2, z: -10.6, yaw: .25, h: 1.95, top: 5.75 }, ls = into(S, L.x, 0, L.z, L.yaw), lc = into(C, L.x, 0, L.z, L.yaw), lq = outline(L.h, .5);
    ls(shaft(lq, rows(FOOT, L.top, 9, (y) => 1 + .05 * smooth(GROUND + .35, FOOT, y)), walls(L.top - .02))); corbels(lq, L.top - .22, 1.06, 28).forEach(ls); ls(shaft(outline(L.h + .24, .5), [[L.top - .04, .8, 0], [L.top - .04, .97], [L.top, 1], [L.top + .46, 1], [L.top + .50, .97], [L.top + .50, .80, 0], [L.top + .2, .79, 0], [L.top + .2, 0, 0]], (x, y, z, k) => k.set(hypot(x, z) < 1.8 ? 0x6b527c : 0xe9d7e2)));
    for (let q = 0; q < 4; q++) { const h = L.h + .06, m = []; merlons(m, [-h - .16, h], [h + .16, h], 4, L.top + .52, L.top + .52, { w: .66, h: .58, seed: q * 11 }); for (const g of m) ls(K.move(g, [0, 0, 0], [0, q * PI / 2, 0])); }
    { const w = windowSet(.38, .80); for (const g of w.s) ls(K.move(g, [0, 4.38, L.h])); for (const g of w.c) lc(K.move(g, [0, 4.38, L.h])); }
    for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { const w = i % 2 ? .58 : .42; ls(block(w, .45, .94 - w, pale(i + q * 70), { at: [q * (L.h - w / 2 + .035), GROUND + .1 + i * .47, L.h - (.94 - w) / 2 + .045], soft: .24 })); }
    lc(K.part(new THREE.CylinderGeometry(.045, .05, 2.3, 7), GOLD, { rough: .3, at: [-1.75, L.top + 1.3, -1.5] })); { const F = []; flag(F, [-1.75, L.top + 1.75, -1.5], 1.0, 0x36b9b2, 0xfff0c8); F.forEach(lc); }

    // The small round tower on the right, with ivy
    const Rr = 1.25, RT = 4.1, R = { x: 6, z: -11.8 }, wide = (y) => 1 + .12 * smooth(GROUND + .8, FOOT, y) - .02 * y, rs = into(S, R.x, 0, R.z, 0), rq = outline(Rr, 0, 28);
    rs(shaft(rq, rows(FOOT, RT, 7, wide), walls(RT))); corbels(rq, RT - .15, .98, 16, .22).forEach(rs); rs(shaft(outline(1.42, 0, 28), [[RT - .02, .8], [RT - .02, .96], [RT + .02, 1], [RT + .28, 1], [RT + .32, .96]], 0xeedce6, 0)); finial(C, roof(S, C, R.x, RT + .26, R.z, 1.92, 2.85, { rows: 9, round: 16, lean: -.30, turn: .2, a: 0xe0609a, b: 0x9a58cc }), .9);
    { const w = windowSet(.27, .86, false), yaw = -.42, d = .9 * Rr; for (const g of w.s) rs(K.move(g, [sin(yaw) * d, 2.55, cos(yaw) * d], [0, yaw, 0])); for (const g of w.c) C.push(K.move(g, [R.x + sin(yaw) * d, 2.55, R.z + cos(yaw) * d], [0, yaw, 0])); }
    const leaf = new THREE.IcosahedronGeometry(1, 0); leaf.attributes.normal.array.set(leaf.attributes.position.array); leaf.scale(.13, .11, .055); for (let v = 0; v < 4; v++) for (let i = 0, n = [30, 20, 15, 24][v]; i < n; i++) { const h = i / n, a = [.42, .75, .15, 1.2][v] + .16 * sin(i * .45 + v) + .30 * (hash(i, v) - .5) * (1 - h * .5), y = GROUND - .1 + h * [2.6, 1.9, 1.1, 2.1][v] + .1 * hash(i, v + 5), d = Rr * wide(y) + .05; C.push(K.part(leaf.clone(), i % 9 === 5 ? 0xff8fc0 : [0x4f8f45, 0x6fae4c, 0x3f7a48][i % 3], { fuzz: .2, at: [R.x + sin(a) * d, y, R.z + cos(a) * d], rot: [.3 * (hash(i, 7) - .5), a, i * 1.7], scale: .85 + .6 * hash(i, 11) })); }

    // Walls between the towers and round the yard behind them, and two more towers at the back
    const wall = (a, b, ya, yb, n, far = 0, thick = .6) => { S.push(...curtain(a, b, FOOT, ya, yb, thick, walls(99, far))); const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), l = hypot(b[0] - a[0], b[1] - a[1]); S.push(block(hypot(l, yb - ya) + .1, .15, thick + .2, 0xeedce6, { at: [(a[0] + b[0]) / 2, (ya + yb) / 2 + .03, (a[1] + b[1]) / 2], rot: [0, yaw, Math.atan2(yb - ya, l)], soft: .4 })); merlons(S, a, b, n, ya + .1, yb + .1, { w: .46, h: .5, d: .38, seed: n * 7 + far * 50 }); };
    wall([-3.7, -12.3], [-1.9, -12.6], 3.8, 3.8, 2); wall([2.0, -12.6], [5.1, -12.2], 4.3, 2.95, 4); wall([-6.4, -12.2], [-4.2, -17.6], 4.0, 4.4, 6, .35); wall([6.6, -12.6], [4.6, -17.4], 3.0, 4.0, 5, .35); wall([-3.6, -18], [4.2, -17.8], 4.4, 4.0, 7, .5);
    for (const [x, z, q, top, h, a, b, n] of [[-3.5, -17.8, 1.35, 8.1, 3.2, 0x9d55cc, 0x6a49b8, -.25], [4.0, -17.4, 1.15, 6.8, 2.9, 0xd0579f, 0x8a4fc4, .3]]) { const g = into(S, x, 0, z, 0), l = outline(q, 0, 20); g(shaft(l, rows(FOOT, top, 6, (y) => 1 - .008 * y), walls(top, .55))); corbels(l, top - .14, .95, 12, .24).forEach(g); finial(C, roof(S, C, x, top - .05, z, q * 1.5, h, { rows: 9, round: 14, lean: n, a, b, trim: false }), .9); C.push(K.part(new THREE.SphereGeometry(.17, 10, 8).scale(1, 1.7, .35), 0xffa63a, { glow: .8, at: [x, top - 1.5, z + q * .93] })); }

    // Lanterns beside the gate, strings of lights, sweets and flowers at the foot
    for (const q of [-1, 1]) { const x = q * 1.98, z = FRONT + .36, y = 4.05; C.push(K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, y + .42, z - .55), V(x, y + .62, z - .2), V(x, y + .50, z), V(x, y + .30, z)]), 10, .03, 5), GOLD, { rough: .3 }), K.part(new THREE.SphereGeometry(.19, 12, 9).scale(1, 1.15, 1), 0xffd27a, { glow: 1.1, at: [x, y, z] }), K.part(new THREE.ConeGeometry(.22, .2, 10), PLUM, { at: [x, y + .27, z] }), K.part(new THREE.CylinderGeometry(.10, .13, .07, 10), GOLD, { rough: .3, at: [x, y - .22, z] })); for (let i = 0; i < 4; i++) C.push(K.part(new THREE.BoxGeometry(.02, .42, .02), PLUM, { at: [x + .19 * sin(i * PI / 2 + .8), y + .02, z + .19 * cos(i * PI / 2 + .8)] })); }
    C.push(K.lights([-3.5, 6.25, -9.0], [-1.95, 8.25, FRONT + .05], 9), K.lights([1.95, 8.25, FRONT + .05], [5.2, 4.5, -10.75], 15));
    const pop = [K.lollipop(0xf0446e, 3, 20), K.lollipop(0x35c0a0, 3, 20), K.lollipop(0x8a5be0, 5, 20)], caps = ['pink', 'mint', 'lilac', 'orange', 'blue'].map((k) => K.mushroom(k, { seg: 14, q: .4 })), put = (g, x, z, k, a = 0) => C.push(K.move(g.clone(), [x, GROUND - .04, z], [0, a, 0], k));
    put(pop[0], -2.62, -10.95, 1.75, .3); put(pop[1], -2.95, -10.75, 1.2, .5); put(pop[2], 2.75, -11.0, 1.9, -.3); put(caps[0], 3.35, -11.3, 1.5); put(caps[1], 3.85, -10.95, .85); put(caps[2], 2.95, -10.75, .6); put(caps[3], 4.45, -11.35, .7); put(caps[4], -7.75, -9.4, 1.0); put(caps[0], -7.5, -8.8, .55); put(caps[4], 7.45, -11.0, 1.1); put(pop[0], 7.2, -10.5, 1.2, -.4);
    for (let i = 0; i < 46; i++) { const [x0, z0, x1, z1] = [[-7.5, -8.5, -6.4, -8.1], [-3.35, -9.6, -2.3, -10.95], [2.35, -11.0, 4.9, -11.7], [4.9, -11.0, 7.3, -10.7]][i % 4], h = hash(i, 2), x = lerp(x0, x1, h), z = lerp(z0, z1, h) + .35 * (hash(i, 5) - .3), k = .07 + .07 * hash(i, 9); C.push(K.part(new THREE.IcosahedronGeometry(k * (i % 3 ? 1 : 1.7), 1), i % 3 ? [0xff6f9f, 0xffc6dd, 0xffb347, 0xc58bff][i % 4] : [0x4f8f45, 0x6fae4c][i % 2], { fuzz: .3, at: [x, GROUND + k * .6, z] })); }

    // Colliders: the pillars of the gate, the wall behind the opening, and the towers. One can step a little way into the portal
    const box = (x, z, hx, hz, yaw = 0) => blocks.push({ x, z, hx, hz, yaw, r: .02, y0: 0, y1: 12 }), pill = (HALF + .1 - WIDE / 2) / 2; for (const q of [-1, 1]) box(q * (WIDE / 2 + pill), FRONT - .6, pill, 1.12); box(0, FRONT - 1.7, WIDE / 2, .6); box(L.x, L.z, 2.0, 2.0, L.yaw); blocks.push({ x: R.x, z: R.z, r: 1.35, y0: 0, y1: 8 }); box(-2.8, -12.4, 1, .35); box(3.55, -12.4, 1.6, .4);
  });
  mesh(group, K.merge(S), stone); mesh(group, joined(C), K.candy);
  const P = spiral(WIDE, HIGH, .78, [...BANE, ...PLAYGROUND]); P.group.position.set(0, GROUND, FRONT + .06); group.add(P.group);
  return { group, blocks, /** Lowest and highest point of the logo. */ name, portal: { x: 0, y: GROUND, z: FRONT, width: WIDE, height: HIGH, /** Which world is behind it: 0 the course, 1 the playground. */ show: P.show, update: P.update }, display: { x: -5.2 + sin(.25) * 1.95, y: 3.1, z: -10.6 + cos(.25) * 1.95, yaw: .25 } };
}

/** The gate in the worlds that leads back to the castle: a small one of its own, two towers with a walk between them. Its foot is at (0, 0, 0) and it looks towards +z. */
export function makeReturnGate() {
  const group = new THREE.Group(), S = [], C = [], W = 2.1, H = 3.3, X = 1.62, Z = -.30, TOP = 3.85, tone = walls(TOP, 0, 0);
  K.aside(() => {
    for (const q of [-1, 1]) {
      const g = into(S, q * X, 0, Z, 0), l = outline(.50, 0, 18); g(shaft(l, rows(-.12, TOP, 6, (y) => 1 + .16 * smooth(.35, 0, y)), tone)); corbels(l, TOP - .08, 1.0, 9, .14).forEach(g); g(shaft(outline(.60, 0, 18), [[TOP, .8], [TOP, .94], [TOP + .03, 1], [TOP + .16, 1], [TOP + .19, .94]], 0xeedce6, 0));
      finial(C, roof(S, C, q * X, TOP + .16, Z, .84, 1.65, { rows: 7, round: 10, lean: q * .12, a: q < 0 ? 0xe0609a : 0xb55ac8, b: q < 0 ? 0x9a58cc : 0x6f4fc0, trim: false }), .5);
      C.push(K.part(new THREE.SphereGeometry(.10, 8, 6).scale(1, 1.6, .5), 0xffa63a, { glow: .8, at: [q * X, 3.05, Z + .49] }));
    }
    { const out = new THREE.Shape(), r = W / 2; out.moveTo(-1.4, -.1); out.lineTo(-r, -.1); out.lineTo(-r, H - r); out.absarc(0, H - r, r, PI, 0, true); out.lineTo(r, -.1); out.lineTo(1.4, -.1); out.lineTo(1.4, 3.92); out.lineTo(-1.4, 3.92); out.closePath(); // the wall with its opening, and a plain back
      const e = new THREE.ExtrudeGeometry(out, { depth: .5, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, Z - .28); const p = e.attributes.position, n = e.attributes.normal, st = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { st.set([p.getX(i) + 20, p.getY(i), abs(n.getZ(i)) > .5 ? 1 : 0], i * 3); tone(0, p.getY(i) * .8, 0, k); col.set([k.r, k.g, k.b], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', n); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('st', new THREE.BufferAttribute(st, 3)); g.setIndex(Array.from({ length: p.count }, (_, i) => i)); S.push(g);
      S.push(block(W + .1, H, .06, 0x8b749c, { at: [0, H / 2, Z - .22] }));
      for (let i = 0; i < 5; i++) { const x = (i - 2) * .40, t = H - r + Math.sqrt(max(0, r * r - x * x)) - .05; C.push(K.part(new THREE.BoxGeometry(.37, t, .07), [0x8a5238, 0x7a452f, 0x96603f][i % 3], { rough: .8, at: [x, t / 2, Z - .27] })); } for (const y of [.65, 2.1]) C.push(K.part(new THREE.BoxGeometry(1.94, .12, .05), GOLD, { rough: .3, at: [0, y, Z - .32] })); }
    S.push(block(2.5, .12, .66, 0xeedce6, { at: [0, 3.93, Z - .03], soft: .4 })); merlons(S, [-1.11, Z + .16], [1.11, Z + .16], 4, 4.0, 4.0, { w: .36, h: .34, d: .22, seed: 5 }); merlons(S, [-1.11, Z - .24], [1.11, Z - .24], 4, 4.0, 4.0, { w: .36, h: .34, d: .22, seed: 8 });
    const gate = (w, h, x, y, a, n) => S.push(block(w, h, .44, dark(n), { at: [x, y, .02 + .02 * hash(n, 9)], rot: [0, 0, a], soft: .18 })), r = W / 2 + .15, up = H - W / 2; for (const q of [-1, 1]) for (let i = 0; i < 5; i++) gate(.34 + .05 * (i % 2), .45, q * (r + .01), .22 + i * .45, 0, i + q * 10); for (let i = 0; i < 11; i++) if (i !== 5) { const a = (i + .5) / 11 * PI; gate(.35 + .04 * (i % 2), .34, cos(a) * r, up + sin(a) * r, a, i + 30); }
    S.push(block(.36, .52, .54, 0x7d4f8c, { at: [0, H + .19, .04], soft: .22, seg: 2 }), block(2.7, .10, .62, 0xd9c2d6, { at: [0, .02, .10], soft: .45 })); C.push(K.part(star(.12, .058, .05), GOLD, { rough: .2, glow: .35, at: [0, H + .22, .33] }), K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(around(W, H, .27), false, 'centripetal'), 32, .034, 5), GOLD, { rough: .2, glow: .28 }));
  });
  const P = spiral(W, H, .30, [...HOME, ...HOME], 30); P.group.position.z = Z + .06;
  mesh(group, K.merge(S), stone); mesh(group, joined(C), K.candy); group.add(P.group);
  return { group, width: W, height: H, update: P.update };
}
