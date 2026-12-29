// The totem pole as a drum machine. Jump on the jelly friend in front of it: each link that has a sound stands with
// its face at the spot in front, where the still faces look and he stands, while it is heard, and turns once in between. The star on top hops on every beat.
import * as THREE from 'three';
import { makeTotem } from './totem.js';
import { garden } from './garden.js';
import { lamp } from './candy.js';
import { smooth } from './geo.js';
import { BPM, PARTS, angle, shine } from './beat808.js';

const { sin, cos, PI, max, min, exp, floor, ceil, hypot, atan2 } = Math, TAU = PI * 2, wrap = (a) => atan2(sin(a), cos(a));
const SIZE = .68, ROCK = .82, STEPS = BPM / 15, BEATS = 1; // the height of the rock; sixteenths in a second; how many beats one jumps through before it stops
/** The look of the friend while it rests and in each beat: its light, how strong that is all the time and on the beat, how deep it ducks, and how often in a beat. */
const LOOK = [{ light: 0xff7db4, calm: 0, pulse: 0, duck: 0, often: 1 }, { light: 0xff7db4, calm: .14, pulse: .42, duck: .15, often: 1 }, { light: 0xffa21f, calm: .16, pulse: .42, duck: .19, often: 2 }].map((l) => ({ ...l, light: new THREE.Color(l.light) }));

/** Stands at (x, z) on its rock; the faces look at `yaw`, where the friend sits `away` metres off. Adds what one can bump into to `solids`, and the friend to `jellies`. */
export function makePole(parent, solids, jellies, friend, x, z, yaw, away) {
  const T = makeTotem(), group = new THREE.Group(), s = sin(yaw), c = cos(yaw); group.position.set(x, 0, z); group.rotation.y = yaw; parent.add(group); T.group.scale.setScalar(SIZE); T.group.position.y = ROCK; group.add(T.group);
  const plays = T.links.filter((l) => PARTS[l.id]).map((l) => ({ ...l, link: l, hits: PARTS[l.id].steps.map((n) => n - 1), a: 0, off: 0, pulse: 0, rest: null }));
  // The friend who starts and stops it sits in the grass, a little deeper than the others, so that one can step on to it just the same. It has no voice of its own: the beat is its voice
  const skin = lamp(), buddy = friend(0xff4f9a, x + s * away, -.075, z + c * away, .12, parent, 1.32, skin), hatch = buddy.solid; hatch.tune = 'meadow';
  const land = garden(parent, solids, x, z, ROCK, [hatch.x, hatch.z]); solids.push({ x, z, r: .70, top: ROCK + T.height * SIZE, h: T.height * SIZE, snd: 'stone' }, hatch); jellies.push(buddy);

  let state = 0, on = false, step = null, before = null, hop = null, slip = 0, lit = 0; const light = LOOK[0].light.clone();
  /** Where the face of `p` is at this step. Up to its first sound it waits at the spot. */
  const place = (p, n) => angle(p.id, max(n, p.hits[0]));
  const pole = {
    group, totem: T, plays, friend: buddy, button: hatch, rock: land.rock, lawn: land.lawn, thin: land.thin, x, z, yaw, ready: T.ready, /** 0 at rest, else the number of the beat. */ get state() { return state; }, get on() { return on; }, get step() { return step; }, get hop() { return hop; },
    press() { state = (state + 1) % (BEATS + 1); on = state > 0; if (on) { step = before = null; slip = 0; for (const p of plays) p.rest = null; } else for (const p of plays) p.rest = { n: step ?? 0, goal: ceil(place(p, step ?? 0) / TAU - 1e-6) * TAU }; return state; },
    /** Ends it at once, for when one leaves. */
    stop() { state = 0; on = false; step = before = hop = null; buddy.bob = lit = 0; skin.emissive.setScalar(0); for (const p of plays) { p.a = p.off = p.pulse = 0; p.rest = null; p.group.rotation.y = 0; p.link.glow.value = 0; } T.beat(0); T.star.body.scale.setScalar(1); T.soft.body.scale.setScalar(1); T.star.body.position.y = 0; },
    /** How much the camera should look at all of it: near the friend, with the face towards the pole. */
    seen(X, Z, look) { const d = hypot(X - hatch.x, Z - hatch.z), dx = x - X, dz = z - Z, l = hypot(dx, dz) || 1; return smooth(5.2, 2.6, d) * smooth(.35, .75, (-sin(look) * dx - cos(look) * dz) / l); },
    /** `heard`: the sixteenths of the beat as they sound now, or null when nothing is heard; then it keeps time by itself. */
    update(dt, heard) {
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
      // The friend rests until it is on; then it ducks on every beat and glows from within
      const L = LOOK[state], beat = on && step > 0 ? exp(-(step / 4 * L.often % 1) * 5 / L.often) : 0, ease = 1 - exp(-dt * 22); buddy.bob += (L.duck * beat - buddy.bob) * ease; lit += (L.calm + L.pulse * beat - lit) * ease; if (on) light.lerp(L.light, ease); skin.emissive.copy(light).multiplyScalar(lit);
      for (const p of plays) { p.group.rotation.y = p.a; p.link.glow.value = p.pulse * .6; const k = 1 + .035 * p.pulse; p.body.scale.set(k, 1, k); }
    },
  };
  buddy.bob = 0; pole.update(0, null); return pole;
}
