// Slime ball animals. Run into one and it is kicked along the ground: every landing is a note of an arpeggio, and hops and notes
// fade together like an echo, until it lies still and can be kicked again. The landings fall on the eighths of the music.
import * as THREE from 'three';
import * as K from './candy.js';
import { ekko, skins, thin, LOOKS } from './ekko.js';
import { BPM } from './audio.js';
import { over, topAt } from './ground.js';

const R = .36, E = 60 / BPM / 2, HIGH = .62, FADE = .84, END = .085, FAST = 5.6, RINGS = 14, GAP = -99, FAR = 26, LATE = 8; // the guests of the pole come after so many beats: two bars in which the new tune of the steps is alone
/** Where they live: one on the grey slab, one on each floor. The place on a floor is seen from its middle. */
const ANIMALS = [
  { kind: 'antenna', at: [1.5, -2.5] }, { kind: 'bear', floor: 'wood', at: [-2.6, 1.1] }, { kind: 'sprout', floor: 'meadow', at: [-.6, 1.3] },
  { kind: 'bunny', floor: 'wool', at: [-2.4, .9] }, { kind: 'horns', floor: 'choc', at: [-2.4, 1.1] },
];
/** Three more of them, who come when the totem pole plays, one on each side and the blue one with the two ears farther out behind it, and leave when it stops. Places seen from the pole, the best one first: those one sees from the friend, also on a phone. */
const GUESTS = [{ kind: 'horns', at: [[-.45, 2.5], [-2.2, 2.7], [-2.0, 8.3], [2.2, 9.9]] }, { kind: 'sprout', at: [[2.9, 1.55], [5.9, 2.9], [2.3, 4.6], [2.2, 10.2]] }, { kind: 'bunny', at: [[-1.7, -3.7], [4.5, .2], [5.8, 1.2], [-2.2, -4.3]] }], POP = .42, GONE = .5;
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const made = new Map(); let lips = null; // both worlds show the same animals
/** `middle(floor)`: the middle of a floor. `places`: other homes, [x, y, z] by kind, in a world with edges to fall off. `pole`: the totem pole, if there is one. */
export function makeBalls(parent, solids, [x0, x1, z0, z1], middle, places = null, pole = null) {
  const animal = (i, kind, floor, m) => {
    const g = new THREE.Group(), roll = new THREE.Group(), [solid, coat] = made.get(kind) || made.set(kind, ekko(kind)).get(kind), [skin, fur] = skins(), add = (geo, m) => { const o = new THREE.Mesh(geo, m); roll.add(o); return o; };
    const body = add(solid, skin), mouth = add(lips ||= K.settle(K.mouth(), 1), K.candy); thin(add(coat, fur)).renderOrder = 1; body.castShadow = body.receiveShadow = true; mouth.position.set(0, -.030, .347); mouth.rotation.x = .2; roll.position.y = R; g.add(roll); parent.add(g);
    return { i, c: new THREE.Color(LOOKS[kind].ring), home: m, g, roll, mouth, x: 0, z: 0, y: 0, base: 0, dx: 0, dz: 1, a: 0, n: 0, left: 0, d: E, h: 0, flip: false, t: 9, hard: 0, cool: 0, yaw: 0, drop: 0, tune: floor || 'grey', slow: 1, here: true, up: 9, off: -1 };
  };
  const list = ANIMALS.map(({ kind, floor, at }, i) => { if (places) return places[kind] && animal(i, kind, floor, places[kind]); const m = floor ? middle(floor) : [0, 0]; return animal(i, kind, floor, [m[0] + at[0], 0, m[1] + at[1]]); }).filter(Boolean);
  const guests = pole ? GUESTS.map(({ kind, at }, i) => Object.assign(animal(ANIMALS.findIndex((a) => a.kind === kind), kind, '', [pole.x + at[0][0], 0, pole.z + at[0][1]]), { spots: at, order: i })) : [], all = [...list, ...guests]; let warming = false, beat = -1;
  // The echo to be seen: a ring runs out over the ground from every landing, as strong as its note
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), rings = Array.from({ length: RINGS }, () => {
    const o = new THREE.Mesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { k: { value: 1 }, a: { value: 0 }, c: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float k,a;uniform vec3 c;varying vec2 u;void main(){float d=(length(u)-.25-.62*k)/(.05+.05*k);float q=exp(-d*d);gl_FragColor=vec4(mix(c,vec3(1.),.35+.45*q),q*a*(1.-k)*(1.-k*.4));\n#include <colorspace_fragment>\n}' }));
    o.visible = false; o.renderOrder = 2; o.t = 9; parent.add(o); return o;
  }); let next = 0;
  const ring = (b) => { const o = rings[next = (next + 1) % RINGS], u = o.material.uniforms; o.t = 0; u.c.value.copy(b.c); u.a.value = .25 + .75 * b.a; o.scale.setScalar(.55 + .75 * b.a); o.position.set(b.x, b.base + .025, b.z); };

  /** The ground below a place, as seen from the height y. */
  function ground(b, x, z, y) { let top = GAP, on = null; for (const s of solids) if (s.top > top && over(s, x, z, 0)) { const h = topAt(s, x, z); if (h > top && h <= y + .2) { top = h; on = s; } } if (on && b) b.on = on; return on ? top : places ? GAP : 0; }
  function bounce(b, nx, nz) { const q = b.dx * nx + b.dz * nz; if (q < 0) { b.dx -= 2 * q * nx; b.dz -= 2 * q * nz; } }
  /** Out of the side of something: turns round there, and is pushed out softly if it is inside. */
  function side(b, s, dt) {
    let nx, nz, deep; const dx = b.x - s.x, dz = b.z - s.z;
    if (s.edge) { const e = .1; nx = s.edge(b.x - e, b.z) - s.edge(b.x + e, b.z); nz = s.edge(b.x, b.z - e) - s.edge(b.x, b.z + e); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; deep = s.edge(b.x, b.z) + R * .8; }
    else if (s.r) { const l = Math.hypot(dx, dz) || 1e-3; nx = dx / l; nz = dz / l; deep = s.r + R * .8 - l; }
    else { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), u = dx * c - dz * n, v = dx * n + dz * c, a = s.hx + R * .8 - Math.abs(u), e = s.hz + R * .8 - Math.abs(v), su = Math.sign(u) || 1, sv = Math.sign(v) || 1; if (a < e) { nx = su * c; nz = -su * n; deep = a; } else { nx = sv * n; nz = sv * c; deep = e; } }
    if (deep <= 0) return; bounce(b, nx, nz); const p = Math.min(deep, 5 * dt); b.x += nx * p; b.z += nz * p;
  }
  function hop(b, wait) { b.d = b.left = wait(E * .55); b.h = HIGH * b.a * Math.min(1.25, b.d / E) ** 1.5; b.flip = b.a > .5 && b.d > .2; }
  /** `first`: nobody has touched it, it has just come up; it stays so for its whole echo. */
  function kick(b, dx, dz, a, wait, sound, first = false) { b.first = first; b.slow = 1; const l = Math.hypot(dx, dz) || 1; b.dx = dx / l; b.dz = dz / l; b.a = a; b.n = 0; b.cool = .28; b.t = 0; b.hard = .8 * a; b.base = b.y; ground(b, b.x, b.z, b.y + .1); b.tune = b.on?.tune || b.tune; ring(b); sound(b); hop(b, wait); }

  const settle = (b) => { [b.x, b.y, b.z] = b.home; b.base = b.y; b.a = b.h = b.cool = b.yaw = b.drop = 0; b.t = b.up = 9; b.off = -1; b.slow = 1; b.first = false; };
  /** The guests: two bars after the pole has begun, on a beat, each pops up where there is room, and hops a little on the spot. When the pole is silent they are gone with a puff, wherever they lie. */
  function invite(dt, pos, posts, wait, sound, back) {
    const now = pole.on && pole.step !== null ? Math.floor((pole.step + .2) / 4) : -1, fresh = now !== beat; beat = now; let one = fresh;
    for (const b of guests) {
      b.up += dt;
      if (!b.here) {
        if (!one || now < LATE + b.order) continue; const free = ([u, v]) => { const x = pole.x + u, z = pole.z + v; return Math.hypot(x - pos.x, z - pos.z) > 1.5 && posts.every((s) => Math.hypot(x - s.x, z - s.z) > 1.3) && all.every((o) => !o.here || Math.hypot(x - o.x, z - o.z) > R * 2.6) && solids.every((s) => s.top < .06 || !over(s, x, z, R + .2)); }, at = b.spots.find(free); if (!at) continue;
        one = false; settle(b); b.x = pole.x + at[0]; b.z = pole.z + at[1]; b.y = b.base = Math.max(0, ground(null, b.x, b.z, .1)); b.here = true; b.up = 0; const f = pole.friend; b.yaw = Math.atan2(f.x - b.x, f.z - b.z); kick(b, f.x - b.x, f.z - b.z, .62, wait, sound, true); b.slow = .1;
      } else if (b.off >= 0) { if ((b.off += dt) >= GONE) { b.here = false; b.off = -1; b.a = 0; } } else if (!pole.on && (b.order === 0 || guests[b.order - 1].off > .16 || !guests[b.order - 1].here)) { b.off = 0; b.a = b.h = 0; back?.(b); }
    }
  }
  const home = () => { list.forEach(settle); for (const b of guests) { settle(b); b.here = b.g.visible = false; } beat = -1; for (const o of rings) { o.t = 9; o.visible = false; } };
  home();
  return {
    list, guests, home, R,
    /** `pos`, `vel`: the player. `posts`: people standing about. `wait(min)`: seconds until the next beat to land on. `sound(ball)`: a note, number `n` with the strength `a`; `first` while a guest sings its first echo. */
    step(dt, pos, vel, posts, wait, sound, back) {
      if (pole) invite(dt, pos, posts, wait, sound, back);
      for (const b of all) {
        if (!b.here || b.off >= 0) continue;
        if (!b.a && !b.drop && Math.abs(b.x - pos.x) + Math.abs(b.z - pos.z) > FAR) continue;
        // Over the edge: it falls out of sight, and is home again
        if (b.drop) { b.t += dt; b.drop += 20 * dt; b.y -= b.drop * dt; b.x += b.dx * 1.6 * dt; b.z += b.dz * 1.6 * dt; if (b.y < b.base - 14) { settle(b); b.t = 0; b.hard = .8; back?.(b); } continue; }
        b.t += dt; b.cool -= dt;
        // He runs into it
        const ex = b.x - pos.x, ez = b.z - pos.z, l = Math.hypot(ex, ez), sp = Math.hypot(vel.x, vel.z);
        if (b.cool <= 0 && l < R + .27 && pos.y < b.y + R * 1.9 && pos.y + 1.5 > b.y) {
          const e = l || 1; if (sp > .6 || !b.a) kick(b, ex / e + (sp > .1 ? 1.2 * vel.x / sp : 0) + 1e-4, ez / e + (sp > .1 ? 1.2 * vel.z / sp : 0), Math.min(1, .5 + sp * .17), wait, sound); else { bounce(b, ex / e, ez / e); b.cool = .2; }
        }
        // Into each other: the one hit takes most of it along
        for (const o of all) if (o !== b && o.here && o.off < 0 && b.a > .15 && o.a < b.a && o.cool <= 0 && Math.abs(o.y - b.y) < R * 1.6) { const ox = o.x - b.x, oz = o.z - b.z, q = Math.hypot(ox, oz) || 1; if (q < R * 2 && b.dx * ox + b.dz * oz > 0) { const a = b.a; kick(o, ox, oz, a * .85, wait, sound); bounce(b, -ox / q, -oz / q); b.a = Math.max(END, a * .6); b.cool = .2; } }
        if (b.a) {
          const v = FAST * b.a ** 1.45 * b.slow; b.x += b.dx * v * dt; b.z += b.dz * v * dt;
          if (b.x < x0 + R) bounce(b, 1, 0); if (b.x > x1 - R) bounce(b, -1, 0); if (b.z < z0 + R) bounce(b, 0, 1); if (b.z > z1 - R) bounce(b, 0, -1); b.x = Math.min(x1 - R, Math.max(x0 + R, b.x)); b.z = Math.min(z1 - R, Math.max(z0 + R, b.z));
          for (const s of solids) if (s.top > b.y + .2 && over(s, b.x, b.z, R * .8) && topAt(s, b.x, b.z) > b.y + .2 && topAt(s, b.x, b.z) - (places ? s.h : 9) < b.y + R * 1.6) side(b, s, dt); for (const s of posts) side(b, { x: s.x, z: s.z, r: .5 }, dt);
          b.left -= dt; const s = 1 - Math.max(0, b.left) / b.d, to = ground(null, b.x + b.dx * v * b.left, b.z + b.dz * v * b.left, b.y); // the ground where it will come down
          if (to > GAP) b.base += (to - b.base) * (1 - Math.exp(-dt * 20)); b.y = Math.max(ground(null, b.x, b.z, b.y), b.base + 4 * b.h * s * (1 - s));
          if (b.left <= 0 && ground(null, b.x, b.z, b.y) === GAP) { b.a = b.h = 0; b.drop = 2.5; b.base = b.y; continue; }
          if (b.left <= 0) {
            b.y = b.base = ground(b, b.x, b.z, b.y); b.tune = b.on?.tune || b.tune; b.a *= FADE; b.n++; b.t = 0; b.hard = b.a; ring(b); sound(b);
            if (b.a < END) b.a = b.h = 0; else hop(b, wait);
          }
        } else {
          let y = ground(null, b.x, b.z, b.y); // something may have come up out of the ground: it is lifted on to it, or pushed out at the side; and set down softly when that goes away again
          if (!places) for (const s of solids) if (s.top > b.y + .2 && over(s, b.x, b.z, R * .8)) { const h = topAt(s, b.x, b.z); if (h <= b.y + .2) continue; if (h < b.y + .95 && over(s, b.x, b.z)) y = Math.max(y, h); else side(b, s, dt); }
          if (y > GAP) b.base = b.y += places ? y - b.y : Math.max(-6 * dt, Math.min(4 * dt, y - b.y));
        }
      }
    },
    /** Once for every picture. */
    show(dt, time, at) {
      for (const b of all) {
        b.g.visible = warming || b.here && (!places || Math.abs(b.x - at.x) + Math.abs(b.z - at.z) < 36); if (!b.g.visible) continue;
        const s = b.a ? 1 - Math.max(0, b.left) / b.d : 0, q = Math.exp(-b.t * 8) * Math.cos(b.t * 25) * .46 * b.hard, stretch = b.a ? .22 * b.a * Math.abs(1 - 2 * s) * Math.min(1, b.t / .09) : 0, calm = b.a ? 0 : Math.min(1, b.t), y = 1 - q + stretch - calm * (.07 - .025 * Math.sin(time * 2.3 + b.i * 1.7)), w = 1 / Math.sqrt(y);
        b.g.position.set(b.x, b.y, b.z); const u = b.up / POP, k = warming ? 1 : b.off >= 0 ? Math.max(0, (1 - b.off / GONE) * (1 + 1.6 * b.off / GONE)) : u < 1 ? 1 - (1 - u) ** 2 * Math.cos(u * 5.2) : 1; b.g.scale.set(w * k, y * k * (b.off >= 0 ? 1 + b.off : 1), w * k); // pops up a little too large, and swells before it goes
        // On the way it looks ahead and turns somersaults while it is fast; at rest it looks at him
        const near = Math.hypot(at.x - b.x, at.z - b.z) < 7, goal = b.a ? Math.atan2(b.dx, b.dz) : near ? Math.atan2(at.x - b.x, at.z - b.z) : b.yaw; b.yaw += turn(goal - b.yaw) * (1 - Math.exp(-dt * (b.a ? 16 : 4)));
        const e = s * s * (3 - 2 * s); b.roll.rotation.set(b.off >= 0 ? 0 : b.drop ? b.t * 9 : b.a && b.flip ? e * Math.PI * 2 : 0, b.yaw + (b.off >= 0 ? (b.off / GONE) ** 2 * 5 : 0), 0, 'YXZ');
        const sing = Math.max(0, 1 - b.t / .26) * Math.min(1, .35 + b.hard); b.mouth.visible = warming || sing > .03; b.mouth.scale.set(.72 - .12 * sing, .15 + .65 * sing, .8);
      }
      for (const o of rings) { o.t += dt; const k = o.t / .7; o.visible = warming || k < 1; if (k < 1) o.material.uniforms.k.value = 1 - (1 - k) ** 2; }
    },
    /** Everything into view once, before the game begins. */
    warm(on) { warming = on; for (const o of rings) o.visible = on; for (const b of all) { b.mouth.visible = on; b.g.visible = on || b.here; } },
  };
}
