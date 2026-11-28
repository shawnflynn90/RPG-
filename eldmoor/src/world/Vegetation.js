// Forests, scattered trees, bushes and rocks. Placement is computed once for the whole world;
// rendering uses instanced meshes rebuilt around the player in two tiers (detailed near, simple far).
import * as THREE from 'three';
import { prep, jitter, shadeY, merge } from '../core/geo.js';
import { RNG, hash2, clamp, smoothstep } from '../core/math.js';
import { HALF, WORLD_SIZE } from './worldData.js';

const VCHUNK = 256;
const VCN = WORLD_SIZE / VCHUNK;

function sphereNormals(geo, cx, cy, cz, blend = 0.75) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) - cx, y = p.getY(i) - cy, z = p.getZ(i) - cz;
    const l = Math.hypot(x, y, z) || 1;
    x = x / l * blend + n.getX(i) * (1 - blend); y = y / l * blend + n.getY(i) * (1 - blend); z = z / l * blend + n.getZ(i) * (1 - blend);
    const l2 = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l2, y / l2, z / l2);
  }
  return geo;
}

function blob(r, x, y, z, color, seed, detail = 1, sy = 0.85) {
  const g = prep(new THREE.IcosahedronGeometry(r, detail), color);
  g.scale(1, sy, 1);
  jitter(g, r * 0.35, seed);
  g.translate(x, y, z);
  sphereNormals(g, x, y, z);
  shadeY(g, y - r, y + r, 0.62, 1.12);
  return g;
}

function trunk(r0, r1, h, color, seg = 7, y = 0, x = 0, z = 0, tiltX = 0, tiltZ = 0) {
  const g = prep(new THREE.CylinderGeometry(r1, r0, h, seg, 2), color);
  g.translate(0, h / 2, 0);
  if (tiltX) g.rotateX(tiltX);
  if (tiltZ) g.rotateZ(tiltZ);
  g.translate(x, y, z);
  return g;
}

function cone(r, h, y, color, seg, seed, jit = 0.25) {
  const g = prep(new THREE.ConeGeometry(r, h, seg, 2), color);
  jitter(g, r * jit, seed, h * 0.08);
  g.translate(0, y + h / 2, 0);
  shadeY(g, y, y + h, 0.55, 1.1);
  return g;
}

// ---------- tree models ----------
function pineNear() {
  const parts = [trunk(0.32, 0.12, 5, 0x4a3524, 7)];
  const layers = 5;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const r = 2.6 - t * 1.9, h = 3.2 - t * 0.9, y = 1.8 + t * 6.4;
    parts.push(cone(r, h, y, i % 2 ? 0x24452b : 0x2a4f30, 10, 11 + i, 0.3));
  }
  return merge(parts);
}
function pineFar() {
  return merge([trunk(0.3, 0.2, 2, 0x4a3524, 4), cone(2.4, 8.4, 1.6, 0x27482d, 6, 3, 0.1)]);
}
function oakNear() {
  const parts = [trunk(0.42, 0.26, 3.6, 0x4b3a2a, 8)];
  parts.push(trunk(0.18, 0.1, 2.4, 0x4b3a2a, 5, 3.0, 0, 0, 0, 0.7));
  parts.push(trunk(0.18, 0.1, 2.4, 0x4b3a2a, 5, 3.0, 0, 0, 0.6, -0.5));
  const greens = [0x3c6a2c, 0x467a32, 0x35602a, 0x4c7f36];
  const blobs = [[0, 5.6, 0, 2.6], [1.7, 5.0, 0.6, 1.9], [-1.5, 5.1, -0.8, 2.0], [0.4, 6.6, -1.2, 1.7], [-0.6, 4.6, 1.6, 1.7], [0.9, 6.9, 1.0, 1.5]];
  blobs.forEach(([x, y, z, r], i) => parts.push(blob(r, x, y, z, greens[i % 4], 40 + i)));
  return merge(parts);
}
function oakFar() {
  return merge([trunk(0.4, 0.3, 3.6, 0x4b3a2a, 4), blob(3.2, 0, 5.6, 0, 0x3f6e2e, 7, 0, 0.8)]);
}
function birchNear() {
  const parts = [trunk(0.17, 0.08, 7.5, 0xd8d4c8, 6)];
  // dark bark marks
  for (let i = 0; i < 5; i++) parts.push(trunk(0.17, 0.165, 0.18, 0x2a2622, 6, 0.8 + i * 1.3));
  const cols = [0x7f9a3a, 0x8aa63e, 0x6f8e34];
  const b = [[0, 6.4, 0, 1.6], [0.7, 5.3, 0.4, 1.2], [-0.6, 5.6, -0.4, 1.3], [0.1, 7.6, 0.1, 1.1], [-0.3, 4.6, 0.6, 1.0]];
  b.forEach(([x, y, z, r], i) => parts.push(blob(r, x, y, z, cols[i % 3], 60 + i, 1, 1.25)));
  return merge(parts);
}
function birchFar() {
  return merge([trunk(0.15, 0.1, 4, 0xd8d4c8, 4), blob(1.9, 0, 6, 0, 0x7c983a, 9, 0, 1.3)]);
}
function deadNear() {
  const c = 0x5a5048;
  return merge([
    trunk(0.3, 0.12, 6, c, 6),
    trunk(0.12, 0.04, 2.6, c, 4, 3.2, 0, 0, 0, 0.9),
    trunk(0.1, 0.03, 2.2, c, 4, 4.0, 0, 0, -0.8, -0.3),
    trunk(0.09, 0.03, 1.8, c, 4, 4.8, 0, 0, 0.6, 0.5),
  ]);
}
function bushModel() {
  return merge([
    blob(0.9, 0, 0.55, 0, 0x34572a, 80), blob(0.7, 0.6, 0.45, 0.3, 0x3d6430, 81), blob(0.65, -0.5, 0.4, -0.3, 0x2f4f26, 82),
  ]);
}
function fernModel() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const g = prep(new THREE.PlaneGeometry(0.28, 1.1, 1, 3), 0x3f6a2a);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k) + 0.55; p.setZ(k, -y * y * 0.35); p.setY(k, y); }
    g.rotateX(-0.6);
    g.rotateY((i / 7) * Math.PI * 2);
    shadeY(g, 0, 0.8, 0.6, 1.1);
    parts.push(g);
  }
  const m = merge(parts);
  m.computeVertexNormals();
  return m;
}
function rockModel(seed) {
  const g = prep(new THREE.DodecahedronGeometry(1, 1), 0x8a8478);
  jitter(g, 0.55, seed, 0.4);
  g.scale(1.2, 0.7, 1);
  g.translate(0, 0.25, 0);
  shadeY(g, -0.5, 0.9, 0.6, 1.08);
  return g;
}

