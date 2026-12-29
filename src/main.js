import * as THREE from 'three';
import { Goblin, RUN_SPEED, FOOTFALLS } from './character.js';
import { makeStudio, makeCourse, FOG } from './world.js';
import { makeControls } from './controls.js';
import { makeAudio } from './audio.js';
import { makeMagic } from './magic.js';
import { makeTrail } from './trail.js';
import { FIRST, randomOutfit } from './textures.js';
import { makeGlow } from './glow.js';

const $ = (id) => document.getElementById(id), view = $('game');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(39, 1, .1, 220);
const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 3;
scene.add(hemi, sun, sun.target);
const gradient = (stops) => {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([p, s]) => q.addColorStop(p, s)); g.fillStyle = q; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

const glow = makeGlow(renderer); let drawn = {}, quality = 0;
const goblin = new Goblin(); scene.add(goblin);
const worlds = { studio: makeStudio(), course: null }; // the course is built the first time it is chosen
const LOOK = {
  studio: { bg: gradient([[0, '#5d5b5c'], [.3, '#5e5853'], [1, '#57504a']]), sky: 0xced6e6, ground: 0x7b625c, hemi: 2.1, sun: 0xfff1e4, power: 2.35, slab: 0x918a89, shadow: 5 },
  course: { bg: new THREE.Color(FOG), sky: 0xcabdff, ground: 0x8a5a78, hemi: 1.3, sun: 0xffdcb4, power: 3.1, shadow: 9 },
};
const controls = makeControls(), audio = makeAudio(), magic = makeMagic(scene), trail = makeTrail(scene);
const pos = new THREE.Vector3(), vel = new THREE.Vector3(), camAt = new THREE.Vector3(), desired = new THREE.Vector3();
let mode = 'studio', world = worlds.studio, heading = 0, grounded = true, coyote = 0, buffer = 0, carrier = null, clock = 0, time = 0, playing = false, got = 0, won = false, stun = 0, squat = 0, near = 0, finish = 0, frozen = false;

function toast(s, ms = 2200) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), ms); }
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
function hud() { $('gems').textContent = `◆ ${got}/${worlds.course?.gems.length || 0}`; $('clock').textContent = fmt(clock); }

function respawn(at = world.spawn) { pos.copy(at); vel.set(0, 0, 0); grounded = true; carrier = null; squat = 0; goblin.still(); }
function restart() { clock = 0; got = 0; won = playing = false; document.body.classList.remove('won'); for (const g of worlds.course?.gems || []) { g.taken = false; g.mesh.visible = true; } safe.copy(world.spawn); hud(); }
const JUMP = 8.7, SQUAT_TIME = .06; // he gathers for a moment first, too short to feel like a delay
// Soft contact shadow straight below him while jumping: shows where he lands
const spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { a: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float a;varying vec2 u;void main(){float d=1.-smoothstep(0.,1.,length(u));gl_FragColor=vec4(.05,.04,.1,a*d*d*(3.-2.*d));}',
}));
spot.renderOrder = 1; spot.visible = false; scene.add(spot); let under = -Infinity;
const safe = new THREE.Vector3();
let loading = null;
/** Builds the course behind the loading screen, step by step, and draws everything once so that nothing stutters later. */
async function loadCourse() {
  const L = $('load'), frame = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); });
  const bar = (k) => { $('bar').style.transform = `scaleX(${k})`; L.setAttribute('aria-valuenow', Math.round(k * 100)); };
  bar(0); L.hidden = false; await frame(); await frame();
  try {
    const steps = makeCourse(); let q, t = performance.now();
    while (!(q = steps.next()).done) if (performance.now() - t > 24) { bar(q.value * .85); await frame(); t = performance.now(); }
    worlds.course = q.value; bar(.86); await frame(); enter('course');
    // Everything into view once: shaders are compiled and geometry and textures sent to the graphics chip
    const seen = []; world.group.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; seen.push(o); } });
    show(0, true); for (const o of seen) o.frustumCulled = true; bar(.95);
    for (let i = 0; i < 4; i++) { await frame(); show(0, true); } bar(1); await frame();
  } catch (e) { console.error(e); worlds.course = null; enter('studio'); toast('Banen kunne ikke åbnes. Prøv igen.', 4000); L.hidden = true; return; }
  last = performance.now(); acc = 0; L.classList.add('out'); setTimeout(() => { L.hidden = true; L.classList.remove('out'); }, 380);
  toast('Saml krystallerne og find portalen!', 3000);
}
function setMode(m) {
  if (loading) return loading;
  if (m === 'course' && !worlds.course) return loading = loadCourse().finally(() => { loading = null; });
  enter(m); if (m === 'course') toast('Saml krystallerne og find portalen!', 3000);
}
function enter(m) {
  mode = m; world = worlds[m]; const L = LOOK[m];
  for (const k in worlds) { if (worlds[k]?.group.parent) scene.remove(worlds[k].group); }
  scene.add(world.group); scene.background = L.bg; scene.fog = m === 'course' ? new THREE.Fog(FOG, 36, 165) : null;
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi; sun.color.set(L.sun); sun.intensity = L.power;
  if (L.slab) world.slab.color.set(L.slab);
  const c = sun.shadow.camera; c.left = c.bottom = -L.shadow; c.right = c.top = L.shadow; c.near = 1; c.far = 40; c.updateProjectionMatrix();
  $('m-studio').setAttribute('aria-pressed', m === 'studio'); $('m-course').setAttribute('aria-pressed', m === 'course'); $('hud').hidden = m !== 'course';
  magic.clear(); trail.clear(); heading = m === 'course' ? Math.PI : 0; controls.yaw = 0; respawn(); restart(); camAt.copy(pos);
}
$('m-studio').onclick = () => { setMode('studio'); audio.play('click'); }; $('m-course').onclick = () => { setMode('course'); audio.play('click'); };
const showSound = () => $('snd').setAttribute('aria-pressed', !audio.muted); showSound();
$('snd').onclick = () => { audio.setMuted(!audio.muted); showSound(); audio.play('click'); };
const wear = (o) => { goblin.wear(o); $('tex').style.setProperty('--dress', `conic-gradient(${o.gold} 0 25%,${o.hat} 0 50%,${o.scarf} 0 75%,${o.cloth} 0)`); };
wear(FIRST);
$('tex').onclick = () => { wear(randomOutfit()); audio.play('sparkle'); if (grounded) magic.fire('spark', pos.x, pos.y, pos.z); };

