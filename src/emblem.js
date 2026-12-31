// The sign over the castle's portal: instead of a name, a small thing of its own for every world. It shows where one is going, and changes with the reels.
import * as THREE from 'three';
import * as K from './candy.js';
import { makeHead } from './totem.js';
import { smooth } from './geo.js';

const { sin, cos, max, min, exp } = Math, SIZE = 1.72;
/** The course: a small sweet island in the air. About 1 high and wide, its middle at (0, 0, 0). */
function isle() {
  const out = [], put = (g, at, rot = [0, 0, 0], k = 1) => out.push(K.move(K.settle(g, 0), at, rot, k)), grass = (x, y, z, k) => k.setRGB(.17, .50, .10).multiplyScalar(.82 + .30 * K.noise(x * 9, y * 9, z * 9));
  put(K.earth(.52, .62, true), [0, .02, 0]);
  const top = new THREE.SphereGeometry(.56, 30, 14), p = top.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i); p.setY(i, y > 0 ? y * .24 : y * (.34 + .10 * sin(a * 7) + .06 * sin(a * 13 + 1))); } top.computeVertexNormals(); put(K.part(top, grass, { fuzz: .4 }), [0, -.25, 0]);
  put(K.mushroom('red', { seg: 30, q: 1 }), [-.10, -.17, .02], [0, .5, .05], .80); put(K.mushroom('blue', { seg: 20, q: .6 }), [-.40, -.20, .20], [0, 1, .12], .30); put(K.lollipop(0xf0446e, 3, 24), [.32, -.17, .02], [0, 0, -.12], .60);
  put(K.part(new THREE.OctahedronGeometry(.12, 0).scale(1, 1.4, 1), 0xffc62e, { rough: .3, glow: .45, flat: true }), [.36, -.04, .34], [0, .4, .1]); put(K.part(new THREE.SphereGeometry(.055, 12, 8), 0xff8fc8, { rough: .4, glow: .2 }), [-.12, -.10, .46]);
  const g = K.merge(out), y = g.attributes.fy; for (let i = 0; i < y.count; i++) y.setY(i, y.getY(i) + .26); return g; // a little light of its own: it hangs before a pale wall
}

/** `x`, `y`, `z`: its middle. The totem's head is only fetched when `fetch` is called, once there is time. */
export function makeEmblem(x, y, z) {
  const group = new THREE.Group(), turn = new THREE.Group(), things = [new THREE.Group(), new THREE.Group()]; group.position.set(x, y, z); group.add(turn); for (const q of things) { q.visible = false; turn.add(q); }
  const island = new THREE.Mesh(isle(), K.candy); island.castShadow = true; island.receiveShadow = true; island.position.y = -.20; island.scale.setScalar(1.30); things[0].add(island);
  // Light behind it, so that it stands out from the wall
  const k = { value: 0 }, halo = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.ShaderMaterial({ uniforms: { t: K.U.time, k }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,k;varying vec2 u;void main(){float r=length(u),w=atan(u.y,u.x),ray=pow(.5+.5*sin(w*9.+t*.5)*sin(w*4.-t*.35),2.);vec3 c=mix(vec3(1.,.78,.45),vec3(1.,.96,.84),exp(-r*r*7.));gl_FragColor=vec4(c,(exp(-r*r*5.5)*.62+ray*.26*smoothstep(.95,.35,r)*smoothstep(.15,.45,r))*(.90+.10*sin(t*1.9))*k*smoothstep(1.,.8,r));}` })); halo.position.z = -.62; halo.renderOrder = 3; group.add(halo);
  let head = null, now = -1, want = -1, at = 0, out = 0;
  const has = (i) => i !== 1 || !!head?.there;
  const me = {
    group, /** Called when a new one appears. */ onShow: null, get now() { return now; }, get whole() { return !!head?.there; },
    /** `prepare`: makes the graphics chip ready for it before it is shown. */
    fetch(prepare) { if (head) return head.ready; head = makeHead('gorilla'); return head.ready = head.ready.then(async (ok) => { if (!ok) return; const h = head.mesh; h.position.set(0, -head.height * .5, 0); const s = new THREE.Group(); s.add(h); s.scale.setScalar(SIZE / Math.max(head.height, head.radius * 1.7)); things[1].add(s); head.scale.value = SIZE / Math.max(head.height, head.radius * 1.7); await prepare?.(s); head.there = true; }); },
    show(i, snap = false) { want = i; if (snap && has(i)) { now = i; at = 9; out = 0; } },
    update(dt, t) {
      if (now !== want && has(want)) { out += dt / .22; if (now < 0 || out >= 1) { now = want; at = out = 0; me.onShow?.(group.position); } } else out = 0;
      at += dt; const s = now < 0 ? 0 : max(.001, (1 - exp(-at * 7) * cos(at * 13)) * (1 - smooth(0, 1, out))); things.forEach((q, i) => { q.visible = i === now; }); turn.scale.setScalar(max(.001, s)); k.value = min(1, s);
      turn.rotation.y = .38 * sin(t * .8) + 6.2832 * exp(-at * 4.2) + 4 * out * out; turn.position.y = .055 * sin(t * 1.5); turn.rotation.z = .03 * sin(t * 1.1);
    },
  };
  return me;
}
