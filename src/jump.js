// The jump while the totem pole plays: a laser far out in space. A short, soft, deep body; a laser that falls on to its note, with small glass bells that burst in the same moment; and an echo in time with the beat,
// which goes from side to side and drifts away, duller every time. Everything is computed.
import { whole } from './stab.js';
import { BPM } from './beat808.js';

/** The tune of the jumps, an Egyptian one in small winding steps like that of the feet: which note of the hand comes next, counted upwards from its lowest. Eight and eight, the last one at home. */
export const HOPS = [0, 1, 2, 1, 0, 2, 3, 2, 4, 3, 2, 3, 2, 1, 0, 0];
/** The notes by the bass: the same hand, over F and while there is no bass, and over Eb. All of F Hijaz. */
export const HANDS = { F: [53, 54, 57, 58, 60], Ebm: [51, 53, 54, 58, 61] };
const CHORD = { F: [5, 9, 0], Ebm: [3, 6, 10] };
/** The second jump in the air takes the next note of the tune, always above the last one. */
export const above = (m, last) => { while (m <= last) m += 12; return m; };
/** How long the body and the laser with its bells are, in seconds, for a jump and a double jump. The echo is made while it plays, see src/audio.js. */
export const BODY = [.4, .5], MAGIC = [.8, .95];
/** The echo: [seconds, how loud, side from -1 to 1, what it still lets through in Hz], a dotted eighth apart. Nothing at all goes above TOP. */
const S8 = 60 / BPM / 4; export const TOP = 4200, AWAY = [[.60, -.7, 2300], [.40, .7, 1600], [.26, -.8, 1100], [.16, .8, 760], [.09, -.8, 520]].map(([v, side, cut], k) => [(k + 1) * 1.5 * S8, v, side, cut]);
/** All sounds there can be: [hand, note, double]. */
export const every = () => { const out = new Map(), put = (...q) => out.set(q.join(' '), q), hands = Object.keys(HANDS); for (const h of hands) for (const m of HANDS[h]) put(h, m, false); HOPS.forEach((a, i) => { for (const h of hands) for (const k of hands) put(k, above(HANDS[k][HOPS[(i + 1) % HOPS.length]], HANDS[h][a]), true); }); return [...out.values()]; };

const TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** The sound for the note `m`: the body, and the laser with the bells, which are notes of the chord. In small bites, for the time before anyone needs it. */
export function* zapping(hand, m, twice, rate) {
  const n = Math.round(BODY[+twice] * rate), low = new Float32Array(n), f0 = hz(m - 12);
  { // It swells in within 18 ms, stays on its note, shuts and sinks a little
    let p = 0, q = 0, q2 = 0, a1 = 0, b1 = 0, a2 = 0; const len = n / rate; for (let i = 0; i < n; i++) { if (i % 8192 === 8191) yield; const t = i / rate, u = t / len, d = f0 * 2 ** ((5 * Math.exp(-t / .045) - 4 * Math.max(0, (u - .55) / .45) ** 1.6 - (twice ? 5 * Math.exp(-t / .1) : 0)) / 12) / rate, blep = (v) => (v < d ? (v / d) * 2 - (v / d) ** 2 - 1 : v > 1 - d ? ((v - 1) / d) ** 2 + 2 * (v - 1) / d + 1 : 0);
      p = (p + d) % 1; q = (q + d * 1.005) % 1; q2 = (q2 + d * .995) % 1; const g = 2 * Math.sin(Math.PI * (160 + (twice ? 1300 : 1000) * Math.exp(-t / .26)) / rate), saws = q + q2 - 1 - .5 * (blep(q) + blep(q2)); b1 += g * (saws - a1 - .8 * b1); a1 += g * b1; a2 += g * (a1 - a2);
      low[i] = (.55 * a2 + .6 * Math.sin(TAU * p)) * .5 * (1 - Math.cos(Math.PI * Math.min(1, t / .018))) * (.75 + .25 * Math.exp(-t / .15)) * (1 - Math.max(0, (u - .25) / .75) ** 1.2) * Math.min(1, (n - 1 - i) / (.05 * rate)); } }
  yield; const k = Math.round(MAGIC[+twice] * rate), x = new Float32Array(k), f = hz(m + 12);
  { let p = 0; const len = twice ? .42 : .32; for (let i = 0; i < len * rate; i++) { const t = i / rate; p += f * 2 ** (((twice ? 31 : 24) * Math.exp(-t / (twice ? .085 : .065)) + .22 * Math.sin(TAU * 6 * t) * Math.min(1, t / .25)) / 12) / rate; x[i] = Math.min(1, t / .012) * (1 - t / len) ** 1.3 * (Math.sin(TAU * p + .9 * Math.exp(-t / .1) * Math.sin(2 * TAU * p)) + .25 * Math.sin(TAU * p * 1.004)) * .8; } }
  yield; const chord = [...CHORD[hand], m], up = []; /* the first bell is always the note itself */ for (let q = m + 12; up.length < 6; q++) if (chord.some((c) => (q - c) % 12 === 0)) up.push(q);
  // The burst, all in the blow itself; and stardust after it, softer and softer
  const bells = [[0, up[0], .55, 1], [.018, up[2], .38, 1], [.036, up[4], .22, .5], ...(twice ? [[.06, up[5], .18, .4], [S8, up[3], .30, .6]] : [])]; let seed = m * 97 + twice; const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647; for (let j = 0; j < (twice ? 9 : 6); j++) { const at = j < 3 ? .014 * j + .01 : .08 + rnd() * .4; bells.push([at, up[2 + Math.floor(rnd() * 4)], .10 * (1 - at), .1]); }
  for (const [at, note, v, glass] of bells) { const w = TAU * hz(note) / rate, o = Math.round(at * rate); for (let i = 0; o + i < k; i++) { const t = i / rate; x[o + i] += v * Math.min(1, t / .003) * Math.exp(-t / .2) * (Math.sin(w * i + 1.1 * glass * Math.exp(-t / .07) * Math.sin(w * 3.01 * i)) + .3 * glass * Math.exp(-t / .1) * Math.sin(w * 2.003 * i)); } yield; }
  const fade = .15 * rate; for (let i = 0; i < k; i++) x[i] *= Math.min(1, (k - 1 - i) / fade); return [low, x];
}
export const zap = (hand, m, twice, rate) => whole(zapping(hand, m, twice, rate));
