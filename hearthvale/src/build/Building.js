// Grid-snapped building: foundations, floors, walls (plain, window, doorway), roofs, gables, stairs, fences.
// The town houses are made of exactly the same pieces as yours. Pieces are merged into one mesh per 48 m
// patch for speed; doors are separate so they can swing.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';
import { G } from '../world/World.js';

const BK = 48;
const WALL_H = 3, T = 0.2;
const ROOF_RISE = 1.5;
export const DIR4 = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // roof/stairs rise direction: N E S W

export const PIECES = {
  foundation: { name: 'Foundation', kind: 'cell', cost: { stone: 6 }, desc: 'Stone base, levels out uneven ground' },
  floor: { name: 'Floor', kind: 'cell', cost: { plank: 3 }, desc: 'Wooden floor or upper storey' },
  wall: { name: 'Wall', kind: 'edge', cost: { plank: 4 } },
  window: { name: 'Window wall', kind: 'edge', cost: { plank: 3 } },
  doorway: { name: 'Door', kind: 'edge', cost: { plank: 5 } },
  stonewall: { name: 'Stone wall', kind: 'edge', cost: { stone: 8 } },
  roof: { name: 'Roof', kind: 'cell', cost: { plank: 2, wheat: 2 }, rot: true, desc: 'Thatched slope. Place two facing each other' },
  gable: { name: 'Gable', kind: 'edge', cost: { plank: 2 }, rot: true, desc: 'Fills the triangle under a roof' },
  stairs: { name: 'Stairs', kind: 'cell', cost: { plank: 4 }, rot: true },
  fence: { name: 'Fence', kind: 'edge', cost: { plank: 1 } },
  archway: { name: 'Archway', kind: 'edge', cost: { plank: 4 }, desc: 'An open way through, with no door to close' },
  halfwall: { name: 'Half wall', kind: 'edge', cost: { plank: 2 }, desc: 'Waist-high: a railing for an upper floor, or a garden wall' },
  stonefloor: { name: 'Flagstone floor', kind: 'cell', cost: { stone: 4 }, desc: 'Cool stone flags, for a kitchen, a forge or a yard' },
};
export const BUILD_ORDER = ['foundation', 'floor', 'stonefloor', 'wall', 'window', 'doorway', 'archway', 'stonewall', 'halfwall', 'roof', 'gable', 'stairs', 'fence'];
// floors of either kind, and the walls a floor or roof can sit on
const isFloor = (t) => t === 'floor' || t === 'stonefloor';
const isWall = (t) => t === 'wall' || t === 'window' || t === 'doorway' || t === 'stonewall' || t === 'archway';

const STYLE = {
  plank: { wall: C.plank, frame: C.darkWood, roof: [0.5, 0.36, 0.22] },
  timber: { wall: C.plaster, frame: [0.3, 0.2, 0.12], roof: C.thatch },
  tile: { wall: C.plaster, frame: [0.3, 0.2, 0.12], roof: C.tile },
  stone: { wall: C.stone, frame: [0.45, 0.43, 0.4], roof: [0.42, 0.42, 0.46] },
  // town palettes: each town has its own look (see build/Identity.js)
  whitewash: { wall: [0.95, 0.93, 0.88], frame: [0.22, 0.16, 0.11], roof: C.thatch },
  ochre: { wall: [0.88, 0.7, 0.44], frame: [0.34, 0.21, 0.12], roof: C.thatch },
  grey: { wall: [0.72, 0.71, 0.68], frame: [0.2, 0.19, 0.2], roof: [0.3, 0.32, 0.37] },
  soot: { wall: [0.62, 0.57, 0.5], frame: [0.16, 0.13, 0.11], roof: [0.3, 0.32, 0.37] },
  blue: { wall: [0.95, 0.94, 0.9], frame: [0.2, 0.3, 0.44], roof: [0.36, 0.46, 0.58] },
  slate: { wall: C.plaster, frame: [0.22, 0.18, 0.15], roof: [0.3, 0.32, 0.38] },
  shingle: { wall: C.plank, frame: C.darkWood, roof: [0.44, 0.31, 0.2] },
};

// ---------------- piece geometry (local frame, base at y=0) ----------------
function fillRect(g, st, x0, x1, y0, y1) {
  const w = x1 - x0, h = y1 - y0;
  if (w <= 0.01 || h <= 0.01) return;
  if (st === 'plank') {
    const n = Math.max(1, Math.round(w / 0.5));
    for (let k = 0; k < n; k++) {
      const a = x0 + (w / n) * k;
      g.box(w / n - 0.01, h, T * 0.8, { x: a + w / n / 2, y: y0 + h / 2, color: STYLE.plank.wall, vary: 0.12 });
    }
  } else if (st === 'stone') {
    const rows = Math.max(1, Math.round(h / 0.5));
    for (let r = 0; r < rows; r++) {
      const ry0 = y0 + (h / rows) * r, rh = h / rows;
      const off = r % 2 ? 0.35 : 0;
      let a = x0;
      while (a < x1 - 0.01) {
        const b = Math.min(x1, a + 0.7 - (a === x0 ? off : 0));
        g.box(b - a - 0.02, rh - 0.02, T + 0.04, { x: (a + b) / 2, y: ry0 + rh / 2, color: C.stone, vary: 0.14 });
        a = b;
      }
    }
  } else {
    g.box(w, h, T * 0.8, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, color: STYLE[st].wall, vary: 0.04 });
  }
}

function beam(g, st, x0, x1, y0, y1, depth = T) {
  g.box(Math.max(0.12, x1 - x0), Math.max(0.12, y1 - y0), depth, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, color: STYLE[st].frame, vary: 0.06 });
}

// a few steps up to a door that sits high above the ground outside
function stoopGeo(g, st) {
  const n = Math.max(1, Math.ceil(st.drop / 0.38) - 1);
  for (let k = 1; k <= n; k++) {
    const top = -k * st.drop / (n + 1);
    const z = st.side * (0.12 + 0.4 * (k - 0.5));
    const h = top + st.drop + 0.4;
    g.box(1.4, h, 0.4, { y: top - h / 2, z, color: C.stone, vary: 0.1 });
  }
}

