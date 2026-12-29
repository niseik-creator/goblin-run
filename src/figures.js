// The four figures. They share skeleton, movements and wardrobe; what differs is proportions, headgear, ears, nose and skin.
// `own`: shapes and materials of his own, see bolle.js. `keeps`: he always wears the clothes he has; there is no button for new ones.
// `tuck`: runs and jumps in his own way (see STRIDE and LEAP). `pace`: top speed. `roof` is the underside of a wide hat [height in the head, radius]: hands stay below it.
// Lengths are added to the goblin's own measurements (figure.json), `girth` is [width, depth, forward] at a height of the shirt.
import { curve } from './geo.js';
import { HAT as BOLLE_HAT } from './bolle.js';
const look = (hat, cloth, gold, scarf, boot, belt, hatPattern, clothPattern) => ({ hat, cloth, gold, scarf, boot, belt, hatPattern, clothPattern });
const BASE = { rise: 0, up: 0, skirt: 1, girth: null, head: 1, scarf: 1, stance: 0, hip: 0, leg: 1, knee: null, gait: 1, splay: 0, arm: { upper: .2741, fore: .20, thick: 1, sleeve: [1, 1] }, hat: null, cap: 'wizard', roof: null, tuck: false, pace: 1, ears: 'long', droop: 0, nose: null, eyes: { x: .1, y: .02, k: [1, 1.3], c: 0xffe36b }, skin: 0x2fc4f4, shape: {}, outfit: null };
const make = (o) => ({ ...BASE, ...o });

export const FIGURES = [
  make({ id: 'gnist', name: 'Gnist', line: 'Troldmanden' }),
  make({
    id: 'stilk', name: 'Stilk', line: 'Høj og ranglet', rise: .44, up: .17, skirt: 1.1, girth: curve([[.5, .84, .84, 0], [.815, .72, .72, 0], [1.0, .78, .78, 0], [1.215, .92, .92, 0]]), head: .92, scarf: .92, hip: -.045, stance: -.03, leg: .7, knee: [.435, .41], gait: .825,
    arm: { upper: .43, fore: .35, thick: .68, sleeve: [.84, 1.12] }, ears: 'long', droop: -42, nose: 'long', roof: [.08, .58], tuck: true, pace: 1.15, skin: 0x7fe05a, eyes: { x: .078, y: .045, k: [.95, 1.75], c: 0xfff0a0 },
    hat: [[0, .3101, .005, .305], [.09, .45, -.005, .282], [.18, .60, -.02, .255], [.29, .80, -.03, .222], [.4, .98, -.02, .192], [.52, 1.15, -.05, .162], [.64, 1.27, -.15, .136], [.76, 1.28, -.29, .112], [.88, 1.19, -.40, .086], [1, 1.07, -.45, .055]],
    shape: { shX: .165, brimR: .54, brimFront: .10, brimSide: .15, earL: .66, earT: .09, bootW: .80, bootH: .95, bootL: 1.04, scarfHF: .15 },
    outfit: look('#ff8d22', '#f7622c', '#fff0b0', '#36b4ff', '#7c4428', '#8c4420', 'stripes', 'stripes'),
  }),
  make({
    id: 'bolle', name: 'Bolle', line: 'Lille og tyk', own: true, keeps: true, rise: -.105, up: .05, skirt: 1.1, head: 1.1, scarf: 1.13, hip: -.005, stance: .012, leg: 1.16, gait: .82, splay: 8,
    arm: { upper: .20, fore: .14, thick: 1.08, hand: .95, sleeve: [1.26, .80] }, cap: 'cone', skin: 0xf0946e, eyes: { x: .114, y: .064, k: [1.46, 1.58], c: 0xfff3b8 }, hat: BOLLE_HAT,
    shape: { headY: .515, scarfHB: .148, scarfYB: 1.312, scarfYF: 1.203, shX: .30, shY: .235, earL: .55, earX: .295, earY: .062, bootW: .86, bootH: .89, bootL: .80 }, droop: -28,
    outfit: { ...look('#2aab98', '#2aab98', '#f2c14e', '#c4508e', '#7e4218', '#8c420a', 'swirls', 'confetti'), sweet: '#d9688f', cream: '#f3e0e1', mint: '#8fd6c6', spots: ['#ec8fb4', '#f3e2a4', '#58bd9c', '#8fcf94'], dots: ['#e2629a', '#2aa6c6', '#f0c653', '#a282cc', '#f08cae', '#a6d6a0', '#f2c09a'], yarn: ['#e87090', '#cc5c9c', '#8a66ae'] },
  }),
  make({
    id: 'flora', name: 'Flora', line: 'Svampefeen', rise: .05, up: .01, skirt: 1.12, girth: curve([[.48, 1.72, 1.6, 0], [.6, 1.42, 1.36, 0], [.72, 1.06, 1.04, 0], [.815, .84, .84, 0], [1.0, .84, .84, 0], [1.215, .95, .95, 0]]), head: 1, scarf: .94, hip: -.035, stance: -.03, leg: .8,
    arm: { upper: .285, fore: .215, thick: .78, sleeve: [1.02, .72] }, cap: 'mushroom', roof: [.03, .70], ears: 'elf', skin: 0xc79bff, eyes: { x: .112, y: .015, k: [1.15, 1.6], c: 0xffc4f0 },
    hat: [[0, .115, 0, .640], [.05, .18, 0, .685], [.14, .28, 0, .685], [.28, .42, -.006, .635], [.44, .55, -.014, .53], [.6, .65, -.024, .395], [.76, .715, -.034, .25], [.9, .745, -.04, .12], [1, .752, -.042, .04]],
    shape: { shX: .175, earL: .36, earT: .07, earX: .30, earY: -.01, bootW: .78, bootH: .9, bootL: .82 },
    outfit: look('#ff4f9e', '#ff74b4', '#fff0f4', '#2fc9c0', '#8144c4', '#ffc94a', 'dots', 'flowers'),
  }),
];
