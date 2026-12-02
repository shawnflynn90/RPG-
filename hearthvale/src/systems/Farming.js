// Tilled soil and crops. Hoe the ground, plant seeds, wait a day or two, harvest. The town fields work
// the same way and replant themselves.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';

const S = 1.5; // plot size
export const CROPS = {
  wheat: { name: 'Wheat', days: 2, yields: [['wheat', 2], ['wheat_seeds', 1]], bonus: 'wheat_seeds' },
  carrot: { name: 'Carrots', days: 2, yields: [['carrot', 2], ['carrot_seeds', 1]], bonus: 'carrot' },
  potato: { name: 'Potatoes', days: 3, yields: [['potato', 3]], bonus: 'potato' },
  cabbage: { name: 'Cabbages', days: 3, yields: [['cabbage', 2], ['cabbage_seeds', 1]], bonus: 'cabbage' },
  onion: { name: 'Onions', days: 2, yields: [['onion', 3], ['onion_sets', 1]], bonus: 'onion' },
};
export const SEED_TO_CROP = { wheat_seeds: 'wheat', carrot_seeds: 'carrot', potato: 'potato', cabbage_seeds: 'cabbage', onion_sets: 'onion' };

function cropModels() {
  const M = {};
  const mk = (seed, f) => { const g = new Geo(seed); f(g); return g.build(); };
  M.soil = mk(1, (g) => { g.box(1.42, 0.08, 1.42, { y: 0.02, color: C.soil, vary: 0.05 }); for (let k = 0; k < 3; k++) g.box(1.3, 0.05, 0.18, { y: 0.07, z: -0.45 + k * 0.45, color: [0.3, 0.2, 0.12] }); });
  M.sprout = mk(2, (g) => { for (let k = 0; k < 6; k++) g.cone(0.04, 0.18, 4, { x: -0.45 + (k % 3) * 0.45, y: 0.15, z: k < 3 ? -0.3 : 0.3, color: C.green }); });
  M.wheat_mid = mk(3, (g) => { for (let k = 0; k < 9; k++) g.cyl(0.02, 0.03, 0.55, 4, { x: -0.45 + (k % 3) * 0.45, y: 0.33, z: -0.45 + Math.floor(k / 3) * 0.45, color: [0.4, 0.62, 0.22] }); });
  M.wheat_ripe = mk(4, (g) => { for (let k = 0; k < 9; k++) { const x = -0.45 + (k % 3) * 0.45, z = -0.45 + Math.floor(k / 3) * 0.45; g.cyl(0.02, 0.03, 0.85, 4, { x, y: 0.47, z, color: C.straw }); g.cyl(0.05, 0.03, 0.22, 5, { x, y: 0.95, z, color: C.wheat }); } });
  M.carrot_mid = mk(5, (g) => { for (let k = 0; k < 6; k++) g.ico(0.12, { x: -0.45 + (k % 3) * 0.45, y: 0.15, z: k < 3 ? -0.3 : 0.3, sy: 1.2, color: C.green }); });
  M.carrot_ripe = mk(6, (g) => { for (let k = 0; k < 6; k++) { const x = -0.45 + (k % 3) * 0.45, z = k < 3 ? -0.3 : 0.3; g.ico(0.17, { x, y: 0.25, z, sy: 1.5, color: [0.26, 0.58, 0.2] }); g.cyl(0.05, 0.04, 0.06, 6, { x, y: 0.09, z, color: C.carrot }); } });
  M.potato_mid = mk(7, (g) => { for (let k = 0; k < 4; k++) g.ico(0.2, { x: k % 2 ? 0.3 : -0.3, y: 0.2, z: k < 2 ? -0.3 : 0.3, color: [0.3, 0.52, 0.2] }); });
  M.potato_ripe = mk(8, (g) => { for (let k = 0; k < 4; k++) { const x = k % 2 ? 0.3 : -0.3, z = k < 2 ? -0.3 : 0.3; g.ico(0.3, { x, y: 0.3, z, color: [0.32, 0.55, 0.22] }); for (let f = 0; f < 3; f++) g.ico(0.04, { x: x + Math.cos(f * 2) * 0.2, y: 0.5, z: z + Math.sin(f * 2) * 0.2, color: C.white }); } });
  M.cabbage_mid = mk(9, (g) => { for (let k = 0; k < 6; k++) g.ico(0.14, { x: -0.45 + (k % 3) * 0.45, y: 0.1, z: k < 3 ? -0.3 : 0.3, sy: 0.6, color: [0.42, 0.65, 0.3] }); });
  M.cabbage_ripe = mk(10, (g) => { for (let k = 0; k < 6; k++) { const x = -0.45 + (k % 3) * 0.45, z = k < 3 ? -0.3 : 0.3; g.ico(0.2, { x, y: 0.16, z, sy: 0.8, color: [0.36, 0.58, 0.26] }); g.ico(0.13, { x, y: 0.2, z, color: [0.62, 0.8, 0.45] }); } });
  M.onion_mid = mk(11, (g) => { for (let k = 0; k < 9; k++) g.cone(0.025, 0.3, 4, { x: -0.45 + (k % 3) * 0.45, y: 0.18, z: -0.45 + Math.floor(k / 3) * 0.45, color: [0.42, 0.62, 0.26] }); });
  M.onion_ripe = mk(12, (g) => { for (let k = 0; k < 9; k++) { const x = -0.45 + (k % 3) * 0.45, z = -0.45 + Math.floor(k / 3) * 0.45; g.sphere(0.07, { x, y: 0.06, z, color: [0.78, 0.55, 0.35] }); for (const r of [-0.3, 0.3]) g.cone(0.018, 0.32, 4, { x, y: 0.26, z, rz: r, color: [0.5, 0.6, 0.26] }); } });
  return M;
}

