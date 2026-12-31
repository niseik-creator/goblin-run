// The castle square, where the game begins: a round place with a podium in the middle. Behind it stands a wall like a half-moon, for the castle lies on a hill:
// one goes out to the left or the right, where the wall runs out into the ground, and up behind it to the portal.
// Two buttons beside the podium roll the reels on the tower; what they show is the world behind the portal.
import * as THREE from 'three';
import * as K from './candy.js';
import { lerp, smooth } from './geo.js';
import { makeCastle } from './castle.js';
import { stone, finish, block } from './stone.js';
import { makeReels } from './reels.js';
import { makeButton, makeWell, makeScroll } from './yard.js';
import { makeEmblem } from './emblem.js';
import { makeWind, makeBrew } from './airs.js';

/** Colour of the haze at the horizon, the same as on the course. */
export const DUSK = 0x9593d8;
/** What the portal can lead to, in the order of the reels. */
export const LANDS = ['course', 'studio'];
const { sin, cos, hypot, abs, PI, max, min } = Math, TAU = PI * 2;
const R = 7.9, FAR = -7.4, TOP = 2.1, LANE = 1.35; // the round place, where the road leaves it, how high the hill of the castle is, half the width of the road
const IN = 4.55, WELL = [-7.3, -1.3], SCROLL = [7.5, -1.7]; // radius of the low place inside the wall, and what stands beside the way up
const rise = (z) => TOP * smooth(3.3, -4.5, z);

/** Height of the ground outside the low place: up on both sides to the castle, and rolling away into the hills. */
export function lie(x, z) {
  let up = rise(z); for (const [a, b] of [WELL, SCROLL]) up = lerp(rise(b), up, smooth(.9, 2.3, hypot(x - a, z - b))); const d = hypot(x, z + 4), out = smooth(17, 46, d);
  return up * (1 - out) + out * (2.2 + 3.4 * K.noise(x * .045, 3, z * .045) + 1.1 * K.noise(x * .13, 7, z * .13)) + smooth(9.4, 12.5, hypot(x, z)) * .22 * K.noise(x * .5, 1, z * .5) * (z > -7 || abs(x) > 3 ? 1 : 0);
}
/** Where he may go: the round place and the road to the portal. Gives the nearest such place. From the low place, where he comes from `x0`, `z0`, the wall stops him as long as it is higher than `y`. */
export function within(x, z, end, x0 = x, z0 = z, y = 99) {
  const l = hypot(x, z), E = IN - .34 /* no foothold on its rim from below */; if (l > E && hypot(x0, z0) < IN - .02 && lie(x / l * IN, z / l * IN) > y) return [x / l * E, z / l * E]; if (l <= R) return [x, z]; const a = [x / l * R, z / l * R]; if (z > 0) return a;
  const b = [max(-LANE, min(LANE, x)), max(end, min(FAR + .6, z))]; return hypot(b[0] - x, b[1] - z) < hypot(a[0] - x, a[1] - z) ? b : a;
}

