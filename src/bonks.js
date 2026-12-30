// What the floating sweets say when they are bonked (see floaters.js): made here from plain tones, no recordings. Every one of the four hits of a chain lies a note of the chord higher.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** For tests: what sounded last. */
export const said = { count: 0, kind: '', n: 0, notes: [], chord: '', t: 0 };

/** `chordal`: the pitch classes of the present chord. `t`: when. `to`: where the sound goes. */
export function bonk(ctx, to, kind, n, t, chordal, chord) {
  const up = (from) => { const out = []; for (let m = from; out.length < 10; m++) if (chordal.includes(m % 12)) out.push(m); return out; };
  const tone = (at, f, dur, vol, { type = 'sine', attack = .004, glide = null, to: end = to } = {}) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(glide ? f * glide[0][1] : f, at); glide?.slice(1).forEach(([d, k]) => o.frequency.exponentialRampToValueAtTime(f * k, at + d)); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(.0004, at + dur); o.connect(g).connect(end); o.start(at); o.stop(at + dur + .02); };
  let notes;
  if (kind === 'puffer') { // bwoomp: a round belly tone that swells up from below, and a breath
    const m = up(48)[n]; notes = [m]; const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = 4; l.frequency.setValueAtTime(240, t); l.frequency.exponentialRampToValueAtTime(1500, t + .11); l.frequency.exponentialRampToValueAtTime(320, t + .5); l.connect(to);
    const glide = [[0, .5], [.09, 1.09], [.15, .98], [.21, 1]]; tone(t, hz(m), .62, .30, { type: 'triangle', attack: .012, glide }); tone(t, hz(m), .5, .13, { type: 'sawtooth', attack: .02, glide, to: l }); tone(t + .05, hz(m + 12), .34, .07, { attack: .03 });
  } else if (kind === 'moon') { // a singing bowl: the note, its octave and twelfth, two of each a hair apart so that it hums
    const m = up(60)[n + 1]; notes = [m]; for (const [k, v, d] of [[1, .15, 2.3], [2, .065, 1.7], [3, .040, 1.1], [4.02, .020, .7], [6.8, .014, .16]]) { tone(t, hz(m) * k, d, v, { attack: k > 5 ? .001 : .005 }); if (k < 4) tone(t, hz(m) * k * (1 + .0022 / k ** .5) + .7, d * .92, v * .6, { attack: .005 }); }
  } else { // bzzz-oop: a warm hum that slides up into its note, then three drops of honey, plucked. The wings go on humming for a second, hardly to be heard
    const m = up(55)[n], c = up(67), l = ctx.createBiquadFilter(), buzz = ctx.createGain(), w = ctx.createOscillator(), d = ctx.createGain(); notes = [m, c[n], c[n + 1], c[n + 2]]; l.type = 'lowpass'; l.frequency.setValueAtTime(520, t); l.frequency.linearRampToValueAtTime(1150, t + .22); l.Q.value = .8; buzz.gain.value = .72; d.gain.value = .28; w.frequency.value = 31; w.connect(d).connect(buzz.gain); l.connect(buzz).connect(to); w.start(t); w.stop(t + 1.15);
    const glide = [[0, .53], [.12, .60], [.21, 1.02], [.25, 1]]; tone(t, hz(m), .40, .30, { type: 'triangle', attack: .025, glide }); tone(t, hz(m) * 1.004, .36, .14, { type: 'sawtooth', attack: .03, glide, to: l });
    [0, 1, 2].forEach((i) => { const at = t + .25 + i * .085, f = hz(c[n + i]); tone(at, f, i === 2 ? .55 : .32, .165 + .015 * i, { type: 'triangle', attack: .003, glide: [[0, 1.018], [.04, 1]] }); tone(at, f * 2, .13, .038, { attack: .002 }); tone(at, f * 3.01, .05, .018, { attack: .001 }); });
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(hz(m - 12) * 1.02, t); o.frequency.linearRampToValueAtTime(hz(m - 12), t + .3); g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0, t + .2); g.gain.linearRampToValueAtTime(.022, t + .35); g.gain.linearRampToValueAtTime(0, t + 1.05); o.connect(g).connect(l); o.start(t); o.stop(t + 1.1);
  }
  said.count++; said.kind = kind; said.n = n; said.notes = notes; said.chord = chord; said.t = t;
}
/** The fish lets its air out: a thin little squeak that sinks to a note of the chord. */
export function squeak(ctx, to, t, chordal) {
  let m = 86; while (!chordal.includes(m % 12)) m--; const o = ctx.createOscillator(), g = ctx.createGain(), w = ctx.createOscillator(), d = ctx.createGain(), l = ctx.createBiquadFilter(), T = .78; o.type = 'triangle'; l.type = 'lowpass'; l.frequency.value = 3600;
  o.frequency.setValueAtTime(hz(m + 7), t); o.frequency.exponentialRampToValueAtTime(hz(m + 10), t + .10); o.frequency.exponentialRampToValueAtTime(hz(m), t + T); w.frequency.setValueAtTime(23, t); w.frequency.linearRampToValueAtTime(11, t + T); d.gain.value = 45; w.connect(d).connect(o.detune);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.055, t + .03); g.gain.linearRampToValueAtTime(.030, t + T * .6); g.gain.exponentialRampToValueAtTime(.0004, t + T); o.connect(l).connect(g).connect(to); o.start(t); w.start(t); o.stop(t + T + .02); w.stop(t + T + .02);
}
