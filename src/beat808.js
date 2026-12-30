// The beats of the totem pole: one bar of sixteen straight steps, shared among its faces. A link stands still with its face
// at the front while its sound is heard; then it turns once, quickly, and is back exactly on its next step. tools/beat808.py reads the tempo, the steps and the bass from here.
export const BPM = 96;
/** Which face plays what in each beat. Steps from 1 to 16. The closed hat is shared by two, or that face would spin too fast to be seen. Of the bass the ape has 1, 7 and 12 in every bar, the rest is only heard, for the same reason. Bear, fox, dinosaur and rabbit are one group and never turn. */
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
/** The bass of beat 2, in F minor: eight bars of [step, note, length in steps]. Bar 1 is the sheet's (F2 F2 F3 C3 Ab2 Eb2) and comes back as 3 and 5; the others change a little of it, like a
 *  sequencer that is being reprogrammed while it runs: an octave moved, a sixteenth more or less, and a short run at the end of 4 and 8. Every bar has 1, 7 and 12, the steps of the ape. */
export const BASS = [
  [[1, 41, 2], [4, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [15, 39, 1]],
  [[1, 41, 2], [4, 41, 1], [7, 53, 1], [8, 41, 1], [10, 53, 1], [12, 44, 1], [15, 39, 1]],
  [[1, 41, 2], [4, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [15, 39, 1]],
  [[1, 41, 2], [4, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [14, 46, 1], [15, 48, 1], [16, 49, 1]],
  [[1, 41, 2], [4, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [15, 39, 1]],
  [[1, 41, 1], [3, 41, 1], [4, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [15, 39, 1]],
  [[1, 41, 2], [4, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [16, 42, 1]],
  [[1, 41, 1], [3, 41, 1], [4, 53, 1], [6, 41, 1], [7, 53, 1], [9, 48, 2], [12, 44, 1], [13, 51, 1], [14, 49, 1], [15, 48, 1], [16, 39, 1]],
];
/** src/assets/beat808.mp3 has two bars of beat 1, two bars of the drums of beat 2, and one of each of these notes; `mix` puts the bass together from them. DRY: how loud the last two are in the file. */
export const NOTES = [...new Set(BASS.flat().map((n) => n[1]))].sort((a, b) => a - b), DRY = .55, PAD = .2, NOTE = .45;
/** The eight bars of beat 2 from the file: `d` its samples, `rate`, `at`: where its first beat begins, in seconds. In small bites (`rest` in between), so that the game does not stand still meanwhile. */
export async function mix(d, rate, at, rest) {
  const S = 60 / BPM / 4, bar = Math.round(16 * S * rate), n = bar * BASS.length, low = new Float32Array(n), two = 32 * S + 2 * PAD, drums = Math.round((at + two) * rate), first = at - PAD + 2 * two, gain = 1.15 / DRY, top = Math.tanh(1.15);
  BASS.forEach((notes, b) => { for (const [step, m, long] of notes) { // a note ends with its last step, and dies away as quickly as the synth lets go
    const from = Math.round((b * 16 + step - 1) * S * rate), src = Math.round((first + NOTES.indexOf(m) * (NOTE + .05)) * rate), gate = Math.round(long * S * rate), end = Math.min(gate + Math.round(.10 * rate), Math.round(NOTE * rate)), fall = Math.exp(-1 / .013 / rate); let v = 1;
    for (let i = 0; i < end; i++) { if (i > gate) v *= fall; low[(from + i) % n] += d[src + i] * v * Math.min(1, (end - i) / 200); } } });
  // Over the last four bars somebody turns up the knob of the filter a little, and at the start it is back
  const out = new Float32Array(n), k = 1 - Math.exp(-2 * Math.PI * 800 / rate); let slow = 0;
  for (let b = 0; b < BASS.length; b++) { for (let i = b * bar; i < (b + 1) * bar; i++) { const x = low[i], open = Math.max(0, i / bar - 4) / 4; slow += (x - slow) * k; out[i] = Math.tanh(gain * (d[drums + i % (2 * bar)] + x + .9 * open * (x - slow))) / top * .84; } await rest?.(); }
  return out;
}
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
