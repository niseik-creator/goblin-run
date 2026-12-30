// The totem pole as a drum machine. Jump on the jelly friend in front of it: each link that has a sound stands with
// its face at the spot in front, where the still faces look and he stands, while it is heard, and turns once in between. The star on top hops on every beat.
// The first jump starts beat 1, the second goes on in beat 2 with its bass, the third stops it.
import * as THREE from 'three';
import { makeTotem } from './totem.js';
import { garden } from './garden.js';
import { lamp } from './candy.js';
import { smooth } from './geo.js';
import { BPM, BEATS as PARTS, follow } from './beat808.js';

const { sin, cos, PI, max, min, exp, floor, ceil, hypot, atan2 } = Math, TAU = PI * 2, wrap = (a) => atan2(sin(a), cos(a));
const SIZE = .81, ROCK = .82, STEPS = BPM / 15, BEATS = 2; // the height of the rock; sixteenths in a second; how many beats one jumps through before it stops
/** The look of the friend while it rests and in each beat: its light, how strong that is all the time and on the beat, how deep it ducks, and how often in a beat. */
const LOOK = [{ light: 0xff7db4, calm: 0, pulse: 0, duck: 0, often: 1 }, { light: 0xff7db4, calm: .14, pulse: .42, duck: .15, often: 1 }, { light: 0xffa21f, calm: .16, pulse: .42, duck: .19, often: 2 }].map((l) => ({ ...l, light: new THREE.Color(l.light) }));

