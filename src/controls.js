/** Transparent on-screen joystick, jump button, drag-to-look and keyboard. */
export function makeControls() {
  const $ = (id) => document.getElementById(id), stick = $('stick'), knob = $('knob'), jump = $('jump'), view = $('game');
  const c = { x: 0, y: 0, jump: false, yaw: 0, any: false }, keys = new Set(), R = 46;
  let id = null, ox = 0, oy = 0, look = null, lx = 0, sx = 0, sy = 0;
  const reset = () => { id = null; sx = sy = 0; stick.style.translate = knob.style.transform = ''; };
  const move = (e) => {
    let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const m = Math.min(1, l / R), k = m < .14 ? 0 : Math.min(1, (m - .14) / .52) / (l || 1); // full speed at two thirds of the way: a thumb rarely goes to the edge
    sx = (e.clientX - ox) * k; sy = -(e.clientY - oy) * k;
  };
  view.addEventListener('pointerdown', (e) => {
    c.any = true; e.preventDefault();
    try { view.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
    if (id === null && e.clientX < innerWidth * .55 && e.clientY > innerHeight * .4) {
      id = e.pointerId;
      const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // Keep the stick where it is if you hit it, otherwise bring it under the thumb
      if (Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * .62) { ox = cx; oy = cy; }
      else { ox = e.clientX; oy = e.clientY; stick.style.translate = `${ox - cx}px ${oy - cy}px`; }
      move(e);
    } else if (look === null) { look = e.pointerId; lx = e.clientX; }
  });
  view.addEventListener('pointermove', (e) => {
    if (e.pointerId === id) move(e);
    else if (e.pointerId === look) { c.yaw -= (e.clientX - lx) * .0065; lx = e.clientX; }
  });
  const up = (e) => { if (e.pointerId === id) reset(); if (e.pointerId === look) look = null; };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(t, up);
  jump.addEventListener('pointerdown', (e) => { e.preventDefault(); c.jump = c.any = true; jump.classList.add('on'); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) jump.addEventListener(t, () => jump.classList.remove('on'));
  jump.addEventListener('click', (e) => { if (e.detail === 0) c.jump = true; });
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target.tagName === 'BUTTON') return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    if (e.code === 'Space' && !e.repeat) c.jump = true;
    keys.add(e.code); c.any = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  const clear = () => { keys.clear(); reset(); look = null; };
  addEventListener('blur', clear); addEventListener('resize', clear);
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  c.read = () => {
    const h = (...k) => k.some((q) => keys.has(q)) ? 1 : 0;
    let x = sx + h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = sy + h('KeyW', 'ArrowUp') - h('KeyS', 'ArrowDown');
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    c.x = x; c.y = y; return c;
  };
  return c;
}
