// The totem pole as a drum machine. Jump on the button in front of it: each link that has a sound stands with
// its face at the spot in front, where the still faces look and he stands, while it is heard, and turns once in between. The star on top hops on every beat.
import * as THREE from 'three';
import { makeTotem, dress } from './totem.js';
import { smooth } from './geo.js';
import { BPM, PARTS, angle, shine } from './beat808.js';

const { sin, cos, PI, max, min, exp, floor, ceil, hypot, atan2 } = Math, TAU = PI * 2, wrap = (a) => atan2(sin(a), cos(a));
const SIZE = .66, FOOT = .10, ROD = [-1.10, .50], TOP = .20, ON = .10, STEPS = BPM / 15; // sixteenths in a second
const COLOUR = { gorilla: '#ffa24a', grandfather: '#ffd9a0', cat: '#ff8ec2', mushroom: '#7fb6ff', fox: '#ff7a3a', dino: '#8df0a0', sheep: '#fff3d8' };

/** Stands at (x, z); the faces look at `yaw`, where the button lies `away` metres off. Adds what one can bump into to `solids`. */
export function makePole(parent, solids, x, z, yaw, away) {
  const T = makeTotem(), group = new THREE.Group(), s = sin(yaw), c = cos(yaw); group.position.set(x, 0, z); group.rotation.y = yaw; parent.add(group); T.group.scale.setScalar(SIZE); T.group.position.y = FOOT; group.add(T.group);
  const ring = (rows, n = 48) => new THREE.LatheGeometry(rows.map((q) => new THREE.Vector2(...q)), n), glow = { value: 0 }, thing = (m, ...parts) => { const o = new THREE.Mesh(dress(parts), m); o.receiveShadow = true; group.add(o); return o; };
  const icing = { kind: 'SATIN', soft: .2 }, crumb = { kind: 'CRUMB', relief: .5, soft: .3, scale: 1.4 }, wave = (r, y, n, a, t) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n * 2 }, (_, i) => { const w = i / n * PI, q = r + (i % 2 ? a : -a); return new THREE.Vector3(sin(w) * q, y, cos(w) * q); }), true), n * 6, t, 6, true);
  // A round gingerbread under the pole and another with a hole for the button, edged with icing
  thing(T.material({ value: 0 }), [ring([[.98, 0], [.98, .06], [.95, .09], [.90, FOOT], [0, FOOT]]), '#c2824a', crumb], [wave(.86, FOOT, 22, .025, .017), '#fff6ec', icing],
    [ring([[.86, 0], [.86, .05], [.83, .08], [.79, .09], [.70, .09], [.66, .07], [.65, 0]]).translate(0, 0, away), '#c2824a', crumb], [wave(.755, .09, 18, .018, .013).translate(0, 0, away), '#fff6ec', icing]);
  const shape = new THREE.Shape(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, r = .19 + .13 * (.5 + .5 * cos(5 * a)) ** 1.3; return new THREE.Vector2(sin(a) * r, cos(a) * r); }));
  const button = thing(T.material(glow), [ring([[.62, -.2], [.62, TOP - .07], [.605, TOP - .035], [.57, TOP - .01], [.50, TOP], [0, TOP]]), '#f2487e', { kind: 'JELLY' }], [new THREE.ExtrudeGeometry(shape, { depth: .012, bevelSize: .015, bevelThickness: .01, bevelSegments: 2, steps: 1 }).rotateX(-PI / 2).translate(0, TOP, 0), '#fff3d0', icing]); button.position.z = away;
  // The spot: a shining line on the ground from the button to the pole and up the rod, with a pointer for every link that plays
  const light = new THREE.MeshBasicMaterial({ color: '#ffe2a0' }), line = (g, m = light) => { const o = new THREE.Mesh(g, m); group.add(o); return o; }, high = T.links.find((l) => l.id === 'cloud').y * SIZE + FOOT;
  line(new THREE.PlaneGeometry(.05, away - .98 - .86).rotateX(-PI / 2).translate(0, .012, (away + .98 - .86) / 2)); line(new THREE.CylinderGeometry(.013, .013, high, 6).translate(ROD[0], high / 2, ROD[1])); line(new THREE.SphereGeometry(.032, 12, 8).translate(ROD[0], high, ROD[1]));
  const plays = T.links.filter((l) => PARTS[l.id]).map((l) => ({ ...l, link: l, hits: PARTS[l.id].steps.map((n) => n - 1), a: 0, off: 0, pulse: 0, colour: new THREE.Color(COLOUR[l.id] || '#ffffff'), rest: null, last: null }));
  const arrows = new THREE.InstancedMesh(new THREE.ConeGeometry(.045, .14, 12).rotateZ(-PI / 2), new THREE.MeshBasicMaterial(), plays.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), W = new THREE.Vector3(), K = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), aim = atan2(ROD[1], -ROD[0]); arrows.frustumCulled = false; group.add(arrows);
  const hatch = { x: x + s * away, z: z + c * away, r: .62, top: TOP, h: TOP, snd: 'stone' };
  solids.push({ x, z, r: .98, top: FOOT, h: FOOT, snd: 'stone' }, { x, z, r: .70, top: T.height * SIZE, h: T.height * SIZE, snd: 'stone' }, { x: hatch.x, z: hatch.z, r: .86, top: .09, h: .09, snd: 'stone' }, hatch);

  let on = false, step = null, before = null, hop = null, slip = 0, press = 9, time = 0;
  /** Where the face of `p` is at this step. Up to its first sound it waits at the spot. */
  const place = (p, n) => angle(p.id, max(n, p.hits[0]));
  const pole = {
    group, totem: T, plays, button: hatch, x, z, yaw, ready: T.ready, get on() { return on; }, get step() { return step; }, get hop() { return hop; },
    press() { on = !on; press = 0; if (on) { step = before = null; slip = 0; for (const p of plays) p.rest = null; } else for (const p of plays) p.rest = { n: step ?? 0, goal: ceil(place(p, step ?? 0) / TAU - 1e-6) * TAU }; return on; },
    /** Ends it at once, for when one leaves. */
    stop() { on = false; step = before = hop = null; press = 9; for (const p of plays) { p.a = p.off = p.pulse = 0; p.rest = null; p.group.rotation.y = 0; p.link.glow.value = 0; } T.beat(0); T.star.body.scale.setScalar(1); T.soft.body.scale.setScalar(1); T.star.body.position.y = 0; },
    /** How much the camera should look at all of it: near the button, with the face towards the pole. */
    seen(X, Z, look) { const d = hypot(X - hatch.x, Z - hatch.z), dx = x - X, dz = z - Z, l = hypot(dx, dz) || 1; return smooth(5.2, 2.6, d) * smooth(.45, .85, (-sin(look) * dx - cos(look) * dz) / l); },
    /** `heard`: the sixteenths of the beat as they sound now, or null when nothing is heard; then it keeps time by itself. */
    update(dt, heard) {
      time += dt; press += dt; const down = on ? ON : TOP, y = down - exp(-press * 7) * cos(press * 19) * (on ? -.035 : .05); hatch.top = press < 9 ? y : down; button.position.y = hatch.top - TOP;
      if (on) {
        const next = step === null ? -.6 : step + dt * STEPS, now = heard ?? next, leap = before !== null && Math.abs(now - next) > 1; before = step; step = now;
        for (const p of plays) {
          const goal = place(p, step), was = p.a; if (leap) p.off = wrap(was - goal); p.off *= exp(-dt * 7); if (Math.abs(p.off) < .005) p.off = 0; p.a = goal + p.off; p.pulse = step >= p.hits[0] ? shine(p.id, step) : 0;
        }
        const b = max(0, step) / 4; if (leap) { slip = hop - b; slip -= Math.round(slip); } slip *= exp(-dt * 5); hop = max(0, b + slip); // the sound sets in while it already hops: it glides into step
      } else {
        step = before = null; if (hop !== null) { const n = hop + dt * BPM / 60; if (floor(n) > floor(hop) || (hop % 1 < .24 && n % 1 >= .24)) { hop = null; T.beat(0); } else hop = n; } // the last hop comes down in peace
        for (const p of plays) { p.pulse *= exp(-dt * 6.5); if (p.pulse < .004) p.pulse = 0; if (p.rest) { const r = p.rest, A = place(p, r.n += dt * STEPS); p.off *= exp(-dt * 7); p.a = min(A, r.goal) + p.off; if (A >= r.goal - 1e-6 && Math.abs(p.off) < .01) { p.rest = null; p.a = p.off = 0; } } } // the turn it is in is done to its end
      }
      if (hop !== null) T.beat(hop);
      const beat = on && step > 0 ? exp(-(step / 4 % 1) * 5) : 0; glow.value = on ? .34 + .55 * beat : .12 + .12 * sin(time * 2.6); light.color.set('#ffe2a0').multiplyScalar(on ? 1.0 : .62);
      plays.forEach((p, i) => {
        p.group.rotation.y = p.a; p.link.glow.value = p.pulse * .6; const k = 1 + .035 * p.pulse; p.body.scale.set(k, 1, k);
        P.set(ROD[0] + (.10 + .08 * p.pulse) * cos(aim), (p.y + p.step * .5) * SIZE + FOOT, ROD[1] - (.10 + .08 * p.pulse) * sin(aim)); M.compose(P, Q.setFromAxisAngle(UP, aim), W.setScalar(1 + .8 * p.pulse)); arrows.setMatrixAt(i, M); arrows.setColorAt(i, K.copy(p.colour).multiplyScalar((on ? .75 : .5) + .6 * p.pulse));
      }); arrows.instanceMatrix.needsUpdate = true; arrows.instanceColor.needsUpdate = true;
    },
  };
  pole.update(0, null); return pole;
}
