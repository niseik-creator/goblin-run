// Makes simpler versions of the scenery for when it is far away. Runs beside the game, so that nothing stutters meanwhile.
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** Largest difference in shape, in metres. */
const FINE = .005, ERROR = .02, FAR = .055; // the second for what is so far away that this is a point or two on the screen
onmessage = async ({ data: { id, index, position, normal, color } }) => {
  const look = new Float32Array(position.length * 2); index = new Uint32Array(index);
  for (let i = 0; i < position.length; i++) { const at = Math.floor(i / 3) * 6 + i % 3; if (color) look[at] = color[i]; look[at + 3] = normal[i]; }
  await M.ready; const size = M.getScale(position, 3), less = (from, error, w) => M.simplifyWithAttributes(from, position, 3, look, 6, w, null, 3 * Math.floor(from.length / 30), error / size, [])[0];
  // The first is what one sees close by: no difference larger than a point on the screen
  const fine = less(index, FINE, [.6, .6, .6, .25, .25, .25]), low = less(index, ERROR, [.6, .6, .6, .25, .25, .25]), far = less(low, FAR, [.3, .3, .3, .2, .2, .2]);
  postMessage({ id, fine, low, far }, [fine.buffer, low.buffer, far.buffer]);
};