function wallGeo(g, type, st) {
  const hole = type === 'doorway' ? [-0.62, 0.62, 0, 2.25] : type === 'window' ? [-0.5, 0.5, 1.1, 2.1] : null;
  const L = -1.5, R = 1.5;
  if (!hole) fillRect(g, st, L, R, 0, WALL_H);
  else {
    fillRect(g, st, L, hole[0], 0, WALL_H);
    fillRect(g, st, hole[1], R, 0, WALL_H);
    fillRect(g, st, hole[0], hole[1], hole[3], WALL_H);
    if (hole[2] > 0) fillRect(g, st, hole[0], hole[1], 0, hole[2]);
  }
  // frame
  if (st !== 'stone') {
    beam(g, st, L, R, WALL_H - 0.18, WALL_H, T + 0.04);
    if (!hole || hole[2] > 0) beam(g, st, L, R, 0, 0.16, T + 0.04);
    else { beam(g, st, L, hole[0], 0, 0.16, T + 0.04); beam(g, st, hole[1], R, 0, 0.16, T + 0.04); }
    if (st !== 'plank') {
      // half-timbering: braces and a mid rail
      if (!hole) {
        g.box(0.14, 1.9, T + 0.03, { x: -0.75, y: 1.5, rz: 0.55, color: STYLE[st].frame });
        g.box(0.14, 1.9, T + 0.03, { x: 0.75, y: 1.5, rz: -0.55, color: STYLE[st].frame });
      }
      beam(g, st, L, hole ? hole[0] : R, 1.45, 1.57, T + 0.03);
      if (hole) beam(g, st, hole[1], R, 1.45, 1.57, T + 0.03);
    }
  }
  if (hole) {
    beam(g, st === 'stone' ? 'plank' : st, hole[0] - 0.08, hole[0], hole[2], hole[3], T + 0.06);
    beam(g, st === 'stone' ? 'plank' : st, hole[1], hole[1] + 0.08, hole[2], hole[3], T + 0.06);
    beam(g, st === 'stone' ? 'plank' : st, hole[0] - 0.08, hole[1] + 0.08, hole[3], hole[3] + 0.1, T + 0.06);
    if (type === 'window') {
      g.box(1.2, 0.07, T + 0.2, { y: hole[2] - 0.02, color: C.darkWood });
      g.box(0.05, 1.0, 0.05, { y: 1.6, color: C.darkWood });
      g.box(1.0, 0.05, 0.05, { y: 1.6, color: C.darkWood });
      // open shutters
      for (const sx of [-1, 1]) g.box(0.5, 1.0, 0.04, { x: sx * 0.78, y: 1.6, z: 0.18, ry: sx * 0.5, color: [0.36, 0.42, 0.3] });
    }
  }
  // corner posts (identical at both walls of a corner, so no flicker)
  const post = st === 'stone' ? C.stone : STYLE[st].frame;
  for (const x of [L, R]) g.box(0.28, WALL_H + 0.02, 0.28, { x, y: WALL_H / 2, color: post, vary: 0 });
}

function roofGeo(g, st) {
  // rising toward -z: low eave at z=+1.5 (y=0), ridge at z=-1.5 (y=1.5)
  const a = Math.atan2(ROOF_RISE, G);
  const over = 0.55;
  const lowZ = G / 2 + over * Math.cos(a), lowY = -over * Math.sin(a);
  const len = Math.hypot(G / 2 + G / 2 + over * Math.cos(a), ROOF_RISE - lowY);
  const cz = (lowZ - G / 2) / 2, cy = (lowY + ROOF_RISE) / 2;
  const th = 0.22;
  const ny = Math.cos(a), nz = Math.sin(a);
  g.box(G + 0.02, th, len, { y: cy + ny * th / 2, z: cz + nz * th / 2, rx: a, color: STYLE[st].roof, vary: 0.07 });
  // thatch/tile courses
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    const z = lowZ + (-G / 2 - lowZ) * t, y = lowY + (ROOF_RISE - lowY) * t;
    g.box(G + 0.03, 0.05, 0.1, { y: y + ny * (th + 0.02), z: z + nz * (th + 0.02), rx: a, color: STYLE[st].roof.map((c) => c * 0.85), vary: 0.04 });
  }
  g.box(G + 0.02, 0.16, 0.3, { y: ROOF_RISE + 0.2, z: -G / 2, color: STYLE[st].roof.map((c) => c * 0.7), vary: 0 });
}

function gableGeo(g, st, high) {
  const o = high ? [-1.5, 0, 1.5, 0, 1.5, ROOF_RISE] : [-1.5, 0, 1.5, 0, -1.5, ROOF_RISE];
  g.prism(o, T * 0.8, { color: STYLE[st === 'stone' ? 'stone' : st].wall, vary: 0.04 });
  if (st !== 'stone' && st !== 'plank') g.box(0.12, 1.3, T + 0.04, { x: high ? 1.0 : -1.0, y: 0.6, color: STYLE[st].frame });
}

function stairsGeo(g, st) {
  for (let k = 0; k < 6; k++) {
    const h = (k + 1) * 0.5;
    g.box(1.5, 0.12, 0.5, { x: 0.75, y: h - 0.06, z: 1.5 - (k + 0.5) * 0.5, color: C.plank, vary: 0.1 });
    g.box(1.4, h - 0.12, 0.46, { x: 0.75, y: (h - 0.12) / 2, z: 1.5 - (k + 0.5) * 0.5, color: C.darkWood, vary: 0.05 });
  }
}

function foundationGeo(g, depth, st) {
  g.box(G, depth - 0.08, G, { y: -(depth - 0.08) / 2 - 0.08, color: st === 'plank' ? C.stone : [0.55, 0.53, 0.5], vary: 0.08 });
  for (let k = 0; k < 5; k++) g.box(G / 5 - 0.02, 0.08, G, { x: -G / 2 + (k + 0.5) * G / 5, y: -0.04, color: C.plank, vary: 0.12 });
}

function floorGeo(g) {
  for (let k = 0; k < 5; k++) g.box(G / 5 - 0.02, 0.1, G, { x: -G / 2 + (k + 0.5) * G / 5, y: -0.05, color: C.plank, vary: 0.12 });
  for (const z of [-1, 1]) g.box(G, 0.18, 0.16, { y: -0.19, z, color: C.darkWood });
}

// an open arch: the doorway's hole with a curved head and no door
function archGeo(g, st) {
  wallGeo(g, 'doorway', st);
  const fr = st === 'stone' ? C.stone : STYLE[st].frame;
  for (let k = 0; k < 7; k++) { const a = Math.PI * (k + 0.5) / 7; g.box(0.2, 0.12, T + 0.08, { x: Math.cos(a) * 0.62, y: 1.95 + Math.sin(a) * 0.32, rz: a - Math.PI / 2, color: fr }); }
}

function halfWallGeo(g, st) {
  fillRect(g, st, -1.5, 1.5, 0, 1.0);
  const fr = st === 'stone' ? C.stone : STYLE[st].frame;
  g.box(3.06, 0.12, T + 0.12, { y: 1.06, color: fr, vary: 0.06 }); // top rail
  for (const x of [-1.5, 0, 1.5]) g.box(0.2, 1.12, T + 0.06, { x, y: 0.56, color: fr });
}

