// The journey between two worlds: one flies through a whirl of light, seen from behind, towards what is coming. It is the same fine trip every time,
// however quickly the world behind it is ready, and at its end the light opens and the new world comes out of the middle of it.
// Building a world blocks the page for long stretches, so nothing here is drawn along the way: the pictures are made before it sets off,
// and only turn and grow. That is done by the compositor alone. The whirl looks the same Q times larger and a little further round, so it can go on for ever.
// The way home is another one: a quiet night sky with rings of golden light that sink away behind one, who now comes towards us.
import * as THREE from 'three';
import { COLS, ROWS, settle } from './portrait.js';
const $ = (id) => document.getElementById(id), Q = 1.5, OUT = .62, HOME = -.16, SIZE = 1280, DUST = 768, LAP = 560, SLOW = 1300, LAST = 2500, OPEN = 1150; // ms: one round, the shortest trip, and how long the light takes to open
const INKS = { course: [[1, .26, .66], [1, .80, .42], [.36, .10, .66]], studio: [[.10, .78, .80], [.86, .96, .50], [.13, .20, .52]], arena: [[.62, .34, .86], [1, .74, .34], [.10, .06, .30]] };
export const LIGHT = { course: 0xff8fd0, studio: 0x7fe8e0, arena: 0xc39cff };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const SHADER = `precision highp float;varying vec2 p;uniform vec3 a,b,c;uniform float dust,TH,home;const float TAU=6.2831853,L=${Math.log(Q).toFixed(6)};
  float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
  float vn(vec2 q,vec2 m){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);vec2 e=vec2(1.,0.);return mix(mix(h2(mod(i,m)),h2(mod(i+e.xy,m)),f.x),mix(h2(mod(i+e.yx,m)),h2(mod(i+e.xx,m)),f.x),f.y);}
  /** Sparks in the wall of the whirl, drawn out by the speed. */
  float sparks(vec2 q,vec2 m,float share,vec2 k){vec2 i=floor(q),f=fract(q)-.5;float n=h2(mod(i,m)+.5),r=h2(mod(i,m)+9.5);f-=vec2(r-.5,fract(r*7.)-.5)*.5;vec2 d=f*k;return step(1.-share,n)*exp(-dot(d,d))*(.4+.6*fract(n*77.));}
  void main(){float r=length(p),u=log(max(r,1e-4))/L,v=(atan(p.y,p.x)-TH*u)/TAU;
    if(dust>.5){float s=sparks(vec2(v*26.,u*2.),vec2(26.,2.),.30,vec2(13.,3.2))+.8*sparks(vec2(v*44.+.5,u*3.),vec2(44.,3.),.22,vec2(11.,3.));s*=smoothstep(.05,.16,r)*smoothstep(1.,.86,r);gl_FragColor=vec4(mix(vec3(1.,.86,.96),vec3(1.,.93,.70),step(.5,fract(v*13.)))*s,s*.85);return;}
    if(home>.5){ // rings of light, one behind the other, with rays between them
      float n=vn(vec2(v*9.,u*2.),vec2(9.,2.))*.65+vn(vec2(v*24.,u*4.),vec2(24.,4.))*.35,f=fract(u+.05*sin(v*TAU*3.)+(n-.5)*.10),d=min(f,1.-f),ray=pow(vn(vec2(v*34.,0.),vec2(34.,1.)),2.);
      vec3 k=c*(.55+1.1*n)+a*(.16+.55*pow(n,3.))+a*ray*.30+b*(exp(-pow(d/.030,2.))*(.75+.5*n)+exp(-d*9.)*.36)*(.55+.6*n);
      k+=vec3(1.,.96,.88)*(sparks(vec2(v*60.,u*6.),vec2(60.,6.),.16,vec2(7.,7.))+1.1*sparks(vec2(v*30.,u*3.),vec2(30.,3.),.12,vec2(9.,9.)));float x=smoothstep(.055,.125,r)*smoothstep(1.,.93,r);gl_FragColor=vec4(min(k,vec3(1.))*x,x);return;}
    float w=vn(vec2(v*10.,u*2.),vec2(10.,2.))*.6+vn(vec2(v*22.,u*4.),vec2(22.,4.))*.3+vn(vec2(v*46.,u*8.),vec2(46.,8.))*.1; // soft clouds that make the arms uneven
    float ph=v*5.+u*1.+.13*sin((v*3.+u)*TAU)+.09*sin((v*4.-u)*TAU+1.)+.05*sin((v*9.+u)*TAU+2.),f=fract(ph),fold=.5+.5*sin((v*5.-u*1.)*TAU+w*5.);
    float band=smoothstep(.0,.16,f)*(1.-smoothstep(.42,.66,f)),line=exp(-pow((f-.76)/.050,2.)),thin=exp(-pow((f-.90)/.022,2.)),gloss=exp(-pow((f-.20)/.055,2.));
    vec3 k=mix(c*(.55+.8*w),a*(.55+.75*fold*w+.25*fold),band);k=mix(k,b*(.80+.45*w),line*(.45+.5*w));k=mix(k,b,thin*.45);k+=mix(a,vec3(1.),.6)*gloss*(.10+.34*w*fold);
    k+=mix(a,b,.4)*pow(vn(vec2(v*16.+3.,u*2.),vec2(16.,2.)),4.)*.8;k+=vec3(1.,.95,.9)*(sparks(vec2(v*70.,u*7.),vec2(70.,7.),.10,vec2(6.,6.))*.9+sparks(vec2(v*38.,u*4.),vec2(38.,4.),.10,vec2(9.,3.))*.9);
    float x=smoothstep(.055,.125,r)*smoothstep(1.,.93,r);gl_FragColor=vec4(min(k,vec3(1.))*x,x);}`; // open in the middle: that is where the new world comes out

