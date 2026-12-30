// The orchestra stab: one short chord of the whole orchestra, as the samplers of 1982 had it, played hop by hop. The hops step through a tune of eleven stabs, as many as there are in
// four bars; its harmony is that of the bar one hears, so it fits wherever one lands.
import { BASS, CHORDS, barAt } from './beat808.js';

/** How long the body of a stab is, in seconds. The hall rings on after it. */
export const LONG = .95;

/** The highest note of each stab: up from F to the Db, and down over Eb to where it began. */
export const HOOK = [77, 77, 80, 84, 80, 77, 80, 85, 82, 79, 75];
/** Where the stabs stand in the four bars as they are written: [bar, step]. */
export const WRITTEN = [[1, 1], [1, 8], [1, 12], [2, 4], [2, 13], [3, 1], [3, 7], [3, 11], [4, 5], [4, 11], [4, 15]];
const TONES = { Fm: [5, 8, 0], Db: [1, 5, 8], Eb: [3, 7, 10], C: [0, 7, 10], Ab: [8, 0] }; // the last two leave room for the passing E in the bass
/** The harmony of a stab that begins at `step`: that of the bar, but where the E is heard while it sounds, one that goes with it. */
export function harmony(step) {
  const s = Math.round(step), e = [0, 1, 2, 3].some((k) => BASS[barAt(s + k)].some(([q, m]) => m % 12 === 4 && q === ((s + k) % 16 + 16) % 16 + 1)); return TONES[!e ? CHORDS[barAt(s)] : barAt(s) === 3 ? 'C' : 'Ab'];
}
/** The seven notes of a stab: root, octave, and five notes of the chord down from the top, as in the chord of the sheet (F2 F3 C4 F4 Ab4 C5 F5). `top`: about where the highest should be. */
export function voicing(tones, top) {
  let m = top; for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (tones.includes((top + d) % 12)) { m = top + d; break; }
  const up = [], low = 36 + tones[0] % 12; for (let n = m; up.length < 5; n--) if (tones.includes(n % 12)) up.unshift(n); return [low, low + 12, ...up];
}

const TAU = Math.PI * 2, SIZE = 2048, FADE = .16, tables = new Map(), tones = new Map();
/** One turn of a note, without anything above 9 kHz: strings (a saw) and brass (stronger in the middle). */
function wave(most) {
  if (!tables.has(most)) { const w = new Float32Array(SIZE + 1); for (let k = 1; k <= most; k++) { const a = .5 / k + .5 * k ** .6 * Math.exp(-k / 3.2) * .55; for (let i = 0; i <= SIZE; i++) w[i] += a * Math.sin(TAU * (k * i / SIZE + .11 * k * k)); } tables.set(most, w); } return tables.get(most);
}
/** One note of the orchestra: three voices a little apart, each with its own vibrato. Kept, as the stabs share their notes. */
export function tone(m, rate) {
  const id = `${m} ${rate}`; if (tones.has(id)) return tones.get(id); const n = Math.round(LONG * rate), x = new Float32Array(n), f = 440 * 2 ** ((m - 69) / 12), w = wave(Math.min(48, Math.floor(9000 / f)));
  [-.006, 0, .006].forEach((d, v) => { let p = (m * .37 + v * .61 + .13) % 1, step = 0; const shake = (m * 1.7 + v * 2.1) % TAU; for (let i = 0; i < n; i++) { if (i % 32 === 0) step = f * (1 + d) * (1 + .003 * Math.sin(TAU * 5 * i / rate + shake)) / rate; const j = p * SIZE, a = j | 0; x[i] += w[a] + (w[a + 1] - w[a]) * (j - a); p += step; if (p >= 1) p -= 1; } });
  tones.set(id, x); return x;
}
/** The notes that stabs are made of, so that they can be got ready one at a time. */
export const NOTES = Array.from({ length: 50 }, (_, i) => i + 36);
/** The stab as samples, at most 1 loud. */
export function brass(notes, rate) {
  const n = Math.round(LONG * rate), x = new Float32Array(n), out = new Float32Array(n); for (const m of notes) { const t = tone(m, rate); for (let i = 0; i < n; i++) x[i] += t[i]; }
  // The low-pass at 4500 Hz, the envelope, and the walls of the room
  const c = Math.tan(Math.PI * 4500 / rate), g = 1 / (1 + Math.SQRT2 * c + c * c), b = c * c * g, a1 = 2 * (c * c - 1) * g, a2 = (1 - Math.SQRT2 * c + c * c) * g; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) { const t = i / rate, y = b * (x[i] + 2 * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y * Math.min(1, t / .009) * Math.exp(-t / .35); }
  let top = 0; for (const [t, v] of [[0, 1], [.037, .24], [.071, .19], [.113, .14], [.173, .09], [.251, .06]]) { const k = Math.round(t * rate); for (let i = k; i < n; i++) out[i] += x[i - k] * v; }
  for (const v of out) top = Math.max(top, Math.abs(v)); let peak = 0; for (let i = 0; i < n; i++) { out[i] = Math.tanh(1.8 * out[i] / top) * Math.min(1, (n - i) / (FADE * rate)) ** 2; peak = Math.max(peak, Math.abs(out[i])); } for (let i = 0; i < n; i++) out[i] /= peak;
  return out;
}

/** The answer of an early digital hall, left and right: it begins after 20 ms, grows dense at once and dies away in 1.9 seconds, the high notes sooner; nothing below 200 Hz, so that kick and bass keep the floor to themselves. */
export function hall(rate) {
  const n = Math.round(2.1 * rate), from = Math.round(.02 * rate); let seed = 1982; const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return seed / 2 ** 31; };
  return [0, 1].map((side) => {
    const x = new Float32Array(n); let low = 0, dark = 0, base = 0, floor = 0, sum = 0; const a = (f) => 1 - Math.exp(-TAU * f / rate), top = a(5000), mid = a(1600), cut = a(200);
    for (let i = from; i < n; i++) { const t = (i - from) / rate, v = noise(); low += top * (v - low); dark += mid * (low - dark); const y = dark * Math.exp(-6.9 * t / 1.9) + (low - dark) * Math.exp(-6.9 * t / 1.2); base += cut * (y - base); const z = y - base; floor += cut * (z - floor); x[i] = (z - floor) * Math.min(1, t / .012) * Math.min(1, (n - i) / (.15 * rate)); }
    for (const v of x) sum += v * v; const k = 1 / Math.sqrt(sum); for (const [ms, v] of side ? [[23, .16], [41, -.13], [67, .1]] : [[21, .16], [36, .13], [59, -.1]]) x[Math.round(ms * rate / 1000)] += v / k; // the first walls
    return x.map((v) => v * k);
  });
}
