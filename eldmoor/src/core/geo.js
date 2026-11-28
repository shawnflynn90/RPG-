// Geometry helpers: colour, jitter and merge primitive geometries.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash2 } from './math.js';

export function prep(geo, color, { keepUv = false } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (!keepUv) g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// displace vertices deterministically (positions shared at the same location move together)
export function jitter(geo, amount, seed = 0, yAmount = amount) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const kx = Math.round(x * 100), ky = Math.round(y * 100), kz = Math.round(z * 100);
    const h1 = hash2(kx + kz * 7, ky, seed), h2 = hash2(ky + kx * 3, kz, seed + 1), h3 = hash2(kz + ky * 5, kx, seed + 2);
    p.setXYZ(i, x + (h1 - 0.5) * amount, y + (h2 - 0.5) * yAmount, z + (h3 - 0.5) * amount);
  }
  geo.computeVertexNormals();
  return geo;
}

// multiply vertex colours by a gradient on Y (simple fake AO / sun-bleached tips)
export function shadeY(geo, y0, y1, k0, k1) {
  const p = geo.attributes.position, c = geo.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0)));
    const k = k0 + (k1 - k0) * t;
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return geo;
}

export function merge(list) {
  const g = mergeGeometries(list, false);
  g.computeBoundingSphere();
  return g;
}
