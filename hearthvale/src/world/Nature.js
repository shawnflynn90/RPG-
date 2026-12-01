// Trees, bushes, rocks and mushrooms. They are scattered deterministically per 64 m chunk, so only what the
// player has changed (felled, mined, picked, planted) needs saving. Rendered with instancing: full models
// nearby, cheap silhouettes in the distance.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';
import { hash2, clamp } from '../core/math.js';
import { HALF } from './World.js';

const CH = 64;
const NEAR_R = 190;
const FAR_R = 900;

// what each thing is, what it takes to harvest and what it gives
export const NATURE = {
  oak: { name: 'Oak tree', tool: 'axe', hp: 6, drops: [['log', 3], ['stick', 2]], stump: true, falls: true, r: 0.45, sapling: 0.6 },
  pine: { name: 'Pine tree', tool: 'axe', hp: 6, drops: [['log', 3], ['stick', 1]], stump: true, falls: true, r: 0.4, sapling: 0.5 },
  birch: { name: 'Birch tree', tool: 'axe', hp: 4, drops: [['log', 2], ['stick', 2]], stump: true, falls: true, r: 0.3, sapling: 0.5 },
  apple: { name: 'Apple tree', tool: 'axe', hp: 4, drops: [['log', 2], ['stick', 2]], stump: true, falls: true, r: 0.32, pick: ['apple', 3, 1], sapling: 0.7 },
  bush: { name: 'Berry bush', tool: 'axe', hp: 2, drops: [['stick', 2]], r: 0, pick: ['berries', 3, 1] },
  rock: { name: 'Rock', tool: 'pickaxe', hp: 3, drops: [['stone', 3]], r: 0.7 },
  boulder: { name: 'Boulder', tool: 'pickaxe', hp: 8, drops: [['stone', 8]], r: 1.9 },
  iron: { name: 'Iron ore', tool: 'pickaxe', hp: 6, drops: [['iron_ore', 3], ['stone', 2]], r: 0.95 },
  stump: { name: 'Stump', tool: 'axe', hp: 2, drops: [['firewood', 1]], r: 0.4 },
  mushroom: { name: 'Mushrooms', tool: null, hp: 1, drops: [], r: 0, pick: ['mushroom', 2, 2] },
  herb: { name: 'Wild herbs', tool: null, hp: 1, drops: [], r: 0, pick: ['herbs', 2, 1] },
  // alchemy plants, each in its own kind of place
  chamomile: { name: 'Chamomile', tool: null, hp: 1, drops: [], r: 0, pick: ['chamomile', 2, 1], where: 'Sunny meadows' },
  bloodroot: { name: 'Bloodroot', tool: null, hp: 1, drops: [], r: 0, pick: ['bloodroot', 1, 2], where: 'Forest edges' },
  glowcap: { name: 'Glowcaps', tool: null, hp: 1, drops: [], r: 0, pick: ['glowcap', 2, 2], where: 'Deep, dark forest (they glow at night)' },
  moss: { name: 'Hearthmoss', tool: null, hp: 1, drops: [], r: 0, pick: ['moss', 2, 1], where: 'Forest floor' },
  snowbell: { name: 'Snowbells', tool: null, hp: 1, drops: [], r: 0, pick: ['snowbell', 1, 2], where: 'High mountains, near the snow' },
  mountain_sage: { name: 'Mountain sage', tool: null, hp: 1, drops: [], r: 0, pick: ['mountain_sage', 2, 2], where: 'Rocky mountain slopes' },
  river_mint: { name: 'River mint', tool: null, hp: 1, drops: [], r: 0, pick: ['river_mint', 2, 1], where: 'Lake and sea shores' },
  nightshade: { name: 'Nightshade', tool: null, hp: 1, drops: [], r: 0, pick: ['nightshade', 1, 2], where: 'The darkest, oldest woods' },
  sunpetal: { name: 'Sunpetal', tool: null, hp: 1, drops: [], r: 0, pick: ['sunpetal', 2, 2], where: 'High sunny meadows' },
  lavender: { name: 'Lavender', tool: null, hp: 1, drops: [], r: 0, pick: ['lavender', 2, 1], where: 'Meadows near the towns' },
  frost_lichen: { name: 'Frost lichen', tool: null, hp: 1, drops: [], r: 0, pick: ['frost_lichen', 1, 2], where: 'Rocks at the snow line' },
  hive: { name: 'Wild beehive', tool: null, hp: 1, drops: [], r: 0, pick: ['honeycomb', 2, 3], sting: true, where: 'Old stumps at the forest edge' },
  sapling: { name: 'Sapling', tool: 'axe', hp: 1, drops: [['sapling', 1]], r: 0 },
};

