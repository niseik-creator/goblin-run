// Masonry: a shader that lays soft, uneven blocks on any wall that knows where it is in metres, or rounded tiles on a roof, and the walls, towers and loose blocks to build with.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as K from './candy.js';

const { sin, cos, PI, hypot } = Math;
/** The attribute `st`: metres along the wall, metres up, and how much of the masonry shows (0: one plain block of stone). With 2 it is a roof, counted in tiles round it and in rows up. */
export const stone = K.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), {
  head: `attribute vec3 st;varying vec3 vS;
    float hs(vec2 p){p=fract(p*vec2(.1031,.1130)+.37);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
    vec4 laid(vec2 p){p+=vec2(.030*sin(p.y*4.3+p.x*1.1),.026*sin(p.x*2.3+1.)+.012*sin(p.x*6.1));float H=.43,y=p.y/H,j=floor(y),w=.66+.24*hs(vec2(j,3.)),x=p.x/w+hs(vec2(j,9.))*.8+.5*mod(j,2.),i=floor(x),f=x-i;
      float a=.42*(hs(vec2(i,j))-.5),b=1.+.42*(hs(vec2(i+1.,j))-.5);if(f<a){i-=1.;f+=1.;b=a+1.;a=.42*(hs(vec2(i,j))-.5);}else if(f>b){i+=1.;f-=1.;a=b-1.;b=1.+.42*(hs(vec2(i+1.,j))-.5);}
      vec2 h=vec2((b-a)*w,H)*.5,c=vec2((f-(a+b)*.5)*w,(y-j-.5)*H),q=abs(c)-h+.115;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.115;return vec4(smoothstep(-.004,.085,-d),hs(vec2(i+7.,j)),hs(vec2(i,j+31.)),d);}
    vec4 tiled(vec2 p){float r=floor(p.y),f=p.y-r,k=floor(p.x+mod(r,2.)*.5),q=(p.x+mod(r,2.)*.5-k)*2.-1.,e=f-.5*(1.-sqrt(max(0.,1.-q*q*.96)));if(e<0.){r-=1.;e+=1.;k=floor(p.x+mod(r,2.)*.5);q=(p.x+mod(r,2.)*.5-k)*2.-1.;}
      return vec4(smoothstep(0.,.10,e)*(1.-.62*e)*(1.-.30*q*q*q*q),hs(vec2(k+3.,r)),e,abs(q));}`,
  vertex: 'vS=st;',
  color: `bool top=vS.z>1.5;vec4 sl=top?tiled(vS.xy):laid(vS.xy);float sf=min(1.,vS.z)*(1.-smoothstep(.10,.34,max(fwidth(vS.x),fwidth(vS.y))));vec3 sb=diffuseColor.rgb;
    if(top){sb*=mix(1.,(.74+.42*sl.y)*(1.+.30*smoothstep(.5,.06,sl.z)),sf);sb=mix(sb,mix(sb*1.15,vec3(1.,.62,.84),.35),sf*step(.86,fract(sl.y*7.)));sb*=mix(1.,smoothstep(1.02,.62,sl.z)*.55+.45,sf);sb*=mix(1.,.45+.55*smoothstep(0.,.07,sl.z),sf);}else{
    sb*=mix(1.,.80+.34*sl.y,sf);sb*=mix(vec3(1.),mix(vec3(1.08,.97,.90),vec3(.92,.95,1.12),sl.z),.8*sf);
    sb=mix(sb,sb*vec3(.42,.34,.50),(1.-smoothstep(.02,.55,sl.x))*sf);}sb*=1.+.10*(h3(floor(vW*70.))-.5)+.07*sin(vW.x*3.1+2.*sin(vW.y*2.3))*sin(vW.y*2.7+vW.z*2.);diffuseColor.rgb=sb;`,
  emissive: `if(sf>.02){float e=top?.03:.012,m=top?.16:.034;vec4 s1=top?tiled(vS.xy+vec2(e,0.)):laid(vS.xy+vec2(e,0.)),s2=top?tiled(vS.xy+vec2(0.,e)):laid(vS.xy+vec2(0.,e));vec3 su=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),tt=normalize(cross(su,normal)),bb=cross(normal,tt);
      normal=normalize(normal-sf*m*((s1.x-sl.x)/e*tt+(s2.x-sl.x)/e*bb));}
    float rim=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*(.05+.22*rim*vec3(1.05,.9,1.2));`,
});