/** Paving of rounded stones, laid in rings round the podium and in rows on the road, running out into the grass. All of it is drawn, nothing is loaded. */
const paving = () => K.patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), {
  color: `float rr=length(vW.xz),road=step(${(R + .1).toFixed(2)},rr)*step(vW.z,0.);vec2 q;float n=floor(rr/.66),cells=max(6.,floor(6.2832*(n+.5)*.66/.86)),seam=smoothstep(.0,.06,abs(rr-8.0));
    if(road>.5){float row=floor(-vW.z/.62);q=vec2(vW.x/.80+.5*mod(row,2.),-vW.z/.62);}else q=vec2((atan(vW.z,vW.x)/6.2832+.5)*cells+n*.37,rr/.66);
    vec2 id=floor(q),f=fract(q)-.5;if(road<.5)id.x=mod(id.x,cells);float h=h3(vec3(id*1.7,road+2.)),h2=h3(vec3(id*2.3,7.+road));vec2 sz=vec2(road>.5?.80:6.2832*max(rr,.3)/cells,road>.5?.62:.66);
    vec2 e=(.5-abs(f))*sz;float rad=.13+.05*h,d=min(min(e.x,e.y),0.)+(e.x<rad&&e.y<rad?rad-length(vec2(rad)-e):min(e.x,e.y));d+=.012*sin(vW.x*21.+vW.z*17.+h*20.);
    float px=fwidth(rr)+.004,joint=smoothstep(.018-px,.05+px,d),dome=smoothstep(.02,.16,d);
    vec3 stone=mix(vec3(.60,.50,.60),vec3(.78,.66,.66),h);stone=mix(stone,vec3(.56,.50,.68),step(.78,h2)*.7);stone=mix(stone,vec3(.86,.62,.66),step(.9,h)*.6);
    stone*=.90+.10*dome+.07*sin(vW.x*3.1+h*9.)*sin(vW.z*2.7+h2*7.);diffuseColor.rgb=mix(vec3(.21,.22,.20)+vec3(-.03,.06,-.05)*step(.5,h2),stone*.74,joint);
    float rim=road>.5?1.45-abs(vW.x)+.10*sin(vW.z*3.)+.25*(h-.5):8.55-rr+.45*(h-.5)+.16*sin(atan(vW.z,vW.x)*17.);diffuseColor.a=smoothstep(0.,.05+px,rim)*mix(1.-smoothstep(.9,0.,rim),1.,joint);`,
  // The stones are a little round: the light on them turns towards their edges
  emissive: `{vec3 s=dFdx(vViewPosition),t=dFdy(vViewPosition),r1=cross(t,normal),r2=cross(normal,s);float det=dot(s,r1);float H=dome*.035;vec3 g=sign(det)*(dFdx(H)*r1+dFdy(H)*r2);normal=normalize(abs(det)*normal+g*smoothstep(.09,.02,px)*seam*step(.02,abs(vW.z)+step(0.,vW.x)));}`,
});

/** The mountains far away: a ring of ridges with sugar on their tops. */
function mountains() {
  const out = [], A = K.col(0x6a5aa8), B = K.col(0x4a3f86), S = K.col(0xffeef8), P = K.col(0xf0a8dc);
  for (const [n, r, h0, h1, w, o] of [[13, 112, 26, 46, 36, 0], [15, 84, 12, 24, 25, 3]]) for (let i = 0; i < n; i++) {
    const a = (i + .35 * sin(i * 7 + o)) / n * TAU, h = lerp(h0, h1, .5 + .5 * sin(i * 2.7 + o)) , s = w * (.85 + .3 * abs(sin(i * 3.9 + o))), g = new THREE.CylinderGeometry(0, 1, 1, 40, 18, true), p = g.attributes.position, seed = i * 9 + o * 31;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k) + .5, t = Math.atan2(p.getZ(k), p.getX(k)), cx = cos(t), cz = sin(t), ridge = 1 - abs(K.noise(cx * 1.9 + seed, y * 1.2, cz * 1.9)) * 1.7, q = ((1 - y) ** .95 + .05 * smooth(1, .9, y)) * (.70 + .42 * ridge + .22 * K.noise(cx * 3.7 + seed, y * 4, cz * 3.7) + .09 * K.noise(cx * 9, y * 11 + seed, cz * 9)); p.setXYZ(k, cx * q * s, y * h * (1 - .05 * (1 - ridge)), cz * q * s); }
    g.computeVertexNormals(); out.push(K.part(g, (x, y, z, k) => { const t = y / h, m = K.noise(x * .16 + seed, y * .10, z * .16); k.copy(B).lerp(A, smooth(0, .55, t + .2 * m)).lerp(P, .35 * smooth(.35, .7, t + .15 * m)).lerp(S, smooth(.60, .68, t + .17 * m)); }, { rough: .95, fuzz: .12, at: [sin(a) * r, -3, -4 + cos(a) * r] }));
  }
  return K.settle(K.merge(out), 1);
}

