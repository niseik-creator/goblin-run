import * as THREE from 'three';
import { Goblin, RUN_SPEED, RUN_CYCLE_SECONDS, STEP, FOOTFALLS, DANCE } from './character.js';
import { makeStudio, makeCourse, FOG } from './world.js';
import { makeArena } from './arena.js';
import { over, topAt, slope, side, inward } from './ground.js';
import { makeSight } from './sight.js';
import { overview } from './overview.js';
import { makeComet } from './comet.js';
import { makeHalo } from './halo.js';
import { makeControls } from './controls.js';
import { makeAudio, BPM } from './audio.js';
import { makeMagic } from './magic.js';
import './steady.js';
import { makeTrail } from './trail.js';
import { FIRST, randomOutfit } from './textures.js';
import { makeGlow } from './glow.js';
import { makeCast, remembered, remember } from './cast.js';
import { makeVortex, LIGHT } from './vortex.js';
import { portrait } from './portrait.js';
import { watch } from './watch.js';
import { smooth } from './geo.js';
import { slim, spare, spared, release } from './spare.js';
import { logoReady } from './logo3d.js';

const $ = (id) => document.getElementById(id), view = $('game');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' });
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

renderer.shadowMap.autoUpdate = false;
// Levels for slower devices: sharpness, share of the grass, shadows for every n-th picture and their sharpness, glow, the fuzz of the figures, how much the simpler shapes may show (in points)
const LEVELS = [{ size: 2, grass: 1, shadow: 1, map: 2048, glow: true, fur: true, slack: .45 }, { size: 1.6, grass: .75, shadow: 1, map: 2048, glow: true, fur: true, slack: .6 }, { size: 1.3, grass: .5, shadow: 1, map: 1024, glow: true, fur: true, slack: .8 }, { size: 1.05, grass: .3, shadow: 2, map: 1024, glow: false, fur: false, slack: 1 }];
const glow = makeGlow(renderer); let drawn = {}, quality = 0, stale = true; // stale: the canvas must be measured again. That wipes it, so it only happens right before a picture is drawn, or the screen would be empty for a moment
const LEAST = watch.light ? 2 : 0, fit = { arena: LEAST, studio: LEAST, course: LEAST }; // each world keeps the level it needs
const level = (n) => {
  const L = LEVELS[quality = fit[mode] = n]; spare.slack = L.slack; spare.fur = L.fur; if (sun.shadow.mapSize.x !== L.map) { sun.shadow.mapSize.set(L.map, L.map); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  stale = true; };
let goblin = new Goblin(remembered()); scene.add(goblin); // the chosen figure
const worlds = { arena: null, studio: null, course: null }; // each is built the first time one goes there: the castle square at the start, the playground and the course inside the portal
const LOOK = {
  arena: { bg: new THREE.Color(FOG), sky: 0xcabdff, ground: 0x8a5a78, hemi: 1.35, sun: 0xffdcb4, power: 3.0, shadow: 16 },
  studio: { bg: gradient([[0, '#5d5b5c'], [.3, '#5e5853'], [1, '#57504a']]), sky: 0xced6e6, ground: 0x7b625c, hemi: 2.1, sun: 0xfff1e4, power: 2.35, slab: 0x918a89, shadow: 5 },
  course: { bg: new THREE.Color(FOG), sky: 0xcabdff, ground: 0x8a5a78, hemi: 1.3, sun: 0xffdcb4, power: 3.1, shadow: 9 },
};
const controls = makeControls(), audio = makeAudio(), magic = makeMagic(scene), trail = makeTrail(scene);
const before = new THREE.Vector3(), at = new THREE.Vector3(), pos = new THREE.Vector3(), vel = new THREE.Vector3(), camAt = new THREE.Vector3(), desired = new THREE.Vector3();
let mode = 'arena', world = null, heading = 0, grounded = true, coyote = 0, buffer = 0, carrier = null, clock = 0, time = 0, playing = false, got = 0, won = false, stun = 0, squat = 0, near = 0, finish = 0, pan = 0, frozen = false, aloof = 0, turned = 0, facing = 0, frame = 0;

function toast(s, ms = 2200) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), ms); }
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const shown = {}, write = (id, s) => { if (shown[id] !== s) $(id).textContent = shown[id] = s; };
function hud() { write('gems', `◆ ${got}/${worlds.course?.gems.length || 0}`); write('clock', fmt(clock)); }

