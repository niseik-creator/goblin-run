// The logo of the start screen as a thing: the same letters of jelly and sugar but without its cloud, for they sit right on the wall, traced in the picture (892 x 1028 points) and blown up into soft bodies.
import * as THREE from 'three';
import * as K from './candy.js';
import { sculpt, smooth } from './geo.js';

const { min, max, sqrt, hypot, round, sin, cos, PI } = Math;
/** Outlines in points of the picture, drawn as closed soft lines; the second one is the hole. */
const T = {
  w: ['95,227 103,212 127,201 148,195 162,201 177,233 192,256 196,240 202,228 218,227 233,220 245,227 254,244 262,261 267,240 270,203 273,169 290,157 317,148 329,160 329,190 325,267 319,337 307,360 273,368 257,357 247,335 240,314 237,333 234,367 220,380 193,385 177,373 140,307 105,247'],
  r: ['452,163 463,148 480,151 498,155 507,167 522,156 543,149 562,158 568,180 564,206 553,215 538,208 525,217 519,240 522,277 524,310 513,325 483,329 462,322 457,280 453,220'],
  l: ['575,123 580,101 595,93 615,98 633,102 639,115 636,167 627,247 624,288 636,299 641,315 637,331 617,339 587,335 567,325 562,303 567,247 572,163'],
  d: ['716,123 723,101 740,100 775,115 782,133 778,207 770,267 769,307 784,314 791,327 786,345 770,354 748,355 733,346 721,335 703,343 680,345 653,327 633,293 627,257 637,223 660,197 687,186 709,184 713,173', '687,243 703,235 713,247 711,273 696,295 683,287 680,267'],
  f: ['463,410 468,402 480,396 487,373 500,347 523,332 553,332 577,343 586,360 583,375 570,377 553,371 537,375 529,388 533,399 557,400 567,411 565,423 553,433 529,439 530,463 533,495 523,505 497,508 473,507 468,497 473,467 476,440 465,427'],
  S: ['155,560 167,527 193,498 233,487 260,495 277,505 290,498 303,502 308,525 311,560 303,575 287,573 275,559 263,547 240,543 222,552 221,566 233,583 277,617 293,643 299,677 287,710 257,733 217,740 180,733 157,717 137,697 122,687 117,670 127,657 148,651 157,661 163,675 190,687 217,682 231,665 226,648 200,627 167,593'],
  F: ['425,597 430,585 447,581 455,553 467,522 490,504 517,501 540,508 551,523 547,541 533,545 515,545 504,555 505,573 515,579 533,579 543,597 538,617 527,625 503,629 501,657 503,703 499,727 477,735 443,735 428,725 430,683 437,640 435,622 427,613'],
  i: ['554,575 563,567 580,570 604,581 608,603 609,657 613,698 603,711 573,714 547,708 543,692 548,637'],
  star: ['593,490 604,511 625,519 612,535 612,558 590,549 565,553 572,533 558,513 582,511'],
  e: ['613,620 617,580 637,547 667,531 700,530 733,545 752,577 750,610 728,631 700,643 674,650 680,664 700,672 727,668 750,650 770,638 783,643 787,660 777,683 753,707 727,722 693,727 660,713 630,687 615,653', '673,605 677,588 693,578 705,585 703,595 690,602'],
  arrow: ['260,792 285,772 308,753 313,774 373,772 400,765 467,747 533,729 583,725 633,728 683,742 703,752 707,737 730,756 752,773 727,791 701,807 698,791 650,774 587,769 533,775 467,792 400,805 377,808 323,804 315,821 287,807'],
  drip: ['241,810 252,785 303,749 317,753 320,767 373,763 467,738 533,721 587,717 640,721 697,737 713,733 758,770 759,798 721,830 718,863 725,893 728,915 712,925 696,903 702,870 699,835 680,818 653,817 648,857 655,900 654,923 640,932 628,913 631,887 629,827 617,807 580,805 557,817 554,870 563,927 560,952 543,958 528,930 533,887 529,823 513,811 453,825 444,843 446,880 436,891 427,877 430,843 419,831 360,842 324,851 318,877 323,917 320,944 303,951 289,927 294,897 295,863 286,845 253,827'],
  o: ['459,245 454,285 436,318 409,337 378,338 350,322 329,290 321,251 326,211 344,178 371,159 402,158 430,174 451,206', '407,247 403,269 394,280 383,276 376,259 376,235 383,218 394,214 403,225'],
  p: ['462,436 456,464 440,487 416,499 390,499 366,487 350,464 344,436 350,408 366,385 390,373 416,373 440,385 456,408', '417,437 414,452 406,461 397,458 392,445 392,429 398,416 406,413 414,422'],
  q: ['433,629 428,667 410,698 384,716 353,717 324,702 304,673 295,635 300,597 318,566 344,548 375,547 404,562 424,591', '379,632 376,654 368,665 359,661 354,644 354,620 360,603 368,599 376,610'],
};
/** Metres to a point of the picture, its middle, and the lowest point of the drips. */
export const POINT = 3.4 / 934; const MID = 447, LOW = 962;

