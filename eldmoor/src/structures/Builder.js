// A small "construction kit": boxes, gable roofs, cylinders and cones with world-scaled UVs and
// per-part tint, transformed into place and merged into one mesh per material. Also registers colliders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// metres per texture repeat (u, v)
export const TEX_SCALE = {
  timber: [4, 3], stone: [2.5, 2.5], planks: [2, 2], thatch: [2.5, 2.5], shingles: [2, 2], slate: [2, 2],
  cloth: [2, 2], plaster: [4, 3], dark: [1, 1], window: [1, 1], iron: [1, 1], rock: [6, 6], fire: [1, 1],
  straw: [2, 2], gold: [1, 1], leaf: [1, 1], bark: [1.5, 3], pane: [1, 1], daylight: [1, 1],
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();

function tintGeo(g, color) {
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const c = color instanceof THREE.Color ? color : new THREE.Color(color ?? 0xffffff);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

function fromTris(pos, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export class Builder {
  constructor(collision) {
    this.parts = new Map();
    this.collision = collision;
    this.lights = [];       // {x,y,z, color, intensity, flicker}
    this.glows = [];        // sprite positions
    this.interact = [];
    this.animated = [];
  }

  add(mat, geo, x, y, z, rot = 0, tint, rx = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g.attributes.uv1) g.deleteAttribute('uv1');
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    tintGeo(g, tint);
    _e.set(rx, rot, rz, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
    g.applyMatrix4(_m);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return g;
  }

  // box sitting on y0 (bottom), centred on x,z
  box(mat, x, y0, z, w, h, d, rot = 0, tint, rx = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    const [su, sv] = TEX_SCALE[mat] || [2, 2];
    const uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * dims[f][0] / su, uv.getY(i) * dims[f][1] / sv);
    }
    g.translate(0, h / 2, 0);
    return this.add(mat, g, x, y0, z, rot, tint, rx, rz);
  }

  // gable roof: ridge along local X (length w), spans local Z (depth d), from y0 up to y0+h
  gable(roofMat, wallMat, x, y0, z, w, d, h, rot = 0, over = 0.5, tint, wallTint) {
    const L = w / 2 + over, s = d / 2 + over;
    const [su, sv] = TEX_SCALE[roofMat] || [3, 3];
    const sl = Math.hypot(s, h);
    const pos = [], uv = [];
    const quad = (a, b, c, dd, ua, ub, uc, ud) => { pos.push(...a, ...b, ...c, ...a, ...c, ...dd); uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
    const y = -over * h / s; // eaves drop below the wall top slightly
    quad([-L, y, s], [L, y, s], [L, h, 0], [-L, h, 0], [0, 0], [2 * L / su, 0], [2 * L / su, sl / sv], [0, sl / sv]);
    quad([L, y, -s], [-L, y, -s], [-L, h, 0], [L, h, 0], [0, 0], [2 * L / su, 0], [2 * L / su, sl / sv], [0, sl / sv]);
    const roof = fromTris(pos, uv);
    this.add(roofMat, roof, x, y0, z, rot, tint);
    // gable ends
    const gp = [], gu = [];
    const [wu, wv] = TEX_SCALE[wallMat] || [3, 3];
    const hd = d / 2;
    const yh = h * (1 - hd / s);
    for (const sx of [-1, 1]) {
      const X = sx * (w / 2);
      const tri = (a, b, c) => {
        const ord = sx > 0 ? [a, c, b] : [a, b, c];
        for (const p of ord) { gp.push(X, p[1], p[0]); gu.push(p[0] / wu, p[1] / wv); }
      };
      tri([-hd, 0], [hd, 0], [hd, yh]);
      tri([-hd, 0], [hd, yh], [0, h]);
      tri([-hd, 0], [0, h], [-hd, yh]);
    }
    this.add(wallMat, fromTris(gp, gu), x, y0, z, rot, wallTint);
  }

  // pyramid / hipped roof over w x d
  pyramid(mat, x, y0, z, w, d, h, rot = 0, over = 0.4, tint) {
    const a = w / 2 + over, b = d / 2 + over;
    const [su, sv] = TEX_SCALE[mat] || [3, 3];
    const pos = [], uv = [];
    const apex = [0, h, 0];
    const corners = [[-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b]];
    for (let i = 0; i < 4; i++) {
      const p = corners[i], q = corners[(i + 1) % 4];
      const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
      pos.push(...p, ...q, ...apex);
      uv.push(0, 0, len / su, 0, len / su / 2, Math.hypot(h, Math.min(a, b)) / sv);
    }
    return this.add(mat, fromTris(pos, uv), x, y0, z, rot, tint);
  }

  cyl(mat, x, y0, z, rTop, rBot, h, seg = 12, rot = 0, tint, open = false) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open);
    const [su, sv] = TEX_SCALE[mat] || [2, 2];
    const uv = g.attributes.uv;
    const circ = Math.PI * 2 * Math.max(rTop, rBot);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ / su, uv.getY(i) * h / sv);
    g.translate(0, h / 2, 0);
    return this.add(mat, g, x, y0, z, rot, tint);
  }

  cone(mat, x, y0, z, r, h, seg = 12, tint) {
    const g = new THREE.ConeGeometry(r, h, seg, 1, true);
    const [su, sv] = TEX_SCALE[mat] || [2, 2];
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r / su, uv.getY(i) * Math.hypot(r, h) / sv);
    g.translate(0, h / 2, 0);
    return this.add(mat, g, x, y0, z, 0, tint);
  }

  // a beam between two points (square section)
  beam(mat, ax, ay, az, bx, by, bz, t = 0.2, tint) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    const g = new THREE.BoxGeometry(t, len, t);
    g.translate(0, len / 2, 0);
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.applyQuaternion(q);
    return this.add(mat, g, ax, ay, az, 0, tint);
  }

  rock(mat, x, y, z, r, seed = 1, tint, sy = 0.8) {
    const g = new THREE.DodecahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const h = Math.sin(vx * 3.1 + seed) * Math.cos(vz * 2.7 - seed) * 0.5 + Math.sin(vy * 4.3 + seed * 2) * 0.3;
      const k = 1 + h * 0.25;
      p.setXYZ(i, vx * k, vy * k * sy, vz * k);
    }
    g.computeVertexNormals();
    return this.add(mat, g, x, y, z, seed, tint);
  }

  // ---- colliders ----
  solid(x, z, w, d, rot, y0, y1, tag) { if (this.collision) return this.collision.addBox(x, z, w / 2, d / 2, rot, y0, y1, tag); }
  post(x, z, r, y0, y1) { if (this.collision) return this.collision.addCircle(x, z, r, y0, y1); }

  light(x, y, z, color = 0xffa040, intensity = 1, range = 16, flicker = true) {
    this.lights.push({ x, y, z, color, intensity, range, flicker });
    this.glows.push({ x, y, z, s: flicker ? 1.2 : 0.8 });
  }

  build(materials, name = 'structure') {
    const group = new THREE.Group();
    group.name = name;
    for (const [mat, list] of this.parts) {
      const valid = list.filter((g) => g.attributes.position.count > 0);
      if (!valid.length) continue;
      for (const g of valid) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      const merged = mergeGeometries(valid, false);
      if (!merged) { console.warn('merge failed', mat); continue; }
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, materials[mat]);
      mesh.castShadow = mat !== 'window' && mat !== 'fire' && mat !== 'pane';
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      for (const g of valid) g.dispose();
    }
    this.parts.clear();
    return group;
  }
}

// local->world helper for placing parts relative to a building origin
export function frame(x, y, z, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    x, y, z, rot,
    // local (lx, lz) -> world
    p(lx, lz) { return [x + lx * c + lz * s, z - lx * s + lz * c]; },
  };
}