let sunk = 0, sunk0 = 0; // how far the body still is below (or above) the step he has just taken
const still = { t: 0, y: 0, on: null }, pair = { x: 0, z: 0, at: -99 }, way = new THREE.Vector3();
function respawn(at = world.spawn) { still.t = 0; sunk = sunk0 = 0; pos.copy(at); vel.set(0, 0, 0); grounded = true; carrier = null; squat = 0; stopDisco(); goblin.still(); }
function restart() { clock = 0; got = 0; won = playing = false; document.body.classList.remove('won'); for (const g of worlds.course?.gems || []) { g.taken = false; g.mesh.visible = true; } safe.copy(world.spawn); hud(); }
const PINK = new THREE.Color(0xff9fd6);
// The disco: taking the flying mushroom starts dance and music, running or jumping ends it
let disco = -1, groove = 0, tick = 0;
function startDisco() {
  const d = world.disco; disco = 0; d.taken = true; squat = 0; goblin.gather = false; goblin.dance(); audio.play('gem'); audio.calm(); world.berries.hush(); audio.party(true); navigator.vibrate?.(20);
  magic.fire('spark', d.x, d.y, d.z, 1, 1); magic.fire('spark', d.x, d.y + 1, d.z, .7, 1); magic.wind(d.x, d.y, d.z, { turns: 2.5, high: 2.2, wide: .95, life: 1.4, power: 1 });
}
function stopDisco() { if (disco < 0) return; disco = -1; goblin.stopParty(); audio.party(false); worlds.course.disco.ready = 3; }
const JUMP = 8.7, TWICE = 7.1, SQUAT_TIME = .06; let spent = false, aloft = 0; // he gathers for a moment first, too short to feel like a delay
// Soft contact shadow straight below him while jumping: shows where he lands
const spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { a: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float a;varying vec2 u;void main(){float d=1.-smoothstep(0.,1.,length(u));gl_FragColor=vec4(.05,.04,.1,a*d*d*(3.-2.*d));}',
}));
spot.renderOrder = 1; spot.visible = false; scene.add(spot); let warming = false; let under = -Infinity, below = null; const UP = new THREE.Vector3(0, 1, 0);
const safe = new THREE.Vector3();
let loading = null; const vortex = makeVortex(), frame1 = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); }), within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
/** Things that only show now and then are drawn once in advance, so that the first jump does not wait for them. */
const prime = (on) => { warming = on; for (const q of [world.berries, world.balls, world.floaters, world.party, world.aura, world.organ, world.isle, world.current, comet, halo, magic, trail]) q?.warm(on); };
/** The berries share one film, whichever world comes first. */
const film = () => (worlds.studio || worlds.course)?.berries.film;
/** Builds a world and goes there, unseen: everything is drawn once, so that nothing stutters later, and the level this device can hold is chosen. */
async function raise(m) {
  if (m === 'course') {
    const steps = makeCourse(film()); let q, t = performance.now();
    while (!(q = steps.next()).done) if (performance.now() - t > 24) { await frame1(); t = performance.now(); }
    worlds.course = q.value; await frame1(); enter(m);
  } else {
    worlds[m] = m === 'arena' ? makeArena() : makeStudio(film()); await frame1(); if (m === 'arena') { const R = worlds.arena.reels; R.onTick = (k, v) => audio.play('tick', k, v); worlds.arena.emblem.onShow = (p) => { for (let k = 0; k < 9; k++) { const a = k * .698; magic.star(p.x + Math.sin(a) * .95, p.y + Math.cos(a) * .85, p.z + .35, .55, .8, k * .03); } }; R.onStop = (k, end) => { audio.play('clunk', end); if (end) navigator.vibrate?.(12); }; } if (m === 'studio') { gather(); while (cast.next()) await frame1(); } enter(m);
    slim(world.group, { whole: () => true }); /* flat things show every change of the light: simpler in the shadow only */
    await within(Promise.all([trimmed, spared(), logoReady, world.pole?.ready, world.berries.film?.ready]), 2500);
  }
  // Everything into view once: shaders are compiled and geometry and textures sent to the graphics chip
  const seen = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; seen.push(o); } }); prime(true);
  if (m !== 'course') await within(renderer.compileAsync(scene, camera), 2500); // the shaders are made beside the page
  show(0, true);
  if (world.near) { for (const q of world.near) q.material = q.userData.fade; glow(scene, camera, true); } // whatever may dissolve in front of him later is ready for it
  if (m === 'studio') { scene.fog = new THREE.Fog(FOG, 36, 165); await within(Promise.all(cast.spots.map((q) => renderer.compileAsync(q.g, camera, scene))), 1500); scene.fog = null; } // the others too, for the worlds with haze
  if (m !== 'course') { const shy = []; for (const f of [goblin, ...(m === 'studio' ? cast.spots.map((q) => q.g) : [])]) f?.traverse((o) => { if (!o.visible) { o.visible = true; shy.push(o); } }); for (const q of [world.berries, world.party?.berries]) q?.plain(); renderer.shadowMap.needsUpdate = true; glow(scene, camera, false); /* the hands they wave with and their happy eyes are hidden again by every step: a picture of their own */ for (const o of shy) o.visible = false; }
  prime(false); for (const o of seen) o.frustumCulled = true; await frame1(); choose(); await frame1();
}
/** A world that was let go of (see `release`) is put back whole, behind the vortex, and not bit by bit while one runs through it. */
function again() {
  const seen = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; seen.push(o); } }); prime(true); renderer.shadowMap.needsUpdate = true; show(0, true);
  prime(false); for (const o of seen) o.frustumCulled = true; stale = true;
}
/** The journey to another world, through the vortex. A world that is not there yet is raised meanwhile. `whole`: through a portal, where the trip always has its full length and ends with an arrival; otherwise it is over as soon as the world is ready. */
async function load(m, whole) {
  const was = mode, home = m === 'arena', key = [goblin.figure.id, home, JSON.stringify(goblin.outfit)].join(); await frame1();
  try { if (pictured !== key) { await vortex.sheet(portrait(renderer, scene, hemi, sun, goblin, LIGHT[m], home)); pictured = key; stale = true; await frame1(); } } catch (e) { console.warn('vortex', e); } // without its pictures the journey still goes on
  watch.at(m, 'journey'); await vortex.open(m, whole ? () => audio.depart(home) : null); await frame1(); if (whole && world) { scene.remove(world.group); release(world.group); }
  try { if (worlds[m]) { enter(m); if (whole) again(); else show(0, true); await frame1(); } else await raise(m); await frame1(); if (whole) await vortex.rest(); } catch (e) { console.error(e); worlds[m] = null; enter(worlds[was] ? was : 'arena'); toast('Verdenen kunne ikke åbnes. Prøv igen.', 4000); vortex.done(); audio.turnBack(); last = performance.now(); return; }
  if (whole) arrive(); last = performance.now(); acc = 0; vortex.leave(); audio.arrive(); begin(m); watch.at(m, 'play');
}
let pictured = null;
/** He comes out in the new world: in a shower of magic, floating down while he turns round once. `came`: seconds since then, first a moment of nothing while the light still opens. */
let came = 9; const WAIT = .42, LAND = .95, arrive = () => { came = -WAIT; goblin.scale.setScalar(.001); };
function appear(dt) {
  const t0 = came, t = came += dt, { x, y, z } = pos, starts = (s) => t0 < s && t >= s;
  if (starts(0)) { audio.play('swirl'); navigator.vibrate?.([14, 50, 14]); magic.fire('spark', x, y, z, 1); magic.wind(x, y, z, { turns: 2.6, high: 2.6, wide: .95, life: 1.35, power: 1, yaw: heading }); magic.wind(x, y, z, { turns: 1.8, high: 2.2, wide: 1.15, life: 1.6, power: .8, yaw: heading + 3 }); for (let k = 0; k < 12; k++) { const a = k * 2.4, r = .75 + .035 * k; magic.star(x + Math.sin(a) * r, y + .25 + .19 * k, z + Math.cos(a) * r, .45 + .25 * (k % 3), .85, k * .06); } }
  if (starts(LAND)) { audio.play('glint'); goblin.land(.55); magic.fire('spark', x, y, z, .8, 1); magic.fire('smoke', x, y, z, .6); for (let k = 0; k < 6; k++) { const a = k * 1.047 + .4; magic.star(x + Math.sin(a) * .95, y + .3 + .25 * (k % 3), z + Math.cos(a) * .95, .5, .8, k * .04); } }
  if (t >= LAND + .7) { came = 9; goblin.scale.setScalar(1); }
}
/** What follows once he is there. */
function begin(m) { if (m === 'arena' && !worlds.arena.emblem.whole) setTimeout(() => worlds.arena.emblem.fetch((o) => renderer.compileAsync(o, camera, scene)), 1200); if (m !== 'course') return; if (!worlds.course.lean) { worlds.course.lean = true; setTimeout(worlds.course.slim, 1500); const g = worlds.course.group; setTimeout(() => slim(g, { whole: () => true }), 800); } intro(); }
function setMode(m, whole = false) {
  sum = count = late = probe = held = 0; from = -1; calm = .5; trip = null; if (loading) return loading; audio.calm(); if (worlds.studio?.pole.on) { audio.beat808(false); worlds.studio.pole.stop(); }
  if (whole || !worlds[m]) return loading = load(m, whole).finally(() => { loading = null; });
  enter(m); begin(m);
}
/** He runs into a portal: it draws him in, the picture is filled with its light, and he comes out in the world behind it. */
let trip = null, fresh1 = false; const veil = $('veil');
function travel(m, x, z) { if (trip || loading) return; trip = { m, x, z, t: 0 }; veil.classList.add('on'); audio.play('swirl'); audio.play('glint'); navigator.vibrate?.(20); magic.wind(pos.x, pos.y, pos.z, { turns: 2.6, high: 2.4, wide: .8, life: .8, power: 1, yaw: heading }); }
function pass(dt) { vel.x = (trip.x - pos.x) * 6; vel.z = (trip.z - pos.z) * 6; if ((trip.t += dt) < .36) return; const { m } = trip; trip = null; setMode(m, true); setTimeout(() => veil.classList.remove('on'), 900); /* the vortex lies over it by then */ }
/** Through the portal that stands in every world but the castle square, once he has been away from it. */
function leaves() {
  const e = world.exit, dx = pos.x - e.x, dz = pos.z - e.z, c = Math.cos(e.yaw), n = Math.sin(e.yaw); if (Math.hypot(dx, dz) > 1.9) fresh1 = true;
  if (fresh1 && !won && disco < 0 && Math.abs(dx * c - dz * n) < e.wide / 2 && Math.abs(dx * n + dz * c) < .34 && Math.abs(pos.y - e.y) < 2) travel('arena', e.x, e.z);
}
function enter(m) {
  const from1 = world && mode !== m ? mode : null; if (worlds.studio?.pole.on) audio.beat808(false); worlds.studio?.pole.stop(); pan = 0; groove = 0; if (worlds.course) worlds.course.U.party.value = 0;
  for (const k in worlds) document.body.classList.toggle(k, m === k); mode = m; world = worlds[m]; if (quality !== fit[m]) level(fit[m]); const L = LOOK[m];
  for (const k in worlds) { if (worlds[k]?.group.parent) scene.remove(worlds[k].group); }
  scene.add(world.group); scene.background = L.bg; scene.fog = m === 'studio' ? null : m === 'arena' ? new THREE.Fog(FOG, 44, 190) : new THREE.Fog(FOG, 36, 165);
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi; sun.color.set(L.sun); sun.intensity = L.power;
  if (L.slab) world.slab.color.set(L.slab);
  const c = sun.shadow.camera; c.left = c.bottom = -L.shadow; c.right = c.top = L.shadow; c.near = 1; c.far = m === 'arena' ? 60 : 40; c.updateProjectionMatrix();
  $('hud').hidden = m !== 'course';
  magic.clear(); trail.clear(); comet.clear(); halo.clear(); shot = glide = false; high = 0; audio.calm(); for (const w of Object.values(worlds)) { w?.party?.clear(); w?.aura?.clear(); w?.current?.clear(); w?.berries.clear(); w?.balls.home(); w?.floaters?.home(); } pair.at = -99; came = 9; goblin.scale.setScalar(1); heading = m === 'course' ? Math.PI : 0; controls.yaw = 0; fresh1 = false; if (m === 'arena' && from1) world.choose(from1); respawn(world.spawn); restart(); yard.clear(); camAt.copy(pos);
}
const showSound = () => $('snd').setAttribute('aria-pressed', !audio.muted); showSound();
// Silent until the first touch, which phones ask for anyway, unless that is the button that turns it off. #bane and #playground lead straight there, and in the playground one tries things out in silence first
let hushed = false; const START = { '#bane': 'course', '#playground': 'studio' }[location.hash] || watch.resume || 'arena', loud = () => { if (!hushed && audio.muted) { audio.setMuted(false); showSound(); } };
if (START !== 'studio' || watch.resume) { const first = (e) => { removeEventListener('pointerdown', first, true); if (!e.target.closest?.('#snd')) loud(); }; addEventListener('pointerdown', first, true); }
$('snd').onclick = () => { audio.setMuted(!audio.muted); hushed = audio.muted; showSound(); audio.play('click'); };
const wear = (o) => { goblin.wear(o); goblin.outfit = o; swatch(o); }, swatch = (o) => { $('tex').hidden = !!goblin.figure.keeps; $('tex').style.setProperty('--dress', `conic-gradient(${o.gold} 0 25%,${o.hat} 0 50%,${o.scarf} 0 75%,${o.cloth} 0)`); };
wear(goblin.figure.outfit || FIRST);
remember(goblin.figure);
// The studio: the other figures stand in magic circles. Whoever he runs into takes over on the spot, and he stays behind in the circle
let fresh = 9;
/** The skirt keeps all its points for the thighs to push at. */
const trim = (g) => slim(g, { whole: (o) => o === g.shirt }); const trimmed = trim(goblin);
let cast = null; const gather = () => cast ||= makeCast(worlds.studio.group, goblin.figure, (f) => { const g = new Goblin(f); g.wear(g.outfit = f.outfit || FIRST); trim(g); return g; }, (now, s) => {
  const old = goblin; squat = 0; scene.remove(old); old.scale.setScalar(1); goblin = now; goblin.still(); goblin.phase = old.phase; goblin.run = old.run; goblin.position.copy(pos); goblin.rotation.set(0, facing, 0); scene.add(goblin); swatch(goblin.outfit); remember(goblin.figure); fresh = 0;
  magic.fire('spark', pos.x, pos.y, pos.z); magic.fire('spark', s.x, 0, s.z, .8); magic.wind(pos.x, pos.y, pos.z, { turns: 1.8, high: 2.3, wide: .8, life: 1, power: 1, yaw: heading }); magic.wind(s.x, 0, s.z, { turns: 1.8, high: 2.3, wide: .8, life: 1.15, yaw: heading + 3 }); magic.star(pos.x, pos.y + 1.5, pos.z, 1.2, .7); magic.star(s.x, 1.7, s.z, .9, .8, .12);
  audio.play('swirl'); audio.play('glint'); navigator.vibrate?.(20); return old;
});
// Every time he enters the course he runs through some outfits (not Flora, who `stays` as she is), and magic flies up to the button that does it. He keeps the last one.
let tour = 0;
function intro() {
  clearTimeout(tour); tour = 0; if (goblin.figure.keeps || goblin.figure.stays) return;
  const n = 6, change = (i) => {
    if (mode !== 'course' || disco >= 0 || won) { tour = 0; return; }
    wear(randomOutfit()); audio.play('sparkle'); magic.wind(pos.x, pos.y, pos.z, { turns: 1.2, wide: .75, life: .6, yaw: i * 2 }); if (i % 2 === 0) magic.fire('spark', pos.x, pos.y, pos.z);
    if (i < n) tour = setTimeout(change, 210 + i * 45, i + 1); else { tour = 0; fly(); }
  };
  change(0); // at once, while the loading screen fades away
}
/** Sparks from the goblin to the outfit button. */
function fly() {
  const T = $('tex'), r = T.getBoundingClientRect(), v = new THREE.Vector3(at.x, at.y + 1.1, at.z).project(camera), x0 = (v.x + 1) / 2 * innerWidth, y0 = (1 - v.y) / 2 * innerHeight, x1 = r.left + r.width / 2, y1 = r.top + r.height / 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, N = calm ? 0 : 34;
  for (let i = 0; i < N; i++) {
    const s = document.createElement('i'), k = Math.random(), a = Math.random() * 6.28, size = 9 + 20 * Math.random() ** 2, bx = x0 + Math.cos(a) * 80, by = y0 + Math.sin(a) * 60, side = (i % 2 ? 1 : -1) * (30 + 70 * k), e = [];
    s.className = 'spark'; s.style.width = s.style.height = `${size}px`;
    for (let j = 0; j <= 10; j++) { const t = j / 10, q = 1 - t, w = Math.sin(t * Math.PI) * side, X = q * q * x0 + 2 * q * t * bx + t * t * x1 + w, Y = q * q * y0 + 2 * q * t * by + t * t * y1; e.push({ transform: `translate(${X - size / 2}px,${Y - size / 2}px) scale(${j ? 1 - .45 * t : .2}) rotate(${t * 180}deg)`, opacity: j === 0 ? 0 : j === 10 ? 0 : 1 }); }
    document.body.append(s); s.animate(e, { duration: 850 + 350 * k, delay: i * 22, easing: 'cubic-bezier(.45,0,.5,1)', fill: 'both' }).onfinish = () => s.remove();
  }
  audio.play('swirl'); setTimeout(() => { if (mode !== 'course') return; T.classList.add('hey'); audio.play('glint'); setTimeout(() => T.classList.remove('hey'), 3700); }, calm ? 0 : 950);
}
$('tex').onclick = () => { clearTimeout(tour); tour = 0; $('tex').classList.remove('hey'); wear(randomOutfit()); audio.play('sparkle'); if (grounded) magic.fire('spark', pos.x, pos.y, pos.z); };

