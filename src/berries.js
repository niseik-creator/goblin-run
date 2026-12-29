// Floating berries on the musical floors. Touch one: its magic flies up, settles round his hat and sparkles to a rhythm of its own for a while.
import * as THREE from 'three';
import * as K from './candy.js';
import RHYTHMS from './berries.json';

const LIFE = 8 * 4 * 60 / 104, AGAIN = LIFE + 7, ARMS = 3, TAIL = 26, FREE = 34, COUNT = ARMS * TAIL + FREE;   // eight bars of the music
const PULSE = RHYTHMS.map((b) => b.hits.filter((h) => h[3] >= .4).map((h) => h[0] / 4)); // in beats

function berry({ shape, colour }) {
  const c = new THREE.Color(colour), dark = c.clone().multiplyScalar(.62), out = [];
  if (shape === 'cluster') { for (let i = 0; i < 34; i++) { const y = 1 - (i + .5) / 34 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, w = .19 * (1 + .18 * y); out.push(K.part(new THREE.SphereGeometry(.068, 10, 7), i % 4 ? c : dark, { rough: .6, glow: .12, at: [Math.cos(a) * r * w, y * .235, Math.sin(a) * r * w] })); } }
  else { out.push(K.part(new THREE.SphereGeometry(.245, 28, 20).scale(1, .94, 1), c, { rough: .6, glow: .12, glitter: .3 })); out.push(K.part(new THREE.TorusGeometry(.07, .016, 6, 20).rotateX(Math.PI / 2), dark, { at: [0, -.222, 0] })); }
  for (let i = 0; i < 5; i++) out.push(K.part(new THREE.SphereGeometry(.075, 8, 6).scale(1.5, .28, .62).translate(.09, 0, 0), i % 2 ? 0x5fb53c : 0x4c9a30, { at: [0, .245, 0], rot: [0, i * 1.2566, .22] }));
  out.push(K.part(new THREE.CylinderGeometry(.017, .024, .13, 7), 0x5c8f35, { at: [.01, .31, 0], rot: [0, 0, -.2] })); return K.settle(K.merge(out), 1);
}
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.35, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

