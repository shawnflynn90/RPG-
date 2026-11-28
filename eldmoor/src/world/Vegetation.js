// Forests, scattered trees, bushes and rocks. Placement is computed once for the whole world;
// rendering uses instanced meshes rebuilt around the player in two tiers (detailed near, simple far).
import * as THREE from 'three';
import { prep, jitter, shadeY, merge } from '../core/geo.js';
import { RNG, hash2, clamp, smoothstep, mulberry32 } from '../core/math.js';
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

// ---------- tree models: bark trunks and branches + alpha-tested foliage cards ----------
const PATCH_UV = 0.03; // opaque corner of every foliage texture

function barkCyl(r0, r1, h, seg, x = 0, y = 0, z = 0, rx = 0, rz = 0, tint = 0x9a8a7a, bend = 0) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 4, true);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const yy = p.getY(i) + h / 2;
    p.setX(i, p.getX(i) + Math.sin(yy * 0.7) * bend * (yy / h));
    p.setY(i, yy);
    uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(r0 * 8)), (yy / 1.6));
  }
  g.computeVertexNormals();
  const gg = prep(g, tint, { keepUv: true });
  if (rx) gg.rotateX(rx);
  if (rz) gg.rotateZ(rz);
  gg.translate(x, y, z);
  shadeY(gg, y, y + h, 0.75, 1.05);
  return gg;
}

// a foliage card centred at c, facing a random direction, shaded from the crown centre
function card(rnd, cx, cy, cz, size, crown, tint, aspect = 1, droop = 0) {
  const g = new THREE.PlaneGeometry(size, size * aspect, 1, 1);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.08 + uv.getX(i) * 0.92, 0.08 + uv.getY(i) * 0.92);
  g.rotateX(-Math.PI / 2 + (rnd() - 0.5) * 1.6 + droop);
  g.rotateY(rnd() * Math.PI * 2);
  g.rotateZ((rnd() - 0.5) * 0.8);
  g.translate(cx, cy, cz);
  const out = prep(g, tint, { keepUv: true });
  // normals point away from the crown centre for soft, volumetric lighting
  const p = out.attributes.position, n = out.attributes.normal, c = out.attributes.color;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) - crown[0], y = (p.getY(i) - crown[1]) * 1.3, z = p.getZ(i) - crown[2];
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
    const shell = Math.min(1, l / crown[3]);
    const k = 0.55 + 0.5 * shell + 0.1 * (y / l);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return out;
}

function innerBlob(r, x, y, z, tint, sy = 0.85, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.scale(1, sy, 1);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, PATCH_UV, PATCH_UV);
  g.translate(x, y, z);
  const out = prep(g, tint, { keepUv: true });
  sphereNormals(out, x, y, z);
  shadeY(out, y - r, y + r, 0.5, 0.95);
  return out;
}

function crownCards(rnd, n, cx, cy, cz, rx, ry, rz, size, tint, shellBias = 0.6) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1);
    const rr = Math.pow(rnd(), 1 - shellBias);
    const x = cx + Math.sin(v) * Math.cos(u) * rx * rr, y = cy + Math.cos(v) * ry * rr, z = cz + Math.sin(v) * Math.sin(u) * rz * rr;
    list.push(card(rnd, x, y, z, size * (0.8 + rnd() * 0.45), [cx, cy, cz, Math.max(rx, ry)], tint));
  }
  return list;
}