/** After the finish he steps out in front of the portal and turns to the camera. */
function face(dt, x = world.portal.x + .22, z = world.portal.z + .85) {
  const k = 1 - Math.exp(-dt * 7); vel.x = (x - pos.x) * 5; vel.z = (z - pos.z) * 5;
  let d = controls.yaw - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * k;
}

/** Standing still close to an edge: 1 in front of him, -1 behind him, 2 on his left, -2 on his right, 0 if there is ground all round. */
let gapAt = 0, rest = 0; const stand = { on: null, x: 0, z: 0, yaw: 0, edge: 0 };
/** Looks for the edge once, when he has come to rest, and keeps to the answer until he really moves: looking again all the time made him flicker between two edges. */
function poise(dt, still) {
  rest = still ? rest + dt : 0; if (!still) { stand.on = null; return 0; }
  const x = pos.x - carrier.x, z = pos.z - carrier.z; if (stand.on === carrier && Math.hypot(x - stand.x, z - stand.z) < .08 && Math.cos(heading - stand.yaw) > .97) return stand.edge;
  if (rest < .12) return 0; stand.on = carrier; stand.x = x; stand.z = z; stand.yaw = heading; stand.edge = brink(); goblin.brim = gapAt; return stand.edge;
}
function brink() {
  const n = Math.sin(heading), c = Math.cos(heading), firm = (f, l) => { const x = pos.x + n * f + c * l, z = pos.z + c * f - n * l; const holds = (s) => over(s, x, z) && Math.abs(topAt(s, x, z) - pos.y) < .75; return world.solids.some(holds) || !!world.aloft?.some(holds); };
  for (let d = .05; d < .5; d += .08) { gapAt = d; if (!firm(d, 0)) return 1; if (!firm(-d, 0)) return -1; if (!firm(0, d)) return 2; if (!firm(0, -d)) return -2; } return 0;
}
/** The turquoise diamond on the island in the air. */
function treasure({ x, y, z }) {
  audio.play('gem'); navigator.vibrate?.([14, 40, 22]); magic.fire('spark', x, y - .5, z, 1, 1); magic.wind(pos.x, pos.y, pos.z, { turns: 2.4, high: 2.3, wide: .85, life: 1.3, power: 1, yaw: heading });
  for (let k = 0; k < 14; k++) { const a = k * 2.4, r = .25 + .05 * k; magic.star(x + Math.sin(a) * r, y - .3 + .09 * k, z + Math.cos(a) * r, .55, .8, k * .03); }
}
/** The orchestra orders its stab for the ONE a moment ahead. */
const stab = () => { if (!('stabbed' in audio)) return null; audio.play('stab'); return audio.stabbed; };
/** A slime ball lands or is kicked: its note, and a star as bright as the note. */
function rung(b) { if (disco < 0) audio.play('ball', b.tune, b.n, b.a, b.i, b.first); if (!b.n) { navigator.vibrate?.(12); magic.fire('spark', b.x, b.y, b.z, .6); } if (b.a > .2) magic.star(b.x, b.y + .75, b.z, .2 + .5 * b.a, .5); }
/** One that fell off the edge is home again, with a little magic. */
function back(b) { if (Math.hypot(b.x - pos.x, b.z - pos.z) > 22) return; magic.wind(b.x, b.y, b.z, { turns: 1.6, high: 1.1, wide: .5, life: .8 }); magic.star(b.x, b.y + .6, b.z, .8, .7); audio.play('sparkle'); }
/** A floating sweet is bonked: the hat gives, stars fly from the spot. */
function bonked(f) { audio.play('bonk', f.id, f.n); navigator.vibrate?.(15); dent = 0; if (f.id !== 'moon') /* it has stars of its own */ for (let k = 0; k < 4 + f.n; k++) { const a = k * 6.283 / (4 + f.n) + f.i; magic.star(f.p.x + Math.sin(a) * .6, f.p.y - f.low * .7 + .12 * (k % 2), f.p.z + Math.cos(a) * .6, .42, .7, k * .025); } }
const sigh = () => audio.play('sigh'); let dent = 9;
function step(dt) {
  before.copy(pos); turned = heading; sunk0 = sunk; sunk *= Math.exp(-dt * 15);
  world.update(dt, time);
  if (mode === 'arena') controls.yaw = Math.max(-1, Math.min(1, controls.yaw)); // the castle is only seen from the front
  const inp = controls.read(), yaw = controls.yaw; if (trip || came < LAND - .1) { inp.x = inp.y = 0; inp.jump = false; buffer = 0; } stun = Math.max(0, stun - dt);
  if (inp.jump) { buffer = .2; inp.jump = false; }
  if (disco >= 0) { disco += dt; if (disco >= DANCE.seconds || (disco > 1 && (buffer > 0 || Math.hypot(inp.x, inp.y) > .35))) stopDisco(); else { buffer = 0; face(dt, world.disco.x, world.disco.z); } }
  const busy = won || disco >= 0;
  if (won) { buffer = 0; face(dt); }
  let mag = stun || busy ? 0 : Math.min(1, Math.hypot(inp.x, inp.y));
  if (mag && mode === 'course' && !won) playing = true;
  if (playing && disco < 0) clock += dt;
  const dx = (inp.x * Math.cos(yaw) - inp.y * Math.sin(yaw)), dz = (-inp.x * Math.sin(yaw) - inp.y * Math.cos(yaw));
  if (!stun && !busy && !trip) {
    const k = 1 - Math.exp(-dt * (grounded ? 13 : shot ? 5 : 9)); // shot up by the orchestra he steers softly
    const top = RUN_SPEED * goblin.figure.pace * (mode === 'course' ? 1.2 : RUN_CYCLE_SECONDS / 2 / STEP * goblin.figure.gait); // the boots stand still on the ground; a touch quicker on the course, so that jumps carry
    vel.x += (dx * top - vel.x) * k; vel.z += (dz * top - vel.z) * k;
  }
  if (mag > .05) { let d = Math.atan2(dx, dz) - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * (1 - Math.exp(-dt * 11)); }

  if (carrier?.dz && grounded) pos.z += carrier.dz;
  let nx = pos.x + vel.x * dt, nz = pos.z + vel.z * dt;
  // Trunks and rocks push you out, tall platform sides stop you
  for (const b of world.blocks || []) if (pos.y < b.y1 && pos.y + 1.2 > b.y0) {
    let cx = b.x, cz = b.z; // a house: the nearest point of its rectangle
    if (b.hx) { const c = Math.cos(b.yaw), n = Math.sin(b.yaw), dx = nx - b.x, dz = nz - b.z, u = Math.max(-b.hx, Math.min(b.hx, dx * c - dz * n)), v = Math.max(-b.hz, Math.min(b.hz, dx * n + dz * c)); cx += u * c + v * n; cz += v * c - u * n; }
    const ex = nx - cx, ez = nz - cz, l = Math.hypot(ex, ez), r = b.r + .3; if (l < r && l > 1e-4) { nx = cx + ex / l * r; nz = cz + ez / l * r; }
  }
  if (world.keep) [nx, nz] = world.keep(nx, nz, pos.x, pos.z, pos.y + (grounded ? .3 : -.2)); // with one hop he does not get over a wall as high as himself, only with two
  const wall = (x, z) => world.solids.some((s) => { if (pos.y >= s.top - (grounded ? .36 : .55) || !over(s, x, z, .22)) return false; const top = topAt(s, x, z); return pos.y < top - (grounded ? .36 : .55) && pos.y + 1.7 > top - s.h; });
  if (wall(nx, nz) && !wall(pos.x, pos.z)) { if (!wall(nx, pos.z)) nz = pos.z; else if (!wall(pos.x, nz)) nx = pos.x; else { nx = pos.x; nz = pos.z; } }
  if (world.bound) { const [x0, x1, z0, z1] = world.bound; nx = Math.max(x0, Math.min(x1, nx)); nz = Math.max(z0, Math.min(z1, nz)); }
  pos.x = nx; pos.z = nz;

  buffer -= dt; coyote = squat > 0 ? 0 : grounded ? .16 : coyote - dt;
  if (buffer > 0 && coyote > 0 && !stun && !(carrier && carrier === world.organ?.solid && world.organ.held)) { squat = goblin.figure.tuck ? goblin.windup : SQUAT_TIME; goblin.gather = true; coyote = buffer = 0; }
  // Sofie jumps once more in the air. A press just before she lands is kept for the ground, and one that comes with the take-off is a finger that trembled
  aloft = grounded ? 0 : aloft + dt; if (grounded) spent = false;
  if (goblin.figure.twice && buffer > 0 && !grounded && coyote <= 0 && squat <= 0 && !stun && !busy) {
    if (aloft < .09) buffer = 0; else if (!spent && !(vel.y < 0 && under > -50 && pos.y - under < -vel.y * buffer + 11 * buffer * buffer)) { spent = true; buffer = 0; vel.y = TWICE; goblin.again(); if (world.pole?.on) halo.fire(pos, true); audio.play('jump', 12); magic.fire('spark', pos.x, pos.y, pos.z, .8); magic.wind(pos.x, pos.y, pos.z, { turns: 1.6, high: 1.2, wide: .6, life: .8, yaw: heading + 2.5 }); }
  }
  if (squat > 0 && goblin.figure.twice) buffer = 0;
  if (squat > 0 && (squat -= dt) <= 0) { squat = 0; vel.y = JUMP; grounded = false; coyote = 0; goblin.leap(); if (world.pole?.on) halo.fire(pos); audio.play('jump'); if (under > -50 && pos.y - under < .8) { magic.fire('spark', pos.x, under, pos.z); magic.wind(pos.x + vel.x * .22, under, pos.z + vel.z * .22, { yaw: heading + 2.5 }); } }
  vel.y -= (grounded ? 18 : Math.abs(vel.y) < 2.2 ? 12 : vel.y > 0 ? 19 : 23) * dt; // hangs a little at the top, comes down briskly
  if (world.isle && carrier === world.isle.solid && !world.aloft.length) glide = true; if (glide) { if (grounded && carrier !== world.isle.solid) glide = false; else vel.y = Math.max(vel.y, -4.6); } // the island goes while he stands on it: he sails down
  const y0 = pos.y, flew = !grounded; pos.y += vel.y * dt;
  let floor = -Infinity, on = null;
  const under1 = (s) => { if (s.top > floor && over(s, pos.x, pos.z, grounded ? .12 : .3)) { const top = topAt(s, pos.x, pos.z); if (top > floor && top <= y0 + (grounded ? .36 : .55)) { floor = top; on = s; } } };
  for (const s of world.solids) under1(s); if (world.aloft) for (const s of world.aloft) under1(s);
  // He came down with half a foot on the rim and stands still: it holds him, and he shuffles in
  if (grounded && carrier && mag < .1 && !busy && vel.y <= 0 && on !== carrier && !glide && over(carrier, pos.x, pos.z, .3)) { const top = topAt(carrier, pos.x, pos.z); if (Math.abs(top - y0) < .1 && top > floor) { floor = top; on = carrier; const [u, v] = inward(on, pos.x, pos.z); pos.x += u * 1.2 * dt; pos.z += v * 1.2 * dt; } }
  const reach = grounded ? .36 : 0;
  under = floor; below = on;
  if (vel.y <= 0 && pos.y <= floor + reach) { if (flew && vel.y < -2.5 && on === world.pole?.button) { const n = world.pole.press(); if (n === 2) { survey = { yaw: controls.yaw }; magic.fire('spark', pos.x, on.top + .05, pos.z, .9, 1); } audio.beat808(n, true); world.berries.hush(); }
    if (!grounded && vel.y < -2.5) audio.play('land', on.snd, Math.min(1, -vel.y / 14));
    if (!grounded && vel.y < -4) { const k = Math.min(1, -vel.y / 9); goblin.land(k); magic.fire('smoke', pos.x, floor, pos.z, k); }
    if (!flew && carrier && carrier !== on && Math.abs(floor - y0) < .4) sunk += y0 - floor; // a low step: the body follows softly
    pos.y = floor; vel.y = 0; grounded = true; carrier = on; if (!on.dz && over(on, pos.x, pos.z, -.7)) safe.copy(pos); }
  else { grounded = false; carrier = null; }

  if (world.organ) { const v = world.organ.step(dt, grounded && carrier === world.organ.solid, stab); if (world.organ.held) { vel.x = vel.z = squat = buffer = 0; goblin.gather = false; } /* it has him, until the ONE */ if (v) { navigator.vibrate?.(18); vel.y = v; grounded = spent = goblin.gather = false; carrier = null; aloft = coyote = buffer = squat = 0; goblin.leap(v, true); /* in the middle of a step: over backwards is kept for the second jump up there */ shot = true; halo.hush(); magic.fire('spark', pos.x, pos.y, pos.z, 1, 1); magic.wind(pos.x, pos.y, pos.z, { turns: 2.6, high: 3.2, wide: .8, life: .9, power: 1, yaw: heading }); } if (grounded && carrier !== world.organ.solid && shot) shot = false; high = shot || (grounded && carrier === world.isle.solid) || (!grounded && high) ? .25 : Math.max(0, high - dt); if (world.isle.touch(pos)) treasure(world.isle.gem); }
  const was = goblin.edge, now2 = poise(dt, grounded && !busy && !stun && squat <= 0 && mag < .1 && Math.hypot(vel.x, vel.z) < .5); goblin.edge = now2; if (now2 && !was && Math.abs(now2) === 1) audio.play('wobble');
  for (const [i, j] of world.jellies.entries()) { // every one of them has its own voice
    if (!j.solid) continue;    const on = grounded && carrier === j.solid; if (on && !j.on) { j.t = 0; j.hard = flew ? 1 : .25; if (j.play) audio.play(...j.play, flew ? 1 : .5); if (flew) { navigator.vibrate?.(15); for (let k = 0; k < 5; k++) { const a = k * 1.257 + i; magic.star(j.x + Math.sin(a) * .62, j.solid.top + .15 + .1 * (k % 2), j.z + Math.cos(a) * .62, .42, .7, k * .03); } } } j.on = on;
  }
  {
    world.balls.step(dt, pos, vel, mode === 'studio' ? cast.spots : [], audio.hop, rung, back); if (mode === 'studio') cast.touch(pos, squat > 0); const b = disco < 0 && !won && (world.berries.touch(pos) || world.party?.touch(pos));
    if (b) { const { begin } = b.of || world.berries; audio.play('berry', b.i, (beat) => begin(b, beat), !!b.of); navigator.vibrate?.(18); magic.fire('spark', b.x, b.y - .9, b.z, .8); magic.wind(pos.x, pos.y, pos.z, { turns: 2.2, high: 2.2, wide: .75, life: 1.1, yaw: heading }); for (let k = 0; k < 6; k++) { const a = k * 1.047; magic.star(b.x + Math.sin(a) * .45, b.y + .25 * Math.cos(a * 2), b.z + Math.cos(a) * .45, .5, .7, k * .035); } }
  }
  if (world.tread) { const b = world.tread(grounded ? carrier : null, flew); if (b) { audio.play('plate'); navigator.vibrate?.(18); magic.fire('spark', b.x, b.solid.top, b.z, .7); } }
  if (trip) { pass(dt); return; }
  if (mode === 'arena') { if (world.enters(pos)) travel(world.land, world.portal.x, world.portal.z - .3); return; }
  if (world.exit) { leaves(); if (trip) return; }
  world.floaters?.step(dt, time, pos, vel, grounded, goblin.figure.id, heading, bonked, sigh);
  if (mode !== 'course') return;
  for (const p of world.pads) if (vel.y <= 0 && Math.hypot(pos.x - p.x, pos.z - p.z) < p.r && pos.y < p.top) { vel.y = p.power; grounded = spent = false; aloft = coyote = 0; p.t = 0; squat = 0; goblin.leap(p.power); magic.fire('spark', p.x, p.top, p.z); audio.play('bounce'); }
  for (const g of world.gems) if (!g.taken && Math.hypot(pos.x - g.x, pos.z - g.z) < .75 && Math.abs(pos.y + .85 - g.y) < 1.2) { g.taken = true; g.mesh.visible = false; got++; audio.play('gem'); navigator.vibrate?.(12); }
  const d = world.disco, away = Math.hypot(pos.x - d.x, pos.z - d.z);
  if (d.taken && disco < 0 && (d.ready -= dt) < 0 && away > 2.2) d.taken = false;
  if (!d.taken && !busy && away < 1.05 && Math.abs(pos.y - d.y) < 1.6) startDisco();
  if (!d.taken && away < 16 && Math.floor(time * 3) !== Math.floor((time - dt) * 3)) { const p = d.flyer.position, a = Math.random() * 6.28; magic.star(p.x + Math.cos(a) * .9, p.y + Math.random() * 1.3 - .5, p.z + Math.sin(a) * .9, .34, .8); }
  const u = world.U; groove += ((disco >= 0 && disco < DANCE.beat * 32 ? 1 : 0) - groove) * (1 - Math.exp(-dt * 4)); u.party.value = groove < .002 ? 0 : groove; if (disco >= 0) u.beat.value = disco / DANCE.beat; else if (groove > .002) u.beat.value += dt / DANCE.beat;
  const heard = disco >= 0 ? u.beat.value : audio.beats; let lamp = u.lamps.value + dt * BPM / 60; if (heard !== null) { const off = ((heard - lamp + 2) % 4 + 4) % 4 - 2; lamp += off * (1 - Math.exp(-dt * 5)); } u.lamps.value = lamp % 4; // glides into step with the music
  const now = Math.floor(u.beat.value); if (disco >= 0 && now !== tick && disco < DANCE.beat * 32) { // magic on the beat: stars over the mushrooms, a ring from his feet
    tick = now; for (const j of [0, 2, 5]) { const q = d.dancers[(now * 3 + j) % d.dancers.length]; magic.star(q.m.position.x, q.m.position.y + q.k + .35, q.m.position.z, .5, .7, j * .04); }
    { const q = d.dancers[(now * 5) % d.dancers.length]; magic.fire('spark', q.m.position.x, q.m.position.y, q.m.position.z, .45, now % 2); } if (now % 8 === 0) magic.wind(pos.x, pos.y, pos.z, { turns: 2.2, high: 1.9, wide: .95, life: 1.5, yaw: now }); if (now % 4 === 0 && now) magic.fire('spark', pos.x, pos.y, pos.z, .75); }
  const b = world.beam, bx = pos.x - b.x, bz = pos.z - b.z;
  if (!stun && pos.y > b.y - .1 && pos.y < b.y + .55) {
    const ax = Math.cos(b.a), az = -Math.sin(b.a), along = bx * ax + bz * az, off = bx * az - bz * ax;
    if (Math.abs(along) < b.half && Math.abs(off) < .42) { const s = -Math.sign(along) || 1; vel.set(az * s * 6.5, 4.5, -ax * s * 6.5); grounded = false; squat = 0; goblin.gather = false; stun = .45; audio.play('hit'); navigator.vibrate?.(35); }
  }
  if (pos.y < world.floor) { respawn(safe); audio.play('fall'); }
  const q = world.portal;
  if (!won && Math.hypot(pos.x - q.x, pos.z - q.z) < 1 && Math.abs(pos.y - q.y) < 1.5) {
    won = true; document.body.classList.add('won'); playing = false; squat = 0; const show = goblin.cheer(); audio.play('win'); const n = world.gems.length;
    toast(got === n ? `Perfekt! Alle ${n} krystaller på ${fmt(clock)}` : `I mål på ${fmt(clock)} med ${got}/${n} krystaller`, 4500);
    clearTimeout(finish); finish = setTimeout(() => { if (mode === 'course' && won) { respawn(world.spawn); restart(); heading = Math.PI; } }, show * 1000 + 500);
  }
  hud();
}