function stoneFloorGeo(g) {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.box(G / 4 - 0.05, 0.12, G / 4 - 0.05, { x: -G / 2 + (i + 0.5) * G / 4, y: -0.06, z: -G / 2 + (j + 0.5) * G / 4, color: [0.58, 0.56, 0.52], vary: 0.12 });
  for (const z of [-1, 1]) g.box(G, 0.18, 0.16, { y: -0.2, z, color: [0.45, 0.43, 0.4] });
}

function fenceGeo(g) {
  for (const x of [-1.45, 0, 1.45]) g.box(0.12, 1.15, 0.12, { x, y: 0.575, color: C.darkWood });
  for (const y of [0.45, 0.9]) g.box(3.0, 0.1, 0.06, { y, color: C.wood });
}

// non-buildable town furniture
function decorGeo(g, type) {
  if (type === 'well') {
    g.cyl(1.0, 1.05, 0.9, 10, { y: 0.45, color: C.stone, vary: 0.12 });
    g.cyl(0.8, 0.8, 0.02, 10, { y: 0.8, color: [0.15, 0.25, 0.32] });
    for (const x of [-0.95, 0.95]) g.box(0.14, 1.6, 0.14, { x, y: 1.6, color: C.darkWood });
    g.box(2.1, 0.12, 0.14, { y: 2.35, color: C.darkWood });
    g.prism([-1.2, 0, 1.2, 0, 0, 0.7], 1.5, { y: 2.4, ry: Math.PI / 2, color: C.thatch });
  } else if (type === 'stall') {
    g.box(2.6, 0.08, 1.2, { y: 0.9, color: C.wood });
    g.box(2.5, 0.86, 1.1, { y: 0.43, color: C.darkWood });
    for (const [x, z] of [[-1.25, -0.55], [1.25, -0.55], [-1.25, 0.55], [1.25, 0.55]]) g.box(0.1, 2.3, 0.1, { x, y: 1.15, z, color: C.darkWood });
    for (let k = 0; k < 5; k++) g.box(0.55, 0.06, 1.6, { x: -1.1 + k * 0.55, y: 2.3, z: 0.1, rx: -0.25, color: k % 2 ? [0.85, 0.82, 0.72] : [0.7, 0.2, 0.18] });
  } else if (type === 'lamppost') {
    g.cyl(0.07, 0.09, 3.0, 6, { y: 1.5, color: C.black });
    g.box(0.5, 0.06, 0.06, { x: 0.22, y: 2.95, color: C.black });
    g.block(0.22, 0.3, 0.22, { x: 0.42, y: 2.55, color: [1, 0.86, 0.5], vary: 0 });
    g.cone(0.17, 0.12, 4, { x: 0.42, y: 2.91, ry: 0.78, color: C.black });
  } else if (type === 'board') {
    for (const x of [-0.8, 0.8]) g.box(0.12, 2.2, 0.12, { x, y: 1.1, color: C.darkWood });
    g.box(1.8, 1.1, 0.08, { y: 1.45, color: C.plank });
    g.prism([-1.05, 0, 1.05, 0, 0, 0.35], 0.4, { y: 2.1, color: C.thatch });
    for (let k = 0; k < 5; k++) g.box(0.3, 0.38, 0.01, { x: -0.6 + k * 0.3, y: 1.35 + (k % 2) * 0.2, z: 0.05, rz: (k - 2) * 0.05, color: C.white });
  } else if (type === 'picket') {
    for (const x of [-1.45, 1.45]) g.box(0.1, 1.0, 0.1, { x, y: 0.5, color: [0.88, 0.86, 0.8] });
    for (const y of [0.3, 0.72]) g.box(3.0, 0.07, 0.04, { y, z: 0.04, color: [0.85, 0.83, 0.77] });
    for (let k = 0; k < 11; k++) g.prism([-0.045, 0, 0.045, 0, 0.045, 0.78, 0, 0.86, -0.045, 0.78], 0.025, { x: -1.25 + k * 0.25, z: 0.08, color: [0.93, 0.91, 0.86], vary: 0.04 });
  } else if (type === 'flowerbed') {
    g.box(2.5, 0.12, 0.6, { y: 0.06, color: C.soil });
    for (let k = 0; k < 9; k++) {
      const x = -1.1 + k * 0.275, z = (k % 2) * 0.16 - 0.08;
      g.cyl(0.008, 0.008, 0.25, 4, { x, y: 0.24, z, color: C.green });
      g.ico(0.09, { x, y: 0.2, z, sy: 0.6, color: C.leaf2 });
      g.ico(0.05, { x, y: 0.38, z, color: [[0.92, 0.3, 0.35], [0.95, 0.85, 0.3], [0.65, 0.42, 0.85], [0.98, 0.98, 0.95]][k % 4] });
    }
  } else if (type === 'tent') {
    g.prism([-1.4, 0, 1.4, 0, 0, 1.8], 2.6, { color: [0.55, 0.5, 0.4], vary: 0.08 });
    g.prism([-0.5, 0, 0.5, 0, 0, 0.9], 0.04, { z: 1.31, color: [0.15, 0.12, 0.1] });
    g.cyl(0.04, 0.04, 2.0, 5, { y: 1.0, z: 1.35, color: C.darkWood });
    g.cyl(0.04, 0.04, 2.0, 5, { y: 1.0, z: -1.35, color: C.darkWood });
  } else if (type === 'stakes') {
    for (let k = 0; k < 6; k++) g.cyl(0.07, 0.09, 1.8 + (k % 3) * 0.25, 5, { x: -1.25 + k * 0.5, y: 0.9, rx: 0.15, color: C.bark });
    g.cone(0.08, 0.25, 5, { x: 0, y: 2.0, color: C.bark });
    g.box(3.0, 0.08, 0.06, { y: 0.9, z: 0.08, color: C.darkWood });
  } else if (type === 'trough') {
    g.box(1.8, 0.5, 0.6, { y: 0.25, color: C.wood });
    g.box(1.65, 0.02, 0.45, { y: 0.45, color: [0.3, 0.45, 0.55], vary: 0 });
    for (const x of [-0.8, 0.8]) g.box(0.1, 0.5, 0.65, { x, y: 0.25, color: C.darkWood });
  } else if (type === 'anvil') {
    g.box(0.4, 0.5, 0.35, { y: 0.25, color: C.darkWood });
    g.box(0.6, 0.18, 0.24, { y: 0.6, color: C.iron });
    g.cone(0.12, 0.25, 4, { x: 0.4, y: 0.62, rz: -Math.PI / 2, color: C.iron });
  } else if (type === 'boat') {
    // an upturned rowing boat on trestles, being tarred
    for (const x of [-0.9, 0.9]) { g.box(0.1, 0.7, 1.2, { x, y: 0.35, color: C.darkWood }); }
    g.box(3.0, 0.5, 1.2, { y: 0.95, color: [0.28, 0.22, 0.17], vary: 0.06 });
    g.box(2.6, 0.18, 0.7, { y: 1.28, color: [0.24, 0.19, 0.15] });
    g.prism([-0.6, 0, 0.6, 0, 0, 0.5], 0.5, { x: 1.62, y: 0.7, ry: Math.PI / 2, rz: Math.PI, color: [0.28, 0.22, 0.17] });
    g.box(0.06, 0.06, 2.6, { x: 0.4, y: 0.75, z: 0.2, ry: 1.3, color: C.wood });
  } else if (type === 'netrack') {
    for (const x of [-1.4, 1.4]) g.box(0.12, 2.0, 0.12, { x, y: 1.0, color: C.darkWood });
    g.box(3.0, 0.08, 0.08, { y: 1.95, color: C.darkWood });
    for (let k = 0; k < 7; k++) g.box(0.02, 1.5, 0.02, { x: -1.2 + k * 0.4, y: 1.2, color: [0.55, 0.5, 0.38] });
    for (let k = 0; k < 5; k++) g.box(2.7, 0.02, 0.02, { y: 0.6 + k * 0.3, color: [0.55, 0.5, 0.38] });
    for (const x of [-0.8, 0.5]) g.box(0.5, 0.12, 0.04, { x, y: 1.7, z: 0.05, color: [0.7, 0.72, 0.75] });
  } else if (type === 'orecart') {
    g.box(1.4, 0.6, 0.9, { y: 0.65, color: C.darkWood, vary: 0.08 });
    for (const x of [-0.45, 0.45]) for (const z of [-0.5, 0.5]) g.cyl(0.24, 0.24, 0.1, 8, { x, y: 0.26, z, rx: Math.PI / 2, color: C.iron });
    for (let k = 0; k < 6; k++) g.ico(0.2, { x: -0.45 + (k % 3) * 0.45, y: 1.0 + (k > 2 ? 0.08 : 0), z: k > 2 ? 0.18 : -0.18, color: k % 2 ? [0.55, 0.38, 0.3] : [0.42, 0.4, 0.4] });
    g.box(0.08, 0.08, 1.0, { x: -0.85, y: 0.85, color: C.darkWood });
  } else if (type === 'orepile') {
    for (let k = 0; k < 9; k++) { const a = k * 2.4, r = (k % 4) * 0.25; g.ico(0.3 + (k % 3) * 0.08, { x: Math.cos(a) * r, y: 0.2 + (k > 5 ? 0.3 : 0), z: Math.sin(a) * r, color: k % 3 ? [0.45, 0.43, 0.42] : [0.6, 0.4, 0.3] }); }
  } else if (type === 'logstack') {
    for (let row = 0; row < 3; row++) for (let k = 0; k < 4 - row; k++) g.cyl(0.24, 0.24, 3.0, 7, { x: -0.72 + k * 0.48 + row * 0.24, y: 0.24 + row * 0.42, rx: Math.PI / 2, ry: Math.PI / 2, color: C.bark, vary: 0.08 });
    for (const x of [-1.2, 1.2]) g.box(0.1, 0.9, 0.1, { x, y: 0.45, z: 0.6, color: C.darkWood });
  } else if (type === 'haystack') {
    g.cyl(1.1, 1.2, 1.2, 9, { y: 0.6, color: [0.82, 0.7, 0.38], vary: 0.06 });
    g.cone(1.15, 1.0, 9, { y: 1.7, color: [0.78, 0.66, 0.36], vary: 0.06 });
  } else if (type === 'scarecrow') {
    g.box(0.08, 2.0, 0.08, { y: 1.0, color: C.darkWood });
    g.box(1.4, 0.07, 0.07, { y: 1.5, color: C.darkWood });
    g.box(0.5, 0.6, 0.25, { y: 1.35, color: [0.55, 0.32, 0.22] });
    g.ico(0.18, { y: 1.85, color: [0.85, 0.75, 0.45] });
    g.cone(0.3, 0.25, 7, { y: 2.05, color: [0.4, 0.3, 0.18] });
  } else if (type === 'shrine') {
    g.box(1.2, 0.3, 1.2, { y: 0.15, color: C.stone, vary: 0.08 });
    g.box(0.7, 1.1, 0.7, { y: 0.85, color: [0.75, 0.74, 0.7], vary: 0.06 });
    g.box(0.9, 0.12, 0.9, { y: 1.46, color: C.stone });
    g.box(0.12, 0.6, 0.12, { y: 1.8, color: [0.9, 0.78, 0.35] }); g.box(0.4, 0.1, 0.1, { y: 1.95, color: [0.9, 0.78, 0.35] });
    for (const [x, z] of [[-0.3, 0.5], [0.3, 0.5], [0, 0.55]]) { g.box(0.07, 0.18, 0.07, { x, y: 0.4, z, color: [0.95, 0.92, 0.82] }); g.block(0.04, 0.06, 0.04, { x, y: 0.49, z, color: [1, 0.85, 0.4], vary: 0 }); }
  } else if (type === 'banner') {
    g.cyl(0.06, 0.07, 4.2, 6, { y: 2.1, color: C.darkWood });
    g.box(0.9, 0.06, 0.06, { y: 4.0, x: 0.45, color: C.darkWood });
    g.box(0.8, 1.6, 0.03, { x: 0.45, y: 3.15, color: [0.62, 0.14, 0.12], vary: 0.03 });
    g.prism([-0.4, 0, 0.4, 0, 0, 0.35], 0.03, { x: 0.45, y: 2.35, rz: Math.PI, color: [0.62, 0.14, 0.12] });
    g.box(0.3, 0.3, 0.04, { x: 0.45, y: 3.3, color: [0.92, 0.76, 0.3] });
  } else if (type === 'target') {
    for (const x of [-0.35, 0.35]) g.box(0.08, 1.4, 0.08, { x, y: 0.7, z: 0.15, rx: -0.2, color: C.darkWood });
    g.cyl(0.55, 0.55, 0.15, 12, { y: 1.15, rx: Math.PI / 2 - 0.2, color: [0.82, 0.74, 0.5] });
    g.cyl(0.36, 0.36, 0.17, 12, { y: 1.15, rx: Math.PI / 2 - 0.2, color: [0.7, 0.2, 0.18] });
    g.cyl(0.15, 0.15, 0.19, 10, { y: 1.15, rx: Math.PI / 2 - 0.2, color: [0.92, 0.82, 0.4] });
  } else if (type === 'weaponrack') {
    for (const x of [-0.85, 0.85]) g.box(0.1, 1.3, 0.1, { x, y: 0.65, color: C.darkWood });
    g.box(1.8, 0.08, 0.12, { y: 1.15, color: C.darkWood }); g.box(1.8, 0.08, 0.3, { y: 0.15, color: C.darkWood });
    for (let k = 0; k < 5; k++) { g.box(0.04, 1.6, 0.04, { x: -0.6 + k * 0.3, y: 0.95, rz: 0.08, color: C.wood }); g.cone(0.05, 0.18, 4, { x: -0.6 + k * 0.3 - 0.06, y: 1.82, color: C.iron }); }
  } else if (type === 'statue') {
    g.box(1.6, 0.5, 1.6, { y: 0.25, color: C.stone, vary: 0.06 });
    g.box(1.1, 1.0, 1.1, { y: 1.0, color: [0.66, 0.65, 0.62], vary: 0.04 });
    const B = [0.6, 0.62, 0.6];
    g.box(0.5, 0.9, 0.3, { y: 2.0, color: B }); g.box(0.2, 0.7, 0.2, { x: -0.13, y: 1.7, color: B }); g.box(0.2, 0.7, 0.2, { x: 0.13, y: 1.7, color: B });
    g.ico(0.16, { y: 2.6, color: B }); g.box(0.12, 0.6, 0.12, { x: 0.33, y: 2.55, rz: -0.3, color: B });
    g.box(0.1, 0.16, 0.1, { x: 0.45, y: 2.95, color: [0.95, 0.6, 0.2] }); g.cone(0.1, 0.22, 5, { x: 0.45, y: 3.13, color: [1, 0.8, 0.35] });
  } else if (type === 'lectern') {
    g.box(0.12, 1.0, 0.12, { y: 0.5, color: C.darkWood });
    g.box(0.5, 0.06, 0.4, { y: 0.06, color: C.darkWood });
    g.box(0.55, 0.05, 0.42, { y: 1.08, rx: -0.35, color: C.wood });
    g.box(0.4, 0.04, 0.3, { y: 1.13, rx: -0.35, color: [0.95, 0.92, 0.82] });
  }
}

