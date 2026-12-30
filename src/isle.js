// A little island high above the play board, to the side of the orchestra that shoots one up there, with a turquoise diamond over it.
import * as THREE from 'three';
import * as K from './candy.js';
import { clamp, smooth } from './geo.js';

const { sin, cos, PI, max } = Math, TAU = PI * 2, R = 1.35, BACK = 14, REACH = .95; // its radius; seconds until the diamond is there again; how near is near enough

/** The way a brilliant is cut: a flat table, a crown and a point below, eight sides. */
function brilliant() {
  const n = 8, rows = [[.17, .20], [.31, .06], [.31, .02], [0, -.36]], P = [], at = ([r, y], i, o = 0) => [cos((i + o) / n * TAU) * r, y, sin((i + o) / n * TAU) * r], tri = (...v) => { for (const q of v) P.push(...q); };
  for (let i = 0; i < n; i++) { tri([0, .20, 0], at(rows[0], i + 1), at(rows[0], i)); tri(at(rows[0], i), at(rows[0], i + 1), at(rows[1], i, .5)); tri(at(rows[0], i + 1), at(rows[1], i + 1, .5), at(rows[1], i, .5)); for (const [a, b] of [[1, 2]]) { tri(at(rows[a], i, .5), at(rows[a], i + 1, .5), at(rows[b], i + 1, .5)); tri(at(rows[a], i, .5), at(rows[b], i + 1, .5), at(rows[b], i, .5)); } tri(at(rows[2], i, .5), at(rows[2], i + 1, .5), rows[3].length && [0, rows[3][1], 0]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}

/** Stands at (x, y, z), y its top. */
export function makeIsle(parent, x, y, z) {
  const group = new THREE.Group(); group.position.set(x, y, z); parent.add(group); const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; group.add(o); return o; };
  mesh(K.meadow(R), K.turf); const sweet = [K.settle(K.earth(R, 1.55, true), 0)], put = (g, a, q, s, turn = 0) => sweet.push(K.move(K.settle(g, s), [cos(a) * q, -.01, sin(a) * q], [0, turn, 0], s));
  put(K.mushroom('pink', { seg: 18 }), 3.75, 1.08, .55); put(K.mushroom('pink', { seg: 14 }), 4.25, 1.16, .32, 1); put(K.lollipop(0x35cfc4, 3, 16), 5.35, 1.12, .62, .3);
  for (const [a, q, s, c] of [[.35, 1.12, .9, 0xffb52e], [.75, 1.2, .7, 0xffc4dc], [2.35, 1.15, .85, 0x5a8dff], [2.8, 1.2, .65, 0xffc4dc], [4.8, 1.2, .8, 0xffb52e]]) put(K.lively(K.flower(c, 5)), a, q, s, a * 2);
  for (let i = 0; i < 11; i++) { const a = i * 2.4, q = .75 + .5 * ((i * .37) % 1); sweet.push(K.settle(K.part(new THREE.SphereGeometry(1, 8, 6), [0xff8a2e, 0xffd23f, 0xff5a7a, 0xfff6ea, 0x40d8d0][i % 5], { rough: .6, at: [cos(a) * q, .035, sin(a) * q], scale: .035 + .02 * ((i * .61) % 1) }), 0)); }
  mesh(K.merge(sweet), K.candy);
  const gem = mesh(brilliant(), new THREE.MeshStandardMaterial({ color: 0x25d6cf, emissive: 0x0a9fa6, emissiveIntensity: .55, roughness: .38, flatShading: true })); gem.receiveShadow = false; gem.scale.setScalar(1.25);
  const solid = { x, z, r: R, top: y, h: .3, snd: 'grass', tune: 'meadow' }, G = { x, y: y + 1.0, z }; let there = 0, warm = false, gone = 0, age = 9, time = 0, twinkle = 0;
  return {
    group, solid, gem: G, r: R, get ready() { return there === 1; }, /** Is the diamond there to be taken? */ get full() { return gone <= 0; },
    warm(v) { warm = v; group.visible = v || there > 0; group.scale.setScalar(v ? 1 : max(.001, there)); gem.visible = true; },
    /** How much of it is there, 0 to 1 (a little more while it bounces). It comes with a new diamond. */
    show(k) { if (k > 0 && there === 0) { gone = 0; age = 0; } there = k; group.visible = k > 0 || warm; if (!warm) { group.scale.setScalar(max(.001, k)); group.position.y = y - 1.4 * (1 - clamp(k)); } },
    /** Takes the diamond when the body from `pos` upwards touches it. */
    touch(pos) { if (there < .9 || gone > 0 || Math.hypot(pos.x - G.x, pos.z - G.z) > REACH || pos.y > G.y + .5 || pos.y + 1.7 < G.y - .35) return false; gone = BACK; return true; },
    /** `star`: a twinkle at a place. */
    update(dt, star) {
      if (!group.visible) return; time += dt; if (gone > 0 && (gone -= dt) <= 0) { age = 0; star(G.x, G.y, G.z, .9, .8); } age += dt; const k = smooth(0, .4, age);
      gem.visible = gone <= 0 || warm; gem.position.y = 1.0 + .07 * sin(time * 2.2); gem.rotation.y = time * 1.7; gem.scale.setScalar(1.25 * max(.001, k + .25 * sin(clamp(age / .5) * PI) * (1 - k * .5)));
      if (gem.visible && there === 1 && (twinkle -= dt) < 0) { twinkle = .34; const a = Math.random() * TAU; star(G.x + cos(a) * .38, G.y - .2 + Math.random() * .6, G.z + sin(a) * .38, .32, .7); }
    },
  };
}
