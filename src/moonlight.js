// The magic of the cookie moon when it is bonked: it lights up from behind, rings of light run out from it like the hum of its bell, stars and tiny crescents
// tumble out in three waves, and while it drifts round it trails stardust. Every hit in a row gives more. Two draws, and none while it sleeps.
import * as THREE from 'three';

const N = 320, WAVES = [[0, 46], [.17, 30], [.38, 24]], MORE = .28, RATE = 26, SHINE = 2.6, { random, sin, cos, PI } = Math;
const light = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export function makeMoonlight(parent) {
  const geo = new THREE.BufferGeometry(), born = new THREE.BufferAttribute(new Float32Array(N * 3), 3), way = new THREE.BufferAttribute(new Float32Array(N * 3), 3), life = new THREE.BufferAttribute(new Float32Array(N * 4).fill(-99), 4); // when, how long, how large, what: 0 dust, 1 a star, 2 a crescent, and the share behind the point is its colour
  geo.setAttribute('position', born); geo.setAttribute('way', way); geo.setAttribute('life', life);
  const u = { t: { value: 0 }, px: { value: 800 } }, dust = new THREE.Points(geo, new THREE.ShaderMaterial({ ...light, uniforms: u,
    vertexShader: `uniform float t,px;attribute vec3 way;attribute vec4 life;varying float a,kind,hue,turn;
      void main(){float k=(t-life.x)/max(.01,life.y);kind=floor(life.w);hue=fract(life.w);if(k<=0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;a=0.;return;}
        float s=t-life.x,e=1.-pow(1.-k,2.6);vec3 q=position+way*e+vec3(sin(s*2.3+hue*40.)*.10,-.34*k*k,cos(s*1.9+hue*50.)*.10)*smoothstep(.1,.6,k);
        a=smoothstep(0.,.07,k)*(1.-k*k*k)*(kind<.5?.55+.45*sin(t*17.+hue*90.):kind<1.5?.75+.25*sin(t*13.+hue*70.):1.);turn=(hue-.5)*1.6+sin(s*2.+hue*30.)*.5;
        vec4 p=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*p;gl_PointSize=life.z*(.35+.65*smoothstep(0.,.16,k))*(1.-.35*k)*projectionMatrix[1][1]*px/gl_Position.w;}`,
    fragmentShader: `varying float a,kind,hue,turn;
      void main(){vec2 c=gl_PointCoord*2.-1.;c.y=-c.y;float d=length(c),m,core;
        if(kind<.5){m=pow(max(0.,1.-d),1.9);core=m*m;}
        else if(kind<1.5){vec2 b=abs(c);float r=exp(-b.x*15.)*pow(max(0.,1.-b.y),1.6)+exp(-b.y*15.)*pow(max(0.,1.-b.x),1.6);core=min(1.,r+exp(-d*d*22.));m=min(1.,core+.38*exp(-d*d*5.)*(1.-smoothstep(.7,1.,d)));}
        else{float x=cos(turn),y=sin(turn);c=mat2(x,-y,y,x)*c;float moon=smoothstep(.66,.58,length(c))*smoothstep(.46,.54,length(c-vec2(.27,.10)));core=moon*.45;m=min(1.,moon+.30*exp(-d*d*4.)*(1.-smoothstep(.7,1.,d)));}
        vec3 tint=hue<.55?vec3(1.,.74,.20):hue<.82?vec3(.62,.45,1.):vec3(1.,.50,.82);float q=m*a;gl_FragColor=vec4(mix(tint,vec3(1.,.98,.88),core)*q,q*.85);
        #include <colorspace_fragment>
      }` }));
  // Stands behind the moon and faces us: the shine and the rings
  const v = { t: { value: 9 }, big: { value: 0 } }, shine = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...light, uniforms: v,
    vertexShader: 'varying vec2 u;void main(){u=position.xy*2.6;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.z-=.45;p.xy+=u;gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform float t,big;varying vec2 u;
      float hoop(float r,float late,float s){float k=(t-late)/1.15;if(k<=0.||k>=1.)return 0.;float R=.35+(1.75+.35*big)*(1.-pow(1.-k,2.2)),d=(r-R)/(.040+.045*k);return exp(-d*d)*s*(1.-k)*(1.-k*.4);}
      void main(){float r=length(u),w=atan(u.y,u.x),up=smoothstep(0.,.07,t),gone=1.-smoothstep(.5,2.6,t),hum=.86+.14*sin(t*11.);
        float glow=exp(-r*r*1.5)*.85*up*gone*hum,ray=pow(.5+.5*sin(w*8.+t*.9),5.)*exp(-r*r*1.1)*.7*up*(1.-smoothstep(.3,1.7,t)),flash=exp(-r*r*2.4)*exp(-t*9.);
        float h=hoop(r,0.,1.)+hoop(r,.22,.72)+hoop(r,.44,.5)+hoop(r,.66,.34),m=min(1.,(glow+ray+flash+h)*(1.+.2*big))*(1.-smoothstep(2.2,2.6,r));
        vec3 c=mix(mix(vec3(1.,.80,.34),vec3(.66,.50,1.),smoothstep(.5,1.9,r)),vec3(1.,.98,.88),min(1.,flash+h*.45+glow*.35));gl_FragColor=vec4(c*m,m*.8);
        #include <colorspace_fragment>
      }` }));
  dust.frustumCulled = shine.frustumCulled = false; dust.renderOrder = 4; shine.renderOrder = 3; dust.visible = shine.visible = false; dust.userData.slim = shine.userData.slim = true; parent.add(dust, shine);
  let next = 0, last = -9, age = 9, waves = 0, more = 1, owed = 0, held = false;
  /** One of them from the place `p`: `out` how far it flies. */
  function one(p, out, up, long, size, kind) { const i = next++ % N, a = random() * PI * 2, h = random() * 2 - 1, f = Math.sqrt(1 - h * h) * out; born.setXYZ(i, p.x + sin(a) * .3, p.y + h * .3, p.z + cos(a) * .3); way.setXYZ(i, sin(a) * f, h * out * .8 + up, cos(a) * f); life.setXYZW(i, u.t.value, long, size, kind + random() * .98); last = Math.max(last, u.t.value + long); born.needsUpdate = way.needsUpdate = life.needsUpdate = true; }
  return {
    /** For tests: how many are to be seen now, and how long ago it was hit. */
    get alive() { let k = 0; for (let i = 0; i < N; i++) if (life.getX(i) <= u.t.value && life.getX(i) + life.getY(i) > u.t.value) k++; return k; }, get age() { return age; }, parts: [dust, shine],
    warm(on) { held = on; dust.visible = shine.visible = on; },
    /** It has been hit for the n-th time in a row. */
    fire(n) { age = 0; waves = 0; owed = 0; more = 1 + MORE * n; v.big.value = n / 3; },
    clear() { life.array.fill(-99); life.needsUpdate = true; age = 9; last = -9; waves = WAVES.length; dust.visible = shine.visible = held; },
    /** `p`: where the moon is. `trail`: how much dust it leaves behind, 0 to 1. */
    update(dt, p, trail, height) {
      u.t.value += dt; age += dt; u.px.value = height / 2; v.t.value = age;
      while (waves < WAVES.length && age >= WAVES[waves][0]) { const k = WAVES[waves++][1] * more; for (let i = 0; i < k; i++) { const kind = i % 6 === 0 ? 2 : i % 3 === 1 ? 1 : 0; one(p, .9 + 1.1 * random(), .25 + .35 * random(), 1.3 + 1.3 * random(), kind === 2 ? .20 + .10 * random() : kind ? .22 + .26 * random() : .08 + .10 * random(), kind); } }
      if (trail > 0) for (owed += dt * RATE * trail; owed >= 1; owed--) { const kind = random() < .22 ? 1 : 0; one(p, .12 + .2 * random(), -.25 * random(), 1.1 + .9 * random(), kind ? .20 + .14 * random() : .07 + .08 * random(), kind); }
      if (held) return; dust.visible = u.t.value < last; shine.visible = age < SHINE; shine.position.copy(p);
    },
  };
}