/** Is (x,z) on this platform? Boxes may be rotated. */
function over(s, x, z, pad = 0) {
  const dx = x - s.x, dz = z - s.z;
  if (s.r) return dx * dx + dz * dz < (s.r + pad) ** 2;
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  return Math.abs(dx * c - dz * n) < s.hx + pad && Math.abs(dx * n + dz * c) < s.hz + pad;
}

/** After the finish he steps out in front of the portal and turns to the camera. */
function face(dt) {
  const q = world.portal, k = 1 - Math.exp(-dt * 7); vel.x = (q.x + .22 - pos.x) * 5; vel.z = (q.z + .85 - pos.z) * 5;
  let d = controls.yaw - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * k;
}

function step(dt) {
  world.update(dt, time);
  const inp = controls.read(), yaw = controls.yaw; stun = Math.max(0, stun - dt);
  if (inp.jump) { buffer = .2; inp.jump = false; }
  if (won) { buffer = 0; face(dt); }
  let mag = stun || won ? 0 : Math.min(1, Math.hypot(inp.x, inp.y));
  if (mag && mode === 'course' && !won) playing = true;
  if (playing) clock += dt;
  const dx = (inp.x * Math.cos(yaw) - inp.y * Math.sin(yaw)), dz = (-inp.x * Math.sin(yaw) - inp.y * Math.cos(yaw));
  if (!stun && !won) {
    const k = 1 - Math.exp(-dt * (grounded ? 13 : 9));
    const top = RUN_SPEED * (mode === 'course' ? 1.2 : 1); // a touch quicker on the course, so that jumps carry
    vel.x += (dx * top - vel.x) * k; vel.z += (dz * top - vel.z) * k;
  }
  if (mag > .05) { let d = Math.atan2(dx, dz) - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * (1 - Math.exp(-dt * 11)); }

  if (carrier?.dz && grounded) pos.z += carrier.dz;
  let nx = pos.x + vel.x * dt, nz = pos.z + vel.z * dt;
  // Trunks and rocks push you out, tall platform sides stop you
  for (const b of world.blocks || []) if (pos.y < b.y1 && pos.y + 1.2 > b.y0) { const ex = nx - b.x, ez = nz - b.z, l = Math.hypot(ex, ez), r = b.r + .3; if (l < r && l > 1e-4) { nx = b.x + ex / l * r; nz = b.z + ez / l * r; } }
  const wall = (x, z) => world.solids.some((s) => pos.y < s.top - (grounded ? .36 : .55) && pos.y + 1.7 > s.top - s.h && over(s, x, z, .22) );
  if (wall(nx, nz) && !wall(pos.x, pos.z)) { if (!wall(nx, pos.z)) nz = pos.z; else if (!wall(pos.x, nz)) nx = pos.x; else { nx = pos.x; nz = pos.z; } }
  if (world.bound) { nx = Math.max(-world.bound, Math.min(world.bound, nx)); nz = Math.max(-world.bound, Math.min(world.bound, nz)); }
  pos.x = nx; pos.z = nz;

  buffer -= dt; coyote = squat > 0 ? 0 : grounded ? .16 : coyote - dt;
  if (buffer > 0 && coyote > 0 && !stun) { squat = SQUAT_TIME; goblin.gather = true; coyote = buffer = 0; }
  if (squat > 0 && (squat -= dt) <= 0) { squat = 0; vel.y = JUMP; grounded = false; coyote = 0; goblin.leap(); audio.play('jump'); if (under > -50 && pos.y - under < .8) magic.fire('spark', pos.x, under, pos.z); }
  vel.y -= (grounded ? 18 : Math.abs(vel.y) < 2.2 ? 12 : vel.y > 0 ? 19 : 23) * dt; // hangs a little at the top, comes down briskly
  const y0 = pos.y; pos.y += vel.y * dt;
  let floor = -Infinity, on = null;
  for (const s of world.solids) if (s.top > floor && over(s, pos.x, pos.z, grounded ? .12 : .3) && s.top <= y0 + (grounded ? .36 : .55)) { floor = s.top; on = s; }
  const reach = grounded ? .36 : 0;
  under = floor;
  if (vel.y <= 0 && pos.y <= floor + reach) { if (!grounded && vel.y < -2.5) audio.play('land', on.snd, Math.min(1, -vel.y / 14));
    if (!grounded && vel.y < -4) { const k = Math.min(1, -vel.y / 9); goblin.land(k); magic.fire('smoke', pos.x, floor, pos.z, k); }
    pos.y = floor; vel.y = 0; grounded = true; carrier = on; if (!on.dz && over(on, pos.x, pos.z, -.7)) safe.copy(pos); }
  else { grounded = false; carrier = null; }

  if (mode !== 'course') return;
  for (const p of world.pads) if (vel.y <= 0 && Math.hypot(pos.x - p.x, pos.z - p.z) < p.r && pos.y < p.top) { vel.y = p.power; grounded = false; coyote = 0; p.t = 0; squat = 0; goblin.leap(); magic.fire('spark', p.x, p.top, p.z); audio.play('bounce'); }
  for (const g of world.gems) if (!g.taken && Math.hypot(pos.x - g.x, pos.z - g.z) < .75 && Math.abs(pos.y + .85 - g.y) < 1.2) { g.taken = true; g.mesh.visible = false; got++; audio.play('gem'); navigator.vibrate?.(12); }
  const b = world.beam, bx = pos.x - b.x, bz = pos.z - b.z;
  if (!stun && pos.y > b.y - .1 && pos.y < b.y + .55) {
    const ax = Math.cos(b.a), az = -Math.sin(b.a), along = bx * ax + bz * az, off = bx * az - bz * ax;
    if (Math.abs(along) < b.half && Math.abs(off) < .42) { const s = -Math.sign(along) || 1; vel.set(az * s * 6.5, 4.5, -ax * s * 6.5); grounded = false; squat = 0; goblin.gather = false; stun = .45; audio.play('hit'); navigator.vibrate?.(35); }
  }
  if (pos.y < world.floor) { respawn(safe); audio.play('fall'); toast('Ups! Prøv igen', 1200); }
  const q = world.portal;
  if (!won && Math.hypot(pos.x - q.x, pos.z - q.z) < 1 && Math.abs(pos.y - q.y) < 1.5) {
    won = true; document.body.classList.add('won'); playing = false; squat = 0; goblin.cheer(); audio.play('win'); const n = world.gems.length;
    toast(got === n ? `Perfekt! Alle ${n} krystaller på ${fmt(clock)}` : `I mål på ${fmt(clock)} med ${got}/${n} krystaller`, 4500);
    clearTimeout(finish); finish = setTimeout(() => { if (mode === 'course' && won) { respawn(world.spawn); restart(); heading = Math.PI; } }, 3700);
  }
  hud();
}

