// Low-poly terrain: one coarse mesh for the whole world (seen in the distance) plus detailed 64 m chunks
// streamed in around the player. The far mesh sinks out of the way under the detailed chunks.
import * as THREE from 'three';
import { WORLD, HALF, GROUND_COLORS } from './World.js';
import { hash2 } from '../core/math.js';

const CH = 64;
const NEAR_R = 330;

export function groundColor(world, x, z, h, out) {
  const g = world.groundAt(x, z, h);
  const c = GROUND_COLORS[g] || GROUND_COLORS.grass;
  const v = 0.9 + hash2(Math.round(x * 0.5), Math.round(z * 0.5), 9) * 0.2;
  let r = c[0] * v, gg = c[1] * v, b = c[2] * v;
  if (g === 'grass' || g === 'forest') {
    // sun-bleached meadows and lush hollows
    const m = world.n3.noise(x / 260, z / 260);
    r += m * 0.05; gg += m * 0.03;
    if (h > 120) { const t = Math.min(1, (h - 120) / 80); r = r + (0.45 - r) * t * 0.6; gg = gg + (0.47 - gg) * t * 0.6; b = b + (0.36 - b) * t * 0.6; }
  }
  if (h < 0) { r *= 0.8; gg *= 0.85; b *= 0.9; }
  out[0] = r; out[1] = gg; out[2] = b;
  return g;
}

export class Terrain {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    this.chunks = new Map();
    this.queue = [];
    this.farMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 });
    this.uCam = { value: new THREE.Vector3() };
    this.farMat.onBeforeCompile = (sh) => {
      sh.uniforms.uCam = this.uCam;
      sh.vertexShader = 'uniform vec3 uCam;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float dd = distance(position.xz, uCam.xz);
        transformed.y -= 1.2 + 80.0 * (1.0 - smoothstep(${NEAR_R - 75}.0, ${NEAR_R - 45}.0, dd));`);
    };
    this.buildFar();
  }

  buildFar() {
    const S = 32, N = WORLD / S + 1;
    const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3);
    const c = [0, 0, 0];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALF + i * S, z = -HALF + j * S;
      const h = this.world.height(x, z);
      const o = (j * N + i) * 3;
      pos[o] = x; pos[o + 1] = h; pos[o + 2] = z;
      groundColor(this.world, x, z, h, c);
      col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2];
    }
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    let k = 0;
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
      const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
      idx[k++] = a; idx[k++] = cc; idx[k++] = b; idx[k++] = b; idx[k++] = cc; idx[k++] = d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    this.far = new THREE.Mesh(g, this.farMat);
    this.far.frustumCulled = false;
    this.scene.add(this.far);
  }

  buildChunk(cx, cz, segs) {
    const w = this.world;
    const step = CH / segs, N = segs + 1;
    const x0 = cx * CH, z0 = cz * CH;
    // grid + skirt ring
    const nv = N * N + 4 * N;
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    const c = [0, 0, 0];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + i * step, z = z0 + j * step;
      const h = w.height(x, z);
      const o = (j * N + i) * 3;
      pos[o] = x; pos[o + 1] = h; pos[o + 2] = z;
      groundColor(w, x, z, h, c);
      col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2];
    }
    const idx = [];
    for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
      const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
      // alternate the diagonal for a less regular look
      if ((i + j) & 1) idx.push(a, cc, b, b, cc, d); else idx.push(a, cc, d, a, d, b);
    }
    // skirts hide cracks between chunks of different detail
    const edges = [
      (k) => k, (k) => (N - 1) * N + k, (k) => k * N, (k) => k * N + N - 1,
    ];
    let v = N * N;
    edges.forEach((ef, e) => {
      const base = v;
      for (let k = 0; k < N; k++) {
        const src = ef(k) * 3, o = v * 3;
        pos[o] = pos[src]; pos[o + 1] = pos[src + 1] - 6; pos[o + 2] = pos[src + 2];
        col[o] = col[src]; col[o + 1] = col[src + 1]; col[o + 2] = col[src + 2];
        v++;
      }
      for (let k = 0; k < N - 1; k++) {
        const a = ef(k), b = ef(k + 1), sa = base + k, sb = base + k + 1;
        if (e === 0 || e === 3) idx.push(a, b, sa, b, sb, sa); else idx.push(a, sa, b, b, sa, sb);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  // keep detailed chunks around the camera
  update(cam, budget = 2) {
    this.uCam.value.copy(cam);
    const ci = Math.floor(cam.x / CH), cj = Math.floor(cam.z / CH);
    const R = Math.ceil(NEAR_R / CH);
    const want = new Map();
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      const mx = (i + 0.5) * CH, mz = (j + 0.5) * CH;
      const d = Math.hypot(mx - cam.x, mz - cam.z);
      if (d > NEAR_R) continue;
      if (Math.abs(mx) > HALF || Math.abs(mz) > HALF) continue;
      want.set(`${i},${j}`, { i, j, d, segs: d < 150 ? 32 : 16 });
    }
    for (const [k, ch] of this.chunks) {
      const w = want.get(k);
      if (!w) { this.scene.remove(ch.mesh); ch.mesh.geometry.dispose(); this.chunks.delete(k); }
    }
    const todo = [];
    for (const [k, w] of want) {
      const ch = this.chunks.get(k);
      if (!ch || ch.segs !== w.segs) todo.push([k, w]);
    }
    todo.sort((a, b) => a[1].d - b[1].d);
    for (let n = 0; n < Math.min(budget, todo.length); n++) {
      const [k, w] = todo[n];
      const old = this.chunks.get(k);
      const geo = this.buildChunk(w.i, w.j, w.segs);
      if (old) { old.mesh.geometry.dispose(); old.mesh.geometry = geo; old.segs = w.segs; continue; }
      const mesh = new THREE.Mesh(geo, this.mat);
      mesh.receiveShadow = true;
      mesh.userData.terrain = true;
      this.scene.add(mesh);
      this.chunks.set(k, { mesh, segs: w.segs });
    }
    return todo.length;
  }

  // repaint the chunk containing (x,z) (after tilling, building on it, ...)
  refresh(x, z) {
    const k = `${Math.floor(x / CH)},${Math.floor(z / CH)}`;
    const ch = this.chunks.get(k);
    if (ch) ch.segs = -1;
  }

  // ray against the analytic height field
  raycast(origin, dir, maxDist) {
    const w = this.world;
    let prev = 0, step = 0.25;
    for (let t = step; t <= maxDist; t += step) {
      const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
      if (y <= w.height(x, z)) {
        // refine
        let lo = prev, hi = t;
        for (let k = 0; k < 8; k++) {
          const m = (lo + hi) / 2;
          if (origin.y + dir.y * m <= w.height(origin.x + dir.x * m, origin.z + dir.z * m)) hi = m; else lo = m;
        }
        return hi;
      }
      prev = t;
      if (t > 8) step = 0.5;
    }
    return null;
  }
}
