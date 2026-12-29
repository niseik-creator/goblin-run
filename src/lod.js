// Makes simpler versions of the scenery for when it is far away. Runs beside the game, so that nothing stutters meanwhile.
import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** Largest difference in shape, in metres. */
const ERROR = .02;
onmessage = async ({ data: { id, index, position, normal, color } }) => {
  const look = new Float32Array(position.length * 2); index = new Uint32Array(index);
  for (let i = 0; i < position.length; i++) { const at = Math.floor(i / 3) * 6 + i % 3; if (color) look[at] = color[i]; look[at + 3] = normal[i]; }
  await M.ready; const [low] = M.simplifyWithAttributes(index, position, 3, look, 6, [.6, .6, .6, .25, .25, .25], null, 3 * Math.floor(index.length / 30), ERROR / M.getScale(position, 3), []);
  postMessage({ id, low }, [low.buffer]);
};