function oakModel(seed, far = false) {
  const rnd = mulberry32(seed);
  const wood = [barkCyl(0.42, 0.26, 4.2, far ? 6 : 10, 0, 0, 0, 0, 0, 0x8a7a6a, 0.15)];
  if (!far) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd();
      const g = barkCyl(0.18, 0.06, 3.2 + rnd(), 6, 0, 0, 0, 0, 0.75 + rnd() * 0.35, 0x8a7a6a);
      g.rotateY(a); g.translate(0, 3.0 + rnd() * 1.2, 0);
      wood.push(g);
    }
  }
  const leaves = [];
  leaves.push(...crownCards(rnd, far ? 22 : 120, 0, 6.0, 0, 3.4, 2.7, 3.4, far ? 3.6 : 2.5, 0xffffff, 0.45));
  leaves.push(...crownCards(rnd, far ? 6 : 30, 1.6, 5.2, 0.6, 1.8, 1.5, 1.8, far ? 3.0 : 2.2, 0xffffff, 0.3));
  return { wood: merge(wood), leaves: merge(leaves) };
}

function birchModel(seed, far = false) {
  const rnd = mulberry32(seed);
  const wood = [barkCyl(0.18, 0.08, 8.5, far ? 5 : 8, 0, 0, 0, 0, 0, 0xf4f0e8, 0.25)];
  if (!far) for (let i = 0; i < 4; i++) { const g = barkCyl(0.07, 0.03, 2.2, 5, 0, 0, 0, 0, 0.9, 0xe8e4dc); g.rotateY(i * 1.7); g.translate(0, 4 + i * 0.8, 0); wood.push(g); }
  const leaves = [];
  leaves.push(...crownCards(rnd, far ? 14 : 70, 0, 6.4, 0, 1.9, 2.7, 1.9, far ? 2.6 : 1.8, 0xffffff, 0.4));
  return { wood: merge(wood), leaves: merge(leaves) };
}

function pineModel(seed, far = false) {
  const rnd = mulberry32(seed);
  const H = 12;
  const wood = [barkCyl(0.34, 0.07, H, far ? 5 : 9, 0, 0, 0, 0, 0, 0x8a7060)];
  // dark inner cone
  const cone = new THREE.ConeGeometry(2.4, H - 2.2, far ? 6 : 10, 1, true);
  const cuv = cone.attributes.uv;
  for (let i = 0; i < cuv.count; i++) cuv.setXY(i, PATCH_UV, PATCH_UV);
  cone.translate(0, 2.2 + (H - 2.2) / 2, 0);
  const coneP = prep(cone, 0x6a8a6a, { keepUv: true });
  shadeY(coneP, 2.2, H, 0.5, 0.95);
  void coneP;
  const leaves = [];
  // whorls of drooping branch cards
  const whorls = far ? 6 : 14;
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1);
    const y = 2.0 + t * (H - 2.8);
    const len = 3.6 * (1 - t * 0.85) + 0.5;
    const n = far ? 5 : 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + w * 0.7 + rnd() * 0.4;
      const g = new THREE.PlaneGeometry(len * 0.95, len * 1.1, 1, 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.08 + uv.getX(i) * 0.92, 0.08 + uv.getY(i) * 0.92);
      // droop: bend the outer end down
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const yy = p.getY(i) + len / 2; p.setY(i, yy); p.setZ(i, -yy * yy * 0.06); }
      g.rotateX(-Math.PI / 2 + 0.35 + rnd() * 0.2);
      g.rotateY(a);
      g.translate(0, y, 0);
      const out = prep(g, 0xffffff, { keepUv: true });
      const pp = out.attributes.position, nn = out.attributes.normal, cc = out.attributes.color;
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i), z = pp.getZ(i), yy = pp.getY(i) - y + 0.8;
        const l = Math.hypot(x, yy, z) || 1;
        nn.setXYZ(i, x / l, yy / l, z / l);
        const k2 = 0.85 + 0.4 * Math.min(1, Math.hypot(x, z) / 3) + t * 0.12;
        cc.setXYZ(i, k2, k2, k2);
      }
      leaves.push(out);
    }
  }
  return { wood: merge(wood), leaves: merge(leaves) };
}