/** Paints with the game's own renderer, one small tile after the other: a second WebGL context, or one large picture, is more than a phone may have to spare. */
const TILE = 256; let brush = null;
function paint(renderer, to, size, inks, dust) {
  brush ||= (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const U = {}; for (const k of ['a', 'b', 'c']) U[k] = { value: new THREE.Vector3() }; for (const k of ['dust', 'TH', 'home']) U[k] = { value: 0 }; U.part = { value: new THREE.Vector3() };
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ uniforms: U, vertexShader: 'attribute vec3 position;varying vec2 p;uniform vec3 part;void main(){p=part.xy+position.xy*part.z;gl_Position=vec4(position,1.);}', fragmentShader: SHADER, depthTest: false, depthWrite: false, blending: THREE.NoBlending })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { s, U, cam: new THREE.Camera(), px: new Uint8Array(TILE * TILE * 4) }; })();
  const { s, U, cam, px } = brush, home = inks === INKS.arena, target = new THREE.WebGLRenderTarget(TILE, TILE, { depthBuffer: false }), ctx = to.getContext('2d'), out = new ImageData(TILE, TILE), d = out.data;
  ['a', 'b', 'c'].forEach((n, i) => U[n].value.fromArray(inks[i])); U.dust.value = dust ? 1 : 0; U.home.value = home ? 1 : 0; U.TH.value = !dust && home ? HOME : OUT; if (to.width !== size) to.width = to.height = size; const f = TILE / size;
  for (let y = 0; y < size; y += TILE) for (let x = 0; x < size; x += TILE) {
    U.part.value.set(-1 + 2 * x / size + f, 1 - 2 * y / size - f, f); renderer.setRenderTarget(target); renderer.render(s, cam); renderer.readRenderTargetPixels(target, 0, 0, TILE, TILE, px); settle(px, d, TILE, TILE); ctx.putImageData(out, x, y);
  }
  renderer.setRenderTarget(null); target.dispose();
}

