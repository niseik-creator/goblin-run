// Ground of any outline: a drawn shape, level or rolling, as a collider and as a mesh. Round and square platforms are asked in the same way.
import * as THREE from 'three';

const STEP = .15, ROOM = 1.2;
/** Is (x,z) on this platform? `pad`: how far outside still counts. Boxes may be turned; drawn shapes know their distance to the edge. */
export function over(s, x, z, pad = 0) {
  const dx = x - s.x, dz = z - s.z;
  if (s.edge) return Math.abs(dx) < s.wide + pad && Math.abs(dz) < s.wide + pad && s.edge(x, z) > -pad;
  if (s.r) return dx * dx + dz * dz < (s.r + pad) ** 2;
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  return Math.abs(dx * c - dz * n) < s.hx + pad && Math.abs(dx * n + dz * c) < s.hz + pad;
}
/** How high it is there. */
export const topAt = (s, x, z) => (s.high ? s.high(x, z) : s.top);
/** Its slope there: metres up per metre along x and z. */
export const slope = (s, x, z, d = .12) => (s?.high ? [(s.high(x + d, z) - s.high(x - d, z)) / (2 * d), (s.high(x, z + d) - s.high(x, z - d)) / (2 * d)] : FLAT);
const FLAT = [0, 0];
/** The side of a drawn shape nearest to a place, as a large straight platform: enough for something as small as a footprint. */
export function side(s, x, z) {
  const d = s.edge(x, z), e = .1, gx = s.edge(x + e, z) - s.edge(x - e, z), gz = s.edge(x, z + e) - s.edge(x, z - e), l = Math.hypot(gx, gz) || 1, k = 4 - d;
  return { x: x + gx / l * k, z: z + gz / l * k, hx: 4, hz: 4, yaw: Math.atan2(gx, gz), h: s.h };
}
/** A closed soft line through a few points. */
export const line = (pts, n = 90, tension = .5) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', tension).getSpacedPoints(n).slice(0, -1).map((p) => [p.x, p.z]);

/** Distance to the outline (positive inside), measured once on a grid. */
export function measure(poly) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wide = Math.max(x1 - x0, z1 - z0) / 2; x0 -= ROOM; z0 -= ROOM; const w = Math.ceil((x1 + ROOM - x0) / STEP) + 1, h = Math.ceil((z1 + ROOM - z0) / STEP) + 1, F = new Float32Array(w * h), n = poly.length;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * STEP, z = z0 + j * STEP; let d = 1e9, inside = false;
    for (let a = 0, b = n - 1; a < n; b = a++) { const ax = poly[a][0], az = poly[a][1], ux = poly[b][0] - ax, uz = poly[b][1] - az, px = x - ax, pz = z - az, t = Math.max(0, Math.min(1, (px * ux + pz * uz) / (ux * ux + uz * uz || 1))), qx = px - ux * t, qz = pz - uz * t; d = Math.min(d, qx * qx + qz * qz); if ((az > z) !== (poly[b][1] > z) && px < ux * pz / uz) inside = !inside; }
    F[j * w + i] = inside ? Math.sqrt(d) : -Math.sqrt(d);
  }
  const edge = (x, z) => { const u = (x - x0) / STEP, v = (z - z0) / STEP, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return -9; const a = u - i, b = v - j, k = j * w + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + w] * (1 - a) + F[k + w + 1] * a) * b; };
  return { x: cx, z: cz, wide, edge };
}

/** The mesh of a drawn shape: its top, and a border that follows `rows` ([outwards, down] from the outline, the first one inside it).
 * Gives position, uv in metres (flowing on over the border) and smooth normals, and the lowest line of the border as `rim`. */
