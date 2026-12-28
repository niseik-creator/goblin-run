import * as THREE from 'three';

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });

/** The bare grey slab from the recording. */
export function makeStudio() {
  const g = new THREE.Group(), s = new THREE.Mesh(new THREE.BoxGeometry(24, .4, 24), std(0xffffff));
  s.position.y = -.2; s.receiveShadow = true; g.add(s);
  const solids = [{ x: 0, z: 0, top: 0, hx: 12, hz: 12, yaw: 0, h: .4, snd: 'stone' }];
  return { group: g, slab: s.material, solids, bound: 11.6, spawn: new THREE.Vector3(0, 0, 0), update() {} };
}

/** Floating-island obstacle course. All islands double as colliders. */
export function makeCourse() {
  const group = new THREE.Group(), solids = [], blocks = [], gems = [], pads = [];
  const M = {
    grass: std(0x6fae3d), grass2: std(0x86bf48), dirt: std(0x8a5b3c, { flatShading: true }), rock: std(0x8b8494, { flatShading: true }),
    wood: std(0xa86f3e), wood2: std(0x8c5930), leaf: std(0x3f8a45, { flatShading: true }), leaf2: std(0xe2793a, { flatShading: true }), white: std(0xfff3df),
    red: std(0xd8433c), stone: std(0xb9b0ba, { flatShading: true }),
    gem: std(0xffd23f, { emissive: 0xd98500, emissiveIntensity: .55, roughness: .25, flatShading: true }),
  };
  const add = (geo, mat, x, y, z, parent = group, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; };

  const island = (x, y, z, r, mat = M.grass) => {
    add(new THREE.CylinderGeometry(r, r * .97, .5, 48), mat, x, y - .25, z);
    const cone = new THREE.ConeGeometry(r * .97, r * 1.15 + 1, 14, 5), p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < r * .5) { const k = 1 + .16 * Math.sin(p.getX(i) * 5 + p.getY(i) * 3) ; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    const c = add(cone, M.dirt, x, y - .5 - (r * 1.15 + 1) / 2, z); c.rotation.x = Math.PI; c.castShadow = false;
    solids.push({ x, z, r, top: y, h: 1.5, snd: mat === M.stone ? 'stone' : 'grass' });
  };
  const slab = (x, y, z, w, l, yaw = 0, mat = M.stone, h = .5) => {
    const m = add(new THREE.BoxGeometry(w, h, l), mat, x, y - h / 2, z); m.rotation.y = yaw;
    const s = { x, z, top: y, hx: w / 2, hz: l / 2, yaw, h, mesh: m, snd: mat === M.wood ? 'wood' : 'stone' }; solids.push(s); return s;
  };
  const bridge = (x0, z0, x1, z1, y, w = 2) => {
    const l = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), n = Math.round(l / .42);
    const o = new THREE.Group(); o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); o.rotation.y = yaw; group.add(o);
    for (let i = 0; i < n; i++) { const p = add(new THREE.BoxGeometry(w, .12, .36), i % 2 ? M.wood : M.wood2, 0, -.035, (i + .5) / n * l - l / 2, o); p.rotation.y = (rnd() - .5) * .05; }
    for (const s of [-1, 1]) { for (const z of [-l / 2, 0, l / 2]) add(new THREE.CylinderGeometry(.08, .1, .9, 8), M.wood2, s * w / 2, .38, z, o); add(new THREE.BoxGeometry(.06, .06, l), M.wood, s * w / 2, .68, 0, o); }
    solids.push({ x: o.position.x, z: o.position.z, top: y, hx: w / 2 + .1, hz: l / 2 + .1, yaw, h: .3, snd: 'wood' });
  };
  const tree = (x, y, z, k = 1, mat = M.leaf) => {
    add(new THREE.CylinderGeometry(.13 * k, .2 * k, 1.2 * k, 8), M.wood2, x, y + .6 * k, z);
    for (const [r, h] of [[1, 1.5], [.78, 2.25], [.5, 2.9]]) add(new THREE.IcosahedronGeometry(r * k, 1), mat, x + (rnd() - .5) * .25, y + h * k, z + (rnd() - .5) * .25).scale.y = .72;
    blocks.push({ x, z, r: .3 * k, y0: y, y1: y + 3 * k });
  };
  const rock = (x, y, z, r) => { const m = add(new THREE.DodecahedronGeometry(r, 0), M.rock, x, y + r * .35, z); m.rotation.set(rnd() * 3, rnd() * 3, 0); blocks.push({ x, z, r: r * .92, y0: y, y1: y + r }); };
  const gem = (x, y, z) => { const m = add(new THREE.OctahedronGeometry(.24, 0), M.gem, x, y + .85, z); m.scale.y = 1.4; m.receiveShadow = false; gems.push({ mesh: m, x, y: y + .85, z, taken: false }); };
  const pad = (x, y, z, power) => {
    const cap = add(new THREE.SphereGeometry(1, 32, 14, 0, 7, 0, Math.PI / 2), M.red, x, y + .28, z); cap.scale.set(.95, .42, .95);
    add(new THREE.CylinderGeometry(.42, .5, .34, 16), M.white, x, y + .15, z);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(new THREE.SphereGeometry(.13, 10, 8), M.white, x + Math.cos(a) * .6, y + .59, z + Math.sin(a) * .6).scale.y = .45; }
    pads.push({ x, z, r: .98, top: y + .6, power, cap, t: 9 });
  };

  // 1. Start meadow and bridge
  island(0, 0, 0, 5.5); tree(-3.8, 0, -1.8, 1.05); tree(4, 0, -2.6, .85, M.leaf2); rock(3.9, 0, 1.6, .55); rock(-3.6, 0, 2.2, .4);
  gem(0, 0, -3.2); bridge(0, -5.2, 0, -12.2, 0); gem(0, 0, -7.4); gem(0, 0, -10);
  // 2. Grove
  island(0, 0, -18.5, 6.8, M.grass2); tree(-4.6, 0, -16.8, 1.2); tree(-3.4, 0, -21.8, 1, M.leaf2); tree(3.6, 0, -15, 1.05); tree(-.8, 0, -23.6, .8); rock(1.4, 0, -19.6, .8);
  gem(-2.4, 0, -18.4); gem(0, 0, -21.6); gem(3.6, 0, -18.2);
  // 3. Stepping stones
  for (const [x, y, z, r] of [[7.2, .25, -23.4, 1.15], [9.8, .55, -25.8, 1.1], [12.8, .9, -27.6, 1.1]]) { island(x, y, z, r, M.stone); gem(x, y, z); }
  // 4. Mushroom island with a high ledge
  island(17.8, 1, -30, 4.2); tree(20.6, 1, -28.2, .9); tree(15.6, 1, -32.6, .8, M.leaf2); pad(18, 1, -32.4, 10.6);
  slab(18, 3.6, -36.2, 3.4, 3.4, 0, M.stone, 1); gem(18, 3.6, -36.2); gem(18, 4.3, -33.4);
  // 5. Moving raft
  const raft = slab(18, 3, -41, 2.8, 2.8, 0, M.wood, .35);
  // 6. Spinning beam
  island(18, 2.4, -51, 5); gem(15.2, 2.4, -51); gem(20.8, 2.4, -51); gem(18, 2.4, -53.6);
  add(new THREE.CylinderGeometry(.35, .5, 1.1, 14), M.wood2, 18, 2.95, -51); blocks.push({ x: 18, z: -51, r: .5, y0: 2.4, y1: 3.5 });
  const beam = add(new THREE.CapsuleGeometry(.2, 7.6, 6, 14), M.red, 18, 2.4 + .42, -51); beam.rotation.order = 'YXZ'; beam.rotation.z = Math.PI / 2;
  // 7. Narrow bridges heading back left
  bridge(13.3, -52, 7.4, -54.6, 2.4, 1.3); gem(10.4, 2.4, -53.3); island(5.4, 2.4, -55.5, 2.4, M.grass2); bridge(4.4, -53.4, 1.2, -47.8, 2.4, 1.3); gem(2.8, 2.4, -50.6);
  // 8. Stairs up to the portal
  slab(.2, 2.4, -46.4, 2.6, 2.6); slab(-2.6, 3, -45, 2.2, 2.2, .4); slab(-5.2, 3.7, -43.2, 2.1, 2.1, -.3); slab(-7.6, 4.4, -40.8, 2, 2, .5); gem(-2.6, 3, -45); gem(-5.2, 3.7, -43.2); gem(-7.6, 4.4, -40.8);
  island(-10, 4.9, -35.6, 4.2); tree(-13, 4.9, -34.2, .9); tree(-6.9, 4.9, -34.6, .8, M.leaf2);
  const portal = new THREE.Group(); portal.position.set(-11.2, 6.35, -37.6); portal.rotation.y = .25; group.add(portal);
  add(new THREE.TorusGeometry(1.35, .24, 14, 40), M.stone, 0, 0, 0, portal);
  const swirl = add(new THREE.CircleGeometry(1.25, 48), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t;varying vec2 u;void main(){float r=length(u),a=atan(u.y,u.x);float s=.5+.5*sin(a*3.+r*9.-t*3.);gl_FragColor=vec4(mix(vec3(.42,.12,.75),vec3(.35,.9,1.),s*(1.-r*.6)),.88);}',
  }), 0, 0, 0, portal, false);

  // Grass tufts and flowers
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .3, 4).translate(0, .13, 0), std(0x4f8f2f), 420), flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 8, 6).translate(0, .14, 0), std(0xffffff), 110);
  const o = new THREE.Object3D(), lawns = solids.filter((s) => s.r > 2), col = new THREE.Color();
  for (const [im, n] of [[tufts, 420], [flowers, 110]]) for (let i = 0; i < n; i++) {
    const s = lawns[Math.floor(rnd() * lawns.length)], a = rnd() * 7, r = Math.sqrt(rnd()) * (s.r - .3), k = .6 + rnd() * .8;
    o.position.set(s.x + Math.cos(a) * r, s.top, s.z + Math.sin(a) * r); o.rotation.set((rnd() - .5) * .5, rnd() * 6, (rnd() - .5) * .5); o.scale.setScalar(k); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    if (im === flowers) im.setColorAt(i, col.set([0xffffff, 0xffd34d, 0xff8fb8, 0xc99bff][i % 4]));
  }
  tufts.frustumCulled = flowers.frustumCulled = false; group.add(tufts, flowers);

  // Clouds
  const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }), clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), cm, 120);
  for (let i = 0; i < 24; i++) { const x = rnd() * 110 - 50, y = -9 - rnd() * 9, z = 18 - rnd() * 110; for (let k = 0; k < 5; k++) { const s = 1.5 + rnd() * 2; o.position.set(x + (k - 2) * 1.9, y + rnd(), z + rnd() * 2); o.rotation.set(0, 0, 0); o.scale.set(s, s * .55, s); o.updateMatrix(); clouds.setMatrixAt(i * 5 + k, o.matrix); } }
  clouds.frustumCulled = false; group.add(clouds);

  const world = {
    group, solids, blocks, gems, pads, spawn: new THREE.Vector3(0, 0, 1.5), portal: { x: -11.2, y: 4.9, z: -37.6 },
    beam: { x: 18, z: -51, y: 2.4, a: 0, half: 3.95 },
    update(dt, t) {
      const z = -42.2 + Math.cos(t * .8) * 2.0, y = 3 + Math.cos(t * .8) * .35;
      raft.dz = z - raft.z; raft.z = z; raft.top = y; raft.mesh.position.set(raft.x, y - .175, z);
      this.beam.a = t * 1.15; beam.rotation.y = this.beam.a;
      swirl.material.uniforms.t.value = t;
      for (const [i, g] of gems.entries()) if (!g.taken) { g.mesh.rotation.y = t * 2 + i; g.mesh.position.y = g.y + Math.sin(t * 2.4 + i) * .09; }
      for (const p of pads) { p.t += dt; const q = Math.exp(-p.t * 6) * Math.cos(p.t * 24); p.cap.scale.set(.95 + q * .18, .42 - q * .2, .95 + q * .18); }
    },
  };
  world.update(0, 0); return world;
}
