// The journey between two worlds: one flies through a whirl of light, seen from behind, towards what is coming. It is the same fine trip every time,
// however quickly the world behind it is ready, and at its end the light opens and the new world comes out of the middle of it.
// The way home is another one: a quiet night sky with rings of golden light that sink away behind one, who now comes towards us.
// It is drawn by a worker, so that building a world on this side does not disturb it, on one canvas that is given back afterwards. Where that cannot be had, it is drawn here.
import { makeFlight, OPEN } from './flight.js';
const LAST = 2500, SHARP = 1.5; // ms: the shortest trip; points for each of the screen's
export const LIGHT = { course: 0xff8fd0, studio: 0x7fe8e0, arena: 0xc39cff };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function makeVortex() {
  const L = document.getElementById('load'); let t0 = 0, opened = null, send = () => {};
  const here = () => { const c = document.createElement('canvas'); L.querySelector('canvas').replaceWith(c); const f = makeFlight(c, (g) => requestAnimationFrame(g), (n) => cancelAnimationFrame(n)); send = (what, x) => { f?.[what](x); if (what === 'open') opened?.(); }; };
  const ready = new Promise((ok) => {
    try {
      const w = new Worker(new URL('./flightwork.js', import.meta.url), { type: 'module' }), c = L.querySelector('canvas').transferControlToOffscreen(), no = () => { w.terminate(); here(); ok(); };
      w.onerror = no; w.onmessage = ({ data }) => { if (data === 'open') opened?.(); else if (data === 'no') no(); else { send = (what, x) => w.postMessage([what, x], x?.buffer ? [x.buffer] : []); ok(); } }; w.postMessage(['canvas', c], [c]);
    } catch { here(); ok(); }
  });
  const me = {
    /** How much of the pictures is the one who flies (0-1). */ solid: 0,
    get shown() { return !L.hidden; },
    async sheet({ px, solid }) { await ready; me.solid = solid; send('sheet', px); },
    /** `begun`: called when its first picture is there. */
    async open(land, begun) {
      await ready; L.className = land; L.hidden = false; const first = new Promise((r) => { opened = r; }); send('open', { land, still: calm(), w: innerWidth, h: innerHeight, k: Math.min(devicePixelRatio, SHARP) });
      await Promise.race([first, wait(600)]); begun?.(); t0 = performance.now(); await wait(calm() ? 0 : 360); // it covers the screen before the world is changed behind it
    },
    /** The trip has its length, also when the world is ready at once. */
    async rest(ms = LAST) { const left = ms - (performance.now() - t0); if (left > 0) await wait(left); },
    /** The light in the middle opens on the new world, and the whirl rushes past. Resolves when nothing of it is left. */
    async leave() { L.classList.add('out'); send('leave'); await wait(OPEN + 20); me.done(); },
    done() { L.hidden = true; L.classList.remove('out'); send('stop'); },
  };
  return me;
}