function frameCamera(dt, snap) {
  const portrait = camera.aspect < 1, C = mode === 'studio' ? { d: 7.9, h: 3.75, look: .86 } : { d: 9.5, h: 2.45, look: 1.45 };
  near += ((won ? 1 : 0) - near) * (snap ? 1 : 1 - Math.exp(-dt * 3.5));
  const far = (portrait ? 1.06 : 1) * (1 - .34 * near), k = snap ? 1 : 1 - Math.exp(-dt * 5.5);
  desired.copy(pos); if (!grounded && mode === 'course') desired.y = Math.max(-3, pos.y);
  camAt.lerp(desired, k);
  const yaw = controls.yaw;
  camera.position.set(camAt.x + Math.sin(yaw) * C.d * far, camAt.y + C.h * far, camAt.z + Math.cos(yaw) * C.d * far);
  camera.lookAt(camAt.x, camAt.y + C.look, camAt.z);
  sun.target.position.copy(pos); sun.position.set(pos.x + 8, pos.y + 9.6, pos.z + 5.6);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 44 : 39; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize(); enter('studio'); if (location.hash !== '#bane') toast('Styr med joysticket', 2600);

/** The boot that touches down is the one furthest ahead. The moving wafer gets no prints: they would hang in the air. */
const sole = new THREE.Vector3(), other = new THREE.Vector3();
function footprint() {
  if (mode !== 'course' || !carrier || carrier.dz !== undefined) return;
  goblin.updateMatrixWorld(true); const [a, b] = goblin.legs, n = Math.sin(heading), c = Math.cos(heading), ahead = (v) => (v.x - pos.x) * n + (v.z - pos.z) * c;
  a.foot.getWorldPosition(sole); b.foot.getWorldPosition(other); const left = ahead(other) > ahead(sole), p = left ? other : sole;
  trail.step(p.x + n * .06, pos.y, p.z + c * .06, heading, left ? b.s : a.s);
}
function show(dt, snap) {
  goblin.position.copy(pos); goblin.rotation.y = heading;
  if (!frozen) {
    const speed = Math.hypot(vel.x, vel.z) / RUN_SPEED, a = goblin.phase; goblin.update(dt, won ? 0 : speed, !grounded, vel.y);
    goblin.position.y += goblin.hop; if (goblin.touched) audio.play('land', carrier?.snd, .35);
    // The boots touch down at these two points of the run cycle
    const b = goblin.phase + (goblin.phase < a ? 1 : 0);
    if (grounded && !won && speed > .15) for (const f of FOOTFALLS) if ((f > a && f <= b) || (f + 1 > a && f + 1 <= b)) { audio.play('step', carrier?.snd, Math.min(1, speed)); footprint(); }
  }
  const gap = pos.y + goblin.hop - under; spot.visible = (!grounded || goblin.hop > 0) && under > -50 && gap > .02;
  if (spot.visible) { const k = Math.min(1, gap / 3); spot.position.set(pos.x, under + .03, pos.z); spot.scale.setScalar(1.75 - .55 * k); spot.material.uniforms.a.value = Math.min(1, gap / .35) * (.72 - .3 * k); }
  if (world.focus) { world.focus.set(pos.x, pos.y + 1, pos.z); world.px.value = view.height; } magic.update(dt, view.height); trail.update(dt, view.height); frameCamera(dt, snap);
  if (mode === 'course' && quality < 3) drawn = glow(scene, camera); else { renderer.setRenderTarget(null); renderer.render(scene, camera); drawn = { ...renderer.info.render }; }
}
let last = performance.now(), acc = 0; const H = 1 / 120;
// Slow phone? Draw fewer pixels, and finally leave out the glow
let slow = 0;
function adapt(dt) {
  if (document.hidden || mode !== 'course' || dt > .09) return; slow = Math.max(0, slow + (dt > .024 ? dt : -dt * .5));
  if (slow > 2 && quality < 3) { slow = 0; quality++; renderer.setPixelRatio(Math.min(devicePixelRatio, [2, 1.5, 1.2, 1][quality])); resize(); }
}
function loop(now) {
  if (loading) { last = now; return; }
  const dt = Math.min(.1, (now - last) / 1000); adapt(dt); last = now; acc += dt;
  while (acc >= H) { time += H; step(H); acc -= H; }
  show(dt);
}
renderer.setAnimationLoop(loop); if (location.hash === '#bane') setMode('course');

if (import.meta.env.DEV || location.search.includes('debug')) window.__g = {
  THREE, goblin, audio, camera, pos, vel, controls, renderer, scene, get drawn() { return { ...drawn, quality }; }, worlds, setMode, wear, get loading() { return !!loading; }, get heading() { return heading; }, set heading(v) { heading = v; }, state: () => ({ got, won, grounded, clock, mode, y: pos.y }),
  stop() { renderer.setAnimationLoop(null); }, tick(n) { for (let i = 0; i < n; i++) { time += H; step(H); } show(n * H); },
  shot(phase, h) { renderer.setAnimationLoop(null); frozen = true; heading = h; goblin.freeze(phase); show(0, true); },
};