export const DECOR = { tent: { box: [1.3, 1.4], h: 1.8 }, stakes: { box: [1.5, 0.12], h: 1.9 }, trough: { box: [0.9, 0.3], h: 0.5 }, picket: { box: [1.5, 0.08], h: 1.0 }, flowerbed: { none: true }, well: { r: 1.05, h: 0.9 }, stall: { box: [1.3, 0.6], h: 0.94 }, lamppost: { r: 0.12, h: 3, light: [0.42, 2.6] }, board: { box: [0.95, 0.1], h: 2.2 }, anvil: { box: [0.3, 0.17], h: 0.69 },
  boat: { box: [1.55, 0.65], h: 1.4 }, netrack: { box: [1.45, 0.1], h: 2.0 }, orecart: { box: [0.75, 0.6], h: 1.2 }, orepile: { r: 0.8, h: 0.8 }, logstack: { box: [1.6, 0.7], h: 1.3 },
  haystack: { r: 1.2, h: 2.2 }, scarecrow: { r: 0.15, h: 2.1 }, shrine: { box: [0.6, 0.6], h: 1.6 }, banner: { r: 0.1, h: 4.2 }, target: { box: [0.55, 0.3], h: 1.6 },
  weaponrack: { box: [0.9, 0.2], h: 1.4 }, statue: { box: [0.8, 0.8], h: 3.2 }, lectern: { r: 0.25, h: 1.1 } };

