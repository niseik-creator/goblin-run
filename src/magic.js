// The purple magic of the jump: a glowing ring with sparks at take-off, a ring of smoke at landing.
// Everything moves in the shaders; the game only starts a burst and passes on the time.
import * as THREE from 'three';

const N = 260, LIFE = { spark: .75, smoke: .8 };

function burst() {
  const seed = new Float32Array(N * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const uniforms = { t: { value: 1 }, smoke: { value: 0 }, power: { value: 1 }, px: { value: 800 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,smoke,power,px;varying float a;varying float hot;
      void main(){
        float ang=position.x*6.2832,s=position.y,q=position.z,e=1.-pow(1.-t,3.);
        float r=mix(.38+e*(.52+.34*s),.42+e*(.62+.22*s),smoke)*mix(.8,1.,power);
        float y=mix(q*q*q*(1.6*t-.7*t*t)*1.5,.05+.16*q*e+.10*t,smoke);
        ang+=(s-.5)*.5*t;
        vec4 p=modelViewMatrix*vec4(sin(ang)*r,y+.04,cos(ang)*r,1.);gl_Position=projectionMatrix*p;
        float size=mix(.06+.13*s*s*(1.-.6*t),(.16+.24*s)*(.5+1.1*e),smoke);
        gl_PointSize=size*projectionMatrix[1][1]*px/gl_Position.w;
        a=mix((1.-t)*(.55+.45*sin(t*40.+s*30.)),.26*(1.-t)*smoothstep(0.,.08,t),smoke)*power;hot=(1.-smoke)*q;
      }`,
    fragmentShader: `uniform float smoke;varying float a;varying float hot;
      void main(){float d=length(gl_PointCoord*2.-1.);float m=mix(pow(max(0.,1.-d),1.6),1.-smoothstep(.1,1.,d),smoke);
        gl_FragColor=vec4(mix(mix(vec3(.80,.30,1.),vec3(1.,.82,1.),hot*m),vec3(.66,.36,.86),smoke),a*m*mix(1.6,1.,smoke));}`,
  }));
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    vertexShader: 'varying vec2 u;void main(){u=(uv*2.-1.)*1.7;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,smoke,power;varying vec2 u;
      float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      float vn(vec2 p,float c){vec2 i=floor(p),f=fract(p);float j=mod(i.x+1.,c);i.x=mod(i.x,c);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(vec2(j,i.y)),f.x),mix(h2(i+vec2(0,1)),h2(vec2(j,i.y+1.)),f.x),f.y);}
      void main(){float r=length(u),g=atan(u.x,u.y)+3.1416,e=1.-pow(1.-t,3.);
        float n=vn(vec2(g*3.1831,r*7.-t*3.),20.)*.6+vn(vec2(g*7.9577,r*15.-t*5.),50.)*.4;
        float R=(.4+e*mix(.66,.66,smoke))*mix(.8,1.,power)+.03*sin(g*5.+t*6.)+.02*sin(g*11.-t*9.);
        float w=mix(.13+.12*t,.13+.12*t,smoke),d=(r-R)/w,glow=exp(-d*d),core=exp(-d*d*4.)*(1.-smoke)*smoothstep(.35,.8,n);glow*=mix(.45+.9*n,smoothstep(.15,.75,n)*1.3,smoke);
        gl_FragColor=vec4(mix(mix(vec3(.72,.22,.98),vec3(1.,.72,1.),core),vec3(.62,.32,.82),smoke),min(1.,glow*mix(.85,.24,smoke)+core*.5)*(1.-t)*smoothstep(0.,.06,t)*power);}`,
  }));
  const group = new THREE.Group(); group.add(ring, points); group.visible = false; points.frustumCulled = false; ring.position.y = .035; ring.renderOrder = 2; points.renderOrder = 3;
  return { group, uniforms, life: 1 };
}

export function makeMagic(scene) {
  const pool = [burst(), burst(), burst(), burst()]; let next = 0;
  for (const b of pool) scene.add(b.group);
  return {
    /** kind: 'spark' (take-off) or 'smoke' (landing) */
    fire(kind, x, y, z, power = 1) {
      const b = pool[next++ % pool.length]; b.life = LIFE[kind]; b.group.position.set(x, y, z); b.group.rotation.y = Math.random() * 6.28;
      b.uniforms.t.value = 0; b.uniforms.smoke.value = kind === 'smoke' ? 1 : 0; b.uniforms.power.value = power; b.group.visible = true;
    },
    update(dt, height) { for (const b of pool) if (b.group.visible) { b.uniforms.px.value = height / 2; if ((b.uniforms.t.value += dt / b.life) >= 1) b.group.visible = false; } },
    clear() { for (const b of pool) b.group.visible = false; },
  };
}
