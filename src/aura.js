// The magic of the totem pole while it plays: ribbons of light and star dust wind slowly up around it to the star, and one sees what one hears - every face gives off a puff of its own colour
// when it plays, the bass rolls out from the foot in a broad soft wave, and the star sheds a little shower on every bar. Beat 1 is calm, beat 2 richer. Two draw calls; all movement is in the shaders.
import * as THREE from 'three';
import { BEATS, BASS } from './beat808.js';

const { min, max, exp, floor, random } = Math, SLOTS = 14, EACH = 26, DUST = 260, BANDS = 3, PART = 72;
/** What each sound looks like: colour, how far it goes, how big its grains are, how many of them, how long it lasts, how much they are stars. */
const LOOK = {
  kick: [0xff5f9e, .95, 1.45, 1, .95, .1], snare: [0xffa56b, .75, 1, .8, .7, .3], clap: [0xff9be0, .70, .95, .8, .65, .5], closed: [0xa9e8ff, .42, .62, .34, .42, .3],
  open: [0x5fe6cf, .72, .8, .7, .85, .3], cowbell: [0xffc93a, .62, 1.55, .36, .9, 1], bass: [0xa884ff, .60, 1.05, .55, .85, .1], star: [0xffd98a, 1.15, 1.0, 1, 1.9, .8],
}, LOOKS = Object.fromEntries(Object.entries(LOOK).map(([k, [c, ...v]]) => [k, { c: new THREE.Color(c).convertLinearToSRGB(), v }]));