export class Farming {
  constructor(game) {
    this.game = game;
    this.plots = new Map();
    this.models = cropModels();
    this.meshes = {};
    for (const k in this.models) {
      const m = new THREE.InstancedMesh(this.models[k], game.mat, 3000);
      m.count = 0; m.frustumCulled = false; m.receiveShadow = true;
      game.scene.add(m);
      this.meshes[k] = m;
    }
    this.dirty = true;
    this.center = null;
    this.tmp = new THREE.Matrix4();
  }

  key(x, z) { return `${Math.floor(x / S)},${Math.floor(z / S)}`; }
  plotAt(x, z) { return this.plots.get(this.key(x, z)); }

  canTill(x, z) {
    const w = this.game.world;
    const g = w.groundAt(x, z);
    if (!['grass', 'forest', 'sand'].includes(g)) return false;
    if (w.height(x, z) < 1.2) return false;
    return !this.plotAt(x, z);
  }

  till(x, z, owner = 'player') {
    const i = Math.floor(x / S), j = Math.floor(z / S);
    const cx = (i + 0.5) * S, cz = (j + 0.5) * S;
    const p = { i, j, x: cx, z: cz, y: this.game.world.height(cx, cz), crop: null, planted: 0, owner };
    this.plots.set(`${i},${j}`, p);
    this.dirty = true;
    return p;
  }

  plant(p, crop, now) { p.crop = crop; p.planted = now; this.dirty = true; }

  stage(p, now) {
    if (!p.crop) return -1;
    return Math.min(1, (now - p.planted) / CROPS[p.crop].days);
  }

  harvest(p) {
    const c = CROPS[p.crop];
    const out = c.yields.map(([it, n]) => [it, n + (Math.random() < 0.4 ? 1 : 0)]);
    p.crop = null;
    p.harvested = this.game.now();
    this.dirty = true;
    return out;
  }

  // town fields: lay them out once
  addField(f, crop, now) {
    for (let a = 0; a < f.w; a++) for (let b = 0; b < f.d; b++) {
      const x = f.x + f.u[0] * (a - f.w / 2) * S * 1.4 + f.v[0] * (b - f.d / 2) * S * 1.4;
      const z = f.z + f.u[1] * (a - f.w / 2) * S * 1.4 + f.v[1] * (b - f.d / 2) * S * 1.4;
      if (this.plotAt(x, z)) continue;
      const p = this.till(x, z, 'town');
      this.plant(p, crop, now - CROPS[crop].days * ((a + b) % 3 === 0 ? 0.5 : 1.1));
    }
  }

  // a day's rain: everything growing gets a drink and comes on a little faster
  rainBonus(r) {
    let n = 0;
    for (const p of this.plots.values()) if (p.crop && p.planted !== undefined) { p.planted -= 0.35 * Math.min(1, r); n++; }
    if (n) this.dirty = true;
    return n;
  }

  newDay(now) {
    // farmers replant harvested town plots
    for (const p of this.plots.values()) if (p.owner === 'town' && !p.crop) this.plant(p, p.lastCrop || 'wheat', now);
    this.dirty = true;
  }

  update(cam, now) {
    const cx = Math.floor(cam.x / 20), cz = Math.floor(cam.z / 20);
    this.refreshT = (this.refreshT || 0) - 1;
    if (!this.dirty && this.center && this.center[0] === cx && this.center[1] === cz && this.refreshT > 0) return;
    this.refreshT = 600;
    this.center = [cx, cz]; this.dirty = false;
    const counts = {};
    for (const k in this.meshes) counts[k] = 0;
    const put = (k, p) => {
      const m = this.meshes[k];
      if (counts[k] >= 3000) return;
      this.tmp.makeTranslation(p.x, p.y, p.z);
      m.setMatrixAt(counts[k]++, this.tmp);
    };
    for (const p of this.plots.values()) {
      if (Math.abs(p.x - cam.x) > 260 || Math.abs(p.z - cam.z) > 260) continue;
      put('soil', p);
      if (!p.crop) continue;
      p.lastCrop = p.crop;
      const s = this.stage(p, now);
      put(s < 0.34 ? 'sprout' : s < 1 ? `${p.crop}_mid` : `${p.crop}_ripe`, p);
    }
    for (const k in this.meshes) { this.meshes[k].count = counts[k]; this.meshes[k].instanceMatrix.needsUpdate = true; }
  }

  serialize() { return [...this.plots.values()].map((p) => [p.i, p.j, p.crop, +p.planted.toFixed(3), p.owner === 'town' ? 1 : 0, p.lastCrop || null]); }
  load(arr) {
    this.plots.clear();
    for (const [i, j, crop, planted, town, last] of arr || []) {
      const x = (i + 0.5) * S, z = (j + 0.5) * S;
      this.plots.set(`${i},${j}`, { i, j, x, z, y: this.game.world.height(x, z), crop, planted, owner: town ? 'town' : 'player', lastCrop: last });
    }
    this.dirty = true;
  }
}
