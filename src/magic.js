// The pink magic of the jump: a glowing ring with sparks at take-off, a ring of smoke at landing.
// Everything moves in the shaders; the game only starts a burst and passes on the time.
import * as THREE from 'three';

const N = 420, LIFE = { spark: .95, smoke: .85 };

function burst() {
  const seed = new Float32Array(N * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const uniforms = { t: { value: 1 }, gold: { value: 0 }, smoke: { value: 0 }, power: { value: 1 }, px: { value: 800 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,smoke,power,px;varying float a;varying float hot;
      void main(){
        float ang=position.x*6.2832,s=position.y,q=position.z,e=1.-pow(1.-t,3.);
        float r=mix(.34+e*(.75+.75*s*s),.42+e*(.62+.22*s),smoke)*mix(.8,1.,power);
        float y=mix(q*q*(3.4*t-2.7*t*t)*1.5,.05+.16*q*e+.10*t,smoke);
        ang+=(s-.5)*.5*t;
        vec4 p=modelViewMatrix*vec4(sin(ang)*r,y+.04,cos(ang)*r,1.);gl_Position=projectionMatrix*p;
        float size=mix((.10+.24*s*s*s)*(1.-.55*t),(.16+.24*s)*(.5+1.1*e),smoke);
        gl_PointSize=size*projectionMatrix[1][1]*px/gl_Position.w;
        a=mix(min(1.,(1.-t)*1.7)*(.6+.4*sin(t*34.+s*40.)),.26*(1.-t)*smoothstep(0.,.08,t),smoke)*power;hot=(1.-smoke)*q;
      }`,
    fragmentShader: `uniform float smoke,gold;varying float a;varying float hot;
      void main(){float d=length(gl_PointCoord*2.-1.);vec2 c=abs(gl_PointCoord*2.-1.);float star=max(0.,1.-(c.x+c.y)*.9-6.*c.x*c.y);float m=mix(max(pow(max(0.,1.-d),2.4),star*star*1.5),1.-smoothstep(.1,1.,d),smoke);
        gl_FragColor=vec4(mix(mix(mix(vec3(1.,.30,.70),vec3(1.,.66,.04),gold),vec3(1.,.93,.90),clamp(hot*m+star*.6,0.,1.)),vec3(1.,.60,.84),smoke),a*m*mix(1.6,1.,smoke));}`,
  }));
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    vertexShader: 'varying vec2 u;void main(){u=(uv*2.-1.)*2.3;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,smoke,power,gold;varying vec2 u;
      float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      float vn(vec2 p,float c){vec2 i=floor(p),f=fract(p);float j=mod(i.x+1.,c);i.x=mod(i.x,c);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(vec2(j,i.y)),f.x),mix(h2(i+vec2(0,1)),h2(vec2(j,i.y+1.)),f.x),f.y);}
      void main(){float r=length(u),g=atan(u.x,u.y)+3.1416,e=1.-pow(1.-t,3.);
        float n=vn(vec2(g*3.1831,r*7.-t*3.),20.)*.6+vn(vec2(g*7.9577,r*15.-t*5.),50.)*.4;
        float R=(.4+e*mix(1.05,.7,smoke))*mix(.8,1.,power)+.03*sin(g*5.+t*6.)+.02*sin(g*11.-t*9.);
        float w=mix(.13+.12*t,.13+.12*t,smoke),d=(r-R)/w,glow=exp(-d*d),core=exp(-d*d*4.)*(1.-smoke)*smoothstep(.35,.8,n);glow*=mix(.45+.9*n,smoothstep(.15,.75,n)*1.3,smoke);
        float flash=(1.-smoothstep(0.,.95,r))*pow(max(0.,1.-t*3.2),2.)*(1.-smoke);float wave=exp(-pow((r-.3-2.*e)/.05,2.))*(1.-smoke)*.8;
        gl_FragColor=vec4(mix(mix(mix(vec3(1.,.20,.64),vec3(1.,.62,.03),gold),vec3(1.,.90,.88),core),vec3(1.,.55,.80),smoke),min(1.,glow*mix(1.,.26,smoke)+core*.6+flash+wave*(1.-t))*(1.-t)*smoothstep(0.,.06,t)*power);}`,
  }));
  const group = new THREE.Group(); group.add(ring, points); group.visible = false; points.frustumCulled = false; ring.position.y = .035; ring.renderOrder = 2; points.renderOrder = 3;
  return { group, uniforms, life: 1 };
}

