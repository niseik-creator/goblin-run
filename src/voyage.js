// The sound of the journey between two worlds: a background of its own, a swoop as one flies in, something that goes round the head with the loop, and a chord when the light opens.
// It is a music box of stars: a harp and bells of glass. Everything is ordered ahead of time on the clock of the sound, so that it plays on while the page is busy building a world, and nothing of it is kept in memory.
// The music is in D minor and F major with 104 beats a minute, and so is this. The way out climbs and asks; the way home comes down and is answered.
const STEP = 60 / 104 / 4, { sin, PI, max } = Math, hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** Seconds: the loop she flies (see flight.js). */
const LOOP = { out: [.76, 2.11], home: [1.0, 2.35] };
export function voyage(ctx, to, { home = false, t = ctx.currentTime + .03, longest = 14 } = {}) {
  const all = ctx.createGain(), bus = ctx.createGain(), wet = ctx.createGain(), far = ctx.createGain(), nodes = [], way = home ? 'home' : 'out', end = t + longest; all.connect(to); bus.connect(all); far.connect(wet); // far: what the journey itself sends into the room
  { // room: two echoes that throw to each other, darker each time
    const [a, b] = [.231, .347].map((s) => { const d = ctx.createDelay(1); d.delayTime.value = s; return d; }), pan = [-.7, .7].map((v) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(all); return p; }), f = [0, 1].map(() => { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 3200; return q; }), g = [0, 1].map(() => { const q = ctx.createGain(); q.gain.value = .56; return q; });
    wet.connect(a); a.connect(f[0]).connect(g[0]).connect(b); b.connect(f[1]).connect(g[1]).connect(a); f[0].connect(pan[0]); f[1].connect(pan[1]);
  }
  const osc = (type, f, on, off, det = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, on); o.detune.value = det; o.start(on); o.stop(off); nodes.push(o); return o; };
  const amp = (v, ...out) => { const g = ctx.createGain(); g.gain.value = v; for (const o of out) g.connect(o); return g; }, low = (f, q = .7, type = 'lowpass') => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }, place = (v, ...out) => { const p = ctx.createStereoPanner(); p.pan.value = v; for (const o of out) p.connect(o); return p; };
  const send = (k, dry = bus) => { const g = amp(1, dry), w = amp(k, dry === bus ? far : wet); g.connect(w); return g; };
  /** Struck: up at once and down over `len`. */
  const hit = (g, v, on, len) => { g.gain.setValueAtTime(0, on); g.gain.linearRampToValueAtTime(v, on + .006); g.gain.exponentialRampToValueAtTime(v * .001, on + len); };
  const bell = (m, on, v, len = 1.6, pan = 0, dry = bus) => { const f = hz(m), g = amp(0, place(pan, send(.5, dry))), o = osc('sine', f, on, on + len), k = osc('sine', f * 3.01, on, on + len), d = amp(0); hit(g, v, on, len); d.gain.setValueAtTime(f * 1.3, on); d.gain.exponentialRampToValueAtTime(f * .01, on + len * .35); k.connect(d).connect(o.frequency); o.connect(g); };
  const harp = (m, on, v, pan = 0, len = 1.1) => { const f = hz(m), g = amp(0, place(pan, send(.42))), q = low(f * 6), o = osc('triangle', f, on, on + len), p = osc('sine', f * 2, on, on + len * .5), h = amp(.35); hit(g, v, on, len); q.frequency.setValueAtTime(f * 7, on); q.frequency.exponentialRampToValueAtTime(f * 1.5, on + .3); o.connect(q).connect(g); p.connect(h).connect(q); };
  /** A chord that lies there. `cut`: how open it is, from the first to the last. */
  const pad = (notes, on, off, v, cut, dry = bus, rise = .5) => { const g = amp(0, send(.35, dry)), q = low(cut[0], .8); g.gain.setValueAtTime(0, on); g.gain.linearRampToValueAtTime(v, on + rise); g.gain.setValueAtTime(v, max(on + rise, off - .5)); g.gain.linearRampToValueAtTime(0, off); q.frequency.setValueAtTime(cut[0], on); q.frequency.exponentialRampToValueAtTime(cut[1], on + 2.6); q.connect(g); notes.forEach((m, i) => { for (const s of [-1, 1]) osc('sawtooth', hz(m), on, off, s * (6 + i)).connect(place(s * .55, q)); }); };
  /** Something flies by: a handful of tones that glide together, no hiss. */
  const swoop = (on, len, a, b, v, pans, peak = .45, type = 'triangle') => { const g = amp(0), p = place(pans[0], send(.6)), q = low(a * 2, 1.4, 'bandpass'); p.pan.setValueAtTime(pans[0], on); p.pan.linearRampToValueAtTime(pans[1], on + len); g.gain.setValueAtTime(.0001, on); g.gain.exponentialRampToValueAtTime(v, on + len * peak); g.gain.exponentialRampToValueAtTime(.0001, on + len); q.frequency.setValueAtTime(a * 2, on); q.frequency.exponentialRampToValueAtTime(b * 2, on + len); q.connect(g).connect(p); for (const k of [1, 1.006, 1.498, 2.01, 2.99]) { const o = osc(type, a * k, on, on + len); o.frequency.exponentialRampToValueAtTime(b * k, on + len); o.connect(q); } };
  /** Goes once round the head while she flies her loop: up on the far side of it, and down again. */
  const round = (make) => { const [a, b] = LOOP[way]; make(t + a, b - a, (k) => sin(k * 2 * PI) * (home ? 1 : -1) * .9); };
  // Two bars of chords that go round until one is there: [notes, low note]
  const WAY = home ? [[[58, 62, 65, 69], 34], [[60, 64, 67, 72], 36]] : [[[62, 65, 69, 72], 38], [[65, 69, 72, 76], 41], [[58, 65, 69, 74], 34], [[60, 67, 72, 76], 36]], BAR = STEP * (home ? 10 : 8), chordAt = (s) => WAY[Math.floor(s / BAR) % WAY.length];

  for (let s = 0, i = 0; t + s < end; s += BAR, i++) { const [n, b] = WAY[i % WAY.length]; pad(n, t + s, t + s + BAR + .5, .030, home ? [1500, 800] : [500, 2200], bus, .3); const g = amp(0, bus); g.gain.setValueAtTime(0, t + s); g.gain.linearRampToValueAtTime(.16, t + s + .1); g.gain.linearRampToValueAtTime(0, t + s + BAR + .05); osc('sine', hz(b + 12), t + s, t + s + BAR + .1).connect(g); }
  for (let k = 0; t + k * STEP < end; k++) { const [n] = chordAt(k * STEP), i = k % 8, j = home ? 7 - i : i; harp(n[j % 4] + 12 * (j >> 2), t + k * STEP, .10 * (k % 4 ? .7 : 1), sin(k * .8) * .6); if (k % 4 === 2) bell(n[(k >> 2) % 4] + 24, t + k * STEP, .022, 1.2, -sin(k * .8) * .7); }
  swoop(t, .95, home ? 520 : 150, home ? 180 : 620, .26, [-.4, .3]);
  round((a, len, pan) => { const S = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 91]; for (let i = 0; i < 25; i++) { const k = i / 24, j = 12 - Math.abs(i - 12); harp(S[home ? 12 - j : j] + 12, a + k * len, .075, pan(k), .8); } swoop(a, len * .5, 330, 880, .10, [0, home ? .9 : -.9], .7); swoop(a + len * .5, len * .55, 880, 300, .10, [home ? -.9 : .9, 0], .3); });
  let there = false; const stop = (on) => { for (const n of nodes.splice(0)) n.stop(on); };
  return {
    /** The light opens on the new world: what was going on fades, and the last chord rings out into it. */
    land(on = ctx.currentTime) {
      if (there) return; there = true; stop(on + 1.9); bus.gain.setValueAtTime(1, on); bus.gain.linearRampToValueAtTime(0, on + .7); far.gain.setValueAtTime(1, on + .4); far.gain.linearRampToValueAtTime(0, on + 1.8); const out = amp(1, all), F = [65, 69, 72, 77], up = (n, gap, v, f) => n.forEach((m, i) => f(m, on + i * gap, v, i));
      pad(home ? F : [65, 69, 72, 79], on, on + 2.2, .034, [900, 4200], out, .25); up(home ? [77, 81, 84, 89] : [77, 79, 81, 84, 89, 91], .06, .055, (m, a, v, i) => bell(m + 12, a, v, 2.2, i * .24 - .6, out));
      if (home) up([72, 77, 81, 84], STEP, .07, (m, a, v, i) => bell(m, a + .30, v * (i === 3 ? 1.3 : 1), i === 3 ? 2.4 : .9, 0, out)); // home again: a little call of four notes
      const g = amp(0, out), o = osc('sine', 87.3, on, on + 1.4); hit(g, .26, on, 1.3); o.frequency.exponentialRampToValueAtTime(43.65, on + .5); o.connect(g); setTimeout(() => all.disconnect(), 6500);
    },
    /** At once, when the journey is broken off. */
    cut() { const n = ctx.currentTime; all.gain.setTargetAtTime(0, n, .05); stop(n + .4); setTimeout(() => all.disconnect(), 500); },
  };
}
