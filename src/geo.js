import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Parametric surface. fn(u,v) -> [x,y,z]. closedU welds the normals over the seam. */
export function surface(nu, nv, fn, closedU = true) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    pos.push(...fn(closedU && i === nu ? 0 : u, v)); uv.push(u, v);
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // Make sure that the winding faces outwards (signed volume).
  let vol = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  if (vol < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
  g.setIndex(idx);
  g.computeVertexNormals();
  if (closedU) {
    const n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) {
      a.fromBufferAttribute(n, j * w); b.fromBufferAttribute(n, j * w + nu); a.add(b).normalize();
      n.setXYZ(j * w, a.x, a.y, a.z); n.setXYZ(j * w + nu, a.x, a.y, a.z);
    }
  }
  return g;
}

/** Interpolates rows [t, a, b, ...] with a monotone-ish Catmull-Rom. */
export function curve(rows) {
  return (t) => {
    const n = rows.length;
    if (t <= rows[0][0]) return rows[0].slice(1);
    if (t >= rows[n - 1][0]) return rows[n - 1].slice(1);
    let i = 0; while (rows[i + 1][0] < t) i++;
    const p1 = rows[i], p2 = rows[i + 1], p0 = rows[i - 1] || p1, p3 = rows[i + 2] || p2;
    const h = p2[0] - p1[0], s = (t - p1[0]) / h, out = [];
    for (let k = 1; k < p1.length; k++) {
      const m1 = p0 === p1 ? (p2[k] - p1[k]) : (p2[k] - p0[k]) / (p2[0] - p0[0]) * h;
      const m2 = p3 === p2 ? (p2[k] - p1[k]) : (p3[k] - p1[k]) / (p3[0] - p1[0]) * h;
      const s2 = s * s, s3 = s2 * s;
      out.push((2 * s3 - 3 * s2 + 1) * p1[k] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * p2[k] + (s3 - s2) * m2);
    }
    return out;
  };
}

/** Skin weights along a chain. weight(x,y,z) -> continuous bone coordinate (e.g. 1.3). */
export function chainSkin(geo, coord) {
  const p = geo.attributes.position, si = [], sw = [];
  for (let i = 0; i < p.count; i++) {
    const c = Math.max(0, coord(p.getX(i), p.getY(i), p.getZ(i), i)), a = Math.floor(c), f = c - a;
    si.push(a, f > 0 ? a + 1 : a, 0, 0); sw.push(1 - f, f, 0, 0);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return geo;
}

/** Naive surface nets: turns a signed distance function into one smooth, sculpted mesh. It asks for hundreds of thousands of places, so neither this nor the functions
 *  given to it may make arrays, objects or functions on the way: a phone runs out of memory before it has tidied them up. */
export function sculpt(sdf, min, max, step, uvFn) {
  const n = [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / step) + 1), [nx, ny, nz] = n;
  const f = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    f[id(i, j, k)] = sdf(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  const vert = new Int32Array(f.length).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) {
      if (a & b) continue;
      const o = a | b, p = f[i + (a & 1) + nx * (j + ((a >> 1) & 1) + ny * (k + ((a >> 2) & 1)))], q = f[i + (o & 1) + nx * (j + ((o >> 1) & 1) + ny * (k + ((o >> 2) & 1)))];
      if ((p < 0) === (q < 0)) continue;
      const t = p / (p - q); c++;
      x += (a & 1) + (b === 1 ? t : 0); y += ((a >> 1) & 1) + (b === 2 ? t : 0); z += ((a >> 2) & 1) + (b === 4 ? t : 0);
    }
    if (!c) continue;
    vert[id(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + x / c) * step, min[1] + (j + y / c) * step, min[2] + (k + z / c) * step);
  }
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[id(i, j, k)] < 0;
    if (s !== f[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !s);
    if (s !== f[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !s);
    if (s !== f[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry(), nor = [], uv = [], e = step * 0.6;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), c = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.sqrt(a * a + b * b + c * c) || 1; nor.push(a / l, b / l, c / l);
    uv.push(...(uvFn ? uvFn(x, y, z) : [z * 1.6, y * 1.6]));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
export const ellipsoid = (x, y, z, rx, ry, rz) => {
  const a = x / rx, b = y / ry, c = z / rz, d = a / rx, e = b / ry, f = c / rz, k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt(d * d + e * e + f * f); // not hypot: it leaves rubbish behind
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
export const capsule = (x, y, z, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  const x1 = px - bx * h, y1 = py - by * h, z1 = pz - bz * h; return Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1) - lerp(ra, rb, h);
};

/** Re-spaces v by arc length along the first column, so that textures are not stretched. */
export function arcUV(g, nu) {
  const p = g.attributes.position, uv = g.attributes.uv, w = nu + 1, rows = p.count / w, acc = [0];
  for (let j = 1; j < rows; j++) acc.push(acc[j - 1] + Math.hypot(p.getX(j * w) - p.getX(j * w - w), p.getY(j * w) - p.getY(j * w - w), p.getZ(j * w) - p.getZ(j * w - w)));
  for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) uv.setY(j * w + i, acc[j] / acc[rows - 1]);
  return g;
}