const jelly = K.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), {
  head: 'attribute vec3 under;attribute vec4 kind;varying vec3 vU,vN;varying vec4 vK;float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float grain(vec3 q){vec3 p=mat3(.80,.36,-.48,-.60,.48,-.64,0.,.80,.60)*q,c=floor(p),f=fract(p)-.5;return smoothstep(.60,.12,length(f+.34*(vec3(hh(c+1.),hh(c+2.),hh(c+3.))-.5)))*(.40+.60*hh(c));}', vertex: 'vU=under;vK=kind;vN=normal;',
  // kind: how far in from the edge in points, gloss, sugar, wool
  color: `vec3 n0=normalize(vN),face=diffuseColor.rgb;float lid=smoothstep(.5,3.,vK.x),sg=vK.z,gl=vK.y,e0=vK.x,px=max(fwidth(vW.x),fwidth(vW.y));vec2 dir=normalize(n0.xy+vec2(1e-4));float slope=smoothstep(.02,.12,length(n0.xy));
    float ul=slope*dot(dir,vec2(-.80,.60)),lr=slope*dot(dir,vec2(.62,-.78));
    face*=mix(1.,.80+.10*sin(vW.x*4.+vW.y*2.)+.55*smoothstep(26.,9.,e0)*smoothstep(-.2,.9,lr),gl); // clear in the middle, full of light where it leaves the jelly
    face=mix(face,vU*.7+face*.3,gl*smoothstep(1.5,3.,e0)*smoothstep(8.,6.5,e0)*.75); // the thin dark line inside the rim
    float g1=grain(vW*95.),g2=grain(vW*48.+7.),fine=smoothstep(.02,.008,px);
    face=mix(face,face*mix(1.,.72+.75*g1,fine),sg);face=mix(face,mix(face*1.25,vec3(1.,.90,1.),.42),sg*(.75*smoothstep(15.,3.,e0)+.95*smoothstep(.42,.75,g2)*fine));
    vec3 low=vU*(.80+1.1*smoothstep(.1,-.9,n0.y)*gl);diffuseColor.rgb=mix(low,face,lid);
    float wool=vK.w,w1=mix(.5,h3(floor(vW*140.)),smoothstep(.012,.005,px)),w2=sin(vW.x*9.+3.*sin(vW.y*7.))*sin(vW.y*11.+2.*sin(vW.x*8.));diffuseColor.rgb*=1.+wool*(.16*(w1-.5)+.06*w2);`,
  rough: 'roughnessFactor=mix(mix(1.,.25,gl),.75,sg);',
  emissive: `vec3 body=diffuseColor.rgb;normal=normalize(normal+sg*fine*.35*(vec3(g1,g2,.5)-.5));
    totalEmissiveRadiance+=body*(gl*(.22+.60*lid*smoothstep(26.,8.,e0)*smoothstep(.2,.9,lr))+sg*.34+wool*.24);
    float streak=smoothstep(8.5,10.5,e0)*smoothstep(17.5,15.,e0)*smoothstep(.62,.86,ul)+.55*smoothstep(8.5,10.,e0)*smoothstep(13.5,12.,e0)*smoothstep(.93,.985,lr);
    float rim=smoothstep(.8,2.,e0)*smoothstep(5.2,3.6,e0);
    totalEmissiveRadiance+=gl*lid*(vec3(1.,.98,1.)*.85*streak+(body+.12)*rim*(.35+.75*max(0.,ul)+.35*max(0.,lr)));
    totalEmissiveRadiance+=gl*lid*smoothstep(9.,18.,e0)*(.5*smoothstep(.80,.93,grain(vW*58.)))*smoothstep(.02,.009,px); // glitter in the jelly
    totalEmissiveRadiance+=sg*lid*smoothstep(.62,.85,g2)*fine*(.12+.5*pow(.5+.5*sin(uTime*1.8+vW.x*41.+vW.y*67.),5.))*vec3(1.,.9,1.);
    totalEmissiveRadiance+=wool*body*.6*pow(1.-max(0.,dot(normalize(vNormal),normalize(vViewPosition))),2.);`,
});

