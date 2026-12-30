// The tune at the totem pole and the instrument that plays it, both as the user wrote them: an Egyptian tune in F Hijaz, on a nasal, reed-like synthesizer of the early eighties with one voice. Everything is computed.
/** F Hijaz: F Gb A Bb C Db Eb. Everything that sounds while the pole plays keeps to it. */
export const MODE = [5, 6, 9, 10, 0, 1, 3];
/** Eight bars, [step from 1 to 16, note, length in steps]: the first four turn round Eb, the others round F, as the bass does (src/beat808.js). */
export const BARS = [
  [[1, 63, 2.4], [4, 66, .85], [6, 69, .85], [7, 70, 2.2], [11, 69, .85], [12, 66, 2.2], [15, 65, 1.3]],
  [[1, 63, 2.6], [6, 66, .85], [7, 65, 1], [9, 63, 2], [12, 61, .85], [14, 63, 2]],
  [[1, 70, 1.7], [4, 69, .85], [6, 66, .85], [7, 65, 2.3], [11, 66, .85], [13, 69, .85], [14, 70, 2]],
  [[1, 73, 2], [4, 70, 1], [6, 69, 1], [8, 66, 2], [11, 65, 1], [13, 63, 2], [16, 66, .8]],
  [[1, 65, 2.4], [4, 66, .85], [6, 69, .85], [7, 72, 2.2], [11, 70, .85], [12, 69, 2.2], [15, 66, 1.3]],
  [[1, 65, 2.6], [6, 69, .85], [7, 66, 1], [9, 65, 2], [12, 63, .85], [14, 65, 2]],
  [[1, 72, 1.7], [4, 73, .85], [6, 72, .85], [7, 70, 2.3], [11, 69, .85], [13, 66, .85], [14, 65, 2]],
  [[1, 69, 2], [4, 70, 1], [6, 69, 1], [8, 66, 2], [11, 65, 1], [13, 63, 1], [15, 65, 1.7]],
];
/** The same in one row: [step from the start of the tune, note, length], and how long it is. */
export const TUNE = BARS.flatMap((b, i) => b.map(([s, m, long]) => [i * 16 + s - 1, m, long])), ROUND = BARS.length * 16;
export const ECHOES = [[.234375, .17, 1], [.46875, .075, -1]]; // seconds, loudness, side (1: right)
const TAU = Math.PI * 2, PARTS = Array.from({ length: 10 }, (_, i) => [i + 1, (i % 2 ? .22 : 1) / (i + 1) ** .87]);
const WAVE = (() => { const n = 4096, w = new Float32Array(n + 1); let top = 0; for (let i = 0; i <= n; i++) { for (const [k, a] of PARTS) w[i] += a * Math.sin(TAU * k * i / n); top = Math.max(top, Math.abs(w[i])); } return w.map((v) => v / top); })();
/** How far the pitch is from the note, in cents, `t` seconds after its start: from below, and then the vibrato. */
export const cents = (t) => -46 * Math.exp(-t / .024) + (t > .07 ? 18 * Math.sin(TAU * 5.5 * (t - .07)) * (1 - Math.exp(-(t - .07) / .055)) : 0);
/** The note `m`, held for `long` seconds and then let go, as samples. */
export function lead(m, long, rate) {
  const n = Math.round((long + .09) * rate), x = new Float32Array(n), f = 440 * 2 ** ((m - 69) / 12), c = Math.tan(Math.PI * 3200 / rate), g = 1 / (1 + Math.SQRT2 * c + c * c), b = c * c * g, a1 = 2 * (c * c - 1) * g, a2 = (1 - Math.SQRT2 * c + c * c) * g; let p = 0, step = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate; if (i % 16 === 0) step = f * 2 ** (cents(t) / 1200) / rate; const j = p * 4096, k = j | 0, v = WAVE[k] + (WAVE[k + 1] - WAVE[k]) * (j - k) + .22 * Math.sin(TAU * p + .85 * Math.sin(2 * TAU * p)); p += step; if (p >= 1) p -= 1;
    const y = b * (v + 2 * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y;
    const e = (t < .011 ? t / .011 : .58 + .42 * Math.exp(-(t - .011) / .1)) * (t < long ? 1 : Math.exp(-(t - long) / .013)) * Math.min(1, (n - i) / (.01 * rate)); x[i] = Math.tanh(1.1 * y * e) / Math.tanh(1.1);
  } return x;
}