export function skin({ x, z, wide, edge }, high, rows, cell = .3, frill = null) {
  const inset = -rows[0][0], n = Math.ceil(wide * 2 / cell) + 2, X = (i) => x - wide - cell * .5 + i * cell, Z = (j) => z - wide - cell * .5 + j * cell, D = new Float32Array((n + 1) ** 2), P = [], U = [], I = [], node = new Map(), next = new Map();
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { let d = edge(X(i), Z(j)) - inset; if (Math.abs(d) < cell * .08) d = cell * .08; D[j * (n + 1) + i] = d; }
  const d = (i, j) => D[j * (n + 1) + i], put = (a, b) => { P.push(a, high(a, b), b); U.push(a, -b); return P.length / 3 - 1; };
  const corner = (i, j) => { const k = `${i},${j}`; if (!node.has(k)) node.set(k, put(X(i), Z(j))); return node.get(k); };
  const cut = (i, j, a, b) => { const k = i < a || j < b ? `${i},${j},${a},${b}` : `${a},${b},${i},${j}`; if (!node.has(k)) { const p = d(i, j), q = d(a, b), t = p / (p - q); node.set(k, put(X(i) + (X(a) - X(i)) * t, Z(j) + (Z(b) - Z(j)) * t)); } return node.get(k); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], on = c.map(([a, b]) => d(a, b) > 0), m = on.filter(Boolean).length; if (!m) continue;
    if (m === 2 && on[0] === on[2]) { // two opposite corners: two separate pieces
      for (const k of [0, 1, 2, 3]) if (on[k]) { const a = cut(...c[k], ...c[(k + 1) % 4]), b = cut(...c[k], ...c[(k + 3) % 4]); I.push(corner(...c[k]), a, b); next.set(b, a); } continue;
    }
    const ring = []; let from = -1, to = -1; for (let k = 0; k < 4; k++) { if (on[k]) ring.push(corner(...c[k])); if (on[k] !== on[(k + 1) % 4]) { const v = cut(...c[k], ...c[(k + 1) % 4]); ring.push(v); if (on[k]) from = v; else to = v; } }
    if (from >= 0) next.set(to, from); for (let k = 1; k < ring.length - 1; k++) I.push(ring[0], ring[k], ring[k + 1]);
  }
  // Round the outline: every point of the cut line goes out and down along the rows
  const rim = [], seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue; const loop = []; let v = start; while (v !== undefined && !seen.has(v)) { seen.add(v); loop.push(v); v = next.get(v); } if (loop.length < 6) continue;
    let far = 0; const L = loop.length, base = loop.map((q, k) => { const a = P[q * 3], b = P[q * 3 + 2], e = .16, gx = edge(a + e, b) - edge(a - e, b), gz = edge(a, b + e) - edge(a, b - e), l = Math.hypot(gx, gz) || 1, o = loop[(k + L - 1) % L]; if (k) far += Math.hypot(a - P[o * 3], b - P[o * 3 + 2]); return { x: a, z: b, y: P[q * 3 + 1], nx: -gx / l, nz: -gz / l, far }; });
    let last = loop; for (let r = 1; r < rows.length; r++) { const [o, y] = rows[r], down = rows.slice(1, r + 1).reduce((s, q, k) => s + Math.hypot(q[0] - rows[k][0], q[1] - rows[k][1]), 0), now = base.map((b) => { const [fo, fy] = frill ? frill(b, r / (rows.length - 1)) : [0, 0], q = o - rows[0][0] + fo; P.push(b.x + b.nx * q, b.y + y + fy, b.z + b.nz * q); U.push(b.x + b.nx * down, -(b.z + b.nz * down)); return P.length / 3 - 1; }); for (let k = 0; k < L; k++) { const e = (k + 1) % L; I.push(last[k], last[e], now[k], last[e], now[e], now[k]); } last = now; }
    rim.push(last.map((q, k) => ({ ...base[k], x: P[q * 3], y: P[q * 3 + 1], z: P[q * 3 + 2] })));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  g.rim = rim; return g;
}
/** From a place just outside the rim, the way back on to the ground: [x, z] of length one. */
export function inward(s, x, z) {
  let u = s.x - x, v = s.z - z; const e = .1;
  if (s.edge) { u = s.edge(x + e, z) - s.edge(x - e, z); v = s.edge(x, z + e) - s.edge(x, z - e); }
  else if (!s.r) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), a = -u * c + v * n, b = -u * n - v * c, p = Math.max(-s.hx, Math.min(s.hx, a)) - a, q = Math.max(-s.hz, Math.min(s.hz, b)) - b; u = p * c + q * n; v = q * c - p * n; }
  const l = Math.hypot(u, v) || 1; return [u / l, v / l];
}