/** Distance to the edge of a traced shape, positive inside, from a grid with `h` points between its lines. */
function field(lines, h, pad) {
  const P = lines.map((s) => { const q = s.split(' ').map((e) => { const [x, y] = e.split(',').map(Number); return new THREE.Vector3(x - MID, LOW - y, 0); }); return new THREE.CatmullRomCurve3(q, true, 'centripetal').getPoints(q.length * 2).slice(0, -1); });
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P[0]) { x0 = min(x0, p.x); x1 = max(x1, p.x); y0 = min(y0, p.y); y1 = max(y1, p.y); } x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const w = Math.ceil((x1 - x0) / h) + 2, m = Math.ceil((y1 - y0) / h) + 2, F = new Float32Array(w * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * h, y = y0 + j * h; let d = 1e9, inside = false;
    for (const L of P) for (let a = 0, b = L.length - 1; a < L.length; b = a++) { const p = L[a], q = L[b], ux = q.x - p.x, uy = q.y - p.y, X = x - p.x, Y = y - p.y, t = max(0, min(1, (X * ux + Y * uy) / (ux * ux + uy * uy || 1))), e = (X - ux * t) ** 2 + (Y - uy * t) ** 2; if (e < d) d = e; if ((p.y > y) !== (q.y > y) && X < ux * Y / uy) inside = !inside; }
    F[j * w + i] = inside ? sqrt(d) : -sqrt(d);
  }
  const at = (x, y) => { const u = max(0, min(w - 1.001, (x - x0) / h)), v = max(0, min(m - 1.001, (y - y0) / h)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + w] * (1 - a) + F[k + w + 1] * a) * b; };
  return { at, box: [x0, x1, y0, y1] };
}
const rgb = (c) => new THREE.Color(c).toArray(), smax = (a, b, k) => { const h = max(0, min(1, .5 + .5 * (a - b) / k)); return b + (a - b) * h + k * h * (1 - h); };
/** Puts the colours on a body; `edge(x, y, z)`: how far in from its edge a point is. */
function paint(g, face, under, edge, [gloss, sugar, wool], tips) {
  const p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), U = new Float32Array(n * 3), Q = new Float32Array(n * 4), a = rgb(face), b = rgb(under); for (let i = 0; i < n; i++) { C.set(a, i * 3); U.set(b, i * 3); Q.set([edge(p.getX(i), p.getY(i), p.getZ(i)), gloss, sugar, wool], i * 4); }
  if (tips) for (let i = 0; i < n; i++) { const k = smooth(tips[1], tips[2], p.getY(i)), c = rgb(tips[0]); for (let q = 0; q < 3; q++) { C[i * 3 + q] += (c[q] - C[i * 3 + q]) * k; U[i * 3 + q] += (c[q] * .7 - U[i * 3 + q]) * k; } }
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('under', new THREE.BufferAttribute(U, 3)); g.setAttribute('kind', new THREE.BufferAttribute(Q, 4)); if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i)); return g;
}
const BASE = 32, LID = 76; // where the letters begin, at the wall, and the height of their upper edge
/** A letter: a body that leans a little down to the left behind its face, as in the picture. `puff`: how much the face bulges, over how many points. */
function body(name, face, under, { puff = 11, over = 26, sugar = 0, lid = LID, base = BASE, lean = 1, step = 7.7, inner = 0, tips } = {}) {
  const { at, box: [x0, x1, y0, y1] } = field(T[name], 5, 30), shift = (z) => max(0, lid - z) / (LID - BASE) * lean, d = (x, y, z) => { const s = shift(z); return at(x + 10 * s, y + 27 * s); };
  const top = (e) => { const q = 1 - max(0, min(1, (e - (sugar ? 0 : 5)) / over)); return lid + (sugar ? -7 : 0) + puff * sqrt(max(0, 1 - q * q)); };
  let g = sculpt((x, y, z) => { const e = d(x, y, z), w = sugar && z < lid - 12 ? e + 6 : e; return smax(-w, (z - top(e)) * .9, 5); }, [x0, y0 - 6, base], [x1, y1, lid + puff + 9], step);
  return paint(g, face, under, (x, y, z) => (sugar ? (z > lid - 7 ? max(3.2, d(x, y, z)) : 0) : z > lid - 8 - inner ? max(0, d(x, y, z)) + inner : 0), [sugar ? 0 : 1, sugar, 0], tips);
}
const placed = (g, x, y, z, r, turn = 0) => g.rotateZ(turn).scale(r, r, r).translate(x - MID, LOW - y, z);
function star(x, y, r, turn) {
  const P = [], I = []; P.push(0, 0, .42, 0, 0, -.2); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, q = i % 2 ? .47 : 1; P.push(cos(a) * q, sin(a) * q, 0); I.push(0, 2 + i, 2 + (i + 1) % 10, 1, 2 + (i + 1) % 10, 2 + i); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); return paint(placed(g, x, y, BASE + 6, r, turn), 0xf3bd4a, 0x9a6a1c, () => 12, [.55, 0, 0]);
}
const pearl = (x, y, r, c) => K.merge([paint(placed(new THREE.SphereGeometry(1, 14, 10), x, y, BASE + 8, r), c, c, () => 30, [1, 0, 0]), paint(placed(new THREE.SphereGeometry(.24, 7, 5), x - r * .32, y - r * .40, BASE + 8 + r * .78, r), 0xffffff, 0xffffff, () => 30, [1, 0, 0])]);

