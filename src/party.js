// What comes up before the totem pole when the bass sets in, as a board to play on: a ground of grass, melting chocolate and knitting, five jelly friends and four berries from the musical floors, each in its own
// way on the beat. They sink again when the pole stops. At rest nothing of it is there: it cannot be seen, stepped on or touched.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as K from './candy.js';
import { FLOORS, pattern } from './floors.js';
import { makePatch, inside, hill, TOP } from './patch.js';
import { makeBerries } from './berries.js';
import { measure } from './ground.js';
import { clamp, lerp, smooth } from './geo.js';
import { slim } from './spare.js';
import { BPM } from './beat808.js';

const { sin, cos, PI, exp, min, max, hypot, floor } = Math, STEPS = BPM / 15, FLAT = { x: 0, z: 0 };
/** The slab of chocolate that sticks up at a slant: its middle, half its side, how it is turned, how far one side is lifted. */
const SLAB = { x: -3.05, z: 4.65, half: .66, yaw: .5, rise: .25, mid: .27, thick: .17 };
/** The board lies before the pole, where the camera looks. Two ways lead from friend to friend out to the orchestra in the middle of it: over the hill on the left, and over the slab and the knitting on the right.
 * The friends: floor and number there, place, the way they look, when they come (in sixteenths after the ground) and how. */
const FRIENDS = [
  { tune: 'choc', n: 0, x: SLAB.x, z: SLAB.z, yaw: -.35, at: 7, how: 'over' }, // on the slant, looking out over it all
  { tune: 'meadow', n: 1, x: -8.65, z: 5.45, yaw: .45, at: 9, how: 'peep' },
  { tune: 'meadow', n: 0, x: -9.2, z: 2.9, yaw: .3, at: 3, how: 'spin' }, // king of the little hill
  { tune: 'choc', n: 2, x: -3.85, z: 7.4, yaw: -.55, at: 12, how: 'spin' }, // where the chocolate has run in under the knitting
  { tune: 'choc', n: 1, x: -4.6, z: 2.7, yaw: .15, at: 5, how: 'over' },
];
/** The berries: [which, x, height of the ground below it, z, when]. Most hang so high that one has to hop from a friend: between the hill and the next one, over the edge of the slab, and beside the orchestra. */
const BERRIES = [[6, -3.42, 1.62, 5.85, 10], [2, -4.95, 1.50, 7.0, 14], [7, -8.95, 1.40, 4.25, 11], [3, -9.75, 0, 7.75, 16]];
/** Loose pieces of the bar: place, size, turn, tilt and lift, when. The first one has the yarn round it. */
const BITS = [[-7.0, 8.2, .42, .5, .10, .02, 11], [-2.05, 3.55, .50, .9, -.16, .03, 6], [-4.3, 5.75, .30, .3, .12, .0, 8], [-8.75, 9.35, .34, 1.1, .14, .02, 13], [-2.55, 8.0, .32, .2, -.12, .0, 13], [-5.75, 4.45, .30, .7, .10, .01, 9]];
/** The strand that has come loose from the knitting: through the grass, round the piece of chocolate and on. */
const YARN = [[-5.35, 2.95], [-5.95, 2.72], [-6.35, 3.02], [-6.75, 3.30], [-7.08, 3.16], [-7.05, 2.72], [-7.30, 2.55], [-7.62, 2.74], [-7.60, 3.10], [-7.28, 3.20], [-7.02, 2.98], [-7.12, 2.58], [-7.52, 2.38], [-7.95, 2.72], [-8.12, 3.12], [-8.55, 3.30], [-8.95, 3.22], [-9.12, 3.00], [-8.98, 2.86], [-8.82, 3.00]].map(([x, z]) => [x + .32, z + 5.34]);
const RISE = .62, SINK = .34; // seconds

/** When a thing comes, in sixteenths after the jump: `at` as in the lists above, but the whole board is up within two seconds. */
const due = (at) => Math.round(1 + at * .65), WHOLE = .3; // how long it is all seen, before `whole` says so

