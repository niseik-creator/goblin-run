// The figures nobody plays stand in magic circles on the grey slab. Run into one and you are that figure; the one you were stays behind.
import * as THREE from 'three';
import { FIGURES } from './character.js';

const STRIPS = import.meta.glob('./assets/who/*_sway.webp', { eager: true, query: '?url', import: 'default' });
const KEY = 'goblin-figure', store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const COLOUR = { stilk: 0x8fe860, bolle: 0xffa050, flora: 0xff7fc4 }, TALL = { stilk: 3.62, bolle: 2.76, flora: 2.52 };
// Side by side in the far right corner, turned towards the camera: nearer to it they would stand in the way of the player
const SPOTS = [[7.2, -9.6], [9.5, -9.6]], TOUCH = .85, CLEAR = 1.5;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Holds the left arm out and waves from the elbow, clear of the hat. */
export const WAVE = { seconds: 1.7, cues: [], frame: (t, idle) => ({ pose: { ...idle, aLs: 14, aLo: 74 + 3 * Math.sin(t * 13), aLe: 10, aLi: 44 + 18 * Math.sin(t * 13), roll: 3, headRoll: -5, wrist: 0, fist: 0, earUp: idle.earUp + 8 }, hands: [0, 0], y: 0, turn: 0 }) };

/** The choice from last time. When the game gets another first figure, everyone meets that one once; a choice made after that counts again. */
export const remembered = () => { const first = FIGURES[0].id, seen = store.get('goblin-first') === first; store.set('goblin-first', first); return (seen && chosen()) || FIGURES[0]; };
const chosen = () => FIGURES.find((f) => f.id === store.get(KEY));
/** Notes the choice and fetches the pictures of him for the loading screen before it needs them. */
export function remember(f) {
  store.set(KEY, f.id); const i = new Image(); i.src = STRIPS[`./assets/who/${f.id}_sway.webp`]; document.getElementById('load').style.setProperty('--hero', `url("${i.src}")`);
}

