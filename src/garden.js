// The place of the totem pole: a flat piece of cliff in a patch of grass that runs out into the grey floor.
import * as THREE from 'three';
import * as K from './candy.js';
import { lerp, smooth } from './geo.js';
import { measure } from './ground.js';

const { sin, cos, PI, max, hypot, atan2, sqrt, ceil } = Math, TAU = PI * 2, FADE = 1.55, HIGH = .03, GREY = 0x918a89;
const wave = (a, k, o) => sin(a * k + o);
/** Outlines, as the distance from their middle in each direction. */
export const rock = (a) => 1.60 + .10 * wave(a, 2, .6) + .075 * wave(a, 3, 2.1) + .045 * wave(a, 5, .4) + .025 * wave(a, 9, 1.7);
const lawn = (a) => 3.50 + .22 * wave(a, 2, -.9) + .17 * wave(a, 3, 1.2) + .12 * wave(a, 5, 3.1) + .07 * wave(a, 8, .5);
const MID = [.45, .60]; // the middle of the grass, seen from the pole: more of it in front, where the friend sits
/** Tufts stand in groups: [x, z from the pole, how many, how wide, how high, share of broad leaves]. The big ones lean on the rock, the small ones lead out. */
const TUFTS = [[-1.72, .92, 8, .42, 1.30, .3], [-2.15, .25, 4, .30, .95, .5], [-.62, 1.92, 3, .24, .62, .3], [1.92, -.45, 7, .42, 1.25, .3], [2.35, .25, 3, .25, .75, .6], [-.95, -1.95, 7, .50, 1.35, .3], [.85, -1.95, 4, .35, 1.0, .3], [2.72, 1.60, 4, .28, .85, .4], [2.95, 2.25, 2, .16, .5, 0], [-2.25, 2.0, 3, .28, .60, .3], [.35, 3.15, 2, .18, .46, .5], [-1.1, 2.95, 1, .1, .42, 0], [3.25, .65, 2, .2, .48, 0]];
const FLOWERS = [[-1.30, 1.72, 0xffb52e, 1.0], [-1.02, 1.98, 0xffb52e, .75], [-1.62, 1.95, 0xffc4dc, .9], [2.42, 2.12, 0x5a8dff, .95], [2.62, 2.42, 0xffc4dc, .7], [1.98, .62, 0xffb52e, .9], [2.30, .88, 0x5a8dff, .7]];

/** `keep`: where the friend sits. */
export function garden(parent, solids, x, z, high, keep) {
  const cx = x + MID[0], cz = z + MID[1], rnd = K.rnd, add = (g, m, shade = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = shade; parent.add(o); return o; };
  /** 1 in the lawn, 0 at its outline. */
  const fade = (X, Z) => { const u = X - cx, v = Z - cz; return smooth(0, FADE, lawn(atan2(v, u)) - hypot(u, v)); }, stony = (X, Z) => hypot(X - x, Z - z) - rock(atan2(Z - z, X - x)), up = (f) => HIGH * smooth(0, .5, f);
  const shape = (R, mx, mz) => measure(Array.from({ length: 72 }, (_, i) => { const a = i / 72 * TAU; return [mx + cos(a) * R(a), mz + sin(a) * R(a)]; }));
  const cliff = { ...shape(rock, x, z), top: high, h: high, snd: 'stone' }, grass = { ...shape((a) => lawn(a) - FADE * .42, cx, cz), top: HIGH, h: HIGH, snd: 'grass', tune: 'meadow' }; solids.push(grass, cliff);
  // The rock, and a few pieces that have fallen off it
  const bits = [[-1.98, 1.42, .30, .20], [-1.62, 1.55, .17, .11], [1.75, 1.02, .24, .15], [1.2, -1.75, .3, .2]].map(([u, v, r, h], i) => K.cliff((a) => r * (1 + .16 * wave(a, 2, i) + .12 * wave(a, 3, i * 2 + 1)), h, 0, 12).translate(u, .01, v));
  add(K.settle(K.merge([K.cliff(rock, high, .70, 64), ...bits]), 0), K.candy, true).position.set(x, 0, z);
  // The turf: a flat cloth with its painted blades, clear towards the edge
  const n = 72, rings = [0, .3, .5, .6, .68, .75, .81, .87, .93, 1], P = [], U = [], F = [], I = [];
  for (const [j, q] of rings.entries()) for (let i = 0; i < n; i++) { const a = i / n * TAU, X = cx + cos(a) * lawn(a) * q, Z = cz + sin(a) * lawn(a) * q, f = fade(X, Z); P.push(X, .004 + up(f), Z); U.push(X / 3.4, -Z / 3.4); F.push(f); if (j) { const b = (j - 1) * n + i, c = (j - 1) * n + (i + 1) % n; if (j > 1) I.push(b, c, c + n); I.push(b, c + n, b + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('fade', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I); g.computeVertexNormals(); add(g, K.fringe(GREY)).renderOrder = -2;
  // Short blades: sparser, lower and greyer outwards
  const grey = new THREE.Color(GREY).multiplyScalar(2.6), tint = (f, k, r) => new THREE.Color(k * (1.12 + r), k * 1.28, k).lerp(grey, .8 * smooth(.62, .02, f)), blades = [[], [], []];
  for (let i = 0; i < 1000; i++) { const a = rnd() * TAU, q = sqrt(rnd()), X = cx + cos(a) * lawn(a) * q, Z = cz + sin(a) * lawn(a) * q, f = fade(X, Z), s = .65 + rnd() * .65, turn = rnd() * TAU, k = .86 + .14 * K.noise(X * .7, Z * .7) + rnd() * .16; if (rnd() > .04 + f * 1.1 || f < .01 || stony(X, Z) < .02 || hypot(X - keep[0], Z - keep[1]) < .6) continue; blades[0].push([X, up(f) - .004, Z, s * lerp(.45, 1, f), turn, tint(f, k, 0)]); }
  for (const [u, v, count, wide, tall, broad] of TUFTS) for (let j = 0; j < count; j++) { const b = j * 2.4 + rnd(), d = wide * sqrt(j / count), X = x + u + cos(b) * d * 1.25, Z = z + v + sin(b) * d, f = fade(X, Z), kind = rnd() < broad ? 2 : 1, s = tall * (1 - .55 * d / wide) * (.8 + .4 * rnd()); if (stony(X, Z) < .03 || f < .16) continue; blades[kind].push([X, up(f) - .01, Z, s, rnd() * TAU, tint(max(f, .25), .82 + rnd() * .3, rnd() * .15)]); }
  for (const [a, q, s] of [[2.3, .93, .42], [2.55, .90, .30], [5.6, .92, .40]]) blades[1].push([x + cos(a) * rock(a) * q, high - .01, z + sin(a) * rock(a) * q, s, a, tint(1, .9, .1)]); // some have found a crack in the rock
  const short = K.sown(0, blades[0]), all = blades[0].length; parent.add(short, K.sown(1, blades[1]), K.sown(2, blades[2]));
  add(K.merge(FLOWERS.map(([u, v, c, s], i) => K.move(K.settle(K.lively(K.flower(c, c === 0x5a8dff ? 6 : 5)), s), [x + u, HIGH - .01, z + v], [0, i * 1.9 % 1.7 - .85, 0], s * 1.15))), K.candy);
  return { rock: cliff, lawn: grass, fade, /** Fewer blades on slow devices; they stand in random order. */ thin(share) { short.count = ceil(all * share); } };
}
