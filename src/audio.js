/** All sound is synthesised with Web Audio: no files to download and nothing to license. */
const rand = (a, b) => a + Math.random() * (b - a);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const KEY = 'goblin-run-muted';

export function makeAudio() {
  let ctx = null, master, sfx, nature, music, wet, noise, timer = 0, nextBird = 0, nextBar = 0, streak = 0, lastGem = 0;
  let muted = false; try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked */ }

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 5; squash.connect(ctx.destination);
    master = gain(muted ? 0 : .9, squash); sfx = gain(.8, master); nature = gain(0, master); music = gain(0, master);
    nature.gain.linearRampToValueAtTime(.75, ctx.currentTime + 3); music.gain.linearRampToValueAtTime(.5, ctx.currentTime + 5);

    const len = ctx.sampleRate * 4; noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // Soft outdoor reverb
    const n = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * .35; q[i] = lp * (1 - i / n) ** 3; } }
    const conv = ctx.createConvolver(); conv.buffer = ir; conv.connect(gain(.55, master)); wet = conv;

    // Wind in the trees: two slowly breathing bands. Then a small stream.
    bed('lowpass', 420, .5, .20, .10, .07); bed('bandpass', 1500, .5, .05, .035, .11); bed('bandpass', 2600, 1.2, .022, .008, .4);
    nextBird = ctx.currentTime + 1; nextBar = ctx.currentTime + 2;
    timer = setInterval(schedule, 200);
  }
  function bed(type, freq, q, vol, swing, rate) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = rand(0, 1);
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = gain(vol, nature), lfo = ctx.createOscillator(), a = ctx.createGain(), b = ctx.createGain();
    lfo.frequency.value = rate; a.gain.value = swing; b.gain.value = freq * .3; lfo.connect(a).connect(g.gain); lfo.connect(b).connect(f.frequency); lfo.start();
    s.connect(f).connect(g); s.start(0, rand(0, 3));
  }

  /** One enveloped oscillator, gliding from f0 to f1. */
  function tone({ t = ctx.currentTime, f0, f1 = f0, dur = .2, vol = .2, type = 'sine', attack = .005, to = sfx, rev = 0, pan = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(dur, attack + .01));
    let out = g; if (pan && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = pan; g.connect(out); }
    o.connect(g); out.connect(to); if (rev) out.connect(gain(rev * to.gain.value, wet));
    o.start(t); o.stop(t + Math.max(dur, attack) + .05);
  }
  function puff({ t = ctx.currentTime, freq, to = freq, q = 1, dur = .1, vol = .2, type = 'bandpass' }) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(sfx); s.start(t, rand(0, 3), dur + .05);
  }

  function bird(t) {
    const pan = rand(-.8, .8), v = rand(.02, .055), base = rand(2300, 4200), kind = Math.floor(rand(0, 4)), o = { to: nature, pan, rev: .8, attack: .012 };
    if (kind === 0) for (let i = 0, n = rand(3, 7); i < n; i++) tone({ ...o, t: t + i * .11, f0: base * rand(.95, 1.05), f1: base * 1.35, dur: .08, vol: v });          // chirps
    else if (kind === 1) [1, .8].forEach((k, i) => tone({ ...o, t: t + i * .3, f0: base * .72 * k, f1: base * .7 * k, dur: .28, vol: v, attack: .04 }));                 // two-note call
    else if (kind === 2) for (let i = 0; i < 11; i++) tone({ ...o, t: t + i * .055, f0: base * (i % 2 ? 1.12 : 1), dur: .05, vol: v * .8 });                           // trill
    else [1, 1.25, 1.12, 1.5].forEach((k, i) => tone({ ...o, t: t + i * .16, f0: base * .8 * k, f1: base * .8 * k * rand(.85, 1.15), dur: .13, vol: v }));             // little song
  }
  // ---- A quiet medieval tune in D dorian, 6/8: plucked lute, recorder and a soft drone
  const SCALE = [62, 64, 67, 69, 72, 74, 76, 79], EIGHTH = .37, BAR = EIGHTH * 6;
  const Dm = [38, 45, 50, 53], C = [36, 43, 48, 52], F = [41, 48, 53, 57], Am = [45, 52, 57, 60], G = [43, 50, 55, 59];
  const A = { chords: [Dm, Dm, C, C, Dm, F, G, Dm], tune: [62, 2, 64, 1, 65, 2, 67, 1, 69, 3, 67, 2, 65, 1, 64, 2, 65, 1, 67, 2, 64, 1, 62, 3, 60, 3, 62, 2, 64, 1, 65, 2, 67, 1, 69, 2, 71, 1, 72, 3, 71, 1, 69, 1, 67, 1, 64, 2, 60, 1, 62, 6] };
  const B = { chords: [Dm, Am, F, C, Dm, F, C, Dm], tune: [74, 3, 72, 2, 71, 1, 69, 2, 67, 1, 69, 3, 72, 2, 71, 1, 69, 2, 67, 1, 64, 6, 65, 2, 67, 1, 69, 2, 71, 1, 72, 2, 69, 1, 67, 2, 65, 1, 64, 2, 60, 1, 64, 2, 65, 1, 62, 6] };
  const INTRO = { chords: [Dm, C, Dm, Dm], tune: [] }, REST = { chords: [null, null, null, null, null], tune: [] };
  const FORM = [[INTRO], [A, 'flute'], [A, 'lute'], [B, 'flute'], [A, 'both'], [REST], [INTRO], [B, 'lute'], [A, 'flute'], [REST]];
  let part = 0, bar = 0;

  const strings = new Map();
  /** Karplus-Strong plucked string, rendered once per pitch. */
  function string(m) {
    if (strings.has(m)) return strings.get(m);
    const sr = ctx.sampleRate, N = Math.round(sr / hz(m)), len = Math.floor(sr * 2.2), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let lp = 0; for (let i = 0; i < N; i++) { lp += ((Math.random() * 2 - 1) - lp) * .42; d[i] = lp; }
    let mean = 0, top = 0; for (let i = 0; i < N; i++) mean += d[i] / N;
    for (let i = 0; i < N; i++) { d[i] -= mean; top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < N; i++) d[i] /= top;
    for (let i = N; i < len; i++) d[i] = .4985 * (d[i - N] + d[Math.max(0, i - N - 1)]);
    for (let i = 0; i < 40; i++) d[i] *= i / 40; for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000;
    strings.set(m, buf); return buf;
  }
  function lute(t, m, vol, pan = -.25) {
    const s = ctx.createBufferSource(), g = gain(vol, music); s.buffer = string(m);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; s.connect(p).connect(g); } else s.connect(g);
    g.connect(gain(.3, wet)); s.start(t + rand(0, .012));
  }
  function recorder(t, m, dur, vol) {
    const g = ctx.createGain(), vib = ctx.createOscillator(), depth = ctx.createGain(), f = hz(m), end = t + dur * .94;
    vib.frequency.value = 4.8; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * .005, t + Math.min(dur, .7)); vib.connect(depth);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .07); g.gain.setValueAtTime(vol, Math.max(t + .07, end - .09)); g.gain.linearRampToValueAtTime(0, end + .05);
    for (const [k, v] of [[1, 1], [2, .1], [3, .13]]) { const o = ctx.createOscillator(); o.frequency.value = f * k; depth.connect(o.frequency); o.connect(gain(v, g)); o.start(t); o.stop(end + .1); }
    vib.start(t); vib.stop(end + .1); g.connect(music); g.connect(gain(.35, wet));
  }
  function playBar(t) {
    const [sec, lead] = FORM[part], ch = sec.chords[bar];
    if (ch) {
      [0, 1, 2, 3, 2, 1].forEach((k, i) => (i === 0 || Math.random() < .86) && lute(t + i * EIGHTH, ch[k], i ? .13 : .2));
      for (const m of [50, 57]) tone({ t, f0: hz(m), dur: BAR * 1.7, vol: .028, attack: BAR * .6, type: 'triangle', to: music, rev: .3 }); // drone
      let at = 0; for (let i = 0; i < sec.tune.length; i += 2) { // the notes that start in this bar
        const [m, n] = [sec.tune[i], sec.tune[i + 1]], b = Math.floor(at / 6), w = t + (at % 6) * EIGHTH;
        if (b === bar) { if (lead !== 'lute') recorder(w, m + 12, n * EIGHTH, .085); if (lead !== 'flute') lute(w, m, .3, .2); }
        at += n;
      }
    }
    if (++bar >= sec.chords.length) { bar = 0; part = (part + 1) % FORM.length; }
  }
  function schedule() {
    if (ctx.state !== 'running') return;
    const t = ctx.currentTime;
    // A throttled background tab must not play everything it missed
    if (nextBar < t - .1) nextBar = t + .1; if (nextBird < t - 1) nextBird = t;
    if (nextBird < t + .3) { bird(nextBird); nextBird += rand(1.8, 6.5); }
    if (nextBar < t + .5) { playBar(nextBar); nextBar += BAR; }
  }

  const FX = {
    step(surface = 'grass', run = 1) {
      const v = .5 + .5 * run, k = rand(.9, 1.12);
      if (surface === 'wood') { tone({ f0: 190 * k, f1: 110 * k, dur: .09, vol: .26 * v, type: 'triangle' }); puff({ freq: 900 * k, q: 2, dur: .05, vol: .16 * v }); }
      else if (surface === 'stone') { tone({ f0: 130 * k, f1: 70, dur: .07, vol: .2 * v }); puff({ freq: 1900 * k, q: 1.2, dur: .045, vol: .17 * v }); }
      else { tone({ f0: 100 * k, f1: 60, dur: .08, vol: .16 * v }); puff({ freq: 2600 * k, to: 1300, q: .7, dur: .1, vol: .13 * v }); }
    },
    jump() { tone({ f0: 280, f1: 620, dur: .17, vol: .2, type: 'triangle' }); puff({ freq: 700, to: 2200, dur: .16, vol: .12 }); },
    land(surface, hard = .5) { FX.step(surface, 1); tone({ f0: 120, f1: 45, dur: .16, vol: .2 + .25 * hard }); },
    gem() {
      const t = ctx.currentTime; streak = t - lastGem < 2.5 ? Math.min(streak + 1, 7) : 0; lastGem = t; // quick pickups climb the scale
      const f = hz(SCALE[streak] + 12); [1, 1.5, 2].forEach((k, i) => tone({ t: t + i * .065, f0: f * k, dur: .5, vol: .13, rev: .6 })); tone({ t: t + .13, f0: f * 5, dur: .3, vol: .03, rev: .6 });
    },
    bounce() { const t = ctx.currentTime; tone({ f0: 130, f1: 520, dur: .3, vol: .32, type: 'triangle' }); for (let i = 0; i < 4; i++) tone({ t: t + .05 + i * .07, f0: 330 + i * 90, f1: 430 + i * 100, dur: .07, vol: .1 }); },
    hit() { tone({ f0: 210, f1: 60, dur: .25, vol: .38, type: 'triangle' }); puff({ freq: 500, to: 200, q: .8, dur: .16, vol: .4 }); },
    fall() { tone({ f0: 720, f1: 130, dur: .55, vol: .17, type: 'triangle', rev: .4 }); },
    win() { const t = ctx.currentTime; [62, 67, 69, 74, 79, 81].forEach((m, i) => { tone({ t: t + i * .11, f0: hz(m), dur: 1.3, vol: .15, rev: .7 }); tone({ t: t + i * .11, f0: hz(m) * 2, dur: .6, vol: .05, rev: .7 }); }); puff({ freq: 500, to: 6000, dur: 1.1, vol: .08 }); },
    click() { tone({ f0: 640, f1: 880, dur: .07, vol: .1 }); },
    sparkle() { const t = ctx.currentTime; [81, 86, 88, 93].forEach((m, i) => tone({ t: t + i * .05, f0: hz(m), dur: .3, vol: .06, rev: .6 })); },
  };

  // Phones only allow sound after a touch, and iOS may interrupt it again (calls, tab switches)
  const wake = () => { if (document.hidden) return; if (!ctx) { if (muted) return; build(); } if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume().catch(() => {}); });

  return {
    play(name, ...a) { if (ctx && ctx.state === 'running' && !muted) FX[name](...a); },
    get muted() { return muted; },
    setMuted(m) {
      muted = m; try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* storage blocked */ }
      if (!m) wake(); if (ctx) master.gain.setTargetAtTime(m ? 0 : .9, ctx.currentTime, .05);
    },
    /** For tests: highest output level over ms milliseconds. */
    async peak(ms, solo) {
      const an = ctx.createAnalyser(); an.fftSize = 2048; (solo ? { sfx, nature, music }[solo] : master).connect(an); const d = new Float32Array(2048), end = performance.now() + ms; let p = 0;
      while (performance.now() < end) { an.getFloatTimeDomainData(d); for (const x of d) p = Math.max(p, Math.abs(x)); await new Promise((r) => setTimeout(r, 15)); }
      return +p.toFixed(4);
    },
  };
}