function makeModels() {
  const M = {};
  let g = new Geo(1);
  g.cyl(0.28, 0.42, 3.4, 6, { y: 1.7, color: C.bark });
  g.cyl(0.08, 0.14, 1.6, 5, { x: 0.6, y: 3.4, rz: -0.8, color: C.bark });
  g.ico(2.3, { y: 4.9, color: C.leaf, sy: 0.85 });
  g.ico(1.8, { x: 1.4, y: 4.2, z: 0.6, color: C.leaf2 });
  g.ico(1.7, { x: -1.2, y: 4.4, z: -0.7, color: C.leaf });
  g.ico(1.5, { x: 0.2, y: 6.1, z: 0.3, color: C.leaf2 });
  M.oak = g.build();

  g = new Geo(2);
  g.cyl(0.22, 0.38, 2.4, 6, { y: 1.2, color: C.darkBark });
  g.cone(2.6, 3.4, 7, { y: 3.3, color: C.pine });
  g.cone(2.0, 3.0, 7, { y: 5.0, color: [0.17, 0.36, 0.21] });
  g.cone(1.35, 2.6, 7, { y: 6.7, color: C.pine });
  M.pine = g.build();

  g = new Geo(3);
  g.cyl(0.16, 0.24, 5.4, 6, { y: 2.7, color: C.birch, vary: 0.15 });
  g.ico(1.5, { y: 5.8, sy: 1.5, color: C.birchLeaf });
  g.ico(1.1, { x: 0.8, y: 4.6, z: 0.3, sy: 1.3, color: [0.55, 0.66, 0.24] });
  M.birch = g.build();

  const appleBase = (fruit) => {
    const a = new Geo(4);
    a.cyl(0.22, 0.32, 2.4, 6, { y: 1.2, color: C.bark });
    a.ico(2.0, { y: 3.5, sy: 0.8, color: [0.3, 0.5, 0.18] });
    a.ico(1.4, { x: 1.1, y: 3.1, z: -0.4, color: C.leaf2 });
    if (fruit) for (let i = 0; i < 10; i++) {
      const ang = i * 2.4, rr = 1.6 + (i % 3) * 0.25;
      a.ico(0.15, { x: Math.cos(ang) * rr, y: 2.9 + (i % 4) * 0.4, z: Math.sin(ang) * rr, color: C.apple });
    }
    return a.build();
  };
  M.apple = appleBase(true); M.apple_bare = appleBase(false);

  const bushBase = (fruit) => {
    const b = new Geo(5);
    b.ico(0.9, { y: 0.55, sy: 0.75, color: [0.24, 0.42, 0.16] });
    b.ico(0.6, { x: 0.6, y: 0.45, z: 0.2, color: C.leaf });
    if (fruit) for (let i = 0; i < 12; i++) {
      const ang = i * 2.1, rr = 0.75 + (i % 2) * 0.15;
      b.ico(0.08, { x: Math.cos(ang) * rr, y: 0.4 + (i % 3) * 0.2, z: Math.sin(ang) * rr, color: C.berry });
    }
    return b.build();
  };
  M.bush = bushBase(true); M.bush_bare = bushBase(false);

  g = new Geo(6); g.dodec(0.8, { y: 0.35, sy: 0.65, color: C.rock, jitter: 0.25 }); M.rock = g.build();
  g = new Geo(7); g.dodec(2.0, { y: 0.9, sx: 1.2, sy: 0.75, color: C.rockDark, jitter: 0.6 }); g.dodec(1.0, { x: 1.4, y: 0.4, z: 0.6, color: C.rock, jitter: 0.3 }); M.boulder = g.build();
  g = new Geo(8); g.dodec(1.0, { y: 0.45, sy: 0.7, color: [0.42, 0.38, 0.36], jitter: 0.3 });
  for (let i = 0; i < 7; i++) g.box(0.22, 0.18, 0.22, { x: Math.cos(i * 1.9) * 0.7, y: 0.45 + (i % 3) * 0.18, z: Math.sin(i * 1.9) * 0.7, rx: i, ry: i * 2, color: [0.72, 0.4, 0.22] });
  M.iron = g.build();
  g = new Geo(9); g.cyl(0.36, 0.44, 0.5, 7, { y: 0.25, color: C.bark }); g.cyl(0.34, 0.34, 0.02, 7, { y: 0.51, color: [0.8, 0.66, 0.45] }); M.stump = g.build();
  g = new Geo(10);
  for (let i = 0; i < 3; i++) {
    const x = [0, 0.18, -0.12][i], z = [0, 0.1, 0.16][i], s = [1, 0.75, 0.6][i];
    g.cyl(0.035 * s, 0.045 * s, 0.16 * s, 5, { x, y: 0.08 * s, z, color: C.white });
    g.cone(0.13 * s, 0.09 * s, 7, { x, y: 0.19 * s, z, color: C.mush });
  }
  M.mushroom = g.build();
  g = new Geo(15);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.05 + (i % 3) * 0.06; g.cyl(0.006, 0.01, 0.3, 3, { x: Math.cos(a) * r, y: 0.15, z: Math.sin(a) * r, rz: Math.cos(a) * 0.2, rx: Math.sin(a) * 0.2, color: [0.3, 0.5, 0.2] }); g.ico(0.05, { x: Math.cos(a) * r * 1.3, y: 0.3, z: Math.sin(a) * r * 1.3, sy: 0.6, color: i % 3 ? [0.4, 0.66, 0.28] : [0.85, 0.85, 0.95] }); }
  M.herb = g.build();
  const tuft = (seed, f) => { const q = new Geo(seed); f(q); return q.build(); };
  M.chamomile = tuft(20, (q) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 + (i % 3) * 0.07, x = Math.cos(a) * r, z = Math.sin(a) * r; q.cyl(0.005, 0.006, 0.3, 3, { x, y: 0.15, z, color: C.green }); q.cyl(0.035, 0.035, 0.01, 8, { x, y: 0.3, z, color: [0.98, 0.98, 0.95] }); q.cyl(0.014, 0.014, 0.02, 6, { x, y: 0.31, z, color: [0.98, 0.8, 0.2] }); } });
  M.bloodroot = tuft(21, (q) => { for (let i = 0; i < 5; i++) { const a = i * 1.3, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.1; q.ico(0.09, { x, y: 0.12, z, sy: 0.4, color: [0.3, 0.48, 0.2] }); q.cyl(0.004, 0.004, 0.32, 3, { x: x * 0.5, y: 0.16, z: z * 0.5, color: [0.5, 0.2, 0.15] }); q.ico(0.035, { x: x * 0.5, y: 0.33, z: z * 0.5, color: [0.75, 0.12, 0.12] }); } });
  M.glowcap = tuft(22, (q) => { for (let i = 0; i < 5; i++) { const a = i * 1.7, r = 0.06 + (i % 2) * 0.08, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.7 + (i % 3) * 0.3; q.cyl(0.015 * s, 0.02 * s, 0.14 * s, 6, { x, y: 0.07 * s, z, color: [0.7, 0.95, 1.0] }); q.sphere(0.06 * s, { x, y: 0.14 * s, z, sy: 0.5, color: [0.3, 0.85, 1.0] }); } });
  M.moss = tuft(23, (q) => { for (let i = 0; i < 8; i++) q.ico(0.12, { x: Math.cos(i * 0.8) * 0.15, y: 0.02, z: Math.sin(i * 1.3) * 0.15, sy: 0.25, color: i % 2 ? [0.3, 0.5, 0.2] : [0.36, 0.56, 0.22] }); });
  M.nightshade = tuft(30, (q) => { for (let i = 0; i < 5; i++) { const a = i * 1.3, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09; q.cyl(0.005, 0.006, 0.34, 3, { x, y: 0.17, z, color: [0.2, 0.32, 0.18] }); q.ico(0.05, { x, y: 0.24, z, sy: 0.4, color: [0.22, 0.35, 0.2] }); q.sphere(0.03, { x, y: 0.35, z, color: [0.35, 0.12, 0.45] }); } });
  M.sunpetal = tuft(31, (q) => { for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.1; q.cyl(0.005, 0.006, 0.36, 3, { x, y: 0.18, z, color: [0.35, 0.55, 0.2] }); q.cyl(0.05, 0.05, 0.012, 8, { x, y: 0.36, z, color: [1.0, 0.78, 0.15] }); q.cyl(0.018, 0.018, 0.02, 6, { x, y: 0.37, z, color: [0.55, 0.3, 0.1] }); } });
  M.lavender = tuft(32, (q) => { for (let i = 0; i < 10; i++) { const a = i * 0.63, r = 0.05 + (i % 3) * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r; q.cyl(0.004, 0.005, 0.38, 3, { x, y: 0.19, z, color: [0.45, 0.55, 0.38] }); q.cyl(0.014, 0.01, 0.1, 5, { x, y: 0.4, z, color: [0.58, 0.48, 0.85] }); } });
  M.frost_lichen = tuft(33, (q) => { q.dodec(0.22, { y: 0.12, sy: 0.6, color: [0.5, 0.5, 0.52] }); for (let i = 0; i < 8; i++) q.ico(0.05, { x: Math.cos(i) * 0.15, y: 0.2 + (i % 2) * 0.03, z: Math.sin(i * 1.3) * 0.15, sy: 0.4, color: [0.75, 0.9, 0.86] }); });
  M.hive = tuft(34, (q) => { q.cyl(0.25, 0.3, 0.5, 8, { y: 0.25, color: C.bark }); q.sphere(0.22, { y: 0.72, sy: 1.3, color: [0.78, 0.6, 0.3] }); for (let k = 0; k < 3; k++) q.cyl(0.21 - k * 0.04, 0.21 - k * 0.04, 0.025, 10, { y: 0.6 + k * 0.12, color: [0.6, 0.45, 0.22] }); q.sphere(0.04, { y: 0.62, z: 0.2, color: [0.15, 0.1, 0.05] }); });
  M.snowbell = tuft(24, (q) => { for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * 0.08, z = Math.sin(a) * 0.08; q.cyl(0.004, 0.005, 0.25, 3, { x, y: 0.12, z, color: [0.35, 0.55, 0.45] }); q.cone(0.03, 0.05, 6, { x, y: 0.24, z, rx: Math.PI, color: [0.88, 0.94, 1.0] }); } });
  M.mountain_sage = tuft(25, (q) => { for (let i = 0; i < 7; i++) q.ico(0.1, { x: Math.cos(i * 0.9) * 0.12, y: 0.1, z: Math.sin(i * 0.9) * 0.12, sy: 0.7, color: [0.55, 0.66, 0.55] }); q.ico(0.08, { y: 0.2, color: [0.6, 0.7, 0.6] }); });
  M.river_mint = tuft(26, (q) => { for (let i = 0; i < 7; i++) { const a = i * 0.9, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.1; q.cyl(0.005, 0.006, 0.28, 3, { x, y: 0.14, z, color: [0.25, 0.45, 0.2] }); q.ico(0.05, { x, y: 0.24, z, sy: 0.5, color: [0.3, 0.72, 0.4] }); q.ico(0.04, { x, y: 0.14, z, sy: 0.5, color: [0.28, 0.66, 0.38] }); } });
  g = new Geo(11); g.cyl(0.03, 0.05, 0.9, 5, { y: 0.45, color: C.bark }); g.ico(0.35, { y: 1.0, color: C.leaf2 }); M.sapling = g.build();

  // distant silhouettes
  g = new Geo(12); g.cyl(0.3, 0.4, 3, 4, { y: 1.5, color: C.bark }); g.ico(2.6, { y: 4.9, color: C.leaf, vary: 0.02 }); M.far_round = g.build();
  g = new Geo(13); g.cone(2.5, 7.4, 5, { y: 4.5, color: C.pine, vary: 0.02 }); M.far_pine = g.build();
  g = new Geo(14); g.dodec(2.0, { y: 0.9, sx: 1.2, sy: 0.75, color: C.rockDark, vary: 0.02 }); M.far_rock = g.build();
  return M;
}

