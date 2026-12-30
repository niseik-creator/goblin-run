// Handclaps as the drum machines of the eighties had them: what the blue and the red berry of the totem pole play while its beat runs, in place of their drops and drums. Quick, tight groups, always alike and exactly on
// the grid. Everything is made here, without any recording. The black and the green berry keep their own rhythms.
import { whole } from './stab.js';

/** The kinds of claps: a quick one with a short tail; the accent, with a little room behind it; and the short one for a roll. */
const QUICK = 0, ACCENT = 1, ROLL = 2; export const KINDS = 3;
const both = (bars) => bars.flatMap((bar, b) => bar.map(([s, kind, v]) => [b * 16 + s - 1, kind, v])), q = (s, v = .85) => [s, QUICK, v], A = (s) => [s, ACCENT, .72], r = (s, v) => [s, ROLL, v], call = [A(5), q(7), q(8), A(13), q(15), q(16)];
/** Per berry of src/berries.json: [sixteenth of two bars from 0, kind, how hard]. Blue: clap, clap-clap. Red: the run that grows to the end of the second bar, its last two steps in halves. The accents fall on the clap of the beat, which adds to them. */
export const CLAPS = {
  2: both([call, call]),
  6: both([[A(5), A(13), q(15), q(16)], [A(5), q(9, .5), q(10, .58), q(11, .66), q(12, .74), A(13), q(14, .82), r(15, .84), r(15.5, .88), r(16, .94), r(16.5, 1)]]),
};
const noise = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; };
/** Lets through what lies around `f`. */
function around(x, f, sharp, rate) {
  const w = 2 * Math.PI * f / rate, a = Math.sin(w) / (2 * sharp), b1 = -2 * Math.cos(w) / (1 + a), b2 = (1 - a) / (1 + a), g = a / (1 + a); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x.map((v) => { const y = g * (v - x2) - b1 * y1 - b2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; });
}
const GAP = .0105;
/** One clap, left and right: white noise round 1.1 kHz, four strokes 10.5 ms apart (two in a roll), the last with the tail. Its highest point is 1. `who`: other hands, the same sound. */
export const clap = (kind, rate, who = 0) => whole(clapped(kind, rate, who));
function* clapped(kind, rate, who) {
  const last = (kind === ROLL ? 1 : 3) * GAP, tail = [.020, .065, .012][kind], amount = kind === ACCENT ? .30 : .34, n = Math.round([.14, .45, .075][kind] * rate);
  const out = []; for (const ear of [0, 1]) {
    const same = noise(1982 + who), own = noise(31 + ear + who), x = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / rate, h = Math.floor(t / GAP), e = t < last ? (.7 + .1 * h) * Math.exp(-(t - h * GAP) / .003) : Math.exp(-(t - last) / .0085) + amount * Math.exp(-(t - last) / tail); x[i] = (.85 * same() + .4 * own()) * e; }
    yield;
    const high = around(x, 2300, 1, rate), y = around(x, 1100, 2, rate).map((v, i) => v + .30 * high[i]), wet = y.slice();
    if (kind === ACCENT) for (const [ms, g] of ear ? [[19, .22], [37, .17], [61, .12], [89, .08]] : [[17, .22], [41, .17], [57, .12], [97, .08]]) { const d = Math.round(ms * rate / 1000); for (let i = d; i < n; i++) wet[i] += y[i - d] * g; }
    out.push(wet.map((v, i) => v * Math.min(1, (n - i) / (.012 * rate)))); yield;
  }
  const top = Math.max(...out.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0))); return out.map((x) => x.map((v) => v / top));
}
/** The two bars of berry `i` as a loop, left and right; `S`: the length of a sixteenth in seconds. What rings on over the end is heard at the beginning. */
export const claps = (i, S, rate) => whole(clapping(i, S, rate));
/** In small bites, for the time before anyone needs them. */
export function* clapping(i, S, rate) {
  const n = Math.round(32 * S * rate), out = [new Float32Array(n), new Float32Array(n)], sound = []; for (let k = 0; k < KINDS; k++) { sound.push(yield* clapped(k, rate, i === 2 ? 0 : 500)); yield; } // the two are not the same hands, so where both clap at once it does not get twice as loud
  for (const [s, k, v] of CLAPS[i]) { const at = Math.round(s * S * rate); for (const ear of [0, 1]) sound[k][ear].forEach((y, j) => { out[ear][(at + j) % n] += y * v; }); } return out;
}
