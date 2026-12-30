// Floating berries on the musical floors. Touch one: its magic flies up, settles round his hat and sparkles to a rhythm of its own for two bars.
// Small instruments fly along with it: every one hops exactly when it sounds, so that one can see what one hears.
import * as THREE from 'three';
import * as K from './candy.js';
import { berry, skin } from './fruit.js';
import { makeFilm } from './film.js';
import RHYTHMS from './berries.json';
import { CLAPS } from './claps.js';

const BEAT = 60 / 104, PLAY = 8, MOST = (PLAY + 2) * BEAT + 1.1, AGAIN = MOST + 6, ARMS = 3, TAIL = 26, FREE = 34, COUNT = ARMS * TAIL + FREE;
/** Sixteenths to beats, with the swing of the music (or without, for the totem pole). */
const swung = (s, swing) => { if (!swing) return s / 4; const at = (e) => e + (e % 2 ? swing : 0), e = s >> 1; return (at(e) + (at(e + 1) - at(e)) / 2 * (s & 1)) / 2; };
// What can be heard, as things: [the thing, size, what flies off it (0 a ring, 1 grains, 2 drops, 3 bubbles), colour of that]
const LOOKS = { woodblock: ['log', 1, 1, '#ffd9a0'], melodic_tom: ['tom', .95, 0, null], taiko_drum: ['drum', 1.15, 0, null], seeds: ['rattle', 1, 1, '#ffe7a6'], beans: ['sack', 1.05, 1, '#c98a5a'], drop: ['drop', 1, 2, '#9fd8ff'], pop: ['bubble', 1, 3, '#ffe3f4'], clap: ['hands', 1.1, 1, '#fff3dc'] };
/** Per berry: its instruments, the deep ones larger, each with its own hits in beats. */
const bands = (swing, pole) => RHYTHMS.map((b, i) => { const by = new Map(), hits = pole && CLAPS[i] ? CLAPS[i].map(([s, k, v]) => [s, 'clap', k, v]) : b.hits; for (const [s, sound, note, v] of hits) { const k = `${sound}${note}`; if (!by.has(k)) by.set(k, { sound, note, hits: [] }); by.get(k).hits.push([swung(s, swing), v]); } const list = [...by.values()].sort((p, q) => p.note - q.note); return list.map((q, i) => ({ ...q, scale: 1.12 - .13 * i, top: Math.max(...q.hits.map((h) => h[1])) })); });

