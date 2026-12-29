// Magic footprints: each step leaves a glowing boot print that slowly breaks up into sparks and is gone.
import * as THREE from 'three';

const N = 64, LIFE = 7, DUST = 5;

export function makeTrail(scene) {
  const uniforms = { t: { value: 0 }, px: { value: 800 } }, put = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), born = new THREE.InstancedBufferAttribute(new Float32Array(N * 2).fill(-99), 2);
  const plane = new THREE.PlaneGeometry(.42, .70).rotateX(-Math.PI / 2), geo = new THREE.InstancedBufferGeometry(); geo.index = plane.index; geo.attributes = { position: plane.attributes.position, uv: plane.attributes.uv, put, born }; geo.instanceCount = N;
  const prints = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    vertexShader: `uniform float t;attribute vec4 put;attribute vec2 born;varying vec2 u;varying float a,s;
      void main(){a=(t-born.x)/${LIFE}.;s=born.y;u=(uv*2.-1.)*vec2(1.,-1.);float c=cos(put.w),n=sin(put.w);vec3 p=position;p=vec3(p.x*c+p.z*n,p.y,p.z*c-p.x*n)+put.xyz;
        gl_Position=a<1.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec2 u;varying float a,s;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      void main(){vec2 p=u;p.x=p.x*s-.06*p.y;
        float sole=1.-length((p-vec2(0.,.30))/vec2(.66,.60)),heel=1.-length((p-vec2(0.,-.62))/vec2(.50,.32)),d=max(sole,heel);
        float shape=smoothstep(0.,.14,d),edge=shape*(1.-smoothstep(.10,.42,d)),halo=smoothstep(-.42,.1,d)*(1.-shape);
        float gone=smoothstep(a*1.25-.25,a*1.25-.05,h(floor(u*vec2(12.,20.))+s)*.99);
        vec3 c=mix(vec3(1.,.30,.70),vec3(1.,.82,.95),edge*.8+.8*(1.-smoothstep(0.,.10,a)));
        gl_FragColor=vec4(c,(shape*.72+edge*.28+halo*.34)*gone*(1.-a*a)*smoothstep(0.,.008,a));}`,
  }));
  // A few sparks rise from every print
  const seed = new Float32Array(N * DUST * 4), at = new THREE.BufferAttribute(new Float32Array(N * DUST * 3), 3), time = new THREE.BufferAttribute(new Float32Array(N * DUST).fill(-99), 1); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', at); dg.setAttribute('born', time); dg.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px;attribute float born;attribute vec4 seed;varying float a;
      void main(){float k=(t-born-seed.w*2.6)/(1.2+seed.x*1.6);float on=step(0.,k)*step(k,1.);a=on*sin(k*3.1416)*(.65+.35*sin(t*11.+seed.y*40.));
        vec3 p=position+vec3((seed.y-.5)*.34+.07*sin(t*2.+seed.x*9.),.05+k*(.25+.5*seed.z),(seed.z-.5)*.5);vec4 q=viewMatrix*vec4(p,1.);gl_Position=on>0.?projectionMatrix*q:vec4(2.,2.,2.,1.);gl_PointSize=(.07+.11*seed.x)*projectionMatrix[1][1]*px/gl_Position.w;}`,
    fragmentShader: 'varying float a;void main(){vec2 c=abs(gl_PointCoord*2.-1.);float d=length(c),s=max(0.,1.-(c.x+c.y)*.9-6.*c.x*c.y);float m=max(pow(max(0.,1.-d),2.2),s*s*1.6);gl_FragColor=vec4(mix(vec3(1.,.42,.78),vec3(1.,.94,.98),m),a*m);}',
  }));
  prints.frustumCulled = dust.frustumCulled = false; prints.renderOrder = 1; dust.renderOrder = 3; scene.add(prints, dust); let next = 0;
  return {
    step(x, y, z, yaw, side) {
      const i = next++ % N, t = uniforms.t.value; put.setXYZW(i, x, y + .045, z, yaw); born.setXY(i, t, side); put.needsUpdate = born.needsUpdate = true;
      for (let k = i * DUST; k < (i + 1) * DUST; k++) { at.setXYZ(k, x, y, z); time.setX(k, t); } at.needsUpdate = time.needsUpdate = true;
    },
    update(dt, height) { uniforms.t.value += dt; uniforms.px.value = height / 2; },
    clear() { for (let i = 0; i < N; i++) born.setX(i, -99); time.array.fill(-99); born.needsUpdate = time.needsUpdate = true; },
  };
}
