// Makes simpler index lists for figures and things: the same points, fewer triangles. Runs beside the game (see spare.js).
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** Puts equal corners together. `keep`: which of the old points the new ones are. */
function weld(position, normal, uv) {
  const n = position.length / 3, a = [position, normal, uv].filter(Boolean).map((v) => new Uint32Array(v.buffer, v.byteOffset, v.length)), at = new Map(), index = new Uint32Array(n), keep = [];
  for (let i = 0; i < n; i++) { let k = ''; for (const v of a) { const s = v.length / n; for (let q = 0; q < s; q++) k += v[i * s + q].toString(36) + ','; } let j = at.get(k); if (j === undefined) { at.set(k, j = keep.length); keep.push(i); } index[i] = j; }
  return { index, keep: Uint32Array.from(keep) };
}
const pick = (v, size, keep) => { const o = new Float32Array(keep.length * size); keep.forEach((i, k) => { for (let q = 0; q < size; q++) o[k * size + q] = v[i * size + q]; }); return o; };

/** `errors`: how far, in metres, each version may be from the shape. `pull`: where the bones hold each point; keeps the bends of arms and hair. */
onmessage = async ({ data: { id, index, position, normal, uv, pull, errors } }) => {
  await M.ready; let keep = null;
  if (!index) { ({ index, keep } = weld(position, normal, uv)); position = pick(position, 3, keep); normal = pick(normal, 3, keep); if (uv) uv = pick(uv, 2, keep); }
  index = new Uint32Array(index); const n = position.length / 3, parts = [[normal, 3, .035], [uv, 2, .06], [pull, 3, .35]].filter((p) => p[0]), size = parts.reduce((s, p) => s + p[1], 0), look = new Float32Array(n * size), w = [], scale = M.getScale(position, 3);
  let o = 0; for (const [v, s, k] of parts) { for (let i = 0; i < n; i++) for (let q = 0; q < s; q++) look[i * size + o + q] = v[i * s + q]; for (let q = 0; q < s; q++) w.push(k / scale); o += s; }
  const lists = [index]; for (const e of errors) { const last = lists[lists.length - 1]; const [low] = M.simplifyWithAttributes(index, position, 3, look, size, w.map((k) => k * e.look), null, 3, e.far / scale, []); lists.push(low.length < last.length * .97 ? low : last); }
  const ranges = [], all = []; let at = 0; for (const l of lists) { const same = all.indexOf(l); if (same >= 0) { ranges.push(ranges[same]); all.push(l); continue; } ranges.push([at, l.length]); all.push(l); at += l.length; }
  const out = new Uint32Array(at); all.forEach((l, i) => { if (all.indexOf(l) === i) out.set(l, ranges[i][0]); }); postMessage({ id, index: out, ranges, keep }, [out.buffer, ...(keep ? [keep.buffer] : [])]);
};