/** Stands at (x, z) on its rock; the faces look at `yaw`, where the friend sits `away` metres off. Adds what one can bump into to `solids`, and the friend to `jellies`. */
export function makePole(parent, solids, jellies, friend, x, z, yaw, away) {
  const T = makeTotem(), group = new THREE.Group(), s = sin(yaw), c = cos(yaw); group.position.set(x, 0, z); group.rotation.y = yaw; parent.add(group); T.group.scale.setScalar(SIZE); T.group.position.y = ROCK; group.add(T.group);
  const plays = T.links.filter((l) => PARTS[1][l.id] || PARTS[2][l.id]).map((l) => ({ ...l, link: l, face: follow(l.id), a: 0, off: 0, pulse: 0, rest: null }));
  // The friend who starts and stops it sits in the grass, a little deeper than the others, so that one can step on to it just the same. It has no voice of its own: the beat is its voice
  const skin = lamp(), buddy = friend(0xff4f9a, x + s * away, -.075, z + c * away, .12, parent, 1.32, skin), hatch = buddy.solid; hatch.tune = 'meadow';
  const land = garden(parent, solids, x, z, ROCK, [hatch.x, hatch.z]); solids.push({ x, z, r: .70, top: ROCK + T.height * SIZE, h: T.height * SIZE, snd: 'stone' }, hatch); jellies.push(buddy);

  let state = 0, beat = 0, on = false, step = null, before = null, hop = null, slip = 0, lit = 0, struck = 0; const light = LOOK[0].light.clone();
  const pole = {
    group, totem: T, plays, friend: buddy, button: hatch, rock: land.rock, lawn: land.lawn, thin: land.thin, height: ROCK + T.height * SIZE, x, z, yaw, ready: T.ready, /** 0 at rest, else the number of the beat. */ get state() { return state; }, /** The beat the faces follow: after a jump still the old one, until the new one is heard. */ get beat() { return beat; }, get on() { return on; }, get step() { return step; }, get hop() { return hop; },
    /** The next state, and which it is. From one beat to the other everything runs on; only a start from rest begins anew. */
    press() {
      const was = state; state = (state + 1) % (BEATS + 1); on = state > 0; if (on) { struck = 1; light.copy(LOOK[state].light); } // the friend answers in the same picture
      if (on && !was) { beat = state; step = before = null; slip = 0; for (const p of plays) { const a = (p.a % TAU + TAU) % TAU; p.off = a > 1e-6 ? a - TAU : 0; p.face = follow(p.id); p.rest = null; } } // one that still turned goes on to the front
      if (!on) for (const p of plays) p.rest = { n: step ?? 0, goal: ceil(p.face(step ?? 0, beat).a / TAU - 1e-6) * TAU };
      return state;
    },
    /** Ends it at once, for when one leaves. */
    stop() { state = beat = 0; on = false; step = before = hop = null; buddy.bob = lit = struck = 0; skin.emissive.setScalar(0); for (const p of plays) { p.a = p.off = p.pulse = 0; p.rest = null; p.face = follow(p.id); p.group.rotation.y = 0; p.link.glow.value = 0; p.body.scale.set(1, 1, 1); } T.beat(0); T.star.body.scale.setScalar(1); T.soft.body.scale.setScalar(1); T.star.body.position.y = 0; },
    /** How much the camera should look at all of it: near the friend, with the face towards the pole. */
    seen(X, Z, look) { const d = hypot(X - hatch.x, Z - hatch.z), dx = x - X, dz = z - Z, l = hypot(dx, dz) || 1; return smooth(5.2, 2.6, d) * smooth(.35, .75, (-sin(look) * dx - cos(look) * dz) / l); },
    /** `heard`: the sixteenths of the beat as they sound now, or null when nothing is heard; then it keeps time by itself. `which`: the beat that sounds now. */
    update(dt, heard, which = 0) {
      if (on) {
        const next = step === null ? -.6 : step + dt * STEPS, now = heard ?? next, leap = before !== null && Math.abs(now - next) > 1; before = step; step = now;
        if (heard !== null && which) beat = which; else if (beat !== state && (leap || floor(step) > floor(before ?? step))) beat = state; // the change comes on a sixteenth
        for (const p of plays) {
          if (leap) p.face = follow(p.id); const { a: goal, shine } = p.face(step, beat), was = p.a; if (leap) p.off = wrap(was - goal); p.off *= exp(-dt * 7); if (Math.abs(p.off) < .005) p.off = 0; p.a = goal + p.off; p.pulse = shine;
        }
        const b = max(0, step) / 4; if (leap) { slip = hop - b; slip -= Math.round(slip); } slip *= exp(-dt * 5); hop = max(0, b + slip); // the sound sets in while it already hops: it glides into step
      } else {
        step = before = null; if (hop !== null) { const n = hop + dt * BPM / 60; if (floor(n) > floor(hop) || (hop % 1 < .24 && n % 1 >= .24)) { hop = null; T.beat(0); } else hop = n; } // the last hop comes down in peace
        for (const p of plays) { p.pulse *= exp(-dt * 6.5); if (p.pulse < .004) p.pulse = 0; if (p.rest) { const r = p.rest, A = p.face(r.n += dt * STEPS, beat).a; p.off *= exp(-dt * 7); p.a = min(A, r.goal) + p.off; if (A >= r.goal - 1e-6 && Math.abs(p.off) < .01) { p.rest = null; p.a = p.off = 0; } } } // the turn it is in is done to its end
      }
      if (hop !== null) T.beat(hop);
      // The friend rests until it is on; then it ducks on every beat and glows from within
      const L = LOOK[state], throb = on && step > 0 ? exp(-(step / 4 * L.often % 1) * 5 / L.often) : 0, ease = 1 - exp(-dt * 22); buddy.bob += (L.duck * throb - buddy.bob) * ease; lit += (L.calm + L.pulse * throb - lit) * ease; if (on) light.lerp(L.light, ease); struck *= exp(-dt * 7); if (struck < .004) struck = 0; skin.emissive.copy(light).multiplyScalar(lit + .75 * struck);
      for (const p of plays) { p.group.rotation.y = p.a; p.link.glow.value = p.pulse * .6; const k = 1 + .035 * p.pulse; if (p.link === T.soft && hop !== null) { p.body.scale.x *= k; p.body.scale.z *= k; } else p.body.scale.set(k, 1, k); } // the cloud also gives way under the star
    },
  };
  buddy.bob = 0; pole.update(0, null); return pole;
}