export function poleAura(pole) {
  const T = pole.totem, group = new THREE.Group(), foot = T.group.position.y, k = T.group.scale.y, top = () => foot + (T.star.group.position.y + T.star.height * .5) * k; pole.group.add(group);
  const four = () => Array.from({ length: SLOTS }, () => new THREE.Vector4(-99, 0, 1, 1)), uniforms = { t: { value: 0 }, px: { value: 800 }, on: { value: 0 }, rich: { value: 0 }, wane: { value: 0 }, foot: { value: foot }, top: { value: top() }, wave: { value: new THREE.Vector4(-99, -99, -99, -99) }, born: { value: four() }, form: { value: four() }, tint: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3(1, 1, 1)) } };
  // Points: each is dust (slot -1) or a grain in one of the puffs. In a mixed order, so that fewer of them on a slow device are still some of everything
  const n = DUST + SLOTS * EACH, seed = new Float32Array(n * 4), slot = new Float32Array(n), order = Array.from({ length: n }, (_, i) => (i < DUST ? -1 : (i - DUST) % SLOTS)); for (let i = n - 1; i > 0; i--) { const j = floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } for (let i = 0; i < n; i++) { slot[i] = order[i]; for (let q = 0; q < 4; q++) seed[i * 4 + q] = random(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); geo.setAttribute('slot', new THREE.BufferAttribute(slot, 1));
  const shades = 'vec3 hue(float a){a=fract(a)*3.;vec3 p=vec3(1.,.50,.80),g=vec3(1.,.80,.40),b=vec3(.45,.90,.92);return a<1.?mix(p,g,a):a<2.?mix(g,b,a-1.):mix(b,p,a-2.);}';
  const dust = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px,on,rich,wane,foot,top;uniform vec4 born[${SLOTS}],form[${SLOTS}];uniform vec3 tint[${SLOTS}];attribute vec4 seed;attribute float slot;varying float a,hot;varying vec3 c;${shades}
      void main(){vec3 p;float size;
        if(slot<-.5){float k=fract(t*(.050+.035*seed.y)+seed.x),w=seed.z*6.2832+t*.55+k*7.5,r=mix(1.22,.74,k)*(.72+.50*seed.w);p=vec3(sin(w)*r,mix(foot+.05,top,k),cos(w)*r);
          float s=seed.y*seed.y*seed.y;size=.055+.15*s;a=smoothstep(0.,.10,k)*smoothstep(1.,.88,k)*(.62+.38*sin(t*2.6+seed.x*60.))*step(seed.w,mix(.42,1.,rich))*mix(.62,.9,rich);hot=.35+.5*s;c=hue(k*1.3+seed.z*.35+t*.04);}
        else{int i=int(slot+.5);vec4 b=born[i],f=form[i];float k=(t-b.x)/f.z,e=1.-pow(1.-clamp(k,0.,1.),3.);c=tint[i];hot=seed.w;
          float w=(seed.x-.5)*2.;w=b.w>1.5?w*3.1416:sign(w)*mix(.55,1.75,abs(w));float up=(seed.y-.5)*2.;
          if(b.w>1.5){float r=f.x*(.25+.75*seed.z)*e;p=vec3(sin(w)*r,b.y+.25+.35*e*up-1.5*k*k*(.5+.5*seed.w),cos(w)*r);} // the star's little shower
          else p=vec3(sin(w)*(${(.65 * k).toFixed(3)}+f.x*e*(.35+.65*seed.z)),b.y+up*(.12+.30*f.x*e)+.22*k*k,cos(w)*(${(.65 * k).toFixed(3)}+f.x*e*(.35+.65*seed.z))); // from the face, to the front and the sides
          size=(.075+.12*seed.w*seed.w)*f.y*(1.-.45*k);a=k>0.&&k<1.?smoothstep(0.,.08,k)*pow(1.-k,1.3)*step(seed.w*.98,b.z)*mix(.80,1.,rich):0.;}
        p.y=mix(p.y,foot+.04,wane*wane);p.xz*=1.+.5*wane*wane;
        vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=a>.004&&on>.002?projectionMatrix*q:vec4(2.,2.,2.,1.);gl_PointSize=size*projectionMatrix[1][1]*px/gl_Position.w;a*=on;}`,
    fragmentShader: `varying float a,hot;varying vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.,b=abs(q);float d=length(q),star=max(0.,1.-(b.x+b.y)*.9-6.*b.x*b.y),m=max(pow(max(0.,1.-d),2.2),star*star*1.3);gl_FragColor=vec4(mix(c,vec3(1.,.97,.92),clamp(m*(.15+.55*hot),0.,.75)),min(.92,a*m*1.45));}`,
  }));
  // One mesh for the ribbons and the waves on the rock: x along, y across, z which (3 is the ground)
  const P = [], I = []; for (let b = 0; b < BANDS; b++) for (let i = 0; i <= PART; i++) { const o = P.length / 3; P.push(i / PART, -1, b, i / PART, 1, b); if (i < PART) I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } { const o = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(x, y, 3); I.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setIndex(I);
  const bands = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float t,wane,foot,top;varying float s,v,kind;varying vec3 c;${shades}
      vec3 at(float s,float b){float h=fract(t*.075+b/3.),y=clamp(h*1.45-s*.45,0.,1.),w=b*2.0944+t*.42+y*10.5,r=mix(1.20,.70,y)*(1.+.10*sin(t*.9+y*6.+b*2.));vec3 p=vec3(sin(w)*r,mix(foot+.05,top,y),cos(w)*r);p.y=mix(p.y,foot+.05,wane*wane);p.xz*=1.+.5*wane*wane;return p;}
      void main(){s=position.x;v=position.y;kind=position.z;c=vec3(0.);if(kind>2.5){gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*1.9,foot+.035,position.y*1.9,1.);return;}
        float h=fract(t*.075+kind/3.),y=h*1.45-s*.45;c=hue(kind/3.+y*.55+t*.03);vec4 p=modelViewMatrix*vec4(at(s,kind),1.),q=modelViewMatrix*vec4(at(s+.012,kind),1.);vec2 d=normalize(q.xy-p.xy+1e-5);p.xy+=vec2(-d.y,d.x)*v*.15*smoothstep(1.,.35,s)*smoothstep(0.,.06,s);s=s+(y<0.||y>1.?9.:0.);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float t,on,rich;uniform vec4 wave;varying float s,v,kind;varying vec3 c;
      void main(){if(kind>2.5){float r=length(vec2(s,v))*1.9,a=0.;for(int i=0;i<4;i++){float k=(t-wave[i])/1.1;if(k<0.||k>1.)continue;float e=1.-(1.-k)*(1.-k),d=(r-.45-1.2*e)/(.16+.20*k);a+=exp(-d*d)*(1.-k)*(1.-k)*smoothstep(0.,.1,k);}a=min(.42,a*.42)*smoothstep(1.62,1.25,r)*on;if(a<.004)discard;gl_FragColor=vec4(mix(vec3(.62,.46,1.),vec3(1.,.62,.90),clamp(r-.6,0.,1.)),a);return;}
        if(s>1.)discard;float g=exp(-v*v*5.)-.007,k=exp(-v*v*60.);gl_FragColor=vec4(mix(c,vec3(1.,.97,.93),k*.55),min(.62,g*.30+k*.42)*smoothstep(1.,.45,s)*smoothstep(0.,.05,s)*on*mix(.55,1.,rich));}`,
  }));
  dust.frustumCulled = bands.frustumCulled = false; dust.renderOrder = bands.renderOrder = 3; group.add(bands, dust);
  let next = 0, waves = 0, one = 0, was = 0, last = null, held = false; const u = uniforms, WAVE = ['x', 'y', 'z', 'w'];
  const puff = (sound, y, all = false) => { const { c, v: [far, size, many, life] } = LOOKS[sound], i = next++ % SLOTS; u.born.value[i].set(u.t.value, y, many, all ? 2 : 1); u.form.value[i].set(far, size, life, 0); u.tint.value[i].set(c.r, c.g, c.b); aura.puffs++; };
  const hit = (step, beat) => {
    const s = (step % 16 + 16) % 16 + 1, parts = BEATS[beat]; for (const id in parts) if (parts[id].steps.includes(s)) { const l = T.links.find((q) => q.id === id); if (l) puff(parts[id].sound, foot + (l.group.position.y + (l.height || l.step) * .5) * k); }
    if (beat === 2) for (const b of BASS[(floor(step / 16) - one) % BASS.length] || []) if (b[0] === s) u.wave.value[WAVE[waves++ % 4]] = u.t.value;
    if (s === 1) puff('star', u.top.value, true);
  };
  const aura = {
    group, uniforms, /** For tests: how many puffs there have been. */ puffs: 0, get on() { return u.on.value; },
    warm(on) { held = on; group.visible = on; }, /** Fewer grains on slow devices. */ thin(share) { geo.setDrawRange(0, Math.ceil(n * max(.35, share))); },
    clear() { u.on.value = u.rich.value = u.wane.value = 0; last = null; was = 0; group.visible = held; for (const b of u.born.value) b.x = -99; u.wave.value.set(-99, -99, -99, -99); },
    /** After the pole: `height` is that of the picture in points. */
    update(dt, height) {
      if (held || (!pole.on && !group.visible)) return; u.px.value = height / 2; u.t.value += dt; if (pole.on) {
        if (!group.visible || u.wane.value) { aura.clear(); group.visible = true; u.top.value = top(); }
        const now = floor(pole.step + .02); if (pole.beat !== was || now < last - 2) { was = pole.beat; one = floor(max(0, now) / 16); } // the bar in which beat 2 comes in is its first
        if (now >= 0 && now !== last) { if (last !== null && now === last + 2) hit(last + 1, pole.beat); if (last === null || now > last || now < last - 2) { hit(now, pole.beat); last = now; } }
        u.on.value += (1 - u.on.value) * (1 - exp(-dt * 2.2)); u.rich.value += ((pole.beat === 2 ? 1 : 0) - u.rich.value) * (1 - exp(-dt * 2));
      } else { u.wane.value = min(1, u.wane.value + dt / 1.25); u.on.value *= u.wane.value > .55 ? exp(-dt * 6) : 1; if (u.wane.value === 1) aura.clear(); } // drawn down with the cry, and out over the rock
    },
  };
  aura.clear(); return aura;
}