function thing(kind, colour) {
  const c = new THREE.Color(colour), pale = c.clone().lerp(new THREE.Color(0xffffff), .45), out = [], add = (g, col, o) => out.push(K.part(g, col, { rough: .75, glow: .10, ...o })), C = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), B = (r, n = 14) => new THREE.SphereGeometry(r, n, 10);
  if (kind === 'drum' || kind === 'tom') { const w = kind === 'drum' ? .17 : .125, h = kind === 'drum' ? .17 : .20; add(C(w, w * .82, h), c); add(C(w * .97, w * .97, .02), 0xfff3dc, { at: [0, h / 2 + .008, 0] }); for (const y of [-1, 1]) add(new THREE.TorusGeometry(w * (y > 0 ? 1.0 : .84), .017, 7, 24).rotateX(Math.PI / 2), 0xffd66b, { at: [0, y * h / 2, 0] }); for (let i = 0; i < 8; i++) { const a = i * .785; add(C(.008, .008, h, 5), 0xfff3dc, { at: [Math.sin(a) * w * .94, 0, Math.cos(a) * w * .94], rot: [i % 2 ? .1 : -.1, 0, 0] }); } }
  if (kind === 'log') { add(C(.085, .085, .34).rotateZ(Math.PI / 2), 0xa9683a); for (const s of [-1, 1]) { add(C(.074, .074, .012).rotateZ(Math.PI / 2), 0xf0c68c, { at: [s * .172, 0, 0] }); add(C(.04, .04, .014).rotateZ(Math.PI / 2), 0xb97f4b, { at: [s * .173, 0, 0] }); } add(new THREE.BoxGeometry(.2, .03, .04), 0x4a2a16, { at: [0, .075, .02] }); add(C(.012, .012, .24, 7), 0xf0c68c, { at: [.04, .19, .02], rot: [0, 0, -.7] }); add(B(.034), c, { at: [-.045, .115, .02] }); }
  if (kind === 'rattle') { add(B(.125).scale(1, 1.08, 1), c, { at: [0, .07, 0] }); for (let i = 0; i < 6; i++) { const a = i * 1.047; add(B(.022, 8), 0xfff3dc, { at: [Math.sin(a) * .118, .08, Math.cos(a) * .118] }); } add(C(.02, .027, .2, 9), 0xc98f58, { at: [0, -.13, 0] }); add(B(.034, 9), pale, { at: [0, -.235, 0] }); }
  if (kind === 'sack') { add(B(.14).scale(1, .95, .9), 0xcaa273); add(C(.085, .045, .08), 0xdbb68a, { at: [0, .16, 0] }); add(new THREE.TorusGeometry(.05, .016, 7, 16).rotateX(Math.PI / 2), c, { at: [0, .122, 0] }); for (const [x, y, r] of [[-.03, .205, .3], [.035, .21, -.5], [0, .225, 1]]) add(B(.034, 9).scale(1.4, .8, .8), 0x5e3420, { at: [x, y, 0], rot: [0, r, r] }); add(B(.045, 9).scale(1.5, .85, .4), 0x5e3420, { at: [0, .0, .125], rot: [0, 0, .5] }); }
  if (kind === 'hands') for (const s of [-1, 1]) { // two gloves that face each other, with a cuff in the colour of the berry
    add(B(.08).scale(.42, .95, .85), 0xfff3dc, { at: [s * .10, 0, 0] }); for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(.021, .075, 4, 9), 0xfff3dc, { at: [s * (.10 + .012), .105 - .012 * Math.abs(i - 1.4), -.051 + i * .034], rot: [(i - 1.5) * .10, 0, -s * .14] });
    add(new THREE.CapsuleGeometry(.022, .05, 4, 9), 0xfff3dc, { at: [s * .09, .02, .085], rot: [.9, 0, 0] }); add(C(.052, .062, .06), c, { at: [s * .10, -.095, 0] });
  }
  if (kind === 'drop') { add(new THREE.LatheGeometry([[0, -.14], [.075, -.12], [.115, -.05], [.10, .03], [.055, .11], [.018, .18], [0, .21]].map(([x, y]) => new THREE.Vector2(x, y)), 22), 0x5fb8ff, { rough: .5, glow: .3 }); add(B(.028, 8).scale(.7, 1.3, .5), 0xffffff, { glow: .5, at: [-.045, -.02, .092] }); }
  if (kind === 'bubble') { add(B(.12, 20), pale, { rough: .5, glow: .35 }); add(B(.03, 8).scale(1.2, .8, .4), 0xffffff, { glow: .6, at: [-.045, .055, .097] }); add(B(.014, 7), 0xffffff, { glow: .6, at: [.045, -.045, .102] }); }
  return K.settle(K.merge(out.map((g) => (g.index ? g : g))), 1);
}
const WAVE = { drum: 0, tom: 0, log: 1, hands: 1, rattle: 2, sack: 2, drop: 3, bubble: 4 };
/** The sound itself: at each hit a wave of light leaves the magic on the hat. Drums send a broad ring, wood two sharp ones, rattles a crackling one, drops ripples, bubbles beads. */
function wave(kind, colour) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.001, 1, 72, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { h: { value: 9 }, v: { value: 1 }, r: { value: new THREE.Vector2(.6, 1.8) }, kind: { value: WAVE[kind] }, c: { value: new THREE.Color(colour) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'uniform vec2 r;varying vec2 p;void main(){p=position.xz*r.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*r.y,1.);}',
    fragmentShader: `uniform float h,v,kind;uniform vec2 r;uniform vec3 c;varying vec2 p;
      float band(float d,float at,float w){return exp(-pow((d-at)/w,2.));}
      void main(){float d=length(p),w=atan(p.x,p.y),k=clamp(h/.55,0.,1.),e=1.-(1.-k)*(1.-k),at=mix(r.x,r.y-.14,e),m;
        if(kind<.5)m=band(d,at,.085)+.35*band(d,at-.14,.07);
        else if(kind<1.5)m=band(d,at,.028)+.8*band(d,at-.13,.028);
        else if(kind<2.5)m=band(d,at+.045*sin(w*46.),.032)*(.35+.65*step(0.,sin(w*23.+4.)));
        else if(kind<3.5)m=band(d,at,.024)+.7*band(d,at-.10,.022)+.45*band(d,at-.20,.02);
        else m=smoothstep(.055,.035,length(vec2((fract(w*2.8648)-.5)/2.8648*d,d-at)))*.9;
        float a=min(1.,m)*(1.-k)*(1.-k*.4)*(.35+.65*v)*step(r.x*.55,d);if(a<.004)discard;gl_FragColor=vec4(mix(c,vec3(1.),.45*m*(1.-k)),a);}`,
  }));
  m.frustumCulled = false; m.renderOrder = 4; return m;
}
/** What flies off an instrument at each hit. */
function spray(mode, colour) {
  const n = 22, seed = new Float32Array(n * 4).map(() => Math.random()); for (let i = 0; i < n; i++) seed[i * 4] = i / n; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { h: { value: 9 }, v: { value: 1 }, px: { value: 800 }, mode: { value: mode }, at: { value: new THREE.Vector3() }, c: { value: new THREE.Color(colour) } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float h,v,px,mode;uniform vec3 at;attribute vec4 seed;varying float a;
      void main(){float w=seed.x*6.2832,life=mode<.5?.42:mode>2.5?.62:.5,k=clamp(h/life,0.,1.),e=1.-(1.-k)*(1.-k);vec3 d=vec3(sin(w),0.,cos(w)),p;float s;
        if(mode<.5){p=d*(.16+.46*e)*(.7+.3*v)+vec3(0.,.10,0.);s=.085*(1.-.4*k);}
        else if(mode<1.5){p=d*(.10+.34*seed.y)*e+vec3(0.,.12+(.55+.75*seed.z)*h-3.4*h*h,0.);s=.045+.035*seed.w;}
        else if(mode<2.5){p=d*(.06+.30*e)+vec3(0.,-.12+(.5+.35*seed.z)*h-2.6*h*h,0.);s=.06+.03*seed.w;}
        else{p=d*(.10+.16*e)*(.5+seed.y)+vec3(.03*sin(h*14.+w),.05+.55*e*(.4+seed.z),0.);s=.05+.07*seed.w;}
        vec4 q=viewMatrix*vec4(at+p,1.);gl_Position=k<1.?projectionMatrix*q:vec4(2.,2.,2.,1.);gl_PointSize=s*projectionMatrix[1][1]*px/gl_Position.w;a=(1.-k)*(.45+.55*v)*(mode<.5?1.:step(seed.w,.45+.55*v));}`,
    fragmentShader: `uniform float mode;uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord*2.-1.),m=mode<.5?pow(max(0.,1.-d),1.6)*1.6:mode>2.5?smoothstep(1.,.9,d)*(.25+.9*smoothstep(.55,.9,d)):smoothstep(1.,.7,d);gl_FragColor=vec4(mix(c,vec3(1.),mode<.5?.35*m:.15),min(1.,a*m));}`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}

const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.35, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

/** The magic of one berry: three comets round the hat and loose sparks between them. */
function halo(colour) {
  const seed = new Float32Array(COUNT * 4), arm = new Float32Array(COUNT * 2), pos = new Float32Array(COUNT * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  for (let i = 0; i < COUNT; i++) { const loose = i >= ARMS * TAIL; arm[i * 2] = loose ? -1 : i % ARMS; arm[i * 2 + 1] = loose ? 0 : Math.floor(i / ARMS) / TAIL; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); geo.setAttribute('arm', new THREE.BufferAttribute(arm, 2));
  const uniforms = { t: { value: 99 }, px: { value: 800 }, beat: { value: 0 }, life: { value: MOST }, from: { value: new THREE.Vector3() }, hat: { value: new THREE.Vector3() }, ring: { value: new THREE.Vector3(.8, 0, 1) }, c: { value: new THREE.Color(colour) } };
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px,beat,life;uniform vec3 from,hat,ring;attribute vec4 seed;attribute vec2 arm;varying float a,hot;
      void main(){float loose=step(arm.x,-.5),go=clamp((t-(loose>.5?seed.x*.35:arm.y*.28+arm.x*.08))/.95,0.,1.),e=go*go*(3.-2.*go),end=smoothstep(life-.9,life,t+loose*seed.y*.4);
        float w=ring.z*(t*(loose>.5?1.1+seed.z:2.3))+(loose>.5?seed.x*6.2832:arm.x*2.0944-ring.z*arm.y*1.5),r=ring.x*(loose>.5?.86+.34*seed.w:1.)+.15*beat+end*.5;
        vec3 o=hat+vec3(sin(w)*r,ring.y+.07*sin(w*2.+t*1.7)+(loose>.5?(fract(t*(.25+.2*seed.y)+seed.z)-.35)*.55:0.)+end*.45,cos(w)*r);
        float k=e*7.+seed.x*(loose>.5?6.2832:.7)+arm.x*2.0944;vec3 s=mix(from,hat,e)+vec3(sin(k),0.,cos(k))*(.15+.75*sin(e*3.1416))+vec3(0.,.35*sin(e*3.1416),0.);
        vec3 p=mix(s,o,smoothstep(.55,1.,go));vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;
        float size=loose>.5?.05+.10*seed.y*seed.y:mix(.20,.05,arm.y);gl_PointSize=size*(1.+1.1*beat)*projectionMatrix[1][1]*px/gl_Position.w;
        a=step(.001,go)*(1.-end)*(loose>.5?.45+.4*sin(t*7.+seed.x*50.):1.-.75*arm.y)*(.72+.5*beat);hot=loose>.5?seed.z*.6:1.-arm.y;}`,
    fragmentShader: `uniform vec3 c;varying float a,hot;void main(){vec2 q=gl_PointCoord*2.-1.,b=abs(q);float d=length(q),star=max(0.,1.-(b.x+b.y)*.9-6.*b.x*b.y),m=max(pow(max(0.,1.-d),2.),star*star*1.4);gl_FragColor=vec4(mix(c,vec3(1.,.98,.94),clamp(m*m*(.5+hot),0.,1.)),min(1.,a*m*1.5));}`,
  }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 4; return m;
}