const tint = new THREE.Color();
/** Gives a geometry its colour, a number or `tone(x, y, z, colour)`, and its place on the wall. */
export function finish(g, tone, st) {
  const p = g.attributes.position, C = new Float32Array(p.count * 3), base = typeof tone === 'function' ? null : new THREE.Color(tone);
  for (let i = 0; i < p.count; i++) { if (base) tint.copy(base); else tone(p.getX(i), p.getY(i), p.getZ(i), tint); C.set([tint.r, tint.g, tint.b], i * 3); }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.index) g.setIndex(Array.from({ length: p.count }, (_, i) => i));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('st', new THREE.BufferAttribute(st || new Float32Array(p.count * 3), 3)); return g;
}
/** Outline of a tower, seen from above, from the back round by the left, the front and the right: a square of half width h with corners of radius r, or a circle of radius h. */
export function outline(h, r = 0, n = 5) {
  const P = []; if (!r) { for (let i = 0; i <= n; i++) { const a = -PI + i / n * PI * 2; P.push([sin(a) * h, cos(a) * h]); } return P; }
  const c = h - r; P.push([0, -h]); for (const [sx, sz, a0] of [[-1, -1, -PI], [-1, 1, -PI / 2], [1, 1, 0], [1, -1, PI / 2]]) for (let i = 0; i <= n; i++) { const a = a0 + i / n * PI / 2; P.push([sx * c + sin(a) * r, sz * c + cos(a) * r]); } P.push([0, -h]); return P;
}
/** A wall that goes up from an outline. `rows`: [height, scale of the outline, masonry]. */
export function shaft(line, rows, tone, laid = 1) {
  const w = line.length, P = [], S = [], I = [], along = [0]; for (let i = 1; i < w; i++) along.push(along[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  rows.forEach(([y, k, m = laid], j) => line.forEach(([x, z], i) => { P.push(x * k, y, z * k); S.push(along[i], y, m); if (j && i) { const a = (j - 1) * w + i - 1; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; if (hypot(line[0][0] - line[w - 1][0], line[0][1] - line[w - 1][1]) < 1e-6) for (let j = 0; j < rows.length; j++) { const a = j * w, b = a + w - 1, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return finish(g, tone, new Float32Array(S));
}
/** One loose block with soft edges, w x h x d. */
export function block(w, h, d, tone, { at = [0, 0, 0], rot = [0, 0, 0], soft = .3, seg = 1 } = {}) { return K.move(finish(new RoundedBoxGeometry(w, h, d, seg, Math.min(w, h, d) * soft), tone), at, rot); }
/** A straight wall from a to b ([x, z]) whose top runs from ya to yb, `thick` deep, with masonry on both sides. */
export function curtain([ax, az], [bx, bz], foot, ya, yb, thick, tone) {
  const l = hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(l)), yaw = Math.atan2(-(bz - az), bx - ax), out = [];
  for (const s of [1, -1]) {
    const P = [], S = [], I = [], N = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const t = i / n, x = s * (t - .5) * l, top = s > 0 ? ya + (yb - ya) * t : yb + (ya - yb) * t; P.push(x, foot + (top - foot) * j / 4, s * thick / 2); S.push(x + 40, foot + (top - foot) * j / 4, 1); N.push(0, 0, s); if (i && j) { const a = (j - 1) * (n + 1) + i - 1; I.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); out.push(finish(g, tone, new Float32Array(S)));
  }
  return out.map((g) => K.move(g, [(ax + bx) / 2, 0, (az + bz) / 2], [0, yaw, 0]));
}
