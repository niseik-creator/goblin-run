// The tune under his feet while the totem pole plays: one note a step, one step an eighth, four bars written against the bass in beat808.js.
// Every eighth has its own note, so wherever he starts, stops or jumps he comes in where the tune has got to, and it always fits.
/** Thirty-two eighths, question and answer in leaps of an octave: up from F, an answer from C, the question again over Db, and over Eb to the top. [note, how hard]. No Gb anywhere, and neither F nor Eb where the bass passes over its E. */
export const TUNE = [
  [65, .9], [77, .75], [65, .9], [77, .75], [80, 1], [77, .85], [75, .85], [72, .8],
  [72, .9], [84, .75], [72, .9], [84, .75], [82, 1], [80, .85], [79, .85], [72, .8],
  [68, .9], [80, .75], [68, .9], [80, .75], [85, 1], [80, .85], [77, .85], [75, .8],
  [70, .9], [82, .75], [75, .9], [87, .8], [91, 1], [87, .9], [84, .85], [82, .8],
];
/** The place in the tune of the eighth `k` of the beat. */
export const place = (k) => ((k % TUNE.length) + TUNE.length) % TUNE.length;

/** One note of a small bright synthesizer as samples, left and right: two pulse waves a hair apart, a filter that closes at once, and a soft sine below for warmth. */
export function pluck(m, rate) {
  const f = 440 * 2 ** ((m - 69) / 12), n = Math.round(rate * .5), out = [new Float32Array(n), new Float32Array(n)]; let top = 0;
  const step = (p, d) => (p < d ? (p /= d, p + p - p * p - 1) : p > 1 - d ? (p = (p - 1) / d, p * p + p + p + 1) : 0); // rounds the corners of the wave, so that nothing whistles
  [-7, 6].forEach((cents, v) => {
    const d = f * 2 ** (cents / 1200) / rate, wide = .32; let p = .2 + v * .37, a = 0, b = 0;
    for (let i = 0; i < n; i++) { const t = i / rate, q = (p + 1 - wide) % 1, x = (p < wide ? 1 : -1) + 1 - 2 * wide + step(p, d) - step(q, d), c = 1 - Math.exp(-2 * Math.PI * (1100 + 4200 * Math.exp(-t / .06)) / rate); a += c * (x - a); b += c * (a - b); p += d; if (p >= 1) p -= 1; out[v][i] += b * .75; out[1 - v][i] += b * .4; }
  });
  for (let i = 0; i < n; i++) { const t = i / rate, low = .45 * Math.sin(2 * Math.PI * f * t), e = Math.min(1, t / .003) * Math.exp(-t / .13) * Math.min(1, (n - i) / (rate * .05)); for (const o of out) { o[i] = (o[i] + low) * e; top = Math.max(top, Math.abs(o[i])); } }
  for (const o of out) for (let i = 0; i < n; i++) o[i] /= top; return out;
}
