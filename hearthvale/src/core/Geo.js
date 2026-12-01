// Tiny low-poly modelling kit. Shapes are added with a colour; each face gets a slight random tint so the
// flat-shaded result looks hand-painted. Everything ends up in one non-indexed geometry with vertex colours,
// so the whole game can share a single material.
import * as THREE from 'three';
import { hash2 } from './math.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const cache = new Map();
function prim(key, make) { let g = cache.get(key); if (!g) { g = make(); g = g.index ? g.toNonIndexed() : g; cache.set(key, g); } return g; }

export class Geo {
  constructor(seed = 1) { this.pos = []; this.col = []; this.seed = seed; this.n = 0; }

  add(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, color = [1, 1, 1], vary = 0.08, jitter = 0 } = {}) {
    _e.set(rx, ry, rz);
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz));
    const p = g.attributes.position.array;
    const e = _m.elements;
    for (let i = 0; i < p.length; i += 9) {
      const f = 1 + (hash2(this.n++, this.seed, 77) - 0.5) * 2 * vary;
      for (let k = 0; k < 9; k += 3) {
        const px = p[i + k], py = p[i + k + 1], pz = p[i + k + 2];
        let wx = e[0] * px + e[4] * py + e[8] * pz + e[12];
        let wy = e[1] * px + e[5] * py + e[9] * pz + e[13];
        let wz = e[2] * px + e[6] * py + e[10] * pz + e[14];
        if (jitter) {
          const hx = Math.round(px * 100), hy = Math.round(py * 100), hz = Math.round(pz * 100);
          wx += (hash2(hx + hz * 7, hy, this.seed) - 0.5) * jitter;
          wy += (hash2(hy + hx * 3, hz, this.seed + 1) - 0.5) * jitter;
          wz += (hash2(hz + hy * 5, hx, this.seed + 2) - 0.5) * jitter;
        }
        this.pos.push(wx, wy, wz);
        this.col.push(color[0] * f, color[1] * f, color[2] * f);
      }
    }
    return this;
  }

  box(w, h, d, o = {}) { return this.add(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), { ...o, sx: w * (o.sx || 1), sy: h * (o.sy || 1), sz: d * (o.sz || 1) }); }
  // box sitting on y (bottom at o.y)
  block(w, h, d, o = {}) { return this.box(w, h, d, { ...o, y: (o.y || 0) + h / 2 }); }
  cyl(rt, rb, h, seg, o = {}) { return this.add(prim(`cyl${rt}_${rb}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, 1, seg)), { ...o, sy: h * (o.sy || 1) }); }
  cone(r, h, seg, o = {}) { return this.add(prim(`cone${seg}`, () => new THREE.ConeGeometry(1, 1, seg)), { ...o, sx: r * (o.sx || 1), sy: h * (o.sy || 1), sz: r * (o.sz || 1) }); }
  ico(r, o = {}, detail = 0) { return this.add(prim(`ico${detail}`, () => new THREE.IcosahedronGeometry(1, detail)), { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }
  dodec(r, o = {}) { return this.add(prim('dodec', () => new THREE.DodecahedronGeometry(1, 0)), { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }
  torus(r, tube, o = {}, seg = 12) { return this.add(prim(`tor${r}_${tube}_${seg}`, () => new THREE.TorusGeometry(r, tube, 5, seg)), o); }
  sphere(r, o = {}) { return this.add(prim('sph', () => new THREE.SphereGeometry(1, 7, 5)), { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }
  // a raw triangle list in local coordinates
  tris(arr, o = {}) {
    const key = 'tri' + arr.join(',');
    return this.add(prim(key, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); return g; }), o);
  }
  // a prism from a 2D outline (x,y pairs) extruded along z by depth, centred
  prism(outline, depth, o = {}) {
    const key = 'pr' + outline.join(',') + '_' + depth;
    return this.add(prim(key, () => {
      const s = new THREE.Shape();
      s.moveTo(outline[0], outline[1]);
      for (let i = 2; i < outline.length; i += 2) s.lineTo(outline[i], outline[i + 1]);
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
      g.translate(0, 0, -depth / 2);
      return g;
    }), o);
  }

  get count() { return this.pos.length / 3; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

export const C = {
  bark: [0.36, 0.25, 0.16], darkBark: [0.26, 0.19, 0.13], leaf: [0.27, 0.47, 0.16], leaf2: [0.33, 0.52, 0.18], pine: [0.15, 0.33, 0.2],
  birch: [0.86, 0.85, 0.79], birchLeaf: [0.5, 0.63, 0.22], rock: [0.5, 0.49, 0.47], rockDark: [0.38, 0.37, 0.36],
  wood: [0.62, 0.45, 0.27], plank: [0.7, 0.53, 0.33], darkWood: [0.38, 0.26, 0.16], iron: [0.42, 0.43, 0.46], steel: [0.72, 0.74, 0.78],
  red: [0.75, 0.15, 0.12], berry: [0.55, 0.1, 0.25], apple: [0.8, 0.18, 0.1], straw: [0.85, 0.72, 0.4], plaster: [0.9, 0.86, 0.76],
  thatch: [0.72, 0.58, 0.3], tile: [0.62, 0.3, 0.2], stone: [0.6, 0.58, 0.54], cloth: [0.75, 0.7, 0.6], white: [0.95, 0.94, 0.9],
  bread: [0.78, 0.55, 0.28], meat: [0.7, 0.3, 0.28], cooked: [0.5, 0.28, 0.15], fish: [0.6, 0.66, 0.72], gold: [0.95, 0.76, 0.25],
  carrot: [0.95, 0.5, 0.12], potato: [0.7, 0.56, 0.35], green: [0.3, 0.6, 0.2], wheat: [0.9, 0.78, 0.4], soil: [0.33, 0.23, 0.14],
  copper: [0.72, 0.42, 0.22], black: [0.12, 0.12, 0.13], fire: [1.0, 0.55, 0.15], water: [0.3, 0.5, 0.7], mush: [0.78, 0.2, 0.15],
};
