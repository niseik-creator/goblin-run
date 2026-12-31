import themeUrl from './assets/theme.mp3';
import discoUrl from './assets/disco.mp3';
import magicUrl from './assets/magic.mp3';
import stepsUrl from './assets/steps.mp3';
import RHYTHMS from './berries.json';
import berriesUrl from './assets/berries.mp3';
import ballsUrl from './assets/balls.mp3';
import beatUrl from './assets/beat808.mp3';
import berries8Url from './assets/berries808.mp3';
import { BPM as BPM8, BASS, PAD, mix } from './beat808.js';
import { STRIKE, brassing, halling, voicing, whole } from './stab.js';
import { AWAY, HANDS as HOPPING, HOPS, TOP, above, every, zapping } from './jump.js';
import { CLAPS, clapping } from './claps.js';
import { bonk, squeak, said } from './bonks.js';
import { voyage } from './voyage.js';
import { ECHOES, MODE, TUNE as AIR, lead as reed } from './lead.js';

/** Music (a recording of sampled instruments, see tools/music.py), soft birdsong and classic platform-game effects. */
const rand = (a, b) => a + Math.random() * (b - a);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** The tempo of the music. He runs one step on every eighth: 208 a minute. The same number stands in tools/music.py. */
export const BPM = 104;
const E = 60 / BPM / 2, LOOP = 40 * 8 * E, SWING = .12, S8 = 60 / BPM8 / 4;   // 40 bars; every other eighth comes a little late

