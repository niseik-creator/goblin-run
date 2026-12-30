// The beat of the totem pole: four bars of sixteen straight steps, shared among its faces. A link stands still with its face
// at the front while its sound is heard; then it turns once, quickly, and is back exactly on its next step. tools/beat808.py makes the sound from what stands here.
export const BPM = 96;
/** Bars, and steps in all. Every step below is counted from 1 to 64. */
export const BARS = 4, LOOP = 16 * BARS;
const bars = (...b) => b.flatMap((steps, i) => steps.map((s) => i * 16 + s)), every = (...s) => bars(s, s, s, s), A = [1, 4, 7, 11, 14];
/** The bass: a bar on F, one more, one on Db, one on Eb, and home. [step in the bar, note]. The E is a passing note. */
export const BASS = [
  [[1, 41], [4, 41], [7, 53], [9, 41], [11, 48], [14, 39]],
  [[1, 41], [3, 48], [6, 41], [8, 53], [11, 44], [13, 48], [16, 40]],
  [[1, 37], [4, 37], [7, 49], [10, 44], [12, 37], [15, 39]],
  [[1, 39], [4, 46], [7, 51], [9, 39], [12, 48], [14, 40], [16, 41]],
];
/** The robots that answer in bars 2 and 4: the star on the pole lights up for them. */
export const FILLS = [[], [[6, 77], [8, 72], [15, 75]], [], [[6, 77], [8, 72], [15, 75]]];
/** What the bars rest on, for everything that sounds along with them. */
export const CHORDS = ['Fm', 'Fm', 'Db', 'Eb'];
const DRUMS = {
  gorilla: { sound: 'kick', steps: bars(A, A, A, [1, 7, 10, 12, 15, 16]) },
  grandfather: { sound: 'snare', steps: every(5, 13) },
  cat: { sound: 'clap', steps: every(5, 13) },
  mushroom: { sound: 'closed', steps: every(1, 5, 9, 13) },
  cloud: { sound: 'closed', steps: every(3, 7, 11, 15) },
  cookie: { sound: 'open', steps: every(8, 16) },
  sheep: { sound: 'cowbell', steps: every(3, 10, 15) },
};
/** Which face plays what: first the drums, then the same drums with the bass (and the fills). The closed hat is shared by two, or that face would spin too fast to be seen. Bear, fox, dinosaur and rabbit are one group and never turn. */
export const BEATS = { 1: DRUMS, 2: { ...DRUMS, ape: { sound: 'bass', steps: bars(...BASS.map((b) => b.map((n) => n[0]))) } } };
/** src/assets/beat808.mp3 has all four bars of beat 1 and then of beat 2, each with PAD seconds of its loop repeated at both ends. */
export const PAD = .2;
const place = (step) => ((step % LOOP) + LOOP) % LOOP, FILL = FILLS.flatMap((b, i) => b.map(([s]) => i * 16 + s - 1));
/** How brightly the star shines at `step`, from the fills. */
export const flash = (step, beat) => (beat === 2 && step >= 0 ? Math.max(...FILL.map((f) => Math.exp(-place(step - f) * .9))) : 0);
/** The bar at `step`, 0 to 3. */
export const barAt = (step) => Math.floor(place(step) / 16);
/** How much of the time to its next step a face stands still, and the longest it does, in steps. The rest is for the turn. If the next sound comes sooner than LEAST steps, there is no time to turn: it stays and shines again. */
export const HOLD = .5, MOST = 3.5, LEAST = 3;
/** The turn: the share in which it gets going, softly, and the share in which it stops, firmly. In between it goes evenly, so that one can follow it. */
const START = .35, STOP = .20;

const TAU = Math.PI * 2, ramp = (x) => x * x * x * (1 - x / 2); // what is covered while the speed swells from nothing to full
const turn = (t) => ((t < START ? START * ramp(t / START) : t > 1 - STOP ? 1 - START / 2 - STOP / 2 - STOP * ramp((1 - t) / STOP) : t - START / 2)) / (1 - START / 2 - STOP / 2);
const held = (gap) => (gap < LEAST ? gap : Math.min(gap * HOLD, MOST)), after = (t, gap) => (t <= held(gap) ? 0 : t >= gap ? 1 : turn((t - held(gap)) / (gap - held(gap))));
/** How often it has turned before the last of its sounds at `step`, how long ago that was (`t`), how long it stands and how long it is until the next. */
function since(id, step, beat) {
  const { steps } = BEATS[beat][id], n = steps.length, first = steps[0] - 1, loop = Math.floor((step - first) / LOOP), s = step - loop * LOOP, gapAt = (i) => (i + 1 < n ? steps[i + 1] : steps[0] + LOOP) - steps[i]; let i = n - 1, turns = 0, all = 0; while (steps[i] - 1 > s) i--;
  for (let k = 0; k < n; k++) if (gapAt(k) >= LEAST) { all++; if (k < i) turns++; }
  const gap = gapAt(i); return { count: loop * all + turns, t: s - steps[i] + 1, gap, hold: held(gap) };
}
/** How far the link has turned (radians, never backwards) at `step`: sixteenths since the start of the beat. A multiple of a whole turn means: face to the front, as on each of its steps and for a while after it. A face without a sound in this beat stands still. */
export function angle(id, step, beat = 1) { if (!BEATS[beat]?.[id]) return 0; const { count, t, gap } = since(id, step, beat); return TAU * (count + (gap < LEAST ? 0 : after(t, gap))); }
/** 1 when its sound comes, down to 0 while it stands, and 0 while it turns. */
export function shine(id, step, beat = 1) { if (!BEATS[beat]?.[id]) return 0; const { t, hold } = since(id, step, beat); return Math.max(0, 1 - t / hold); }

/** One face through a whole visit, also when the beat changes under way: `const face = follow('cookie')`, then `face(step, beat)` in every frame gives `{ a, shine }`.
 *  `a` begins at 0, never goes backwards and never jumps. Until its first sound the face waits at the front. After a change (always on a quarter note, seen in the first picture after it or a hair before) it goes on from
 *  where it is: a turn under way is finished, a little quicker or slower, and from its next sound on it is exactly in the new beat. Make a new one for every start. */
export function follow(id) {
  let beat = 0, base = 0, first = 0, bridge = null; // `base`: whole turns between the plain angle of this beat and ours
  const plays = () => !!BEATS[beat]?.[id], next = (s) => { for (let q = Math.ceil(s - 1e-6); ; q++) if (BEATS[beat][id].steps.includes(place(q) + 1)) return q; };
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
