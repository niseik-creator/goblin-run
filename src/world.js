import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as K from './candy.js';
import { makeAura } from './magic.js';
import { FLOORS, floor, levels } from './floors.js';
import { makeBerries } from './berries.js';
import { makeBalls } from './balls.js';
import { makePole } from './pole.js';
import { makeFloaters } from './floaters.js';
import { makeParty } from './party.js';
import { poleAura } from './aura.js';
import { makeCurrent } from './current.js';
import { makeOrgan } from './organ.js';
import { makeIsle } from './isle.js';
import { makeReturnGate } from './castle.js';
import { islands } from './islands.js';

/** Colour of the haze at the horizon. */
export const FOG = 0x9593d8;

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });

/** A jelly friend with its collider. `play`: the sound it makes, set by whoever puts it there. */
function friend(c, x, y, z, yaw, parent, size = 1, mat = K.candy) {
  const g = new THREE.Group(), add = (geo, a, b, shade) => { const m = new THREE.Mesh(K.settle(geo, 1), mat); m.position.set(0, a, b); m.castShadow = m.receiveShadow = shade; g.add(m); return m; };
  if (size !== 1) { const p = new THREE.Group(); p.position.set(x, y, z); p.scale.setScalar(size); parent.add(p); parent = p; } else g.position.set(x, y, z); g.rotation.y = yaw; parent.add(g); add(K.jelly(c), 0, 0, true); const mouth = add(K.mouth(), .14, .505, false); mouth.rotation.x = -.12;
  return { x, z, solid: { x, z, r: .52 * size, top: y + .33 * size, h: .32 * size, snd: 'grass' }, ground: y + .01 + .33 * (size - 1), y, size, body: g, mouth, t: 9, hard: 0, on: false };
}
/** They are squashed when he lands, then they wobble; the mouth is open while they sing. */
function wobble(list, dt, t) {
  for (const [i, j] of list.entries()) {
    if (!j.solid) continue; j.t += dt; const q = Math.exp(-j.t * 4.2) * Math.cos(j.t * 21) * (.12 + .26 * j.hard), y = 1 - q + .02 * Math.sin(t * 2.1 + i) - (j.bob || 0), w = 1 / Math.sqrt(y), sing = j.t < .75 ? (.55 + .45 * Math.abs(Math.sin(j.t * 17))) * (1 - (j.t / .75) ** 4) : 0;
    j.body.scale.set(w, y, w); j.solid.top = j.y + .325 * y * j.size; j.mouth.visible = sing > .02; j.mouth.scale.set(1.05 - .25 * sing, .25 + 1.05 * sing, 1);
  }
}

/** The portal back to the castle square: where one goes through, and what stands beside the opening. */
function wayHome(parent, x, y, z, yaw, k) {
  let gate2; K.aside(() => { gate2 = makeReturnGate(); }); gate2.group.position.set(x, y, z); gate2.group.rotation.y = yaw; gate2.group.scale.setScalar(k); parent.add(gate2.group); const c = Math.cos(yaw), n = Math.sin(yaw), wall = (u, v, o) => ({ x: x + (u * c + v * n) * k, z: z + (v * c - u * n) * k, y0: y - 1, y1: y + 5 * k, ...o });
  return { gate2, exit: { x, y, z, yaw, wide: gate2.width * k }, posts: [wall(-1.62, -.3, { r: .58 * k }), wall(1.62, -.3, { r: .58 * k }), wall(0, -.72 * k, { hx: 1.6 * k, hz: .05, yaw, r: .06 })] };
}

