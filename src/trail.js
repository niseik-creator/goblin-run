// Magic footprints: each step leaves a soft boot print of flowing pink light, from which sparks rise until it has melted away.
import * as THREE from 'three';

const N = 64, LIFE = 7, DUST = 18, SOFT = 17;

export function makeTrail(scene) {
  const uniforms = { t: { value: 0 }, px: { value: 800 }, soft: { value: Array.from({ length: SOFT }, () => new THREE.Vector4(999, 0, 0, 1)) } }, put = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), born = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(-99), 3), edge = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), fall = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2), tilt = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  const plane = new THREE.PlaneGeometry(.92, 1.2, 14, 18).rotateX(-Math.PI / 2), geo = new THREE.InstancedBufferGeometry(); geo.index = plane.index; geo.attributes = { position: plane.attributes.position, uv: plane.attributes.uv, put, born, edge, fall, tilt }; geo.instanceCount = N;
  const prints = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    vertexShader: `uniform float t;uniform vec4 soft[${SOFT}];attribute vec4 put,edge;attribute vec3 born;attribute vec2 fall,tilt;varying vec2 u;varying float a,s,rim;
      void main(){a=(t-born.x)/${LIFE}.;if(a>=1.){u=vec2(0.);s=rim=0.;gl_Position=vec4(2.,2.,2.,1.);return;}s=born.y;u=(uv*2.-1.)*vec2(1.,-1.);float c=cos(put.w),n=sin(put.w);vec3 p=position;p=vec3(p.x*c+p.z*n,p.y,p.z*c-p.x*n);p.y+=dot(p.xz,tilt);p+=put.xyz; // tilt: the slope of the ground
        // On a jelly friend a print bends over its round shape, follows it when it is squashed, and ends at its rim: [x, ground, z, height]
        rim=1.;for(int i=0;i<${SOFT};i++){vec4 j=soft[i];if(distance(put.xz,j.xz)<.68&&put.y-j.y>.15&&put.y-j.y<.6){float r=length(p.xz-j.xz)*sqrt(j.w)/.525;rim=1.-smoothstep(.86,.98,r);p.y=j.y+.022+.32*j.w*pow(max(0.,1.-pow(r,6.)),.35);}}
        if(born.z>0.)rim*=1.-smoothstep(0.,.45,t-born.z); // another print has taken its place
        // Over the edge of what he stands on it runs down the side, further and further. edge: middle, half sizes (or radius, 0); fall: turn, height of the side
        if(fall.y>0.){vec2 e=p.xz-edge.xy,q,o;float d;c=cos(fall.x);n=sin(fall.x);if(edge.w>0.){vec2 l=vec2(e.x*c-e.y*n,e.x*n+e.y*c);q=clamp(l,-edge.zw,edge.zw);o=l-q;d=length(o);if(d>0.)q+=o/d*.07;q=vec2(q.x*c+q.y*n,q.y*c-q.x*n);}else{float m=length(e);d=m-edge.z;q=e/max(m,.001)*(edge.z+.07);}
          if(d>0.){float drop=d*(1.+a*(1.1+.7*sin(position.x*19.+born.x*7.)));p.xz=edge.xy+mix(p.xz-edge.xy,q,smoothstep(0.,.10,d));p.y-=drop;rim*=1.-smoothstep(fall.y*.75,fall.y,drop);}}
        gl_Position=a<1.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
    fragmentShader: `uniform float t;varying vec2 u;varying float a,s,rim;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=u*vec2(2.0,1.6);p.x=p.x*s-.06*p.y;float w=n(u*3.+vec2(t*.35,-t*.5)+s*7.)*.6+n(u*7.-vec2(t*.4,t*.7))*.4;p+=(w-.5)*(.10+.75*a*a);
        float sole=1.-length((p-vec2(0.,.30))/vec2(.66,.60)),heel=1.-length((p-vec2(0.,-.62))/vec2(.50,.32)),d=max(sole,heel);
        float shape=smoothstep(-.10,.32,d),core=smoothstep(.05,.55,d)*smoothstep(.30,.75,w),halo=smoothstep(-.75,.25,d);halo*=halo*(1.-smoothstep(.72,1.,length(u)));
        float fresh=1.-smoothstep(0.,.09,a),fade=1.-smoothstep(.40,1.,a),glow=.86+.14*sin(t*3.+put0(s));
        vec3 c=mix(vec3(1.,.30,.70),vec3(1.,.86,.96),clamp(core*.75+fresh*.8*shape,0.,1.));
        gl_FragColor=vec4(c,min(1.,(shape*(.46+.42*w)+core*.40+halo*.55)*glow+fresh*halo*.5)*fade*rim*smoothstep(0.,.006,a));}`.replace('put0(s)', 's*2.+a*9.'),
  }));
  // Sparks and soft motes keep rising from every print
  const seed = new Float32Array(N * DUST * 4), at = new THREE.BufferAttribute(new Float32Array(N * DUST * 3), 3), time = new THREE.BufferAttribute(new Float32Array(N * DUST).fill(-99), 1); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', at); dg.setAttribute('born', time); dg.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px;attribute float born;attribute vec4 seed;varying float a,soft;
      void main(){float k=(t-born-seed.w*seed.w*5.2)/(1.3+seed.x*1.5);float on=step(0.,k)*step(k,1.);soft=step(.62,fract(seed.y*7.3));a=on*sin(pow(k,.6)*3.1416)*mix(.70+.30*sin(t*9.+seed.y*40.),.34,soft);
        float turn=seed.y*6.28+k*2.6,r=.06+.13*seed.z+.12*k;vec3 p=position+vec3(sin(turn)*r,.05+k*(.40+.95*seed.z*seed.z),cos(turn)*r*1.4);
        vec4 q=viewMatrix*vec4(p,1.);gl_Position=on>0.?projectionMatrix*q:vec4(2.,2.,2.,1.);gl_PointSize=mix(.10+.17*seed.x*seed.x,.20+.20*seed.x,soft)*(1.-.4*k)*projectionMatrix[1][1]*px/gl_Position.w;}`,
    fragmentShader: `varying float a,soft;void main(){vec2 c=abs(gl_PointCoord*2.-1.);float d=length(c),s=max(0.,1.-(c.x+c.y)*.9-6.*c.x*c.y);float m=mix(max(pow(max(0.,1.-d),2.2),s*s*1.6),pow(max(0.,1.-d*d),2.),soft);
      gl_FragColor=vec4(mix(vec3(1.,.36,.74),vec3(1.,.93,.98),m*(1.-.6*soft)),min(1.,a*m*1.25));}`,
  }));
  prints.frustumCulled = dust.frustumCulled = false; prints.renderOrder = 1; dust.renderOrder = 3; scene.add(prints, dust); let next = 0, held = false, till = -1; // until then something of the last print can be seen
  prints.visible = dust.visible = false;
  return {
    /** `on`: what he stands on, if the print may hang over its edge. */
    step(x, y, z, yaw, side, on = null, [sx, sz] = [0, 0]) {
      const i = next++ % N, t = uniforms.t.value; till = t + LIFE + 1.5; put.setXYZW(i, x, y + .045, z, yaw); born.setXYZ(i, t, side, 0); if (on) edge.setXYZW(i, on.x, on.z, on.r || on.hx, on.r ? 0 : on.hz); tilt.setXY(i, sx, sz); tilt.needsUpdate = true; fall.setXY(i, on?.yaw || 0, on ? Math.min(on.h, 1.2) : 0); edge.needsUpdate = fall.needsUpdate = true; put.needsUpdate = born.needsUpdate = true;
      for (let k = i * DUST; k < (i + 1) * DUST; k++) { at.setXYZ(k, x, y, z); time.setX(k, t); } at.needsUpdate = time.needsUpdate = true;
    },
    /** Older prints this close make room for new ones: they would run together into a blot. */
    clean(x, z, r) { const t = uniforms.t.value; for (let i = 0; i < N; i++) if (t - born.getX(i) < LIFE && !(born.getZ(i) > 0) && Math.hypot(put.getX(i) - x, put.getZ(i) - z) < r) { born.setZ(i, t); born.needsUpdate = true; } },
    /** The prints to be seen now: [x, z, side] */
    get list() { const l = []; for (let i = 0; i < N; i++) if (uniforms.t.value - born.getX(i) < LIFE && !(born.getZ(i) > 0)) l.push([put.getX(i), put.getZ(i), born.getY(i)]); return l; },
    /** Round things that prints lie down on. */
    mould(list) { const l = uniforms.soft.value; for (let i = 0; i < SOFT; i++) { const j = list?.[i]; if (j) l[i].set(j.x, j.ground, j.z, j.body.scale.y); else l[i].set(999, 0, 0, 1); } },
    update(dt, height) { uniforms.t.value += dt; uniforms.px.value = height / 2; prints.visible = dust.visible = held || uniforms.t.value < till; },
    /** Shown once behind the start screen, so that the shaders are ready for the first step. */
    warm(on) { held = on; },
    clear() { till = -1; for (let i = 0; i < N; i++) born.setX(i, -99); time.array.fill(-99); born.needsUpdate = time.needsUpdate = true; },
  };
}
