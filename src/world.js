import * as THREE from 'three';
import * as K from './candy.js';

/** Colour of the haze at the horizon. */
export const FOG = 0x8d6cc9;

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });

/** The bare grey slab from the recording. */
export function makeStudio() {
  const g = new THREE.Group(), s = new THREE.Mesh(new THREE.BoxGeometry(24, .4, 24), std(0xffffff));
  s.position.y = -.2; s.receiveShadow = true; g.add(s);
  const solids = [{ x: 0, z: 0, top: 0, hx: 12, hz: 12, yaw: 0, h: .4, snd: 'stone' }];
  return { group: g, slab: s.material, solids, bound: 11.6, spawn: new THREE.Vector3(0, 0, 0), update() {} };
}

/** Obstacle course through a candy valley. All islands double as colliders. */
export function makeCourse() {
  const group = new THREE.Group(), solids = [], blocks = [], gems = [], pads = [];
  const M = { gem: std(0xffc62e, { emissive: 0xe08a00, emissiveIntensity: .5, roughness: .25, flatShading: true }), red: std(0xd8433c, { roughness: .5 }), white: std(0xfff3df) };
  const add = (geo, mat, x, y, z, parent = group, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; };

  // Static props are collected per area and merged at the end: few draw calls, and areas out of sight are skipped
  const areas = new Map(), put = (geo, x, y, z, k = 1, yaw = rnd() * 6.3, flat = '') => { const key = `${flat}${Math.floor((x + 9) / 18)},${Math.floor(z / 18)}`; if (!areas.has(key)) areas.set(key, []); areas.get(key).push(K.move(geo.clone(), [x, y, z], [0, yaw, 0], k)); };
  const caps = Object.fromEntries(Object.keys(K.CAPS).map((k) => [k, K.mushroom(k)])), small = Object.fromEntries(Object.keys(K.CAPS).map((k) => [k, K.mushroom(k, { seg: 16, q: .5 })])), far = Object.fromEntries(Object.keys(K.CAPS).map((k) => [k, K.mushroom(k, { seg: 11, q: .2 })]));
  const pops = [K.lollipop(0xf0446e), K.lollipop(0xf5871f, 5, 30, true), K.lollipop(0x8a5be0), K.lollipop(0x35c0a0, 3)], fluff = [K.cotton(0xffa9cc), K.cotton(0xd9b3ff), K.cotton(0xffc0b0)], choc = [K.chocolate(), K.chocolate()];
  const blossoms = [0xff86b8, 0x5a8dff, 0xffb52e, 0xf25a3c, 0xc07bff, 0xffc4dc].map((c, i) => K.flower(c, i === 1 ? 6 : 5));

  // The way through the course stays clear of props
  const PATH = [[0, 1.5], [0, -14], [2.6, -19], [5.6, -21.6], [7.2, -23.4], [13, -27.7], [18, -30.4], [18, -47], [15.2, -48], [13.8, -51.8], [7.4, -54.6], [4.4, -53.4], [1.2, -47.8], [-2.9, -45], [-8, -40.5], [-8.6, -37.6], [-11.2, -36.6]];
  const free = (x, z, d) => PATH.every((a, i) => { const b = PATH[i + 1]; if (!b) return true; const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))); return Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) > d; }) && blocks.every((b) => Math.hypot(x - b.x, z - b.z) > b.r + d * .5);

  /** Grass island. `solid` ones can be walked on; the others are scenery. */
  const island = (x, y, z, r, solid = true) => {
    add(K.meadow(r), K.turf, x, y, z); const hang = y > 1.5; put(K.earth(r, hang ? r * 1.25 + 1 : y + 8, hang), x, y, z, 1, 0);
    group.add(K.grass(x, y, z, r)); if (solid) solids.push({ x, z, r, top: y, h: 1.5, snd: 'grass' });
  };
  /** Flowers and small sweets, sparse on the path and dense towards the edge. */
  const garnish = (x, y, z, r) => {
    for (let i = 0; i < r * r * 2.6; i++) { const a = rnd() * 6.3, q = Math.sqrt(rnd()) * (r - .25); put(blossoms[Math.floor(rnd() * 6)], x + Math.cos(a) * q, y, z + Math.sin(a) * q, .55 + rnd() * .95, rnd() * 6.3, 'f'); }
    for (let i = 0; i < r * 5; i++) { const a = rnd() * 6.3, q = r - .2 - rnd() * r * .5, c = [0xff8a2e, 0xffd23f, 0xff5a7a, 0xfff6ea, 0x7fc8ff][i % 5]; put(K.part(new THREE.SphereGeometry(1, 9, 7), c, { rough: .3 }), x + Math.cos(a) * q, y + .05, z + Math.sin(a) * q, .05 + rnd() * .07, 0, 'f'); }
    const kinds = Object.keys(small); for (let i = 0, n = 0; i < 90 && n < r * 2.3; i++) {
      const a = rnd() * 6.3, q = r - .3 - rnd() * r * .32, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (!free(X, Z, 1.25)) continue;
      if (n++ % 3 === 2) { const k = .7 + rnd() * .6; put(pops[n % 4], X, y, Z, k, (rnd() - .5) * 1.2); blocks.push({ x: X, z: Z, r: .1, y0: y, y1: y + k }); } else { const k = .35 + rnd() * .5; put(small[kinds[Math.floor(rnd() * kinds.length)]], X, y, Z, k); blocks.push({ x: X, z: Z, r: .12 * k + .05, y0: y, y1: y + k }); }
    }
  };
  const macaron = (x, y, z, r, c) => { put(K.macaron(r, c), x, y, z, 1); solids.push({ x, z, r, top: y, h: 1, snd: 'stone' }); };
  const slab = (x, y, z, w, l, yaw = 0, icing = 0xffb6d5, h = .5, wood = false) => {
    const geo = K.biscuit(w, h, l, wood ? 0xd9a05e : 0xc98545, icing), s = { x, z, top: y, hx: w / 2, hz: l / 2, yaw, h, snd: wood ? 'wood' : 'stone' };
    if (wood) s.mesh = add(geo, K.candy, x, y - h / 2, z); else put(geo, x, y - h / 2, z, 1, yaw); solids.push(s); return s;
  };
  const bridge = (x0, z0, x1, z1, y, w = 2) => {
    const l = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), n = Math.round(l / .42), out = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < n; i++) out.push(K.part(new THREE.BoxGeometry(w, .12, .375), [0xa0592f, 0x8d4a28, 0xb06a3a][i % 3], { rough: .75, at: [0, -.035, (i + .5) / n * l - l / 2], rot: [0, (rnd() - .5) * .05, 0] }));
    for (const s of [-1, 1]) { for (const z of [-l / 2, 0, l / 2]) { out.push(K.part(new THREE.CylinderGeometry(.11, .12, 1.0, 12), 0x8a4527, { at: [s * w / 2, .42, z] }), K.part(new THREE.SphereGeometry(.11, 12, 6).scale(1, .35, 1), 0xa85c36, { at: [s * w / 2, .92, z] })); } out.push(K.part(new THREE.BoxGeometry(.07, .1, l), 0xa0592f, { at: [s * w / 2, .7, 0] })); }
    put(K.merge(out), cx, y, cz, 1, yaw); solids.push({ x: cx, z: cz, top: y, hx: w / 2 + .1, hz: l / 2 + .1, yaw, h: .3, snd: 'wood' });
  };
  const tree = (x, y, z, k = 1, kind = 'pink') => { put(caps[kind], x, y, z, 2.7 * k); blocks.push({ x, z, r: K.reach(kind) * 2.7 * k, y0: y, y1: y + 2.7 * k }); };
  const rock = (x, y, z, r, i = 0) => { put(choc[i], x, y - .04, z, r * 1.9); blocks.push({ x, z, r: r * .92, y0: y, y1: y + r * 1.9 }); };
  const puff = (x, y, z, r, i = 0) => { put(fluff[i], x, y, z, r); blocks.push({ x, z, r: r * .8, y0: y, y1: y + r * .8 }); };
  const gem = (x, y, z) => { const m = add(new THREE.OctahedronGeometry(.27, 0), M.gem, x, y + .85, z); m.scale.y = 1.4; m.receiveShadow = false; gems.push({ mesh: m, x, y: y + .85, z, taken: false }); };
  const pad = (x, y, z, power) => {
    const cap = add(new THREE.SphereGeometry(1, 32, 14, 0, 7, 0, Math.PI / 2), M.red, x, y + .28, z); cap.scale.set(.95, .42, .95);
    add(new THREE.CylinderGeometry(.42, .5, .34, 16), M.white, x, y + .15, z);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(new THREE.SphereGeometry(.13, 10, 8), M.white, x + Math.cos(a) * .6, y + .59, z + Math.sin(a) * .6).scale.y = .45; }
    pads.push({ x, z, r: .98, top: y + .6, power, cap, t: 9 });
  };

  // 1. Start meadow and bridge
  island(0, 0, 0, 5.5); tree(-3.8, 0, -1.8, 1.05, 'pink'); tree(4, 0, -2.6, .85, 'blue'); rock(3.9, 0, 1.6, .55); rock(-3.6, 0, 2.2, .4, 1); puff(-2.6, 0, -4, .8); puff(2.9, 0, -4.1, .65, 1);
  gem(0, 0, -3.2); bridge(0, -5.2, 0, -12.2, 0); gem(0, 0, -7.4); gem(0, 0, -10);
  // 2. Grove
  island(0, 0, -18.5, 6.8); tree(-4.6, 0, -16.8, 1.2, 'pink'); tree(-3.4, 0, -21.8, 1, 'mint'); tree(3.6, 0, -15, .8, 'blue'); tree(-.8, 0, -23.6, .8, 'lilac'); rock(1.4, 0, -19.6, .8); puff(-4.6, 0, -19.6, 1.1); puff(5.2, 0, -17.4, .95, 1);
  gem(-2.4, 0, -18.4); gem(0, 0, -21.6); gem(3.6, 0, -18.2);
  // 3. Macaron stepping stones
  [[7.2, .25, -23.4, 1.6, 0xff9fc4], [10, .5, -25.9, 1.6, 0x9fdcc4], [13, .8, -27.7, 1.55, 0xc9a6f2]].forEach(([x, y, z, r, c]) => { macaron(x, y, z, r, c); gem(x, y, z); });
  // 4. Mushroom island with a high ledge
  island(17.8, 1, -30, 4.2); tree(20.6, 1, -28.2, .9, 'orange'); tree(15.6, 1, -32.6, .8, 'mint'); pad(18, 1, -32.4, 10.6);
  slab(18, 3.6, -36.2, 4, 3.6, 0, 0xffb6d5, 1); gem(18, 3.6, -36.2); gem(18, 4.3, -33.4);
  // 5. Moving wafer
  const raft = slab(18, 3, -41, 3.6, 3.4, 0, 0xfff0d8, .35, true);
  // 6. Spinning candy cane
  island(18, 2.4, -51, 5); gem(15.2, 2.4, -51); gem(20.8, 2.4, -51); gem(18, 2.4, -53.6);
  put(K.merge([K.part(new THREE.CylinderGeometry(.35, .5, 1.1, 20), 0x4a2216, { rough: .2 }), K.part(new THREE.SphereGeometry(.36, 16, 8).scale(1, .5, 1), 0xff6f9f, { rough: .25, at: [0, .55, 0] })]), 18, 2.95, -51); blocks.push({ x: 18, z: -51, r: .5, y0: 2.4, y1: 3.5 });
  const beam = add(K.cane(.2, 7.6), K.candy, 18, 2.4 + .42, -51); beam.rotation.order = 'YXZ'; beam.rotation.z = Math.PI / 2;
  // 7. Narrow bridges heading back left
  bridge(13.3, -52, 7.4, -54.6, 2.4, 1.3); gem(10.4, 2.4, -53.3); island(5.4, 2.4, -55.5, 2.4); bridge(4.4, -53.4, 1.2, -47.8, 2.4, 1.3); gem(2.8, 2.4, -50.6);
  // 8. Stairs up to the portal
  slab(.2, 2.4, -46.4, 3, 3); slab(-2.9, 3, -45, 2.8, 2.8, .4, 0xb9e8d2); slab(-5.7, 3.7, -43, 2.8, 2.8, -.3, 0xd6bcff); slab(-8, 4.4, -40.5, 2.7, 2.7, .5, 0xffd98f); gem(-2.9, 3, -45); gem(-5.7, 3.7, -43); gem(-8, 4.4, -40.5);
  island(-10, 4.9, -35.6, 4.2); tree(-13, 4.9, -34.2, .9, 'blue'); tree(-6.5, 4.9, -36.4, .5, 'red'); puff(-10, 4.9, -32.9, .9);
  const portal = new THREE.Group(); portal.position.set(-11.2, 6.35, -37.6); portal.rotation.y = .25; group.add(portal);
  add(K.part(new THREE.TorusGeometry(1.35, .24, 14, 90), 0xf0446e, { rough: .25, phase: (x, y, z) => Math.atan2(y, x) * 12 + Math.atan2(z, Math.hypot(x, y) - 1.35) }), K.candy, 0, 0, 0, portal);
  const swirl = add(new THREE.CircleGeometry(1.25, 48), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t;varying vec2 u;void main(){float r=length(u),a=atan(u.y,u.x);float s=.5+.5*sin(a*3.+r*9.-t*3.);gl_FragColor=vec4(mix(vec3(.42,.12,.75),vec3(.35,.9,1.),s*(1.-r*.6)),.88);}',
  }), 0, 0, 0, portal, false);

  for (const s of solids.filter((s) => s.snd === 'grass')) garnish(s.x, s.top, s.z, s.r);

  // Scenery beside the course: giant mushrooms, chocolate, the gingerbread house and islands in the sky
  const side = (x, y, z, r) => { island(x, y, z, r, false); };
  side(-11.5, -1.2, -7, 4); put(caps.pink, -11.8, -1.2, -7.5, 7.2); put(caps.lilac, -9.2, -1.2, -5.2, 2); put(fluff[0], -10, -1.2, -9.2, 1.4); put(pops[1], -8.7, -1.2, -7.2, 1.8, .3);
  side(12.5, -.8, -8.5, 4.2); put(choc[0], 13.6, -.9, -9.6, 4.4); put(K.cotton(0xff9a5c), 13.6, 5.0, -9.5, 1.25); put(K.part(new THREE.CylinderGeometry(.16, .22, 1.7, 12), 0xb9a58a), 13.6, 4.3, -9.5); put(K.part(new THREE.SphereGeometry(.5, 20, 14), 0xffb82e, { fuzz: .3 }), 13.6, 6.1, -9.5); put(fluff[1], 10.2, -.8, -7, 1.3); put(pops[0], 10, -.8, -10, 2.1, -.3); put(caps.red, 12.2, -.8, -5.8, 1.5);
  side(-13, -.6, -23, 3.8); put(caps.mint, -13, -.6, -23.6, 6); put(choc[1], -10.9, -.6, -21.4, 1.9); put(pops[2], -11.2, -.6, -25, 2.2, .5); put(fluff[2], -14.6, -.6, -20.8, 1.2);
  side(5, .6, -36.5, 4.8); put(K.house(), 4.6, .6, -37.2, 1.35, -.12); put(K.deadTree(), 8.3, .6, -36, 1.9, .4); put(K.deadTree(), .9, .6, -35.4, 1.5, 2); put(pops[0], 2.3, .6, -33.4, 1.5, 0); put(pops[3], 6.8, .6, -33.6, 1.7, 0); put(caps.lilac, 8.6, .6, -38.8, 2.6); put(fluff[0], .8, .6, -37.8, 1.3);
  put(K.lights([8.4, 4.2, -36], [5, 5, -36.4], 10), 0, 0, 0, 1, 0); put(K.lights([.9, 3.4, -35.4], [4, 4.8, -36.3], 10), 0, 0, 0, 1, 0); put(K.lights([8.4, 4.2, -36], [14.8, 3.6, -35.8], 18), 0, 0, 0, 1, 0);
  side(27, 9.5, -42, 4); put(caps.red, 26, 9.5, -42.4, 5); put(caps.peach, 29, 9.5, -41.4, 2.6); put(caps.lilac, 27.6, 9.5, -39.6, 1.4); put(K.ballTree(), 24.6, 9.5, -40, 2.4); put(K.mound(0x8a4fc0), 25.6, 9.4, -39.2, 1.2); side(37, 10, -45, 3.4); put(caps.blue, 37.4, 10, -45.3, 3.6); put(fluff[0], 36, 10, -43.2, 1.1);
  side(-20, 8, -47, 4); put(caps.orange, -20.6, 8, -47.4, 4.6); put(pops[0], -17.9, 8, -45.6, 2.2, .3); side(-25, 7, -14, 3.4); put(caps.blue, -25, 7, -14, 4.4); side(30, 6.5, -16, 3.6); put(caps.pink, 30.4, 6.5, -16.4, 4.6); put(fluff[1], 28.4, 6.5, -14.6, 1.1);
  { // Rope bridge between the two islands in the sky
    const a = new THREE.Vector3(30.8, 9.6, -43.2), b = new THREE.Vector3(33.8, 10.1, -44.2), out = [], at = (t, o = 0) => a.clone().lerp(b, t).add(new THREE.Vector3(0, o - Math.sin(t * Math.PI) * .45, 0));
    for (let i = 0; i <= 9; i++) { const p = at(i / 9); out.push(K.part(new THREE.BoxGeometry(.28, .07, 1), 0x8d4a28, { at: p.toArray(), rot: [0, .32, 0] })); if (i % 3 === 0) for (const s of [-.5, .5]) out.push(K.part(new THREE.CylinderGeometry(.04, .04, .7, 6), 0x8d4a28, { at: [p.x + s * .31, p.y + .35, p.z + s * .95] })); }
    for (const s of [-.5, .5]) out.push(K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map((t) => at(t, .66).add(new THREE.Vector3(s * .31, 0, s * .95)))), 16, .03, 5), 0xc98a5a)); put(K.merge(out), 0, 0, 0, 1, 0);
  }
  for (const [key, list] of areas) add(K.merge(list), K.candy, 0, 0, 0).castShadow = key[0] !== 'f'; // flowers throw no shadows

  // The valley with its rainbow rivers, and the sky
  group.add(K.valley(), K.sky(new THREE.Color(FOG)), K.festive());
  const fluffFar = K.cotton(0xffa9cc, { step: .15 }), chocFar = K.chocolate({ step: .085 });
  for (const [k, n] of [['pink', 16], ['mint', 14], ['blue', 14], ['lilac', 12], ['orange', 12], ['red', 14]]) group.add(K.scatter(far[k], n, 3, 8));
  [0xf0446e, 0xff9a2e, 0x8a5be0, 0x35c0a0].forEach((c, i) => group.add(K.scatter(K.lollipop(c, 3, 14), 11, 3, 6.5))); group.add(K.scatter(fluffFar, 34, 2.2, 5.5, .1), K.scatter(chocFar, 16, 3.5, 9), K.scatter(K.tower(), 22, 4, 9), K.scatter(K.mound(0x7a5aa6), 14, 1.6, 4), K.scatter(K.mound(0xc4487a), 9, 1.5, 3.5), K.scatter(K.mound(0x3f9d98), 8, 1.8, 4)); blossoms.forEach((b) => group.add(K.scatter(b, 26, 3, 7)));

  const world = {
    group, solids, blocks, gems, pads, focus: K.U.focus.value, px: K.U.px, floor: -4.4, spawn: new THREE.Vector3(0, 0, 1.5), portal: { x: -11.2, y: 4.9, z: -37.6 },
    beam: { x: 18, z: -51, y: 2.4, a: 0, half: 3.95 },
    update(dt, t) {
      const z = -42.2 + Math.cos(t * .8) * 2.0, y = 3 + Math.cos(t * .8) * .35;
      raft.dz = z - raft.z; raft.z = z; raft.top = y; raft.mesh.position.set(raft.x, y - .175, z);
      this.beam.a = t * 1.15; beam.rotation.y = this.beam.a;
      swirl.material.uniforms.t.value = K.U.time.value = t;
      for (const [i, g] of gems.entries()) if (!g.taken) { g.mesh.rotation.y = t * 2 + i; g.mesh.position.y = g.y + Math.sin(t * 2.4 + i) * .09; }
      for (const p of pads) { p.t += dt; const q = Math.exp(-p.t * 6) * Math.cos(p.t * 24); p.cap.scale.set(.95 + q * .18, .42 - q * .2, .95 + q * .18); }
    },
  };
  world.update(0, 0); return world;
}