function deadModel() {
  const c = 0x8a8078;
  return { wood: merge([
    barkCyl(0.3, 0.1, 6.5, 7, 0, 0, 0, 0, 0, c, 0.3),
    barkCyl(0.12, 0.03, 2.6, 5, 0, 3.2, 0, 0, 0.9, c),
    barkCyl(0.1, 0.03, 2.2, 5, 0, 4.0, 0, -0.8, -0.3, c),
    barkCyl(0.09, 0.03, 1.8, 5, 0, 4.8, 0, 0.6, 0.5, c),
  ]) };
}

function bushModel(seed) {
  const rnd = mulberry32(seed);
  const leaves = [];
  leaves.push(...crownCards(rnd, 30, 0.1, 0.7, 0, 1.1, 0.6, 1.0, 1.2, 0xffffff, 0.3));
  return { leaves: merge(leaves) };
}

function fernModel() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.PlaneGeometry(0.5, 1.2, 1, 3);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k) + 0.6; p.setZ(k, -y * y * 0.35); p.setY(k, y); }
    g.rotateX(-0.55);
    g.rotateY((i / 7) * Math.PI * 2);
    const o = prep(g, 0xffffff, { keepUv: true });
    shadeY(o, 0, 0.8, 0.6, 1.1);
    parts.push(o);
  }
  const m = merge(parts);
  m.computeVertexNormals();
  return { leaves: m };
}