/** The magic of one berry: three comets round the hat and loose sparks between them. */
function halo(colour) {
  const seed = new Float32Array(COUNT * 4), arm = new Float32Array(COUNT * 2), pos = new Float32Array(COUNT * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  for (let i = 0; i < COUNT; i++) { const loose = i >= ARMS * TAIL; arm[i * 2] = loose ? -1 : i % ARMS; arm[i * 2 + 1] = loose ? 0 : Math.floor(i / ARMS) / TAIL; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); geo.setAttribute('arm', new THREE.BufferAttribute(arm, 2));
  const uniforms = { t: { value: 99 }, px: { value: 800 }, beat: { value: 0 }, from: { value: new THREE.Vector3() }, hat: { value: new THREE.Vector3() }, ring: { value: new THREE.Vector3(.8, 0, 1) }, c: { value: new THREE.Color(colour) } };
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px,beat;uniform vec3 from,hat,ring;attribute vec4 seed;attribute vec2 arm;varying float a,hot;
      void main(){float loose=step(arm.x,-.5),go=clamp((t-(loose>.5?seed.x*.35:arm.y*.28+arm.x*.08))/.95,0.,1.),e=go*go*(3.-2.*go),end=smoothstep(${(LIFE - 2.4).toFixed(2)},${LIFE.toFixed(2)},t+loose*seed.y*.8);
        float w=ring.z*(t*(loose>.5?1.1+seed.z:2.3))+(loose>.5?seed.x*6.2832:arm.x*2.0944-ring.z*arm.y*1.5),r=ring.x*(loose>.5?.86+.34*seed.w:1.)+.05*beat+end*.5;
        vec3 o=hat+vec3(sin(w)*r,ring.y+.07*sin(w*2.+t*1.7)+(loose>.5?(fract(t*(.25+.2*seed.y)+seed.z)-.35)*.55:0.)+end*.45,cos(w)*r);
        float k=e*7.+seed.x*(loose>.5?6.2832:.7)+arm.x*2.0944;vec3 s=mix(from,hat,e)+vec3(sin(k),0.,cos(k))*(.15+.75*sin(e*3.1416))+vec3(0.,.35*sin(e*3.1416),0.);
        vec3 p=mix(s,o,smoothstep(.55,1.,go));vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;
        float size=loose>.5?.05+.10*seed.y*seed.y:mix(.20,.05,arm.y);gl_PointSize=size*(1.+.75*beat)*projectionMatrix[1][1]*px/gl_Position.w;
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
      float s=seed.y*seed.y;gl_PointSize=(.045+.13*s)*projectionMatrix[1][1]*px/gl_Position.w;a=sin(k*3.1416)*(.6+.4*sin(t*6.+seed.x*60.));hot=seed.w;}`,
    fragmentShader: 'uniform vec3 c;varying float a,hot;void main(){vec2 q=gl_PointCoord*2.-1.,b=abs(q);float d=length(q),star=max(0.,1.-(b.x+b.y)*.9-6.*b.x*b.y),m=max(pow(max(0.,1.-d),2.),star*star*1.4);gl_FragColor=vec4(mix(c,vec3(1.,.98,.94),clamp(m*(.3+hot*.7),0.,1.)),min(1.,a*m*1.5));}',
  }));
  m.frustumCulled = false; m.renderOrder = 3; return m;
}

/** `middle(floor)`: where the floor lies. */
export function makeBerries(parent, middle) {
  const common = { t: { value: 0 }, px: { value: 800 } }, list = RHYTHMS.map((b, i) => {
    const [cx, cz] = middle(b.floor), [x, z, y] = b.spot, g = new THREE.Group(), fruit = new THREE.Mesh(berry(b), K.candy), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: b.colour, transparent: true, opacity: .5, depthWrite: false })), h = halo(b.colour);
    fruit.castShadow = true; glow.scale.setScalar(1.25); glow.renderOrder = 2; g.add(fruit, glow, charm(b.colour, common)); g.position.set(cx + x, y, cz + z); parent.add(g, h); return { i, x: cx + x, z: cz + z, y: y + 1.02, g, fruit, glow, h, there: true, t: 99, age: 9, slot: 0 };
  });
  const place = new THREE.Vector3();
  return {
    list, life: LIFE,
    /** Gives back the berry he touches, if any. */
    touch(pos) {
      for (const b of list) if (b.there && b.age > .4 && Math.hypot(pos.x - b.x, pos.z - b.z) < .78 && Math.abs(pos.y + .9 - b.y) < 1.05) {
        const used = list.filter((q) => q !== b && q.t < LIFE).map((q) => q.slot); b.slot = 0; while (used.includes(b.slot)) b.slot++; b.there = false; b.t = 0; b.h.material.uniforms.from.value.set(b.x, b.y, b.z); return b;
      } return null;
    },
    /** All is as at the beginning. */
    clear() { for (const b of list) { b.there = true; b.t = 99; b.age = 9; b.h.visible = false; } },
    /** `beats`: where the music is; `hat`: the joint his hat sits on. */
    update(dt, time, beats, hat, wide, height) {
      let known = false; common.t.value = time; common.px.value = height / 2; const beat = beats ?? time * 104 / 60;
      for (const b of list) {
        b.age += dt; if (b.t < 90) { b.t += dt; if (b.t > AGAIN) { b.t = 99; b.there = true; b.age = 0; } }
        b.g.visible = b.there; if (b.there) { const k = Math.min(1, b.age / .6), pop = 1 - (1 - k) ** 3 + Math.sin(k * 9) * (1 - k) * .25; b.g.scale.setScalar(Math.max(.001, pop)); b.g.position.y = b.y + .07 * Math.sin(time * 1.9 + b.i * 1.7); b.fruit.rotation.set(.12 * Math.sin(time * 1.3 + b.i), time * .55 + b.i, .1); b.glow.material.opacity = .42 + .14 * Math.sin(time * 2.6 + b.i); }
        const on = b.h.visible = b.t < LIFE; if (!on) continue; if (!known) { hat.getWorldPosition(place); known = true; }
        const u = b.h.material.uniforms, s = b.slot % 4; u.t.value = b.t; u.px.value = height / 2; if (b.t <= dt) u.hat.value.copy(place); else u.hat.value.lerp(place, 1 - Math.exp(-dt * 22)); u.ring.value.set(wide + .16 - s * .05 + (b.slot > 3 ? .16 : 0), .10 + s * .17, s % 2 ? -1 : 1);
        let p = 0; const at = ((beat % 8) + 8) % 8; for (const h of PULSE[b.i]) p = Math.max(p, Math.exp(-((at - h + 8) % 8) * 6)); u.beat.value = p;
      }
    },
  };
}
