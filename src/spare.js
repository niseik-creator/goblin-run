// Draws everything with no more triangles than can be seen. Each shape gets simpler versions of itself, made beside the game by simple.js,
// and for every picture the plainest one whose difference is smaller than half a point on the screen is used. Shadows use the plainest of all.
import * as THREE from 'three';

/** How far each version may be from the full shape, and how much its light, pattern and bends count. The last one is for shadows. */
const ERRORS = [{ far: .0014, look: 1 }, { far: .0035, look: 1 }, { far: .008, look: 1 }, { far: .014, look: .15 }], SHADOW = ERRORS.length;
/** `slack`: how much may be seen of it, in points; more on a slow device. `fur`: draw the fuzz of figures at all? */
export const spare = { slack: .45, fur: true };

let worker, idle, dead = false, id = 0; const jobs = new Map(), done = new Map(); // geometry -> promise of its ranges
function ask(g, pull) {
  if (done.has(g)) return done.get(g);
  const p = new Promise((ok) => {
    try { worker ||= Object.assign(new Worker(new URL('./simple.js', import.meta.url), { type: 'module' }), {
      onmessage: ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); j(data); clearTimeout(idle); if (!jobs.size) idle = setTimeout(() => { if (!jobs.size) { worker?.terminate(); worker = null; } }, 1500); /* a worker that waits keeps all the memory it ever used */ }, onerror: () => { dead = true; for (const j of jobs.values()) j(null); jobs.clear(); } }); } catch { dead = true; }
    if (dead) return ok(null); const { index, attributes: { position, normal, uv } } = g, f = (a) => a && new Float32Array(a.array), m = { id: ++id, index: index && index.array.slice(), position: f(position), normal: f(normal), uv: f(uv), pull, errors: ERRORS };
    jobs.set(id, ok); worker.postMessage(m, [m.index, m.position, m.normal, m.uv, m.pull].filter(Boolean).map((v) => v.buffer));
  }).then((r) => {
    if (!r) return null; const { index, ranges, keep } = r;
    if (keep) for (const [k, a] of Object.entries(g.attributes)) { const o = new a.array.constructor(keep.length * a.itemSize); keep.forEach((i, j) => { for (let q = 0; q < a.itemSize; q++) o[j * a.itemSize + q] = a.array[i * a.itemSize + q]; }); g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); }
    g.setIndex(new THREE.BufferAttribute(g.attributes.position.count < 65536 ? new Uint16Array(index) : index, 1)); g.setDrawRange(...ranges[0]); return ranges;
  });
  done.set(g, p); return p;
}
/** Where the bones hold each point, as a place: the more two points differ here, the more they part when he bends. */
function pulled(o) {
  const { skinIndex: I, skinWeight: W } = o.geometry.attributes, n = I.count, P = o.skeleton.boneInverses.map((m) => new THREE.Vector3().setFromMatrixPosition(m.clone().invert())), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) { const w = W.getComponent(i, q), p = P[I.getComponent(i, q)]; if (w && p) { out[i * 3] += p.x * w; out[i * 3 + 1] += p.y * w; out[i * 3 + 2] += p.z * w; } }
  return out;
}
/** When every shape asked for so far has its simpler versions: from then on their buffers stay as they are. */
export const spared = () => Promise.all(done.values());
const AT = new THREE.Vector3(), size = new THREE.Vector2();
/** Points on the screen for one metre at the middle of this thing. */
const sharp = (r, camera, o) => { AT.setFromMatrixPosition(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse); r.getDrawingBufferSize(size); return camera.projectionMatrix.elements[5] * size.y / 2 / Math.max(.5, -AT.z); };
const also = (o, k, f) => { const was = Object.hasOwn(o, k) ? o[k] : null; o[k] = was ? (...a) => { was.apply(o, a); f(...a); } : f; };

/** All the meshes below `root` that are worth it. `whole(mesh)`: leave its full shape for the picture close by. `loose`: how many times more may be seen of the difference. Resolves when they are ready. */
export function slim(root, { least = 300, whole = () => false, loose = 1 } = {}) {
  const all = []; root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.userData.slim && !o.userData.box /* has versions already, see world.js */ && (o.castShadow || !whole(o)) && o.geometry.attributes.normal && o.geometry.userData.far === undefined && (o.geometry.index?.count || o.geometry.attributes.position.count) >= least * 3) all.push(o); });
  return Promise.all(all.map((o) => {
    o.userData.slim = true; const g = o.geometry;
    return ask(g, o.isSkinnedMesh ? pulled(o) : null).then((ranges) => {
      if (!ranges) return; const fuzz = !!g.attributes.fur, full = whole(o);
      also(o, 'onBeforeRender', (r, s, camera) => {
        if (o.material.colorWrite === false) return g.setDrawRange(0, 0); // casts a shadow only
        if (fuzz && !spare.fur) return g.setDrawRange(0, 0);
        let k = 0; if (!full) { const px = sharp(r, camera, o); k = SHADOW - 1; while (k > 0 && ERRORS[k - 1].far * px > spare.slack * loose) k--; } g.setDrawRange(...ranges[k]);
      });
      also(o, 'onBeforeShadow', () => g.setDrawRange(...ranges[SHADOW]));
    });
  }));
}

/** Takes a world that one has left out of the graphics memory. Whatever is needed is put back by itself when it is seen again: a phone has room for one world and the castle, not for all of them. */
export function release(root) {
  const seen = new Set(), drop = (t) => { if (t?.isTexture && !t.isRenderTargetTexture && t.image && !seen.has(t)) { seen.add(t); t.dispose(); } };
  root.traverse((o) => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.isInstancedMesh) o.dispatchEvent({ type: 'dispose' });
    for (const m of [o.material].flat()) if (m && !seen.has(m)) { seen.add(m); for (const k in m) if (m[k]?.isTexture) drop(m[k]); for (const k in m.uniforms) drop(m.uniforms[k].value); }
  });
}
