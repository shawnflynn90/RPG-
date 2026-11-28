// Cave interiors: each cave is a carved tunnel-and-chamber network turned into a floor heightfield
// and a ceiling heightfield that meet at the walls. Lit by torches, glowing fungi and crystals.
import * as THREE from 'three';
import { RNG, Simplex, clamp, smoothstep } from '../core/math.js';
import { Builder } from './Builder.js';

const GS = 1.5;      // metres per cell
const GN = 110;      // cells per side

export class Cave {
  constructor(site, index, materials, rockTex) {
    this.site = site;
    this.name = site.name;
    this.origin = new THREE.Vector3(index * 400 - 1600, -1500, 1200);
    this.rng = new RNG(1000 + index * 77);
    this.noise = new Simplex(500 + index);
    this.mats = materials;
    this.rockTex = rockTex;
    this.lights = [];
    this.glows = [];
    this.interact = [];
    this.built = false;
  }

  build() {
    if (this.built) return;
    this.built = true;
    const r = this.rng;
    const open = new Uint8Array(GN * GN);
    const carve = (cx, cz, rad) => {
      for (let j = Math.floor(cz - rad); j <= Math.ceil(cz + rad); j++) for (let i = Math.floor(cx - rad); i <= Math.ceil(cx + rad); i++) {
        if (i < 2 || j < 2 || i >= GN - 2 || j >= GN - 2) continue;
        if ((i - cx) ** 2 + (j - cz) ** 2 <= rad * rad) open[j * GN + i] = 1;
      }
    };
    // walk from the entrance (south edge, centre) with momentum, opening chambers on the way
    let x = GN / 2, z = GN - 12, ang = -Math.PI / 2;
    this.entry = { i: x, j: GN - 10 };
    const chambers = [];
    // a wandering tunnel that heads, with plenty of meander, towards a goal; chambers open along the way
    const walk = (steps, startX, startZ, gx, gz) => {
      let px = startX, pz = startZ, a = Math.atan2(gz - pz, gx - px);
      for (let s = 0; s < steps; s++) {
        const want = Math.atan2(gz - pz, gx - px);
        a += Math.atan2(Math.sin(want - a), Math.cos(want - a)) * 0.12 + r.float(-0.45, 0.45);
        px = Math.max(8, Math.min(GN - 8, px + Math.cos(a)));
        pz = Math.max(8, Math.min(GN - 14, pz + Math.sin(a)));
        carve(px, pz, 1.7 + r.float(0, 1.2));
        if (s % 34 === 33 && r.chance(0.75)) { const cr = r.float(4.5, 8); carve(px, pz, cr); chambers.push({ i: px, j: pz, r: cr }); }
        if (Math.hypot(gx - px, gz - pz) < 2) break;
      }
      return { px, pz };
    };
    const main = walk(260, x, z, r.float(25, 85), r.float(12, 22));
    chambers.push({ i: main.px, j: main.pz, r: 8.5 });
    carve(main.px, main.pz, 8.5);
    this.deep = { i: main.px, j: main.pz };
    // side branches
    for (let k = 0; k < 3; k++) {
      const c = chambers[Math.floor(r.float(0, chambers.length - 1))] || chambers[0];
      walk(90, c.i, c.j, r.float(12, GN - 12), r.float(12, GN - 20));
    }
    carve(this.entry.i, this.entry.j, 2.6);
    // signed distance field (in metres) via a two pass chamfer
    const INF = 1e6;
    const dIn = new Float32Array(GN * GN), dOut = new Float32Array(GN * GN);
    for (let k = 0; k < GN * GN; k++) { dIn[k] = open[k] ? INF : 0; dOut[k] = open[k] ? 0 : INF; }
    const chamfer = (D) => {
      for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
        const k = j * GN + i; let v = D[k];
        if (i > 0) v = Math.min(v, D[k - 1] + 1);
        if (j > 0) { v = Math.min(v, D[k - GN] + 1); if (i > 0) v = Math.min(v, D[k - GN - 1] + 1.414); if (i < GN - 1) v = Math.min(v, D[k - GN + 1] + 1.414); }
        D[k] = v;
      }
      for (let j = GN - 1; j >= 0; j--) for (let i = GN - 1; i >= 0; i--) {
        const k = j * GN + i; let v = D[k];
        if (i < GN - 1) v = Math.min(v, D[k + 1] + 1);
        if (j < GN - 1) { v = Math.min(v, D[k + GN] + 1); if (i < GN - 1) v = Math.min(v, D[k + GN + 1] + 1.414); if (i > 0) v = Math.min(v, D[k + GN - 1] + 1.414); }
        D[k] = v;
      }
    };
    chamfer(dIn); chamfer(dOut);
    this.sd = new Float32Array(GN * GN);
    for (let k = 0; k < GN * GN; k++) this.sd[k] = (open[k] ? dIn[k] - 0.5 : -(dOut[k] - 0.5)) * GS;
    // smooth the SDF a little for rounder walls
    const tmp = new Float32Array(this.sd);
    for (let j = 1; j < GN - 1; j++) for (let i = 1; i < GN - 1; i++) {
      const k = j * GN + i;
      this.sd[k] = (tmp[k] * 4 + tmp[k - 1] + tmp[k + 1] + tmp[k - GN] + tmp[k + GN]) / 8;
    }
    this.floorH = new Float32Array(GN * GN);
    this.ceilH = new Float32Array(GN * GN);
    const n = this.noise;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const k = j * GN + i;
      const sd = this.sd[k];
      const wx = i * GS, wz = j * GS;
      const base = n.fbm(wx * 0.03, wz * 0.03, 3) * 1.6 + (GN - j) * GS * 0.035; // slopes down into the mountain
      let fl = base + 0.5 * Math.max(0, 1.6 - sd) + (sd < 0 ? -sd * 1.6 : 0) + n.noise(wx * 0.3, wz * 0.3) * 0.12;
      let ce = base + Math.min(2.9 + sd * 0.95, 13) + n.fbm(wx * 0.08 + 7, wz * 0.08, 3) * 1.6;
      if (ce < fl) ce = fl;
      this.floorH[k] = fl;
      this.ceilH[k] = ce;
    }
    this.group = new THREE.Group();
    this.group.name = `cave:${this.name}`;
    this.group.position.copy(this.origin);
    this.group.add(this.makeSurface(this.floorH, false));
    this.group.add(this.makeSurface(this.ceilH, true));
    this.decorate(chambers);
    this.group.visible = false;
  }

  makeSurface(H, ceiling) {
    const pos = new Float32Array(GN * GN * 3), col = new Float32Array(GN * GN * 3);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const k = j * GN + i;
      pos[k * 3] = i * GS; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = j * GS;
      const sd = this.sd[k];
      const wet = smoothstep(2, 0, Math.abs(sd)) * 0.15;
      const v = 0.55 + this.noise.noise(i * 0.2, j * 0.2) * 0.1 - wet;
      const moss = !ceiling && this.noise.noise(i * 0.08 + 3, j * 0.08) > 0.45 ? 1 : 0;
      col[k * 3] = v * (moss ? 0.8 : 1.05); col[k * 3 + 1] = v * (moss ? 1.05 : 1.0); col[k * 3 + 2] = v * (moss ? 0.75 : 0.95);
    }
    const idx = [];
    for (let j = 0; j < GN - 1; j++) for (let i = 0; i < GN - 1; i++) {
      const a = j * GN + i, b = a + 1, c = a + GN, d = c + 1;
      // skip fully solid quads deep in rock
      if (this.sd[a] < -3 && this.sd[b] < -3 && this.sd[c] < -3 && this.sd[d] < -3) continue;
      if (ceiling) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: 0xb8b0a4 });
    const tex = this.rockTex;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.tRock = { value: tex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW; varying vec3 vCN;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvCW = position; vCN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRock; varying vec3 vCW; varying vec3 vCN;')
        .replace('#include <map_fragment>', `{
          vec3 w = pow(abs(normalize(vCN)), vec3(4.0)); w /= (w.x + w.y + w.z);
          float s = 0.18;
          vec3 c = texture2D(tRock, vCW.zy * s).rgb * w.x + texture2D(tRock, vCW.xz * s).rgb * w.y + texture2D(tRock, vCW.xy * s).rgb * w.z;
          diffuseColor.rgb *= c * 1.4;
        }`);
    };
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = false;
    return m;
  }

  // local cell helpers
  sample(arr, lx, lz) {
    const gx = clamp(lx / GS, 0, GN - 1.001), gz = clamp(lz / GS, 0, GN - 1.001);
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j;
    const k = j * GN + i;
    return (arr[k] * (1 - fx) + arr[k + 1] * fx) * (1 - fz) + (arr[k + GN] * (1 - fx) + arr[k + GN + 1] * fx) * fz;
  }
  toLocal(p) { return [p.x - this.origin.x, p.z - this.origin.z]; }
  floorAt(x, z) { const [lx, lz] = [x - this.origin.x, z - this.origin.z]; return this.origin.y + this.sample(this.floorH, lx, lz); }
  ceilAt(x, z) { const [lx, lz] = [x - this.origin.x, z - this.origin.z]; return this.origin.y + this.sample(this.ceilH, lx, lz); }

  // keep the player inside the open area
  resolve(pos, r) {
    for (let it = 0; it < 3; it++) {
      const lx = pos.x - this.origin.x, lz = pos.z - this.origin.z;
      const sd = this.sample(this.sd, lx, lz);
      if (sd >= r + 0.2) return;
      const e = 0.4;
      const gx = this.sample(this.sd, lx + e, lz) - this.sample(this.sd, lx - e, lz);
      const gz = this.sample(this.sd, lx, lz + e) - this.sample(this.sd, lx, lz - e);
      const gl = Math.hypot(gx, gz) || 1;
      const push = r + 0.2 - sd;
      pos.x += (gx / gl) * push; pos.z += (gz / gl) * push;
    }
  }

  // open places for creatures to lurk, away from the entrance
  enemySpots(n) {
    const out = [];
    const r = new RNG(this.origin.x | 0);
    for (let t = 0; t < 20000 && out.length < n; t++) {
      const i = Math.floor(r.float(3, GN - 3)), j = Math.floor(r.float(3, GN - 3));
      if (this.sd[j * GN + i] < 0.8) continue;
      if (Math.hypot(i - this.entry.i, j - this.entry.j) < 14) continue;
      if (out.some((o) => Math.hypot(o.i - i, o.j - j) < 3)) continue;
      out.push({ i, j, ...this.worldOf(i, j) });
    }
    return out;
  }
  deepSpot() { return this.worldOf(this.deep.i, this.deep.j + 3); }

  worldOf(i, j) { const lx = i * GS, lz = j * GS; return { x: this.origin.x + lx, z: this.origin.z + lz, y: this.origin.y + this.sample(this.floorH, lx, lz) }; }
  get spawn() { return this.worldOf(this.entry.i, this.entry.j - 1.5); }
  get exit() { return this.worldOf(this.entry.i, this.entry.j + 0.6); }

  decorate(chambers) {
    const b = new Builder(null);
    const r = this.rng;
    const L = (i, j) => [i * GS, this.sample(this.floorH, i * GS, j * GS), j * GS];
    // exit light from outside
    const [ex, ey, ez] = L(this.entry.i, this.entry.j + 1);
    this.lights.push({ x: ex, y: ey + 2, z: ez, color: 0x9ab8ff, intensity: 1.2, range: 14, flicker: false });
    b.box('daylight', ex, ey - 0.6, ez + 2.6, 3.0, 3.4, 0.1, 0, 0xdde8ff);
    this.glows.push({ x: ex, y: ey + 1.2, z: ez + 2.0, s: 4, color: 0xc8d8ff });
    this.interact.push({ x: ex, y: ey + 1, z: ez, r: 2.8, kind: 'exitcave', prompt: 'Leave the cave' });
    // walk the open cells and scatter decor
    for (let j = 2; j < GN - 2; j++) for (let i = 2; i < GN - 2; i++) {
      const k = j * GN + i;
      const sd = this.sd[k];
      if (sd < 0.3) continue;
      const roll = r.next();
      const [x, y, z] = L(i + r.float(-0.4, 0.4), j + r.float(-0.4, 0.4));
      const ceil = this.sample(this.ceilH, x, z);
      if (sd < 2.2 && roll < 0.025) {
        // glowing mushrooms
        const c = r.pick([0x40ffd0, 0x60ff60, 0x80a0ff]);
        for (let m = 0; m < 3; m++) {
          const mx = x + r.float(-0.5, 0.5), mz = z + r.float(-0.5, 0.5), s = r.float(0.5, 1.2);
          b.cyl('cloth', mx, y - 0.05, mz, 0.04 * s, 0.06 * s, 0.35 * s, 5, 0, 0xddddcc);
          b.add('fire', new THREE.SphereGeometry(0.16 * s, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), mx, y + 0.3 * s, mz, 0, c);
        }
        if (r.chance(0.35)) { this.lights.push({ x, y: y + 0.5, z, color: c, intensity: 0.5, range: 6, flicker: false }); this.glows.push({ x, y: y + 0.4, z, s: 0.8, color: c }); }
      } else if (sd < 1.8 && roll < 0.035) {
        // crystals
        const c = r.pick([0x9a6aff, 0x5ad0ff]);
        for (let m = 0; m < 4; m++) {
          const g = new THREE.OctahedronGeometry(0.35, 0);
          g.scale(0.6, r.float(1.8, 3.2), 0.6);
          const cr = b.add('fire', g, x + r.float(-0.5, 0.5), y + 0.4, z + r.float(-0.5, 0.5), r.float(0, 3), c);
          cr.rotateX(r.float(-0.4, 0.4));
        }
        if (r.chance(0.5)) { this.lights.push({ x, y: y + 1, z, color: c, intensity: 0.7, range: 8, flicker: false }); this.glows.push({ x, y: y + 0.8, z, s: 1.0, color: c }); }
      } else if (roll < 0.05 && ceil - y > 4) {
        // stalagmite / stalactite pair
        const s = r.float(0.4, 1.0);
        b.cone('rock', x, y - 0.2, z, 0.35 * s + 0.2, 1.6 * s + 0.6, 7, 0x9a948a);
        const g = new THREE.ConeGeometry(0.3 * s + 0.15, 1.4 * s + 0.6, 7, 1, true);
        g.rotateX(Math.PI);
        b.add('rock', g, x + 0.2, ceil - (0.7 * s + 0.3) + 0.2, z, 0, 0x8a847a);
      } else if (roll < 0.058 && sd > 1.5) {
        b.rock('rock', x, y, z, r.float(0.3, 0.9), i * j, 0x8a847a, 0.6);
      }
    }
    // torches along the first tunnel and in chambers
    for (const c of chambers) {
      const [x, y, z] = L(c.i, c.j);
      b.cyl('iron', x, y, z, 0.3, 0.2, 0.9, 8);
      b.box('fire', x, y + 0.9, z, 0.35, 0.15, 0.35, 0);
      this.lights.push({ x, y: y + 1.4, z, color: 0xff8030, intensity: 1.8, range: 16, flicker: true });
      this.glows.push({ x, y: y + 1.1, z, s: 1.4 });
    }
    // treasure in the deepest chamber
    const [tx, ty, tz] = L(this.deep.i, this.deep.j);
    b.box('planks', tx, ty, tz, 1.3, 0.75, 0.8, 0.3, 0x8a5a30);
    b.box('iron', tx, ty + 0.75, tz, 1.34, 0.12, 0.84, 0.3);
    b.box('gold', tx, ty + 0.45, tz + 0.02, 0.2, 0.25, 0.85, 0.3);
    this.interact.push({ x: tx, y: ty + 0.6, z: tz, r: 2.2, kind: 'read', prompt: 'Open chest', text: 'The chest is empty… someone got here first. (Loot and inventory arrive in a later update.)' });
    // bones near the chest
    for (let m = 0; m < 5; m++) b.box('cloth', tx + r.float(-2, 2), ty, tz + r.float(-2, 2), 0.08, 0.08, 0.6, r.float(0, 3), 0xe8e0c8);
    const g = b.build(this.mats, 'decor');
    this.group.add(g);
    // shift interactables/lights into world space
    for (const l of this.lights) { l.x += this.origin.x; l.y += this.origin.y; l.z += this.origin.z; }
    for (const l of this.glows) { l.x += this.origin.x; l.y += this.origin.y; l.z += this.origin.z; }
    for (const l of this.interact) { l.x += this.origin.x; l.y += this.origin.y; l.z += this.origin.z; l.caveRef = this; }
  }
}