/** The bare grey slab from the recording. */
export function makeStudio(film) {
  const g = new THREE.Group(), s = new THREE.Mesh(new THREE.BoxGeometry(24, .4, 24), std(0xffffff));
  s.position.y = -.2; s.receiveShadow = true; g.add(s);
  const solids = [{ x: 0, z: 0, top: 0, hx: 12, hz: 12, yaw: 0, h: .4, snd: 'stone' }];
  // A plain box to jump up on: on its edges he loses his balance, just as on the islands
  const B = { x: 2, z: -6.4, top: 1.1, hx: 1.35, hz: 1.35, yaw: .3, h: 1.1, snd: 'stone' }, box = new THREE.Mesh(new RoundedBoxGeometry(B.hx * 2, B.h, B.hz * 2, 4, .07), std(0xa7a09e));
  box.position.set(B.x, B.h / 2, B.z); box.rotation.y = B.yaw; box.castShadow = box.receiveShadow = true; g.add(box); solids.push(B);
  // Levels to try out how the figures walk over things, all in the heights of the course
  const grey = [0xa7a09e, 0x9a9392, 0xb4adaa].map((c) => std(c)), show = (geo, m, x, y, z, yaw = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = yaw; o.castShadow = o.receiveShadow = true; g.add(o); };
  // Stairs up to the box
  const c = Math.cos(B.yaw), n = Math.sin(B.yaw); [.85, .57, .29].forEach((top, i) => {
    const u = -(B.hx + .45 + i * .9), s = { x: B.x + u * c, z: B.z - u * n, top, hx: .45, hz: 1.1, yaw: B.yaw, h: top, snd: 'stone' }; solids.push(s); show(new RoundedBoxGeometry(.9, top, 2.2, 3, .045), grey[i % 2 ? 0 : 1], s.x, top / 2, s.z, B.yaw);
  });
  // Soft cushions, shaped and spaced like the jelly friends
  const dome = new THREE.LatheGeometry(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI / 2, r = Math.cos(a) ** .7; return new THREE.Vector2(.525 * r, .32 * Math.max(0, 1 - r ** 6) ** .35); }), 36), jellies = [];
  for (let i = 0; i < 5; i++) { const x = 5.4 + i * 1.2, z = -5.6 + Math.sin(i / 4 * Math.PI) * -.5; show(dome, grey[i % 3], x, 0, z); solids.push({ x, z, r: .52, top: .32, h: .32, snd: 'grass' }); jellies.push({ x, z, ground: 0, body: { scale: { y: 1 } } }); }
  // Round cakes with the gaps and heights of the macarons
  [[-4.2, -4.4, .25, 1.6], [-7.0, -6.9, .5, 1.6], [-9.9, -8.7, .8, 1.55]].forEach(([x, z, top, r], i) => {
    const e = .07, edge = Array.from({ length: 7 }, (_, k) => { const a = k / 6 * Math.PI / 2; return new THREE.Vector2(r - e + Math.cos(a) * e, top - e + Math.sin(a) * e); }); show(new THREE.LatheGeometry([new THREE.Vector2(r, 0), ...edge, new THREE.Vector2(0, top)], 56), grey[i], x, 0, z); solids.push({ x, z, r, top, h: top, snd: 'stone' });
  });
  // The totem pole on the left, on its rock in the grass. Seen from the friend who starts it, it stands to one side, so that he does not hide the lowest faces
  let pole; K.aside(() => { K.paintLawn(); pole = makePole(g, solids, jellies, friend, -8.3, -1.2, .50, 2.75); });
  // The musical slab on the side of the other figures: four floors, on each of which his steps play another instrument and another tune
  const W = 10, D = 12, side = std(0x8a8280);
  FLOORS.forEach((f, i) => {
    const x = 12 + W * (i % 2 + .5), z = D * (Math.floor(i / 2) - .5), top = floor(f, W, D), m = new THREE.Mesh(new THREE.BoxGeometry(W, .4, D), [side, side, top, side, side, side]); m.position.set(x, -.2, z); m.receiveShadow = true; g.add(m);
    solids.push({ x, z, top: 0, hx: W / 2, hz: D / 2, yaw: 0, h: .4, snd: f.snd, tune: f.tune });
    const L = levels(f, top, W, D); L.mesh.position.set(x, 0, z); g.add(L.mesh); for (const q of L.solids) solids.push({ ...q, x: x + q.x, z: z + q.z, snd: f.snd, tune: f.tune });
    K.aside(() => f.friends.forEach((c, n) => { const j = friend(c, x + (n - 1) * 1.45, -.01, z - (n === 1 ? .9 : .35), (n - 1) * .2, g); j.play = ['friend', f.tune, n]; j.solid.tune = f.tune; solids.push(j.solid); jellies.push(j); })); // three in an arc, close enough to walk across
  });
  for (const q of solids) q.tune ||= 'grey';
  const bound = [-11.6, 12 + 2 * W - .4, -11.6, 11.6], middle = (name) => { const i = FLOORS.findIndex((f) => f.tune === name); return [12 + W * (i % 2 + .5), D * (Math.floor(i / 2) - .5)]; };
  let berries, balls, floaters; K.aside(() => { floaters = makeFloaters(g); berries = makeBerries(g, middle, null, film); balls = makeBalls(g, solids, bound, middle, null, pole); });
  const organ = makeOrgan(g, solids, -6.3, 6.3, pole); // an orchestra to hop on: it comes and goes with the board before the pole
  let party, isle; const aloft = []; /* ground up in the air: only the player can land on it, from above */ K.aside(() => { isle = makeIsle(g, -3.7, 6.0, 5.5); party = makeParty(g, solids, jellies, friend, pole, berries.film, organ, isle, aloft); }); // the board comes up before the pole with the second jump
  const { gate2, exit, posts } = wayHome(g, -1.5, 0, -10.3, 0, .9);
  const aura = poleAura(pole), current = makeCurrent(g, pole, pole.rock.top); // its magic while it plays, and its bass round the rock
  return { group: g, gate2, exit, blocks: posts, slab: s.material, pole, party, aura, current, organ, isle, aloft, solids, jellies, berries, balls, floaters, bound, spawn: new THREE.Vector3(0, 0, 0), prepare(camera, share) { pole.thin(share); party.thin(share); aura.thin(share); }, update(dt, t) { K.U.time.value = t; wobble(jellies, dt, t); } };
}

/** Obstacle course through a candy valley. All islands double as colliders.
 * Built in steps: yields how far it is (0-1) and returns the world, so that a loading screen can follow along. */
