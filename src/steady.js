// Calm surfaces in motion. Import before anything is drawn: it changes two pieces of the standard shaders.
import { ShaderChunk } from 'three';

const swap = (chunk, from, to) => { const s = ShaderChunk[chunk], t = s.replace(from, to); if (s === t) console.warn('steady: nothing to change in', chunk); ShaderChunk[chunk] = t; };

// The standard filter turns its samples by a random angle for every pixel of the screen. A figure running across that pattern flickers.
// Nine fixed samples, the middle ones weighing most, are just as soft and stand still.
const tap = (x, y) => `texture(shadowMap,vec3(shadowCoord.xy+vec2(${x}.,${y}.)*radius*.62,shadowCoord.z))`;
swap('shadowmap_pars_fragment', /float phi = interleavedGradientNoise[^;]*;\s*shadow = \([\s\S]*?\) \* 0\.2;/,
  `shadow=(${tap(0, 0)}*4.+(${[[1, 0], [-1, 0], [0, 1], [0, -1]].map((a) => tap(...a)).join('+')})*2.+${[[1, 1], [-1, 1], [1, -1], [-1, -1]].map((a) => tap(...a)).join('+')})/16.;`);

// The weave of the cloth and the grain of the leather are finer than a pixel at a distance: read them a little softer
swap('bumpmap_pars_fragment', /texture2D\( bumpMap, ([^)]*) \)/g, 'texture2D( bumpMap, $1, SOFTER )');
swap('bumpmap_pars_fragment', 'uniform float bumpScale;', 'uniform float bumpScale;\n#define SOFTER 1.0');
