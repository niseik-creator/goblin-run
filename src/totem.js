// The totem pole: thirteen faces on one axle, each a link of its own that can turn alone. totemshape.js works out the shapes beside the game;
// here they get their material, and the star learns to jump. Every link is one draw call, with as few triangles as nobody notices.
import * as THREE from 'three';
import { U } from './candy.js';
import { smooth } from './geo.js';
import { spare } from './spare.js';
import pictureUrl from './assets/totem.webp';

const { sin, cos, PI, max, min, sqrt, exp, floor } = Math, TAU = PI * 2;
/** Every link has its own, only to light up by itself; the program is one and the same. */
function material(uTiles, uGlow, uPic, id) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), head = 'varying vec3 vR,vO;varying vec4 vK;varying vec3 vT;';
  m.customProgramCacheKey = () => 'totem';
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uTiles = uTiles; s.uniforms.uGlow = uGlow; s.uniforms.uPic = uPic; s.uniforms.uStuff = { value: STUFF.map((q) => new THREE.Vector4(...q)) }; s.uniforms.uWide = { value: STUFF.map((q) => new THREE.Vector2(q[4], q[5])) }; s.uniforms.uAt = { value: PAINT[id] || new THREE.Vector4() };
    s.vertexShader = `attribute vec4 tk;attribute vec3 td;${head}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;vO=normal;vK=tk;vT=td;');
    s.fragmentShader = `uniform float uTime,uGlow;uniform sampler2D uPic;uniform vec4 uAt,uStuff[7];uniform vec2 uWide[7];uniform mediump sampler2DArray uTiles;uniform mat3 normalMatrix;${head}\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float k=vK.x,hi=.5;vec3 E=normalize(vViewPosition),shine=vec3(0.);
      if(k<5.5){ vec3 px=dFdx(vR),py=dFdy(vR),T,B;vec2 q,a,b;
        if(vT.x>.5){float r2=max(.0004,dot(vR.xz,vR.xz)),f=vT.x/6.28318;q=vec2(atan(vR.x,vR.z)*f,vR.y*vT.y);a=vec2((vR.z*px.x-vR.x*px.z)/r2*f,px.y*vT.y);b=vec2((vR.z*py.x-vR.x*py.z)/r2*f,py.y*vT.y);T=vec3(vR.z,0.,-vR.x)/sqrt(r2);B=normalize(cross(normalize(vO),T)+vec3(0.,1e-4,0.));}
        else{vec3 n=abs(vO);if(n.z>=n.x&&n.z>=n.y){q=vR.xy;a=px.xy;b=py.xy;T=vec3(1,0,0);B=vec3(0,1,0);}else if(n.x>=n.y){q=vR.zy+.37;a=px.zy;b=py.zy;T=vec3(0,0,1);B=vec3(0,1,0);}else{q=vR.xz+.71;a=px.xz;b=py.xz;T=vec3(1,0,0);B=vec3(0,0,1);}q*=vT.y;a*=vT.y;b*=vT.y;}
        int s=k<.2?-1:k<.3?0:k<.5?-1:k<.8?6:int(k+.5);
        if(s>=0){ // laid out in the picture's own material
          vec4 A=uStuff[s];vec2 w=uWide[s],q2=vR.xy,x=px.xy,y=py.xy;float r=.62;if(vT.x>.5){float n=max(1.,floor(6.2832*r/w.x+.5)),f=n/6.28318;q2=vec2(q.x/vT.x*n,vR.y/w.y);x=vec2(a.x/vT.x*n,px.y/w.y);y=vec2(b.x/vT.x*n,py.y/w.y);}
          else{vec3 n=abs(vO);if(n.y>=n.x&&n.y>n.z){q2=vR.xz;x=px.xz;y=py.xz;}else if(n.x>n.z){q2=vR.zy;x=px.zy;y=py.zy;}q2/=w;x/=w;y/=w;}
          diffuseColor.rgb*=textureGrad(uPic,A.xy+fract(q2)*A.zw,x*A.zw,y*A.zw).rgb/.36;if(vK.y>.01){float g=textureGrad(uTiles,vec3(q,0.),a,b).a;shine+=smoothstep(1.02-vK.y,1.04-vK.y,g)*(.42+.25*sin(uTime*1.5+dot(vR,vec3(37.,51.,43.))+vViewPosition.x*8.))*vec3(1.,.95,.92);}}
        else{vec4 t=textureGrad(uTiles,vec3(q,floor(k+.5)),a,b);hi=t.r;vec2 g=(t.gb*2.-1.)*vK.w;if(vT.x>.5)g.y=-g.y*sign(dot(B,vec3(0,1,0))+.001)*-1.;normal=normalize(normal-normalMatrix*(T*g.x+B*g.y)*.9);
        diffuseColor.rgb*=1.+vK.w*(hi-.62)*.62;
        float on=smoothstep(1.02-vK.y,1.04-vK.y,t.a)*step(.001,vK.y);shine+=on*(.62+.38*sin(uTime*1.5+dot(vR,vec3(37.,51.,43.))+vViewPosition.x*8.))*vec3(1.,.95,.92);}}
      float edge=1.-max(0.,dot(normal,E)),key=dot(normal,KEY);
      float gl=pow(max(0.,dot(normal,normalize(vec3(.40,.60,.70)))),k>5.5?46.:9.);
      if(k<5.5){shine+=diffuseColor.rgb*vK.z*(edge*edge*.95+.10)*(.45+.75*hi)*smoothstep(-.9,.6,key)+gl*.05*vK.z;if(k>.1&&k<.4){float g2=pow(max(0.,dot(normal,normalize(vec3(.45,.62,.64)))),16.);shine+=vec3(.95,.72,.64)*(g2*.17+pow(edge,2.5)*.10*smoothstep(-.6,.6,key));diffuseColor.rgb*=mix(.72,1.22,smoothstep(-.4,.9,key));}} // chocolate has a soft gleam
      else if(k<6.5)shine+=gl*vK.z+pow(edge,3.)*.12*vK.z;
      else if(k<8.5){float r=length(vT.xy);vec3 iris=diffuseColor.rgb;
        if(k<7.5){float big=step(7.2,k),R=mix(.70,.86,big);float in_=smoothstep(R+.03,R-.03,r),pu=smoothstep(.36,.31-.14*big,r)*(1.-.18*big),ring=smoothstep(R*.70,R,r);vec3 c=iris*(.62+.85*smoothstep(.45,-.65,vT.y))*(1.-.55*ring)*(.88+.12*sin(atan(vT.y,vT.x)*26.));diffuseColor.rgb=mix(mix(vec3(.93,.88,.82)*(1.-.35*smoothstep(.75,1.,r)),c,in_),vec3(.012,.007,.012),pu);diffuseColor.rgb*=1.-.45*smoothstep(.35,1.,vT.y);}
        else{diffuseColor.rgb=vec3(.014,.009,.014);shine+=iris*smoothstep(.2,-.8,vT.y)*.35;}
        shine+=vec3(1.)*(smoothstep(.24,.17,length(vT.xy-vec2(.26,.34)))+.55*smoothstep(.12,.07,length(vT.xy-vec2(-.30,-.28))));shine+=pow(edge,3.)*.15;}
      else{ // jelly: brightest where the light has passed through, a sharp gleam, bubbles and glitter inside
        vec3 p=vR*13.,c=floor(p);float h=hash13(c),bub=smoothstep(.36,.30,length(fract(p)-.5-.18*(vec3(h,fract(h*7.),fract(h*13.))-.5)))*step(.90,h);vec3 p2=vR*40.,c2=floor(p2);float h2=hash13(c2),gr=step(length(fract(p2)-.5),.40)*step(.91,h2);
        float under=smoothstep(.55,-.9,key);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*diffuseColor.rgb*1.1,.45*(1.-edge)*smoothstep(-.4,.7,key));
        shine+=diffuseColor.rgb*(.04+.30*under+.38*pow(edge,1.6))+vec3(1.)*(pow(edge,3.)*.26+.05)+gl*.85+.35*pow(max(0.,dot(normal,normalize(vec3(-.5,.35,.75)))),60.)+bub*.10+gr*(.50+.40*sin(uTime*2.+h2*300.))*vec3(1.,.97,.9);}
      vec3 lamp=light(key)+vec3(.10,.06,.06)*smoothstep(.1,-1.,normal.y);`)
      .replace('#include <opaque_fragment>', 'shine*=1.-.8*smoothstep(-.25,.05,normalize(vO).z)*smoothstep(.4,.8,vT.z);outgoingLight=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*.10+diffuseColor.rgb*lamp*.94+shine*(.25+.75*smoothstep(-.5,.6,key));vec4 pic=texture2D(uPic,vR.xy*uAt.xy+uAt.zw);float nz=normalize(vO).z,lay=pic.a*(vK.x>3.5&&vK.x<4.5?smoothstep(.25,.62,nz):mix(smoothstep(.12,.50,nz),smoothstep(-.06,.09,nz),smoothstep(1.2,1.6,vT.z)))*smoothstep(.4,.8,vT.z);outgoingLight=mix(outgoingLight,pic.rgb*clamp(light(dot(normalize(vNormal),KEY)).g/light(dot(normalize(vO),KEY)).g,.55,1.35),lay);outgoingLight*=1.+uGlow*.12;outgoingLight+=uGlow*vec3(.22,.14,.07)*pow(edge,2.5);\n#include <opaque_fragment>')
      .replace('void main() {', 'const vec3 KEY=vec3(.806,.413,.424);vec3 light(float k){return mix(vec3(.17,.135,.18),vec3(1.10,1.04,1.),smoothstep(-.55,.95,k));}\nfloat hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\nvoid main() {');
  };
  return m;
}


/** The height at which each link stands, from the bottom up. */
const BASE = Object.fromEntries(Object.entries({ gorilla: 2395, grandfather: 2117, cat: 1876, mushroom: 1672, bear: 1420, fox: 1180, dino: 1030, rabbit: 1180, ape: 895, sheep: 785, cookie: 590, cloud: 555, star: 375 }).map(([id, p]) => [id, (2395 - p) / 275]));
/** Where in the picture each link has its front: scale and offset from its own metres to the sheet. Made by tools/totem-picture.py. */
const PAINT = {
  gorilla: new THREE.Vector4(0.214941, 0.101289, 0.622949, 0.662063),
  grandfather: new THREE.Vector4(0.214734, 0.101289, 0.535058, 0.516390),
  cat: new THREE.Vector4(0.215081, 0.101431, 0.509178, 0.378390),
  mushroom: new THREE.Vector4(0.214948, 0.101409, 0.202442, 0.650118),
  bear: new THREE.Vector4(0.214844, 0.101358, 0.166406, 0.512998),
  fox: new THREE.Vector4(0.214844, 0.101376, 0.153906, 0.911895),
  dino: new THREE.Vector4(0.215118, 0.101113, 0.437630, 0.149964),
  rabbit: new THREE.Vector4(0.214626, 0.101199, 0.641960, 0.871201),
  ape: new THREE.Vector4(0.214844, 0.101373, 0.164062, 0.144584),
  sheep: new THREE.Vector4(0.214844, 0.101289, 0.186719, 0.254052),
  cookie: new THREE.Vector4(0.214844, 0.101429, 0.772266, 0.182524),
  cloud: new THREE.Vector4(0.214723, 0.101207, 0.546778, 0.254500),
  star: new THREE.Vector4(0.214590, 0.101289, 0.165429, 0.373389),
};
/** Pieces of plain material in the same sheet, for sides and backs: their place, and how large they are in metres. In the order of kinds. */
const STUFF = [
  [0.347675, 0.071811, 0.150354, 0.046986, 0.6982, 0.4655], // choc
  [0.517578, 0.071811, 0.125000, 0.046986, 0.5818, 0.4655], // knit
  [0.662101, 0.071811, 0.174821, 0.046986, 0.8145, 0.4655], // wood
  [0.007831, 0.059853, 0.150354, 0.058932, 0.6982, 0.5818], // fur
  [0.177753, 0.059853, 0.150354, 0.058932, 0.6982, 0.5818], // wool
  [0.856419, 0.071811, 0.099662, 0.046986, 0.4655, 0.4655], // crumb
  [0.007831, 0.003671, 0.150354, 0.046986, 0.6982, 0.4655], // cap
];
const picture = (done) => Object.assign(new THREE.TextureLoader().load(pictureUrl, done, undefined, done), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
const AT = new THREE.Vector3(), size = new THREE.Vector2(), ERRORS = [.0013, .0035, .008, .018];
const tilesOf = (data) => { const t = new THREE.DataArrayTexture(data, 256, 256, 6); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
/** Gives a link its shape from what the worker has sent. `scale`: how large it stands in the world, for the choice of the simpler shapes. */
function link(l, d, uTiles, uPic, scale) {
  const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['tk', 4], ['td', 3]]) g.setAttribute(k, new THREE.BufferAttribute(d[k], s)); g.setIndex(new THREE.BufferAttribute(d.index, 1)); g.setDrawRange(...d.ranges[0]); g.computeBoundingSphere();
      const o = l.mesh = new THREE.Mesh(g, material(uTiles, l.glow, uPic, l.id)); o.receiveShadow = true; l.height = d.top; l.radius = d.radius; l.ranges = d.ranges; l.full = d.full;
      o.onBeforeRender = (r, s, camera) => { AT.setFromMatrixPosition(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse); r.getDrawingBufferSize(size); const px = camera.projectionMatrix.elements[5] * size.y / 2 / max(.5, -AT.z) * scale.x; let k = ERRORS.length - 1; while (k > 0 && ERRORS[k] * px > spare.slack) k--; g.setDrawRange(...d.ranges[k]); };
}
/** One face alone, as a sign somewhere else. `ready` resolves when it is there (true) or cannot be. */
export function makeHead(id) {
  const l = { id, glow: { value: 0 }, scale: { value: 1 } }, uTiles = { value: null }, uPic = { value: null }, w = new Worker(new URL('./totemshape.js', import.meta.url), { type: 'module' }), seen = new Promise((ok) => { uPic.value = picture(ok); });
  l.ready = new Promise((ok) => { w.onerror = (e) => { console.warn('totem', e.message); ok(false); }; w.onmessage = ({ data: d }) => { if (d.tiles) { uTiles.value = tilesOf(d.tiles); return; } link(l, d, uTiles, uPic, { get x() { return l.scale.value; } }); seen.then(() => ok(true)); }; }); w.postMessage(id); return l;
}
/** `ready` resolves when all of it stands there. Until then the links are empty. */
export function makeTotem() {
  const group = new THREE.Group(), links = [], uTiles = { value: null }, uPic = { value: null };
  for (const [id, y] of Object.entries(BASE)) { const g = new THREE.Group(), body = new THREE.Group(), glow = { value: 0 }; g.add(body); g.position.y = y; group.add(g); links.push({ id, group: g, body, y, glow, height: 0, radius: 0 }); }
  const seen = new Promise((ok) => { uPic.value = picture(ok); }), ready = new Promise((ok) => {
    let n = 0; for (const half of [0, 1]) { const w = new Worker(new URL('./totemshape.js', import.meta.url), { type: 'module' }); w.onerror = (e) => { console.warn('totem', e.message); ok(false); };
    w.onmessage = ({ data: d }) => {
      if (d.tiles) { uTiles.value = tilesOf(d.tiles); return; }
      const l = links.find((q) => q.id === d.id); link(l, d, uTiles, uPic, group.scale); l.body.add(l.mesh);
      if (++n === links.length) seen.then(() => ok(true));
    };
    w.postMessage(half); }
  });
  // One plain, slim figure throws the shadow of them all: they are nearly round, so it is right at every angle
  const rows = [[0, 0], [.62, 0], [.60, .98], [.56, 1.04], [.56, 1.86], [.54, 1.95], [.52, 2.5], [.38, 2.62], [.36, 3.05], [.66, 3.16], [.52, 3.45], [.40, 3.6], [.40, 4.3], [.36, 4.5], [.38, 5.0], [.40, 5.36], [.50, 5.40], [.34, 5.5], [.36, 5.85], [.48, 5.95], [.46, 6.35], [.34, 6.55], [.34, 6.70], [.48, 6.85], [.40, 7.2], [0, 7.45]].map((q) => new THREE.Vector2(...q));
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), shadow = new THREE.Mesh(new THREE.LatheGeometry(rows, 12), hidden), starShade = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .2, 5).rotateX(PI / 2).translate(0, .5, 0), hidden); shadow.castShadow = starShade.castShadow = true; group.add(shadow);
  const star = links.at(-1), soft = links.at(-2); star.group.add(starShade); let t = -1;
  const DIP = .26, UP = .42, DOWN = .40, HIGH = .92; // seconds down in the knees, up and down again; and how high
  return {
    group, links, height: BASE.star,
    ready, star, soft,
    turn(i, angle) { (typeof i === 'number' ? links[i] : links.find((l) => l.id === i)).group.rotation.y = angle; },
    /** Squashes, springs up, spins once and lands softly. Does nothing while it is in the air. */
    jump() { if (t < 0) t = 0; return t === 0; }, get jumping() { return t >= 0 && t < DIP + UP + DOWN; },
    /** The same jump in time with a beat: it comes down on every whole number and is off again a moment later. */
    beat(b) {
      const q = b - floor(b), OFF = .24, u = max(0, (q - OFF) / (1 - OFF)), k = q < OFF ? sin(q / OFF * PI) : 0, s = 1 - .24 * k + .09 * sin(u * PI * 2) ** 2, up = .67 * 4 * u * (1 - u), give = .12 * k - .03 * sin(min(1, u * 3) * PI);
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
