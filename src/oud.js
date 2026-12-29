// The tune under his feet while the totem pole plays: an Egyptian one, in the spirit of the electro of the eighties, on a plucked lute.
/** F Phrygian: F Gb Ab Bb C Db Eb. The half steps F-Gb and C-Db give the colour, and F, C, Ab and Eb are the notes of the bass. */
export const MODE = [5, 6, 8, 10, 0, 1, 3];
/** One note on every eighth, four bars. A bar begins on F or C, and in the middle, where the bass has its C, lies a note that rests.
 *  1: it winds out from F; 2: it climbs to C; 3: it turns round C and touches the top; 4: down again and home.
 *  `^`: a quick stroke from the note above first. `65+66`: a second, soft note a sixteenth later. */
export const TUNE = `
  65^ 66 68 65  68 66 65+66 63
  65^ 66 68 70  72^ 73 72+70 68
  72^ 73 75 72  77 75 73+72 70
  72^ 70 68 65  68 66 65^ 60
`.trim().split(/\s+/).map((w) => ({ m: parseInt(w, 10), grace: w.endsWith('^'), more: w.includes('+') ? +w.split('+')[1] : 0 }));
/** Which note is next: the first one after the `last` that has the place in the bar of the eighth `k`. So the stress always falls with the beat, and after a jump or a short rest
 *  the tune goes on in the next bar. After a longer rest `last` is -1, and it begins again. */
export const next = (last, k) => { const n = last + 1; return (n + ((k - n) % 8 + 8) % 8) % TUNE.length; };

/** One pluck of the note `m` as samples: two strings a hair apart, struck near the end, over a small wooden body. */
export function pluck(m, rate) {
  const f = 440 * 2 ** ((m - 69) / 12), n = Math.round(rate * .62), out = new Float32Array(n), tau = Math.PI * 2; let top = 0;
  for (const [cents, loud] of [[-2.5, 1], [3.5, .8]]) for (let k = 1; k < 26 && k * f < 7000; k++) {
    const w = tau * f * 2 ** (cents / 1200) * k * Math.sqrt(1 + .00012 * k * k) / rate, body = 1 + .7 * Math.exp(-(((k * f - 420) / 160) ** 2)) + .5 * Math.exp(-(((k * f - 1050) / 350) ** 2));
    const a = loud * Math.abs(Math.sin(Math.PI * k * .17)) / k ** .85 * body, fall = Math.exp(-(5.0 + 1.1 * k ** 1.25) / rate), c = 2 * Math.cos(w); let y1 = 0, y2 = -Math.sin(w), e = a; // a sine by recursion
    for (let i = 0; i < n; i++) { out[i] += y1 * e; e *= fall; const y = c * y1 - y2; y2 = y1; y1 = y; }
  }
  for (let i = 0, soft = rate * .0012, end = rate * .06; i < n; i++) { out[i] *= Math.min(1, i / soft) * Math.min(1, (n - i) / end); top = Math.max(top, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] /= top; return out;
}