const sight = makeSight(), wide = overview(), sky = overview(), yard = overview(), comet = makeComet(scene), halo = makeHalo(scene), eye = Array.from({ length: 8 }, () => new THREE.Vector3()); let survey = null, shot = false, glide = false, high = 0; // `shot`: on his way through the air from the orchestra, `high`: seconds the camera still looks up there
function frameCamera(dt, snap) {
  pan += ((world.pole ? world.pole.seen(at.x, at.z, controls.yaw) : 0) - pan) * (snap ? 1 : 1 - Math.exp(-dt * 2.6));
  const portrait = camera.aspect < 1, home = mode === 'studio' ? 1 - Math.min(1, Math.max(0, (Math.hypot(at.x, at.z) - 2.5) / 4)) : 0, C = mode === 'arena' ? { d: 9.4, h: 3.3, look: 1.9 } : mode === 'studio' ? { d: 7.9, h: 3.75, look: portrait ? .86 : .86 + .5 * home } : { d: 9.5, h: 2.45, look: 1.45 };
  if (pan > .001) { const S = smooth(0, 1, pan), to = portrait ? { d: 10.8, h: 5.0, look: 3.6 } : { d: 11.9, h: 4.9, look: 3.55 }; for (const k in C) C[k] += (to[k] - C[k]) * S; } // all of the totem pole in the picture
  aloof += ((world.floaters ? world.floaters.near(at.x, at.z) : 0) * (1 - pan) - aloof) * (snap ? 1 : 1 - Math.exp(-dt * 2.2)); if (aloof > .001) { const S = smooth(0, 1, aloof), to = portrait ? { d: 9.6, h: 3.9, look: 2.5 } : { d: 10.2, h: 4.0, look: 2.5 }; for (const k in C) C[k] += (to[k] - C[k]) * S; } // up to the floating sweets
  near += ((won ? 1 : disco >= 0 ? .62 : 0) - near) * (snap ? 1 : 1 - Math.exp(-dt * 3.5));
  const far = (portrait ? 1.06 + .36 * home : 1 + .08 * home) * (1 - .34 * near), k = snap ? 1 : 1 - Math.exp(-dt * 5.5);
  desired.copy(at); if (!grounded && mode === 'course') desired.y = Math.max(-3, at.y);
  camAt.lerp(desired, k);
  const yaw = controls.yaw;
  camera.position.set(camAt.x + Math.sin(yaw) * C.d * far, camAt.y + C.h * far, camAt.z + Math.cos(yaw) * C.d * far);
  if (mode === 'course') camera.position.y += sight.rise(world, camera.position.x, camera.position.y, camera.position.z, at, dt, snap);
  camera.lookAt(camAt.x - (mode === 'arena' ? (portrait ? 1 : 1.6) * Math.tanh(camAt.x * .3) : 0) /* on the way up a little towards the portal */, camAt.y + C.look, camAt.z);
  // The second jump on the friend: at once so far back that all that comes up is in the picture, until it is there. Whoever runs off or looks around has seen enough
  if (survey && (world.pole?.state !== 2 || world.party.whole || Math.hypot(at.x - world.pole.button.x, at.z - world.pole.button.z) > 2.2 || Math.abs(controls.yaw - survey.yaw) > .2)) survey = null;
  if (snap || !world.party) wide.clear(); else wide.step(dt, survey ? 1 : 0); if (wide.k) wide.place(camera, world.party.outline, yaw, portrait ? .70 : .50, portrait ? [.03, .17, .30] : [.10, .10, .06]);
  // Shot up in the air: he, the island and its diamond are in the picture, until he is down again
  if (snap || !world.isle) sky.clear(); else sky.step(dt, !world.isle?.ready ? 0 : high > 0 || (world.organ.held && grounded) ? 1 : world.isle.full && !survey ? .8 * smooth(3.1, 1.7, Math.hypot(at.x - world.organ.x, at.z - world.organ.z)) : 0); /* beside the orchestra one already sees what waits up there */ if (sky.k) { const { x, y, z } = world.isle.gem, r = world.isle.r; eye[0].copy(at).y -= .1; eye[1].copy(at).y += 2.25; eye[2].set(x - r - .15, y - 1, z + .3); eye[3].set(x + r + .15, y - 1, z + .3); eye[4].set(x, y - 1.4, z + r); eye[5].set(x, y + .6, z); const s = Math.sin(yaw), c = Math.cos(yaw); eye[6].copy(at); eye[6].x -= 1.25 * c; eye[6].z += 1.25 * s; eye[7].copy(at); eye[7].x += 1.25 * c; eye[7].z -= 1.25 * s; sky.place(camera, eye, yaw, .24, portrait ? [.08, .18, .30] : [.10, .10, .08]); }
  // By the podium the reels, the portal and the name above it are in the picture with him
  if (world.frame) { const near = Math.hypot(at.x, at.z), goal = near < (yard.k > .5 ? 4.6 : 3.7) && !trip ? 1 : 0; yard.step(snap ? 9 : dt * .45, goal); if (yard.k) { world.frame[0].copy(at).y = Math.min(at.y, camAt.y) - .15; world.frame[1].copy(at).y = camAt.y + 2.2; /* a step up or down does not jolt the picture */ world.frame[0].x = world.frame[1].x = 2 * Math.tanh(at.x / 2); /* further out hold() takes care of him */ yard.place(camera, portrait ? world.frame : world.broad, yaw, .075, portrait ? [.05, .30, .20] : [.10, .06, .10]); } hold(); }
  if (mode === 'arena') { sun.target.position.set(0, 1.5, -5); sun.position.set(12, 20.5, 5.5); } else { // the light goes along with him in whole steps of the shadow's own points: in between, all shadows would crawl
    const e = sun.shadow.camera.right * 2 / sun.shadow.mapSize.x, a = Math.round(at.dot(SX) / e) * e, b = Math.round(at.dot(SY) / e) * e; sun.target.position.copy(SZ).multiplyScalar(at.dot(SZ)).addScaledVector(SX, a).addScaledVector(SY, b); sun.position.copy(sun.target.position).add(RAY); }
}
/** Moves the camera sideways as much as it takes to keep all of him in the picture, softly: the nearer to the edge, the more it goes along. */
function hold() {
  camera.updateMatrixWorld(); const v = eye[0].set(at.x, at.y + 1.1, at.z).applyMatrix4(camera.matrixWorldInverse), side = -v.z * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, most = Math.max(.1, side * .94 - .85), free = most * .45, x = Math.abs(v.x); if (x <= free) return;
  camera.translateX(Math.sign(v.x) * (x - free - (most - free) * (1 - Math.exp((free - x) / (most - free)))));
}
/** Where the sun stands from him, and the shadow's picture: its right, its up, and towards the sun. */
const RAY = new THREE.Vector3(8, 9.6, 5.6), SZ = RAY.clone().normalize(), SX = new THREE.Vector3(0, 1, 0).cross(SZ).normalize(), SY = SZ.clone().cross(SX);
function measure() {
  stale = false; const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, LEVELS[quality].size); if (renderer.getPixelRatio() !== k) renderer.setPixelRatio(k);
  if (view.width !== Math.floor(w * k) || view.height !== Math.floor(h * k)) renderer.setSize(w, h, false);
}
function resize() { const w = innerWidth, h = innerHeight; stale = true; camera.aspect = w / h; camera.fov = w < h ? 44 : 39; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/** The boot that touches down is the one furthest ahead. The moving wafer gets no prints: they would hang in the air. */
const sole = new THREE.Vector3(), other = new THREE.Vector3();
function footprint() {
  if (!carrier || carrier.dz !== undefined) return;
  goblin.updateMatrixWorld(true); const [a, b] = goblin.legs, n = Math.sin(heading), c = Math.cos(heading), ahead = (v) => (v.x - pos.x) * n + (v.z - pos.z) * c;
  a.foot.getWorldPosition(sole); b.foot.getWorldPosition(other); const left = ahead(other) > ahead(sole), p = left ? other : sole;
  if (time - pair.at < .6 && Math.hypot(p.x - pair.x, p.z - pair.z) < .6) return; // the first short step would land on the pair he stood in
  print(p, heading, left ? b.s : a.s, carrier, pos.y);
}
/** Standing still, both boots are on the ground. When he sets off, by foot or with a jump, he leaves the two prints he stood in.
    Called before the figure is moved, so the boots are still where the last picture showed them. */
function setOff(dt) {
  if (grounded && !won && Math.hypot(vel.x, vel.z) < .15) { still.t += dt; still.y = pos.y; still.on = carrier; return; }
  const { t, y, on } = still; still.t = 0;
  if (t < .04 || won || !on || on.dz !== undefined || stun) return;
  if (time - pair.at < 2.5 && Math.hypot(pair.x - at.x, pair.z - at.z) < .2) return; // hopping on the spot: they are there already
  pair.x = at.x; pair.z = at.z; pair.at = time;
  trail.clean(at.x, at.z, .72);
  for (const leg of goblin.legs) { leg.foot.getWorldPosition(sole); way.set(0, 0, 1).transformDirection(leg.foot.matrixWorld); print(sole, Math.atan2(way.x, way.z), leg.s, on, y); }
}
function print(p, yaw, foot, on, y) {
  const n = Math.sin(yaw), c = Math.cos(yaw), X = p.x + n * .06, Z = p.z + c * .06; let rim = on; // where the ground goes on at the same height, the print stays flat
  if (rim) for (let i = 0; i < 12 && rim; i++) { const a = i * .5236, u = X + Math.sin(a) * .5, v = Z + Math.cos(a) * .5; if (!over(rim, u, v) && world.solids.some((s) => s !== rim && Math.abs(topAt(s, u, v) - topAt(rim, u, v)) < .06 && over(s, u, v, .05))) rim = null; }
  if (rim?.edge) rim = rim.edge(X, Z) < .8 ? side(rim, X, Z) : null;
  if (world.jellies?.some((j) => Math.hypot(j.x - X, j.z - Z) < .68 && y - j.ground > .15 && y - j.ground < .6)) rim = null; // these are round all over
  trail.step(X, y, Z, yaw, foot, rim, slope(on, X, Z));
}
/** Magic and sound at certain moments of the victory and the dance */
function cue(c) {
  const { x, z } = at, y = pos.y, yaw = controls.yaw, side = (r, h, o) => [x + Math.cos(yaw) * r + Math.sin(yaw) * o, y + h, z - Math.sin(yaw) * r + Math.cos(yaw) * o];
  if (c === 'lift') { magic.fire('spark', x, y, z); magic.wind(x, y + .25, z, { turns: 2.1, high: 1.35, wide: 1.0, life: 1.75, power: 1, yaw: facing + 3.6 }); audio.play('swirl'); }
  if (c === 'land') { audio.play('land', carrier?.snd, .35); magic.fire('smoke', x, y, z, .8); }
  if (c === 'pose') { [[-.75, .15, .5], [.72, .3, .4], [-.55, .62, .28], [.9, .75, .3], [.45, .08, .3], [-1, .95, .22]].forEach(([r, h, s], i) => magic.star(...side(r, h, .4), s, .9 + .2 * (i % 3), i * .11)); audio.play('glint'); }
  if (c === 'glint') { const v = goblin.arms[1].h.getWorldPosition(sole); magic.star(v.x, v.y + .36, v.z, .95, .7); audio.play('glint'); }
}
/** Does he, an echo ball or one of the others stand there? */
let flown = 0, touched = -9; // seconds in the air, and when a jump last came down
const taken = (x, z, room) => Math.hypot(pos.x - x, pos.z - z) < room || world.balls.list.some((b) => Math.hypot(b.x - x, b.z - z) < room - .1) || world.balls.guests.some((b) => b.here && Math.hypot(b.x - x, b.z - z) < room - .1) || cast.spots.some((s) => Math.hypot(s.x - x, s.z - z) < room + .1);
/** `part`: how far the picture is between the last two steps of the physics; makes the motion even at any frame rate. */
function show(dt, snap, part = 1) {
  const redo = stale; if (redo) measure();
  if (!frozen) setOff(dt);
  if (before.distanceToSquared(pos) > 1) at.copy(pos); else { at.lerpVectors(before, pos, part); at.y += sunk0 + (sunk - sunk0) * part; }
  const turn = Math.atan2(Math.sin(heading - turned), Math.cos(heading - turned)); facing = heading - turn * (1 - part);
  goblin.position.copy(at); goblin.rotation.y = facing + goblin.turn;
  const falls = came < LAND; if (came < 9 && !snap) appear(dt);
  if (!frozen) {
    const speed = Math.hypot(vel.x, vel.z) / RUN_SPEED / goblin.figure.pace, a = goblin.phase; goblin.beat = audio.stride; goblin.update(dt, won || disco >= 0 ? 0 : speed, !grounded || falls, falls ? -1.5 : vel.y);
    // Toppling sideways: the whole body turns about the boot at the edge
    goblin.rotation.z = goblin.over; if (goblin.over || goblin.slide) { const s = Math.sign(goblin.side), a = goblin.over, X = s * (.2 + goblin.figure.stance), x = goblin.slide * Math.max(0, goblin.gap - .24) + X - X * Math.cos(a), f = facing + goblin.turn; goblin.position.x += x * Math.cos(f); goblin.position.z -= x * Math.sin(f); goblin.position.y -= X * Math.sin(a); }
    if (goblin.whoa) { goblin.whoa = false; audio.play('wobble'); }
    if (came < 9) { const u = Math.min(1, Math.max(0, came / LAND)), q = 1 - (1 - u) ** 3; goblin.position.y += 1.15 * (1 - smooth(0, 1, u)); goblin.rotation.y -= 6.2832 * (1 - q); const s = Math.max(.001, smooth(0, .38, u)) * (1 + .10 * Math.sin(Math.min(1, u * 2.4) * Math.PI)); goblin.scale.setScalar(s); }
    goblin.position.y += goblin.hop; for (const c of goblin.cues) cue(c);
    // The boots touch down at these two points of the run cycle
    const b = goblin.phase + (goblin.phase < a ? 1 : 0);
    if (!grounded) flown += dt; else if (flown) { if (flown > .2) touched = time; flown = 0; } const quiet = time - touched < .16; // the foot a jump lands on is no step: the tune goes on with the next one
    if (grounded && !won && disco < 0 && speed > .15) for (const f of FOOTFALLS) if ((f > a && f <= b) || (f + 1 > a && f + 1 <= b)) { if (!quiet) audio.play('step', carrier?.snd, Math.min(1, speed), carrier?.tune); footprint(); }
  }
  const gap = at.y + goblin.hop - under; spot.visible = warming || (!grounded || goblin.hop > 0) && under > -50 && gap > .02;
  if (spot.visible) { const k = Math.min(1, gap / 3); spot.position.set(at.x, under + .03, at.z); spot.scale.setScalar(1.75 - .55 * k); const [sx, sz] = slope(below, at.x, at.z); spot.quaternion.setFromUnitVectors(UP, way.set(-sx, 1, -sz).normalize()); spot.material.uniforms.a.value = Math.min(1, gap / .35) * (.72 - .3 * k); }
  if (fresh < 1) cast.pop(goblin, fresh += dt);
  if (!frozen) { world.pole?.update(dt, audio.step808, audio.beat808now); if (mode === 'studio') cast.update(dt, at, view.height); world.balls.show(dt, time, at); world.floaters?.show(dt, time, at, controls.yaw, view.height); if (dent < 9) { dent = dent > 1 ? 9 : dent + dt; goblin.hat[0].scale.y = dent < 9 ? 1 - .30 * Math.exp(-dent * 7) * Math.cos(dent * 17) : 1; } world.berries.update(dt, time, audio.beats, goblin.hat[0], goblin.wide, view.height, at); world.party?.update(dt, time, audio.beats, goblin.hat[0], goblin.wide, view.height, at, taken, magic); world.aura?.update(dt, view.height); world.current?.update(dt, audio.bass808, audio.step808 !== null); world.organ?.update(dt, view.height); }
  world.gate2?.update(dt, time); if (world.focus) { world.focus.set(at.x, at.y + 1, at.z); world.U.tall.value = .35 + goblin.figure.rise * 2; world.px.value = view.height; } magic.update(dt, view.height); trail.mould(world.jellies); trail.update(dt, view.height); world.isle?.update(dt, magic.star); frameCamera(dt, snap); halo.update(dt, at, view.height); comet.update(dt, shot && !spent && !grounded && !frozen ? smooth(1.5, 9, vel.y) : 0, at, camera, view.height);
  if (mode === 'course') { const L = LOOK.course, g = groove; sun.intensity = L.power * (1 - .18 * g); hemi.color.set(L.sky); if (g > .002) hemi.color.lerp(PINK, g * .5); }
  const q = LEVELS[quality]; world.prepare?.(camera, q.grass);
  renderer.shadowMap.needsUpdate = snap || redo || frame++ % q.shadow === 0; drawn = glow(scene, camera, mode !== 'studio' && q.glow);
}
let last = performance.now(), acc = 0; const H = 1 / 120;
/** What one picture really takes, graphics chip included: drawn at once and waited for. */
const pixel = new Uint8Array(4), wait = () => { const gl = renderer.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
/** Measures behind the loading screen and picks the level this device can hold. */
function choose() {
  const draw = () => { const t = performance.now(); show(0, true); wait(); return performance.now() - t; };
  for (let first = 0, start = quality; ;) { draw(); const ms = [draw(), draw(), draw()].sort((x, y) => x - y)[1]; first ||= ms; if (ms < 11.5) return; if (quality === LEVELS.length - 1) { if (ms > first * .85) { level(start); held = Math.max(.034, ms * .0011); } return; } level(quality + 1); } // a plainer picture that is no quicker helps nobody
}
// Too slow while playing? After half a second two pictures are timed for real. If they are slow, down to a level that should hold.
// If they are quick, the browser itself holds the pace back (battery saver): then nothing is gained, and what was taken is given back
let sum = 0, count = 0, late = 0, probe = 0, real = 99, work = 0, from = -1, calm = 0, held = 0, good = 0, pace = 0, steady = false, first = 0;
function adapt(dt) {
  if (document.hidden || dt > .25) { sum = count = late = probe = 0; return; }
  if ((calm -= dt) > 0) return;
  sum += dt; if (dt > .0185) late += dt; if (++count < 20 || sum < .5) return;
  pace = sum / count; steady = late > sum * .95; const slow = pace > .0185 && late > sum * .5; sum = count = late = 0; // now and then a long picture is not a slow device
  if (slow) good = 0; else if (++good > 8) held = 0; /* one good moment says little: the quality must not swing up and down */ if (!slow || pace < held * 1.25) return; if (quality === LEVELS.length - 1 && from < 0) { calm = 5; return; }
  probe = 2; real = 99;
}
/** After a picture that was timed. */
function judge(ms) {
  real = Math.min(real, ms); if (--probe) return; real += work;
  if (real < (steady ? 14 : 9) || (quality === LEVELS.length - 1 && real > first * .85)) { held = pace; if (from >= 0) { const n = from; from = -1; level(n); } return; } // held back by the browser, or by something the levels do not change
  if (quality < LEVELS.length - 1) { if (from < 0) { from = quality; first = real; } level(Math.min(LEVELS.length - 1, quality + (real > 30 ? 2 : 1))); calm = .3; } else { from = -1; calm = 5; }
}
function loop(now) {
  if (loading) { last = now; return; }
  const dt = Math.min(.1, (now - last) / 1000); adapt(dt); last = now; acc += dt;
  const t = performance.now(); while (acc >= H) { time += H; step(H); acc -= H; } work += (performance.now() - t - work) * .1;
  if (!probe) return show(dt, false, acc / H);
  wait(); const at = performance.now(); show(dt, false, acc / H); wait(); judge(performance.now() - at);
}
/** Behind the start screen with the logo: the other figures are built and everything is drawn once, so that the game runs from its first moment. */
async function boot() {
  const cover = $('start'), away = () => { cover.classList.add('out'); setTimeout(() => cover.remove(), 500); };
  watch.at(START, 'start');
  if (START === 'course') { setMode('course'); away(); renderer.setAnimationLoop(loop); return; }
  await frame1(); try { await raise(START); } catch (e) { console.error(e); if (!world) throw e; }
  const seen = performance.now() - window.logoAt; if (seen < 1800) await new Promise((r) => setTimeout(r, 1800 - seen)); // the logo is there long enough to be read
  last = performance.now(); acc = 0; renderer.setAnimationLoop(loop); away(); setTimeout(() => worlds.arena?.emblem.fetch((o) => renderer.compileAsync(o, camera, scene)), 1200); // no words of help anywhere: one finds out by oneself
  watch.at(START, 'play');
}
const ready = boot();

if (import.meta.env.DEV || location.search.includes('debug')) ready.then(() => { window.__g = {
  THREE, vortex, trail, level, wide, sky, comet, halo, yard, go(m) { loud(); setMode(m); }, get cast() { return cast; }, get goblin() { return goblin; }, audio, camera, pos, vel, controls, renderer, scene, get drawn() { return { ...drawn, quality }; }, worlds, setMode, wear, spare, get loading() { return !!loading; }, brink, get heading() { return heading; }, set heading(v) { heading = v; }, state: () => ({ disco: disco >= 0, got, won, grounded, clock, mode, y: pos.y }),
  stop() { renderer.setAnimationLoop(null); }, tick(n) { for (let i = 0; i < n; i++) { time += H; step(H); } show(n * H); },
  shot(phase, h) { renderer.setAnimationLoop(null); frozen = true; heading = h; goblin.freeze(phase); show(0, true); },
}; });