export function makeVortex(renderer) {
  const L = $('load'), whirl = $('whirl'), near = $('near'), far = $('far'), hero = $('hero'), light = $('light'), sway = $('sway'), strip = hero.querySelector('canvas'), row = strip.parentElement, loop1 = $('loop');
  let runs = [], t0 = 0, painted = null, dusty = false;
  const play = (e, frames, o) => { const a = e.animate(frames, o); runs.push(a); return a; }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /** Growing evenly to the eye: every step as many times larger as the one before. `from`, `to`: in rounds. */
  const flight = (from, to, n = 24, ease = (t) => t, turn = OUT, base = 0) => Array.from({ length: n + 1 }, (_, i) => { const k = from + (to - from) * ease(i / n); return { offset: i / n, transform: `rotate(${(-(base + (k - from) * turn) * 180 / Math.PI).toFixed(3)}deg) scale(${(Q ** k).toFixed(5)})` }; });
  const lap = (a) => { const t = a?.effect.getComputedTiming(); return t?.progress ?? 0; };
  const me = {
    /** The canvas for the pictures of the one who flies. */ strip,
    get shown() { return !L.hidden; },
    /** Painted ahead of time, so that the journey sets off at once. */
    prepare(land) {
      if (painted === land) return; paint(renderer, whirl, SIZE, INKS[land], false); painted = land;
      if (!dusty) { dusty = true; paint(renderer, far, DUST, INKS[land], true); near.width = near.height = DUST; near.getContext('2d').drawImage(far, 0, 0); }
    },
    async open(land) {
      me.prepare(land); me.reset(); L.className = land; L.hidden = false; const still = calm(), home = me.home = land === 'arena', way = home ? [1, 0] : [0, 1] /* sinking away it must never grow smaller than the screen */, turn = home ? HOME : OUT, pace = home ? SLOW : LAP, loop = { iterations: Infinity };
      play(L, [{ opacity: 0 }, { opacity: 1 }], { duration: 340, easing: 'ease-out', fill: 'both' });
      if (still) { play(hero, [{ opacity: 1 }, { opacity: 1 }], { duration: 1, fill: 'both' }); } else {
        me.spin = play(whirl, flight(...way, 24, undefined, turn, way[0] * turn), { duration: pace, ...loop }); me.haze = play(far, flight(...way, 24, undefined, OUT, way[0] * OUT), { duration: pace * .62, ...loop }); me.rain = play(near, flight(...way, 24, undefined, OUT, way[0] * OUT), { duration: pace * .40, ...loop });
        play(sway, [0, .25, .5, .75, 1].map((o) => ({ offset: o, transform: `translate(${(3.2 * Math.sin(o * 6.283)).toFixed(2)}vmin, ${(2.4 * Math.sin(o * 12.566 + 1)).toFixed(2)}vmin) rotate(${(4 * Math.sin(o * 6.283 + 1)).toFixed(2)}deg)`, easing: 'ease-in-out' })), { duration: 5200, ...loop });
        play(light, [{ transform: 'scale(.92)' }, { transform: 'scale(1.10)' }], { duration: 760, direction: 'alternate', easing: 'ease-in-out', ...loop });
        play(loop1, Array.from({ length: 41 }, (_, i) => { // a loop: once round along the wall of the whirl, wider in the middle of it, always with her feet outwards
          const k = i / 40, e = k * k * (3 - 2 * k), g = 6.2832 * e * (home ? -1 : 1), r = Math.sin(Math.PI * k) ** .8, R = home ? 17 : 21; return { offset: k, transform: `translate(${(-Math.sin(g) * R * r).toFixed(2)}vmin, ${((Math.cos(g) - 1) * R * r * 1.25).toFixed(2)}vmin) rotate(${(g * 57.2958).toFixed(2)}deg) scale(${(1 - .20 * r).toFixed(3)})` }; }), { delay: home ? 1000 : 760, duration: 1350, fill: 'both' });
        play(row, Array.from({ length: 5 }, (_, i) => ({ transform: `translateY(${[0, -1.6, 0, 1.6, 0][i]}%) rotate(${[-5, 1, 6, 1, -5][i]}deg)`, easing: 'ease-in-out' })), { duration: 2500, ...loop });
        if (home) play(hero, [{ transform: 'translateY(-4vh) scale(.10) rotate(-200deg)', opacity: 0 }, { transform: 'translateY(-3vh) scale(.16) rotate(-150deg)', opacity: 1, offset: .15, easing: 'cubic-bezier(.3,.5,.3,1)' }, { transform: 'none', opacity: 1 }], { duration: 1250, fill: 'both' }); // out of the depth, turning once
        else play(hero, [{ transform: 'translateY(75vh) scale(2.5)', opacity: 0 }, { transform: 'translateY(30vh) scale(1.6)', opacity: 1, offset: .35, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'none', opacity: 1 }], { duration: 950, fill: 'both' });
        const f = Array.from({ length: COLS * ROWS }, (_, i) => ({ offset: i / (COLS * ROWS), transform: `translate(${-(i % COLS) * 100 / COLS}%, ${-Math.floor(i / COLS) * 100 / ROWS}%)`, easing: 'steps(1, end)' })); play(strip, [...f, { ...f[0], offset: 1 }], { duration: 1250, ...loop });
      }
      t0 = performance.now(); await Promise.race([Promise.all(runs.map((a) => a.ready)), wait(300)]);
    },
    /** The trip has its length, also when the world is ready at once. */
    async rest(ms = LAST) { const left = ms - (performance.now() - t0); if (left > 0) await wait(left); },
    /** The light in the middle opens on the new world, and the whirl rushes past. Resolves when nothing of it is left. */
    async leave() {
      L.classList.add('out'); if (calm()) { play(L, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'both' }); await wait(520); return me.done(); }
      const rush = (t) => .28 * t + .72 * t * t * t, k = 7.6; for (const [e, a, n] of [[whirl, me.spin, k], [far, me.haze, k * 1.2], [near, me.rain, k * 1.4]]) { const from = me.home ? 1 - lap(a) : lap(a); a.cancel(); play(e, flight(from, from + n, 30, rush, e !== whirl ? OUT : me.home ? HOME : OUT * .55, from * (e === whirl && me.home ? HOME : OUT)), { duration: OPEN, fill: 'both' }); }
      play(light, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.7)', offset: .22, easing: 'ease-out' }, { opacity: 0, transform: 'scale(3.4)', offset: .70 }, { opacity: 0, transform: 'scale(3.4)' }], { duration: OPEN, fill: 'both' });
      if (me.home) play(hero, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-1vh) scale(.94)', opacity: 1, offset: .14, easing: 'cubic-bezier(.5,0,.8,.6)' }, { transform: 'translateY(-46vh) scale(2.6)', opacity: 1, offset: .42 }, { transform: 'translateY(-95vh) scale(3.6)', opacity: 0, offset: .52 }, { transform: 'translateY(-95vh) scale(3.6)', opacity: 0 }], { duration: OPEN, fill: 'both' }); // over our heads
      else play(hero, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(2vh) scale(1.06)', opacity: 1, offset: .16, easing: 'cubic-bezier(.5,0,.8,.6)' }, { transform: 'translateY(-1vh) scale(.24)', opacity: 1, offset: .50 }, { transform: 'translateY(-1vh) scale(.12)', opacity: 0, offset: .60 }, { transform: 'scale(.12)', opacity: 0 }], { duration: OPEN, fill: 'both' });
      play($('dusk'), [{ opacity: 1 }, { opacity: 0, offset: .3 }, { opacity: 0 }], { duration: OPEN, fill: 'both' }); play(L, [{ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0 }], { duration: OPEN, fill: 'both' });
      await wait(OPEN + 20); me.done();
    },
    done() { L.hidden = true; L.classList.remove('out'); me.reset(); },
    reset() { for (const a of runs) a.cancel(); runs = []; },
  };
  return me;
}
