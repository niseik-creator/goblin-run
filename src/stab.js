// The orchestra stab: one short chord of the whole orchestra, as the samplers of 1982 had it, in a big hall. The friend of the totem pole sets off one as beat 2 comes in, and the orchestra on the
// board plays one for every hop: a small tune in F Hijaz, down from Db over the Gb and home to F. Every stab fits the note on which the bass is.

/** How long the body of a stab is, in seconds. The hall rings on after it. */
export const LONG = .95;
/** The stab with which beat 2 comes in, by the note of the bass: Eb minor over Eb, F major over F, the same hand moved up. */
export const STRIKE = { 3: [51, 58, 63, 66, 70, 75], 5: [53, 60, 65, 69, 72, 77] };
/** The tune: [chord, highest note]. The first and the last are F and C alone. */
export const HOOK = [['F5', 77], ['F', 81], ['Db+', 85], ['F5', 84], ['Bbm', 82], ['Db+', 81], ['Gb', 78], ['F5', 77]];
export const TONES = { F5: [5, 0], F: [5, 9, 0], 'Db+': [1, 5, 9], Bbm: [10, 1, 5], Gb: [6, 10, 1] };
/** Over a bass on F the Gb would rub, half a step above it: this stands in for it. */
export const OVER_F = { Gb: 'Bbm' };
/** The notes of a stab: two low ones, the F of the bass, and five notes of the chord down from the top: F2 F3 F4 A4 C5 F5 A5. `top`: about where the highest should be.
 *  `bass`: where the bass of the beat is. If that is not F, or the chord has none, the two low ones are those of root and fifth that lie at least a fifth above it, so that nothing growls down there. */
export function voicing(tones, top, bass = 41) {
  let m = top; for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (tones.includes((top + d) % 12)) { m = top + d; break; }
  const up = [], lows = []; for (let n = m; up.length < 5; n--) if (tones.includes(n % 12)) up.unshift(n);
  if (bass % 12 === 5 && tones.includes(5)) lows.push(41, 53); else for (let n = bass + 7; lows.length < 2; n++) if (n % 12 === tones[0] || n % 12 === tones.at(-1)) lows.push(n);
  return [...lows, ...up.filter((n) => n > lows[1])];
}

const TAU = Math.PI * 2, SIZE = 2048, FADE = .16, tables = new Map(), tones = new Map();
/** All bites at once. */
export const whole = (g) => { let q; while (!(q = g.next()).done); return q.value; };
/** One turn of a note, without anything above 9 kHz: strings (a saw) and brass (stronger in the middle). */
function* wave(most) {
  if (!tables.has(most)) { const w = new Float32Array(SIZE + 1); for (let k = 1; k <= most; k++) { if (k % 8 === 0) yield; const a = .5 / k + .5 * k ** .6 * Math.exp(-k / 3.2) * .55; for (let i = 0; i <= SIZE; i++) w[i] += a * Math.sin(TAU * (k * i / SIZE + .11 * k * k)); } tables.set(most, w); } return tables.get(most);
}
/** One note of the orchestra: three voices a little apart, each with its own vibrato. Kept, as the stabs share their notes. */
export const tone = (m, rate) => whole(toning(m, rate));
function* toning(m, rate) {
  const id = `${m} ${rate}`; if (tones.has(id)) return tones.get(id); const n = Math.round(LONG * rate), x = new Float32Array(n), f = 440 * 2 ** ((m - 69) / 12), w = yield* wave(Math.min(48, Math.floor(9000 / f)));
  for (const [v, d] of [-.006, 0, .006].entries()) { yield; let p = (m * .37 + v * .61 + .13) % 1, step = 0; const shake = (m * 1.7 + v * 2.1) % TAU; for (let i = 0; i < n; i++) { if (i % 32 === 0) step = f * (1 + d) * (1 + .003 * Math.sin(TAU * 5 * i / rate + shake)) / rate; const j = p * SIZE, a = j | 0; x[i] += w[a] + (w[a + 1] - w[a]) * (j - a); p += step; if (p >= 1) p -= 1; } }
  tones.set(id, x); return x;
}
/** The notes that stabs are made of, so that they can be got ready one at a time. */
export const NOTES = Array.from({ length: 50 }, (_, i) => i + 36);
/** The stab as samples, at most 1 loud. `brassing` and `halling` do the same in small bites, for the time before anyone needs them: `next()` until it is done. */
export const brass = (notes, rate) => whole(brassing(notes, rate));
export function* brassing(notes, rate) {
  const n = Math.round(LONG * rate), x = new Float32Array(n), out = new Float32Array(n); for (const m of notes) { const t = yield* toning(m, rate); for (let i = 0; i < n; i++) x[i] += t[i]; }
  yield; // The low-pass at 4500 Hz, the envelope, and the walls of the room
  const c = Math.tan(Math.PI * 4500 / rate), g = 1 / (1 + Math.SQRT2 * c + c * c), b = c * c * g, a1 = 2 * (c * c - 1) * g, a2 = (1 - Math.SQRT2 * c + c * c) * g; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) { const t = i / rate, y = b * (x[i] + 2 * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y * Math.min(1, t / .009) * Math.exp(-t / .35); }
  yield; let top = 0; for (const [t, v] of [[0, 1], [.037, .24], [.071, .19], [.113, .14], [.173, .09], [.251, .06]]) { const k = Math.round(t * rate); for (let i = k; i < n; i++) out[i] += x[i - k] * v; }
  yield; for (const v of out) top = Math.max(top, Math.abs(v)); let peak = 0; for (let i = 0; i < n; i++) { out[i] = Math.tanh(1.8 * out[i] / top) * Math.min(1, (n - i) / (FADE * rate)) ** 2; peak = Math.max(peak, Math.abs(out[i])); } for (let i = 0; i < n; i++) out[i] /= peak;
  return out;
}

/** The answer of an early digital hall, left and right: it begins after 20 ms, grows dense at once and dies away in 1.9 seconds, the high notes sooner; nothing below 200 Hz, so that kick and bass keep the floor to themselves. */
export const hall = (rate) => whole(halling(rate));
export function* halling(rate) {
  const n = Math.round(2.1 * rate), from = Math.round(.02 * rate); let seed = 1982; const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return seed / 2 ** 31; };
  const sides = []; for (const side of [0, 1]) {
    const x = new Float32Array(n); let low = 0, dark = 0, base = 0, floor = 0, sum = 0; const a = (f) => 1 - Math.exp(-TAU * f / rate), top = a(5000), mid = a(1600), cut = a(200);
    for (let i = from; i < n; i++) { if (i % 16384 === 0) yield; const t = (i - from) / rate, v = noise(); low += top * (v - low); dark += mid * (low - dark); const y = dark * Math.exp(-6.9 * t / 1.9) + (low - dark) * Math.exp(-6.9 * t / 1.2); base += cut * (y - base); const z = y - base; floor += cut * (z - floor); x[i] = (z - floor) * Math.min(1, t / .012) * Math.min(1, (n - i) / (.15 * rate)); }
    for (const v of x) sum += v * v; const k = 1 / Math.sqrt(sum); for (const [ms, v] of side ? [[23, .16], [41, -.13], [67, .1]] : [[21, .16], [36, .13], [59, -.1]]) x[Math.round(ms * rate / 1000)] += v / k; // the first walls
    sides.push(x.map((v) => v * k)); yield;
  } return sides;
}