export class Nature {
  constructor(world, scene, mat) {
    this.world = world;
    this.scene = scene;
    this.mat = mat;
    this.models = makeModels();
    this.chunks = new Map();
    this.mods = new Map();      // id -> { gone, stump, hp, picked, day }
    this.planted = [];          // player-planted trees/saplings { id, type, x, z, day }
    this.day = 0;
    this.meshes = {};
    this.center = null;
    this.dirty = true;
    this.farR = FAR_R;
    const cap = { oak: 3500, pine: 3500, birch: 2500, apple: 600, apple_bare: 600, bush: 1500, bush_bare: 1500, rock: 1500, boulder: 600, iron: 400, stump: 1500, mushroom: 1200, herb: 900, chamomile: 900, bloodroot: 600, glowcap: 600, moss: 800, snowbell: 500, mountain_sage: 600, river_mint: 700, nightshade: 400, sunpetal: 500, lavender: 600, frost_lichen: 400, hive: 300, sapling: 300, far_round: 22000, far_pine: 22000, far_rock: 5000 };
    for (const k in cap) {
      // glowcaps shine in the dark: drawn without lighting
      const m = new THREE.InstancedMesh(this.models[k], k === 'glowcap' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : mat, cap[k]);
      m.count = 0; m.castShadow = !k.startsWith('far') && k !== 'mushroom'; m.receiveShadow = false;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(m);
      this.meshes[k] = m;
    }
    this.slots = new Map(); // inst -> [variant, index]
    this.falling = [];
    this.shakes = [];
    this.tmpM = new THREE.Matrix4();
  }