export function* makeCourse(film) {
  yield 0; K.paintLawn(); yield .06;
  const group = new THREE.Group(), solids = [], blocks = [], gems = [], pads = [], jellies = [];
  const M = { gem: std(0xffc62e, { emissive: 0xe08a00, emissiveIntensity: .38, roughness: .6, flatShading: true }) };
  const add = (geo, mat, x, y, z, parent = group, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; };

  // Static props are collected per area and merged at the end: few draw calls, and areas out of sight are skipped
  const near = [], areas = new Map(), put = (geo, x, y, z, k = 1, yaw = rnd() * 6.3, flat = '') => { const key = `${flat}${Math.floor((x + 9) / 18)},${Math.floor(z / 18)}`; if (!areas.has(key)) areas.set(key, []); areas.get(key).push(K.move(K.settle(geo.clone(), k), [x, y, z], [0, yaw, 0], k)); };
  const caps = Object.fromEntries(Object.keys(K.CAPS).map((k) => [k, K.mushroom(k)])), small = Object.fromEntries(Object.keys(K.CAPS).map((k) => [k, K.mushroom(k, { seg: 16, q: .5 })])), far = Object.fromEntries(Object.keys(K.CAPS).map((k) => [k, K.mushroom(k, { seg: 11, q: .2 })]));
  const pops = [K.lollipop(0xf0446e), K.lollipop(0xf5871f, 5, 30, true), K.lollipop(0x8a5be0), K.lollipop(0x35c0a0, 3)], fluff = [K.cotton(0xffa9cc), K.cotton(0xd9b3ff), K.cotton(0xffc0b0), K.cotton(0xf3c6ff)], choc = [K.chocolate({ step: .038, o: 1 }), K.chocolate({ step: .046 })];
  for (const g of [...Object.values(caps), ...Object.values(small), ...Object.values(far), ...pops, ...fluff]) K.lively(g);
  yield .3;
  const blossoms = [0xff86b8, 0x5a8dff, 0xffb52e, 0xf25a3c, 0xc07bff, 0xffc4dc].map((c, i) => K.lively(K.flower(c, i === 1 ? 6 : 5)));

  // The way through the course stays clear of props
  const PATH = [[0, 1.5], [0, -14], [2.6, -19], [5.6, -21.6], [7.2, -23.4], [13, -27.7], [18, -30.4], [18, -47], [15.2, -48], [13.8, -51.8], [7.4, -54.6], [4.4, -53.4], [1.2, -47.8], [-2.9, -45], [-8, -40.5], [-8.6, -37.6], [-11.2, -36.6]];
  const free = (x, z, d) => PATH.every((a, i) => { const b = PATH[i + 1]; if (!b) return true; const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))); return Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) > d; }) && !(x < 0 && x > -10.6 && Math.abs(z + 17.6) < d) && blocks.every((b) => Math.hypot(x - b.x, z - b.z) > b.r + d * .5);

  // The gingerbread house stands on its own island beyond the grove, with a bridge, and jelly friends in an arc before the door
  const H = { x: 4.6, y: .6, z: -37.2, k: 1.35, yaw: -.62 }, WAY = [[2.0, -24.7], [3.75, -32.1]], JELLIES = [0xff5a86, 0xffa53d, 0xffd93f, 0x6fdc6a, 0x45c8f0, 0x9a78f5, 0xff86d8].map((c, i) => { const a = H.yaw + (-45 + i * 21.7) * Math.PI / 180; return { c, a, x: H.x + Math.sin(a) * 3.3, z: H.z + Math.cos(a) * 3.3 }; });
  const WAYS = [WAY, [[3.6, 1.7], [5.6, 1.8]], [[18.1, -26.3], [18, -28.4]], [[-16.8, -18.4], [-14.8, -18.4]], [[-14.6, -36.9], [-12.6, -37.2]]]; // to the house, and to and from the musical islands
  const lane = (x, z, d) => WAYS.some(([[a, b], [c, e]]) => { const u = c - a, v = e - b, t = Math.max(-.08, Math.min(1.1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); return Math.hypot(x - a - u * t, z - b - v * t) < d; });
  /** Mows what has already grown, so that the rest of the valley stays as it was. */
  const mow = (list, cut) => { const m = new THREE.Matrix4(), O = new THREE.Matrix4().makeScale(0, 0, 0); for (const g of list) for (let i = 0; i < g.count; i++) { g.getMatrixAt(i, m); if (cut(m.elements[12], m.elements[14])) g.setMatrixAt(i, O); } return list; };

  // The rainbow stream crosses the first meadow in two places, as in the reference picture
  const streams = [K.stream([[-5.9, 1.2], [-4.2, 1.55], [-3.0, 2.35], [-2.2, 3.45], [-1.98, 4.6], [-2.05, 6]], .8, 5.5), K.stream([[5.9, -3.6], [4.7, -2.5], [4.6, -1.3], [5.9, -.4]], .6, 5.5)], wet = (x, z, d) => streams.some((q) => q.covers(x, z, d)); group.add(...streams);

  /** Grass island. `solid` ones can be walked on; the others are scenery. */
  const island = (x, y, z, r, solid = true) => {
    near.push(add(K.meadow(r), K.turf, x, y, z)); const hang = y > 1.5; put(K.earth(r, hang ? r * 1.25 + 1 : y + 8, hang), x, y, z, 1, 0);
    group.add(K.grass(x, y, z, r, x || z ? null : (a, b) => wet(a, b, .02) || (Math.abs(a) < 1.15 && Math.abs(b) > 5.05))); if (solid) solids.push({ x, z, r, top: y, h: 1.5, snd: 'grass' });
  };
  /** Flowers and small sweets, sparse on the path and dense towards the edge. */
  const garnish = (x, y, z, r) => {
    for (let i = 0; i < r * r * (z ? 2.6 : 3.8); i++) { const a = rnd() * 6.3, q = Math.sqrt(rnd()) * (r - .25); if (!z && wet(Math.cos(a) * q, Math.sin(a) * q, .15)) continue; put(blossoms[Math.floor(rnd() * 6)], x + Math.cos(a) * q, y, z + Math.sin(a) * q, .5 + rnd() * .85, (rnd() - .5) * 1.8, 'f'); }
    for (let i = 0; i < r * 3.5; i++) { const a = rnd() * 6.3, q = r - .2 - rnd() * r * .5, c = [0xff8a2e, 0xffd23f, 0xff5a7a, 0xfff6ea, 0x7fc8ff][i % 5]; put(K.part(new THREE.SphereGeometry(1, 9, 7), c, { rough: .3 }), x + Math.cos(a) * q, y + .05, z + Math.sin(a) * q, .035 + rnd() * .05, 0, 'f'); }
    const plant = (...a) => { if (!lane(a[1], a[3], 1.35)) return put(...a), true; if (a.length < 6) rnd(); return false; }; // keeps the way to the house open without changing anything else
    const kinds = Object.keys(small); for (let i = 0, n = 0; i < 90 && n < r * 2.3; i++) {
      const a = rnd() * 6.3, q = r - .3 - rnd() * r * .32, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (!free(X, Z, 1.25) || (!z && (wet(X, Z, .25) || Z > 1))) continue;
      if (n++ % 3 === 2) { const k = .7 + rnd() * .6; if (plant(pops[n % 4], X, y, Z, k, (rnd() - .5) * 1.2)) blocks.push({ x: X, z: Z, r: .1, y0: y, y1: y + k }); } else { const k = .35 + rnd() * .5; if (plant(small[kinds[Math.floor(rnd() * kinds.length)]], X, y, Z, k)) blocks.push({ x: X, z: Z, r: .12 * k + .05, y0: y, y1: y + k }); }
    }
  };
  const macaron = (x, y, z, r, c) => { put(K.macaron(r, c), x, y, z, 1); solids.push({ x, z, r, top: y, h: 1, snd: 'stone' }); };
  const slab = (x, y, z, w, l, yaw = 0, icing = 0xffb6d5, h = .5, wood = false) => {
    const geo = K.biscuit(w, h, l, wood ? 0xd9a05e : 0xc98545, icing), s = { x, z, top: y, hx: w / 2, hz: l / 2, yaw, h, snd: wood ? 'wood' : 'stone' };
    if (wood) s.mesh = add(geo, K.candy, x, y - h / 2, z); else put(geo, x, y - h / 2, z, 1, yaw); solids.push(s); return s;
  };
  const bridge = (x0, z0, x1, z1, y, w = 2) => {
    const l = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), n = Math.round(l / .42), out = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < n; i++) out.push(K.part(new THREE.BoxGeometry(w, .12, .375), [0x96603a, 0x845233, 0xa67046][i % 3], { rough: .75, at: [0, -.035, (i + .5) / n * l - l / 2], rot: [0, (rnd() - .5) * .05, 0] }));
    for (const s of [-1, 1]) { for (const z of [-l / 2, 0, l / 2]) { out.push(K.part(new THREE.CylinderGeometry(.11, .12, 1.0, 12), 0x7f4d32, { at: [s * w / 2, .42, z] }), K.part(new THREE.SphereGeometry(.11, 12, 6).scale(1, .35, 1), 0xa85c36, { at: [s * w / 2, .92, z] })); } out.push(K.part(new THREE.BoxGeometry(.07, .1, l), 0x96603a, { at: [s * w / 2, .7, 0] })); }
    put(K.merge(out), cx, y, cz, 1, yaw); solids.push({ x: cx, z: cz, top: y, hx: w / 2 + .1, hz: l / 2 + .1, yaw, h: .3, snd: 'wood' });
  };
  const tree = (x, y, z, k = 1, kind = 'pink') => { put(caps[kind], x, y, z, 2.7 * k); blocks.push({ x, z, r: K.reach(kind) * 2.7 * k, y0: y, y1: y + 2.7 * k }); };
  const rock = (x, y, z, r, i = 0) => { put(choc[i], x, y - .04, z, r * 1.9, -.2); blocks.push({ x, z, r: r * .92, y0: y, y1: y + r * 1.9 }); };
  const puff = (x, y, z, r, i = 0) => { put(fluff[i], x, y, z, r); blocks.push({ x, z, r: r * .8, y0: y, y1: y + r * .8 }); };
  const gem = (x, y, z) => { const m = add(new THREE.OctahedronGeometry(.27, 0), M.gem, x, y + .85, z); m.scale.y = 1.4; m.receiveShadow = false; gems.push({ mesh: m, x, y: y + .85, z, taken: false }); };
  const pad = (x, y, z, power) => {
    const cap = add(caps.red, K.candy, x, y - .02, z); cap.scale.set(1.5, .64, 1.5);
    pads.push({ x, z, r: .98, top: y + .6, power, cap, t: 9 });
  };

  // 1. Start meadow and bridge
  // (every prop stands where the reference picture has it, seen from the first camera position)
  island(0, 0, 0, 5.5); bridge(0, 12, 0, 5.5, 0); island(0, 0, 14.6, 3.4);
  tree(-3.6, 0, -4.05, 1.78, 'pink'); puff(-2.7, 0, -3.0, 1.35); tree(-2.65, 0, -1.4, .25, 'lilac'); tree(-3.7, 0, -1.7, .4, 'blue'); put(caps.orange, -1.5, 0, -4.4, .5); put(pops[1], -2.55, 0, .5, .72, .1); put(pops[2], -4.3, 0, -2.6, 1.15, .2);
  rock(2.65, 0, -2.9, .78); puff(1.95, 0, -4.4, .9); put(pops[0], 3.75, 0, -2.6, 1.3, -.2); tree(1.85, 0, 2.6, .33, 'blue'); put(caps.red, 2.75, 0, 2.5, .55); puff(2.05, 0, 4.3, .6, 3);
  gem(0, 0, -3.2); bridge(0, -5.2, 0, -12.2, 0); gem(0, 0, -7.4); gem(0, 0, -10);
  // 2. Grove
  island(0, 0, -18.5, 6.8); tree(-3.2, 0, -14.9, 1.35, 'mint'); put(pops[0], -4.7, 0, -14.6, 2.5, .1); tree(-3.4, 0, -21.8, 1.2, 'pink'); tree(4.7, 0, -14.6, .4, 'lilac'); tree(-1.6, 0, -23.8, .5, 'lilac'); rock(1.4, 0, -19.6, .8); puff(-4.6, 0, -19.6, 1.1); rock(5.3, 0, -17.4, 1.4, 1); put(K.part(new THREE.CylinderGeometry(.11, .16, 1.0, 12), 0xb9a58a), 5.3, 2.9, -17.4); put(K.cotton(0xff9a5c), 5.3, 3.2, -17.4, .75); put(K.part(new THREE.SphereGeometry(.3, 18, 12), 0xffb82e, { fuzz: .3 }), 5.3, 3.9, -17.4);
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

  // The dance glade: a grass island beside the grove with bare earth in the middle and a ring of mushrooms that dance along
  const A = { x: -12.5, y: 0, z: -18.5, r: 3.9 }, kept = seed, dancers = [], spots = [[-2.75, .9, 'blue', .9], [-2.45, -1.5, 'pink', 1.35], [-1.1, -2.7, 'mint', .95], [.5, -2.85, 'orange', 1.25], [2.0, -2.2, 'lilac', 1.0], [-2.0, 2.2, 'peach', .7], [2.5, 1.7, 'red', .7]];
  const bare = (x, z) => Math.hypot(x, z) - 1.75 - .16 * Math.sin(Math.atan2(z, x) * 3 + 1) - .09 * Math.sin(Math.atan2(z, x) * 7);
  bridge(-6.4, -17.9, -9.0, -18.2, 0, 1.8); gem(-5.2, 0, -17.6); gem(-7.7, 0, -18.05);
  for (const [i, [x, z, kind, k]] of spots.entries()) { const m = add(small[kind], K.candy, A.x + x, A.y - .02, A.z + z); m.scale.setScalar(k); dancers.push({ m, k, i }); blocks.push({ x: A.x + x, z: A.z + z, r: .14 * k + .04, y0: A.y, y1: A.y + k }); }
  K.aside(() => {
    near.push(add(K.meadow(A.r), K.turf, A.x, A.y, A.z)); put(K.earth(A.r, A.y + 8, false), A.x, A.y, A.z, 1, 0); solids.push({ x: A.x, z: A.z, r: A.r, top: A.y, h: 1.5, snd: 'grass', glade: true });
    group.add(K.grass(A.x, A.y, A.z, A.r, (x, z) => bare(x, z) < -.12)); garnish(A.x, A.y, A.z, A.r);
    group.add(...K.tallGrass(A.x, A.y, A.z, A.r, (x, z) => Math.hypot(x - A.x, z - A.z) > 2.5 && free(x, z, .75)));
    const soil = new THREE.CircleGeometry(1, 56, 0, Math.PI * 2).rotateX(-Math.PI / 2), P = soil.attributes.position; for (let i = 1; i < P.count; i++) { const t = Math.atan2(P.getZ(i), P.getX(i)), r = 1.80 + .16 * Math.sin(t * 3 + 1) + .09 * Math.sin(t * 7); P.setXYZ(i, Math.cos(t) * r, 0, Math.sin(t) * r); }
    put(K.part(soil, 0x9a6a50, { fuzz: .25, rough: 1 }), A.x, A.y + .02, A.z, 1, 0);
    for (let i = 0; i < 26; i++) { const t = i / 26 * 6.283 + rnd() * .12, r = 1.84 + .16 * Math.sin(t * 3 + 1) + .09 * Math.sin(t * 7); put(K.part(new THREE.SphereGeometry(1, 8, 6).scale(1, .55, .8), [0xc79a86, 0xe0b8a4, 0xa97766][i % 3], { rough: .9 }), A.x + Math.cos(t) * r, A.y + .02, A.z + Math.sin(t) * r, .07 + rnd() * .07, rnd() * 6); }
  });
  // The flying mushroom with its little wings
  const gold = caps.red.clone(), GC = gold.attributes.color, GY = gold.attributes.fy; // golden and lit from within, so that it stands out from all the others
  for (let i = 0; i < GC.count; i++) { if (GC.getX(i) > GC.getY(i) * 1.7) GC.setXYZ(i, 1, .60 + .2 * GC.getY(i), .06); GY.setY(i, .42); }
  const flyer = new THREE.Group(), body = add(gold, K.candy, 0, -.45, 0, flyer); body.scale.setScalar(.95); group.add(flyer);
  const wing = K.merge([K.part(new THREE.SphereGeometry(.5, 20, 12).scale(.95, .62, .05), 0xffd9f1, { glow: .55, at: [.55, .24, 0], rot: [0, 0, .45] }), K.part(new THREE.SphereGeometry(.5, 18, 10).scale(.62, .44, .05), 0xffa9dc, { glow: .55, at: [.42, -.20, 0], rot: [0, 0, -.4] })]);
  const wings = [-1, 1].map((s) => { const w = add(wing, K.candy, 0, -.12, -.10, flyer); w.userData.s = s; return w; });
  const halo = add(new THREE.PlaneGeometry(4.2, 4.2), new THREE.ShaderMaterial({ uniforms: { t: K.U.time },
    transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;p.z-=.7;gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform float t;varying vec2 u;void main(){float r=length(u),a=atan(u.y,u.x),s=.5+.5*sin(a*8.+t*1.2);gl_FragColor=vec4(mix(vec3(1.,.45,.85),vec3(1.,.92,.75),exp(-r*r*5.)),pow(max(0.,1.-r),1.6)*(.62+.38*s));}`,
  }), 0, 0, 0, flyer, false); halo.renderOrder = 1; const aura = makeAura(K.U.time, .03 - 1.5); group.add(aura);
  const disco = { ...A, taken: false, ready: 0, flyer, dancers }; seed = kept;

  yield .42;
  for (const s of solids.filter((s) => s.snd === 'grass' && s.z < 10 && !s.glade)) {
    garnish(s.x, s.top, s.z, s.r); yield .48;
    group.add(...mow(K.tallGrass(s.x, s.top, s.z, s.r, (x, z) => free(x, z, .75) && !(s.z === 0 && (wet(x, z, .12) || Math.hypot(x, z - 1.5) < 1.1)) && !solids.some((q) => q.snd === 'wood' && Math.hypot(x - q.x, z - q.z) < q.hz + .1 && Math.abs((x - q.x) * Math.cos(q.yaw) - (z - q.z) * Math.sin(q.yaw)) < q.hx + .15)), (x, z) => lane(x, z, 1.15)));
  }

  // Scenery beside the course: giant mushrooms, chocolate, the gingerbread house and islands in the sky
  const side = (x, y, z, r, cut = () => false) => { island(x, y, z, r, false); group.add(...mow(K.tallGrass(x, y, z, r, () => true), cut)); };
  side(-11.5, -1.2, -7, 4); put(caps.pink, -11.8, -1.2, -7.5, 8.4); put(caps.lilac, -9.2, -1.2, -5.2, 2); put(fluff[0], -10, -1.2, -9.2, 1.4); put(pops[1], -8.7, -1.2, -7.2, 1.8, .3);
  side(12.5, -.8, -8.5, 4.2); put(choc[0], 13.6, -.9, -9.6, 4.4); put(K.cotton(0xff9a5c), 13.6, 5.0, -9.5, 1.25); put(K.part(new THREE.CylinderGeometry(.16, .22, 1.7, 12), 0xb9a58a), 13.6, 4.3, -9.5); put(K.part(new THREE.SphereGeometry(.5, 20, 14), 0xffb82e, { fuzz: .3 }), 13.6, 6.1, -9.5); put(fluff[1], 10.2, -.8, -7, 1.3); put(pops[0], 10, -.8, -10, 2.1, -.3); put(caps.red, 12.2, -.8, -5.8, 1.5);
  side(-14, -.6, -26.5, 3.8); put(caps.mint, -14, -.6, -27.1, 6); put(choc[1], -11.9, -.6, -24.9, 1.9); put(pops[2], -12.2, -.6, -28.5, 2.2, .5); put(fluff[2], -15.6, -.6, -24.3, 1.2);
  side(5, .6, -36.5, 4.8, (x, z) => lane(x, z, 1.2) || Math.abs(Math.hypot(x - H.x, z - H.z) - 2.9) < 1.05 && Math.cos(Math.atan2(x - H.x, z - H.z) - H.yaw - .35) > .1); put(K.house(), H.x, H.y, H.z, H.k, H.yaw); put(pops[0], 1.75, .6, -39.0, 2.9, .1); put(caps.orange, 2.9, .6, -40.2, 3.4, 0); put(K.deadTree(), 8.3, .6, -36, 1.9, .4); put(K.deadTree(), .9, .6, -35.4, 1.5, 2); put(pops[0], 2.3, .6, -33.4, 1.5, 0); put(pops[3], 6.8, .6, -33.6, 1.7, 0); put(caps.lilac, 8.6, .6, -38.8, 2.6); put(fluff[0], .8, .6, -37.8, 1.3);
  put(K.lights([8.4, 4.2, -36], [5.45, 5.6, -37.2], 10), 0, 0, 0, 1, 0); put(K.lights([.9, 3.4, -35.4], [4, 4.8, -36.3], 10), 0, 0, 0, 1, 0); put(K.lights([8.4, 4.2, -36], [14.8, 3.6, -35.8], 18), 0, 0, 0, 1, 0);
  { // Now the house can be visited
    const was = seed, c = Math.cos(H.yaw), n = Math.sin(H.yaw), solid = (x, z, r, high) => blocks.push({ x, z, r, y0: .4, y1: .6 + high });
    K.aside(() => {
      bridge(...WAY[0], ...WAY[1], .3, 1.9); const yaw = Math.atan2(WAY[1][0] - WAY[0][0], WAY[1][1] - WAY[0][1]); put(K.part(new THREE.BoxGeometry(1.9, .3, .3), 0x7f4d32), WAY[0][0], .1, WAY[0][1], 1, yaw);
      solids.push({ x: 5, z: -36.5, r: 4.8, top: .6, h: 1.5, snd: 'grass' });
      for (const [x, z, hx, hz] of [[0, 0, 1.62, 1.28], [-1.48, -.1, .58, .75]]) blocks.push({ x: H.x + (x * c + z * n) * H.k, z: H.z + (z * c - x * n) * H.k, hx: hx * H.k, hz: hz * H.k, yaw: H.yaw, r: .28, y0: .4, y1: 6.6 }); // as wide as the roof, so that no hat bumps into the eaves
      for (const [x, z, r, h] of [[1.75, -39, .16, 2.9], [2.9, -40.2, .1 * 3.4, 3.4], [8.3, -36, .22, 1.9], [.9, -35.4, .18, 1.5], [2.3, -33.4, .1, 1.5], [6.8, -33.6, .1, 1.7], [8.6, -38.8, .13 * 2.6, 2.6], [.8, -37.8, .8, 1]]) solid(x, z, r, h);
      for (const [i, j] of JELLIES.entries()) { const f = friend(j.c, j.x, H.y - .01, j.z, j.a * .45, group); f.play = ['silly', i]; solids.push(f.solid); jellies.push(f); }
      gem(2.45, .3, -26.6); gem(3.3, .3, -30.2);
    }); seed = was;
  }
  side(8.6, 10.5, -42, 2.9); put(caps.peach, 8.3, 10.5, -42.3, 3.4); put(caps.peach, 10.4, 10.5, -42.4, 2.2); put(caps.peach, 9.6, 10.5, -40.4, .8); put(K.ballTree(), 6.4, 10.5, -41.4, 1.7); put(K.mound(0x8a4fc0), 7.2, 10.4, -40.7, 1.15); side(15.2, 9.9, -42.6, 1.9); put(caps.blue, 15.8, 9.9, -43.4, 1.6);
  side(-17, 10, -60, 4); put(caps.orange, -17.6, 10, -60.4, 4.6); put(pops[0], -14.9, 10, -58.6, 2.2, .3); side(-34, 9, -9, 3.4); put(caps.blue, -34, 9, -9, 4.4); side(30, 6.5, -16, 3.6); put(caps.pink, 30.4, 6.5, -16.4, 4.6); put(fluff[1], 28.4, 6.5, -14.6, 1.1);
  { // Rope bridge between the two islands in the sky
    const a = new THREE.Vector3(11.3, 10.55, -41.8), b = new THREE.Vector3(13.5, 9.95, -42.2), out = [], at = (t, o = 0) => a.clone().lerp(b, t).add(new THREE.Vector3(0, o - Math.sin(t * Math.PI) * .45, 0));
    for (let i = 0; i <= 9; i++) { const p = at(i / 9); out.push(K.part(new THREE.BoxGeometry(.28, .07, 1), 0x8d4a28, { at: p.toArray(), rot: [0, .32, 0] })); if (i % 3 === 0) for (const s of [-.5, .5]) out.push(K.part(new THREE.CylinderGeometry(.04, .04, .7, 6), 0x8d4a28, { at: [p.x + s * .31, p.y + .35, p.z + s * .95] })); }
    for (const s of [-.5, .5]) out.push(K.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map((t) => at(t, .66).add(new THREE.Vector3(s * .31, 0, s * .95)))), 16, .03, 5), 0xc98a5a)); put(K.merge(out), 0, 0, 0, 1, 0);
  }
  // The four musical islands, a way round each side of the valley. They bring their own chance, so that everything else stays where it was
  const places = { balls: {}, berries: [] }, was = seed; seed = 77; let more; K.aside(() => { more = islands({ group, solids, blocks, near, jellies, friend, gem, bridge, ...places }, { pops, fluff, choc, caps, small, blossoms }); });
  for (let q = 0; ; q += .015) { let end; K.aside(() => { end = more.next().done; }); if (end) break; yield .52 + q; } seed = was;
  // Berries on the old way too: by the first bridge, on a toadstool with another one as a step, before the gingerbread house, and on three of the islands
  places.berries.push([2, -1.7, 0, -13.7], [3, 3.2, 1.7, -14.5], [6, 4.5, .6, -32.75], [1, 20.3, 1, -31.3], [5, 6.1, 2.4, -56.2], [4, -7.9, 4.9, -34.4]);
  K.aside(() => { put(caps.orange, 2.5, -.02, -16.5, .82, 1); put(caps.lilac, 3.2, -.02, -14.5, 1.72, 2); }); solids.push({ x: 2.5, z: -16.5, r: .44, top: .79, h: .8, snd: 'grass' }, { x: 3.2, z: -14.5, r: .86, top: 1.68, h: 1.7, snd: 'grass' });
  yield .6; let done = 0;
  for (const [key, list] of areas) { yield .6 + .22 * done++ / areas.size; const m = add(K.merge(list), K.candy, 0, 0, 0); m.castShadow = key[0] !== 'f'; near.push(m); } // flowers throw no shadows
  yield .82;

  // The valley with its rainbow rivers, and the sky
  group.add(K.valley(), K.sky(new THREE.Color(FOG)), K.festive(), K.wildGrass(700)); yield .9;
  const fluffFar = K.lively(K.cotton(0xffa9cc, { step: .15 })), chocFar = K.chocolate({ step: .085 });
  for (const [k, n] of [['pink', 16], ['mint', 14], ['blue', 14], ['lilac', 12], ['orange', 12], ['red', 14]]) group.add(K.herd(K.scatter(far[k], n, 3, 8)));
  [0xf0446e, 0xff9a2e, 0x8a5be0, 0x35c0a0].forEach((c, i) => group.add(K.herd(K.scatter(K.lively(K.lollipop(c, 3, 14)), 11, 3, 6.5)))); group.add(K.herd(K.scatter(fluffFar, 34, 2.2, 5.5, .1)), K.herd(K.scatter(chocFar, 16, 3.5, 9)), K.herd(K.scatter(K.tower(), 10, 2.5, 5)), K.herd(K.scatter(K.mound(0x7a5aa6), 14, 1.6, 4)), K.herd(K.scatter(K.mound(0xc4487a), 9, 1.5, 3.5)), K.herd(K.scatter(K.mound(0x3f9d98), 8, 1.8, 4))); blossoms.forEach((b) => group.add(K.herd(K.scatter(b, 26, 3, 7))));

  yield .97;
  for (const m of near) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.userData = { box: m.geometry.boundingBox.clone().translate(m.position).expandByScalar(1.1), solid: m.material, fade: m.fade || (m.material === K.turf ? K.turfFade : K.candyFade) }; m.updateMatrix(); m.matrixAutoUpdate = false; }
  const line = new THREE.Ray(), hit = new THREE.Vector3();
  /** How far off something stands, seen from above: what is further than this from him throws no shadow that one could see. */
  const away = (b) => { const f = K.U.focus.value; return Math.hypot(Math.max(b.min.x - f.x, 0, f.x - b.max.x), Math.max(b.min.z - f.z, 0, f.z - b.max.z)); };
  // Simpler versions for the distance and for the shadows. They come one by one; until then, or without a worker, everything is drawn in full
  const slim = () => {
    let w; try { w = new Worker(new URL('./lod.js', import.meta.url), { type: 'module' }); } catch { return; } let i = 0;
    const next = () => {
      const m = near[i]; if (!m) return w.terminate(); const { index, attributes: { position: p, color: c, normal: n } } = m.geometry; if (!index) { i++; return next(); }
      const q = [p, n, c].map((a) => a && new Float32Array(a.array)), a = index.array.slice(); w.postMessage({ id: i, index: a, position: q[0], normal: q[1], color: q[2] }, [a, ...q].filter(Boolean).map((v) => v.buffer));
    };
    w.onerror = () => w.terminate();
    w.onmessage = ({ data: { id, fine, low, far } }) => {
      const m = near[id], g = m.geometry, u = m.userData, all = new g.index.array.constructor(fine.length + low.length + far.length); let at = 0; [u.full, u.less, u.tiny] = [fine, low, far].map((q) => { all.set(q, at); at += q.length; return [at - q.length, q.length]; });
      g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(...u.full);
      let was; m.onBeforeShadow = () => { was = { ...g.drawRange }; g.setDrawRange(...(away(u.box) > 16 ? [0, 0] : u.less)); }; m.onAfterShadow = () => g.setDrawRange(was.start, was.count); i = id + 1; setTimeout(next, 30);
    }; next();
  };
  let balls, berries; K.aside(() => { balls = makeBalls(group, solids, [-90, 90, -110, 50], null, places.balls); berries = makeBerries(group, null, places.berries, film); });
  const { gate2, exit, posts } = wayHome(group, -2.2, -.02, 13.6, .75, .88); blocks.push(...posts);
  const world = {
    balls, berries, gate2, exit,
    /** Before each picture: which things may dissolve in front of him, and what can be left out. */
    prepare(camera, share) {
      const f = K.U.focus.value, reach = line.origin.copy(camera.position).distanceTo(f); line.direction.copy(f).sub(camera.position).normalize();
      for (const m of near) { const u = m.userData, on = u.box.max.y > f.y - .55 + .8 /* only what reaches above his knees dissolves; the box is 1.1 too big, .3 is for dancing */ && (u.box.containsPoint(camera.position) || (line.intersectBox(u.box, hit) && hit.distanceTo(camera.position) < reach)); m.material = on ? u.fade : u.solid; if (u.less) { const d = u.box.distanceToPoint(camera.position); const k = u.k ?? 1; u.k = d > (k > 1 ? 24.8 : 26) ? 2 : d > 5 + 10 * share - (k > 0 ? 1.2 : 0) ? 1 : 0; m.geometry.setDrawRange(...[u.full, u.less, u.tiny][u.k]); } } // a step of room, so that nothing swaps to and fro
      K.economise(camera, share);
    },
    slim, near, U: K.U, disco, group, solids, blocks, gems, pads, jellies, focus: K.U.focus.value, px: K.U.px, floor: -4.4, spawn: new THREE.Vector3(0, 0, 15), portal: { x: -11.2, y: 4.9, z: -37.6 },
    beam: { x: 18, z: -51, y: 2.4, a: 0, half: 3.95 },
    update(dt, t) {
      const z = -42.2 + Math.cos(t * .8) * 2.0, y = 3 + Math.cos(t * .8) * .35;
      raft.dz = z - raft.z; raft.z = z; raft.top = y; raft.mesh.position.set(raft.x, y - .175, z);
      this.beam.a = t * 1.15; beam.rotation.y = this.beam.a;
      swirl.material.uniforms.t.value = K.U.time.value = t;
      for (const [i, g] of gems.entries()) if (!g.taken) { g.mesh.rotation.y = t * 2 + i; g.mesh.position.y = g.y + Math.sin(t * 2.4 + i) * .09; }
      const on = K.U.party.value, b = K.U.beat.value; 
      aura.visible = !disco.taken; aura.position.set(flyer.position.x, A.y + 1.5, flyer.position.z); aura.userData.px.value = K.U.px.value / 2;
      flyer.visible = !disco.taken; if (!disco.taken) { flyer.position.set(A.x + Math.sin(t * .9) * .35, A.y + 1.5 + Math.sin(t * 2.1) * .16, A.z + Math.cos(t * .7) * .25); flyer.rotation.set(Math.sin(t * 1.7) * .1, Math.sin(t * .6) * .6, Math.sin(t * 1.3) * .16); for (const w of wings) { const f = Math.sin(t * 15) * .5 + .25; w.rotation.set(0, w.userData.s > 0 ? f : Math.PI - f, 0); } }
      for (const d of dancers) { const q = Math.abs(Math.sin((b + d.i * .5) * Math.PI)), s = Math.sin(b * Math.PI + d.i * 1.3), idle = Math.sin(t * 1.6 + d.i) * .02; d.m.position.y = A.y - .02 + on * q * .32; const y = 1 + idle + on * (.16 * q - .12); d.m.scale.set(d.k / Math.sqrt(y), d.k * y, d.k / Math.sqrt(y)); d.m.rotation.set(0, on * s * .8, on * s * .22); }
      for (const j of jellies) j.body.visible = Math.hypot(j.x - this.focus.x, j.z - this.focus.z) < 40;
      wobble(jellies, dt, t);
      for (const p of pads) { p.t += dt; const q = Math.exp(-p.t * 6) * Math.cos(p.t * 24); p.cap.scale.set(1.5 + q * .22, .64 - q * .26, 1.5 + q * .22); }
    },
  };
  world.update(0, 0); return world;
}