export function makeArena() {
  const group = new THREE.Group(), add = (geo, mat, shade = true, cast = shade) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = shade; m.castShadow = cast; group.add(m); return m; }, solids = [], blocks = [];
  K.paintLawn(); let world; K.aside(() => {
    group.add(K.sky(new THREE.Color(DUSK)));
    // The ground: fine where one walks, coarse far out
    { const rows = 54, seg = 120, P = [], U = [], I = []; for (let j = 0; j <= rows; j++) { const r = j < 34 ? IN + j * .36 : IN + 11.9 + (j - 33) ** 2 * .235; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = sin(a) * r, z = cos(a) * r; P.push(x, lie(x, z) - .10 * smooth(8.9, 8.3, r) - (z < -8 ? .10 * smooth(1.6, 1.25, abs(x)) * smooth(-12.6, -12.2, z) : 0), z); U.push(x / 3.4, -z / 3.4); } } const w = seg + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); add(g, K.turf, true, false); add(new THREE.CircleGeometry(IN + .02, 60).rotateX(-PI / 2), K.turf, true, false); }
    { const o = new THREE.RingGeometry(0, IN + .01, 72, 10).rotateX(-PI / 2), g = new THREE.RingGeometry(IN, 9, 96, 14).rotateX(-PI / 2), q = new THREE.PlaneGeometry(3.4, 3.7, 8, 20).rotateX(-PI / 2).translate(0, 0, -10.69), pave = paving(); // round place and road, laid on the ground
      for (const e of [o, g, q]) { const p = e.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (e === o ? 0 : lie(p.getX(i), p.getZ(i))) + .012); e.computeVertexNormals(); } add(o, pave, true, false).renderOrder = -2; add(g, pave, true, false).renderOrder = -2; add(q, pave, true, false).renderOrder = -1; }
    solids.push({ x: 0, z: 0, r: IN + .02, top: 0, h: 1, snd: 'stone' }, { x: 0, z: 0, wide: 30, edge: (x, z) => hypot(x, z) - IN, top: TOP, high: lie, h: 4, snd: 'stone' });

    // Stone things of the place itself, all in one piece: half-moon, podium, a low border
    const out = [], warm = (x, y, z, k) => k.setRGB(.60, .47, .56).multiplyScalar(.86 + .16 * K.noise(x * 1.9, y * 3, z * 1.9) + .10 * K.noise(x * 7, y * 7, z * 7)), pale = (x, y, z, k) => k.setRGB(.86, .72, .70).multiplyScalar(.90 + .10 * K.noise(x * 2.3, y * 3, z * 2.3) + .08 * K.noise(x * 8, y * 8, z * 8));
    // The wall, of the same stone as the castle, and the big flat stones on it, broad in the middle and small where it runs out
    { const n = 110, T = 2.42, rows = 7, P = [], S = [], N = [], I = [], walls = [], tone = (x, y, z, k) => k.setRGB(.74, .62, .68).multiplyScalar(.80 + .20 * smooth(0, .5, y));
      const high = (t) => max(0, lie(sin(t) * IN, -cos(t) * IN)); for (let i = 0; i <= n; i++) { const t = lerp(-T, T, i / n), h = high(t); for (let j = 0; j <= rows; j++) { const y = lerp(-.1, h + .02, j / rows); P.push(sin(t) * IN, y, -cos(t) * IN); N.push(-sin(t), 0, cos(t)); S.push(t * IN + 30, y, 1); if (i && j) { const a = (i - 1) * (rows + 1) + j; I.push(a - 1, a + rows, a, a, a + rows, a + rows + 1); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); walls.push(finish(g, tone, new Float32Array(S)));
      for (let i = 0, t = -T; t < T; i++) { const w = .58 + .16 * sin(i * 4.1), a = t + w / 2 / IN; t += (w + .025) / IN; if (t > T) break; const h = high(a), k = smooth(.02, 1.5, h), d = lerp(.22, .74, k), hh = lerp(.10, .24, k), yaw = -a, tilt = Math.atan2(high(a + .06) - high(a - .06), .12 * IN), q = IN - .07 + d / 2, y = h + .07 - hh / 2; walls.push(block(w, hh, d, i % 3 ? 0xd9bfc4 : 0xcab0c2, { at: [sin(a) * q, y, -cos(a) * q], rot: [0, yaw, tilt], soft: .32, seg: 2 }));
        if (h > .5 && i % 2 === 0) out.push(K.part(new THREE.SphereGeometry(.075, 10, 7), [0xff6f9c, 0xffc24a, 0x7fd0ff, 0xb48cff, 0x8fe0a0][i / 2 % 5], { rough: .35, glow: .2, at: [sin(a) * (IN - .08), y, -cos(a) * (IN - .08)] })); }
      const m = add(K.merge(walls), stone); m.name = 'wall'; }
    const drum = (r, y0, y1, c) => out.push(K.part(new THREE.LatheGeometry([[r + .02, y0], [r + .03, y0 + (y1 - y0) * .35], [r, y1 - .05], [r - .05, y1 - .005], [r - .14, y1], [0, y1]].map((q) => new THREE.Vector2(...q)), 64), c, { rough: .85 }));
    drum(1.72, -.05, .15, warm); drum(1.42, .1, .33, pale); // the podium, with a spiral of icing on its top
    { const pts = Array.from({ length: 70 }, (_, i) => { const t = i / 69, a = t * 15; return new THREE.Vector3(cos(a) * (.10 + 1.02 * t), .332, sin(a) * (.10 + 1.02 * t)); }); out.push(K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 170, .042, 5).scale(1, .32, 1).translate(0, .332 * .68, 0), 0xf58fbe, { rough: .5, glow: .10 })); out.push(K.part(new THREE.TorusGeometry(1.29, .035, 6, 72).rotateX(PI / 2).scale(1, .6, 1), 0xffc24a, { rough: .35, glow: .15, at: [0, .325, 0] })); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .1; out.push(K.part(new THREE.SphereGeometry(.065, 10, 7), i % 2 ? 0xffc24a : 0xff7fb0, { rough: .35, glow: .2, at: [cos(a) * 1.60, .15, sin(a) * 1.60] })); }
    // The border: low, rounded stones with a sweet on some, open towards the road
    const n = 46; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = sin(a) * 8.75, z = cos(a) * 8.75; if (z < 0 && abs(x) < 2.1) continue; const h = (.34 + .12 * abs(sin(i * 5.3))) * lerp(1, .45, smooth(3, 7, z)) /* low in front, where one looks over them */, s = new THREE.SphereGeometry(1, 14, 10), p = s.attributes.position; for (let k = 0; k < p.count; k++) { const e = (v) => Math.sign(v) * abs(v) ** .62; p.setXYZ(k, e(p.getX(k)) * .50, e(p.getY(k)) * h, e(p.getZ(k)) * .30); } s.computeVertexNormals(); const y = lie(x, z); out.push(K.part(s, i % 3 ? warm : pale, { rough: .95, rot: [0, a + .06 * sin(i * 3), 0], at: [x, y + h * .5 - .05, z] })); if (i % 4 === 1 && z < 5) out.push(K.part(new THREE.SphereGeometry(.13, 14, 10), [0xff6f9c, 0xffc24a, 0x7fd0ff, 0xb48cff][(i >> 2) % 4], { rough: .3, glow: .35, at: [x, y + h * 1.5, z] })); }
    add(K.settle(K.merge(out), 1), K.candy).name = 'stone';
    solids.push({ x: 0, z: 0, r: 1.70, top: .15, h: .2, snd: 'stone' }, { x: 0, z: 0, r: 1.40, top: .33, h: .33, snd: 'stone' });

    // Plants outside the border; in front only low ones, for the camera moves about there
    const plants = [], sway = (g, x, z, k, yaw = 0) => plants.push(K.move(K.settle(K.lively(g), k), [x, lie(x, z) - .03, z], [0, yaw, 0], k)), kinds = ['pink', 'mint', 'blue', 'lilac', 'orange', 'red', 'peach'];
    [[-9.9, -5.2, 2.6, 0], [-10.8, -3.4, 1.5, 3], [10.0, -5.8, 2.9, 2], [11.2, -3.9, 1.6, 1], [9.7, -7.9, 1.2, 4], [-9.2, -8.1, 1.1, 5], [3.3, -9.3, .75, 5], [-2.75, -9.0, .6, 2], [13.2, -1.8, 3.1, 0], [-13.4, -1.2, 3.0, 1]].forEach(([x, z, k, c], i) => sway(K.mushroom(kinds[c], { seg: 22, q: .5 }), x, z, k, i));
    [[-9.7, -6.9, 2.0, 0xf0446e], [9.4, -9.2, 2.1, 0x8a5be0], [2.75, -8.6, .8, 0xf5871f], [-11.6, .4, 2.3, 0x35c0a0], [11.9, -.6, 2.3, 0xf0446e]].forEach(([x, z, k, c]) => sway(K.lollipop(c, 3, 22), x, z, k, .1));
    [[-11.4, -7.4, 1.5, 0xffa9cc], [11.8, -8.4, 1.6, 0xd9b3ff]].forEach(([x, z, k, c], i) => sway(K.cotton(c, { step: .12, o: i * 7 }), x, z, k, i));
    const blooms = [0xff86b8, 0x5a8dff, 0xffb52e, 0xf25a3c, 0xc07bff, 0xffc4dc].map((c, i) => K.flower(c, i === 1 ? 6 : 5)), sown = [[], [], []], tint = () => { const k = .80 + K.rnd() * .3; return new THREE.Color(k * 1.05, k * 1.25, k * .95); };
    for (let i = 0; i < 150; i++) { const a = K.rnd() * TAU, r = 9.2 + 4.4 * K.rnd() ** 1.5, x = sin(a) * r, z = cos(a) * r; if (z < -5 && abs(x) < 2.2 || z < -9.4 && abs(x) < 8.4) continue; const s = .9 + K.rnd() * .9; plants.push(K.move(K.settle(blooms[i % 6].clone(), 1), [x, lie(x, z) - .01, z], [0, (K.rnd() - .5) * 2, 0], s)); }
    for (let i = 0; i < 2600; i++) { const a = K.rnd() * TAU, r = 8.45 + 8 * K.rnd() ** 1.4, x = sin(a) * r, z = cos(a) * r; if (z < -5 && abs(x) < 1.75) continue; const kind = i % 9 === 0 ? 1 : i % 23 === 0 ? 2 : 0; sown[kind].push([x, lie(x, z), z, kind ? .7 + K.rnd() * .7 : .8 + K.rnd() * .9, K.rnd() * 6.3, tint()]); }
    sown.forEach((L, k) => group.add(K.sown(k, L))); add(K.merge(plants), K.candy).name = 'plants';
    add(mountains(), K.candy, false);
  });

  const castle = makeCastle(), reels = makeReels() /* their signs stand in the order of LANDS */, buttons = [-1, 1].map((dir) => { const b = makeButton(dir); b.dir = dir; b.x = dir * 2.12; b.z = 1.38; b.group.position.set(b.x, 0, b.z); b.solid = { x: b.x, z: b.z, r: .62, top: b.top, h: .2, snd: 'wood' }; group.add(b.group); solids.push(b.solid); return b; });
  const LIFT = TOP - 1.1; castle.group.position.y = LIFT; castle.portal.y += LIFT; castle.display.y += LIFT; group.add(castle.group); blocks.push(...castle.blocks.map((b) => ({ ...b, y0: b.y0 + LIFT, y1: b.y1 + LIFT }))); { const D = castle.display; reels.group.position.set(D.x, D.y, D.z); reels.group.rotation.y = D.yaw; group.add(reels.group); }
  const well = makeWell().group, scroll = makeScroll().group; well.position.set(WELL[0], rise(WELL[1]) - .02, WELL[1]); well.rotation.y = .5; scroll.position.set(SCROLL[0], rise(SCROLL[1]) - .02, SCROLL[1]); scroll.rotation.y = -.6; group.add(well, scroll); { const brew = makeBrew(well.rotation.y); well.add(brew); group.add(makeWind()); }
  let emblem; K.aside(() => { emblem = makeEmblem(castle.portal.x, castle.portal.y + castle.portal.height + .26, castle.portal.z + 1.4); }); emblem.show(reels.index, true); emblem.update(0, 0); group.add(emblem.group);
  blocks.push({ x: WELL[0], z: WELL[1], r: 1.05, y0: -1, y1: 4 }, { x: SCROLL[0], z: SCROLL[1], hx: 1.05, hz: .12, yaw: -.6, r: .15, y0: -1, y1: 5 });
  const nobody = () => {}, V = (x, y, z) => new THREE.Vector3(x, y, z), P = castle.portal, end = P.z + .15; let on = null, held = null;
  // Points the camera keeps in the picture while he is by the podium: the reels, the portal and the name above it. The first two follow him
  const D = castle.display, w = 1.8, frame = [V(), V(), V(2.85, 0, 1.4), V(-2.85, 0, 1.4), V(2.1, -.1, 2.05), ...[-1, 1].flatMap((s) => [-.7, .9].map((y) => V(D.x + s * w * cos(D.yaw), D.y + y, D.z - s * w * sin(D.yaw)))), V(P.x + 1.75, TOP, P.z), V(P.x + 1.75, LIFT + (castle.name?.y1 || 8.6) + .25, P.z)];
  world = {
    group, solids, blocks, jellies: [], gems: [], castle, reels, buttons, emblem, portal: { x: P.x, y: P.y, z: P.z }, focus: K.U.focus.value, U: K.U, px: K.U.px, spawn: V(0, .33, 0), frame, /** Room for more: the scroll too. */ broad: [...frame, V(8.4, 3.3, -1.7)],
    // Nothing here to pick or to kick
    berries: { touch: nobody, update: nobody, clear: nobody, hush: nobody, warm: nobody, plain: nobody }, balls: { list: [], guests: [], step: nobody, show: nobody, home: nobody, warm: nobody },
    keep: (x, z, x0, z0, y) => within(x, z, end, x0, z0, y), /** Which world the portal leads to. */ get land() { return LANDS[reels.index]; },
    /** At once, for a new visit. */
    choose(m) { const i = max(0, LANDS.indexOf(m)); reels.set(i); castle.portal.show(i, true); emblem.show(i, true); on = held = null; },
    /** He stands on `solid`, having come down on it (`fell`) or walked. Gives the button he sets off. */
    tread(solid, fell) { const b = buttons.find((q) => q.solid === solid) || null, hit = b && (b !== held || fell); held = b; if (!hit) return null; b.press(); const n = LANDS.length; reels.turn((reels.index + b.dir + n) % n, b.dir); on = null; return b; },
    /** Is he in the portal? Only after he has been away from it, and not while the reels are rolling. */
    enters(pos) { return !reels.rolling && pos.z < P.z + .62 && abs(pos.x - P.x) < P.width / 2 && pos.y < P.y + 2; },
    update(dt, t) { K.U.time.value = t; K.U.lamps.value = t * 1.7 % 4; reels.update(dt); if (!reels.rolling && on !== reels.index) { castle.portal.show(on = reels.index); emblem.show(on); } castle.portal.update(dt, t); emblem.update(dt, t); for (const b of buttons) { b.update(dt); b.solid.top = b.group.position.y + b.top; } },
  };
  return world;
}