/** `friend`: makes one, see world.js; `buddy`: the one who starts the pole; `organ`: the orchestra in the middle; `isle`: the island with the diamond, high up; `aloft`: where its ground is kept while it is there. */
export function makeParty(parent, solids, jellies, friend, pole, film, organ, isle, aloft) {
  const group = new THREE.Group(); parent.add(group); const ground = makePatch(group), tune = (t) => FLOORS.find((f) => f.tune === t), items = [], add = (o) => { items.push({ k: 0, up: false, on: false, ...o }); return o; };
  // Chocolate that can be stepped on: one piece of the bar on each
  const bar = new THREE.MeshStandardMaterial({ map: pattern(FLOORS[3], 4, 4), roughness: .62 }), piece = (half, thick) => { const g = new RoundedBoxGeometry(half * 2, thick, half * 2, half > .5 ? 2 : 1, min(.045, thick * .3)), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const top = Math.abs(n.getY(i)) > .5; u.setXY(i, (top ? p.getX(i) / half * .5 + .5 : .5 + .3 * p.getX(i) / half) * .25, (top ? -p.getZ(i) / half * .5 + .5 : .5 + .2 * p.getY(i) / thick) * .25); } g.userData.far = null; return g; };
  const chunk = (x, z, half, thick, yaw, rx, rz, y) => { const m = new THREE.Mesh(piece(half, thick), bar), g = new THREE.Group(); m.castShadow = half > .5; m.receiveShadow = true; g.position.set(x, y, z); g.rotation.set(rx, yaw, rz, 'YXZ'); g.add(m); group.add(g); return { g, m }; };
  { const { x, z, half, yaw, rise, mid, thick } = SLAB, tilt = Math.asin(rise / half), c = cos(yaw), s = sin(yaw), o = chunk(x, z, half, thick, yaw, tilt, 0, mid - thick / 2), box = measure([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + (u * c + v * s) * half * .97, z + (-u * s + v * c) * half * .97]));
    // `rise` is towards the back: seen from the front one looks on to it
    const high = (X, Z) => mid - Math.tan(tilt) * ((X - x) * s + (Z - z) * c); add({ kind: 'bit', o, x, z, room: half + .6, y: mid - thick / 2, deep: .62, at: 2, solid: { ...box, top: mid + rise, h: mid + rise, high, snd: 'stone', tune: 'choc' } }); }
  for (const [x, z, half0, yaw, tilt, lift, at] of BITS) { const half = half0 * .62, thick = .11 + half * .12, y = TOP + lift + thick * .28, o = chunk(x, z, half, thick, yaw, tilt, tilt * .6, y); add({ kind: 'bit', o, x, z, room: half + .5, y, deep: .3, at, solid: { x, z, hx: half * .96, hz: half * .96, yaw, top: y + thick / 2, h: y + thick / 2, snd: 'stone', tune: 'choc' } }); }
  // Friends. On the slab and on the hill they sit as the ground does
  for (const F of FRIENDS) {
    const f = tune(F.tune), high = F.x === SLAB.x ? SLAB.mid + .015 : TOP + hill(F.x, F.z) - .03, j = friend(f.friends[F.n], F.x, high, F.z, F.yaw, group); j.play = ['friend', F.tune, F.n]; j.solid.tune = F.tune; j.solid.snd = f.snd; j.body.rotation.order = 'YXZ'; j.high = high; j.look = F.yaw; j.lean = F.x === SLAB.x ? .27 : 0;
    add({ kind: 'friend', j, x: F.x, z: F.z, room: .95, at: F.at, how: F.how });
  }
  const berries = makeBerries(group, null, BERRIES.map(([i, x, y, z]) => [i, x, y, z]), { ...film, still: film.run, rest() {} }, 60 / BPM); berries.list.forEach((b, i) => { b.of = berries; b.there = false; b.t = 99; add({ kind: 'berry', b, x: b.x, z: b.z, room: 1.0, at: BERRIES[i][4], high: b.y }); });
  add({ kind: 'organ', x: organ.x, z: organ.z, room: 1.5, at: 2, solid: organ.solid }); add({ kind: 'isle', x: isle.solid.x, z: isle.solid.z, room: -1, at: 9, solid: isle.solid, home: aloft }); // so high that nobody is in its way
  // New blades: over the grass, and a few that come up through the edge of the chocolate and between the stitches
  const rnd = K.rnd, blades = [[], []], tint = (k, r) => new THREE.Color(k * (1.12 + r), k * 1.28, k), LAWN = (x, z) => 3.5 - hypot(x + 7.85, z + .6);
  for (let i = 0, n = 0; i < 4200 && n < 210; i++) { const x = lerp(-11.4, -1.6, rnd()), z = lerp(-.2, 10.4, rnd()), g = inside.grass(x, z), c = inside.choc(x, z), w = inside.wool(x, z), s = .62 + rnd() * .62, k = .86 + .14 * K.noise(x * .7, z * .7) + rnd() * .16, thin = rnd(); if (g < .12 || c > .05 || thin > smooth(0, 1.0, g) || (LAWN(x, z) > .9 && thin > .25) || (w > .1 && thin > .22) || hypot(x - pole.button.x, z - pole.button.z) < .78 || hypot(x - pole.x, z - pole.z) < 1.75) continue; if (FRIENDS.some((f) => hypot(f.x - x, f.z - z) < .5) || hypot(x - SLAB.x, z - SLAB.z) < .8 || hypot(x - organ.x, z - organ.z) < organ.solid.r + .16) continue; n++; blades[0].push([x, TOP - .006 + hill(x, z), z, s * lerp(.5, 1, smooth(0, .8, g)), rnd() * 6.3, tint(k, 0)]); }
  for (const [x, z, n, wide, tall] of [[-10.3, 3.45, 3, .28, .72], [-7.95, 2.95, 2, .16, .5], [-9.45, 5.25, 3, .22, .85], [-7.95, 6.95, 3, .20, .62], [-5.45, 3.35, 2, .14, .5], [-5.75, 8.35, 2, .16, .5], [-10.3, 8.15, 3, .3, .8], [-3.75, 1.95, 2, .2, .7], [-6.75, 9.35, 2, .2, .5]]) for (let j = 0; j < n; j++) { const b = j * 2.4 + rnd(), q = wide * Math.sqrt(j / n); blades[1].push([x + cos(b) * q, TOP - .02 + hill(x + cos(b) * q, z + sin(b) * q), z + sin(b) * q, tall * (1 - .5 * q / wide) * (.85 + .3 * rnd()), rnd() * 6.3, tint(.86 + rnd() * .2, rnd() * .12)]); }
  const turf = [K.sown(0, blades[0]), K.sown(1, blades[1])], all = blades[0].length; group.add(...turf);
  // The yarn
  const curve = new THREE.CatmullRomCurve3(YARN.map(([x, z], i) => new THREE.Vector3(x, TOP + .022 + hill(x, z) + (i === 10 || i === 11 ? .05 : 0), z))), thread = new THREE.TubeGeometry(curve, 130, .024, 4), p = thread.attributes.position, u = thread.attributes.uv; { const col = new Float32Array(p.count * 3), a = new THREE.Color('#e58fb2'), b = new THREE.Color('#c05f8c'), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, .5 + .5 * sin(u.getX(i) * 520 + u.getY(i) * 6.283)); c.toArray(col, i * 3); } thread.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  thread.userData.far = null; const long = thread.index.count, yarn = new THREE.Mesh(thread, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); yarn.receiveShadow = true; group.add(yarn);

  const buddy = pole.friend, list = items.filter((q) => q.kind !== 'bit'); let up = false, clock = 0, from = 0, grow = 0, held = false, wail = 9, was = false, full = 0;
  const into = (a, x) => { if (!a.includes(x)) a.push(x); }, out = (a, x) => { const i = a.indexOf(x); if (i >= 0) a.splice(i, 1); };
  /** Shows an item at `k`: 0 below the ground, 1 there. */
  const pose = (q, k, dt = 0) => {
    const seen = k > 0; if (q.kind === 'berry') { q.b.g.visible = q.b.g.visible && seen || held; return; }
    if (q.kind === 'bit') { q.o.g.visible = seen || held; const e = q.up ? 1 - (1 - k) ** 3 + .10 * sin(k * PI) * (1 - k) * 2 : k * k * (3 - 2 * k); q.o.g.position.y = q.y - q.deep * (1 - e); return; }
    if (q.kind === 'organ') { organ.show(k === 1 ? 1 : k === 0 ? 0 : q.up ? smooth(0, .45, k) + .16 * sin(clamp((k - .3) / .7) * PI) * (1 - .4 * k) : k * k * (3 - 2 * k), q.up); return; }
    if (q.kind === 'isle') { isle.show(k === 1 ? 1 : k === 0 ? 0 : q.up ? smooth(0, .6, k) + .10 * sin(clamp((k - .45) / .55) * PI) : k * k * (3 - 2 * k)); return; }
    const { j, how } = q; j.body.visible = seen || held; let e, spin = 0, nod = 0;
    if (!q.up) { e = k * k * (3 - 2 * k); spin = (1 - e) * (1 - e) * 2.4; }
    else if (how === 'peep') e = k < .55 ? .42 * smooth(0, .22, k) : lerp(.42, 1, smooth(.55, .85, k)) + .10 * sin(clamp((k - .7) / .3) * PI); // looks first, then comes
    else if (how === 'spin') { e = smooth(0, .7, k) + .14 * sin(clamp((k - .35) / .65) * PI); spin = -(1 - smooth(0, .95, k)) * 6.283; }
    else { e = smooth(0, .42, k); e += .75 * sin(clamp((k - .2) / .6) * PI) * (k < .8 ? 1 : 0); nod = .22 * sin(clamp((k - .2) / .6) * 6.283); } // jumps right out and comes down again
    j.y = j.high - .38 * (1 - e); j.ground = j.y + .01; j.body.position.y = j.y; j.body.rotation.set(j.lean + nod, j.look + spin, 0);
  };
  const put = (q) => { q.on = true; if (q.kind === 'berry') { q.b.there = true; q.b.age = 0; q.b.t = 99; } else { into(q.home || solids, q.solid || q.j.solid); if (q.j) { into(jellies, q.j); q.j.on = false; q.j.t = 0; q.j.hard = .55; } } };
  const gone = (q) => { q.on = false; q.k = 0; if (q.kind === 'berry') { q.b.there = false; } else { out(q.home || solids, q.solid || q.j.solid); if (q.j) { out(jellies, q.j); q.j.on = false; } } pose(q, 0); };
  const look = () => { ground.grow = held ? 1 : grow; for (const t of turf) { t.visible = grow > .52 || held; t.scale.y = held ? 1 : max(.001, smooth(.52, 1, grow)); t.position.y = 0; } yarn.visible = grow > .5 || held; thread.setDrawRange(0, held ? long : Math.round(long / 24 * smooth(.5, 1, grow)) * 24); };
  const party = {
    group, items, berries, ground, yarn, get up() { return up; }, get grow() { return grow; }, /** Nothing left above the ground. */ get still() { return !up && grow === 0 && items.every((q) => !q.on); },
    /** The last thing that can come has come, and one has seen it. What waits because somebody stands in its place does not count. */ get whole() { return full > WHOLE; }, /** Points around all there is to see of it, for the camera. */ outline: [],
    /** Everything into view once, before the game begins. */
    warm(on) { held = on; berries.warm(on); group.visible = on || !party.still; look(); for (const q of items) pose(q, on ? 1 : 0); },
    /** Fewer blades on slow devices. */
    thin(share) { turf[0].count = Math.ceil(all * share); },
    touch(pos) { return up || !party.still ? berries.touch(pos) : null; },
    /** Ends it at once, for when one leaves. */
    clear() { up = was = false; grow = full = 0; wail = 9; berries.clear(); for (const q of items) { q.up = false; gone(q); if (q.b) q.b.t = 99; } for (const s of [...ground.solids, ground.knoll]) out(solids, s); buddy.body.rotation.z = 0; group.visible = false; look(); },
    /** `busy(x, z, room)`: does somebody stand there? */
    update(dt, time, beats, hat, wide, height, at, busy, magic) {
      if (held) return berries.update(dt, time, 0, hat, wide, height, at); const now = pole.state === 2; wail += dt; if (was && !pole.on) wail = 0; was = pole.on && (pole.state === 2 || was);
      // The friend who said the crazy thing sways until it has said it, with its mouth open
      if (wail < 1.35) { const e = (1 - wail / 1.35), w = sin(wail * (17 - 6 * wail)); buddy.body.rotation.z = .16 * e * w; buddy.body.scale.y *= 1 + .16 * e * sin(wail * (21 - 8 * wail)); buddy.mouth.visible = true; buddy.mouth.scale.set(.85 + .3 * w * e, 1.25 * min(1, wail * 12) * (.55 + .45 * Math.abs(w)) * smooth(1.35, 1.1, wail) + .1, 1); } else if (buddy.body.rotation.z) buddy.body.rotation.z = 0;
      if (now && !up) { up = true; from = floor(pole.step ?? 0); grow = max(grow, .07); full = 0; group.visible = true; for (const s of ground.solids) into(solids, s); } // with the jump itself, in the same picture; the things then come on the sixteenths
      if (!pole.on && up) { up = false; clock = 0; berries.hush(); for (const q of list) q.b && (q.b.gone = q.b.there); }
      if (!up && party.still) { if (berries.list.some((b) => b.t < b.life)) berries.update(dt, time, beats ?? 0, hat, wide, height, at); for (const q of items) if (q.b) q.b.g.visible = false; if (group.visible && !berries.list.some((b) => b.t < b.life)) group.visible = false; return; }
      const beat = beats ?? (pole.step === null ? time * BPM / 60 : pole.step / 4), step = up ? pole.step - from : 0; clock += dt; grow = up ? min(1, grow + dt / 1.5) : max(0, grow - dt / (clock < .35 ? 9 : .85)); look();
      if (up && !solids.includes(ground.knoll) && !busy(ground.knoll.x, ground.knoll.z, ground.knoll.r + .3)) into(solids, ground.knoll);
      if (!up && grow === 0) { for (const s of ground.solids) out(solids, s); out(solids, ground.knoll); }
      for (const q of items) {
        const mine = q.j?.solid || ((q.kind === 'organ' || q.kind === 'isle') && q.solid); if (up && !q.up && step >= due(q.at) && !busy(q.x, q.z, q.room)) { q.up = true; put(q); if (q.kind === 'friend') { magic.fire('spark', q.x, q.j.high, q.z, .5); magic.star(q.x + .3, q.j.high + .75, q.z, .5, .6, .12); } if (q.kind === 'isle') { magic.fire('spark', q.x, q.solid.top, q.z, 1); magic.star(q.x, isle.gem.y, q.z, 1, .8, .25); } if (q.kind === 'organ') { magic.fire('spark', q.x, .5, q.z, .9); magic.star(q.x, 1.5, q.z, .8, .7, .1); } if (q.kind === 'berry') magic.star(q.x, q.high + .3, q.z, .6, .7); }
        if (!up && q.up && clock > (17 - q.at) * .028) { q.up = false; if (q.kind === 'friend') magic.fire('smoke', q.x, q.j.high, q.z, .35); }
        if (!q.on) continue; q.k = clamp(q.k + (q.up ? dt / (q.how === 'peep' ? 1.05 : RISE) : -dt / SINK)); if (!q.up && q.k === 0) { const top = mine?.top; if (mine) mine.top = -9; gone(q); if (mine) mine.top = q.kind === 'isle' ? top : 0; }
      }
      full = up && grow === 1 && items.every((q) => (q.up ? q.k === 1 : step > due(q.at) + 1)) ? full + dt : 0;
      berries.update(dt, time, beat, hat, wide, height, at);
      for (const q of items) { if (q.kind === 'berry' && !q.up && q.on) { q.b.there = false; q.b.g.visible = !!q.b.gone; const k = q.k * q.k * (3 - 2 * q.k); q.b.g.scale.setScalar(max(.001, k)); q.b.g.position.y = q.b.y - .9 * (1 - k); } pose(q, q.on ? q.k : 0, dt); }
    },
  };
  // The outline: every thing with its height, the edge of the ground, and the pole with its star
  const dot = (x, y, z) => party.outline.push(new THREE.Vector3(x, y, z)); for (const [a, b] of [[isle.r, 0], [-isle.r, 0], [0, isle.r], [0, -isle.r]]) dot(isle.solid.x + a, isle.solid.top, isle.solid.z + b); dot(isle.solid.x, isle.gem.y + .5, isle.solid.z);
  for (const q of items) { if (q.kind === 'isle') continue; const r = q.kind === 'organ' ? 1.35 : q.kind === 'bit' ? .4 : .62; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) dot(q.x + a, q.kind === 'berry' ? q.high : TOP, q.z + b); dot(q.x, q.kind === 'berry' ? q.high + .75 : q.kind === 'organ' ? 1.4 : .6, q.z); }
  for (let x = -11.5; x < -1; x += .5) for (let z = 0; z < 11; z += .5) if (max(inside.choc(x, z), inside.wool(x, z)) > .12) dot(x, TOP, z);
  for (const a of [-1.75, 1.75]) dot(pole.x + a, 0, pole.z); dot(pole.x, pole.height + .3, pole.z);
  slim(group, { least: 200, loose: 5 }); party.clear(); return party;
}
