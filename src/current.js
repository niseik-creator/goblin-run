// The bass of the totem pole as one sees it: magic current that runs round the edge of the rock. A note sends it off from the front to both sides, it lives as long as the note is, and then it is all but dark.
// The low note is thick and lies close to the stone, the one an octave up is thin and bright and floats above the edge; violet while the bass stands on Eb, blue on F. One draw call; all movement is in the shader.
import * as THREE from 'three';
import { BPM, BASS } from './beat808.js';
import { rock } from './garden.js';

const { PI, floor, min, max, exp } = Math, TAU = PI * 2, STEP = 60 / BPM / 4, LOW = Math.min(...BASS.flat().map((n) => n[1])), ROUND = 144, FORKS = 13, PART = 9, FADE = .026; // seconds in which it dies away: the bass is dry
/** The strands of a note: all the way round, short ones that lick out from the edge, and its light on the stone and on the grass. */
const STRANDS = 3, GROUND = 3, FORK = 4;

/** `z`, `y`: where the rock stands and how high it is. */
export function makeCurrent(parent, pole, high) {
  // Along each strip: the angle round the rock, across, which strand, which of the two notes; how far out the edge is here and a little further on; for a fork its number and how far along
  const P = [], E = [], I = [], put = (a, v, kind, note, r0, r1, id = 0, k = 0) => { P.push(a, v, kind + note * 8); E.push(r0, r1, id, k); };
  const strip = (n, at) => { const o = P.length / 3; for (let i = 0; i <= n; i++) { at(i / n, -1); at(i / n, 1); if (i < n) { const q = o + i * 2; I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } }, NEXT = .02;
  for (let note = 0; note < 2; note++) {
    strip(ROUND, (k, v) => put(k * TAU, v, GROUND, note, rock(k * TAU), 0));
    for (let s = 0; s < STRANDS; s++) strip(ROUND, (k, v) => put(k * TAU, v, s, note, rock(k * TAU), rock(k * TAU + NEXT)));
    for (let f = 0; f < FORKS; f++) { const a = (f + .5) / FORKS * TAU; strip(PART, (k, v) => put(a, v, FORK, note, rock(a), rock(a), f, k)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 4)); g.setIndex(I);
  /** Of the two notes: how strong, how far round (0 to 1), whether it is the high one, and a number of its own; `half`: 0 on Eb, 1 on F. */
  const U = { t: { value: 0 }, high: { value: high }, front: { value: PI / 2 - pole.yaw }, note: { value: [new THREE.Vector4(), new THREE.Vector4()] }, half: { value: new THREE.Vector2() } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform float t,high,front;uniform vec4 note[2];uniform vec2 half_;attribute vec4 edge;varying float v,a,kind,up,run;varying vec3 c;
      float h1(float n){return fract(sin(n*91.345)*47453.5);}
      float zig(float x,float n,float s){float i=floor(x),f=x-i;f=mix(f,f*f*(3.-2.*f),.75);return mix(h1(mod(i,n)+s),h1(mod(i+1.,n)+s),f)*2.-1.;} // corners, but round ones
      float jag(float w,float n,float s,float pace){float q=t*pace,i=floor(q),f=smoothstep(0.,1.,q-i),x=w/6.28318*n;return mix(zig(x,n,s+i*7.),zig(x,n,s+i*7.+7.),f);} // it writhes from shape to shape and never jumps
      vec3 round_(float w,float r,float k,float s){float n=mix(20.,34.,up),j=jag(w,n,s,7.),m=jag(w,n*2.5,s+3.,11.),l=jag(w,9.,s+5.,3.);
        float y=mix(high*(.20+.33*k)+(.13*j+.025*m+.07*l),high+.10+.20*k+(.10*j+.025*m+.10*l),up),out_=mix(1.17-.045*k,1.01+.02*k,up)*r+.05*jag(w,n,s+11.,7.)+mix(.05,.02,up);return vec3(cos(w)*out_,max(.05,y),sin(w)*out_);}
      void main(){int i=position.z>7.5?1:0;vec4 q=note[i];kind=position.z-8.*float(i);v=position.y;up=q.z;float w=position.x,s=q.w+kind*17.;
        float off=abs(mod(w-front+3.14159,6.28318)-3.14159)/3.14159,there=smoothstep(0.,.10,q.y*1.12-off);
        c=mix(mix(vec3(.60,.24,1.),vec3(1.,.36,.90),.5+.5*sin(w*2.+t)),mix(vec3(.16,.46,1.),vec3(.26,.90,1.),.5+.5*sin(w*2.+t)),i==0?half_.x:half_.y);a=q.x*there;run=0.;
        if(a<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
        if(kind>2.5&&kind<3.5){float r=edge.x+(v<0.?-.05:.95);gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(w)*r,.075,sin(w)*r,1.);a*=mix(.80,.40,up);return;}
        vec3 p,n;float wide;
        if(kind>3.5){float k=edge.w,d=h1(edge.z*3.1+s),far=mix(.50,.22,up)*(.55+.75*d)*step(.30,h1(edge.z+s*1.7)),W=w+(d-.5)*.34;
          #define LICK(k) vec3(cos(W+.10*zig((k)*5.,99.,s+edge.z*5.)*(k))*(edge.x*mix(1.10,1.,up)+far*(k)),mix(high*(.25+.55*d)*(1.-.75*(k)*(k))+.05,high+.12+(.12+.20*d)*(k),up)+.10*zig((k)*5.,99.,s+edge.z*9.)*(k)*(1.-(k)*.5),sin(W+.10*zig((k)*5.,99.,s+edge.z*5.)*(k))*(edge.x*mix(1.10,1.,up)+far*(k)))
          p=LICK(k);n=LICK(k+.06);wide=mix(.17,.11,up)*(1.-k*.85)*step(.01,far);a*=1.-k*k*.7;}
        else{run=.5+.5*sin(w*3.-t*9.*(kind==1.?-1.:1.)+kind*2.1);p=round_(w,edge.x,kind,s);n=round_(w+${NEXT.toFixed(2)},edge.y,kind,s);wide=mix(.30,.15,up)*(1.-.24*kind)*(.75+.5*run);a*=mix(1.,.70,kind*.5)*(.45+.55*run);}
        vec4 m=modelViewMatrix*vec4(p,1.),o=modelViewMatrix*vec4(n,1.);vec2 d=o.xy-m.xy+1e-5;float l=length(d);d/=l;wide*=mix(.22,1.,smoothstep(.10,.70,l/length(o.xyz-m.xyz)));/* thinner where one looks along it, or it would fold */m.xy+=vec2(-d.y,d.x)*v*wide;m.xyz*=.985;gl_Position=projectionMatrix*m;}`.replaceAll('half_', 'half2'),
    fragmentShader: `varying float v,a,kind,up,run;varying vec3 c;
      void main(){if(kind>2.5&&kind<3.5){float k=(1.-v)*.5,q=a*k*k*smoothstep(1.,.93,k);gl_FragColor=vec4(c*q*.8,q*.45);return;}
        float e=1.-abs(v),soft=e*e*(.42+.30*e),core=exp(-v*v*mix(44.,40.,up)),q=min(1.,soft+core)*a;gl_FragColor=vec4((mix(c,vec3(1.,.95,1.),core*mix(.70,.88,up))*(soft+core))*a,q*.55);}`,
  }));
  U.half2 = U.half; delete U.half; mesh.position.set(pole.x, 0, pole.z); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; parent.add(mesh);
  let held = false, slot = 0, last = null, one = 0, two = false; const N = U.note.value, now = { m: 0, age: 0, long: 0, n: null, half: 0 }, S = [{ age: 9, long: 0 }, { age: 9, long: 0 }];
  /** The same from the pole's own clock, while nothing is heard: from the bar in which beat 2 came in. */
  const read = (step) => { const s = step - one + 1e-3, bar = floor(s / 16), notes = BASS[(bar % BASS.length + BASS.length) % BASS.length]; let k = notes.length - 1; while (k >= 0 && notes[k][0] - 1 > s - bar * 16) k--; if (k < 0) return false; const q = notes[k]; now.m = q[1]; now.age = (s - bar * 16 - q[0] + 1) * STEP; now.long = q[2] * STEP; now.n = bar * notes.length + k; return true; };
  return {
    mesh, /** What is seen now: for tests. */ now, get on() { return max(N[0].x, N[1].x); },
    warm(on) { held = on; mesh.visible = on; }, clear() { for (const q of S) q.age = 9; for (const q of N) q.x = 0; last = null; two = false; mesh.visible = held; },
    /** `note`: the one that is heard; `heard`: whether anything is. */
    update(dt, note, heard) {
      if (held) return; const plays = pole.on && pole.beat === 2; if (!plays) two = false; else if (!two) { two = true; one = floor(max(0, pole.step + .02) / 16) * 16; last = null; }
      let is = false; if (plays) { if (note) { now.m = note.m; now.age = note.age; now.long = note.long; now.n = note.n; is = true; } else if (!heard) is = read(pole.step); }
      U.t.value += dt; for (const q of S) q.age += dt;
      if (is && now.n !== last) { last = now.n; if (now.age < now.long) { slot = 1 - slot; const q = N[slot]; q.z = now.m - LOW > 6 ? 1 : 0; q.w = (now.n * 37) % 101; S[slot].long = now.long; now.half = floor(((now.n / BASS[0].length) % BASS.length + BASS.length) % BASS.length) >= BASS.length / 2 ? 1 : 0; U.half2.value.setComponent(slot, now.half); S[1 - slot].age = max(S[1 - slot].age, S[1 - slot].long); } }
      if (is && now.n === last && S[slot].long === now.long) S[slot].age = now.age; if (!is) for (const q of S) q.age = max(q.age, q.long); // it stops with the bass
      let any = false; for (let i = 0; i < 2; i++) { const { age, long } = S[i], over = age - long, k = age >= 9 ? 0 : over > 0 ? .62 * exp(-over / FADE) : .62 + .38 * exp(-age * 9); N[i].x = k < .01 ? 0 : k; N[i].y = min(1, .3 + age / .11); if (N[i].x) any = true; }
      mesh.visible = any;
    },
  };
}