/** What makes a berry float: sparks that rise round it in slow spirals. */
function charm(colour, uniforms) {
  const n = 46, seed = new Float32Array(n * 4).map(() => Math.random()), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, c: { value: new THREE.Color(colour) } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px;attribute vec4 seed;varying float a,hot;void main(){float k=fract(t*(.13+.10*seed.y)+seed.x),w=seed.z*6.2832+k*3.4+t*.5,r=.24+.24*sin(k*3.1416)*(.6+.6*seed.w);vec4 q=modelViewMatrix*vec4(sin(w)*r,-.62+k*1.25,cos(w)*r,1.);gl_Position=projectionMatrix*q;
      float s=seed.y*seed.y;gl_PointSize=(.032+.075*s)*projectionMatrix[1][1]*px/gl_Position.w;a=sin(k*3.1416)*(.6+.4*sin(t*6.+seed.x*60.));hot=seed.w;}`,
    fragmentShader: 'uniform vec3 c;varying float a,hot;void main(){vec2 q=gl_PointCoord*2.-1.,b=abs(q);float d=length(q),star=max(0.,1.-(b.x+b.y)*.9-6.*b.x*b.y),m=max(pow(max(0.,1.-d),2.),star*star*1.4);gl_FragColor=vec4(mix(c,vec3(1.,.98,.94),clamp(m*(.3+hot*.7),0.,1.)),min(1.,a*m*1.5));}',
  }));
  m.frustumCulled = false; m.renderOrder = 3; return m;
}

/** With the film running the fruit itself only throws the shadow: a plain egg of the same size does. */
const shade = (g) => { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.48), c = g.boundingBox.getCenter(new THREE.Vector3()); return new THREE.SphereGeometry(1, 14, 9).scale(s.x, s.y, s.z).translate(c.x, c.y, c.z); };
const once = new Map(), kept = (key, f) => { if (!once.has(key)) once.set(key, f()); return once.get(key); }; // geometries that both worlds use
/** `middle(floor)`: where the floor lies. `places`: other spots, [which berry, x, ground, z], in a world so large that only those near him live; they share the `film`. `BEAT`: another tempo than that of the music, and then straight. */
export function makeBerries(parent, middle, places = null, film = makeFilm(), BEAT = 60 / 104) {
  const BANDS = bands(BEAT === 60 / 104 ? .12 : 0, BEAT !== 60 / 104);
  const common = { t: { value: 0 }, px: { value: 800 } }, list = (places || RHYTHMS.map((b, i) => { const [cx, cz] = middle(b.floor), [x, z, y] = b.spot; return [i, cx + x, y, cz + z]; })).map(([i, x, y, z]) => {
    const b = RHYTHMS[i], g = new THREE.Group(), fruit = kept(`b${i}`, () => berry(b)).clone(), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: b.colour, transparent: true, opacity: .5, depthWrite: false })), h = halo(b.magic || b.colour);
    const band = BANDS[i].map((q) => { const [kind, size, mode, tint] = LOOKS[q.sound], m = new THREE.Mesh(kept(`${kind}${b.colour}`, () => thing(kind, b.colour)), K.candy), s = spray(mode, tint || b.magic || b.colour); const ring = wave(kind, b.magic || b.colour); m.frustumCulled = false; m.visible = s.visible = ring.visible = false; parent.add(m, s, ring); return { ...q, kind, size: size * q.scale, m, s, ring }; });
    fruit.castShadow = true; glow.scale.setScalar(1.45); glow.renderOrder = 2; const leaf = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0x7fae4a, transparent: true, opacity: .16, depthWrite: false })); leaf.scale.setScalar(.95); leaf.position.y = .3; leaf.renderOrder = 2; const picture = film.berry(i); const sparks = charm(b.magic || b.colour, common); g.add(picture, fruit, glow, leaf, sparks); g.position.set(x, y, z); parent.add(g, h); return { i, x, z, y: y + 1.02, g, leaf, sparks, solid: fruit.geometry, shade: kept(`s${i}`, () => shade(fruit.geometry)), fruit, picture, glow, h, there: true, band, life: MOST, start: 0, t: 99, age: 9, slot: 0 };
  });
  const place = new THREE.Vector3(), spot = new THREE.Vector3(); let warm = false, now = 0;
  return {
    list, film, life: MOST,
    /** Shows everything for one picture, so that the graphics chip has it ready before the first berry is taken. */
    warm(on) { warm = on; }, /** The real berries in place of their film, as they are seen until it runs. */
    plain() { for (const b of list) { b.fruit.material = skin; b.fruit.geometry = b.solid; } },
    /** The beat on which the rhythm of a berry really begins; null: it is still on its way, and until then the instruments fly along without hopping. */
    begin(b, beat) { b.start = beat ?? now + 99; b.life = beat === null ? 10 : b.t + (beat - now + PLAY) * BEAT + .45; },
    /** Gives back the berry he touches, if any. */
    touch(pos) {
      for (const b of list) if (b.there && b.age > .4 && Math.hypot(pos.x - b.x, pos.z - b.z) < .78 && Math.abs(pos.y + .9 - b.y) < 1.05) {
        const used = list.filter((q) => q !== b && q.t < q.life).map((q) => q.slot); b.slot = 0; while (used.includes(b.slot)) b.slot++; b.there = false; b.t = 0; this.begin(b, Math.ceil((now + .5 / BEAT) / 2) * 2); b.h.material.uniforms.from.value.set(b.x, b.y, b.z); return b;
      } return null;
    },
    /** The magic goes at once: the disco begins. */
    hush() { for (const b of list) if (b.t < b.life) b.life = Math.min(b.life, b.t + .5); },
    /** All is as at the beginning. */
    clear() { film.rest(); for (const b of list) { b.there = true; b.t = 99; b.age = 9; b.h.visible = false; for (const q of b.band) q.m.visible = q.s.visible = q.ring.visible = false; } },
    /** `beats`: where the music is; `hat`: the joint his hat sits on. */
    update(dt, time, beats, hat, wide, height, at) {
      let known = false, close = !places; if (places) { for (const b of list) { b.far = Math.hypot(at.x - b.x, at.z - b.z); if (b.there && b.far < 18) close = true; } }
      const shown = close ? film.run() : film.still(); common.t.value = time; common.px.value = height / 2; const beat = now = beats ?? time / BEAT;
      for (const b of list) {
        b.age += dt; if (b.t < 90) { b.t += dt; if (b.t > Math.max(AGAIN, b.life + 6)) { b.t = 99; b.there = true; b.age = 0; } }
        b.g.visible = b.there && !(b.far > 34) || warm; b.leaf.visible = b.sparks.visible = !(b.far > 18) || warm; if (b.g.visible) { const k = Math.min(1, b.age / .6), pop = 1 - (1 - k) ** 3 + Math.sin(k * 9) * (1 - k) * .25; b.g.scale.setScalar(Math.max(.001, pop)); b.g.position.y = b.y + .07 * Math.sin(time * 1.9 + b.i * 1.7); b.picture.visible = shown; b.fruit.material = shown ? film.ghost : skin; b.fruit.geometry = shown ? b.shade : b.solid; b.picture.material.uniforms.lean.value = .05 * Math.sin(time * 1.3 + b.i); b.fruit.rotation.set(.12 * Math.sin(time * 1.3 + b.i), time * .55 + b.i, .1); b.glow.material.opacity = .42 + .14 * Math.sin(time * 2.6 + b.i); }
        const on = b.h.visible = b.t < b.life || warm; if (!on) { if (b.band[0].m.visible) for (const q of b.band) q.m.visible = q.s.visible = q.ring.visible = false; continue; } if (!known) { hat.getWorldPosition(place); known = true; }
        const u = b.h.material.uniforms, s = b.slot % 4; u.t.value = b.t; u.life.value = b.life; u.px.value = height / 2; if (b.t <= dt) u.hat.value.copy(place); else u.hat.value.lerp(place, 1 - Math.exp(-dt * 22)); u.ring.value.set(wide + .16 - s * .05 + (b.slot > 3 ? .16 : 0), .10 + s * .17, s % 2 ? -1 : 1);
        let p = 0; const at = ((beat % 8) + 8) % 8, since = beat - b.start, far = wide + .27 + (b.slot > 0 ? .1 * b.slot : 0), out = Math.max(0, 1 - Math.max(0, b.t - b.life + .5) / .5);
        for (const [n, q] of b.band.entries()) {
          // Which of its notes was the last, how long ago, how loud
          let ago = 99, v = 0; for (const [h, loud] of q.hits) { const d = (at - h + 8) % 8; if (d < ago && d <= since + .001 && since - d < PLAY - .001) { ago = d; v = loud / q.top; } } { const n = since - ago; v *= Math.min(1, .45 + .22 * n, .45 + .28 * (PLAY - n)); } const s = ago * BEAT, k = v * Math.exp(-s * 9), go = Math.min(1, Math.max(0, (b.t - n * .1) / .95)), e = go * go * (3 - 2 * go), w = b.t * .85 * (b.slot % 2 ? -1 : 1) + n * 6.2832 / b.band.length + b.i, m = q.m;
          spot.set(u.hat.value.x + Math.sin(w) * far, u.hat.value.y + .30 + .14 * b.slot + .04 * Math.sin(b.t * 2.3 + n * 2), u.hat.value.z + Math.cos(w) * far); m.position.lerpVectors(u.from.value, spot, e); m.position.y += .5 * Math.sin(e * Math.PI);
          let y = 1, x = 1, turn = 0, lift = 0, apart = 1; const spring = v * Math.exp(-s * 7) * Math.cos(s * 26);
          if (q.kind === 'drum' || q.kind === 'tom') { y = 1 - .42 * spring; x = 1 + .24 * spring; lift = .16 * v * Math.sin(Math.min(1, s / .26) * Math.PI); } else if (q.kind === 'log') { turn = .5 * spring; lift = .12 * v * Math.sin(Math.min(1, s / .22) * Math.PI); }
          else if (q.kind === 'hands') { apart = 1.35 - v * .95 * Math.exp(-s * 13); lift = .07 * k; y = 1 + .12 * k; }
          else if (q.kind === 'rattle' || q.kind === 'sack') { turn = .75 * v * Math.exp(-s * 8) * Math.sin(s * 52); lift = .05 * k; } else if (q.kind === 'drop') { lift = -.26 * v * Math.sin(Math.min(1, s / .34) * Math.PI); y = 1 + .3 * spring; x = 1 - .15 * spring; } else { const g = Math.min(1, s / .3); x = y = s < .05 ? 1 + 9 * s * v : .35 + .65 * g + .15 * Math.sin(g * Math.PI); }
          const z = 1.18 * q.size * out * Math.min(1, b.t * 5); m.position.y += lift; m.scale.set(Math.max(.001, z * x * apart), Math.max(.001, z * y), Math.max(.001, z * x)); m.rotation.set(0, w, turn, 'YXZ'); m.visible = true;
          const U = q.s.material.uniforms; q.s.visible = s < .7 || warm; U.h.value = s; U.v.value = v; U.px.value = height / 2; if (s < q.last || s < .02) U.at.value.copy(spot); q.last = s; q.ago = s;
          const R = q.ring.material.uniforms; q.ring.visible = s < .55 || warm; R.h.value = s; R.v.value = v; R.r.value.set(wide + .05, wide + 1.05 + .25 * v); q.ring.position.copy(u.hat.value); q.ring.position.y += .10 + .17 * (b.slot % 4) + .05 * n; q.ring.rotation.set(.10 * Math.sin(b.i + n * 2), 0, .10 * Math.cos(b.i + n * 2)); p = Math.max(p, k);
        }
        u.beat.value = p;
      }
    },
  };
}
