// Pictures of the figure one is, flying and seen from behind (or, on the way home, from the front), in the clothes worn right now. They are taken in the light of the vortex
// just before the journey, and shown by it one after the other: while a world is being built, the figure itself cannot move.
import * as THREE from 'three';

export const COLS = 5, ROWS = 4;
const W = 288, H = 352, N = COLS * ROWS, LOOP = 1.25, TALL = { flora: 2.52, bolle: 2.76, stilk: 3.62 };
/** Draws all the pictures into `canvas`. `ink`: the colour of the light ahead. */
export function portrait(renderer, scene, hemi, sun, figure, canvas, ink, front = false) {
  const w = W * COLS, h = H * ROWS, ctx = canvas.getContext('2d'), out = new ImageData(W, H), px = new Uint8Array(W * H * 4), target = new THREE.WebGLRenderTarget(W, H, { samples: 4, resolveDepthBuffer: false }); target.isXRRenderTarget = true; target.texture.colorSpace = THREE.SRGBColorSpace; target.texture.internalFormat = 'RGBA8'; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const tall = TALL[figure.figure.id] || 2.6, cam = new THREE.PerspectiveCamera(30, W / H, .1, 60), hidden = scene.children.filter((o) => o.visible && o !== figure && o !== hemi && o !== sun);
  const was = { p: figure.position.clone(), r: figure.rotation.clone(), s: figure.scale.clone(), bg: scene.background, near: scene.fog?.near, far: scene.fog?.far, sun: sun.position.clone(), aim: sun.target.position.clone(), c: sun.color.clone(), i: sun.intensity, sky: hemi.color.clone(), low: hemi.groundColor.clone(), h: hemi.intensity, k: sun.shadow.intensity, a: renderer.getClearAlpha(), cc: renderer.getClearColor(new THREE.Color()), auto: renderer.autoClear, shadow: renderer.shadowMap.needsUpdate };
  for (const o of hidden) o.visible = false; scene.background = null; if (scene.fog) { scene.fog.near = 900; scene.fog.far = 1000; }
  // The light comes from where he is going, and a little from above behind him
  hemi.color.set(0xfff0fa); hemi.groundColor.set(ink); hemi.intensity = 2.3; sun.color.set(0xfff2dc); sun.intensity = 2.6; sun.position.set(-3, front ? 6 : 9, front ? 6 : -3.4); sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld(); sun.shadow.intensity = 0;
  figure.scale.setScalar(1); figure.rotation.set(1.05, 0, 0); figure.position.set(0, -tall / 2 * Math.cos(1.05), -tall / 2 * Math.sin(1.05)); /* seen from behind and above: her back, the hair and the dress */ cam.position.set(0, front ? .10 : .61, front ? .995 : -.79).multiplyScalar(1.76 * tall + .95); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  if (figure.mane) figure.mane.fresh = true; const dt = LOOP / N; renderer.setClearColor(0, 0); renderer.autoClear = true;
  for (let i = -N; i < N; i++) { // the first round only lets the hair find its swing
    for (let k = 0; k < 2; k++) { figure.unseen = 0; figure.soar(((i + N + (k + 1) / 2 - .5) % N) / N, dt / 2, front); } if (i < 0) continue;
    renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, W, H, px); settle(px, out.data, W, H); ctx.putImageData(out, i % COLS * W, Math.floor(i / COLS) * H); // one at a time: all of them at once is more than a phone may have to spare
  }
  renderer.setRenderTarget(null); target.dispose();
  for (const o of hidden) o.visible = true; scene.background = was.bg; if (scene.fog) { scene.fog.near = was.near; scene.fog.far = was.far; } renderer.setClearColor(was.cc, was.a); renderer.autoClear = was.auto; renderer.shadowMap.needsUpdate = was.shadow;
  hemi.color.copy(was.sky); hemi.groundColor.copy(was.low); hemi.intensity = was.h; sun.color.copy(was.c); sun.intensity = was.i; sun.position.copy(was.sun); sun.target.position.copy(was.aim); sun.shadow.intensity = was.k;
  figure.position.copy(was.p); figure.rotation.copy(was.r); figure.scale.copy(was.s); figure.still();
}
/** What the renderer gives is upside down and has its soft edges mixed with black: put right here. */
export function settle(px, d, w, h) { for (let y = 0; y < h; y++) for (let x = 0, a = (h - 1 - y) * w * 4, b = y * w * 4; x < w; x++, a += 4, b += 4) { const k = px[a + 3], m = k && k < 255 ? 255 / k : 1; d[b] = px[a] * m; d[b + 1] = px[a + 1] * m; d[b + 2] = px[a + 2] * m; d[b + 3] = k; } }
