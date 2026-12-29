// The totem pole: thirteen faces on one axle, each a link of its own that can turn alone. totemshape.js works out the shapes beside the game;
// here they get their material, and the star learns to jump. Every link is one draw call, with as few triangles as nobody notices.
import * as THREE from 'three';
import { U } from './candy.js';
import { smooth } from './geo.js';
import { spare } from './spare.js';

const { sin, cos, PI, max, min, sqrt, exp, floor } = Math, TAU = PI * 2;
/** Every link has its own, only to light up by itself; the program is one and the same. */
function material(uTiles, uGlow) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), head = 'varying vec3 vR,vO;varying vec4 vK;varying vec2 vT;';
  m.customProgramCacheKey = () => 'totem';
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uTiles = uTiles; s.uniforms.uGlow = uGlow;
    s.vertexShader = `attribute vec4 tk;attribute vec2 td;${head}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;vO=normal;vK=tk;vT=td;');
    s.fragmentShader = `uniform float uTime,uGlow;uniform mediump sampler2DArray uTiles;uniform mat3 normalMatrix;${head}\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float k=vK.x,hi=.5;vec3 E=normalize(vViewPosition),shine=vec3(0.);
      if(k<5.5){ vec3 px=dFdx(vR),py=dFdy(vR),T,B;vec2 q,a,b;
        if(vT.x>.5){float r2=max(.0004,dot(vR.xz,vR.xz)),f=vT.x/6.28318;q=vec2(atan(vR.x,vR.z)*f,vR.y*vT.y);a=vec2((vR.z*px.x-vR.x*px.z)/r2*f,px.y*vT.y);b=vec2((vR.z*py.x-vR.x*py.z)/r2*f,py.y*vT.y);T=vec3(vR.z,0.,-vR.x)/sqrt(r2);B=normalize(cross(normalize(vO),T)+vec3(0.,1e-4,0.));}
        else{vec3 n=abs(vO);if(n.z>=n.x&&n.z>=n.y){q=vR.xy;a=px.xy;b=py.xy;T=vec3(1,0,0);B=vec3(0,1,0);}else if(n.x>=n.y){q=vR.zy+.37;a=px.zy;b=py.zy;T=vec3(0,0,1);B=vec3(0,1,0);}else{q=vR.xz+.71;a=px.xz;b=py.xz;T=vec3(1,0,0);B=vec3(0,0,1);}q*=vT.y;a*=vT.y;b*=vT.y;}
        vec4 t=textureGrad(uTiles,vec3(q,floor(k+.5)),a,b);hi=t.r;vec2 g=(t.gb*2.-1.)*vK.w;if(vT.x>.5)g.y=-g.y*sign(dot(B,vec3(0,1,0))+.001)*-1.;normal=normalize(normal-normalMatrix*(T*g.x+B*g.y)*.9);
        diffuseColor.rgb*=1.+vK.w*(hi-.62)*.62;
        float on=smoothstep(1.02-vK.y,1.04-vK.y,t.a)*step(.001,vK.y);shine+=on*(.62+.38*sin(uTime*1.5+dot(vR,vec3(37.,51.,43.))+vViewPosition.x*8.))*vec3(1.,.95,.92);}
      float edge=1.-max(0.,dot(normal,E)),key=dot(normal,normalize(vec3(.62,.50,.60)));
      float gl=pow(max(0.,dot(normal,normalize(vec3(.40,.60,.70)))),k>5.5?46.:9.);
      if(k<5.5){shine+=diffuseColor.rgb*vK.z*(edge*edge*.95+.10)*(.45+.75*hi)*smoothstep(-.9,.6,key)+gl*.05*vK.z;if(k>.1&&k<.4){float g2=pow(max(0.,dot(normal,normalize(vec3(.45,.62,.64)))),16.);shine+=vec3(.95,.72,.64)*(g2*.17+pow(edge,2.5)*.10*smoothstep(-.6,.6,key));diffuseColor.rgb*=mix(.72,1.22,smoothstep(-.4,.9,key));}} // chocolate has a soft gleam
      else if(k<6.5)shine+=gl*vK.z+pow(edge,3.)*.12*vK.z;
      else if(k<8.5){float r=length(vT);vec3 iris=diffuseColor.rgb;
        if(k<7.5){float big=step(7.2,k),R=mix(.70,.86,big);float in_=smoothstep(R+.03,R-.03,r),pu=smoothstep(.36,.31-.14*big,r)*(1.-.18*big),ring=smoothstep(R*.70,R,r);vec3 c=iris*(.62+.85*smoothstep(.45,-.65,vT.y))*(1.-.55*ring)*(.88+.12*sin(atan(vT.y,vT.x)*26.));diffuseColor.rgb=mix(mix(vec3(.93,.88,.82)*(1.-.35*smoothstep(.75,1.,r)),c,in_),vec3(.012,.007,.012),pu);diffuseColor.rgb*=1.-.45*smoothstep(.35,1.,vT.y);}
        else{diffuseColor.rgb=vec3(.014,.009,.014);shine+=iris*smoothstep(.2,-.8,vT.y)*.35;}
        shine+=vec3(1.)*(smoothstep(.24,.17,length(vT-vec2(.26,.34)))+.55*smoothstep(.12,.07,length(vT-vec2(-.30,-.28))));shine+=pow(edge,3.)*.15;}
      else{ // jelly: brightest where the light has passed through, a sharp gleam, bubbles and glitter inside
        vec3 p=vR*13.,c=floor(p);float h=hash13(c),bub=smoothstep(.36,.30,length(fract(p)-.5-.18*(vec3(h,fract(h*7.),fract(h*13.))-.5)))*step(.90,h);vec3 p2=vR*40.,c2=floor(p2);float h2=hash13(c2),gr=step(length(fract(p2)-.5),.40)*step(.91,h2);
        float under=smoothstep(.55,-.9,key);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*diffuseColor.rgb*1.1,.45*(1.-edge)*smoothstep(-.4,.7,key));
        shine+=diffuseColor.rgb*(.04+.30*under+.38*pow(edge,1.6))+vec3(1.)*(pow(edge,3.)*.26+.05)+gl*.85+.35*pow(max(0.,dot(normal,normalize(vec3(-.5,.35,.75)))),60.)+bub*.10+gr*(.50+.40*sin(uTime*2.+h2*300.))*vec3(1.,.97,.9);}
      vec3 lamp=mix(vec3(.17,.145,.20),vec3(1.02,.98,.93),smoothstep(-.85,.85,key))+vec3(.16,.10,.09)*smoothstep(.1,-1.,normal.y);`)
      .replace('#include <opaque_fragment>', 'outgoingLight=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*.34+diffuseColor.rgb*lamp*.66+shine;outgoingLight+=uGlow*(diffuseColor.rgb*.55+vec3(.30,.20,.09)*(.35+1.5*pow(edge,1.5)));\n#include <opaque_fragment>')
      .replace('void main() {', 'float hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\nvoid main() {');
  };
  return m;
}


const KINDS = { FELT: 0, CRUMB: 5, SATIN: 6, JELLY: 9 };
/** Puts [geometry, colour, how it is] together in one that this material can draw. */
export function dress(parts) {
  const P = [], N = [], C = [], K = [], D = []; for (const [g, colour, { kind = 'FELT', glitter = 0, soft = .5, relief = .5, scale = 1.1 }] of parts) { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colour), n = q.attributes.position.count; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < n; i++) { C.push(c.r, c.g, c.b); K.push(KINDS[kind], glitter, soft, relief); D.push(0, scale); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['tk', K, 4], ['td', D, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g;
}
/** From the bottom up, with the height of each link: what stands on it begins there. */
export const ORDER = { gorilla: 1.10, grandfather: .97, cat: .77, mushroom: .92, bear: .86, fox: .68, dino: .66, rabbit: 1.06, ape: .76, sheep: .75, cookie: .47, cloud: .56, star: 1.12 };
const AT = new THREE.Vector3(), size = new THREE.Vector2(), ERRORS = [.0013, .0035, .008, .018];
/** `ready` resolves when all of it stands there. Until then the links are empty. */
export function makeTotem() {
  const group = new THREE.Group(), links = [], uTiles = { value: null }; let y = 0;
  for (const [id, h] of Object.entries(ORDER)) { const g = new THREE.Group(), body = new THREE.Group(), glow = { value: 0 }; g.add(body); g.position.y = y; group.add(g); links.push({ id, group: g, body, y, step: h, glow, height: h, radius: 0 }); y += h; }
  const ready = new Promise((ok) => {
    const w = new Worker(new URL('./totemshape.js', import.meta.url), { type: 'module' }); let n = 0; w.onerror = (e) => { console.warn('totem', e.message); ok(false); };
    w.onmessage = ({ data: d }) => {
      if (d.tiles) { const t = uTiles.value = new THREE.DataArrayTexture(d.tiles, 256, 256, 6); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return; }
      const l = links.find((q) => q.id === d.id), g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['tk', 4], ['td', 2]]) g.setAttribute(k, new THREE.BufferAttribute(d[k], s)); g.setIndex(new THREE.BufferAttribute(d.index, 1)); g.setDrawRange(...d.ranges[0]); g.computeBoundingSphere();
      const o = l.mesh = new THREE.Mesh(g, material(uTiles, l.glow)); o.receiveShadow = true; l.height = d.top; l.radius = d.radius; l.ranges = d.ranges; l.full = d.full; l.body.add(o);
      o.onBeforeRender = (r, s, camera) => { AT.setFromMatrixPosition(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse); r.getDrawingBufferSize(size); const px = camera.projectionMatrix.elements[5] * size.y / 2 / max(.5, -AT.z) * group.scale.x; let k = ERRORS.length - 1; while (k > 0 && ERRORS[k] * px > spare.slack) k--; g.setDrawRange(...d.ranges[k]); };
      if (++n === links.length) ok(true);
    };
    w.postMessage(0);
  });
  // One plain, slim figure throws the shadow of them all: they are nearly round, so it is right at every angle
  const rows = [[0, 0], [.62, .0], [.60, 1.05], [.62, 1.1], [.60, 2.05], [.62, 2.4], [.55, 2.85], [.42, 2.9], [.42, 3.25], [.76, 3.3], [.60, 3.67], [.52, 3.87], [.54, 4.67], [.56, 5.12], [.36, 5.37], [.34, 5.72], [.36, 5.92], [.26, 6.17], [.28, 6.76], [.45, 6.81], [.45, 6.91], [.55, 7.06], [.48, 7.71], [.56, 8.06], [.50, 8.46], [.38, 8.56], [.36, 8.96], [.56, 9.16], [.30, 9.66], [0, 9.71]].map((q) => new THREE.Vector2(...q));
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), shadow = new THREE.Mesh(new THREE.LatheGeometry(rows, 12), hidden), starShade = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .2, 5).rotateX(PI / 2).translate(0, .5, 0), hidden); shadow.castShadow = starShade.castShadow = true; group.add(shadow);
  const star = links.at(-1), soft = links.at(-2); star.group.add(starShade); let t = -1;
  const DIP = .26, UP = .42, DOWN = .40, HIGH = 1.1; // seconds down in the knees, up and down again; and how high
  return {
    group, links, height: y,
    ready, star, soft, material: (glow) => material(uTiles, glow),
    turn(i, angle) { (typeof i === 'number' ? links[i] : links.find((l) => l.id === i)).group.rotation.y = angle; },
    /** Squashes, springs up, spins once and lands softly. Does nothing while it is in the air. */
    jump() { if (t < 0) t = 0; return t === 0; }, get jumping() { return t >= 0 && t < DIP + UP + DOWN; },
    /** The same jump in time with a beat: it comes down on every whole number and is off again a moment later. */
    beat(b) {
      const q = b - floor(b), OFF = .24, u = max(0, (q - OFF) / (1 - OFF)), k = q < OFF ? sin(q / OFF * PI) : 0, s = 1 - .24 * k + .09 * sin(u * PI * 2) ** 2, up = .80 * 4 * u * (1 - u), give = .12 * k - .03 * sin(min(1, u * 3) * PI);
      star.body.position.y = up - give * .56; star.body.rotation.y = smooth(0, 1, u) * TAU; star.body.scale.set(1 / sqrt(s), s, 1 / sqrt(s)); starShade.position.y = up; soft.body.scale.set(1 + give * .5, 1 - give, 1 + give * .5); return up;
    },
    step(dt) {
      if (t < 0) return; t += dt; let up = 0, s = 1, a = 0, give = 0; const air = t - DIP, all = UP + DOWN, past = air - all;
      if (air < 0) { const k = sin(t / DIP * PI * .62) / sin(PI * .62); s = 1 - .24 * max(0, k); give = .10 * max(0, k); }
      else if (past < 0) { up = air < UP ? HIGH * (1 - (1 - air / UP) ** 2) : HIGH * (1 - ((air - UP) / DOWN) ** 2); a = smooth(0, 1, air / all) * TAU; s = 1 + .13 * exp(-air * 9) + .07 * smooth(UP, all, air); give = -.05 * exp(-air * 6) * cos(air * 20); }
      else { const e = exp(-past * 5.2); s = 1 - .24 * e * cos(past * 17); give = .13 * e * cos(past * 13); if (past > 1.1) { t = -1; s = 1; give = 0; } }
      star.body.position.y = up - give * .56; star.body.rotation.y = a; star.body.scale.set(1 / sqrt(s), s, 1 / sqrt(s)); starShade.position.y = up; soft.body.scale.set(1 + give * .5, 1 - give, 1 + give * .5);
    },
  };
}