/** Golden magic that never stops swirling round a thing: the sparks of the jump, two ribbons of light and a ring on the ground below. */
export function makeAura(time, drop) {
  const g = new THREE.Group(), uniforms = { t: time, px: { value: 800 } }, n = 340, seed = new Float32Array(n * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const sparks = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px;attribute vec4 seed;varying float a,hot;
      void main(){float k=fract(t*(.16+.16*seed.y)+seed.x),w=seed.z*6.2832+t*(1.5+1.3*seed.w)+k*3.,r=(.55+.75*sin(k*3.1416))*(.78+.42*seed.w);
        vec4 p=modelViewMatrix*vec4(sin(w)*r,-1.25+k*2.75,cos(w)*r,1.);gl_Position=projectionMatrix*p;float s=seed.y*seed.y*seed.y;
        gl_PointSize=(.09+.24*s)*projectionMatrix[1][1]*px/gl_Position.w;a=sin(k*3.1416)*(.65+.35*sin(t*11.+seed.x*60.));hot=seed.w;}`,
    fragmentShader: `varying float a,hot;void main(){vec2 q=gl_PointCoord*2.-1.,c=abs(q);float d=length(q),star=max(0.,1.-(c.x+c.y)*.9-6.*c.x*c.y),m=max(pow(max(0.,1.-d),2.4),star*star*1.5);
      gl_FragColor=vec4(mix(vec3(1.,.66,.04),vec3(1.,.97,.74),clamp(hot*m+star*.6,0.,1.)),min(1.,a*m*1.7));}`,
  }));
  const N = 72, p = new Float32Array((N + 1) * 12), ix = []; for (let b = 0; b < 2; b++) for (let i = 0; i <= N; i++) { const o = (b * (N + 1) + i) * 2; p.set([i / N, -1, b, i / N, 1, b], o * 3); if (i < N) ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(p, 3)); bg.setIndex(ix);
  const bands = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float t;varying float s,v;
      vec3 at(float s,float b){float w=t*2.7+s*4.4+b*3.1416;return vec3(sin(w)*(1.02+.16*b),sin(t*1.3+s*2.6+b*2.4)*.62+.05,cos(w)*(1.02+.16*b));}
      void main(){s=position.x;v=position.y;vec4 p=modelViewMatrix*vec4(at(s,position.z),1.),q=modelViewMatrix*vec4(at(s+.01,position.z),1.);vec2 d=normalize(q.xy-p.xy+1e-5);p.xy+=vec2(-d.y,d.x)*v*.13*smoothstep(0.,.7,s)*smoothstep(1.,.96,s);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying float s,v;void main(){float g=exp(-v*v*5.)-.007,c=exp(-v*v*70.),h=exp(-pow((s-.95)/.05,2.));gl_FragColor=vec4(mix(vec3(1.,.68,.08),vec3(1.,.98,.82),clamp(c+h*g,0.,1.)),min(1.,g*.6+c*.9+h*g)*smoothstep(0.,.8,s));}`,
  }));
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'varying vec2 u;void main(){u=(uv*2.-1.)*1.9;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t;varying vec2 u;void main(){float r=length(u),w=atan(u.y,u.x),R=1.08+.05*sin(w*5.+t*2.)+.03*sin(w*11.-t*3.),d=(r-R)/.20,n=.6+.4*sin(w*3.+t*2.4)*sin(w*7.-t*1.7),k=fract(t*.5),wave=exp(-pow((r-.3-1.4*k)/.06,2.))*(1.-k)*.6;
      gl_FragColor=vec4(mix(vec3(1.,.64,.05),vec3(1.,.95,.65),exp(-d*d*4.)*n),min(1.,exp(-d*d)*n*.75+wave+.22*(1.-smoothstep(0.,1.1,r)))*(1.-smoothstep(1.6,1.9,r)));}`,
  }));
  ring.position.y = drop; ring.renderOrder = 2; sparks.renderOrder = bands.renderOrder = 3; sparks.frustumCulled = bands.frustumCulled = false; g.add(sparks, bands, ring); g.userData.px = uniforms.px; return g;
}

/** A ribbon of light that winds upwards, with a bright head and a tail that melts away. */
function ribbon() {
  const n = 96, p = new Float32Array((n + 1) * 6), ix = []; for (let i = 0; i <= n; i++) { p.set([i / n, -1, 0, i / n, 1, 0], i * 6); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setIndex(ix);
  const uniforms = { t: { value: 1 }, turns: { value: 2 }, high: { value: 1.6 }, wide: { value: .8 }, power: { value: 1 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float t,turns,high,wide;varying float s,v;
      vec3 at(float s){float a=s*turns*6.2832,r=wide*(.72+.4*sin(s*3.1416))*(1.+.12*t);return vec3(sin(a)*r,s*high+.10+.12*t,cos(a)*r);}
      void main(){s=position.x;v=position.y;vec4 p=modelViewMatrix*vec4(at(s),1.),q=modelViewMatrix*vec4(at(s+.01),1.);vec2 d=normalize(q.xy-p.xy+1e-5);
        float head=min(1.,t*1.7);p.xy+=vec2(-d.y,d.x)*v*.15*(.35+.65*smoothstep(0.,.25,s))*smoothstep(head+.001,head-.08,s);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float t,power;varying float s,v;
      void main(){float head=min(1.,t*1.7),on=step(s,head)*smoothstep(-.05,.35,s-max(0.,t-.38)*1.75+.05);float g=exp(-v*v*5.)-.007,c=exp(-v*v*70.);
        float spark=exp(-pow((s-head)/.05,2.))*step(t,.62);gl_FragColor=vec4(mix(vec3(1.,.34,.80),vec3(1.,.95,1.),clamp(c+spark*g,0.,1.)),min(1.,g*.62+c*.9+spark*g)*on*power*(1.-smoothstep(.72,1.,t)));}`,
  }));
  m.visible = false; m.frustumCulled = false; m.renderOrder = 3; return { m, uniforms, life: 1 };
}
/** Big four-pointed stars that twinkle once. */
const STARS = 24;
function twinkles() {
  const at = new THREE.BufferAttribute(new Float32Array(STARS * 3), 3), life = new THREE.BufferAttribute(new Float32Array(STARS * 3).fill(-99), 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', at); geo.setAttribute('life', life);
  const uniforms = { t: { value: 0 }, px: { value: 800 } };
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'uniform float t,px;attribute vec3 life;varying float a;void main(){float k=(t-life.x)/max(.01,life.y);a=k>0.&&k<1.?sin(k*3.1416):0.;vec4 p=modelViewMatrix*vec4(position,1.);p.z+=.25;gl_Position=a>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);gl_PointSize=life.z*(.45+.55*a)*projectionMatrix[1][1]*px/gl_Position.w;}',
    fragmentShader: 'varying float a;void main(){vec2 c=gl_PointCoord*2.-1.;float d=length(c),r=exp(-abs(c.x)*22.)*pow(max(0.,1.-abs(c.y)),2.)+exp(-abs(c.y)*22.)*pow(max(0.,1.-abs(c.x)),2.),g=exp(-d*d*16.),m=min(1.,r+g);gl_FragColor=vec4(mix(vec3(1.,.55,.85),vec3(1.),m),min(1.,(m+.35*exp(-d*d*6.)*(1.-smoothstep(.7,1.,d)))*a));}',
  }));
  m.frustumCulled = false; m.renderOrder = 4; return { m, uniforms, at, life, next: 0 };
}

