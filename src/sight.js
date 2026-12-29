// When a wall of one of the musical islands stands between the camera and him, the camera rises softly until it sees over it.
import { over, topAt } from './ground.js';

const STEPS = [0, .8, 1.6, 2.4, 3.2, 4.0], N = 9;
export function makeSight() {
  let lift = 0, goal = 0, free = 0, count = 0, walls = null, of = null; const close = [];
  /** Is his body hidden with the camera at this place? */
  const hidden = (x, y, z, at) => {
    for (let i = 1; i <= N; i++) { const t = i / (N + .6), X = x + (at.x - x) * t, Y = y + (at.y + .5 - y) * t, Z = z + (at.z - z) * t; for (const s of close) if (over(s, X, Z)) { const top = topAt(s, X, Z); if (Y < top && Y > top - s.h) return true; } } return false;
  };
  return {
    /** How far to raise the camera that would stand at (x, y, z). */
    rise(world, x, y, z, at, dt, snap) {
      if (!world.group || !world.portal) return lift = goal = 0;
      if (of !== world) { of = world; walls = world.solids.filter((s) => s.tune && s.h > .35); }
      if (snap || count++ % 4 === 0) {
        close.length = 0; for (const s of walls) if (Math.hypot(s.x - at.x, s.z - at.z) < 11 + (s.wide || s.r || Math.max(s.hx, s.hz))) close.push(s);
        const to = close.length ? STEPS.find((k) => !hidden(x, y + k, z, at)) || 0 : 0; // under a roof nothing helps: there it stays
        if (to >= goal || snap) { goal = to; free = 0; } else if ((free += 4 * dt) > .35) { goal = to; free = 0; }
      }
      return lift = snap ? goal : lift + (goal - lift) * (1 - Math.exp(-dt * 3));
    },
  };
}