/** One life of the sound: iOS can take it away for good (see makeAudio). `kept`: what has been decoded, for the next one; `since`: how far the music had come. */
function makeSound(kept, since = 0) {
  let ctx = null, master, sfx, music, nature, aside, flight = null, nextBird = 0, foot = 0, streak = 0, lastGem = 0; const VOICE = .40, GROOVE = .62, STAB = .4, REED = .067, HANDS = .8, HALL = .42, ZAP = .36, LASER = .19; // the strings: as loud as the snare at most
  let muted = true; // every visit begins in silence
  const get = (url) => (kept.has(url) ? null : fetch(url, { priority: 'low' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => null)), file = get(themeUrl), URLS = [discoUrl, magicUrl, stepsUrl, berriesUrl, ballsUrl, beatUrl, berries8Url], extra = URLS.map(get), gone = new AbortController(); let singing = 0;
  const decode = (url, data) => { if (!kept.has(url)) kept.set(url, data.then((d) => d && new Promise((ok, no) => ctx.decodeAudioData(d, ok, no))).catch((e) => { kept.delete(url); throw e; })); return kept.get(url); }, open = (k) => decode(URLS[k], extra[k]).then(ready);
  // Where the sound really begins: decoders differ in how much silence they leave in front
  const ready = (buffer) => { if (!buffer) return buffer; const d = buffer.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .02) i++; return { buffer, start: Math.max(0, i / buffer.sampleRate - .004) }; };
  let tune = null, flourish = null, keys = null, drums = null, slime = null, disco = null, pole = null, wanted = 0, eight = null, drums8 = null, bye = null, settled = false, begun = 0, at = -1, lastJump = 0, wish = 0, lead = 74;

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  // The music itself: one player at a time. It is really stopped while the disco plays, and comes back at the place it would have reached
  let theme = null, playing = null;
  // What everything is in time with: the music, or the beat of the totem pole while that plays. `from`: its first eighth; `e`: the length of one; `late`: how much every other one is delayed
  const time = () => (eight ? { from: eight.from, e: S8 * 2, late: 0 } : { from: begun, e: E, late: SWING });
  function band(t, rise) {
    if (!theme || playing) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = theme; s.loop = true;
    // The file has .3 s of the loop repeated at both ends, so this window is seamless whatever the decoder pads
    const pad = theme.duration > LOOP + .62 ? .025 : 0; // some decoders leave the encoder's delay in front
    s.loopStart = .15 + pad; s.loopEnd = .15 + pad + LOOP; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + rise); s.connect(g).connect(music); s.start(t, .15 + pad + (((t - begun + .15) % LOOP) + LOOP) % LOOP); playing = { s, g, t, rise };
  }
  /** The journey between two worlds has a sound of its own (see voyage.js); the music and the birds are silent meanwhile. `flight`: { home, sound } as long as it lasts, also while there is no sound yet. */
  function lift() { const t = ctx.currentTime; aside.gain.cancelScheduledValues(t); aside.gain.setTargetAtTime(0, t, .1); flight.sound = voyage(ctx, master, { home: flight.home }); }
  /** The music comes back on the next of its bars in F, the chord the journey ends on. */
  function back() {
    const t = ctx.currentTime; if (begun && !eight && !disco) { const bar = 8 * E, now = Math.floor((t - begun) / bar); let k = 1; while (BARS[((now + k) % 40 + 40) % 40] !== 'F') k++; rest(t); begun = t - (now + k) * bar; band(t + .08, .1); }
    aside.gain.cancelScheduledValues(t); aside.gain.setValueAtTime(0, t); aside.gain.setValueAtTime(0, t + .5); aside.gain.linearRampToValueAtTime(1, t + 2.6);
  }
  function rest(t) { if (!playing) return; const { s, g, t: from, rise } = playing, v = Math.min(1, Math.max(0, (t - from) / rise)); playing = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(v, t); g.gain.linearRampToValueAtTime(0, t + .06); s.stop(t + .08); }
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -8; limit.ratio.value = 6; { // What still gets past it (it needs a moment to react) is rounded off between .8 and .89, never cut off square; anything softer passes untouched
      const half = ctx.createGain(), round = ctx.createWaveShaper(); half.gain.value = .5; round.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 1024 - 2, a = Math.abs(x); return a <= .8 ? x : Math.sign(x) * (.8 + .09 * Math.tanh((a - .8) / .09)); }); limit.connect(half).connect(round).connect(ctx.destination); }
    master = gain(muted ? 0 : .9, limit); sfx = gain(.75, master); aside = gain(1, master); music = gain(.42, aside); nature = gain(.8, aside); if (flight) lift();
    nextBird = ctx.currentTime + 5; singing = setInterval(birds, 300);
    const work = ahead(), bite = () => { if (gone.signal.aborted) return; const end = performance.now() + 3; while (performance.now() < end) if (work.next().done) { warm = 2; return; } setTimeout(bite, 20); }; setTimeout(bite, 300);
    decode(themeUrl, file).then((buffer) => {
      if (!buffer) return;
      theme = buffer; begun = ctx.currentTime - .02 - since; if (!disco && !eight && !wanted) band(ctx.currentTime + .02, .02);
    }).catch((e) => console.warn('music', e)).then(() => { settled = true; repay(); });
    open(0).then((q) => { tune = q; }).catch((e) => console.warn('disco', e)); open(1).then((q) => { flourish = q; }).catch((e) => console.warn('magic', e)); open(2).then((q) => { keys = q; repay(); }).catch((e) => console.warn('steps', e)); open(3).then((q) => { drums = q; repay(); }).catch((e) => console.warn('berries', e)); open(4).then((q) => { slime = q; }).catch((e) => console.warn('balls', e));
    open(6).then((q) => { drums8 = q; }).catch((e) => console.warn('berries808', e));
    open(5).then(async (q) => { if (q) { const { buffer: { sampleRate: R } } = q, x = await mix(q.buffer.getChannelData(0), R, q.start + .154 + PAD, () => new Promise((ok) => setTimeout(ok, 4))); q.two = ctx.createBuffer(1, x.length, R); q.two.copyToChannel(x, 0); } pole = q; if (!wanted) return; if (q) strike(wanted); else band(ctx.currentTime + .02, .02); }).catch((e) => console.warn('beat808', e));
  }

  /** Starts beat 1 or 2 of the totem pole. The usual music really stops; `hush` ends it again. Both beats run side by side from the same moment, and only one is let through:
   *  so `turn` can go from one to the other in the middle of a bar. Beat 1 is a loop of two bars, beat 2 of as many as its bass has. */
  function lane(b, when, into, out) { const s = ctx.createBufferSource(), g = gain(0, out), two = b === 2, len = (two ? 16 * BASS.length : 32) * S8; s.buffer = two ? pole.two : pole.buffer; s.loop = true; s.loopStart = two ? 0 : pole.start + .154 + PAD; s.loopEnd = s.loopStart + len; s.connect(g); s.start(when, s.loopStart + (into % len + len) % len); return { s, g: g.gain }; }
  function strike(beat) {
    if (eight || !pole) return; const t = ctx.currentTime, duck = gain(1, master), out = gain(.62, duck); rest(t); silence(t); if (disco) { disco.s.stop(t + .08); disco = null; }
    const from = ctx.currentTime + .12, lanes = [1, 2].map((b) => lane(b, from, 0, out)); lanes[beat - 1].g.value = 1;
    eight = { lanes, duck: duck.gain, bus: out, out: out.gain, from, turns: [{ beat, at: -Infinity }], way: { n: -1, half: null, on: null } };
  }
  const silence = (t) => { if (!bye) return; bye.g.setTargetAtTime(0, t, .02); for (const s of bye.s) s.stop(t + .15); bye = null; };
  function hush(t = ctx.currentTime) { damp(t); if (!eight) return; const { lanes, out } = eight; eight = null; steering(); out.setValueAtTime(.62, t); out.linearRampToValueAtTime(0, t + .12); for (const { s } of lanes) s.stop(t + .14); }
  /** The third jump: the friend cries out, and everything goes down with it like a record that is held back. The music comes in on a beat of its own, just as the cry ends in a "boink"
   *  on a note that belongs both to the pole's scale and to the chord the music is on by then. */
  function farewell() {
    const t = ctx.currentTime, { lanes, bus, out } = eight, len = 1.15; eight = null; damp(t); steering(); const low = ctx.createBiquadFilter(), g = gain(1, master); low.type = 'lowpass'; low.Q.value = .8; low.frequency.setValueAtTime(9000, t); low.frequency.exponentialRampToValueAtTime(160, t + len); bus.disconnect(); bus.connect(low).connect(g);
    out.setValueAtTime(.62, t); out.setValueAtTime(.62, t + .25); out.linearRampToValueAtTime(0, t + len); for (const { s } of lanes) { s.playbackRate.setValueAtTime(1, t); s.playbackRate.exponentialRampToValueAtTime(.22, t + len); s.stop(t + len + .02); }
    // The first beat of the music that comes after it, and its chord
    const beat = 2 * E, on = begun ? begun + Math.ceil((t + len + .02 - begun) / beat) * beat : t + len + .1, name = BARS[(Math.floor((on + .05 - begun) / (8 * E)) % 40 + 40) % 40], last = [65, 72, 67, 70, 60].find((m) => TRIAD[name].includes(m % 12)), nodes = [];
    // "wuAAooooo": up from Ab to C, then down over an octave and a half; it shakes, and more slowly the further it falls
    const P = [], M = [], end = on - t - .16; for (let k = 0; k <= 48; k++) { const x = k / 48, a = x * end, up = Math.min(1, a / .16), fall = Math.max(0, (a - .20) / (end - .20)); P.push([a, 60 + 12 * Math.sin(up * Math.PI / 2) - 21 * fall ** 1.25 + (.25 + 1.5 * fall) * Math.sin(6.283 * (7.5 * a - 2.4 * a * a))]); }
    M.push([0, 300, 700], [.13, 820, 1350], [end * .35, 760, 1200], [end * .7, 520, 950], [end, 330, 700]); nodes.push(...voice(t + .004, end, P, M, VOICE, { to: g, bright: 2600, held: .88 }));
    [[0, last - 5, 1], [.075, last + 2, .85]].forEach(([a, m, v]) => nodes.push(note({ t: on - .15 + a, f0: hz(m - 9), f1: hz(m + 3), dur: .07, vol: .26 * v, type: 'sine', bright: 5000, to: g }))); // blub-blub
    nodes.push(note({ t: on, f0: hz(last), dur: .42, hold: .05, vol: .20, type: 'triangle', bright: 1800, to: g }));
    bye = { g: g.gain, s: [...lanes.map((l) => l.s), ...nodes], t, on, last, chord: name }; if (!disco) band(on - .02, .16);
  }
  /** Everything at the pole that has to be computed, from the moment there is sound, in bites of a few milliseconds with room for a picture in between: so nothing is left to do when he jumps or hops. What is needed first comes first. */
  let warm = 0; // 1: the second jump is ready; 2: all of it
  function* ahead() {
    yield* chording(STRIKE[3]); if (!halls) yield* rooming(); reeding(); warm = 1; for (const [, m, long] of AIR) { note8(m, long); yield; } for (const i in CLAPS) yield* clapped8(+i);
    yield* chording(STRIKE[5]); spacing(); yield; for (const q of every()) yield* zapped(...q); for (const c in TRIAD) if (!['Fm', 'Ebm'].includes(c)) yield* chording(voicing(TRIAD[c], 77)); // the last ones: the orchestra without the pole
  }
  /** The other beat. The stab sounds at once, the moment he lands on the friend; the beat itself changes on the next sixteenth, and its place in the bar goes on. A change that has not come yet is taken back first. */
  function turn(beat) {
    const t = ctx.currentTime, { turns, lanes, from } = eight; if (turns.at(-1).at > t + .02) { const { beat: was } = turns.pop(), now = turns.at(-1).beat; if (was === 2) damp(t); for (const b of [was, now]) { const { g } = lanes[b - 1]; g.cancelScheduledValues(t); g.setValueAtTime(b === now ? 1 : 0, t); } }
    const now = turns.at(-1).beat; if (now === beat) return steering(); if (beat === 2 && !muted) { blow(STRIKE[BASS[0][0][1] % 12], t); opened = t; } // the chord of the bass that comes in
    const at = from + Math.max(0, Math.ceil((t + .03 - from) / S8)) * S8;
    if (beat === 2) { const bar = 16 * S8, one = from + Math.floor((at - from) / bar + 1e-6) * bar; lanes[1].s.stop(); lanes[1] = lane(2, at - .012, at - .012 - one, eight.bus); eight.one = one; } // whenever it comes in, that bar is its first
    for (const b of [now, beat]) { const { g } = lanes[b - 1]; g.setValueAtTime(b === now ? 1 : 0, at - .008); g.linearRampToValueAtTime(b === now ? 0 : 1, at - .002); } turns.push({ beat, at }); steering();
  }
  /** Which beat there is at the time t; 0: none. */
  const heard = (t) => (eight ? eight.turns.findLast((q) => q.at <= t).beat : 0);

  /** A clean note. Square and triangle waves go through a low-pass, which keeps them round instead of harsh. */
  function note({ t = ctx.currentTime, f0, f1 = f0, dur = .15, vol = .2, type = 'square', bright = 3200, hold = 0, to = sfx, attack = .004, pan = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = type; f.type = 'lowpass'; f.frequency.value = bright;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); if (hold) g.gain.setValueAtTime(vol, t + attack + hold); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(dur, attack + hold + .02));
    let out = g; if (pan && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = pan; g.connect(out); }
    o.connect(f).connect(g); out.connect(to); o.start(t); o.stop(t + Math.max(dur, attack + hold) + .05); return o;
  }
  function birds() {
    const t = ctx.currentTime; if (ctx.state !== 'running' || t < nextBird) return;
    const o = { to: nature, type: 'sine', bright: 9000, attack: .012, pan: rand(-.7, .7) }, v = rand(.025, .045), base = rand(2300, 3600);
    if (Math.random() < .5) for (let i = 0, n = rand(2, 5); i < n; i++) note({ ...o, t: t + i * .13, f0: base, f1: base * 1.3, dur: .09, vol: v });
    else [1, 1.25, 1.12].forEach((k, i) => note({ ...o, t: t + i * .17, f0: base * k, f1: base * k * .94, dur: .14, vol: v }));
    nextBird = t + rand(6, 14);
  }

  // Every jump plays the next note of a little tune made from the theme. The note bends to the chord the music is on, so it always fits
  const LEADS = [69, 70, 71, 72, 74, 76, 77, 79, 81, 82, 83, 84], TUNE = [74, 69, 74, 77, 76, 74, 72, 76, 79, 76, 81, 79, 77, 76, 72, 74];
  const TRIAD = { Dm: [2, 5, 9], C: [0, 4, 7], F: [5, 9, 0], Am: [9, 0, 4], Bb: [10, 2, 5], G: [7, 11, 2], Fm: [5, 8, 0], Ebm: [3, 6, 10] }, VERSE = ['Dm', 'Am', 'C', 'G', 'Dm', 'F', 'Am', 'Dm'], REFRAIN = ['F', 'C', 'Dm', 'Am', 'Bb', 'F', 'C', 'Dm'], BARS = [...VERSE, ...VERSE, ...REFRAIN, ...VERSE, ...REFRAIN];
  // The totem pole plays in F Hijaz, and so does everything else meanwhile
  const chord = () => (eight ? 'F' : BARS[(Math.floor((ctx.currentTime + .05 - begun) / (8 * E)) % 40 + 40) % 40]);
  function nextNote() {
    const t = ctx.currentTime; at = t - lastJump > 9 ? 0 : (at + 1) % TUNE.length; lastJump = t; const goal = TUNE[at], up = goal - wish, fits = begun || eight ? LEADS.filter((m) => TRIAD[chord()].includes(m % 12)) : LEADS;
    // Nearest note of the chord, but never the same one twice in a row, and rather in the direction of the tune
    const cost = (m) => Math.abs(m - goal) + (m === lead ? 5 : 0) + ((m - lead) * up < 0 ? 1.5 : 0); wish = goal; return lead = fits.reduce((a, m) => cost(m) < cost(a) ? m : a);
  }
  /** While the totem pole plays a jump is an electric one (src/jump.js), with a tune of its own that goes with the bass. The second jump in the air takes the next note, above the first. */
  const zaps = new Map(); let hopping = -1, leapt = 0, far = null, deep = null;
  function* zapped(hand, m, twice) { const id = `${hand} ${m} ${twice}`; if (zaps.has(id)) return; const two = yield* zapping(hand, m, twice, ctx.sampleRate); zaps.set(id, two.map((x) => { const b = ctx.createBuffer(1, x.length, ctx.sampleRate); b.copyToChannel(x, 0); return b; })); }
  /** The space round it: what is too sharp at the top is taken off, and then the echo and a thin hall. All of it stands ready from the beginning. */
  function spacing() {
    if (far) return; const out = gain(1, sfx), low = (f, to) => { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = -3; q.frequency.value = f; q.connect(to); return q; }, into = low(TOP, out), c = ctx.createConvolver(); c.normalize = false; c.buffer = halls[0].c.buffer; c.connect(gain(.2, low(1800, out))); into.connect(c);
    for (const [t, v, side, cut] of AWAY) { const d = ctx.createDelay(2), p = ctx.createStereoPanner(); d.delayTime.value = t; p.pan.value = side; into.connect(d).connect(low(cut, gain(v, p))); p.connect(out); } far = { into, out: out.gain };
  }
  function electric(twice) {
    if (!halls) whole(rooming()); spacing(); const t = ctx.currentTime, hand = over(t + .1); hopping = t - lastJump > 9 ? 0 : (hopping + 1) % HOPS.length; lastJump = t; let m = HOPPING[hand][HOPS[hopping]]; if (twice) m = above(m, leapt); leapt = lead = m;
    whole(zapped(hand, m, twice)); const [low, high] = zaps.get(`${hand} ${m} ${twice}`), play = (b, to) => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(to); s.start(t); };
    if (deep && t < deep.end) { deep.g.setValueAtTime(ZAP, t); deep.g.linearRampToValueAtTime(0, t + .05); } const g = gain(ZAP, sfx); deep = { g: g.gain, end: t + low.duration }; far.out.cancelScheduledValues(t); far.out.setTargetAtTime(1, t, .003); play(low, g); play(high, gain(LASER, far.into)); // the new body takes the place of the old one
  }
  // In the grey world every footstep is the next note of a long tune: 64 steps, eight lines of eight. Each floor has its own tune and its own
  // instrument (tools/steps.py), and goes on where it stopped when he comes back. 0-9, a, b: the scale upwards from D
  const SCALE = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81], KEYS = [62, 65, 68, 71, 74, 77, 80];
  const TUNES = {
    grey: { row: 0, vol: .50, line: '02420246 45420120 24645797 68754210 46797a97 57645342 02464202 13024210' }, // kalimba: a quiet walk
    wood: { row: 1, vol: .72, line: '04274749 7a974740 26496b96 75421240 49b97974 8a864681 27495274 64213420' }, // marimba: hops and skips
    meadow: { row: 2, vol: .60, line: '02479b97 42024679 8ab86431 3579a975 2469b964 1368a863 0479ba97 64213047' }, // harp: long waves
    wool: { row: 3, vol: .46, line: '45764567 98767542 45689a98 67564320 79ba9876 89786754 23456476 54321201' }, // ocarina: sings step by step
    choc: { row: 4, vol: .66, line: '04034042 05246420 26062462 13164310 47457424 36536531 04274642 57421030' }, // bassoon: an old friend with big shoes
  };
  for (const k in TUNES) { const T = TUNES[k]; T.goals = [...T.line.replaceAll(' ', '')].map((c) => SCALE[parseInt(c, 12)]); T.at = -1; T.last = T.wish = 0; }
  let sung = null, late = 0; const layers = new Set();
  /** Where the music is, counted in steps: whole numbers on the eighths as they are played, swing included. */
  // The clock of the sound goes in jumps of up to 40 ms on some phones. Between them this one goes on evenly, so that his feet do too
  let even = 0, seen = 0;
  const clock = () => { const c = ctx.currentTime, p = performance.now() / 1000, d = p - seen, e = even + d, off = c - e; seen = p; return even = d > .25 || Math.abs(off) > .12 ? c : e + off * (1 - Math.exp(-d * 2)); };
  const stride = (t) => { const T = time(), W = T.late, e = (t - T.from) / T.e, bar = Math.floor(e / 2) * 2, q = e - bar; return bar + (q < 1 + W ? q / (1 + W) : 1 + (q - 1 - W) / (1 - W)); };
  /** The moment for the sound of a step: his boot lands a hair early, and the sound waits for the beat. */
  function onBeat(wait = .05) { const t = ctx.currentTime; if (!begun && !eight) return t; const T = time(), k = Math.round(stride(t)), at = T.from + (k + (k % 2 ? T.late : 0)) * T.e; const when = at > t && at < t + wait ? at : t; late = when - at; return when; }
  /** The next note of this floor. It bends to the music like the notes of the jumps; every other step may also pass between the notes of the chord, where that does not rub. */
  function stepNote(name) {
    const T = TUNES[name], goal = T.goals[T.at = (T.at + 1) % 64], c = begun ? TRIAD[chord()] : null, apart = (a, b) => Math.min((a - b + 12) % 12, (b - a + 12) % 12);
    const ok = (m) => m !== T.last && (!c || c.includes(m % 12) || (T.at % 2 === 1 && [0, 2, 4, 5, 7, 9].includes(m % 12) && c.every((k) => apart(k, m % 12) > 1))), cost = (m) => Math.abs(m - goal) + ((m - T.last) * (goal - T.wish) < 0 ? 1.5 : 0);
    const m = [...SCALE, 70].filter(ok).reduce((a, q) => cost(q) < cost(a) ? q : a); T.last = m; T.wish = goal; sung = { floor: name, at: T.at, m, chord: c ? chord() : '', chordal: !c || c.includes(m % 12) }; return m;
  }
  function pluck(name, run, t) {
    const T = TUNES[name], m = stepNote(name), k = KEYS.reduce((a, q, i) => Math.abs(q - m) < Math.abs(KEYS[a] - m) ? i : a, 0), s = ctx.createBufferSource(), accent = T.at % 8 === 0 ? 1.12 : T.at % 2 ? .86 : 1;
    s.buffer = keys.buffer; s.playbackRate.value = 2 ** ((m - KEYS[k]) / 12); s.connect(gain(T.vol * accent * (.75 + .25 * run), sfx)); s.start(t, keys.start + .154 + (T.row * KEYS.length + k) * 1.2, 1.15);
  }
  /** While the totem pole plays there is one tune, whatever he walks on: every step plays its next note. Over the bass the first half of it belongs to Eb and the second to F: when the bass changes, the next step goes to the first note
   *  of the other half, and until then it goes round in its own. Over beat 1, which has no bass, it goes through all of it. Every note is held as long as it is written, so there are short and long ones; one that still sounds melts into the next. */
  const reeds = new Map(), MELT = .028, half1 = AIR.findIndex((q) => q[0] >= 64); let reedBus = null;
  const note8 = (m, long) => { const id = m + ' ' + long; if (!reeds.has(id)) { const d = reed(m, long * S8, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); reeds.set(id, b); } return reeds.get(id); };
  const reeding = () => { if (reedBus) return; reedBus = gain(REED, sfx); for (const [d, v, side] of ECHOES) { const w = ctx.createDelay(1), p = ctx.createStereoPanner(); w.delayTime.value = d; p.pan.value = side; p.connect(sfx); reedBus.connect(w).connect(gain(v, p)); } };
  function tread(t) {
    reeding(); const { way } = eight, half = heard(t + .001) === 2 ? +(under(t) !== BASS[0][0][1]) : null, lo = half ? half1 : 0, hi = half === 0 ? half1 : AIR.length, n = half !== null && half !== way.half ? lo : way.n + 1 >= hi ? lo : way.n + 1;
    const [step, m, long] = AIR[n], loud = long >= 2 || step % 16 === 0 ? 1.19 : long <= 1 ? .84 : 1, s = ctx.createBufferSource(), g = gain(loud, reedBus), { on } = way; // the long ones and the first of a bar 1.5 dB up, the short ones as much down
    if (on && t < on.end) { on.g.setValueAtTime(on.loud, t); on.g.linearRampToValueAtTime(0, t + MELT); }
    s.buffer = note8(m, long); s.connect(g); s.start(t); Object.assign(way, { n, half, on: { g: g.gain, loud, end: t + s.buffer.duration } }); sung = { floor: 'lead', at: n, m, long, half, t, loud, chord: 'F', chordal: true };
  }
  /** One note of a floor's instrument at the time t. `bend`: [seconds, semitones]... slides like a rubber band. */
  function sing(name, m, t, vol, bend = [[0, 0]], long = 1.15) {
    const T = TUNES[name]; while (m > 82) m -= 12; while (m < 60) m += 12; const k = KEYS.reduce((a, q, i) => Math.abs(q - m) < Math.abs(KEYS[a] - m) ? i : a, 0), s = ctx.createBufferSource(), g = gain(T.vol * vol, sfx), r = (d) => 2 ** ((m - KEYS[k] + d) / 12);
    s.buffer = keys.buffer; bend.forEach(([a, d], i) => (i ? s.playbackRate.linearRampToValueAtTime(r(d), t + a) : s.playbackRate.setValueAtTime(r(d), t))); g.gain.setValueAtTime(T.vol * vol, t + long * .7); g.gain.linearRampToValueAtTime(0, t + long);
    s.connect(g); s.start(t, keys.start + .154 + (T.row * KEYS.length + k) * 1.2, Math.min(1.15, long + .02));
  }
  // The jelly friends on the musical floors sing with the instrument of their floor. `c(n)`: the n-th note of the present chord, counted upwards; three friends start on three different ones
  const SPRING = [[0, -7], [.07, 2], [.13, -1.6], [.19, 1.2], [.25, -.8], [.31, .5], [.38, 0]];
  const FRIENDS = {
    wood: [(c, s) => s(c(0), 0, 1.1, SPRING), (c, s) => [0, .16, .28, .37, .435, .485].forEach((t, i) => s(c(4), t, 1.1 * .82 ** i)), (c, s) => [2, 3, 4, 5].forEach((n, i) => s(c(n), i * .07, .7 + .12 * i))], // boing; a ball that comes to rest; up the ladder
    meadow: [(c, s) => [0, 1, 2, 3, 4, 5].forEach((n, i) => s(c(n), i * .045, .5 + .09 * i)), (c, s) => s(c(3), 0, 1.15, SPRING), (c, s) => [6, 5, 4, 3, 2].forEach((n, i) => s(c(n), i * .06, .9 - .08 * i))], // up; twang; down
    wool: [(c, s) => s(c(2), 0, 1.1, [[0, -9], [.14, 0], [.24, 3], [.36, -5]], .40), (c, s) => { s(c(5), 0, 1); s(c(4), .19, 1.05); }, (c, s) => [0, .1, .2, .3].forEach((t, i) => s(c(4), t, .95 - .12 * i, [[0, 2.5], [.08, -1.5]], .10))], // hui!; cuckoo; giggle
    choc: [(c, s) => { s(c(0), 0, 1.1, [[0, 3], [.1, 0]]); s(c(0), .17, 1.1, [[0, 1], [.28, -7]]); }, (c, s) => { s(c(0), 0, 1.1); s(c(3), .15, .8); s(c(3), .30, .8); }, (c, s) => s(c(4), 0, 1.15, [[0, 0], [.08, 5], [.16, -2], [.26, 4], [.38, -6]])], // brup-bruuu; oom-pa-pa; hiccup
  };
  /** Harp and little bells running upwards from the note `m`. */
  /** The "boink" of a jump: a soft square tone that leaps an octave up to the note m, quivers a little like a spring and rests exactly on it, in tune with the melody. */
  function boink(m, { vol = .1, dur = .34, leap = 12 } = {}) {
    const t = ctx.currentTime, o = ctx.createOscillator(), l = ctx.createBiquadFilter(), g = ctx.createGain(), top = hz(m), rise = dur * .34; o.type = 'square'; l.type = 'lowpass'; l.Q.value = 1.5;
    o.frequency.setValueAtTime(hz(m - leap) * 1.06, t); o.frequency.exponentialRampToValueAtTime(hz(m - leap), t + .03); o.frequency.exponentialRampToValueAtTime(top * 1.02, t + rise);
    for (let i = 1; i < 5; i++) o.frequency.linearRampToValueAtTime(top * (1 + (i % 2 ? -.02 : .02) * (1 - i / 4)), t + rise + i * .022);
    l.frequency.setValueAtTime(900, t); l.frequency.exponentialRampToValueAtTime(2300, t + rise); l.frequency.exponentialRampToValueAtTime(700, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.setValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(l).connect(g).connect(sfx); o.start(t); o.stop(t + dur + .02);
  }
  function shimmer(m, vol = .5) {
    if (!flourish) return; const s = ctx.createBufferSource(), g = gain(vol, sfx), k = LEADS.reduce((a, q, i) => (Math.abs(q - m) < Math.abs(LEADS[a] - m) ? i : a), 0); s.buffer = flourish.buffer; s.playbackRate.value = 2 ** ((m - LEADS[k]) / 12); s.connect(g); s.start(0, flourish.start + 1.4 * k, 1.36);
  }
  /** A voice: a buzzing tone through a mouth. `pitch`: [time, note]..., `mouth`: [time, first and second resonance]... */
  function voice(t, dur, pitch, mouth, vol, { type = 'sawtooth', shake = 0, rate = 6, purr = 0, to = sfx, bright = 3400, held = .65 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), end = t + dur; o.type = type; pitch.forEach(([a, m], i) => (i ? o.frequency.exponentialRampToValueAtTime(hz(m), t + a) : o.frequency.setValueAtTime(hz(m), t + a)));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.setValueAtTime(vol, t + dur * held); g.gain.exponentialRampToValueAtTime(.0005, end);
    const wave = (f, depth, to, kind = 'sine') => { const l = ctx.createOscillator(), d = ctx.createGain(); l.type = kind; l.frequency.value = f; d.gain.value = depth; l.connect(d).connect(to); l.start(t); l.stop(end + .02); };
    if (shake) wave(rate, shake * 100, o.detune); if (purr) wave(purr, vol * .5, g.gain, 'triangle');
    for (const k of [1, 2]) { const f = ctx.createBiquadFilter(), a = ctx.createGain(); f.type = 'bandpass'; f.Q.value = k === 1 ? 3 : 5; a.gain.value = k === 1 ? 1.6 : 1; mouth.forEach((q, i) => (i ? f.frequency.exponentialRampToValueAtTime(q[k], t + q[0]) : f.frequency.setValueAtTime(q[k], t + q[0]))); o.connect(f).connect(a).connect(g); }
    const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = bright; g.connect(top).connect(to); o.start(t); o.stop(end + .02); return [o];
  }
  /** Note of the present chord nearest to m, so that the silly voices sing along with the music. */
  const tuned = (m) => { if (!begun && !eight) return m; const c = TRIAD[chord()]; for (let d = 0; d < 7; d++) for (const s of [d, -d]) if (c.includes(((m + s) % 12 + 12) % 12)) return m + s; return m; };
  /** The note as it is, but while the totem pole plays the nearest one of its scale; never the Gb, which wants to move on. */
  /** The low note on which the bass stands in the bar at the time t. While there is none: F, on which everything else is built. */
  const under = (t) => (eight && t >= eight.from && heard(t + .001) === 2 ? BASS[Math.max(0, Math.floor((t + .001 - (eight.one ?? eight.from)) / (16 * S8))) % BASS.length][0][1] : 41);
  /** The chord for what is held against the bass, the berries and the echo animals: E flat minor over its Eb, as the first stab has it, and F major over its F and while there is none. */
  const over = (t) => (!eight ? chord() : under(t) % 12 === 3 ? 'Ebm' : 'F');
  // The long, soft chord of a berry. When the bass moves on while it sounds, it goes over to the new chord in that moment, as far on as it was
  const hums = new Set(), HUM = 2.78, SLIP = .06;
  function voices(name, t, into) {
    const up = [], roots = [62, 69, 76]; for (let m = 60; up.length < 5; m++) if (TRIAD[name].includes(m % 12)) up.push(m);
    return [up[0], up[2], up[4]].map((m, k) => {
      const near = roots.reduce((a, q, j) => (Math.abs(q - m) < Math.abs(roots[a] - m) ? j : a), 0), s = ctx.createBufferSource(), g = gain(into ? 0 : 1, gain([.30, .24, .20][k], sfx)), rate = 2 ** ((m - roots[near]) / 12), from = drums.start + .154 + RHYTHMS.length * (16 * E + .4) + near * 2.8;
      if (into) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + SLIP); } s.buffer = drums.buffer; s.playbackRate.value = rate; s.connect(g); s.start(t, from + into * rate, HUM - into * rate); return { s, g, m };
    });
  }
  function hum(t) { const name = begun || eight ? over(t) : 'Dm', h = { t, name, parts: voices(name, t, 0), next: null }; hums.add(h); steer(h); }
  /** Where the bass moves on under a chord that sounds. Asked again when the beat changes: what was meant to come and has not is taken back. */
  function steer(h) {
    const now = ctx.currentTime; if (h.next && h.next.t > now) { for (const { s, g } of h.next.parts) { g.disconnect(); s.stop(); } for (const { g } of h.parts) { g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(1, now); } h.next = null; } if (h.next) h = Object.assign(h, h.next, { t: h.t, next: null });
    if (now > h.t + HUM) { hums.delete(h); return; } if (!eight) return;
    for (let n = Math.ceil((Math.max(now, h.t) + .005 - eight.from) / S8); ; n++) { const t = eight.from + n * S8, name = over(t); if (t > h.t + HUM - .3) return; if (name === h.name) continue; for (const { g } of h.parts) { g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + SLIP); } h.next = { t, name, parts: voices(name, t, t - h.t) }; return; }
  }
  const steering = () => { for (const h of [...hums]) steer(h); };
  /** The nearest note of the scale; never Gb. */
  const key = (m) => { if (!eight) return m; for (const d of [0, 1, -1, 2, -2]) { const q = ((m + d) % 12 + 12) % 12; if (q !== 6 && MODE.includes(q)) return m + d; } return m; };
  const SILLY = [
    (t, v) => { const m = tuned(45); voice(t, .85, [[0, m]], [[0, 380, 700], [.06, 700, 2300], [.18, 400, 800], [.30, 650, 2000], [.42, 400, 850], [.55, 550, 1500], [.8, 380, 750]], .30 * v); }, // doi-oi-oing: jew's harp
    (t, v) => { const m = tuned(57); for (const [a, k] of [[0, 1], [.21, .85]]) voice(t + a, .17, [[0, m + 3], [.05, m + 2], [.17, m - 3]], [[0, 700, 1300], [.05, 950, 1750], [.17, 650, 1100]], .34 * v * k, { purr: 48 }); }, // quack quack
    (t, v) => { const m = tuned(69); [0, 4, -3, 7].forEach((d, i) => note({ t: t + i * .115, f0: hz(key(m + d) - 14), f1: hz(key(m + d)), dur: .10, hold: .03, vol: .26 * v, type: 'sine', bright: 6000 })); }, // blub-blub: bubbles
    (t, v) => { const m = tuned(38); voice(t, .62, [[0, m + 4], [.08, m], [.42, m + 1], [.62, key(m - 7)]], [[0, 300, 650], [.3, 420, 900], [.62, 240, 480]], .42 * v, { purr: 23, shake: .5, rate: 11 }); }, // bruuut: a rude tuba
    (t, v) => { const m = tuned(74); note({ t, f0: hz(m - 12), f1: hz(key(m + 5)), dur: .34, hold: .28, vol: .15 * v, type: 'triangle', bright: 3000, attack: .02 }); note({ t: t + .33, f0: hz(key(m + 5)), f1: hz(key(m - 17)), dur: .5, hold: .30, vol: .15 * v, type: 'triangle', bright: 3000, attack: .015 }); }, // slide whistle, up and down
    (t, v) => { const m = tuned(62); [[0, .2, 0], [.22, .2, -1], [.44, .52, -2]].forEach(([a, d, s], i) => voice(t + a, d, [[0, key(m + s)], [d, key(m + s) - (i === 2 ? 1 : 0)]], [[0, 380, 700], [d * .45, 850, 1500], [d, 380, 720]], .27 * v, { shake: i === 2 ? .45 : 0 })); }, // wah wah waaah: muted trumpet
    (t, v) => { const m = tuned(67); [0, 2, 1, -1, -3].forEach((d, i) => voice(t + i * .125, .10, [[0, key(m + d) + 4], [.10, key(m + d)]], [[0, 420, 1900], [.1, 520, 1500]], .16 * v * (1 - i * .1), { type: 'square' })); }, // hi-hi-hi-hi
  ];
  /** The stab `notes` at the time t, in its hall. */
  let stabbed = null, opened = 0, ringing = null, halls = null; const chords = new Map();
  function* chording(notes) { const name = notes.join(); if (chords.has(name)) return; const d = yield* brassing(notes, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); chords.set(name, b); }
  const sampled = (notes) => { whole(chording(notes)); return chords.get(notes.join()); };
  /** The hall, twice: when the harmony changes, the new stab sounds in the other one and the old tail steps back. Only the stabs go through it; beat and bass stay dry. */
  function* rooming() { const [l, r] = yield* halling(ctx.sampleRate), b = ctx.createBuffer(2, l.length, ctx.sampleRate), two = []; b.copyToChannel(l, 0); b.copyToChannel(r, 1); while (two.length < 2) { const c = ctx.createConvolver(), g = gain(1, sfx); c.normalize = false; c.buffer = b; c.connect(g); two.push({ c, g: g.gain, name: '' }); yield; } halls ||= Object.assign(two, { now: 0 }); }
  /** The orchestra falls silent softly: when the pole stops, or he leaves. One that has not come yet does not come. */
  function damp(t) { if (far) { far.out.cancelScheduledValues(t); far.out.setTargetAtTime(0, t, .15); } if (ringing) { ringing.g.cancelScheduledValues(t); if (ringing.t > t) ringing.s.disconnect(); else ringing.g.setTargetAtTime(0, t, .08); ringing = null; } if (halls) for (const h of halls) { h.g.cancelScheduledValues(t); h.g.setTargetAtTime(0, t, .15); h.name = ''; } }
  function blow(notes, t) {
    if (!halls) whole(rooming()); const name = [...new Set(notes.map((m) => m % 12))].sort().join(); let h = halls[halls.now];
    if (ringing) { ringing.g.cancelScheduledValues(t); ringing.g.setValueAtTime(STAB, t); ringing.g.linearRampToValueAtTime(0, t + .04); } // one sampler, one voice: the old body makes room, its tail lives on
    if (h.name !== name) { if (h.name) { h.g.cancelScheduledValues(t); h.g.setTargetAtTime(.12, t, .05); halls.now = 1 - halls.now; h = halls[halls.now]; } h.name = name; } h.g.cancelScheduledValues(t); h.g.setValueAtTime(1, t);
    const s = ctx.createBufferSource(), g = gain(STAB, sfx), wet = gain(HALL * STAB, h.c), pan = ctx.createStereoPanner(); pan.pan.value = -.12; s.buffer = sampled(notes); s.connect(pan).connect(g); s.connect(wet); s.start(t); const mine = ringing = { s, g: g.gain, t }; s.onended = () => { if (ringing === mine) ringing = null; };
    if (eight) { const d = eight.duck; d.cancelScheduledValues(t); d.setTargetAtTime(.8, t, .002); d.setValueAtTime(.8, t + .1); d.linearRampToValueAtTime(1, t + .3); } // the beat makes a little room for it
  }
  /** The orchestra shoots on the ONE of the bar, and this orders the stab for it: always the same, the one that fits the bass that begins there, Eb minor or F major. At once if the ONE has just been heard. Without the pole at once, in the chord of the music. */
  function orchestra() {
    const now = ctx.currentTime, lag = ctx.outputLatency || 0, bar = 16 * S8, one = eight ? Math.max(0, Math.ceil((now - lag - .2 - eight.from) / bar)) : 0, t = eight ? Math.max(now, eight.from + one * bar) : now, low = under(t + .3), notes = eight ? STRIKE[low % 12] : voicing(begun ? TRIAD[chord()] : TRIAD.Dm, 77);
    blow(notes, t); stabbed = { i: stabbed ? stabbed.i + 1 : 0, t, m: notes.at(-1), wait: t - now, heard: t + lag - now, notes, step: one * 16, pole: !!eight, low };
  }
  // The slime balls: every landing is the next note of an arpeggio over the present chord. Each animal has its own order (0 is the lowest note) and its own
  // way of sliding into a note, and on every floor a voice of its own (tools/balls.py): floors in the order of ROWS, five animals on each, three notes for each
  const ARPS = [[0, 1, 2, 3, 4, 5, 4, 3, 2, 1], [0, 2, 1, 3, 2, 4, 3, 5], [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0], [5, 4, 3, 2, 1, 0], [0, 2, 4, 2, 1, 3, 5, 3]], ROWS = ['grey', 'wood', 'meadow', 'wool', 'choc'], LOUD = [.50, .54, .48, .60, .56], ROOTS = [64, 71, 78];
  const SLIDES = [[[0, -1.2], [.04, .2], [.09, 0]], [[0, -4], [.08, .5], [.14, -.2], [.2, 0]], [[0, 1.5], [.05, -.2], [.09, 0]], [[0, -3], [.045, .8], [.09, -.3], [.13, 0]], [[0, -2], [.05, .5], [.1, -.5], [.15, .3], [.2, 0]]];
  let hopped = null, chimed = null; const owed = [];
  /** The rhythm of berry `i`, from the next bar line or half bar on, for two bars. */
  function rhythm(i, begin) {
    const now = ctx.currentTime, two = 16 * E, first = begun ? begun + Math.ceil((now + .5 - begun) / (4 * E)) * 4 * E : now + .7, into = begun ? (Math.round((first - begun) / E) % 16 + 16) % 16 * E : 0, start = drums.start + .154 + .2 + i * (two + .4), s = ctx.createBufferSource(), g = gain(0, sfx), end = first + 16 * E, vol = .62 / (1 + .3 * layers.size); // several at once share the room
    // It slips into the beat: soft and dull at first, as if the hands were warming up, then open, and at the end it leaves the same way
    const open = ctx.createBiquadFilter(); open.type = 'lowpass'; open.Q.value = .3; const f = open.frequency; f.setValueAtTime(700, first); f.exponentialRampToValueAtTime(11000, first + 5 * E); f.setValueAtTime(11000, end - 4 * E); f.exponentialRampToValueAtTime(900, end + .2);
    g.gain.setValueAtTime(0, first - .01); g.gain.linearRampToValueAtTime(vol * .3, first + .003); g.gain.linearRampToValueAtTime(vol, first + 5 * E); g.gain.setValueAtTime(vol, end - 4 * E); g.gain.linearRampToValueAtTime(vol * .35, end - .02); g.gain.linearRampToValueAtTime(0, end + .22);
    s.buffer = drums.buffer; s.loop = true; s.loopStart = start; s.loopEnd = start + two; s.connect(open).connect(g); s.start(first, start + into); s.stop(end + .25); const layer = { s, g, i, into: into / E, first }; layers.add(layer); s.onended = () => layers.delete(layer); if (begun) begin?.((first - begun) / E / 2);
  }
  /** The same on the beat of the pole: its own tempo, straight, a little below the drums. In time with it to the sample, whichever beat is let through. */
  const PARTY = [2, 3, 6, 7], clapped = new Map(); // two of them clap their hands instead (src/claps.js)
  function* clapped8(i) { if (clapped.has(i)) return; const [l, r] = yield* clapping(i, S8, ctx.sampleRate), b = ctx.createBuffer(2, l.length, ctx.sampleRate); b.copyToChannel(l, 0); b.copyToChannel(r, 1); clapped.set(i, b); }
  const hands = (i) => { whole(clapped8(i)); return clapped.get(i); };
  function groove(i, begin) {
    const k = PARTY.indexOf(i); if (k < 0 || !drums8 || !eight) return; const now = ctx.currentTime, half = 8 * S8, two = 32 * S8, n = Math.max(0, Math.ceil((now + .4 - eight.from) / half)), first = eight.from + n * half, end = first + two, s = ctx.createBufferSource(), g = gain(0, sfx), vol = GROOVE / (1 + .35 * layers.size);
    g.gain.setValueAtTime(0, first - .01); g.gain.linearRampToValueAtTime(vol * .55, first + .003); g.gain.linearRampToValueAtTime(vol, first + half); g.gain.setValueAtTime(vol, end - half); g.gain.linearRampToValueAtTime(vol * .5, end - .02); g.gain.linearRampToValueAtTime(0, end + .15);
    const own = i in CLAPS, red = [...layers].some((q) => q.i === 6 && q.beat !== undefined); if (own) { // the claps are there from the first to the last, as loud as they are written; the blue ones step back for the run of the red
      const v = HANDS * (i === 2 && red ? .6 : 1), a = g.gain; a.cancelScheduledValues(0); a.setValueAtTime(v, 0); a.setValueAtTime(v, end - .005); a.linearRampToValueAtTime(0, end + .15);
      if (i === 6) for (const q of layers) if (q.i === 2 && q.last > first) { const b = q.g.gain; b.cancelScheduledValues(first - .02); b.setTargetAtTime(HANDS * .6, first - .02, .005); b.setValueAtTime(HANDS * .6, q.last - .005); b.linearRampToValueAtTime(0, q.last + .15); }
    }
    s.buffer = own ? hands(i) : drums8.buffer; s.loop = true; s.loopStart = own ? 0 : drums8.start + .154 + .2 + k * (two + .4); s.loopEnd = s.loopStart + two; s.connect(g); s.start(first, s.loopStart + (n % 4) * half); s.stop(end + .2);
    const layer = { s, g, i, into: n % 4 * 4, first, beat: n * 2, last: end }; layers.add(layer); s.onended = () => layers.delete(layer); begin?.(n * 2);
  }
  /** The sounds have come: the rhythms of the berries he took too early, unless that is long ago. */
  function repay() { if (!drums || !keys || !(begun || settled)) return; for (const { i, begin, until } of owed.splice(0)) if (ctx.currentTime < until) rhythm(i, begin); }
  const FX = {
    /** Note number `n` of the slime ball `who`. `a`: its strength; like an echo the notes grow softer and duller.
     *  `first`: a guest of the totem pole has just come up and sings its first echo: in F minor, as the user likes it, as long as beat 1 plays; the Ab would rub against the bass. */
    ball(floor, n, a, who = 0, first = false) {
      const t = onBeat(.07), name = first && eight?.turns.at(-1).beat === 1 ? 'Fm' : begun || eight ? over(t) : 'Dm', c = TRIAD[name], up = []; if (!slime) return; for (let m = 60; m <= 82; m++) if (c.includes(m % 12)) up.push(m);
      const m = up[Math.min(ARPS[who][n % ARPS[who].length], up.length - 1)], dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 500 + 7500 * a ** 1.5; dull.connect(sfx);
      const row = ROWS.indexOf(floor), k = ROOTS.reduce((q, w, i) => Math.abs(w - m) < Math.abs(ROOTS[q] - m) ? i : q, 0), s = ctx.createBufferSource(), r = (d) => 2 ** ((m - ROOTS[k] + d) / 12);
      s.buffer = slime.buffer; SLIDES[who].forEach(([w, d], i) => (i ? s.playbackRate.linearRampToValueAtTime(r(d), t + w) : s.playbackRate.setValueAtTime(r(d), t))); // stretches like jelly before it rests on the note
      s.connect(gain(LOUD[row] * a, dull)); s.start(t, slime.start + .154 + ((row * 5 + who) * 3 + k) * .85, .85); hopped = { floor, who, n, m, a, t, chord: begun || eight ? name : '', off: begun || eight ? Math.abs(stride(t) - Math.round(stride(t))) : 0 };
    },
    stab: orchestra,
    /** A berry: a long, soft chord at once, and from the next bar line or half bar on its rhythm runs along with the music for two bars. `begin` is told the beat on which it really
     *  begins; or null while the sounds are still on their way: then the rhythm is owed, and comes when they do. */
    berry(i, begin, party = false) {
      const now = ctx.currentTime, owe = () => { if (eight || wanted || disco) return; owed.push({ i, begin, until: now + 8 }); begin?.(null); }; if (!drums || !keys) { shimmer(74, .6); return owe(); }
      // While the magic flies up to the hat: a long, soft chord
      steering(); hum(now);
      if (eight) return party && groove(i, begin); // the totem pole plays the drums now: only the berries that came with it have a rhythm for that
      if (!begun && !settled) owe(); else rhythm(i, begin);
    },
    friend(name, i, v = 1) {
      if (!keys) return FX.silly(i, v); const chordal = begun || eight ? TRIAD[chord()] : TRIAD.Dm, notes = []; for (let m = 62; notes.length < 8; m++) if (chordal.includes(m % 12)) notes.push(m);
      // While the pole plays: on the next sixteenth, and a note that slides comes to rest on one of its scale
      const now = ctx.currentTime, grid = eight ? eight.from + Math.ceil((now - .03 - eight.from) / S8) * S8 : 0, t0 = eight ? Math.max(now, grid) : onBeat(), on = (t) => (eight && t > .1 && Math.abs(t / S8 - Math.round(t / S8)) < .13 ? Math.round(t / S8) * S8 : t);
      FRIENDS[name][i]((n) => notes[n], (m, t, vol, bend, long) => { if (eight && bend) { const d = bend.at(-1)[1]; bend = [...bend.slice(0, -1), [bend.at(-1)[0], key(m + d) - m]]; } sing(name, m, t0 + on(t), vol * v * 1.15, bend, long); }); chimed = { name, i, t: t0 };
    },
    /** One of the floating sweets is hit, for the n-th time in a row (see bonks.js), and its sigh. */
    bonk(kind, n) { bonk(ctx, sfx, kind, n, onBeat(.06), begun || eight ? TRIAD[chord()] : TRIAD.Dm, begun || eight ? chord() : ''); },
    sigh() { squeak(ctx, sfx, ctx.currentTime, begun || eight ? TRIAD[chord()] : TRIAD.Dm); },
    silly(i, v = 1) { SILLY[i % SILLY.length](ctx.currentTime + .005, v); },
    // Little pitter-patter: soft wooden taps, left and right foot differ. On ground that is 'still', the island, there is no tune with it: only the taps, over the bass
    step(surface = 'grass', run = 1, tune = '') {
      const still = tune === 'still', base = { grass: 300, wood: 430, stone: 560 }[surface] * (foot++ % 2 ? 1.19 : 1), t = onBeat(tune || eight ? .11 : .05);
      note({ t, f0: base, f1: base * .55, dur: .055, vol: (.16 + .1 * run) * (!still && (eight || (tune && keys)) ? .4 : 1), type: 'triangle', bright: 1800 });
      if (still) return; if (eight) tread(t); else if (tune && keys) pluck(tune, run, t); if (sung) sung.late = late;
    },
    // A soft lift underneath, the magic on top
    jump(up = 0) { if (eight) return electric(up > 0); const m = nextNote() + up; note({ f0: hz(m - 24), f1: hz(m - 12), dur: .2, vol: .12, hold: .05, type: 'triangle', bright: 1100 }); boink(m - 12); shimmer(m, .55); },
    land(surface, hard = .5) { note({ f0: 190, f1: 70, dur: .11, vol: .25 + .2 * hard, type: 'triangle', bright: 900 }); },
    gem() {
      const t = ctx.currentTime; streak = t - lastGem < 2.5 ? Math.min(streak + 1, 7) : 0; lastGem = t; // quick pickups climb
      const m = 81 + [0, 2, 3, 5, 7, 9, 10, 12][streak];
      note({ t, f0: hz(key(m)), dur: .08, hold: .05, vol: .13, bright: 5200 }); note({ t: t + .075, f0: hz(key(m + 7)), dur: .42, hold: .06, vol: .14, bright: 5200 });
      note({ t: t + .075, f0: hz(key(m + 19)), dur: .3, vol: .05, type: 'sine', bright: 12000 });
    },
    bounce() { note({ f0: 130, f1: 620, dur: .3, hold: .12, vol: .2, type: 'triangle', bright: 1800 }); const m = nextNote(); boink(m - 12, { vol: .12, dur: .46 }); shimmer(m, .55); },
    hit() { const t = ctx.currentTime; note({ t, f0: 330, f1: 140, dur: .13, vol: .2, bright: 1800 }); note({ t: t + .1, f0: 220, f1: 75, dur: .22, vol: .22, bright: 1500 }); },
    fall() { const t = ctx.currentTime; [74, 71, 67, 62, 57].forEach((m, i) => note({ t: t + i * .09, f0: hz(key(m)), f1: hz(key(m)) * .93, dur: .12, hold: .04, vol: .13, bright: 2200 })); },
    win() {
      const t = ctx.currentTime, run = [62, 66, 69, 74, 78, 81]; music.gain.setTargetAtTime(.12, t, .05); music.gain.setTargetAtTime(.42, t + 2.2, .4);
      run.forEach((m, i) => { note({ t: t + i * .1, f0: hz(key(m + 7)), dur: .16, hold: .06, vol: .12, bright: 4000 }); note({ t: t + i * .1, f0: hz(key(m - 5)), dur: .16, hold: .06, vol: .14, type: 'triangle' }); });
      [62, 74, 78, 81, 86].forEach((m) => note({ t: t + .72, f0: hz(key(m)), dur: 1.1, hold: .35, vol: .07, bright: 4000 }));
    },
    swirl() { shimmer(key(74), .6); setTimeout(() => ctx && shimmer(key(81), .5), 330); },
    glint() { const t = ctx.currentTime; [93, 98, 105].forEach((m, i) => note({ t: t + i * .05, f0: hz(key(m)), dur: .5, vol: .06, type: 'sine', bright: 12000 })); },
    // A small, surprised "whoa"
    wobble() { const t = ctx.currentTime; note({ t, f0: 520, f1: 390, dur: .16, hold: .05, vol: .07, type: 'triangle', bright: 1800, attack: .02 }); note({ t: t + .17, f0: 390, f1: 560, dur: .2, hold: .06, vol: .07, type: 'triangle', bright: 1800, attack: .02 }); },
    /** One face of a reel passes the pawl: a dry little click of wood. Each reel has a pitch of its own, and slower ones click a bit deeper and clearer. */
    tick(reel = 0, speed = 8) { const k = Math.min(1, speed / 14), f = [760, 850, 950, 1070][reel] * (.86 + .14 * k) * (foot++ % 2 ? 1.05 : 1); note({ f0: f, f1: f * .62, dur: .026, vol: .055 + .035 * (1 - k), type: 'triangle', bright: 2600, attack: .001, pan: (reel - 1.5) * .15 }); },
    /** A reel falls into place: wood with a little iron. After the last one two friendly notes. */
    clunk(last = false) {
      const t = ctx.currentTime; note({ t, f0: 210, f1: 92, dur: .11, vol: .26, type: 'triangle', bright: 950 }); note({ t, f0: 610, f1: 560, dur: .06, vol: .045, type: 'sine', bright: 4000 }); note({ t: t + .055, f0: 165, f1: 90, dur: .07, vol: .09, type: 'triangle', bright: 800 });
      if (last) [81, 86].forEach((m, i) => { note({ t: t + .10 + i * .11, f0: hz(key(m)), dur: .5, hold: .02, vol: .085, type: 'sine', bright: 9000 }); note({ t: t + .10 + i * .11, f0: hz(key(m) - 12), dur: .22, vol: .06, type: 'triangle', bright: 1800 }); });
    },
    /** The plate in the floor gives: soft stone, and a small lift as it takes hold. */
    plate() { const t = ctx.currentTime; note({ t, f0: 150, f1: 62, dur: .16, vol: .30, type: 'triangle', bright: 700 }); note({ t: t + .07, f0: 330, f1: 300, dur: .06, vol: .07, type: 'triangle', bright: 1300 }); },
    click() { note({ f0: 700, f1: 980, dur: .07, vol: .09 }); },
    sparkle() { const t = ctx.currentTime; [81, 86, 90, 93].forEach((m, i) => note({ t: t + i * .055, f0: hz(key(m)), dur: .16, vol: .08, bright: 5200 })); },
  };

  // Phones only allow sound after a touch, and iOS may interrupt it again (calls, tab switches)
  const wake = () => { if (document.hidden) return; if (!ctx) { if (muted) return; build(); } if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true, signal: gone.signal });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume().catch(() => {}); }, { signal: gone.signal });

  return {
    /** For makeAudio: is there anything yet, does its clock run, how far has the music come, what does the pole play; and the end of it. */
    get life() { return ctx && { state: ctx.state, clock: ctx.currentTime, since: begun ? (((ctx.currentTime - begun) % LOOP) + LOOP) % LOOP : since, beat: wanted, disco: !!disco, flight: flight && { home: flight.home, heard: !!flight.sound }, aside: aside.gain.value }; },
    nudge() { ctx.suspend().catch(() => {}); ctx.resume().catch(() => {}); },
    end() { gone.abort(); clearInterval(singing); ctx?.close().catch(() => {}); },

    /** The journey begins; the new world opens; or it was broken off. */
    depart(home) { flight?.sound?.cut(); flight = { home, sound: null }; if (ctx) lift(); },
    arrive() { const f = flight; flight = null; if (!f?.sound) return; f.sound.land(); back(); },
    turnBack() { const f = flight; flight = null; if (!f?.sound) return; f.sound.cut(); aside.gain.cancelScheduledValues(ctx.currentTime); aside.gain.setTargetAtTime(1, ctx.currentTime, .4); },

    /** Disco for the dance floor; the usual music waits meanwhile. */
    party(on) {
      if (on) wanted = 0; owed.length = 0; if (!ctx) return; const t = ctx.currentTime; if (on) hush(t);
      if (disco) { const { s, g } = disco; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(.62, t); g.gain.linearRampToValueAtTime(0, t + .2); s.stop(t + .22); disco = null; }
      if (on && tune) { rest(t); const s = ctx.createBufferSource(), g = gain(.62, master); s.buffer = tune.buffer; s.connect(g); s.start(t + .06, tune.start); disco = { s, g }; } else if (!eight) band(t + .25, .7); // first silence, then the other one
    },
    play(name, ...a) { if (ctx && ctx.state === 'running' && !muted) FX[name](...a); else if (name === 'stab') stabbed = null; },
    /** The last stab of the orchestra: which of the tune, when it sounds on the audio clock, its highest note, and how many seconds that was from the hop. null while it is silent. */
    get stabbed() { return stabbed; },
    /** For tests: when the last stab of a second jump sounded. */
    get opened() { return opened; },
    /** For tests: the note of the last jump and the chord of the music. */
    get tune() { return { lead, chord: chord(), fits: TRIAD[chord()].includes(lead % 12) }; },
    /** Ends the rhythms of the berries. */
    calm() { owed.length = 0; if (ctx) damp(ctx.currentTime); if (bye && ctx.currentTime < bye.on + .5) silence(ctx.currentTime); if (ctx) for (const { s, g } of layers) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, .08); s.stop(ctx.currentTime + .5); } layers.clear(); },
    /** For tests: the rhythms running now. */
    get layers() { return [...layers].map(({ i, into, first, beat }) => beat !== undefined ? { i, into, beat, off: 0 } : ({ i, into, beat: (first - begun) / E / 2, off: Math.abs(((first - begun) / E) - Math.round((first - begun) / E)) })); },
    /** Seconds until something should land to be in time: a hair before the first eighth that is at least `min` away. */
    hop(min) { if (!(begun || eight) || muted || ctx.state !== 'running') return E; const t = ctx.currentTime, T = time(), k = Math.ceil(stride(t + min + .03)); return T.from + (k + (k % 2 ? T.late : 0)) * T.e - .03 - t; },
    /** For tests: the last bonk. */
    get bonked() { return said; },
    /** For tests: the last note of a slime ball. */
    get hopped() { return hopped; },
    get hums() { return [...hums].map(({ t, name, parts, next }) => ({ t, name, notes: parts.map((q) => q.m), next: next && { t: next.t, name: next.name, notes: next.parts.map((q) => q.m) } })); },
    /** The low note of the bass at the time t. */
    bass: (t) => under(t),
    /** The note of the bass one hears now: `m`, `age` and `long` in seconds, `n`: which one since it came in. Null without a bass, and with the sound off. */
    get bass808() {
      if (!eight) return null; const t = ctx.currentTime - (ctx.outputLatency || 0); if (t < eight.from || heard(t) !== 2) return null;
      const s = (t - (eight.one ?? eight.from)) / S8 + 1e-3, bar = Math.floor(s / 16), notes = BASS[((bar % BASS.length) + BASS.length) % BASS.length], k = notes.findLastIndex(([at]) => at - 1 <= s - bar * 16); if (k < 0) return null; const [at, m, long] = notes[k];
      return { m, age: (s - bar * 16 - at + 1) * S8, long: long * S8, n: bar * notes.length + k };
    },
    /** For tests: the last song of a jelly friend, and the last crazy goodbye of the pole's friend. */
    get chimed() { return chimed; }, get bye() { return bye; },
    /** For tests: the note of the last step on a musical floor. */
    get sung() { return sung; },
    /** For tests: how much of what the pole needs is computed. 1: the second jump; 2: all. */
    get warm() { return warm; },
    /** The music counted in steps, a moment ahead, for his feet to follow; null while it is silent. */
    get stride() { return (begun || eight) && !muted && ctx.state === 'running' ? stride(clock() + .02) : null; },
    /** Beats since the music began, as heard right now; null while it is silent. */
    get beats() { if (!(begun || eight) || muted || ctx.state !== 'running') return null; const T = time(); return (clock() - (ctx.outputLatency || 0) - T.from) / T.e / 2; },
    /** Beat 1 or 2 of the totem pole instead of the music, or with 0 the music again: `cry` lets the friend lead over to it. From one beat to the other it changes on the next sixteenth, without a gap. Without sound it is remembered and begins with the sound. */
    beat808(beat, cry = false) {
      beat = +beat; wanted = beat; owed.length = 0; if (!ctx) return; if (eight && beat) return turn(beat); if (!eight === !beat) return;
      if (beat) { this.calm(); strike(beat); } else { this.calm(); if (cry && !muted) return farewell(); const t = ctx.currentTime; hush(t); if (!disco) band(t + .25, .7); }
    },
    /** All sounds are here and decoded. */
    get ready() { return !!(theme && tune && flourish && keys && drums && slime && pole && drums8); },
    /** Which of the two beats is heard right now: 1 or 2, or 0 while there is none. After `beat808(2)` it is still 1 until the change is heard. */
    get beat808now() { return eight && !muted && ctx.state === 'running' ? heard(clock() - (ctx.outputLatency || 0)) : 0; },
    /** Where that beat is, in sixteenths since it began, as heard right now; negative for a moment before the first. null while it is silent. */
    get step808() { return eight && !muted && ctx.state === 'running' ? (clock() - (ctx.outputLatency || 0) - eight.from) / S8 : null; },
    get muted() { return muted; },
    setMuted(m) {
      muted = m;
      if (!m) wake(); if (ctx) master.gain.setTargetAtTime(m ? 0 : .9, ctx.currentTime, .05);
    },
    /** For tests: highest level over ms milliseconds, and the share of the time that is silent. */
    async peak(ms, solo) {
      const an = ctx.createAnalyser(); an.fftSize = 2048; (solo ? { sfx, nature, music }[solo] : master).connect(an); const d = new Float32Array(2048), end = performance.now() + ms; let p = 0, n = 0, quiet = 0;
      while (performance.now() < end) { an.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); p = Math.max(p, m); n++; if (m < .0005) quiet++; await new Promise((r) => setTimeout(r, 15)); }
      return { peak: +p.toFixed(3), silent: +(quiet / n).toFixed(2) };
    },
  };
}

