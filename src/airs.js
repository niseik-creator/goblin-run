// What floats in the air of the castle square: a few specks of light that drift with the wind, the way the flags are pointing, and the magic that bubbles up from the well.
import * as THREE from 'three';
import * as K from './candy.js';

const seeds = (n, k = 4) => { const g = new THREE.BufferGeometry(), q = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) q[i * k + j] = (Math.sin((i + 1) * (12.9898 + j * 31.7)) * 43758.5453 % 1 + 1) % 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('q', new THREE.BufferAttribute(q, k)); return g; };
const points = (n, vertexShader, fragmentShader, extra = {}) => { const m = new THREE.Points(seeds(n), new THREE.ShaderMaterial({ uniforms: { t: K.U.time, px: K.U.px }, transparent: true, depthWrite: false, vertexShader: `attribute vec4 q;uniform float t,px;varying float a,h,k;${vertexShader}`, fragmentShader: `uniform float t;varying float a,h,k;${fragmentShader}`, ...extra })); m.frustumCulled = false; m.renderOrder = 4; return m; };

/** Only a few, and small. They cross the square from left to right, in soft waves and now and then a little quicker. */
export function makeWind() {
  return points(24, `void main(){float v=.045+.035*q.x,f=fract(q.y+t*v+.035*sin(t*.35+q.w*2.)),w=q.z*6.283;h=q.w;
      vec3 p=vec3(-11.5+23.*f,.7+5.2*q.z*q.z+.35*sin(f*9.+w)+.14*sin(t*1.1+w*3.),-8.5+13.5*q.w+.5*sin(f*7.+w*2.)-3.*f);
      vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=max(2.5,(.07+.08*q.x*q.x)*projectionMatrix[1][1]*px/gl_Position.w);k=q.x;
      a=smoothstep(0.,.14,f)*smoothstep(1.,.82,f)*(.55+.45*sin(t*(1.1+q.x)+w*5.))*.75;}`,
  `void main(){vec2 c=gl_PointCoord*2.-1.;float d=length(c),m=exp(-d*d*7.)*.75+exp(-d*d*40.);gl_FragColor=vec4(mix(mix(vec3(1.,.72,.90),vec3(1.,.90,.62),step(.45,h)),vec3(.80,.86,1.),step(.8,h)),min(1.,m)*a*smoothstep(1.,.7,d));}`);
}

/** Bubbles of light that rise out of the water, swing, drift off with the wind and burst; the water below them glows and seethes. Foot of the well at (0, 0, 0); `yaw`: how it is turned. */
export function makeBrew(yaw = 0) {
  const g = new THREE.Group(), wind = `vec2(${Math.cos(yaw).toFixed(3)},${Math.sin(yaw).toFixed(3)})`;
  const water = new THREE.Mesh(new THREE.CircleGeometry(.735, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: K.U.time }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 u;void main(){u=position.xz/.735;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t;varying vec2 u;float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
      void main(){float r=length(u),w=atan(u.y,u.x),s=sin(w*3.+r*7.-t*1.6)*.5+.5,z=sin(w*2.-r*10.+t*1.1)*.5+.5,rings=0.;for(int i=0;i<4;i++){float f=float(i),k=fract(t*.55+f*.27),n=floor(t*.55+f*.27);vec2 c=(vec2(h2(vec2(n,f)),h2(vec2(f,n+3.)))-.5)*1.1;rings+=exp(-pow((length(u-c)-k*.34)/.035,2.))*(1.-k);}
        vec3 c=mix(vec3(.10,.42,.62),mix(vec3(.18,.86,.80),vec3(.95,.42,.85),z),.35+.65*s);gl_FragColor=vec4(c*(.75+.5*exp(-r*r*2.))+vec3(.9,1.,1.)*rings*.7,(.62+.25*exp(-r*r*3.))*smoothstep(1.,.86,r));}` })); water.position.y = .537; water.renderOrder = 1;
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(.92, .66, 1.25, 28, 1, true).translate(0, 1.13, 0), new THREE.ShaderMaterial({ uniforms: { t: K.U.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t;varying vec2 u;void main(){float w=u.x*6.2832,n=.5+.5*sin(w*3.+t*.7+u.y*2.)*sin(w*5.-t*.9);gl_FragColor=vec4(mix(vec3(.20,.85,.80),vec3(.85,.35,.80),u.y)*pow(1.-u.y,2.2)*(.10+.16*n)*smoothstep(0.,.05,u.y),1.);}` })); glow.renderOrder = 3;
  const bubbles = points(30, `void main(){float f=fract(q.y+t*(.10+.09*q.x)),w=q.z*6.283,r=.50*sqrt(q.w)*(1.-.35*f);k=f;h=fract(q.w*7.);vec2 c=vec2(cos(w),sin(w))*r+vec2(sin(t*1.7+w*3.),cos(t*1.3+w*2.))*.09*smoothstep(0.,.3,f)+${wind}*f*f*.95;
      vec4 e=modelViewMatrix*vec4(c.x,.55+f*(1.5+1.5*q.x),c.y,1.);gl_Position=projectionMatrix*e;float pop=smoothstep(.93,1.,f),s=(.10+.19*q.x*q.w)*(.35+.65*smoothstep(0.,.18,f))*(1.+.7*pop);gl_PointSize=s*projectionMatrix[1][1]*px/gl_Position.w;a=smoothstep(0.,.05,f)*(1.-pop);}`,
  `void main(){vec2 c=gl_PointCoord*2.-1.;c.y=-c.y;float d=length(c);if(d>1.)discard;vec3 tint=mix(mix(vec3(.25,.95,.88),vec3(1.,.48,.86),step(.36,h)),vec3(.70,.55,1.),step(.72,h));float rim=smoothstep(.45,.93,d)*smoothstep(1.,.92,d),shine=exp(-dot(c-vec2(-.34,.38),c-vec2(-.34,.38))*26.),low=exp(-dot(c-vec2(.32,-.42),c-vec2(.32,-.42))*14.);
      vec3 film=.5+.5*cos(6.283*(vec3(0.,.33,.67)+c.y*.5+k*2.+h));gl_FragColor=vec4(mix(tint,film,.28)*(.75+.6*rim)+shine+low*.35*tint,min(1.,.20+.72*rim+shine+low*.3)*a);}`);
  const sparks = points(14, `void main(){float f=fract(q.y*3.+t*(.16+.12*q.x)),w=q.z*6.283+f*2.;h=q.w;k=f;vec2 c=vec2(cos(w),sin(w))*(.15+.40*q.w)+${wind}*f*f*1.2;vec4 e=modelViewMatrix*vec4(c.x,.55+f*(1.7+1.6*q.w),c.y,1.);gl_Position=projectionMatrix*e;gl_PointSize=(.10+.12*q.x)*projectionMatrix[1][1]*px/gl_Position.w;a=sin(f*3.1416)*(.6+.4*sin(t*6.+w*9.));}`,
    'void main(){vec2 c=abs(gl_PointCoord*2.-1.);float d=length(c),s=max(0.,1.-(c.x+c.y)*.95-6.*c.x*c.y),m=max(pow(max(0.,1.-d),2.6)*.8,s*s*1.6);gl_FragColor=vec4(mix(vec3(.62,1.,.95),vec3(1.,.84,.96),step(.5,h)),min(1.,m*a));}');
  g.add(water, glow, bubbles, sparks); return g;
}
