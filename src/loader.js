// The loading screen: the candy ring of the portal runs round in one single movement while the course is built.
// Building blocks the page for long stretches, so nothing here follows it step by step: the whole journey is handed to the
// compositor at once. It slows down towards 94 % but never stops, and when the course is ready it glides on from there to the end.
const $ = (id) => document.getElementById(id), GOAL = .94, PACE = .6; // share of the ring per second at the start
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Has every picture of the loading screen decoded before it is needed, so that none pops in late. */
const kept = [];
export function warm() {
  const L = $('load'), urls = new Set();
  for (const e of L.querySelectorAll('*')) for (const part of [null, '::before']) for (const m of getComputedStyle(e, part).backgroundImage.matchAll(/url\("?(.*?)"?\)/g)) urls.add(m[1]);
  for (const u of urls) { const i = new Image(); i.src = u; kept.push(i); }
  return Promise.all([...kept, ...L.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
}

export function makeLoader() {
  const L = $('load'), items = [...L.querySelectorAll('.it')], halves = [...L.querySelectorAll('.half i')], tip = $('tip'), grown = new Map();
  let run = [], road = [[0, 0], [1, 0]];
  /** Plays the road [[ms, share], ...]: both halves of the ring and the star share these moments. */
  function play(points, at) {
    const old = run, end = points.at(-1)[0], o = { duration: end, fill: 'both' }, way = [];
    points.forEach((p, i) => { const q = points[i - 1]; if (q && q[1] < .5 && p[1] > .5) way.push([q[0] + (p[0] - q[0]) * (.5 - q[1]) / (p[1] - q[1]), .5]); way.push(p); });
    const turn = (e, f) => e.animate(way.map(([t, k]) => ({ offset: t / end, transform: `rotate(${f(k)}deg)` })), o);
    run = [turn(tip, (k) => k * 360), ...halves.map((h, i) => turn(h, (k) => Math.min(1, Math.max(0, k * 2 - i)) * 180 - 180))];
    // The second half stays out of sight until its turn, or its edge would show as a thin line
    { const s = way.findIndex((p) => p[1] >= .5), t = s < 0 ? 1 : way[s][0] / end; run.push(halves[1].animate([{ offset: 0, opacity: way[0][1] >= .5 ? 1 : 0 }, { offset: t, opacity: way[0][1] >= .5 ? 1 : 0 }, { offset: t, opacity: s < 0 ? 0 : 1 }, { offset: 1, opacity: s < 0 ? 0 : 1 }], o)); }
    if (at !== undefined) for (const a of run) a.startTime = at;
    for (const a of old) a.cancel();
    road = points;
    // Every plant grows when the star has come as far as it stands for
    for (const e of items) {
      const k = +e.dataset.at, g = grown.get(e); if (g && g.currentTime >= g.effect.getTiming().delay) continue; g?.cancel();
      const j = way.findIndex((p) => p[1] >= k); if (j < 0) { grown.delete(e); continue; }
      const p = way[j], q = way[j - 1] || p, t = p[1] > q[1] ? q[0] + (p[0] - q[0]) * (k - q[1]) / (p[1] - q[1]) : p[0];
      const a = e.animate(calm() ? [{ transform: 'none' }, { transform: 'none' }] : [{ transform: 'scale(0)' }, { transform: 'scale(1.05, 1.07)', offset: .65, easing: 'ease-in-out' }, { transform: 'none' }], { delay: t, duration: calm() ? 1 : 620, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' });
      if (at !== undefined) a.startTime = at; grown.set(e, a);
    }
  }
  const value = (t) => { let i = 1; while (i < road.length - 1 && road[i][0] < t) i++; const [a, x] = road[i - 1], [b, y] = road[i]; return x + (y - x) * Math.min(1, Math.max(0, (t - a) / (b - a))); };
  const shown = () => value(run[0]?.currentTime || 0), tell = (k) => L.setAttribute('aria-valuenow', Math.round(k * 100));
  return {
    /** For tests: the share of the ring that is filled. */
    shown, tell: () => tell(shown()),
    async open() {
      tell(0); L.hidden = false; const P = []; for (let i = 0; i <= 80; i++) { const t = 60 * (i / 80) ** 2; P.push([t * 1000, GOAL * (1 - Math.exp(-PACE / GOAL * t))]); }
      play(P); await Promise.race([run[0].ready, new Promise((r) => setTimeout(r, 300))]);
    },
    /** The course is ready: from where the star is, at the speed it has, evenly on to the end. */
    async finish() {
      const now = run[0].currentTime, k = shown(), v = (value(now + 20) - k) / 20, T = 380 + 680 * (1 - k), mean = (1 - k) / T, v1 = mean * .7, P = [];
      for (let i = 0; i <= 24; i++) { const s = i / 24, s2 = s * s, s3 = s2 * s; P.push([s * T, i === 24 ? 1 : (2 * s3 - 3 * s2 + 1) * k + (s3 - 2 * s2 + s) * T * v + (3 * s2 - 2 * s3) + (s3 - s2) * T * v1]); }
      play(P, document.timeline.currentTime); await new Promise((r) => setTimeout(r, T + 140)); tell(1);
    },
    close() { L.classList.add('out'); setTimeout(() => { L.hidden = true; L.classList.remove('out'); this.reset(); }, 380); },
    reset() { for (const a of [...run, ...grown.values()]) a.cancel(); run = []; grown.clear(); road = [[0, 0], [1, 0]]; },
    fail() { L.hidden = true; this.reset(); },
  };
}