/** The sound of the game. When one has been in another app, iOS may give the sound back dead: it says it is running, and is not, or runs without being heard. It cannot be mended then, only made anew,
 *  and only while the screen is being touched. So this looks after it: on an iPhone the first touch after one comes back makes a new one, elsewhere only when its clock stands still. The music goes on where it was. */
export function makeAudio() {
  const kept = new Map(), picky = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1); let it = makeSound(kept), away = false, clock = -1, still = 0, tried = false;
  const anew = () => { const { since, beat, disco, flight } = it.life, { muted } = it; it.end(); it = makeSound(kept, since); away = tried = false; still = 0; clock = -1; if (flight) it.depart(flight.home); if (muted) return; it.setMuted(false); if (disco) it.party(true); else if (beat) it.beat808(beat); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away = true; still = 0; clock = -1; }); addEventListener('pageshow', (e) => { if (e.persisted) away = true; });
  setInterval(() => { const l = it.life; if (!l || it.muted || document.hidden) return; if (l.state === 'running' && l.clock > clock) { still = 0; tried = false; } else still++; clock = l.clock; }, 500);
  // Not on the way down: that does not count as a touch that may start a sound everywhere
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { if (!it.life || document.hidden) return; if (away && picky) return anew(); away = false; if (still < 2) return; if (tried) return anew(); tried = true; still = 0; it.nudge(); }, { capture: true, passive: true });
  return new Proxy({}, { get: (_, k) => it[k], set: (_, k, v) => { Object.defineProperty(it, k, { value: v, writable: true, configurable: true }); return true; }, has: (_, k) => k in it, ownKeys: () => Reflect.ownKeys(it), getOwnPropertyDescriptor: (_, k) => { const d = Reflect.getOwnPropertyDescriptor(it, k); return d && { ...d, configurable: true }; } });
}