function circle(uniforms) {
  const g = new THREE.Group(), n = 26, seed = new Float32Array(n * 3).map(() => Math.random());
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'varying vec2 u;void main(){u=(uv*2.-1.)*1.45;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,near,on;uniform vec3 c;varying vec2 u;void main(){float r=length(u),w=atan(u.y,u.x),R=.80+.025*sin(w*5.+t*.9)+.018*sin(w*9.-t*1.3),d=(r-R)/.17,n=.72+.28*sin(w*3.+t*1.1)*sin(w*5.-t*.7);
      float a=exp(-d*d)*n*(.55+.35*near)+exp(-d*d*9.)*.35*n+(.20+.14*near)*(1.-smoothstep(0.,1.,r));gl_FragColor=vec4(mix(c,vec3(1.,.97,.98),exp(-d*d*7.)*n*.7),min(1.,a)*on*(1.-smoothstep(1.2,1.45,r)));}`,
  }));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const sparks = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,px,near;varying float a;void main(){float k=fract(t*(.10+.12*position.y)+position.x),w=position.z*6.2832+k*1.6,r=.62+.34*position.y;vec4 p=modelViewMatrix*vec4(sin(w)*r,.05+k*(.7+1.2*position.z),cos(w)*r,1.);gl_Position=projectionMatrix*p;
      gl_PointSize=(.07+.12*position.y*position.y)*projectionMatrix[1][1]*px/gl_Position.w;a=sin(k*3.1416)*(.5+.4*near)*(.7+.3*sin(t*8.+position.x*50.));}`,
    fragmentShader: 'uniform vec3 c;uniform float on;varying float a;void main(){vec2 q=abs(gl_PointCoord*2.-1.);float d=length(q),s=max(0.,1.-(q.x+q.y)*.9-6.*q.x*q.y),m=max(pow(max(0.,1.-d),2.4),s*s*1.5);gl_FragColor=vec4(mix(c,vec3(1.),clamp(m*1.2,0.,1.)),min(1.,a*m*1.5)*on);}',
  }));
  ring.position.y = .03; ring.renderOrder = 2; sparks.renderOrder = 3; sparks.frustumCulled = false; g.add(ring, sparks); return g;
}
function label(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d'); g.font = '900 50px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 14; g.strokeStyle = '#4b1d63'; g.strokeText(text, 128, 43); g.fillStyle = '#fff6dc'; g.fillText(text, 128, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 5; return s;
}

/** `make(figure)`: a dressed figure; `taken(old, now, spot)`: the player ran into one. */
export function makeCast(home, first, make, taken) {
  const group = new THREE.Group(), all = {}, labels = {}; home.add(group); let time = 0, wait = 0, turn = 2.4, who = 0;
  const rest = FIGURES.filter((f) => f !== first), tall = rest.findIndex((f) => f.id === 'stilk'); if (tall >= 0) rest.splice(1, 0, ...rest.splice(tall, 1)); // the tall one at the back, where the player stands in front
  const spots = rest.map((f, i) => {
    const uniforms = { t: { value: i * 9 }, px: { value: 800 }, near: { value: 0 }, on: { value: 0 }, c: { value: new THREE.Color(COLOUR[f.id]) } }, base = circle(uniforms); const [x, z] = SPOTS[i]; base.position.set(x, 0, z); group.add(base);
    return { x, z, yaw: -.2, f, g: null, uniforms, armed: true, age: 0, y: 0, vy: 0, air: false, look: 0, base };
  });
  const name = (f) => { const l = labels[f.id] ||= label(f.name); return l; };
  const place = (s, g) => {
    s.g = g; s.f = g.figure; s.age = s.y = s.vy = s.look = 0; s.air = false; g.still(); g.rotation.set(0, s.yaw, 0); g.position.set(s.x, 0, s.z); group.add(g); s.uniforms.c.value.set(COLOUR[s.f.id]);
    if (s.tag) group.remove(s.tag); s.tag = name(s.f); s.tag.position.set(s.x, TALL[s.f.id] + .16, s.z); s.tag.scale.set(1.18, .37, 1); group.add(s.tag);
  };
  /** Quick squash and stretch of someone who has just appeared. */
  const pop = (g, age) => { const k = Math.min(1, age / .5), e = 1 - (1 - k) ** 3, b = Math.sin(k * 9) * (1 - k) * .32; g.scale.set(e * (1 - b * .6) + 1e-3, e * (1 + b) + 1e-3, e * (1 - b * .6) + 1e-3); };
  return {
    group, spots, pop,
    /** Builds the next figure at once. False when all are there. */
    next() { const s = spots.find((q) => !q.g); if (s) place(s, all[s.f.id] ||= make(s.f)); return !!s; },
    /** Builds the figures one at a time when there is a moment to spare. */
    fill(free) {
      const s = spots.find((q) => !q.g); if (!s || wait) return; wait = 1;
      (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => { wait = 0; if (!free() || s.g) return; place(s, all[s.f.id] ||= make(s.f)); setTimeout(() => this.fill(free), 120); }, { timeout: 1500 });
    },
    /** Lets the player touch the figures. Changes `pos` when he is pushed out. */
    touch(pos, busy) {
      for (const s of spots) {
        if (!s.g) continue; const dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz); if (d > CLEAR) s.armed = true; if (d >= TOUCH || pos.y > 1.6) continue;
        if (s.armed && !busy && s.age > .4) { s.armed = false; const now = s.g; group.remove(now); now.scale.setScalar(1); place(s, taken(now, s)); }
        const k = TOUCH / (d || 1); pos.x = d ? s.x + dx * k : s.x; pos.z = d ? s.z + dz * k : s.z + TOUCH;
      }
    },
    update(dt, pos, height) {
      time += dt; const here = spots.filter((s) => s.g);
      if ((turn -= dt) < 0 && here.length) { turn = 2.2 + Math.random() * 2.6; const s = here[who++ % here.length]; if (!s.air && s.age > 1) { if (who % 2) { s.g.party = 0; s.g.act = WAVE; } else { s.g.leap(3.6); s.air = true; s.vy = 3.6; } } }
      for (const s of here) {
        const g = s.g, dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz), near = clamp((3.2 - d) / 1.8, 0, 1), ease = 1 - Math.exp(-dt * 5), u = s.uniforms;
        s.age += dt; u.t.value += dt; u.px.value = height / 2; u.near.value += (near - u.near.value) * ease; u.on.value = Math.min(1, s.age * 1.6); s.tag.material.opacity = Math.min(1, s.age * 2) * (.82 + .18 * near); s.tag.position.y = TALL[s.f.id] + .16 + s.y + .03 * Math.sin(time * 1.7 + s.x);
        if (s.air) { s.vy -= 17 * dt; s.y += s.vy * dt; if (s.y <= 0) { s.y = 0; s.air = false; g.land(.35); } }
        if (g.unseen > 4 && !s.air) { g.time += dt; continue; } // outside the picture and its shadows: he stands still until he is about to be seen
        g.update(dt, 0, s.air, s.vy);
        // He turns to the player: first the head, then a little of the body
        const to = d < 6 ? clamp(swing(Math.atan2(dx, dz) - s.yaw), -1.5, 1.5) : 0; s.look += (to - s.look) * ease; g.rotation.y = s.yaw + s.look * .45; const h = clamp(s.look * .55, -.7, .7); g.head.rotation.y += h; g.scarf.rotation.y += h * .5;
        g.position.y = s.y; pop(g, s.age);
      }
    },
  };
}