export function makeMagic(scene) {
  const bands = [ribbon(), ribbon()], stars = twinkles(); let band = 0; for (const b of bands) scene.add(b.m); scene.add(stars.m);
  const pool = Array.from({ length: 6 }, burst); let next = 0, held = false;
  for (const b of pool) scene.add(b.group);
  return {
    /** Draws one of each kind behind the start screen, so that nothing has to be prepared at the first jump. They are finished: nothing can be seen of them. */
    warm(on) { held = on; for (const o of [...bands.map((b) => b.m), ...pool.map((b) => b.group)]) o.visible = on; },
    /** kind: 'spark' (take-off) or 'smoke' (landing) */
    fire(kind, x, y, z, power = 1, gold = 0) {
      const b = pool[next++ % pool.length]; b.life = LIFE[kind]; b.group.position.set(x, y, z); b.group.rotation.y = Math.random() * 6.28;
      b.uniforms.gold.value = gold; b.uniforms.t.value = 0; b.uniforms.smoke.value = kind === 'smoke' ? 1 : 0; b.uniforms.power.value = power; b.group.visible = true;
    },
    /** Light winding upwards around him: narrow and quick for a jump, big for the victory. */
    wind(x, y, z, { turns = 1.5, high = 1.5, wide = .62, life = .8, power = .8, yaw = 0 } = {}) {
      const b = bands[band++ % 2], u = b.uniforms; b.life = life; b.m.position.set(x, y, z); b.m.rotation.y = yaw; u.t.value = 0; u.turns.value = turns; u.high.value = high; u.wide.value = wide; u.power.value = power; b.m.visible = true;
    },
    star(x, y, z, size = .5, life = .8, wait = 0) { const i = stars.next++ % STARS; stars.at.setXYZ(i, x, y, z); stars.life.setXYZ(i, stars.uniforms.t.value + wait, life, size); stars.at.needsUpdate = stars.life.needsUpdate = true; },
    update(dt, height) { stars.uniforms.t.value += dt; stars.uniforms.px.value = height / 2; if (held) return; for (const b of bands) if (b.m.visible && (b.uniforms.t.value += dt / b.life) >= 1) b.m.visible = false; for (const b of pool) if (b.group.visible) { b.uniforms.px.value = height / 2; if ((b.uniforms.t.value += dt / b.life) >= 1) b.group.visible = false; } },
    clear() { stars.life.array.fill(-99); stars.life.needsUpdate = true; for (const b of bands) b.m.visible = false; for (const b of pool) b.group.visible = false; },
  };
}