  // ---------- generation ----------
  genChunk(ci, cj) {
    const w = this.world, list = [];
    const x0 = ci * CH, z0 = cj * CH;
    const S = 8;
    for (let j = 0; j < CH / S; j++) for (let i = 0; i < CH / S; i++) {
      const k = j * 8 + i;
      const r1 = hash2(ci * 8 + i, cj * 8 + j, 101), r2 = hash2(ci * 8 + i, cj * 8 + j, 202), r3 = hash2(ci * 8 + i, cj * 8 + j, 303);
      const x = x0 + (i + 0.15 + r1 * 0.7) * S, z = z0 + (j + 0.15 + r2 * 0.7) * S;
      if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20) continue;
      if (w.townAt(x, z, 14)) continue;
      if (w.clearings && w.clearings.some((c) => Math.abs(x - c.x) < c.r && Math.abs(z - c.z) < c.r && Math.hypot(x - c.x, z - c.z) < c.r)) continue;
      const rd = w.roadInfo(x, z);
      if (rd && rd.d < 6) continue;
      const h = w.height(x, z);
      if (h < 0.6) continue;
      const fm = w.forestMask(x, z), mm = w.mountainMask(x, z);
      const sl = w.slope(x, z);
      let type = null;
      const pTree = 0.035 + fm * 0.62 - (h > 190 ? 0.6 : 0) - (sl > 0.8 ? 0.5 : 0) - (h < 1.6 ? 1 : 0);
      const pick = r3;
      if (pick < pTree) {
        const pineish = clamp((h - 55) / 70, 0, 1) * 0.85 + (fm > 0.6 ? 0.25 : 0) + w.n4.noise(x / 500, z / 500) * 0.3;
        const rr = hash2(x | 0, z | 0, 404);
        if (rr < pineish) type = 'pine';
        else if (rr < pineish + 0.22) type = 'birch';
        else if (fm < 0.3 && rr > 0.93) type = 'apple';
        else type = 'oak';
      } else {
        const q = (pick - Math.max(0, pTree)) / (1 - Math.max(0, pTree));
        const pr = 0.03 + mm * 0.12 + (sl > 0.5 ? 0.08 : 0);
        if (q < pr) {
          const rr = hash2(x | 0, z | 0, 505);
          type = mm > 0.3 && h > 70 && rr < 0.16 ? 'iron' : rr < 0.25 ? 'boulder' : 'rock';
        } else if (q < pr + 0.035 && h < 160) type = 'bush';
        else if (q < pr + 0.035 + fm * 0.05) type = 'mushroom';
        else if (q < pr + 0.05 + fm * 0.05 && h < 140) type = 'herb';
        else {
          // alchemy plants: each likes its own place
          const q2 = hash2(x | 0, z | 0, 606);
          if (h > 0.6 && h < 3.2 && q2 < 0.35) type = 'river_mint';
          else if (h > 185 && q2 < 0.22) type = 'snowbell';
          else if (mm > 0.25 && h > 80 && h < 200 && sl > 0.25 && q2 < 0.12) type = 'mountain_sage';
          else if (h > 175 && q2 < 0.32) type = 'frost_lichen';
          else if (fm > 0.68 && q2 < 0.07) type = 'glowcap';
          else if (fm > 0.72 && q2 < 0.1) type = 'nightshade';
          else if (fm > 0.45 && q2 < 0.06) type = 'moss';
          else if (fm > 0.28 && fm < 0.6 && q2 < 0.035) type = 'bloodroot';
          else if (fm < 0.3 && h < 110 && q2 < 0.035) type = 'chamomile';
          else if (fm < 0.3 && h < 110 && q2 < 0.055) type = 'lavender';
          else if (fm < 0.35 && h >= 110 && h < 185 && q2 < 0.06) type = 'sunpetal';
          else if (fm > 0.28 && fm < 0.6 && q2 < 0.05) type = 'hive';
        }
      }
      if (!type) continue;
      const s = type === 'rock' ? 0.7 + r1 * 0.7 : type === 'boulder' ? 0.8 + r2 * 0.5 : 0.8 + hash2(i, j, ci * 31 + cj) * 0.45;
      list.push(this.inst(`${ci},${cj},${k}`, type, x, z, s, r2 * Math.PI * 2));
    }
    for (const p of this.planted) if (Math.floor(p.x / CH) === ci && Math.floor(p.z / CH) === cj) list.push(this.inst(p.id, p.type, p.x, p.z, 0.9, p.rot || 0, p));
    return list;
  }

  inst(id, type, x, z, s, rot, planted) {
    const d = NATURE[type];
    const o = { id, type, base: type, x, y: this.world.height(x, z) - 0.15, z, s, rot, hp: d.hp, planted };
    const m = this.mods.get(id);
    if (m) {
      if (m.stump) { o.type = 'stump'; o.hp = NATURE.stump.hp; }
      if (m.gone) o.gone = true;
      if (m.picked !== undefined) o.picked = m.picked;
    }
    return o;
  }

  chunk(ci, cj) {
    const k = `${ci},${cj}`;
    let c = this.chunks.get(k);
    if (!c) { c = { list: this.genChunk(ci, cj) }; this.chunks.set(k, c); }
    return c;
  }

  // regrowth and growing saplings, once per in-game day
  newDay(day) {
    this.day = day;
    let changed = false;
    for (const [id, m] of this.mods) {
      if (m.gone && m.day !== undefined && day - m.day >= 5 && !id.startsWith('p')) { this.mods.delete(id); changed = true; }
    }
    for (const p of this.planted) if (p.type === 'sapling' && day - p.day >= 2) { p.type = p.grow || 'oak'; changed = true; }
    if (changed) { this.chunks.clear(); this.dirty = true; }
    this.dirty = true;
  }

  variant(o) {
    if (!NATURE[o.type].tool && NATURE[o.type].pick && o.type !== 'apple' && o.type !== 'bush' && o.picked !== undefined && this.day - o.picked < NATURE[o.type].pick[2]) return null;
    if ((o.type === 'apple' || o.type === 'bush') && o.picked !== undefined && this.day - o.picked < NATURE[o.type].pick[2]) return o.type + '_bare';
    return o.type;
  }

  // ---------- rendering ----------
  update(cam, dt) {
    const cx = Math.floor(cam.x / 24), cz = Math.floor(cam.z / 24);
    if (this.dirty || !this.center || this.center[0] !== cx || this.center[1] !== cz) {
      this.center = [cx, cz];
      this.dirty = false;
      this.rebuild(cam);
    }
    this.animate(dt);
  }

  rebuild(cam) {
    const counts = {};
    for (const k in this.meshes) counts[k] = 0;
    this.slots.clear();
    const FR = this.farR;
    const R = Math.ceil(FR / CH);
    const ci = Math.floor(cam.x / CH), cj = Math.floor(cam.z / CH);
    const e = this.tmpM.elements;
    let made = 0;
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      const mx = (i + 0.5) * CH - cam.x, mz = (j + 0.5) * CH - cam.z;
      const cd = Math.hypot(mx, mz);
      if (cd > FR + 45) continue;
      const key = `${i},${j}`;
      if (!this.chunks.has(key)) { if (made > 40 && cd > NEAR_R + 100) { this.dirty = true; continue; } made++; }
      const c = this.chunk(i, j);
      for (const o of c.list) {
        if (o.gone) continue;
        const d = Math.hypot(o.x - cam.x, o.z - cam.z);
        let v;
        if (d < NEAR_R) { v = this.variant(o); if (!v) continue; }
        else if (d < FR) {
          if (o.type === 'pine') v = 'far_pine';
          else if (o.type === 'oak' || o.type === 'birch' || o.type === 'apple') v = 'far_round';
          else if (o.type === 'boulder') v = 'far_rock';
          else continue;
        } else continue;
        const m = this.meshes[v];
        const n = counts[v];
        if (n >= m.instanceMatrix.count) continue;
        const s = o.s * (v === 'far_round' && o.type === 'birch' ? 0.8 : 1);
        const c0 = Math.cos(o.rot) * s, s0 = Math.sin(o.rot) * s;
        e[0] = c0; e[1] = 0; e[2] = -s0; e[3] = 0;
        e[4] = 0; e[5] = s; e[6] = 0; e[7] = 0;
        e[8] = s0; e[9] = 0; e[10] = c0; e[11] = 0;
        e[12] = o.x; e[13] = o.y; e[14] = o.z; e[15] = 1;
        m.setMatrixAt(n, this.tmpM);
        if (d < NEAR_R) this.slots.set(o, [v, n]);
        counts[v] = n + 1;
      }
    }
    for (const k in this.meshes) {
      const m = this.meshes[k];
      m.count = counts[k];
      m.instanceMatrix.needsUpdate = true;
    }
  }

  animate(dt) {
    // shaking when struck
    for (let i = this.shakes.length - 1; i >= 0; i--) {
      const s = this.shakes[i];
      s.t += dt;
      const slot = this.slots.get(s.o);
      if (!slot) { this.shakes.splice(i, 1); continue; }
      const [v, n] = slot;
      const a = s.t < 0.35 ? Math.sin(s.t * 40) * 0.05 * (1 - s.t / 0.35) : 0;
      const o = s.o;
      this.tmpM.makeRotationY(o.rot);
      const r = new THREE.Matrix4().makeRotationAxis(s.axis, a);
      this.tmpM.premultiply(r);
      this.tmpM.scale(new THREE.Vector3(o.s, o.s, o.s));
      this.tmpM.setPosition(o.x, o.y, o.z);
      this.meshes[v].setMatrixAt(n, this.tmpM);
      this.meshes[v].instanceMatrix.needsUpdate = true;
      if (s.t >= 0.35) this.shakes.splice(i, 1);
    }
    // falling trees
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t += dt;
      const k = Math.min(1, f.t / 1.9);
      const ang = k * k * (Math.PI / 2 - 0.08);
      f.mesh.quaternion.setFromAxisAngle(f.axis, ang).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.o.rot));
      if (k >= 1) {
        f.bounce = (f.bounce || 0) + dt;
        if (f.bounce > 0.25) {
          this.scene.remove(f.mesh);
          this.falling.splice(i, 1);
          f.done(f);
        }
      }
    }
  }

  // ---------- queries ----------
  near(x, z, r, fn) {
    const i0 = Math.floor((x - r) / CH), i1 = Math.floor((x + r) / CH), j0 = Math.floor((z - r) / CH), j1 = Math.floor((z + r) / CH);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      for (const o of this.chunk(i, j).list) if (!o.gone && Math.abs(o.x - x) < r && Math.abs(o.z - z) < r) fn(o);
    }
  }

  // push the player out of trunks and rocks
  resolve(pos, r, feet) {
    this.near(pos.x, pos.z, 3, (o) => {
      const rr = NATURE[o.type].r * o.s;
      if (!rr) return;
      if (feet > o.y + (o.type === 'rock' ? 0.9 : o.type === 'stump' ? 0.5 : 20) * o.s || feet < o.y - 6) return;
      const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), m = rr + r;
      if (d < m && d > 1e-5) { pos.x = o.x + dx / d * m; pos.z = o.z + dz / d * m; }
    });
  }

  // top of a rock/stump you can stand on
  standTop(x, z, maxY) {
    let best = -Infinity;
    this.near(x, z, 3, (o) => {
      const top = o.type === 'rock' ? 0.75 : o.type === 'stump' ? 0.5 : o.type === 'boulder' ? 2.1 : o.type === 'iron' ? 1.0 : 0;
      if (!top) return;
      const rr = NATURE[o.type].r * o.s * 0.8;
      if (Math.hypot(x - o.x, z - o.z) < rr) { const t = o.y + top * o.s; if (t <= maxY) best = Math.max(best, t); }
    });
    return best;
  }

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    this.near(origin.x, origin.z, maxDist + 3, (o) => {
      const tall = ['oak', 'pine', 'birch', 'apple'].includes(o.type);
      let cr, y0, y1;
      if (tall) { cr = NATURE[o.type].r * o.s + 0.15; y0 = o.y; y1 = o.y + (o.type === 'apple' ? 4.5 : 3.2) * o.s; if (o.type === 'apple') cr = 1.9 * o.s; }
      else if (o.type === 'bush') { cr = 1.0 * o.s; y0 = o.y; y1 = o.y + 1.2 * o.s; }
      else if (!NATURE[o.type].tool || o.type === 'sapling') { cr = 0.4; y0 = o.y; y1 = o.y + 0.6; }
      else if (o.type === 'stump') { cr = 0.5 * o.s; y0 = o.y; y1 = o.y + 0.65 * o.s; }
      else { cr = NATURE[o.type].r * o.s * 1.15; y0 = o.y - 0.3; y1 = o.y + (o.type === 'boulder' ? 2.2 : 1.1) * o.s; }
      // ray vs vertical cylinder
      const ox = origin.x - o.x, oz = origin.z - o.z;
      const a = dir.x * dir.x + dir.z * dir.z, b = 2 * (ox * dir.x + oz * dir.z), c = ox * ox + oz * oz - cr * cr;
      let t;
      if (c <= 0) t = 0;
      else {
        const disc = b * b - 4 * a * c;
        if (disc < 0 || a < 1e-8) return;
        t = (-b - Math.sqrt(disc)) / (2 * a);
        if (t < 0) return;
      }
      const y = origin.y + dir.y * t;
      if (y < y0 || y > y1) {
        // allow hitting the top of short things from above
        if (dir.y < 0 && origin.y > y1) {
          const tt = (y1 - origin.y) / dir.y;
          const hx = origin.x + dir.x * tt - o.x, hz = origin.z + dir.z * tt - o.z;
          if (hx * hx + hz * hz < cr * cr && tt < bt) { bt = tt; best = o; }
        }
        return;
      }
      if (t < bt) { bt = t; best = o; }
    });
    return best ? { obj: best, t: bt } : null;
  }

  // ---------- changes ----------
  setMod(o, patch) {
    const m = this.mods.get(o.id) || {};
    Object.assign(m, patch);
    this.mods.set(o.id, m);
    this.dirty = true;
  }

  shake(o, fromX, fromZ) {
    const axis = new THREE.Vector3(o.z - fromZ, 0, -(o.x - fromX)).normalize();
    this.shakes.push({ o, t: 0, axis });
  }

  // remove an object; trees topple away from the player first
  fell(o, fromX, fromZ, done) {
    const d = NATURE[o.type];
    if (d.falls) {
      const mesh = new THREE.Mesh(this.models[this.variant(o)], this.mat);
      mesh.position.set(o.x, o.y, o.z);
      mesh.scale.setScalar(o.s);
      mesh.castShadow = true;
      this.scene.add(mesh);
      const dir = new THREE.Vector3(o.x - fromX, 0, o.z - fromZ).normalize();
      const axis = new THREE.Vector3(dir.z, 0, -dir.x);
      this.falling.push({ o, mesh, t: 0, axis, dir, done: () => done(dir) });
      this.setMod(o, { stump: true });
      o.type = 'stump'; o.hp = NATURE.stump.hp;
    } else {
      this.setMod(o, { gone: true, day: this.day });
      o.gone = true;
      if (o.planted) { this.planted = this.planted.filter((p) => p !== o.planted); this.mods.delete(o.id); }
      done(null);
    }
  }

  pick(o) {
    o.picked = this.day;
    this.setMod(o, { picked: this.day });
  }

  canPick(o) {
    const p = NATURE[o.type].pick;
    return !!p && !(o.picked !== undefined && this.day - o.picked < p[2]);
  }

  plant(type, x, z, day) {
    const id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
    const p = { id, type: 'sapling', grow: type, x, z, day, rot: Math.random() * 6.28 };
    this.planted.push(p);
    this.chunks.delete(`${Math.floor(x / CH)},${Math.floor(z / CH)}`);
    this.dirty = true;
    return p;
  }

  serialize() {
    return { mods: [...this.mods], planted: this.planted };
  }

  load(s) {
    if (!s) return;
    this.mods = new Map(s.mods || []);
    this.planted = s.planted || [];
    this.chunks.clear();
    this.dirty = true;
  }
}