/** The sign, 2.95 wide and 3.4 high: its lowest point is at y = 0, its middle at x = 0, its back at z = 0, and it looks towards +z. One mesh. */
export function makeLogo() {
  const G = [];
  G.push(body('w', 0x0f8f8c, 0x1d3a63), body('o', 0xff9ac4, 0x7a1450, { sugar: 1, puff: 26, over: 30 }), body('r', 0xe3bd2e, 0xb8780c), body('l', 0x1597cd, 0x1b4f9a), body('d', 0x5cab1c, 0x2f5a16),
    body('p', 0xff8a2a, 0x651244, { sugar: 1, puff: 22, over: 26, step: 6 }), body('f', 0xb04fa6, 0x6a1a6a), body('S', 0xd873b4, 0x74247c), body('q', 0xe88a0c, 0x8a3a10), body('F', 0x1690bd, 0x24366e), body('i', 0x70bb1a, 0x2c4d12), body('star', 0xf4587f, 0x2f4a18, { step: 5, over: 18, puff: 8 }), body('e', 0x7c42c4, 0x35105e, { sugar: 1, puff: 26, over: 30 }));
  G.push(body('drip', 0x4d1a68, 0x3c1150, { lid: 66, lean: .35, puff: 9, over: 16, step: 8, inner: 4, tips: [0xa56cc4, 130, 20] }), body('arrow', 0xf0668e, 0x4d1550, { sugar: .55, base: 58, lid: 82, lean: .2, puff: 11, over: 18, step: 8 }));
  G.push(star(204, 129, 17, .1), star(452, 93, 12, -.1), star(124, 427, 23, .15), star(758, 458, 23, -.15), pearl(122, 484, 12, 0xf070b8), pearl(666, 449, 15, 0x86b8dc), pearl(196, 782, 11, 0xb04a90));
  const g = K.merge(G).translate(0, 0, -BASE - 4).scale(POINT, POINT, POINT); const m = new THREE.Mesh(g, jelly); m.castShadow = m.receiveShadow = true; return m;
}
