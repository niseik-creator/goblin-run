// The beats of the totem pole: one bar of sixteen straight steps, shared among its faces. A link stands still with its face
// at the front while its sound is heard; then it turns once, quickly, and is back exactly on its next step. tools/beat808.py reads the tempo, the steps and the bass from here.
export const BPM = 96;
/** Which face plays what in each beat. Steps from 1 to 16. The closed hat is shared by two, or that face would spin too fast to be seen. The bass on 4, 9 and 15 is only heard, for the same reason. Bear, fox, dinosaur and rabbit are one group and never turn. */
export const BEATS = {
  1: {
    gorilla: { sound: 'kick', steps: [1, 7, 11, 14] },
    grandfather: { sound: 'snare', steps: [5, 13] },
    cat: { sound: 'clap', steps: [5, 13] },
    mushroom: { sound: 'closed', steps: [1, 5, 9, 13] },
    cloud: { sound: 'closed', steps: [3, 7, 11, 15] },
    cookie: { sound: 'open', steps: [4, 12, 16] },
    sheep: { sound: 'cowbell', steps: [3, 9, 15] },
  },
  2: {
    gorilla: { sound: 'kick', steps: [1, 4, 7, 11, 14] },
    grandfather: { sound: 'snare', steps: [5, 13] },
    cat: { sound: 'clap', steps: [5, 13] },
    mushroom: { sound: 'closed', steps: [1, 5, 9, 13] },
    cloud: { sound: 'closed', steps: [3, 7, 11, 15] },
    cookie: { sound: 'open', steps: [8, 16] },
    sheep: { sound: 'cowbell', steps: [3, 10, 15] },
    ape: { sound: 'bass', steps: [1, 7, 12] },
  },
};
/** The bass of beat 2, in F minor: [step, note, length in steps]. F2 F2 F3 C3 Ab2 Eb2 */
export const BASS = [[1, 41, 2], [4, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [15, 39, 1]];
/** The faces of beat 1. */
export const PARTS = BEATS[1];

/** How much of the time to its next step a face stands still, and the longest it does, in steps. The rest is for the turn. */
export const HOLD = .5, MOST = 3.5;
/** The turn: the share in which it gets going, softly, and the share in which it stops, firmly. In between it goes evenly, so that one can follow it. */
const START = .35, STOP = .20;

const TAU = Math.PI * 2, ramp = (x) => x * x * x * (1 - x / 2); // what is covered while the speed swells from nothing to full
const turn = (t) => ((t < START ? START * ramp(t / START) : t > 1 - STOP ? 1 - START / 2 - STOP / 2 - STOP * ramp((1 - t) / STOP) : t - START / 2)) / (1 - START / 2 - STOP / 2);
const held = (gap) => Math.min(gap * HOLD, MOST), after = (t, gap) => (t <= held(gap) ? 0 : t >= gap ? 1 : turn((t - held(gap)) / (gap - held(gap))));
/** Which of its sounds was the last at `step`, how long ago (`t`), how long it stands and how long it is until the next. */
function since(id, step, beat) {
  const { steps } = BEATS[beat][id], n = steps.length, first = steps[0] - 1, bar = Math.floor((step - first) / 16), s = step - bar * 16; let i = n - 1; while (steps[i] - 1 > s) i--;
  const gap = (i + 1 < n ? steps[i + 1] : steps[0] + 16) - steps[i]; return { count: bar * n + i, t: s - steps[i] + 1, gap, hold: held(gap) };
}
/** How far the link has turned (radians, never backwards) at `step`: sixteenths since the start of the beat. A multiple of a whole turn means: face to the front, as on each of its steps and for `hold` after it. A face without a sound in this beat stands still. */
export function angle(id, step, beat = 1) { if (!BEATS[beat]?.[id]) return 0; const { count, t, gap } = since(id, step, beat); return TAU * (count + after(t, gap)); }
/** 1 when its sound comes, down to 0 while it stands, and 0 while it turns. */
export function shine(id, step, beat = 1) { if (!BEATS[beat]?.[id]) return 0; const { t, hold } = since(id, step, beat); return Math.max(0, 1 - t / hold); }

/** One face through a whole visit, also when the beat changes under way: `const face = follow('cookie')`, then `face(step, beat)` in every frame gives `{ a, shine }`.
 *  `a` begins at 0, never goes backwards and never jumps. Until its first sound the face waits at the front. After a change (always on a quarter note, seen in the first picture after it or a hair before) it goes on from
 *  where it is: a turn under way is finished, a little quicker or slower, and from its next sound on it is exactly in the new beat. Make a new one for every start. */
export function follow(id) {
  let beat = 0, base = 0, first = 0, bridge = null; // `base`: whole turns between the plain angle of this beat and ours
  const plays = () => !!BEATS[beat]?.[id], next = (s) => { for (let q = Math.ceil(s - 1e-6); ; q++) if (BEATS[beat][id].steps.includes((q % 16 + 16) % 16 + 1)) return q; };
  const at = (s) => { // whole turns, and the light
    if (bridge && s < bridge.to) return { q: bridge.way(s), light: bridge.light(s) };
    return !plays() || s < first ? { q: Math.round(base + (plays() ? angle(id, first, beat) / TAU : 0)), light: 0 } : { q: base + angle(id, s, beat) / TAU, light: shine(id, s, beat) };
  };
  const change = (x, to) => {
    const old = at(x - 1e-6), speed = Math.max(0, (old.q - at(x - .001).q) / .001), whole = Math.abs(old.q - Math.round(old.q)) < 1e-6, q = whole ? Math.round(old.q) : old.q, glow = old.light, fade = glow && Math.max(.01, (at(x - .101).light - glow) / .1);
    const light = (s) => (fade > 0 ? Math.max(0, glow - (s - x) * fade) : 0); beat = to; bridge = null; first = -Infinity;
    if (!plays()) { const end = Math.ceil(q - 1e-6), t = Math.max(.5, Math.min(4, 2 * (end - q) / (speed || 1))); base = end; bridge = { to: x + 16, way: (s) => (whole ? end : glide(q, end, speed, t, s - x)), light }; return; }
    const own = angle(id, x, beat) / TAU, part = own - Math.floor(own + 1e-6);
    if (Math.abs(part - (q - Math.floor(q + 1e-6))) < 1e-5) { base = Math.round(q - own); return; } // the same in both beats, or its sound comes right now
    const h = next(x + 1e-3), gap = h - x, end = whole ? q + (gap >= 3 ? 1 : 0) : Math.ceil(q); base = Math.round(end - angle(id, h, beat) / TAU);
    const t = Math.min(gap, speed ? 2.5 * (end - q) / speed : gap); bridge = { to: h, light, way: whole ? (s) => q + (end - q) * after(s - x, gap) : (s) => glide(q, end, speed, t, s - x) };
  };
  return (step, now) => {
    if (!beat) { beat = now; if (plays()) { first = next(0); base = -Math.round(angle(id, first, beat) / TAU); } } else if (now && now !== beat) change(Math.floor(step / 4 + .05) * 4, now);
    const { q, light } = at(step); return { a: q * TAU, shine: light };
  };
}
/** From a to b in the time t, leaving with the speed v and coming to rest. */
const glide = (a, b, v, t, s) => { if (s >= t) return b; const x = s / t, y = 1 - x; return a * y * y * (1 + 2 * x) + v * t * x * y * y + b * x * x * (3 - 2 * x); };