function rockModel(seed) {
  const g = new THREE.DodecahedronGeometry(1, 2);
  const p = g.attributes.position;
  const rnd = mulberry32(seed);
  const bumps = Array.from({ length: 6 }, () => [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 0.25]);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let k = 1;
    for (const [bx, by, bz, a] of bumps) k += a * Math.max(0, x * bx + y * by + z * bz) ** 2;
    k += Math.sin(x * 5 + seed) * Math.sin(z * 4.3) * 0.05;
    p.setXYZ(i, x * k * 1.2, y * k * 0.72, z * k);
  }
  g.computeVertexNormals();
  const out = prep(g, 0xc8c2b8, { keepUv: true });
  const uv = out.attributes.uv, pp = out.attributes.position, nn = out.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i));
    if (ay > ax && ay > Math.abs(nn.getZ(i))) uv.setXY(i, pp.getX(i) * 0.4, pp.getZ(i) * 0.4);
    else if (ax > Math.abs(nn.getZ(i))) uv.setXY(i, pp.getZ(i) * 0.4, pp.getY(i) * 0.4);
    else uv.setXY(i, pp.getX(i) * 0.4, pp.getY(i) * 0.4);
  }
  out.translate(0, 0.2, 0);
  shadeY(out, -0.6, 0.9, 0.55, 1.1);
  return { rock: out };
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
  constructor(world, scene, collision, timeUniform, textures) {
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

    const mk = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...o });
    this.time = timeUniform;
    const T = textures;
    const leafMat = (map, strength) => windify(mk({ map, alphaTest: 0.42, side: THREE.DoubleSide, alphaToCoverage: true, roughness: 0.82 }), strength, this.time);
    const barkMat = (strength) => windify(mk({ map: T.bark, normalMap: T.barkN, roughness: 0.95 }), strength, this.time);
    const bark = barkMat(1), barkFar = barkMat(0.6);
    const rock = mk({ map: T.rock, normalMap: T.rockN, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.95 });
    const L = {
      oak: leafMat(T.foliage.oak, 1), oakF: leafMat(T.foliage.oak, 0.6),
      birch: leafMat(T.foliage.birch, 1.2), birchF: leafMat(T.foliage.birch, 0.6),
      pine: leafMat(T.foliage.needles, 0.8), pineF: leafMat(T.foliage.needles, 0.5),
      bush: leafMat(T.foliage.bush, 1), fern: leafMat(T.foliage.fern, 2.5),
    };
    const pn = pineModel(11), pf = pineModel(12, true), on = oakModel(21), of = oakModel(22, true), bn = birchModel(31), bf = birchModel(32, true), dd = deadModel();
    this.models = {
      pine: { near: pn, far: pf, mats: { wood: bark, leaves: L.pine }, matsFar: { wood: barkFar, leaves: L.pineF } },
      oak: { near: on, far: of, mats: { wood: bark, leaves: L.oak }, matsFar: { wood: barkFar, leaves: L.oakF } },
      birch: { near: bn, far: bf, mats: { wood: bark, leaves: L.birch }, matsFar: { wood: barkFar, leaves: L.birchF } },
      dead: { near: dd, far: dd, mats: { wood: bark }, matsFar: { wood: barkFar } },
      bush: { near: bushModel(41), mats: { leaves: L.bush }, nearOnly: 260 },
      fern: { near: fernModel(), mats: { leaves: L.fern }, nearOnly: 70, noShadow: true },
      rock: { near: rockModel(5), far: rockModel(5), mats: { rock }, matsFar: { rock }, farMax: 700 },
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
        if (w.roadDist(jx, jz) < 7 || w.trailDist(jx, jz) < 3 || w.splatAt(jx, jz, 2) > 0.05 || w.splatAt(jx, jz, 1) > 0.5) continue;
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
        if (w.roadDist(jx, jz) < 5 || w.trailDist(jx, jz) < 1.6 || w.splatAt(jx, jz, 2) > 0.05) continue;
        if (type !== 'rock' && (sl > 0.7 || h > w.snowLine(jx, jz))) continue;
        if (excluded(jx, jz, 1)) continue;
        const sc = type === 'rock' ? 0.35 + Math.pow(hash2(x, z, 14), 3) * 3.2 : 0.7 + hash2(x, z, 14) * 0.7;
        if (type === 'rock' && (w.trailDist(jx, jz) < 2.2 + sc * 1.3 || w.roadDist(jx, jz) < 4 + sc * 1.3)) continue;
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
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc3 = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), col = new THREE.Color();
    for (const t of TYPES) {
      const md = this.models[t];
      for (const tier of ['n', 'f']) {
        if (tier === 'f' && md.nearOnly) continue;
        const list = lists[t + tier];
        const count = list.length / 2;
        const parts = tier === 'n' ? md.near : md.far;
        const mats = tier === 'n' ? md.mats : md.matsFar;
        let first = null;
        for (const part of Object.keys(parts)) {
          const mesh = this.ensureMesh(t + tier + part, parts[part], mats[part], count, tier === 'n' && !md.noShadow);
          if (!first) {
            for (let n = 0; n < count; n++) {
              const k = list[n * 2], a = list[n * 2 + 1];
              const sc = a[k + 4];
              p.set(a[k], a[k + 1] - (t === 'rock' ? sc * 0.25 : 0.15), a[k + 2]);
              e.set(t === 'rock' ? (a[k + 5] - 0.5) * 0.6 : 0, a[k + 3], t === 'dead' ? (a[k + 5] - 0.5) * 0.15 : 0);
              q.setFromEuler(e);
              const sy = t === 'rock' ? sc * (0.7 + a[k + 5] * 0.6) : sc * (0.9 + a[k + 5] * 0.25);
              sc3.set(sc, sy, sc);
              m4.compose(p, q, sc3);
              mesh.setMatrixAt(n, m4);
              const v = a[k + 5];
              if (t === 'rock') col.setRGB(0.8 + v * 0.3, 0.8 + v * 0.27, 0.8 + v * 0.22);
              else if (t === 'oak' || t === 'birch' || t === 'bush') col.setRGB(0.85 + v * 0.35, 0.9 + v * 0.2, 0.82 + v * 0.1);
              else col.setRGB(0.88 + v * 0.2, 0.92 + v * 0.16, 0.9 + v * 0.14);
              mesh.setColorAt(n, col);
            }
            first = mesh;
          } else {
            mesh.instanceMatrix.array.set(first.instanceMatrix.array.subarray(0, count * 16));
            mesh.instanceColor.array.set(first.instanceColor.array.subarray(0, count * 3));
          }
          mesh.count = count;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    }
  }
}