// ---------------- the building manager ----------------
export class Building {
  constructor(game) {
    this.game = game;
    this.pieces = new Map();   // id -> piece
    this.byKey = new Map();    // slot key -> piece
    this.buckets = new Map();
    this.doors = [];
    this.houses = new Map();   // house id -> { owner, ... } (filled by Towns)
    this.removedTown = new Set();
    this.raycaster = new THREE.Raycaster();
    this.nextId = 1;
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x66ff88, transparent: true, opacity: 0.35, depthWrite: false });
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), this.ghostMat);
    this.ghost.visible = false;
    this.ghost.renderOrder = 5;
    game.scene.add(this.ghost);
    this.doorGeo = (() => {
      const g = new Geo(77);
      for (let k = 0; k < 4; k++) g.box(0.29, 2.2, 0.07, { x: 0.15 + k * 0.3, y: 1.1, color: [0.5, 0.33, 0.2], vary: 0.1 });
      for (const y of [0.4, 1.8]) g.box(1.15, 0.12, 0.1, { x: 0.6, y, color: C.darkWood });
      g.box(0.06, 0.06, 0.14, { x: 1.0, y: 1.05, color: C.iron });
      return g.build();
    })();
    this.lights = [];
  }

  // where a piece sits in the world
  static center(p) {
    if (PIECES[p.type]?.kind === 'edge' || p.type === 'gable') {
      return p.e === 0 ? { x: (p.i + 0.5) * G, z: p.j * G } : { x: p.i * G, z: (p.j + 0.5) * G };
    }
    if (p.decor) return { x: p.x, z: p.z };
    return { x: (p.i + 0.5) * G, z: (p.j + 0.5) * G };
  }

  static slotKey(p) {
    const k = PIECES[p.type]?.kind || 'decor';
    const yk = Math.round(p.y * 4);
    if (k === 'edge') return `e${p.e}:${p.i}:${p.j}:${p.type === 'gable' ? Math.round((p.y + 0.01) * 4) + 'g' : yk}`;
    if (k === 'cell') return `c:${p.i}:${p.j}:${yk}:${p.type === 'roof' ? 'r' : p.type === 'stairs' ? 's' : 'f'}`;
    return `d:${p.id}`;
  }

  geometryFor(p) {
    const g = new Geo(p.i * 31 + p.j * 17 + (p.e || 0));
    const st = p.style || 'plank';
    switch (p.type) {
      case 'foundation': foundationGeo(g, p.depth || 1, st); break;
      case 'floor': floorGeo(g); break;
      case 'wall': case 'window': case 'doorway': wallGeo(g, p.type, st); if (p.stoop) stoopGeo(g, p.stoop); break;
      case 'stonewall': wallGeo(g, 'wall', 'stone'); break;
      case 'roof': roofGeo(g, st); break;
      case 'gable': gableGeo(g, st, p.rot === 0); break;
      case 'stairs': stairsGeo(g, st); break;
      case 'fence': fenceGeo(g); break;
      case 'archway': archGeo(g, st); break;
      case 'halfwall': halfWallGeo(g, st); break;
      case 'stonefloor': stoneFloorGeo(g); break;
      default: decorGeo(g, p.type);
    }
    return g;
  }

  // world transform of a piece's local frame
  frame(p) {
    const c = Building.center(p);
    let ry = 0;
    const kind = PIECES[p.type]?.kind;
    if (kind === 'edge') ry = p.e === 1 ? -Math.PI / 2 : 0;
    else if (p.type === 'roof' || p.type === 'stairs') ry = -p.rot * Math.PI / 2;
    else if (p.decor) ry = p.rot || 0;
    return { x: c.x, y: p.y, z: c.z, ry };
  }

  // ---------- adding & removing ----------
  add(spec, { owner = 'player', house = null, town = null, quiet = false } = {}) {
    const p = { ...spec, id: spec.id || `b${this.nextId++}`, owner, house, town };
    if (p.type === 'foundation' && !p.depth) {
      const c = Building.center(p);
      let lo = Infinity;
      for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5], [0, 0]]) lo = Math.min(lo, this.game.world.height(c.x + dx, c.z + dz));
      p.depth = Math.max(0.5, p.y - lo + 0.4);
    }
    p.key = Building.slotKey(p);
    if (this.byKey.has(p.key)) return null;
    if (p.type === 'doorway') this.planStoop(p);
    this.pieces.set(p.id, p);
    this.byKey.set(p.key, p);
    this.addColliders(p);
    if (p.type === 'doorway') this.addDoor(p);
    if (p.decor && DECOR[p.type]?.light) this.lights.push(p);
    const b = this.bucketOf(p);
    b.list.push(p);
    b.dirty = true;
    if (p.type === 'foundation' && !quiet) this.refreshStoops(Building.center(p));
    if (!quiet) this.game.props.wakeAround(Building.center(p).x, p.y, Building.center(p).z, 3);
    return p;
  }

  planStoop(p) {
    const f = this.frame(p);
    const nx = Math.sin(f.ry), nz = Math.cos(f.ry);
    const floorAt = (x, z) => {
      let hit = false;
      this.near(x, z, 2, (q, c) => { if ((q.type === 'foundation' || isFloor(q.type)) && Math.abs(c.x - x) < 1.4 && Math.abs(c.z - z) < 1.4 && Math.abs(q.y - p.y) < 0.3) hit = true; });
      return hit;
    };
    const a = floorAt(f.x + nx * 1.5, f.z + nz * 1.5), b = floorAt(f.x - nx * 1.5, f.z - nz * 1.5);
    if (a === b) return;
    const side = a ? -1 : 1;
    const drop = p.y - this.game.world.height(f.x + nx * side * 1.0, f.z + nz * side * 1.0);
    if (drop > 0.45 && drop < 4) p.stoop = { side, drop };
  }

  // the door's foundation was added after the door: add the steps now
  refreshStoops(near) {
    this.near(near.x, near.z, 4, (q) => {
      if (q.type !== 'doorway' || q.stoop) return;
      this.planStoop(q);
      if (q.stoop) { for (const c of q.cols || []) this.game.collision.remove(c); this.addColliders(q); this.bucketOf(q).dirty = true; }
    });
  }

  remove(p) {
    this.pieces.delete(p.id);
    this.byKey.delete(p.key);
    for (const c of p.cols || []) this.game.collision.remove(c);
    p.cols = null;
    if (p.door) { this.game.scene.remove(p.door.mesh); this.doors = this.doors.filter((d) => d !== p.door); }
    const b = this.bucketOf(p);
    b.list = b.list.filter((q) => q !== p);
    b.dirty = true;
    if (p.town) this.removedTown.add(p.id);
    const c = Building.center(p);
    this.game.props.wakeAround(c.x, p.y, c.z, 3.5, 0.6, 0.4);
  }

  bucketOf(p) {
    const c = Building.center(p);
    const k = `${Math.floor(c.x / BK)},${Math.floor(c.z / BK)}`;
    let b = this.buckets.get(k);
    if (!b) { b = { key: k, list: [], mesh: null, dirty: true, cx: (Math.floor(c.x / BK) + 0.5) * BK, cz: (Math.floor(c.z / BK) + 0.5) * BK }; this.buckets.set(k, b); }
    return b;
  }

  addColliders(p) {
    const col = this.game.collision, f = this.frame(p), cols = [];
    const box = (lx, lz, hx, hz, y0, y1, flags = {}) => {
      // local offset along the piece frame
      const c = Math.cos(f.ry), s = Math.sin(f.ry);
      const wx = f.x + lx * c + lz * s, wz = f.z - lx * s + lz * c;
      const b = col.addBox(wx, wz, hx, hz, f.ry, y0, y1, 'piece');
      b.piece = p; Object.assign(b, flags);
      cols.push(b);
    };
    const y = p.y;
    switch (p.type) {
      case 'foundation': box(0, 0, G / 2, G / 2, y - p.depth, y); break;
      case 'floor': case 'stonefloor': box(0, 0, G / 2, G / 2, y - 0.14, y); break;
      case 'archway':
        box(-1.06, 0, 0.44, T / 2 + 0.02, y, y + WALL_H, { noStand: true });
        box(1.06, 0, 0.44, T / 2 + 0.02, y, y + WALL_H, { noStand: true });
        box(0, 0, 0.62, T / 2 + 0.02, y + 2.1, y + WALL_H, { noStand: true });
        break;
      case 'halfwall': box(0, 0, G / 2 + 0.05, T / 2 + 0.06, y, y + 1.12, { noStand: true }); break;
      case 'wall': case 'window': case 'stonewall': box(0, 0, G / 2 + 0.05, T / 2 + 0.02, y, y + WALL_H, { noStand: true }); break;
      case 'doorway':
        if (p.stoop) {
          const st = p.stoop, n = Math.max(1, Math.ceil(st.drop / 0.38) - 1);
          for (let k = 1; k <= n; k++) box(0, st.side * (0.12 + 0.4 * (k - 0.5)), 0.7, 0.2, y - st.drop - 0.4, y - k * st.drop / (n + 1));
        }
        box(-1.06, 0, 0.44, T / 2 + 0.02, y, y + WALL_H, { noStand: true });
        box(1.06, 0, 0.44, T / 2 + 0.02, y, y + WALL_H, { noStand: true });
        box(0, 0, 0.62, T / 2 + 0.02, y + 2.25, y + WALL_H, { noStand: true });
        break;
      case 'stairs':
        for (let k = 0; k < 6; k++) box(0.75, 1.5 - (k + 0.5) * 0.5, 0.75, 0.25, y, y + (k + 1) * 0.5);
        break;
      case 'fence': box(0, 0, G / 2, 0.08, y, y + 1.15, { noStand: true }); break;
      case 'gable': box(0, 0, G / 2, T / 2, y, y + ROOF_RISE * 0.5, { noStand: true, noCeil: true }); break;
      case 'roof': break;
      default: {
        const d = DECOR[p.type];
        if (!d || d.none) break;
        if (d.r) { const c = col.addCircle(f.x, f.z, d.r, y, y + d.h, 'piece'); c.piece = p; cols.push(c); }
        else box(0, 0, d.box[0], d.box[1], y, y + d.h);
      }
    }
    p.cols = cols;
  }

  addDoor(p) {
    const f = this.frame(p);
    const pivot = new THREE.Group();
    const c = Math.cos(f.ry), s = Math.sin(f.ry);
    pivot.position.set(f.x + -0.6 * c, f.y, f.z - -0.6 * s);
    pivot.rotation.y = f.ry;
    const leaf = new THREE.Mesh(this.doorGeo, this.game.mat);
    leaf.castShadow = true;
    pivot.add(leaf);
    leaf.userData.door = true;
    const door = { piece: p, mesh: pivot, leaf, open: false, angle: 0, target: 0, col: null, f };
    leaf.userData.doorRef = door;
    p.door = door;
    this.doors.push(door);
    this.game.scene.add(pivot);
    this.setDoorCollider(door);
  }

  setDoorCollider(d) {
    if (d.col) { this.game.collision.remove(d.col); d.col = null; }
    if (d.target === 0) {
      const f = d.f;
      d.col = this.game.collision.addBox(f.x, f.z, 0.6, 0.06, f.ry, f.y, f.y + 2.25, 'door');
      d.col.noStand = true;
    }
  }

  toggleDoor(d, fromX, fromZ) {
    if (d.target !== 0) d.target = 0;
    else {
      // swing away from whoever opens it
      const f = d.f, c = Math.cos(f.ry), s = Math.sin(f.ry);
      const nx = s, nz = c; // local +z in world
      const side = (fromX - f.x) * nx + (fromZ - f.z) * nz;
      d.target = side > 0 ? -1 : 1;
    }
    this.setDoorCollider(d);
    this.game.audio.door(d.target !== 0);
  }

  // ---------- rendering ----------
  update(dt, cam) {
    let built = 0;
    for (const b of this.buckets.values()) {
      const d = Math.hypot(b.cx - cam.x, b.cz - cam.z);
      const near = d < 1100;
      if (near && b.dirty && built < 3) { this.rebuildBucket(b); built++; }
      if (b.mesh) b.mesh.visible = near;
    }
    for (const d of this.doors) {
      // townsfolk open doors as they pass
      let want = d.target;
      if (d.auto > 0) { d.auto -= dt; want = d.autoSide || 1; }
      const goal = want * Math.PI / 2 * 0.95;
      if (Math.abs(d.angle - goal) > 0.001) {
        d.angle += Math.sign(goal - d.angle) * Math.min(Math.abs(goal - d.angle), dt * 3.5);
        d.leaf.rotation.y = d.angle;
      }
      d.mesh.visible = Math.abs(d.f.x - cam.x) + Math.abs(d.f.z - cam.z) < 260;
    }
  }

  rebuildBucket(b) {
    b.dirty = false;
    if (b.mesh) { this.game.scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; }
    if (!b.list.length) return;
    const all = new Geo(1);
    b.tri = [];
    const _m = new THREE.Matrix4();
    for (const p of b.list) {
      const g = this.geometryFor(p);
      const f = this.frame(p);
      _m.makeRotationY(f.ry).setPosition(f.x, f.y, f.z);
      const e = _m.elements;
      const pos = g.pos;
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1], z = pos[i + 2];
        all.pos.push(e[0] * x + e[8] * z + e[12], y + e[13], e[2] * x + e[10] * z + e[14]);
      }
      for (const c of g.col) all.col.push(c);
      const nt = pos.length / 9;
      for (let k = 0; k < nt; k++) b.tri.push(p);
    }
    const geo = all.build();
    b.mesh = new THREE.Mesh(geo, this.game.mat);
    b.mesh.castShadow = true;
    b.mesh.receiveShadow = true;
    b.mesh.userData.bucket = b;
    this.game.scene.add(b.mesh);
  }

  raycast(origin, dir, maxDist) {
    const meshes = [];
    for (const b of this.buckets.values()) if (b.mesh && Math.abs(b.cx - origin.x) < BK / 2 + maxDist + 2 && Math.abs(b.cz - origin.z) < BK / 2 + maxDist + 2) meshes.push(b.mesh);
    const doors = this.doors.filter((d) => Math.abs(d.f.x - origin.x) + Math.abs(d.f.z - origin.z) < maxDist + 4).map((d) => d.leaf);
    this.raycaster.set(origin, dir);
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects([...meshes, ...doors], false);
    if (!hits.length) return null;
    const h = hits[0];
    if (h.object.userData.door) return { door: h.object.userData.doorRef, t: h.distance, point: h.point };
    const b = h.object.userData.bucket;
    const piece = b.tri[h.faceIndex];
    const n = h.face.normal.clone();
    return { piece, t: h.distance, point: h.point, normal: n };
  }

  near(x, z, r, fn) {
    const i0 = Math.floor((x - r) / BK), i1 = Math.floor((x + r) / BK), j0 = Math.floor((z - r) / BK), j1 = Math.floor((z + r) / BK);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const b = this.buckets.get(`${i},${j}`);
      if (b) for (const p of b.list) { const c = Building.center(p); if (Math.abs(c.x - x) < r && Math.abs(c.z - z) < r) fn(p, c); }
    }
  }

  canEdit(p) {
    if (p.owner === 'player') return true;
    if (p.house && this.houses.get(p.house)?.owner === 'player') return true;
    return false;
  }

  // ---------- placement ----------
  // Work out where the chosen piece would go for what the player is looking at.
  plan(type, hit, yaw, rotOff) {
    const def = PIECES[type];
    const w = this.game.world;
    let P = hit.point.clone();
    if (hit.normal && Math.abs(hit.normal.y) < 0.5) P.addScaledVector(hit.normal, 0.12);
    const i = Math.floor(P.x / G), j = Math.floor(P.z / G);
    const levels = [];
    this.near(P.x, P.z, 7, (p) => {
      if (p.type === 'foundation' || isFloor(p.type)) levels.push({ y: p.y, p, top: false });
      if (isWall(p.type)) levels.push({ y: p.y + WALL_H, p, top: true });
    });
    const spec = { type, i, j, y: 0, rot: 0, e: 0, style: 'plank' };
    // default facing from where the player looks: rises away from the player
    const fdx = -Math.sin(yaw), fdz = -Math.cos(yaw);
    let faceRot = Math.abs(fdx) > Math.abs(fdz) ? (fdx > 0 ? 1 : 3) : (fdz > 0 ? 2 : 0);
    faceRot = (faceRot + rotOff) % 4;
    if (type === 'foundation') {
      let hi = -Infinity, lo = Infinity;
      for (const [dx, dz] of [[0.1, 0.1], [2.9, 0.1], [0.1, 2.9], [2.9, 2.9], [1.5, 1.5]]) { const h = w.height(i * G + dx, j * G + dz); hi = Math.max(hi, h); lo = Math.min(lo, h); }
      let y = hi + 0.25;
      let best = null;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const n = this.byKeyFind(`c:${i + di}:${j + dj}:`, 'f', 'foundation');
        // line up with a neighbour, as long as the ground here doesn't poke through
        for (const q of n) if (q.y >= hi + 0.08 && q.y - y < 1.6 && (best === null || Math.abs(q.y - y) < Math.abs(best - y))) best = q.y;
      }
      if (best !== null) y = best;
      spec.y = y;
      spec.ok = hi - lo < 5 && y - lo < 4.5;
      if (!spec.ok) spec.why = 'Too steep here';
      else if (this.byKeyFind(`c:${i}:${j}:`, 'f', 'foundation').some((q) => Math.abs(q.y - y) < 2.9)) { spec.ok = false; spec.why = 'There is already a foundation here'; }
    } else if (def.kind === 'cell') {
      const inCell = (p) => { const c = Building.center(p); return Math.abs(c.x - (i + 0.5) * G) < 3.1 && Math.abs(c.z - (j + 0.5) * G) < 3.1; };
      if (isFloor(type) || type === 'roof') {
        const cand = levels.filter((l) => l.top && inCell(l.p));
        if (isFloor(type)) this.near((i + 0.5) * G, (j + 0.5) * G, 3.2, (p) => { if (isFloor(p.type) || p.type === 'foundation') cand.push({ y: p.y }); });
        if (!cand.length) { spec.ok = false; spec.why = type === 'roof' ? 'Roofs go on top of walls' : 'Floors need walls or another floor beside them'; spec.y = P.y; }
        else {
          cand.sort((a, b) => Math.abs(a.y - P.y) - Math.abs(b.y - P.y));
          spec.y = type === 'roof' ? Math.max(...cand.filter((c) => Math.abs(c.y - cand[0].y) < 3.2).map((c) => c.y)) : cand[0].y;
          spec.ok = true;
        }
        spec.rot = faceRot;
      } else if (type === 'stairs') {
        const sup = [];
        this.near((i + 0.5) * G, (j + 0.5) * G, 1.6, (p) => { if ((isFloor(p.type) || p.type === 'foundation') && p.y <= P.y + 0.3) sup.push(p.y); });
        spec.y = sup.length ? Math.max(...sup) : w.height((i + 0.5) * G, (j + 0.5) * G);
        spec.rot = faceRot; spec.ok = true;
      }
    } else {
      // edges: nearest edge of the cell to the aim point
      const fx = P.x / G - i, fz = P.z / G - j;
      const opts = [[fz, 0, i, j], [1 - fz, 0, i, j + 1], [fx, 1, i, j], [1 - fx, 1, i + 1, j]];
      opts.sort((a, b) => a[0] - b[0]);
      const [, e, ei, ej] = opts[0];
      spec.e = e; spec.i = ei; spec.j = ej;
      const ec = Building.center(spec);
      if (type === 'gable') {
        const walls = levels.filter((l) => l.top && Math.hypot(Building.center(l.p).x - ec.x, Building.center(l.p).z - ec.z) < 0.2);
        if (!walls.length) { spec.ok = false; spec.why = 'Gables go on top of a wall'; spec.y = P.y; }
        else { spec.y = Math.max(...walls.map((l) => l.y)); spec.ok = true; }
        // high end toward the aim point along the edge, flipped with R
        const along = e === 0 ? fx : fz;
        spec.rot = ((along > 0.5 ? 0 : 1) + rotOff) % 2;
      } else {
        const sup = [];
        for (const l of levels) {
          const c = Building.center(l.p);
          const close = l.top ? Math.hypot(c.x - ec.x, c.z - ec.z) < 0.2 : Math.abs(c.x - ec.x) < 1.6 && Math.abs(c.z - ec.z) < 1.6;
          if (close && l.y <= P.y + 0.35) sup.push(l.y);
        }
        if (sup.length) spec.y = Math.max(...sup);
        else {
          const a = e === 0 ? [ec.x - 1.5, ec.z, ec.x + 1.5, ec.z] : [ec.x, ec.z - 1.5, ec.x, ec.z + 1.5];
          spec.y = Math.min(w.height(a[0], a[1]), w.height(a[2], a[3]), w.height(ec.x, ec.z)) - 0.05;
        }
        spec.ok = true;
      }
    }
    spec.style = type === 'stonewall' ? 'stone' : 'plank';
    if (spec.ok) {
      const key = Building.slotKey(spec);
      if (this.byKey.has(key)) { spec.ok = false; spec.why = 'Something is already there'; }
    }
    return spec;
  }

  byKeyFind(prefix, suffix, type) {
    const out = [];
    for (const [k, p] of this.byKey) if (k.startsWith(prefix) && k.endsWith(suffix) && p.type === type) out.push(p);
    return out;
  }

  showGhost(spec, affordable) {
    if (!spec) { this.ghost.visible = false; return; }
    const sig = `${spec.type}:${spec.rot}:${spec.e}:${spec.depth || ''}`;
    if (this.ghostSig !== sig) {
      this.ghostSig = sig;
      if (spec.type === 'foundation') spec.depth = 1.2;
      this.ghost.geometry.dispose();
      this.ghost.geometry = this.geometryFor({ ...spec, style: spec.style }).build();
    }
    const f = this.frame(spec);
    this.ghost.position.set(f.x, f.y + 0.01, f.z);
    this.ghost.rotation.set(0, f.ry, 0);
    this.ghostMat.color.set(spec.ok && affordable ? 0x66ff88 : 0xff5544);
    this.ghost.visible = true;
  }

  // ---------- saving ----------
  serialize() {
    const mine = [];
    for (const p of this.pieces.values()) if (!p.town) mine.push([p.type, p.i, p.j, p.e || 0, +p.y.toFixed(3), p.rot || 0, p.style || 'plank']);
    const houses = [];
    for (const [id, h] of this.houses) if (h.owner === 'player') houses.push(id);
    return { mine, removed: [...this.removedTown], houses };
  }

  loadPlayer(s) {
    if (!s) return;
    for (const r of s.mine || []) this.add({ type: r[0], i: r[1], j: r[2], e: r[3], y: r[4], rot: r[5], style: r[6] }, { quiet: true });
    for (const id of s.houses || []) { const h = this.houses.get(id); if (h) h.owner = 'player'; }
    for (const id of s.removed || []) { const p = this.pieces.get(id); if (p) this.remove(p); }
  }
}