// ---------- shader tweak: wind sway ----------
export function windify(mat, strength = 1, getTime) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = getTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
        ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        #endif
        float k = max(transformed.y - 1.2, 0.0) * 0.012 * ${strength.toFixed(2)};
        float ph = dot(ip.xz, vec2(0.07, 0.05));
        transformed.x += sin(uWindTime * 1.3 + ph) * k * (1.0 + 0.4 * sin(uWindTime * 3.1 + ph * 2.0)) * transformed.y * 0.5;
        transformed.z += cos(uWindTime * 1.1 + ph * 1.3) * k * 0.6 * transformed.y * 0.5;
      }`);
  };
  mat.customProgramCacheKey = () => 'wind' + strength;
  return mat;
}

const TYPES = ['pine', 'oak', 'birch', 'dead', 'bush', 'fern', 'rock'];
const TREE_R = { pine: 0.35, oak: 0.45, birch: 0.2, dead: 0.3 };

export class Vegetation {
  constructor(world, scene, collision, timeUniform) {
    this.world = world;
    this.scene = scene;
    this.collision = collision;
    this.group = new THREE.Group();
    this.group.name = 'vegetation';
    scene.add(this.group);
    this.chunks = [];
    for (let i = 0; i < VCN * VCN; i++) this.chunks.push(Object.fromEntries(TYPES.map((t) => [t, []])));
    this.nearR = 170;
    this.farR = 1500;
    this.lastCenter = { x: 1e9, z: 1e9 };

    const mk = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, ...o });
    this.time = timeUniform;
    const foliage = windify(mk({}), 1, this.time);
    const foliageFar = windify(mk({}), 0.6, this.time);
    const stiff = mk({});
    const fern = windify(mk({ side: THREE.DoubleSide }), 2.5, this.time);
    const rock = mk({ roughness: 0.95 });
    this.models = {
      pine: { near: pineNear(), far: pineFar(), mat: foliage, matFar: foliageFar },
      oak: { near: oakNear(), far: oakFar(), mat: foliage, matFar: foliageFar },
      birch: { near: birchNear(), far: birchFar(), mat: foliage, matFar: foliageFar },
      dead: { near: deadNear(), far: deadNear(), mat: stiff, matFar: stiff },
      bush: { near: bushModel(), mat: foliage, nearOnly: 260 },
      fern: { near: fernModel(), mat: fern, nearOnly: 70, noShadow: true },
      rock: { near: rockModel(5), far: rockModel(5), mat: rock, matFar: rock, farMax: 700 },
    };
    this.meshes = {};
  }

  // ---------- placement ----------
  generate() {
    const w = this.world;
    const rng = new RNG(4242);
    // exclusion grid
    const EX = 64;
    const exGrid = new Map();
    for (const e of w.exclusions) {
      for (let i = Math.floor((e.x - e.r) / EX); i <= Math.floor((e.x + e.r) / EX); i++)
        for (let j = Math.floor((e.z - e.r) / EX); j <= Math.floor((e.z + e.r) / EX); j++) {
          const k = i * 1000 + j;
          if (!exGrid.has(k)) exGrid.set(k, []);
          exGrid.get(k).push(e);
        }
    }
    const excluded = (x, z, pad = 0) => {
      const a = exGrid.get(Math.floor(x / EX) * 1000 + Math.floor(z / EX));
      if (!a) return false;
      for (const e of a) if ((x - e.x) ** 2 + (z - e.z) ** 2 < (e.r + pad) ** 2) return true;
      return false;
    };
    const lake = w.lake;
    const push = (type, x, z, scale, extra = 0) => {
      const y = w.height(x, z);
      const ci = clamp(Math.floor((x + HALF) / VCHUNK), 0, VCN - 1), cj = clamp(Math.floor((z + HALF) / VCHUNK), 0, VCN - 1);
      const tint = hash2(Math.round(x * 10), Math.round(z * 10), 9);
      this.chunks[cj * VCN + ci][type].push(x, y, z, rng.float(0, Math.PI * 2), scale, tint + extra);
      if (TREE_R[type]) this.collision.addCircle(x, z, TREE_R[type] * scale, y - 1, y + 8 * scale, 'tree');
      if (type === 'rock' && scale > 1.1) this.collision.addCircle(x, z, scale * 0.95, y - 1, y + scale * 0.75, 'rock');
      this.total = (this.total || 0) + 1;
    };
    const ok = (x, z, h) => {
      if (h < w.waterLevel(x, z) + 0.6 || h < 1.5) return false;
      if (Math.hypot(x - lake.x, z - lake.z) < lake.r * 1.18 + 75 && h < lake.level + 1.2) return false;
      if (w.riverDist(x, z) < 5) return false;
      return true;
    };

    // trees
    const S = 7;
    for (let z = -HALF + 60; z < HALF - 60; z += S) {
      for (let x = -HALF + 60; x < HALF - 60; x += S) {
        const jx = x + (hash2(x, z, 1) - 0.5) * S * 0.9, jz = z + (hash2(x, z, 2) - 0.5) * S * 0.9;
        const f = w.splatAt(jx, jz, 3);
        const meadow = 0.012 + 0.03 * smoothstep(0.1, 0.5, w.n1.noise(jx * 0.003, jz * 0.003));
        const p = f > 0.05 ? Math.pow(f, 1.15) * 0.82 + meadow : meadow;
        if (hash2(x, z, 3) > p) continue;
        if (w.roadDist(jx, jz) < 7 || w.splatAt(jx, jz, 2) > 0.05 || w.splatAt(jx, jz, 1) > 0.5) continue;
        const h = w.height(jx, jz);
        if (!ok(jx, jz, h)) continue;
        const sl = w.slope(jx, jz);
        if (sl > 0.8) continue;
        const treeLine = w.snowLine(jx, jz) - 15;
        if (h > treeLine + 30) continue;
        if (excluded(jx, jz, 3)) continue;
        const r = hash2(x, z, 4);
        const north = smoothstep(-200, -1800, jz);
        const pPine = clamp(0.22 + (h - 70) / 260 + north * 0.45 + sl * 0.3 - smoothstep(600, 0, Math.hypot(jx - 1850, jz - 700)) * 0.2, 0.05, 0.97);
        let type;
        if (r < 0.025) type = 'dead';
        else if (r < 0.025 + pPine) type = 'pine';
        else type = hash2(x, z, 5) < 0.28 ? 'birch' : 'oak';
        if (h > treeLine) type = hash2(x, z, 8) < 0.5 ? 'dead' : 'pine';
        let sc = 0.75 + hash2(x, z, 6) * 0.65;
        if (h > treeLine - 40) sc *= 0.7;
        push(type, jx, jz, sc);
      }
    }
    // undergrowth and rocks
    const U = 6;
    for (let z = -HALF + 60; z < HALF - 60; z += U) {
      for (let x = -HALF + 60; x < HALF - 60; x += U) {
        const jx = x + (hash2(x, z, 11) - 0.5) * U, jz = z + (hash2(x, z, 12) - 0.5) * U;
        const r = hash2(x, z, 13);
        const f = w.splatAt(jx, jz, 3);
        const sl = w.slope(jx, jz);
        const h = w.height(jx, jz);
        const pRock = 0.008 + smoothstep(0.25, 0.9, sl) * 0.05 + smoothstep(150, 400, h) * 0.02;
        const pBush = 0.015 + f * 0.09;
        const pFern = f * 0.16;
        let type = null;
        if (r < pRock) type = 'rock';
        else if (r < pRock + pBush) type = 'bush';
        else if (r < pRock + pBush + pFern) type = 'fern';
        if (!type) continue;
        if (!ok(jx, jz, h) && type !== 'rock') continue;
        if (h < -0.5) continue;
        if (w.roadDist(jx, jz) < 5 || w.splatAt(jx, jz, 2) > 0.05) continue;
        if (type !== 'rock' && (sl > 0.7 || h > w.snowLine(jx, jz))) continue;
        if (excluded(jx, jz, 1)) continue;
        const sc = type === 'rock' ? 0.35 + Math.pow(hash2(x, z, 14), 3) * 3.2 : 0.7 + hash2(x, z, 14) * 0.7;
        push(type, jx, jz, sc);
      }
    }
    for (const c of this.chunks) for (const t of TYPES) c[t] = new Float32Array(c[t]);
    console.log('[veg] instances', this.total);
  }

  // ---------- rendering ----------
  setQuality(q) {
    this.nearR = [120, 170, 220][q];
    this.farR = [900, 1500, 2200][q];
    this.lastCenter.x = 1e9;
  }

  ensureMesh(key, geo, mat, count, shadow) {
    let m = this.meshes[key];
    if (!m || m.instanceMatrix.count < count) {
      if (m) { this.group.remove(m); m.dispose(); }
      const cap = Math.max(64, Math.ceil(count * 1.4));
      m = new THREE.InstancedMesh(geo, mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
      this.meshes[key] = m;
    }
    return m;
  }

  update(px, pz, force = false) {
    if (!force && Math.hypot(px - this.lastCenter.x, pz - this.lastCenter.z) < 35) return;
    this.lastCenter.x = px; this.lastCenter.z = pz;
    const near2 = this.nearR * this.nearR, far2 = this.farR * this.farR;
    const lists = {};
    for (const t of TYPES) { lists[t + 'n'] = []; lists[t + 'f'] = []; }
    const reach = Math.ceil(this.farR / VCHUNK) + 1;
    const ci = Math.floor((px + HALF) / VCHUNK), cj = Math.floor((pz + HALF) / VCHUNK);
    for (let j = Math.max(0, cj - reach); j <= Math.min(VCN - 1, cj + reach); j++) {
      for (let i = Math.max(0, ci - reach); i <= Math.min(VCN - 1, ci + reach); i++) {
        const ch = this.chunks[j * VCN + i];
        for (const t of TYPES) {
          const a = ch[t];
          const md = this.models[t];
          const nearLim = md.nearOnly ? Math.min(md.nearOnly * md.nearOnly, far2) : near2;
          const farLim = md.farMax ? md.farMax * md.farMax : far2;
          const ln = lists[t + 'n'], lf = lists[t + 'f'];
          for (let k = 0; k < a.length; k += 6) {
            const dx = a[k] - px, dz = a[k + 2] - pz;
            const d2 = dx * dx + dz * dz;
            if (d2 < nearLim) ln.push(k, a);
            else if (!md.nearOnly && d2 < farLim) lf.push(k, a);
          }
        }
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), col = new THREE.Color();
    for (const t of TYPES) {
      const md = this.models[t];
      for (const tier of ['n', 'f']) {
        const list = lists[t + tier];
        const count = list.length / 2;
        if (tier === 'f' && md.nearOnly) continue;
        const geo = tier === 'n' ? md.near : md.far;
        const mesh = this.ensureMesh(t + tier, geo, tier === 'n' ? md.mat : md.matFar, count, tier === 'n' && !md.noShadow);
        for (let n = 0; n < count; n++) {
          const k = list[n * 2], a = list[n * 2 + 1];
          const sc = a[k + 4];
          p.set(a[k], a[k + 1] - (t === 'rock' ? sc * 0.25 : 0.15), a[k + 2]);
          e.set(t === 'rock' ? (a[k + 5] - 0.5) * 0.6 : 0, a[k + 3], t === 'dead' ? (a[k + 5] - 0.5) * 0.15 : 0);
          q.setFromEuler(e);
          const sy = t === 'rock' ? sc * (0.7 + a[k + 5] * 0.6) : sc * (0.9 + a[k + 5] * 0.25);
          s.set(sc, sy, sc);
          m4.compose(p, q, s);
          mesh.setMatrixAt(n, m4);
          const v = a[k + 5];
          if (t === 'rock') col.setRGB(0.85 + v * 0.25, 0.85 + v * 0.22, 0.85 + v * 0.18);
          else if (t === 'oak' || t === 'birch' || t === 'bush') col.setRGB(0.82 + v * 0.38, 0.88 + v * 0.22, 0.8 + v * 0.1);
          else col.setRGB(0.85 + v * 0.2, 0.9 + v * 0.18, 0.88 + v * 0.15);
          mesh.setColorAt(n, col);
        }
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }
}
