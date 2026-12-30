// The tail behind somebody who is shot up into the air: three ribbons of light in the colours of the sweets that wind round his way, and dust that stays behind. Two draws, and only while there is something to see.
import * as THREE from 'three';

const N = 30, WAYS = 3, DUST = 72, LIFE = .85, EACH = 1 / 60, COLOURS = [0xff4f9a, 0x2fd8cf, 0xffb52e].map((c) => new THREE.Color(c));
export function makeComet(scene) {
  const n = N * WAYS * 2, at = new THREE.BufferAttribute(new Float32Array(n * 3), 3), glow = new THREE.BufferAttribute(new Float32Array(n * 2), 2), tint = new Float32Array(n * 3), I = [];
  for (let w = 0; w < WAYS; w++) for (let i = 0; i < N; i++) for (const s of [0, 1]) { const v = (w * N + i) * 2 + s; COLOURS[w].toArray(tint, v * 3); if (i && s) { const a = v - 1; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', at); g.setAttribute('glow', glow); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); g.setIndex(I); for (const a of [at, glow]) a.setUsage(THREE.DynamicDrawUsage);
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, band = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...light,
    vertexShader: 'attribute vec2 glow;attribute vec3 tint;varying vec2 v;varying vec3 c;void main(){v=glow;c=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;varying vec3 c;void main(){float e=1.-abs(v.x),a=v.y*(e*e*.75+.6*exp(-v.x*v.x*26.));gl_FragColor=vec4(mix(c,vec3(1.),.55*exp(-v.x*v.x*26.))*a,a);}' }));
  const spot = new THREE.BufferAttribute(new Float32Array(DUST * 3), 3), born = new THREE.BufferAttribute(new Float32Array(DUST * 2).fill(-99), 2), hue = new Float32Array(DUST * 3), d = new THREE.BufferGeometry(), U = { t: { value: 0 }, px: { value: 400 } };
  for (let i = 0; i < DUST; i++) COLOURS[i % WAYS].toArray(hue, i * 3); d.setAttribute('position', spot); d.setAttribute('born', born); d.setAttribute('tint', new THREE.BufferAttribute(hue, 3));
  const dust = new THREE.Points(d, new THREE.ShaderMaterial({ ...light, uniforms: U,
    vertexShader: 'uniform float t,px;attribute vec2 born;attribute vec3 tint;varying float a;varying vec3 c;void main(){float k=(t-born.x)/1.1;c=tint;a=k>=0.&&k<1.?(1.-k)*(.65+.35*sin(k*30.+born.x*50.)):0.;vec3 q=position;q.y-=.5*k*k;vec4 p=modelViewMatrix*vec4(q,1.);gl_Position=a>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);gl_PointSize=born.y*(1.-.4*k)*projectionMatrix[1][1]*px/gl_Position.w;}',
    fragmentShader: 'varying float a;varying vec3 c;void main(){vec2 q=abs(gl_PointCoord*2.-1.);float l=length(q),s=max(0.,1.-(q.x+q.y)*.9-6.*q.x*q.y),m=max(pow(max(0.,1.-l),2.2),s*s*1.6);gl_FragColor=vec4(mix(c,vec3(1.),s)*m*a*1.3,m*a);}' }));
  for (const o of [band, dust]) { o.frustumCulled = false; o.renderOrder = 4; o.visible = false; scene.add(o); }
  const way = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, s: 0, t: -99, a: 0 })); let head = 0, time = 0, wait = 0, next = 0, till = -1, held = false, turn = 0;
  const put = (i, j) => way[(head - i - j + N * 2) % N];
  return {
    warm(on) { held = on; band.visible = dust.visible = on; },
    clear() { till = -1; for (const p of way) p.t = -99; born.array.fill(-99); born.needsUpdate = true; band.visible = dust.visible = false; },
    /** `on`: how strong the tail is right now, 0 to 1; `at`: where he is; `camera`: the ribbons turn to it. */
    update(dt, on, p, camera, height) {
      time += dt; U.t.value = time; U.px.value = height / 2; if (held) return; if (on <= 0 && time > till) { band.visible = dust.visible = false; return; }
      if (on > 0) { till = time + 1.2; if (!band.visible) for (const q of way) q.t = -99; band.visible = dust.visible = true; }
      turn += dt * 9; wait += dt; const fresh = wait >= EACH * .9; if (fresh && on > 0) { wait = 0; head = (head + 1) % N; Object.assign(way[head], { x: p.x, y: p.y + .55, z: p.z, s: on, t: time, a: turn }); for (let k = 0; k < 2; k++) { const i = next++ % DUST, a = Math.random() * 6.28, r = .12 + .3 * Math.random(); spot.setXYZ(i, p.x + Math.cos(a) * r, p.y + .2 + Math.random() * .5, p.z + Math.sin(a) * r); born.setXY(i, time, (.07 + .13 * Math.random()) * (.4 + .6 * on)); } spot.needsUpdate = born.needsUpdate = true; }
      // Every ribbon: the places he came by, wound round them, wide at him and narrow at its end
      const c = camera.position; for (let w = 0; w < WAYS; w++) for (let i = 0; i < N; i++) {
        const q = put(i, 0), old = Math.min(1, (time - q.t) / LIFE), k = q.t < 0 ? 0 : 1 - old, a = q.a + w * 2.094, r = .20 + .14 * old, x = q.x + Math.cos(a) * r, y = q.y, z = q.z + Math.sin(a) * r, cx = c.x - x, cz = c.z - z, l = Math.hypot(cx, cz) || 1, h = (.06 + .14 * k) * q.s, v = (w * N + i) * 2, dead = k <= 0;
        const X = dead ? p.x : x, Y = dead ? p.y : y, Z = dead ? p.z : z, u = dead ? 0 : h; at.setXYZ(v, X - cz / l * u, Y, Z + cx / l * u); at.setXYZ(v + 1, X + cz / l * u, Y, Z - cx / l * u); const s = Math.sqrt(k) * q.s * .9; glow.setXY(v, -1, s); glow.setXY(v + 1, 1, s);
      }
      at.needsUpdate = glow.needsUpdate = true;
    },
  };
}
