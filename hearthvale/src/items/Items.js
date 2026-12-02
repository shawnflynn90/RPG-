// Every kind of thing that can exist as a loose object in the world: what it is called, how heavy it is,
// what it is worth, what it does, and what it looks like. Models are built lying down at the origin (long
// things along +x, tools with the handle at -x and the working end at +x), then centred with the base at y=0.
import { Geo, C } from '../core/Geo.js';
import { BOOKS } from '../world/Lore.js';

const H = Math.PI / 2;
const RUST = [0.5, 0.3, 0.18];
const BRASS = [0.78, 0.6, 0.28], LEATHER = [0.36, 0.22, 0.13], ASH = [0.62, 0.47, 0.3], STEEL = [0.78, 0.8, 0.84], DARKSTEEL = [0.5, 0.52, 0.56];

// ---------- model helpers ----------
function handle(g, x0, x1, r = 0.02, color = ASH) {
  g.cyl(r * 0.9, r, x1 - x0, 7, { x: (x0 + x1) / 2, y: r, rz: H, color });
}
// a flat shape lying on the ground: outline given as (x, z) pairs, `t` thick, resting at height y
function flat(g, pts, t, y, color, vary = 0.05) {
  g.prism(pts, t, { y: y + t / 2, rx: H, color, vary });
}
function plate(g, x, z, r = 0.16) {
  g.cyl(r, r * 0.82, 0.025, 12, { x, y: 0.0125, z, color: [0.9, 0.88, 0.82], vary: 0.02 });
  g.cyl(r * 0.7, r * 0.7, 0.002, 12, { x, y: 0.026, z, color: [0.83, 0.8, 0.74], vary: 0 });
}
function bowl(g, liquid, bits) {
  g.cyl(0.13, 0.08, 0.09, 12, { y: 0.045, color: [0.55, 0.38, 0.22], vary: 0.04 });
  g.cyl(0.115, 0.115, 0.006, 12, { y: 0.085, color: liquid, vary: 0.02 });
  for (let i = 0; i < (bits?.length ? 7 : 0); i++) g.box(0.03, 0.02, 0.03, { x: Math.cos(i * 2.3) * 0.06, y: 0.09, z: Math.sin(i * 2.3) * 0.06, ry: i, color: bits[i % bits.length] });
}
function pie(g, fill) {
  g.cyl(0.17, 0.14, 0.05, 14, { y: 0.025, color: [0.82, 0.6, 0.32] });
  g.cyl(0.16, 0.16, 0.012, 14, { y: 0.056, color: fill, vary: 0.02 });
  // lattice crust
  for (let k = -2; k <= 2; k++) {
    g.box(0.3 - Math.abs(k) * 0.07, 0.012, 0.022, { y: 0.066, z: k * 0.055, color: [0.88, 0.66, 0.36] });
    g.box(0.022, 0.014, 0.3 - Math.abs(k) * 0.07, { y: 0.068, x: k * 0.055, color: [0.88, 0.66, 0.36] });
  }
  g.cyl(0.175, 0.175, 0.02, 14, { y: 0.06, color: [0.86, 0.63, 0.33] }); // rim
}
function pouch(g, tie) {
  g.sphere(0.07, { y: 0.06, sy: 0.85, color: [0.72, 0.64, 0.5] });
  g.cyl(0.025, 0.04, 0.035, 7, { y: 0.125, color: [0.72, 0.64, 0.5] });
  g.cyl(0.03, 0.03, 0.012, 7, { y: 0.11, color: tie });
}
function fishBody(g, col, fin, y = 0) {
  g.sphere(0.14, { y: 0.055 + y, sx: 1.9, sy: 0.42, sz: 0.5, color: col });
  g.sphere(0.1, { x: 0.08, y: 0.045 + y, sx: 1.6, sy: 0.3, sz: 0.48, color: col.map((c) => c * 1.12) }); // pale belly
  g.tris([0, 0, 0, 0.12, 0.09, 0, 0.12, -0.09, 0, 0, 0, 0, 0.12, -0.09, 0, 0.12, 0.09, 0], { x: -0.37 + 0.12, y: 0.055 + y, ry: Math.PI, color: fin });
  g.tris([0, 0, 0, 0.14, 0, 0, 0.05, 0.07, 0, 0, 0, 0, 0.05, 0.07, 0, 0.14, 0, 0], { x: -0.06, y: 0.1 + y, color: fin }); // dorsal fin
  for (const s of [-1, 1]) g.sphere(0.014, { x: 0.21, y: 0.07 + y, z: s * 0.045, color: C.black }); // eyes
}

function potion(name, color, value) {
  return { name, w: 0.4, value, cat: 'potion', model: (g) => {
    g.sphere(0.06, { y: 0.06, color: [0.85, 0.92, 0.95], vary: 0 });
    g.sphere(0.052, { y: 0.058, sy: 0.85, color, vary: 0 });
    g.cyl(0.018, 0.022, 0.06, 8, { y: 0.13, color: [0.85, 0.92, 0.95], vary: 0 });
    g.cyl(0.02, 0.016, 0.025, 8, { y: 0.17, color: [0.6, 0.45, 0.3] });
  } };
}

export const ITEMS = {
  // ----- materials -----
  log: { name: 'Log', w: 12, value: 4, cat: 'material', model: (g) => {
    g.cyl(0.2, 0.21, 1.8, 9, { y: 0.21, rz: H, color: C.bark, vary: 0.12 });
    for (const x of [-0.905, 0.905]) { g.cyl(0.175, 0.175, 0.012, 9, { x, y: 0.21, rz: H, color: [0.82, 0.68, 0.46] }); g.cyl(0.08, 0.08, 0.014, 9, { x, y: 0.21, rz: H, color: [0.72, 0.56, 0.36] }); }
    g.cyl(0.04, 0.05, 0.25, 5, { x: 0.3, y: 0.38, z: 0.08, rx: 0.5, color: C.bark }); // a branch stub
  } },
  plank: { name: 'Plank', w: 2, value: 2, cat: 'material', model: (g) => {
    g.block(1.4, 0.05, 0.24, { color: C.plank, vary: 0.03 });
    for (const z of [-0.07, 0.02, 0.08]) g.box(1.2 - Math.abs(z) * 2, 0.004, 0.008, { y: 0.051, z, color: [0.6, 0.44, 0.27], vary: 0 });
    g.cyl(0.012, 0.012, 0.004, 6, { x: 0.3, y: 0.051, z: -0.03, color: [0.45, 0.3, 0.18] }); // knot
  } },
  firewood: { name: 'Firewood', w: 1, value: 1, cat: 'material', fuel: 1, model: (g) => {
    g.prism([-0.07, 0, 0.07, 0, 0.05, 0.1, -0.05, 0.1], 0.45, { ry: H, color: [0.85, 0.7, 0.48] });
    g.prism([-0.05, 0.1, 0.05, 0.1, 0.0, 0.125], 0.452, { ry: H, color: C.bark });
  } },
  stick: { name: 'Stick', w: 0.3, value: 1, cat: 'material', model: (g) => { g.cyl(0.022, 0.03, 0.9, 6, { y: 0.03, rz: H, color: C.bark }); g.cyl(0.01, 0.016, 0.22, 5, { x: 0.18, y: 0.05, z: 0.06, rz: H, ry: 0.7, color: C.bark }); g.ico(0.03, { x: 0.45, y: 0.04, color: C.leaf2 }); } },
  rope: { name: 'Rope', w: 0.5, value: 4, cat: 'material', model: null },
  stone: { name: 'Stone', w: 2, value: 1, cat: 'material', model: (g) => g.dodec(0.14, { y: 0.1, sx: 1.2, sy: 0.72, color: C.rock, jitter: 0.06 }) },
  iron_ore: { name: 'Iron ore', w: 3, value: 6, cat: 'material', model: (g) => {
    g.dodec(0.15, { y: 0.11, sy: 0.75, color: [0.4, 0.36, 0.34], jitter: 0.06 });
    for (let i = 0; i < 5; i++) g.box(0.05, 0.04, 0.05, { x: Math.cos(i * 1.3) * 0.09, y: 0.12 + (i % 2) * 0.05, z: Math.sin(i * 1.3) * 0.09, rx: i, ry: i * 2, color: [0.72, 0.38, 0.2] });
  } },
  iron_ingot: { name: 'Iron bar', w: 2, value: 15, cat: 'material', model: (g) => g.prism([-0.15, 0, 0.15, 0, 0.12, 0.07, -0.12, 0.07], 0.12, { color: DARKSTEEL, vary: 0.04 }) },
  hide: { name: 'Hide', w: 2, value: 8, cat: 'material', model: (g) => flat(g, [-0.4, -0.2, -0.1, -0.3, 0.2, -0.25, 0.45, -0.1, 0.4, 0.2, 0.1, 0.3, -0.25, 0.25, -0.45, 0.05], 0.03, 0, [0.6, 0.42, 0.27], 0.1) },
  leather: { name: 'Leather', w: 1, value: 18, cat: 'material', model: (g) => { g.cyl(0.08, 0.08, 0.5, 10, { y: 0.08, rz: H, color: [0.48, 0.28, 0.15] }); g.cyl(0.082, 0.082, 0.03, 10, { x: 0.1, y: 0.08, rz: H, color: C.cloth }); } },
  herbs: { name: 'Herbs', w: 0.1, value: 3, cat: 'food', food: 2, model: (g) => { for (let i = 0; i < 6; i++) g.cyl(0.006, 0.008, 0.22, 4, { x: -0.05 + i * 0.02, y: 0.01, z: (i % 2) * 0.02, rz: H + (i - 3) * 0.08, color: [0.35, 0.55, 0.2] }); for (let i = 0; i < 9; i++) g.ico(0.03, { x: 0.1 + (i % 3) * 0.03, y: 0.025, z: (i - 4) * 0.015, sy: 0.5, color: [0.38, 0.62, 0.26] }); g.cyl(0.02, 0.02, 0.03, 6, { x: -0.06, y: 0.012, rz: H, color: C.cloth }); } },

  // ----- produce -----
  berries: { name: 'Berries', w: 0.2, value: 2, cat: 'food', food: 6, model: (g) => {
    g.cyl(0.1, 0.07, 0.06, 10, { y: 0.03, color: [0.66, 0.5, 0.3] }); // small basket
    for (let i = 0; i < 10; i++) g.ico(0.028, { x: Math.cos(i * 2.4) * 0.055 * (i % 3) * 0.6, y: 0.07 + (i % 2) * 0.02, z: Math.sin(i * 2.4) * 0.055 * (i % 3) * 0.6, color: i % 3 ? C.berry : [0.25, 0.15, 0.45] });
  } },
  apple: { name: 'Apple', w: 0.2, value: 2, cat: 'food', food: 8, model: (g) => { g.sphere(0.065, { y: 0.06, sy: 0.9, color: C.apple }); g.cyl(0.004, 0.005, 0.035, 4, { y: 0.13, rz: 0.2, color: C.bark }); g.tris([0, 0, 0, 0.05, 0.02, 0.02, 0.06, 0, 0], { x: 0.005, y: 0.14, color: C.leaf2 }); } },
  mushroom: { name: 'Mushroom', w: 0.1, value: 2, cat: 'food', food: 4, model: (g) => { g.cyl(0.025, 0.035, 0.09, 7, { y: 0.045, color: [0.94, 0.92, 0.86] }); g.sphere(0.075, { y: 0.1, sy: 0.55, color: C.mush }); for (let i = 0; i < 5; i++) g.sphere(0.012, { x: Math.cos(i * 1.3) * 0.045, y: 0.13, z: Math.sin(i * 1.3) * 0.045, color: C.white }); } },
  wheat: { name: 'Wheat', w: 0.5, value: 2, cat: 'crop', model: (g) => {
    for (let i = 0; i < 7; i++) { const z = (i - 3) * 0.018, y = 0.03 + (i % 2) * 0.02; g.cyl(0.006, 0.006, 0.7, 4, { x: -0.1, y, z, rz: H, color: C.straw }); g.cyl(0.018, 0.008, 0.15, 5, { x: 0.32, y, z, rz: H, color: C.wheat }); }
    g.cyl(0.05, 0.05, 0.04, 8, { x: -0.05, y: 0.04, rz: H, color: [0.55, 0.4, 0.2] });
  } },
  flour: { name: 'Flour', w: 1, value: 6, cat: 'material', model: (g) => { g.sphere(0.15, { y: 0.13, sy: 0.9, color: [0.92, 0.9, 0.84] }); g.cyl(0.05, 0.08, 0.08, 8, { y: 0.28, color: [0.92, 0.9, 0.84] }); g.cyl(0.055, 0.055, 0.02, 8, { y: 0.27, color: [0.55, 0.4, 0.2] }); g.box(0.1, 0.06, 0.005, { y: 0.15, z: 0.145, color: [0.6, 0.5, 0.35] }); } },
  carrot: { name: 'Carrot', w: 0.2, value: 3, cat: 'food', food: 6, model: (g) => { g.cone(0.035, 0.22, 7, { x: 0.05, y: 0.035, rz: -H, color: C.carrot }); for (let i = 0; i < 3; i++) g.cone(0.015, 0.14, 4, { x: -0.12, y: 0.04, z: (i - 1) * 0.02, rz: H + (i - 1) * 0.2, color: C.green }); } },
  potato: { name: 'Potato', w: 0.3, value: 2, cat: 'food', food: 3, model: (g) => g.dodec(0.065, { y: 0.045, sx: 1.3, sy: 0.75, color: C.potato, jitter: 0.02 }) },
  raw_fish: { name: 'Raw fish', w: 0.6, value: 6, cat: 'food', food: 3, model: (g) => fishBody(g, [0.55, 0.62, 0.68], [0.45, 0.5, 0.55]) },
  raw_meat: { name: 'Raw meat', w: 1, value: 8, cat: 'food', food: 2, model: (g) => {
    flat(g, [-0.13, -0.08, 0.1, -0.1, 0.15, 0.0, 0.1, 0.09, -0.12, 0.08], 0.06, 0, [0.72, 0.22, 0.22]);
    flat(g, [-0.13, 0.08, 0.1, 0.09, 0.1, 0.11, -0.12, 0.1], 0.062, 0, [0.95, 0.9, 0.82]); // fat
    g.cyl(0.02, 0.02, 0.012, 8, { x: 0.02, y: 0.062, color: [0.95, 0.94, 0.9] }); // bone
  } },
  egg: { name: 'Egg', w: 0.1, value: 2, cat: 'food', food: 3, model: (g) => g.sphere(0.035, { y: 0.04, sy: 1.3, color: [0.93, 0.87, 0.75] }) },

  // ----- dishes -----
  bread: { name: 'Bread', w: 0.5, value: 14, cat: 'dish', food: 30, model: (g) => { g.sphere(0.16, { y: 0.07, sx: 1.5, sy: 0.55, color: [0.78, 0.52, 0.25] }); for (let k = -1; k <= 1; k++) g.box(0.035, 0.02, 0.17, { x: k * 0.08, y: 0.15, ry: 0.5, color: [0.92, 0.78, 0.52] }); } },
  cooked_fish: { name: 'Grilled fish', w: 0.6, value: 14, cat: 'dish', food: 25, model: (g) => { plate(g, 0, 0, 0.22); fishBody(g, [0.72, 0.48, 0.24], [0.55, 0.35, 0.18], 0.025); g.box(0.02, 0.005, 0.12, { x: 0.05, y: 0.12, color: [0.35, 0.2, 0.1] }); g.box(0.02, 0.005, 0.12, { x: -0.05, y: 0.12, color: [0.35, 0.2, 0.1] }); } },
  roast_meat: { name: 'Roast meat', w: 0.8, value: 18, cat: 'dish', food: 35, model: (g) => { plate(g, 0, 0, 0.2); g.sphere(0.1, { x: -0.03, y: 0.09, sx: 1.4, sy: 0.75, color: [0.5, 0.27, 0.13] }); g.cyl(0.018, 0.018, 0.14, 6, { x: 0.13, y: 0.08, rz: H, color: [0.95, 0.93, 0.88] }); g.sphere(0.025, { x: 0.2, y: 0.08, color: [0.95, 0.93, 0.88] }); g.ico(0.03, { x: -0.12, y: 0.05, z: 0.1, color: C.green }); } },
  baked_potato: { name: 'Baked potato', w: 0.3, value: 6, cat: 'dish', food: 18, model: (g) => { g.dodec(0.075, { y: 0.05, sx: 1.3, sy: 0.75, color: [0.45, 0.32, 0.18], jitter: 0.02 }); g.box(0.07, 0.015, 0.05, { y: 0.1, color: [0.98, 0.9, 0.55] }); g.box(0.03, 0.012, 0.03, { y: 0.11, color: [1, 0.85, 0.3] }); } },
  grilled_mushroom: { name: 'Mushroom skewer', w: 0.2, value: 6, cat: 'dish', food: 12, model: (g) => { g.cyl(0.006, 0.006, 0.42, 4, { y: 0.045, rz: H, color: C.wood }); for (let i = 0; i < 4; i++) g.sphere(0.04, { x: -0.12 + i * 0.08, y: 0.05, sy: 0.7, color: [0.55, 0.36, 0.2] }); } },
  stew: { name: 'Hearty stew', w: 1, value: 30, cat: 'dish', food: 60, model: (g) => bowl(g, [0.5, 0.27, 0.14], [C.carrot, [0.6, 0.3, 0.2], [0.85, 0.75, 0.5]]) },
  mushroom_soup: { name: 'Mushroom soup', w: 0.8, value: 16, cat: 'dish', food: 40, model: (g) => bowl(g, [0.72, 0.62, 0.46], [[0.5, 0.35, 0.22]]) },
  fish_chowder: { name: 'Fish chowder', w: 1, value: 28, cat: 'dish', food: 55, model: (g) => bowl(g, [0.92, 0.88, 0.74], [[0.95, 0.75, 0.6], [0.85, 0.75, 0.5]]) },
  carrot_soup: { name: 'Carrot soup', w: 0.8, value: 14, cat: 'dish', food: 32, model: (g) => bowl(g, [0.95, 0.55, 0.2], [C.green]) },
  omelette: { name: 'Omelette', w: 0.4, value: 10, cat: 'dish', food: 24, model: (g) => { plate(g, 0, 0, 0.18); flat(g, [-0.12, -0.05, 0.0, -0.09, 0.12, -0.05, 0.12, 0.04, 0, 0.08, -0.12, 0.04], 0.03, 0.025, [0.98, 0.82, 0.35]); g.ico(0.02, { x: 0.03, y: 0.06, color: C.green }); } },
  berry_pie: { name: 'Berry pie', w: 0.8, value: 26, cat: 'dish', food: 45, model: (g) => pie(g, [0.45, 0.08, 0.25]) },
  apple_pie: { name: 'Apple pie', w: 0.8, value: 26, cat: 'dish', food: 45, model: (g) => pie(g, [0.85, 0.62, 0.28]) },
  fish_pie: { name: 'Fish pie', w: 0.9, value: 32, cat: 'dish', food: 55, model: (g) => { pie(g, [0.92, 0.86, 0.7]); fishBody(g, [0.85, 0.6, 0.35], [0.7, 0.45, 0.25], 0.03); } },
  herbal_tea: { name: 'Herbal tea', w: 0.4, value: 8, cat: 'dish', food: 6, heal: 30, model: (g) => { g.cyl(0.05, 0.045, 0.09, 10, { y: 0.045, color: [0.9, 0.88, 0.82] }); g.cyl(0.044, 0.044, 0.004, 10, { y: 0.087, color: [0.55, 0.55, 0.2] }); g.prism([0, 0, 0.035, 0, 0.035, 0.05, 0, 0.05, 0, 0.04, 0.025, 0.04, 0.025, 0.01, 0, 0.01], 0.012, { x: 0.045, y: 0.02, color: [0.9, 0.88, 0.82] }); } },
  ale: { name: 'Ale', w: 0.8, value: 9, cat: 'dish', food: 8, drink: true, model: (g) => { g.cyl(0.06, 0.065, 0.16, 10, { y: 0.08, color: [0.55, 0.38, 0.22] }); for (const y of [0.03, 0.13]) g.cyl(0.067, 0.067, 0.012, 10, { y, color: DARKSTEEL }); g.cyl(0.062, 0.062, 0.03, 10, { y: 0.17, color: [0.98, 0.95, 0.85] }); g.prism([0, 0, 0.05, 0, 0.05, 0.11, 0, 0.11, 0, 0.09, 0.03, 0.09, 0.03, 0.02, 0, 0.02], 0.018, { x: 0.06, y: 0.03, color: [0.55, 0.38, 0.22] }); } },
  cider: { name: 'Cider', w: 0.9, value: 11, cat: 'dish', food: 8, drink: true, model: (g) => { g.cyl(0.055, 0.06, 0.2, 10, { y: 0.1, color: [0.35, 0.5, 0.3] }); g.cyl(0.02, 0.04, 0.06, 8, { y: 0.23, color: [0.35, 0.5, 0.3] }); g.cyl(0.018, 0.018, 0.03, 6, { y: 0.27, color: [0.7, 0.55, 0.35] }); g.box(0.07, 0.07, 0.005, { y: 0.1, z: 0.057, color: [0.95, 0.9, 0.75] }); } },
  berry_wine: { name: 'Berry wine', w: 0.9, value: 22, cat: 'dish', food: 8, drink: true, model: (g) => { g.cyl(0.055, 0.06, 0.2, 10, { y: 0.1, color: [0.35, 0.06, 0.15] }); g.cyl(0.018, 0.04, 0.08, 8, { y: 0.24, color: [0.35, 0.06, 0.15] }); g.cyl(0.02, 0.02, 0.03, 6, { y: 0.29, color: [0.6, 0.45, 0.3] }); g.box(0.07, 0.06, 0.005, { y: 0.1, z: 0.057, color: [0.9, 0.82, 0.55] }); } },

  // ----- seeds -----
  wheat_seeds: { name: 'Wheat seeds', w: 0.1, value: 2, cat: 'seed', grows: 'wheat', model: (g) => pouch(g, C.wheat) },
  carrot_seeds: { name: 'Carrot seeds', w: 0.1, value: 3, cat: 'seed', grows: 'carrot', model: (g) => pouch(g, C.carrot) },
  sapling: { name: 'Sapling', w: 1, value: 4, cat: 'seed', tree: 'oak', model: (g) => { g.sphere(0.1, { y: 0.08, sy: 0.8, color: [0.6, 0.48, 0.32] }); g.cyl(0.012, 0.018, 0.45, 5, { y: 0.35, color: C.bark }); g.ico(0.08, { y: 0.55, color: C.leaf2 }); g.ico(0.06, { x: 0.06, y: 0.45, color: C.leaf }); } },
  pine_cone: { name: 'Pine cone', w: 0.1, value: 2, cat: 'seed', tree: 'pine', model: (g) => { for (let k = 0; k < 5; k++) g.cone(0.045 - k * 0.006, 0.03, 7, { x: -0.04 + k * 0.022, y: 0.045, rz: -H, color: [0.48, 0.32, 0.18] }); } },

  // ----- tools -----
  axe: { name: 'Axe', w: 2, value: 40, cat: 'tool', tool: 'axe', model: (g) => {
    handle(g, -0.4, 0.42, 0.019);
    g.box(0.12, 0.05, 0.05, { x: 0.36, y: 0.025, color: DARKSTEEL }); // eye
    flat(g, [0.31, 0.02, 0.41, 0.02, 0.43, 0.08, 0.48, 0.17, 0.23, 0.17, 0.29, 0.08], 0.03, 0.01, DARKSTEEL);
    g.box(0.25, 0.034, 0.018, { x: 0.355, y: 0.025, z: 0.165, color: STEEL }); // sharpened edge
    g.cyl(0.022, 0.022, 0.08, 7, { x: -0.35, y: 0.02, rz: H, color: LEATHER });
  }, view: { ry: 0 } },
  pickaxe: { name: 'Pickaxe', w: 3, value: 55, cat: 'tool', tool: 'pickaxe', model: (g) => {
    handle(g, -0.4, 0.4, 0.02);
    g.box(0.07, 0.06, 0.08, { x: 0.37, y: 0.03, color: DARKSTEEL });
    g.cone(0.028, 0.3, 6, { x: 0.37, y: 0.03, z: 0.19, rx: H + 0.15, color: DARKSTEEL });
    g.cone(0.028, 0.3, 6, { x: 0.37, y: 0.03, z: -0.19, rx: -H - 0.15, color: DARKSTEEL });
    g.cyl(0.023, 0.023, 0.08, 7, { x: -0.35, y: 0.02, rz: H, color: LEATHER });
  }, view: { ry: 0 } },
  hammer: { name: 'Hammer', w: 1.5, value: 30, cat: 'tool', tool: 'hammer', model: (g) => {
    handle(g, -0.25, 0.27, 0.017);
    g.box(0.06, 0.06, 0.14, { x: 0.25, y: 0.03, color: DARKSTEEL });
    g.cyl(0.035, 0.035, 0.03, 8, { x: 0.25, y: 0.03, z: 0.08, rx: H, color: STEEL });
    flat(g, [0.23, -0.07, 0.27, -0.07, 0.27, -0.12, 0.24, -0.17, 0.23, -0.12], 0.04, 0.01, DARKSTEEL); // claw
  }, view: { ry: 0 } },
  hoe: { name: 'Hoe', w: 1.5, value: 30, cat: 'tool', tool: 'hoe', model: (g) => {
    handle(g, -0.5, 0.5, 0.018);
    g.box(0.05, 0.03, 0.1, { x: 0.49, y: 0.02, z: 0.05, color: DARKSTEEL });
    flat(g, [0.42, 0.09, 0.56, 0.09, 0.55, 0.19, 0.43, 0.19], 0.012, 0.015, DARKSTEEL);
    g.box(0.13, 0.014, 0.01, { x: 0.49, y: 0.021, z: 0.19, color: STEEL });
  }, view: { ry: 0 } },
  fishing_rod: { name: 'Fishing rod', w: 1, value: 15, cat: 'tool', tool: 'rod', model: (g) => {
    g.cyl(0.005, 0.016, 1.7, 6, { x: 0.25, y: 0.02, rz: H, color: [0.65, 0.5, 0.3] });
    g.cyl(0.022, 0.022, 0.25, 8, { x: -0.48, y: 0.022, rz: H, color: [0.72, 0.58, 0.4] }); // cork grip
    g.cyl(0.045, 0.045, 0.03, 10, { x: -0.3, y: 0.05, rx: H, color: [0.35, 0.3, 0.25] }); // reel
    g.box(0.008, 0.008, 0.06, { x: -0.3, y: 0.05, z: 0.045, color: C.black });
    for (const x of [0.1, 0.45, 0.8]) g.cyl(0.012, 0.012, 0.004, 6, { x, y: 0.035, rz: H, color: DARKSTEEL });
  }, view: { ry: 0.5 } },
  sword: { name: 'Sword', w: 2.5, value: 70, cat: 'tool', tool: 'sword', model: (g) => {
    flat(g, [0.0, -0.025, 0.68, -0.02, 0.76, 0.0, 0.68, 0.02, 0.0, 0.025], 0.012, 0.02, STEEL, 0.02); // blade
    g.box(0.52, 0.016, 0.01, { x: 0.3, y: 0.026, color: [0.6, 0.62, 0.66], vary: 0 }); // fuller
    g.box(0.035, 0.03, 0.2, { x: -0.015, y: 0.026, color: BRASS }); // crossguard
    for (const z of [-0.105, 0.105]) g.sphere(0.018, { x: -0.015, y: 0.026, z, color: BRASS });
    g.cyl(0.017, 0.017, 0.15, 8, { x: -0.11, y: 0.026, rz: H, color: LEATHER });
    for (let k = 0; k < 4; k++) g.cyl(0.0185, 0.0185, 0.008, 8, { x: -0.16 + k * 0.035, y: 0.026, rz: H, color: [0.25, 0.15, 0.08] });
    g.sphere(0.028, { x: -0.205, y: 0.026, color: BRASS }); // pommel
  }, view: { ry: 0.9 } },
  knife: { name: 'Hunting knife', w: 0.4, value: 25, cat: 'tool', tool: 'knife', model: (g) => {
    flat(g, [0.0, -0.016, 0.2, -0.012, 0.25, 0.012, 0.0, 0.016], 0.008, 0.012, STEEL, 0.02);
    g.box(0.015, 0.02, 0.06, { x: -0.005, y: 0.016, color: BRASS });
    g.cyl(0.016, 0.014, 0.11, 7, { x: -0.07, y: 0.016, rz: H, color: [0.42, 0.28, 0.16] });
  }, view: { ry: 0.9 } },
  // ----- fish of the valley (most bites are plain fish; these turn up by place, hour and weather)
  trout: { name: 'Trout', w: 0.7, value: 12, cat: 'food', food: 4, desc: 'Speckled and quick. Lakes and streams, by day.', model: (g) => fishBody(g, [0.52, 0.55, 0.42], [0.62, 0.38, 0.3]) },
  eel: { name: 'Eel', w: 0.8, value: 14, cat: 'food', food: 4, desc: 'They bite after dark.', model: (g) => { for (let k = 0; k < 5; k++) g.sphere(0.06, { x: -0.2 + k * 0.1, y: 0.04, z: Math.sin(k * 1.2) * 0.05, sx: 1.3, sy: 0.6, color: [0.25, 0.27, 0.2] }); g.sphere(0.01, { x: 0.22, y: 0.06, z: 0.02, color: C.black }); } },
  pike: { name: 'Pike', w: 1.4, value: 26, cat: 'food', food: 6, desc: 'A long green killer. Rare, and a fight to land.', model: (g) => { fishBody(g, [0.36, 0.45, 0.3], [0.5, 0.45, 0.25]); g.box(0.12, 0.03, 0.05, { x: 0.27, y: 0.05, color: [0.36, 0.45, 0.3] }); } },
  golden_carp: { name: 'Golden carp', w: 1, value: 120, cat: 'goods', desc: 'They say it only rises in the rain. The gentry pay a fortune for one.', model: (g) => fishBody(g, [0.95, 0.68, 0.18], [1.0, 0.8, 0.3]) },
  // ----- more from the fields
  cabbage: { name: 'Cabbage', w: 0.6, value: 4, cat: 'food', food: 5, model: (g) => { g.ico(0.1, { y: 0.09, color: [0.55, 0.75, 0.4] }); for (let k = 0; k < 5; k++) g.ico(0.07, { x: Math.cos(k * 1.26) * 0.06, y: 0.07, z: Math.sin(k * 1.26) * 0.06, sy: 0.6, color: [0.4, 0.62, 0.3] }); } },
  onion: { name: 'Onion', w: 0.2, value: 3, cat: 'food', food: 2, model: (g) => { g.sphere(0.05, { y: 0.045, sy: 0.9, color: [0.78, 0.55, 0.35] }); g.cone(0.015, 0.06, 5, { y: 0.11, color: [0.55, 0.65, 0.3] }); } },
  cabbage_seeds: { name: 'Cabbage seeds', w: 0.1, value: 3, cat: 'seed', grows: 'cabbage', model: (g) => pouch(g, [0.4, 0.62, 0.3]) },
  onion_sets: { name: 'Onion sets', w: 0.1, value: 3, cat: 'seed', grows: 'onion', model: (g) => pouch(g, [0.78, 0.55, 0.35]) },
  // ----- more from the kitchen
  grilled_trout: { name: 'Grilled trout', w: 0.7, value: 26, cat: 'dish', food: 32, model: (g) => { plate(g, 0, 0, 0.22); fishBody(g, [0.7, 0.5, 0.3], [0.55, 0.35, 0.2], 0.025); } },
  eel_stew: { name: 'Eel stew', w: 1, value: 34, cat: 'dish', food: 55, model: (g) => bowl(g, [0.42, 0.36, 0.22], [[0.3, 0.3, 0.22], C.potato, [0.85, 0.7, 0.45]]) },
  baked_pike: { name: 'Baked pike with herbs', w: 1.3, value: 60, cat: 'dish', food: 70, model: (g) => { plate(g, 0, 0, 0.24); fishBody(g, [0.62, 0.5, 0.3], [0.5, 0.4, 0.2], 0.025); for (let k = 0; k < 4; k++) g.box(0.03, 0.01, 0.03, { x: -0.1 + k * 0.07, y: 0.13, color: [0.3, 0.55, 0.2] }); } },
  cabbage_soup: { name: 'Cabbage soup', w: 1, value: 18, cat: 'dish', food: 38, model: (g) => bowl(g, [0.6, 0.62, 0.38], [[0.5, 0.7, 0.35], C.potato]) },
  onion_soup: { name: 'Onion soup', w: 1, value: 20, cat: 'dish', food: 40, model: (g) => { bowl(g, [0.55, 0.36, 0.18], []); g.cyl(0.08, 0.08, 0.02, 10, { y: 0.095, color: [0.85, 0.7, 0.4] }); } },
  herb_bread: { name: 'Herb bread', w: 0.5, value: 20, cat: 'dish', food: 34, model: (g) => { g.sphere(0.16, { y: 0.07, sx: 1.5, sy: 0.55, color: [0.74, 0.5, 0.25] }); for (let k = 0; k < 5; k++) g.box(0.02, 0.01, 0.02, { x: -0.12 + k * 0.06, y: 0.15, color: [0.3, 0.5, 0.2] }); } },
  fish_skewer: { name: 'Fish skewer', w: 0.4, value: 9, cat: 'dish', food: 16, model: (g) => { g.cyl(0.006, 0.006, 0.5, 4, { y: 0.02, rz: H, color: C.wood }); for (let k = 0; k < 3; k++) g.box(0.07, 0.05, 0.05, { x: -0.1 + k * 0.1, y: 0.02, color: [0.75, 0.52, 0.28] }); } },
  porridge: { name: 'Honey porridge', w: 0.8, value: 14, cat: 'dish', food: 34, model: (g) => { bowl(g, [0.9, 0.85, 0.7], []); g.cyl(0.03, 0.03, 0.01, 8, { y: 0.095, color: [0.95, 0.72, 0.25] }); } },
  roast_vegetables: { name: 'Roast vegetables', w: 1, value: 22, cat: 'dish', food: 42, model: (g) => { plate(g, 0, 0, 0.2); for (let k = 0; k < 7; k++) g.ico(0.035, { x: Math.cos(k * 0.9) * 0.08, y: 0.05, z: Math.sin(k * 0.9) * 0.08, color: [C.carrot, C.potato, [0.78, 0.55, 0.35]][k % 3] }); } },
  shepherds_pie: { name: 'Shepherd\'s pie', w: 1.4, value: 48, cat: 'dish', food: 75, model: (g) => { g.box(0.3, 0.07, 0.22, { y: 0.035, color: [0.55, 0.35, 0.2] }); g.box(0.28, 0.03, 0.2, { y: 0.08, color: [0.92, 0.82, 0.55] }); } },
  herbal_tea: { name: 'Herbal tea', w: 0.4, value: 8, cat: 'dish', food: 4, drink: true, desc: 'Soothing. Folk swear by it for a cough.', model: (g) => { g.cyl(0.045, 0.04, 0.08, 10, { y: 0.04, color: [0.92, 0.9, 0.85] }); g.cyl(0.04, 0.04, 0.004, 10, { y: 0.075, color: [0.7, 0.62, 0.3] }); } },
  spiced_cider: { name: 'Spiced cider', w: 0.9, value: 16, cat: 'dish', food: 10, drink: true, model: (g) => { g.cyl(0.06, 0.065, 0.16, 10, { y: 0.08, color: [0.62, 0.4, 0.22] }); g.cyl(0.055, 0.055, 0.004, 10, { y: 0.16, color: [0.8, 0.5, 0.2] }); } },
  mulled_wine: { name: 'Mulled wine', w: 1, value: 26, cat: 'dish', food: 8, drink: true, desc: 'Warms you to your boots on a wet night.', model: (g) => { g.cyl(0.06, 0.065, 0.16, 10, { y: 0.08, color: [0.4, 0.25, 0.2] }); g.cyl(0.055, 0.055, 0.004, 10, { y: 0.16, color: [0.45, 0.08, 0.14] }); } },
  // ----- from the wild, and the workbench
  fox_pelt: { name: 'Fox pelt', w: 1, value: 22, cat: 'material', model: (g) => { g.block(0.55, 0.03, 0.28, { y: 0.015, color: [0.78, 0.4, 0.15], vary: 0.1 }); g.block(0.25, 0.031, 0.08, { x: 0.32, y: 0.016, color: [0.92, 0.9, 0.85] }); } },
  fur_hat: { name: 'Fox-fur hat', w: 0.6, value: 40, cat: 'gear', gear: { slot: 'head', armor: 3, stealth: 0.04 }, desc: 'Warm, and it doesn\'t clank.', model: (g) => { g.cyl(0.14, 0.14, 0.14, 10, { y: 0.07, color: [0.78, 0.42, 0.18] }); g.cyl(0.15, 0.15, 0.04, 10, { y: 0.02, color: [0.92, 0.88, 0.8] }); } },
  padded_jerkin: { name: 'Padded jerkin', w: 4, value: 55, cat: 'gear', gear: { slot: 'body', armor: 7, tint: [0.5, 0.42, 0.3] }, model: (g) => { g.block(0.5, 0.66, 0.08, { color: [0.5, 0.42, 0.3], vary: 0.08 }); for (let k = 0; k < 5; k++) g.block(0.5, 0.015, 0.09, { y: -0.28 + k * 0.14, color: [0.4, 0.33, 0.22] }); } },
  scale_mail: { name: 'Scale mail', w: 12, value: 190, cat: 'gear', gear: { slot: 'body', armor: 24, noise: 0.18, tint: [0.5, 0.48, 0.42] }, model: (g) => { g.block(0.52, 0.7, 0.08, { color: [0.5, 0.48, 0.42], vary: 0.14 }); for (let k = 0; k < 8; k++) g.block(0.5, 0.03, 0.09, { y: -0.3 + k * 0.08, color: [0.6, 0.58, 0.5] }); } },
  iron_boots: { name: 'Iron-shod boots', w: 3, value: 55, cat: 'gear', gear: { slot: 'feet', armor: 5, noise: 0.05 }, model: (g) => { for (const s of [-1, 1]) { g.box(0.1, 0.16, 0.2, { x: s * 0.08, y: 0.08, color: [0.32, 0.22, 0.14] }); g.box(0.11, 0.05, 0.21, { x: s * 0.08, y: 0.02, color: [0.55, 0.56, 0.6] }); } } },
  hunter_cloak: { name: 'Hunter\'s cloak', w: 2.5, value: 70, cat: 'gear', gear: { slot: 'back', armor: 2, stealth: 0.15 }, desc: 'Fox fur over green wool. The woods don\'t see you coming.', model: (g) => { g.block(0.7, 0.05, 0.9, { color: [0.3, 0.38, 0.22], vary: 0.12 }); g.block(0.72, 0.08, 0.15, { z: -0.4, y: 0.02, color: [0.78, 0.42, 0.18] }); } },
  carved_figure: { name: 'Carved figure', w: 0.4, value: 16, cat: 'goods', desc: 'A little wooden hare. Children love them.', model: (g) => { g.ico(0.05, { y: 0.05, sx: 1.4, color: C.plank }); g.ico(0.03, { x: 0.06, y: 0.09, color: C.plank }); g.box(0.012, 0.05, 0.01, { x: 0.06, y: 0.13, color: C.plank }); } },
  wicker_basket: { name: 'Wicker basket', w: 0.6, value: 12, cat: 'goods', model: (g) => { g.cyl(0.14, 0.11, 0.14, 10, { y: 0.07, color: [0.7, 0.55, 0.32], vary: 0.1 }); g.torus(0.1, 0.012, { y: 0.2, rx: H, color: [0.6, 0.45, 0.25] }, 10); } },
  honey_jar: { name: 'Jar of honey', w: 0.5, value: 15, cat: 'food', food: 12, model: (g) => { g.cyl(0.055, 0.06, 0.12, 10, { y: 0.06, color: [0.92, 0.65, 0.18] }); g.cyl(0.06, 0.06, 0.02, 10, { y: 0.13, color: [0.85, 0.8, 0.7] }); } },
  // hand-me-downs: what folk give a newcomer who turns up with nothing. They work like the real thing, only worse.
  rusty_dagger: { name: 'Rusty dagger', w: 0.4, value: 6, cat: 'tool', tool: 'knife', desc: 'Pitted with rust, but it still has a point.', model: (g) => {
    flat(g, [0.0, -0.018, 0.22, -0.01, 0.27, 0.0, 0.22, 0.01, 0.0, 0.018], 0.008, 0.012, RUST, 0.02);
    g.box(0.016, 0.02, 0.07, { x: -0.005, y: 0.016, color: [0.4, 0.33, 0.25] });
    g.cyl(0.016, 0.015, 0.1, 6, { x: -0.065, y: 0.016, rz: H, color: [0.3, 0.22, 0.15] });
  }, view: { ry: 0.9 } },
  old_axe: { name: 'Old hatchet', w: 1.6, value: 12, cat: 'tool', tool: 'axe', power: 0.7, desc: 'A worn edge on a split handle. It\'ll do, slowly.', model: (g) => {
    handle(g, -0.34, 0.36, 0.018);
    g.box(0.1, 0.045, 0.045, { x: 0.3, y: 0.023, color: RUST });
    flat(g, [0.26, 0.02, 0.34, 0.02, 0.36, 0.07, 0.4, 0.14, 0.2, 0.14, 0.25, 0.07], 0.028, 0.01, RUST);
  }, view: { ry: 0 } },
  old_pickaxe: { name: 'Worn pickaxe', w: 2.6, value: 15, cat: 'tool', tool: 'pickaxe', power: 0.7, desc: 'Blunted points and a wobbly head. It still bites rock.', model: (g) => {
    handle(g, -0.4, 0.4, 0.02);
    g.box(0.07, 0.06, 0.08, { x: 0.37, y: 0.03, color: RUST });
    g.cone(0.03, 0.24, 6, { x: 0.37, y: 0.03, z: 0.16, rx: H + 0.15, color: RUST });
    g.cone(0.03, 0.22, 6, { x: 0.37, y: 0.03, z: -0.15, rx: -H - 0.15, color: RUST });
  }, view: { ry: 0 } },
  hearth_brand: { name: 'Hearth-brand', w: 0.8, value: 0, cat: 'tool', tool: 'torch', desc: 'A brand lit from the Hearth. It will not go out while the Ember burns, and the dead hate it.', model: (g) => {
    handle(g, -0.3, 0.22, 0.022, [0.3, 0.2, 0.12]);
    for (const k of [0, 1, 2]) g.box(0.06, 0.012, 0.08, { x: 0.12 + k * 0.035, y: 0.02, rz: 0.3, color: [0.6, 0.48, 0.25] });
    g.cyl(0.045, 0.04, 0.14, 8, { x: 0.25, y: 0.045, rz: H, color: [0.55, 0.2, 0.08] });
  }, view: { ry: 0 } },
  torch: { name: 'Torch', w: 0.6, value: 6, cat: 'tool', tool: 'torch', model: (g) => {
    handle(g, -0.3, 0.2, 0.02, C.bark);
    g.cyl(0.04, 0.035, 0.13, 8, { x: 0.24, y: 0.04, rz: H, color: [0.55, 0.48, 0.35] });
    g.cyl(0.042, 0.042, 0.02, 8, { x: 0.2, y: 0.04, rz: H, color: [0.3, 0.25, 0.2] });
    g.cyl(0.03, 0.035, 0.03, 8, { x: 0.315, y: 0.04, rz: H, color: [0.15, 0.12, 0.1] });
  }, view: { ry: 0 } },

  // ----- special -----
  leather_pack: { name: 'Leather pack', w: 2, value: 90, cat: 'gear', model: (g) => { g.block(0.4, 0.45, 0.22, { color: [0.48, 0.3, 0.17] }); g.block(0.42, 0.18, 0.24, { y: 0.32, color: [0.42, 0.25, 0.14] }); g.box(0.06, 0.06, 0.02, { y: 0.32, z: 0.125, color: BRASS }); for (const x of [-0.12, 0.12]) g.box(0.05, 0.4, 0.02, { x, y: 0.22, z: -0.12, color: [0.35, 0.2, 0.1] }); g.block(0.3, 0.15, 0.06, { y: 0.06, z: 0.13, color: [0.44, 0.27, 0.15] }); } },
  locket: { name: 'Silver locket', w: 0.1, value: 40, cat: 'quest', model: (g) => { g.cyl(0.04, 0.04, 0.014, 12, { y: 0.007, color: [0.82, 0.84, 0.88] }); g.cyl(0.03, 0.03, 0.016, 12, { y: 0.008, color: [0.7, 0.72, 0.78] }); g.cyl(0.006, 0.006, 0.12, 4, { x: 0.08, y: 0.004, rz: H, color: [0.82, 0.84, 0.88] }); } },
  letter: { name: 'Sealed letter', w: 0.05, value: 1, cat: 'quest', model: (g) => { g.block(0.2, 0.01, 0.13, { color: [0.93, 0.89, 0.78] }); g.cyl(0.018, 0.018, 0.006, 8, { y: 0.012, color: [0.7, 0.1, 0.1] }); g.box(0.2, 0.002, 0.004, { y: 0.011, rx: 0, ry: 0.55, color: [0.8, 0.76, 0.66] }); g.box(0.2, 0.002, 0.004, { y: 0.011, ry: -0.55, color: [0.8, 0.76, 0.66] }); } },


  // ----- odds and ends for shelves -----
  clay_jar: { name: 'Clay jar', w: 1, value: 5, cat: 'goods', model: (g) => { g.cyl(0.07, 0.06, 0.16, 10, { y: 0.08, color: [0.7, 0.42, 0.28] }); g.cyl(0.05, 0.07, 0.03, 10, { y: 0.175, color: [0.66, 0.38, 0.25] }); g.cyl(0.055, 0.055, 0.02, 10, { y: 0.2, color: [0.85, 0.78, 0.6] }); g.cyl(0.071, 0.071, 0.02, 10, { y: 0.1, color: [0.85, 0.75, 0.55] }); } },
  book: { name: 'Book', w: 0.6, value: 12, cat: 'goods', model: (g) => { g.block(0.24, 0.05, 0.17, { color: [0.45, 0.18, 0.15] }); g.block(0.225, 0.04, 0.16, { y: 0.005, x: 0.008, color: [0.93, 0.9, 0.8] }); g.box(0.012, 0.055, 0.17, { x: -0.115, y: 0.0275, color: [0.38, 0.14, 0.12] }); g.box(0.05, 0.002, 0.05, { y: 0.051, color: [0.85, 0.7, 0.3] }); } },
  candle: { name: 'Candle', w: 0.3, value: 4, cat: 'goods', model: (g) => { g.cyl(0.06, 0.07, 0.02, 10, { y: 0.01, color: [0.6, 0.45, 0.25] }); g.cyl(0.025, 0.025, 0.14, 8, { y: 0.09, color: [0.95, 0.92, 0.8] }); g.cyl(0.003, 0.003, 0.02, 3, { y: 0.17, color: C.black }); g.cone(0.01, 0.03, 5, { y: 0.19, color: [1, 0.8, 0.3], vary: 0 }); } },
  mug: { name: 'Mug', w: 0.3, value: 3, cat: 'goods', model: (g) => { g.cyl(0.045, 0.04, 0.1, 10, { y: 0.05, color: [0.55, 0.62, 0.68] }); g.prism([0, 0, 0.035, 0, 0.035, 0.07, 0, 0.07, 0, 0.055, 0.02, 0.055, 0.02, 0.015, 0, 0.015], 0.012, { x: 0.042, y: 0.015, color: [0.55, 0.62, 0.68] }); } },


  // ----- clothes and armour (worn in the character screen, C) -----
  leather_cap: { name: 'Leather cap', w: 0.6, value: 20, cat: 'gear', gear: { slot: 'head', armor: 3 }, model: (g) => { g.sphere(0.13, { y: 0.0, sy: 0.75, color: [0.45, 0.28, 0.15] }); g.cyl(0.14, 0.14, 0.03, 10, { y: 0.01, color: [0.38, 0.22, 0.12] }); } },
  bandit_hood: { name: 'Bandit hood', w: 0.4, value: 12, cat: 'gear', gear: { slot: 'head', armor: 2, stealth: 0.08 }, model: (g) => { g.cone(0.15, 0.3, 8, { y: 0.15, color: [0.2, 0.18, 0.16] }); g.cyl(0.16, 0.16, 0.04, 8, { y: 0.02, color: [0.25, 0.22, 0.2] }); } },
  iron_helm: { name: 'Iron helmet', w: 2.5, value: 60, cat: 'gear', gear: { slot: 'head', armor: 8, noise: 0.06 }, model: (g) => { g.sphere(0.14, { y: 0.0, sy: 0.8, color: [0.6, 0.62, 0.66] }); g.cyl(0.155, 0.155, 0.03, 12, { y: 0.0, color: [0.5, 0.52, 0.56] }); g.box(0.03, 0.12, 0.02, { y: -0.04, z: 0.14, color: [0.55, 0.57, 0.6] }); } },
  leather_armor: { name: 'Leather armour', w: 5, value: 55, cat: 'gear', gear: { slot: 'body', armor: 10, tint: [0.45, 0.28, 0.15] }, model: (g) => { g.block(0.5, 0.6, 0.06, { color: [0.45, 0.28, 0.15] }); g.block(0.5, 0.06, 0.08, { y: 0.27, color: [0.35, 0.2, 0.1] }); for (const x of [-0.18, 0.18]) g.block(0.12, 0.05, 0.3, { x, y: 0.55, z: -0.1, color: [0.4, 0.25, 0.13] }); } },
  chainmail: { name: 'Chainmail', w: 10, value: 140, cat: 'gear', gear: { slot: 'body', armor: 20, noise: 0.15, tint: [0.55, 0.57, 0.6] }, model: (g) => { g.block(0.52, 0.7, 0.07, { color: [0.55, 0.57, 0.6], vary: 0.12 }); g.block(0.52, 0.05, 0.08, { y: 0.32, color: [0.35, 0.22, 0.12] }); } },
  fur_cloak: { name: 'Fur cloak', w: 3, value: 45, cat: 'gear', gear: { slot: 'back', armor: 2, stealth: 0.1 }, model: (g) => { g.block(0.7, 0.05, 0.9, { color: [0.45, 0.35, 0.25], vary: 0.12 }); g.block(0.72, 0.08, 0.15, { z: -0.4, y: 0.02, color: [0.75, 0.7, 0.62] }); } },
  leather_boots: { name: 'Leather boots', w: 1.2, value: 18, cat: 'gear', gear: { slot: 'feet', armor: 2, stealth: 0.05 }, model: (g) => { for (const x of [-0.08, 0.08]) { g.block(0.09, 0.2, 0.1, { x, color: [0.35, 0.22, 0.12] }); g.block(0.1, 0.06, 0.2, { x, z: 0.05, color: [0.3, 0.18, 0.1] }); } } },
  wooden_shield: { name: 'Wooden shield', w: 4, value: 30, cat: 'gear', gear: { slot: 'shield', armor: 2, block: 0.7 }, model: (g) => { g.cyl(0.32, 0.32, 0.04, 14, { y: 0.02, color: [0.55, 0.4, 0.24] }); g.cyl(0.33, 0.33, 0.035, 14, { y: 0.015, color: [0.4, 0.4, 0.42] }); g.cyl(0.07, 0.07, 0.06, 10, { y: 0.04, color: [0.5, 0.5, 0.52] }); for (const x of [-0.11, 0, 0.11]) g.box(0.012, 0.005, 0.6, { x, y: 0.042, color: [0.45, 0.32, 0.18] }); } },
  iron_shield: { name: 'Iron shield', w: 7, value: 85, cat: 'gear', gear: { slot: 'shield', armor: 5, block: 0.85, noise: 0.05 }, model: (g) => { g.prism([0, -0.38, 0.28, -0.22, 0.28, 0.25, -0.28, 0.25, -0.28, -0.22], 0.04, { rx: H, y: 0.02, color: [0.6, 0.62, 0.66] }); g.box(0.4, 0.045, 0.06, { y: 0.03, z: 0.05, color: [0.7, 0.2, 0.18] }); g.box(0.06, 0.046, 0.5, { y: 0.03, color: [0.7, 0.2, 0.18] }); } },

  // ----- things found around homes and shops -----
  plate: { name: 'Plate', w: 0.4, value: 3, cat: 'goods', model: (g) => { g.cyl(0.15, 0.12, 0.025, 12, { y: 0.012, color: [0.9, 0.88, 0.82] }); g.cyl(0.1, 0.1, 0.002, 12, { y: 0.026, color: [0.55, 0.65, 0.8], vary: 0 }); } },
  bowl: { name: 'Wooden bowl', w: 0.3, value: 3, cat: 'goods', model: (g) => { g.cyl(0.12, 0.07, 0.08, 10, { y: 0.04, color: [0.55, 0.38, 0.22] }); g.cyl(0.1, 0.1, 0.004, 10, { y: 0.078, color: [0.42, 0.28, 0.16] }); } },
  cooking_pot: { name: 'Cooking pot', w: 2, value: 12, cat: 'goods', model: (g) => { g.cyl(0.17, 0.14, 0.2, 12, { y: 0.1, color: [0.22, 0.22, 0.24] }); g.cyl(0.18, 0.18, 0.02, 12, { y: 0.2, color: [0.3, 0.3, 0.32] }); g.torus(0.08, 0.008, { y: 0.28, color: [0.3, 0.3, 0.32] }); } },
  bucket: { name: 'Bucket', w: 1.5, value: 6, cat: 'goods', model: (g) => { g.cyl(0.15, 0.12, 0.28, 10, { y: 0.14, color: [0.6, 0.45, 0.28] }); for (const y of [0.05, 0.22]) g.cyl(0.155, 0.155, 0.025, 10, { y, color: C.iron }); g.cyl(0.13, 0.13, 0.005, 10, { y: 0.25, color: [0.3, 0.45, 0.55], vary: 0 }); } },
  broom: { name: 'Broom', w: 1, value: 4, cat: 'goods', model: (g) => { g.cyl(0.015, 0.018, 1.2, 6, { x: 0.15, y: 0.03, rz: H, color: C.wood }); g.cone(0.1, 0.35, 8, { x: -0.6, y: 0.06, rz: -H, sz: 0.5, color: C.straw }); } },
  basket: { name: 'Basket of apples', w: 2, value: 14, cat: 'goods', model: (g) => { g.cyl(0.18, 0.14, 0.18, 10, { y: 0.09, color: [0.66, 0.5, 0.3] }); g.torus(0.15, 0.01, { y: 0.25, rx: 0, color: [0.6, 0.45, 0.28] }); for (let i = 0; i < 6; i++) g.sphere(0.05, { x: Math.cos(i * 1.05) * 0.08, y: 0.19, z: Math.sin(i * 1.05) * 0.08, color: C.apple }); } },
  cheese: { name: 'Cheese', w: 1.5, value: 16, cat: 'food', food: 20, model: (g) => { g.cyl(0.14, 0.14, 0.09, 12, { y: 0.045, color: [0.95, 0.8, 0.35] }); g.cyl(0.141, 0.141, 0.03, 12, { y: 0.075, color: [0.85, 0.65, 0.25] }); } },
  sausage: { name: 'Sausages', w: 0.5, value: 9, cat: 'food', food: 15, model: (g) => { for (let i = 0; i < 3; i++) g.cyl(0.025, 0.025, 0.18, 6, { x: -0.06 + i * 0.06, y: 0.025, rx: H, color: [0.55, 0.25, 0.18] }); } },
  wine: { name: 'Wine', w: 1, value: 18, cat: 'dish', food: 6, drink: true, model: (g) => { g.cyl(0.05, 0.055, 0.22, 10, { y: 0.11, color: [0.25, 0.08, 0.12] }); g.cyl(0.018, 0.04, 0.08, 8, { y: 0.26, color: [0.25, 0.08, 0.12] }); g.cyl(0.02, 0.02, 0.03, 6, { y: 0.31, color: [0.6, 0.45, 0.3] }); } },
  necklace: { name: 'Silver necklace', w: 0.1, value: 45, cat: 'goods', model: (g) => { g.torus(0.06, 0.006, { y: 0.006, rx: H, color: [0.82, 0.84, 0.88] }); g.sphere(0.018, { z: 0.06, y: 0.01, color: [0.3, 0.5, 0.9] }); } },
  coin_pouch: { name: 'Coin pouch', w: 0.3, value: 0, cat: 'coins', model: (g) => { g.sphere(0.07, { y: 0.06, sy: 0.85, color: [0.5, 0.35, 0.2] }); g.cyl(0.02, 0.035, 0.04, 7, { y: 0.13, color: [0.5, 0.35, 0.2] }); for (let i = 0; i < 3; i++) g.cyl(0.02, 0.02, 0.006, 8, { x: 0.08 + i * 0.02, y: 0.003 + i * 0.006, color: C.gold }); } },
  bear_claw: { name: 'Bear claw', w: 0.1, value: 15, cat: 'reagent', model: (g) => { for (let i = 0; i < 3; i++) g.cone(0.015, 0.08, 5, { x: (i - 1) * 0.03, y: 0.015, rz: -H, color: [0.2, 0.18, 0.16] }); } },

  // ----- alchemy: what grows where -----
  chamomile: { name: 'Chamomile', w: 0.1, value: 4, cat: 'reagent', food: 2, model: (g) => { for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.03; g.cyl(0.004, 0.004, 0.2, 3, { x, y: 0.01, z: i % 2 * 0.02, rz: H, color: C.green }); g.cyl(0.022, 0.022, 0.006, 8, { x: 0.1 + x * 0.3, y: 0.012, z: (i - 2) * 0.025, color: [0.98, 0.98, 0.95] }); g.cyl(0.009, 0.009, 0.01, 6, { x: 0.1 + x * 0.3, y: 0.016, z: (i - 2) * 0.025, color: [0.98, 0.8, 0.2] }); } } },
  bloodroot: { name: 'Bloodroot', w: 0.15, value: 6, cat: 'reagent', model: (g) => { g.cyl(0.02, 0.012, 0.18, 6, { y: 0.02, rz: H, color: [0.6, 0.15, 0.15] }); for (let i = 0; i < 3; i++) g.cyl(0.004, 0.006, 0.08, 3, { x: -0.1, y: 0.02, z: (i - 1) * 0.02, rz: H + (i - 1) * 0.4, color: [0.5, 0.15, 0.12] }); g.ico(0.04, { x: 0.1, y: 0.03, sy: 0.5, color: [0.35, 0.5, 0.2] }); } },
  glowcap: { name: 'Glowcap', w: 0.1, value: 9, cat: 'reagent', model: (g) => { g.cyl(0.018, 0.022, 0.09, 7, { y: 0.045, color: [0.75, 0.9, 0.95] }); g.sphere(0.06, { y: 0.095, sy: 0.5, color: [0.35, 0.85, 1.0] }); } },
  moss: { name: 'Hearthmoss', w: 0.1, value: 4, cat: 'reagent', model: (g) => { for (let i = 0; i < 6; i++) g.ico(0.04, { x: Math.cos(i) * 0.04, y: 0.02, z: Math.sin(i * 1.7) * 0.04, sy: 0.45, color: [0.3, 0.5, 0.2] }); } },
  snowbell: { name: 'Snowbell', w: 0.1, value: 10, cat: 'reagent', model: (g) => { g.cyl(0.004, 0.004, 0.22, 3, { y: 0.012, rz: H, color: [0.35, 0.55, 0.45] }); for (let i = 0; i < 3; i++) g.cone(0.025, 0.04, 6, { x: 0.05 + i * 0.04, y: 0.02, z: (i - 1) * 0.02, rx: Math.PI, color: [0.85, 0.92, 1.0] }); } },
  mountain_sage: { name: 'Mountain sage', w: 0.1, value: 7, cat: 'reagent', model: (g) => { for (let i = 0; i < 7; i++) g.ico(0.03, { x: (i - 3) * 0.025, y: 0.02, z: (i % 3 - 1) * 0.025, sx: 1.6, sy: 0.4, color: [0.55, 0.65, 0.55] }); g.cyl(0.004, 0.004, 0.2, 3, { y: 0.01, rz: H, color: [0.45, 0.4, 0.3] }); } },
  river_mint: { name: 'River mint', w: 0.1, value: 5, cat: 'reagent', food: 3, model: (g) => { g.cyl(0.004, 0.004, 0.2, 3, { y: 0.012, rz: H, color: [0.3, 0.5, 0.25] }); for (let i = 0; i < 6; i++) g.ico(0.032, { x: -0.05 + i * 0.025, y: 0.02, z: (i % 2 ? 1 : -1) * 0.025, sy: 0.35, color: [0.3, 0.72, 0.4] }); } },
  wolf_fang: { name: 'Wolf fang', w: 0.05, value: 12, cat: 'reagent', model: (g) => g.cone(0.018, 0.08, 6, { y: 0.018, rz: -H, color: [0.95, 0.92, 0.82] }) },
  quartz: { name: 'Quartz', w: 0.3, value: 14, cat: 'reagent', model: (g) => { for (let i = 0; i < 4; i++) g.cone(0.025, 0.11 - i * 0.015, 6, { x: (i - 1.5) * 0.03, y: 0.05, rz: (i - 1.5) * 0.3, color: [0.92, 0.88, 0.98], vary: 0.05 }); g.dodec(0.05, { y: 0.02, sy: 0.5, color: [0.55, 0.52, 0.5] }); } },
  feather: { name: 'Feather', w: 0.01, value: 2, cat: 'reagent', model: (g) => { g.cyl(0.003, 0.003, 0.2, 3, { y: 0.005, rz: H, color: [0.9, 0.88, 0.8] }); flat(g, [-0.08, 0, 0.02, -0.03, 0.1, 0, 0.02, 0.03], 0.004, 0.002, [0.96, 0.95, 0.92]); } },

  // ----- potions -----
  potion_heal: potion('Healing draught', [0.85, 0.15, 0.2], 30),
  potion_stamina: potion('Stamina tonic', [0.3, 0.8, 0.3], 22),
  potion_swift: potion('Swiftness potion', [0.3, 0.75, 0.95], 34),
  potion_strength: potion('Strength brew', [0.9, 0.5, 0.15], 34),
  potion_nightsight: potion('Nightsight elixir', [0.55, 0.35, 0.9], 28),
  potion_fortune: potion('Fortune elixir', [0.95, 0.8, 0.2], 40),
  potion_burden: potion('Packmule tonic', [0.6, 0.45, 0.3], 26),
  potion_growth: potion('Growth tonic', [0.45, 0.85, 0.2], 30),

  // ----- furniture & workstations (too bulky for the backpack: carry them in your arms) -----
  workbench: { name: 'Workbench', w: 30, value: 30, cat: 'station', bulky: true, station: 'workbench', model: (g) => {
    g.block(1.6, 0.1, 0.8, { y: 0.8, color: [0.66, 0.5, 0.32] });
    for (const [x, z] of [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]]) g.block(0.1, 0.8, 0.1, { x, z, color: C.darkWood });
    g.block(1.4, 0.04, 0.6, { y: 0.25, color: C.darkWood });
    g.block(0.18, 0.12, 0.14, { x: -0.62, y: 0.9, z: 0.3, color: C.iron }); // vise
    g.box(0.5, 0.008, 0.12, { x: 0.3, y: 0.905, z: 0.05, ry: 0.3, color: STEEL }); // saw blade
    g.box(0.12, 0.05, 0.05, { x: 0.02, y: 0.925, z: 0.13, ry: 0.3, color: C.darkWood }); // saw handle
    g.box(0.25, 0.04, 0.04, { x: 0.45, y: 0.92, z: -0.25, ry: -0.4, color: ASH }); // chisel
    for (let k = 0; k < 3; k++) g.block(1.3, 0.05, 0.22, { y: 0.29 + k * 0.05, z: -0.1, color: C.plank }); // planks below
  } },
  campfire: { name: 'Campfire', w: 10, value: 15, cat: 'station', bulky: true, station: 'campfire', fire: 0.45, model: (g) => {
    for (let i = 0; i < 9; i++) g.dodec(0.12, { x: Math.cos(i * 0.7) * 0.45, y: 0.07, z: Math.sin(i * 0.7) * 0.45, sy: 0.7, color: C.rock, jitter: 0.03 });
    g.cyl(0.38, 0.38, 0.02, 10, { y: 0.01, color: [0.15, 0.12, 0.1] });
    for (let i = 0; i < 5; i++) g.cyl(0.04, 0.055, 0.6, 6, { x: Math.cos(i * 1.26) * 0.12, y: 0.22, z: Math.sin(i * 1.26) * 0.12, rx: Math.sin(i * 1.26) * 0.55, rz: -Math.cos(i * 1.26) * 0.55, color: C.bark });
    for (const x of [-0.5, 0.5]) { g.cyl(0.02, 0.025, 0.85, 5, { x, y: 0.42, color: C.darkWood }); g.box(0.06, 0.02, 0.02, { x, y: 0.83, color: C.darkWood }); }
    g.cyl(0.012, 0.012, 1.1, 5, { y: 0.82, rz: H, color: [0.5, 0.4, 0.3] }); // spit
  } },
  stove: { name: 'Stove', w: 60, value: 90, cat: 'station', bulky: true, station: 'stove', fire: 0.5, model: (g) => {
    g.block(1.1, 0.85, 0.75, { color: C.stone, vary: 0.1 });
    g.block(0.45, 0.32, 0.05, { y: 0.12, z: 0.36, color: [0.12, 0.1, 0.09] });
    g.block(0.5, 0.05, 0.06, { y: 0.45, z: 0.37, color: C.iron });
    g.block(1.15, 0.06, 0.8, { y: 0.85, color: [0.25, 0.25, 0.27] });
    g.cyl(0.08, 0.08, 1.3, 7, { x: -0.4, y: 1.56, z: -0.25, color: [0.2, 0.2, 0.22] });
    g.cyl(0.2, 0.16, 0.24, 10, { x: 0.18, y: 1.03, color: [0.22, 0.22, 0.24] }); g.cyl(0.21, 0.21, 0.02, 10, { x: 0.18, y: 1.14, color: [0.3, 0.3, 0.32] });
    g.box(0.14, 0.015, 0.015, { x: 0.38, y: 1.1, color: [0.22, 0.22, 0.24] });
  } },
  oven: { name: 'Bread oven', w: 80, value: 70, cat: 'station', bulky: true, station: 'oven', fire: 0.4, model: (g) => {
    g.block(1.4, 0.7, 1.2, { color: C.stone, vary: 0.12 });
    g.sphere(0.62, { y: 0.7, sy: 0.75, color: [0.72, 0.52, 0.42], vary: 0.1 });
    g.prism([-0.22, 0, 0.22, 0, 0.22, 0.2, 0.15, 0.3, 0, 0.34, -0.15, 0.3, -0.22, 0.2], 0.08, { y: 0.7, z: 0.56, color: [0.1, 0.08, 0.07] });
    g.cyl(0.07, 0.07, 0.3, 7, { y: 1.25, z: -0.2, color: C.stone });
  } },
  quern: { name: 'Millstone', w: 40, value: 35, cat: 'station', bulky: true, station: 'quern', model: (g) => { g.block(0.8, 0.5, 0.8, { color: C.wood }); g.cyl(0.36, 0.36, 0.12, 14, { y: 0.56, color: C.stone }); g.cyl(0.34, 0.34, 0.12, 14, { y: 0.68, color: C.rock }); g.cyl(0.05, 0.05, 0.02, 8, { y: 0.75, color: [0.2, 0.2, 0.2] }); g.cyl(0.02, 0.02, 0.3, 5, { x: 0.24, y: 0.88, color: C.darkWood }); g.block(0.2, 0.06, 0.1, { y: 0.45, z: 0.42, color: [0.92, 0.9, 0.84] }); } },
  furnace: { name: 'Furnace', w: 90, value: 60, cat: 'station', bulky: true, station: 'furnace', fire: 0.6, model: (g) => { g.cyl(0.45, 0.65, 1.5, 9, { y: 0.75, color: C.stone, vary: 0.12 }); g.cyl(0.25, 0.35, 0.6, 8, { y: 1.8, color: [0.5, 0.45, 0.4] }); g.block(0.36, 0.36, 0.12, { y: 0.2, z: 0.57, color: [0.1, 0.08, 0.07] }); g.block(0.5, 0.05, 0.3, { y: 0.15, z: 0.7, color: C.iron }); } },
  anvil: { name: 'Anvil', w: 70, value: 80, cat: 'station', bulky: true, station: 'anvil', model: (g) => {
    g.cyl(0.25, 0.3, 0.5, 8, { y: 0.25, color: C.bark }); // stump base
    g.prism([-0.2, 0, 0.2, 0, 0.14, 0.12, -0.14, 0.12], 0.2, { y: 0.5, color: [0.3, 0.3, 0.33] });
    g.block(0.5, 0.1, 0.22, { y: 0.62, color: [0.35, 0.35, 0.38] });
    g.cone(0.08, 0.25, 4, { x: 0.36, y: 0.67, rz: -H, ry: 0.78, color: [0.35, 0.35, 0.38] });
    g.box(0.18, 0.025, 0.05, { x: -0.12, y: 0.73, z: 0.04, ry: 0.4, color: [0.25, 0.25, 0.25] }); // tongs
  } },
  tanning_rack: { name: 'Tanning rack', w: 12, value: 25, cat: 'station', bulky: true, station: 'tanning', model: null },
  keg: { name: 'Brewing keg', w: 30, value: 60, cat: 'station', bulky: true, station: 'brewing', model: (g) => {
    g.cyl(0.32, 0.32, 0.9, 12, { y: 0.55, rz: H, color: [0.6, 0.42, 0.24] });
    for (const x of [-0.3, 0, 0.3]) g.cyl(0.335, 0.335, 0.04, 12, { x, y: 0.55, rz: H, color: C.iron });
    for (const x of [-0.35, 0.35]) g.block(0.08, 0.25, 0.6, { x, color: C.darkWood });
    g.cyl(0.03, 0.03, 0.1, 6, { x: 0.47, y: 0.42, rz: H, color: BRASS });
  } },
  alchemy_table: { name: 'Alchemy table', w: 25, value: 70, cat: 'station', bulky: true, station: 'alchemy', model: (g) => {
    g.block(1.4, 0.08, 0.7, { y: 0.78, color: [0.45, 0.32, 0.22] });
    for (const [x, z] of [[-0.62, -0.28], [0.62, -0.28], [-0.62, 0.28], [0.62, 0.28]]) g.block(0.08, 0.78, 0.08, { x, z, color: C.darkWood });
    g.block(1.25, 0.04, 0.55, { y: 0.22, color: C.darkWood });
    g.cyl(0.07, 0.05, 0.08, 10, { x: -0.45, y: 0.9, z: 0.1, color: C.stone }); g.cyl(0.012, 0.012, 0.13, 5, { x: -0.43, y: 0.97, z: 0.1, rz: 0.4, color: C.stone }); // mortar and pestle
    g.sphere(0.09, { x: 0.05, y: 0.96, z: -0.1, color: [0.75, 0.88, 0.92], vary: 0 }); g.sphere(0.08, { x: 0.05, y: 0.95, z: -0.1, sy: 0.7, color: [0.4, 0.85, 0.5], vary: 0 }); g.cyl(0.025, 0.03, 0.12, 8, { x: 0.05, y: 1.08, z: -0.1, color: [0.75, 0.88, 0.92] });
    for (const [x, c] of [[0.35, [0.85, 0.15, 0.2]], [0.47, [0.3, 0.75, 0.95]], [0.57, [0.95, 0.8, 0.2]]]) { g.cyl(0.03, 0.035, 0.1, 8, { x, y: 0.87, z: 0.15, color: c, vary: 0 }); g.cyl(0.012, 0.012, 0.03, 6, { x, y: 0.935, z: 0.15, color: [0.6, 0.45, 0.3] }); }
    g.block(0.22, 0.05, 0.16, { x: -0.1, y: 0.82, z: 0.18, ry: 0.3, color: [0.4, 0.2, 0.15] }); // book
    g.cyl(0.02, 0.025, 0.12, 8, { x: -0.6, y: 0.88, z: -0.2, color: [0.95, 0.92, 0.8] }); // candle
    g.cyl(0.03, 0.04, 0.22, 7, { x: 0.05, y: 0.33, z: 0, color: [0.3, 0.3, 0.32] }); // burner below
  } },
  chest: { name: 'Chest', w: 15, value: 35, cat: 'furniture', bulky: true, container: 24, model: (g) => { g.block(0.9, 0.45, 0.55, { color: C.wood }); g.cyl(0.275, 0.275, 0.92, 10, { y: 0.45, rz: H, sy: 0.5, color: C.darkWood }); for (const x of [-0.3, 0.3]) { g.block(0.06, 0.46, 0.57, { x, color: C.iron }); } g.box(0.08, 0.1, 0.02, { y: 0.42, z: 0.285, color: BRASS }); } },
  barrel: { name: 'Barrel', w: 12, value: 25, cat: 'furniture', bulky: true, container: 12, model: (g) => { g.cyl(0.29, 0.26, 0.42, 12, { y: 0.21, color: C.wood }); g.cyl(0.26, 0.29, 0.42, 12, { y: 0.63, color: C.wood }); for (const y of [0.12, 0.42, 0.72]) g.cyl(0.3, 0.3, 0.04, 12, { y, color: C.iron }); g.cyl(0.25, 0.25, 0.02, 12, { y: 0.84, color: C.darkWood }); } },
  crate: { name: 'Crate', w: 6, value: 10, cat: 'furniture', bulky: true, container: 8, model: (g) => { g.block(0.58, 0.58, 0.58, { y: 0.01, color: C.plank }); for (const y of [0, 0.52]) for (const s of [-1, 1]) { g.box(0.62, 0.08, 0.06, { y: y + 0.04, z: s * 0.29, color: C.wood }); g.box(0.06, 0.08, 0.62, { y: y + 0.04, x: s * 0.29, color: C.wood }); } for (const s of [-1, 1]) g.box(0.06, 0.75, 0.02, { y: 0.3, z: s * 0.3, rz: 0.75, color: C.wood }); } },
  bed: { name: 'Bed', w: 30, value: 60, cat: 'furniture', bulky: true, bed: true, model: (g) => { g.block(1.05, 0.3, 2.1, { color: C.darkWood }); g.block(0.95, 0.16, 2.0, { y: 0.3, color: [0.9, 0.86, 0.76] }); g.block(0.99, 0.08, 1.3, { y: 0.44, z: 0.32, color: [0.55, 0.22, 0.2] }); g.block(0.99, 0.02, 0.3, { y: 0.52, z: -0.18, color: [0.92, 0.88, 0.8] }); g.block(0.6, 0.12, 0.35, { y: 0.44, z: -0.72, color: C.white }); g.block(1.05, 0.95, 0.08, { z: -1.05, color: C.darkWood }); g.block(1.05, 0.5, 0.08, { z: 1.03, color: C.darkWood }); } },
  chair: { name: 'Chair', w: 5, value: 15, cat: 'furniture', bulky: true, seat: 0.47, model: (g) => { g.block(0.46, 0.05, 0.46, { y: 0.42, color: C.wood }); for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) g.block(0.05, 0.42, 0.05, { x, z, color: C.darkWood }); for (const x of [-0.19, 0.19]) g.block(0.05, 0.55, 0.05, { x, y: 0.47, z: -0.19, color: C.darkWood }); for (const y of [0.65, 0.9]) g.block(0.43, 0.08, 0.03, { y, z: -0.19, color: C.wood }); } },
  stool: { name: 'Stool', w: 3, value: 8, cat: 'furniture', bulky: true, seat: 0.5, model: (g) => { g.cyl(0.2, 0.2, 0.05, 10, { y: 0.48, color: C.wood }); for (let i = 0; i < 3; i++) g.cyl(0.022, 0.03, 0.5, 5, { x: Math.cos(i * 2.09) * 0.12, y: 0.24, z: Math.sin(i * 2.09) * 0.12, rx: Math.sin(i * 2.09) * 0.12, rz: -Math.cos(i * 2.09) * 0.12, color: C.darkWood }); } },
  table: { name: 'Table', w: 15, value: 25, cat: 'furniture', bulky: true, model: (g) => { for (let k = 0; k < 4; k++) g.block(1.6, 0.06, 0.22, { y: 0.71, z: -0.33 + k * 0.22, color: C.wood, vary: 0.08 }); for (const [x, z] of [[-0.68, -0.33], [0.68, -0.33], [-0.68, 0.33], [0.68, 0.33]]) g.block(0.09, 0.71, 0.09, { x, z, color: C.darkWood }); for (const z of [-0.33, 0.33]) g.block(1.3, 0.06, 0.04, { y: 0.6, z, color: C.darkWood }); } },
  bench: { name: 'Bench', w: 10, value: 18, cat: 'furniture', bulky: true, seat: 0.46, model: (g) => { g.block(1.6, 0.06, 0.35, { y: 0.4, color: C.wood }); for (const x of [-0.65, 0.65]) g.prism([-0.15, 0, 0.15, 0, 0.1, 0.4, -0.1, 0.4], 0.06, { x, ry: H, color: C.darkWood }); } },
  shelf: { name: 'Shelf', w: 10, value: 20, cat: 'furniture', bulky: true, boards: [0.09, 0.64, 1.19], model: (g) => { g.block(1.2, 1.7, 0.03, { z: -0.165, color: C.darkWood }); for (const y of [0.05, 0.6, 1.15, 1.67]) g.block(1.2, 0.04, 0.36, { y, color: C.wood }); for (const x of [-0.58, 0.58]) g.block(0.04, 1.71, 0.36, { x, color: C.darkWood }); } },
  counter: { name: 'Shop counter', w: 25, value: 40, cat: 'station', bulky: true, station: 'counter', container: 30, model: (g) => { g.block(1.8, 0.95, 0.6, { color: C.wood }); g.block(1.9, 0.06, 0.7, { y: 0.95, color: C.darkWood }); for (let k = 0; k < 6; k++) g.block(0.28, 0.75, 0.02, { x: -0.75 + k * 0.3, y: 0.1, z: 0.305, color: k % 2 ? C.plank : [0.66, 0.5, 0.31] }); g.block(0.22, 0.14, 0.16, { x: 0.65, y: 1.01, color: [0.45, 0.3, 0.18] }); g.box(0.18, 0.02, 0.12, { x: 0.65, y: 1.16, color: BRASS }); } },
  sign: { name: 'Shop sign', w: 4, value: 10, cat: 'station', bulky: true, station: 'sign', model: (g) => { g.cyl(0.05, 0.06, 2.3, 7, { y: 1.15, color: C.darkWood }); g.block(0.95, 0.05, 0.05, { y: 2.05, x: 0.42, color: C.darkWood }); g.box(0.4, 0.04, 0.04, { x: 0.18, y: 1.86, rz: 0.75, color: C.darkWood }); for (const x of [0.15, 0.75]) g.cyl(0.005, 0.005, 0.15, 4, { x, y: 1.97, color: C.iron }); g.block(0.8, 0.5, 0.05, { x: 0.45, y: 1.4, color: C.plank }); g.block(0.82, 0.04, 0.06, { x: 0.45, y: 1.88, color: C.darkWood }); g.cyl(0.11, 0.11, 0.02, 10, { x: 0.45, y: 1.65, rx: H, color: BRASS }); } },
  lantern: { name: 'Lantern', w: 1.5, value: 30, cat: 'furniture', light: true, model: (g) => { g.block(0.2, 0.03, 0.2, { color: C.black }); g.block(0.15, 0.22, 0.15, { y: 0.03, color: [1.0, 0.85, 0.45], vary: 0 }); g.block(0.22, 0.03, 0.22, { y: 0.25, color: C.black }); g.cone(0.13, 0.1, 4, { y: 0.33, ry: 0.78, color: C.black }); g.cyl(0.03, 0.03, 0.015, 8, { y: 0.4, rx: H, color: C.black }); for (const [x, z] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) g.block(0.02, 0.24, 0.02, { x, y: 0.02, z, color: C.black }); } },
  rug: { name: 'Rug', w: 3, value: 12, cat: 'furniture', flat: true, model: (g) => { g.block(1.8, 0.012, 1.2, { color: [0.6, 0.22, 0.18] }); g.block(1.55, 0.014, 0.95, { color: [0.78, 0.62, 0.32] }); g.block(1.3, 0.016, 0.7, { color: [0.3, 0.32, 0.5] }); g.block(0.4, 0.018, 0.4, { ry: 0.78, color: [0.78, 0.62, 0.32] }); } },
  flowers: { name: 'Flower pot', w: 2, value: 8, cat: 'furniture', model: (g) => { g.cyl(0.14, 0.1, 0.22, 10, { y: 0.11, color: [0.72, 0.4, 0.26] }); g.cyl(0.15, 0.15, 0.03, 10, { y: 0.215, color: [0.65, 0.35, 0.22] }); for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 0.07; g.cyl(0.006, 0.006, 0.18, 4, { x: Math.cos(a) * r, y: 0.3, z: Math.sin(a) * r, color: C.green }); g.ico(0.04, { x: Math.cos(a) * r, y: 0.4, z: Math.sin(a) * r, color: [[0.9, 0.3, 0.4], [0.95, 0.85, 0.3], [0.6, 0.4, 0.85]][i % 3] }); } } },
  haybale: { name: 'Hay bale', w: 20, value: 6, cat: 'furniture', bulky: true, horseFood: true, model: (g) => { g.block(1.0, 0.5, 0.6, { color: C.straw, vary: 0.1 }); for (const x of [-0.25, 0.25]) g.block(0.03, 0.51, 0.62, { x, color: [0.6, 0.45, 0.25] }); for (let k = 0; k < 6; k++) g.box(0.3, 0.02, 0.02, { x: -0.3 + k * 0.12, y: 0.51, z: (k % 2) * 0.2 - 0.1, ry: k, color: [0.95, 0.85, 0.5] }); } },
  scarecrow: { name: 'Scarecrow', w: 6, value: 20, cat: 'furniture', bulky: true, model: (g) => { g.cyl(0.04, 0.05, 1.9, 6, { y: 0.95, color: C.bark }); g.cyl(0.03, 0.03, 1.3, 6, { y: 1.45, rz: H, color: C.bark }); g.block(0.45, 0.55, 0.22, { y: 1.05, color: [0.55, 0.35, 0.3] }); g.sphere(0.15, { y: 1.75, color: [0.85, 0.75, 0.45] }); g.cone(0.3, 0.25, 9, { y: 1.95, color: C.straw }); g.cyl(0.32, 0.32, 0.02, 10, { y: 1.85, color: C.straw }); for (const x of [-0.6, 0.6]) g.cone(0.05, 0.15, 5, { x, y: 1.4, rz: Math.sign(x) * -H, color: C.straw }); } },
};

// models for the rack and the rope
ITEMS.tanning_rack.model = (g) => {
  for (const x of [-0.6, 0.6]) g.cyl(0.04, 0.05, 1.6, 6, { x, y: 0.8, color: C.bark });
  for (const y of [0.25, 1.45]) g.cyl(0.03, 0.03, 1.3, 6, { y, rz: H, color: C.bark });
  g.prism([-0.45, 0.3, 0.45, 0.28, 0.5, 1.4, 0.0, 1.45, -0.5, 1.38], 0.02, { color: [0.62, 0.45, 0.3], vary: 0.1 });
  for (const [x, y] of [[-0.45, 0.32], [0.45, 0.3], [-0.5, 1.36], [0.5, 1.38]]) g.cyl(0.004, 0.004, 0.12, 3, { x: x * 1.1, y, rz: H, color: [0.85, 0.8, 0.6] });
};
ITEMS.rope.model = (g) => {
  for (let k = 0; k < 4; k++) g.torus(0.11 - k * 0.012, 0.016, { y: 0.017 + k * 0.026, rx: H, rz: k * 0.4, color: k % 2 ? [0.72, 0.58, 0.35] : [0.78, 0.64, 0.4] });
  g.cyl(0.015, 0.015, 0.12, 5, { x: 0.14, y: 0.02, z: 0.04, rz: H, ry: 0.5, color: [0.75, 0.62, 0.38] });
};


// ---------- the wider world: lore books, story things, dungeon finds, new herbs, potions, weapons ----------
function bookModel(col) {
  return (g) => { g.block(0.24, 0.05, 0.17, { color: col }); g.block(0.225, 0.04, 0.16, { y: 0.005, x: 0.008, color: [0.93, 0.9, 0.8] }); g.box(0.012, 0.055, 0.17, { x: -0.115, y: 0.0275, color: col.map((c) => c * 0.8) }); g.box(0.06, 0.002, 0.06, { y: 0.051, color: [0.85, 0.7, 0.3] }); };
}
for (const [k, b] of Object.entries(BOOKS)) {
  ITEMS[`book_${k}`] = { name: b.title, w: 0.6, value: b.quest ? 0 : 25, cat: b.quest ? 'quest' : 'book', book: k, model: bookModel(b.color) };
}
function silverBlade(g, len, col, glow) {
  flat(g, [0.0, -0.025, len - 0.08, -0.02, len, 0.0, len - 0.08, 0.02, 0.0, 0.025], 0.012, 0.02, col, 0.02);
  g.box(len * 0.7, 0.016, 0.01, { x: len * 0.4, y: 0.026, color: glow || col.map((c) => c * 0.85), vary: 0 });
}
function amulet(name, gem, value, gear) {
  return { name, w: 0.1, value, cat: 'gear', gear: { slot: 'neck', armor: 0, ...gear }, model: (g) => { g.torus(0.06, 0.005, { y: 0.005, rx: H, color: [0.82, 0.84, 0.88] }); g.ico(0.022, { z: 0.065, y: 0.015, color: gem }); g.cyl(0.03, 0.03, 0.008, 8, { z: 0.065, y: 0.006, color: [0.82, 0.84, 0.88] }); } };
}
function reagentHerb(name, value, stem, bloom) {
  return { name, w: 0.1, value, cat: 'reagent', model: (g) => { for (let i = 0; i < 4; i++) g.cyl(0.005, 0.007, 0.16, 4, { x: -0.04 + i * 0.02, y: 0.008, rz: H + (i - 1.5) * 0.15, color: stem }); for (let i = 0; i < 5; i++) g.ico(0.024, { x: 0.08 + (i % 2) * 0.025, y: 0.02, z: (i - 2) * 0.02, color: bloom }); } };
}
Object.assign(ITEMS, {
  // story
  ember: { name: 'The Ember', w: 0.5, value: 0, cat: 'quest', model: (g) => { g.dodec(0.07, { y: 0.06, color: [1.0, 0.35, 0.08], vary: 0.15 }); g.dodec(0.045, { y: 0.075, x: 0.02, color: [1.0, 0.75, 0.3] }); } },
  barrow_key: { name: 'Barrow key', w: 0.2, value: 0, cat: 'quest', model: (g) => { g.torus(0.035, 0.008, { y: 0.008, rx: H, x: -0.08, color: [0.35, 0.33, 0.3] }); g.box(0.16, 0.014, 0.014, { x: 0.02, y: 0.008, color: [0.35, 0.33, 0.3] }); g.box(0.02, 0.014, 0.05, { x: 0.09, y: 0.008, z: 0.02, color: [0.35, 0.33, 0.3] }); } },
  writ_passage: { name: 'Writ of passage', w: 0.05, value: 60, cat: 'quest', desc: 'Sealed by a reeve. The gate wardens of the walled towns let you through on it.', model: (g) => { g.block(0.22, 0.012, 0.15, { color: [0.95, 0.9, 0.76] }); g.cyl(0.03, 0.03, 0.01, 10, { y: 0.014, x: 0.06, color: [0.75, 0.12, 0.1] }); g.box(0.05, 0.002, 0.11, { y: 0.013, x: 0.06, z: 0.04, color: [0.7, 0.15, 0.12] }); } },
  warden_letter: { name: 'Sealed letter', w: 0.05, value: 0, cat: 'quest', model: (g) => { g.block(0.18, 0.006, 0.12, { color: [0.88, 0.84, 0.72] }); g.cyl(0.02, 0.02, 0.008, 10, { y: 0.008, color: [0.2, 0.2, 0.22] }); } },
  treasure_map: { name: 'Treasure map', w: 0.05, value: 30, cat: 'goods', map: true, model: (g) => { g.block(0.24, 0.006, 0.18, { color: [0.85, 0.75, 0.5] }); g.box(0.04, 0.002, 0.008, { y: 0.007, ry: 0.78, color: [0.7, 0.1, 0.1] }); g.box(0.04, 0.002, 0.008, { y: 0.007, ry: -0.78, color: [0.7, 0.1, 0.1] }); } },
  // dungeon finds
  silver_ore: { name: 'Silver ore', w: 3, value: 14, cat: 'material', model: (g) => { g.dodec(0.12, { y: 0.1, color: [0.55, 0.55, 0.58], jitter: 0.02 }); for (let i = 0; i < 4; i++) g.ico(0.03, { x: Math.cos(i * 1.7) * 0.08, y: 0.14, z: Math.sin(i * 1.7) * 0.08, color: [0.88, 0.9, 0.95] }); } },
  silver_ingot: { name: 'Silver bar', w: 2, value: 40, cat: 'material', model: (g) => g.prism([-0.15, 0, 0.15, 0, 0.12, 0.07, -0.12, 0.07], 0.12, { color: [0.85, 0.87, 0.9], vary: 0.02 }) },
  gem: { name: 'Garnet', w: 0.05, value: 55, cat: 'material', model: (g) => g.ico(0.035, { y: 0.035, color: [0.7, 0.08, 0.15] }) },
  amethyst: { name: 'Amethyst', w: 0.05, value: 65, cat: 'material', model: (g) => g.ico(0.035, { y: 0.035, color: [0.55, 0.25, 0.8] }) },
  old_coins: { name: 'Barrow-crowns', w: 0.2, value: 25, cat: 'goods', model: (g) => { for (let i = 0; i < 5; i++) g.cyl(0.025, 0.025, 0.006, 8, { x: (i % 3) * 0.03, z: Math.floor(i / 3) * 0.03, y: 0.003 + (i % 2) * 0.006, color: [0.75, 0.6, 0.25] }); } },
  bones: { name: 'Old bones', w: 0.6, value: 1, cat: 'material', model: (g) => { for (let i = 0; i < 3; i++) { g.cyl(0.012, 0.012, 0.22, 5, { y: 0.015 + i * 0.02, rz: H, ry: i * 0.9, color: [0.88, 0.86, 0.78] }); } } },
  white_pelt: { name: 'White wolf pelt', w: 2, value: 120, cat: 'material', model: (g) => flat(g, [-0.45, -0.2, -0.1, -0.32, 0.25, -0.25, 0.5, -0.1, 0.45, 0.2, 0.1, 0.32, -0.25, 0.27, -0.5, 0.05], 0.035, 0, [0.94, 0.94, 0.92], 0.05) },
  wolf_pelt: { name: 'Wolf pelt', w: 2, value: 20, cat: 'material', model: (g) => flat(g, [-0.4, -0.2, -0.1, -0.3, 0.2, -0.25, 0.45, -0.1, 0.4, 0.2, 0.1, 0.3, -0.25, 0.25, -0.45, 0.05], 0.03, 0, [0.45, 0.43, 0.4], 0.1) },
  // new reagents
  nightshade: reagentHerb('Nightshade', 10, [0.2, 0.3, 0.18], [0.3, 0.15, 0.45]),
  sunpetal: reagentHerb('Sunpetal', 8, [0.35, 0.55, 0.2], [1.0, 0.8, 0.2]),
  lavender: reagentHerb('Lavender', 6, [0.4, 0.5, 0.3], [0.6, 0.5, 0.85]),
  frost_lichen: { name: 'Frost lichen', w: 0.1, value: 11, cat: 'reagent', model: (g) => { for (let i = 0; i < 7; i++) g.ico(0.03, { x: Math.cos(i) * 0.05, y: 0.012, z: Math.sin(i * 1.3) * 0.05, sy: 0.4, color: [0.75, 0.88, 0.85] }); } },
  cave_pearl: { name: 'Cave pearl', w: 0.05, value: 30, cat: 'reagent', model: (g) => g.sphere(0.03, { y: 0.03, color: [0.92, 0.9, 0.95] }) },
  spider_silk: { name: 'Spider silk', w: 0.1, value: 12, cat: 'reagent', model: (g) => { g.sphere(0.05, { y: 0.04, sx: 1.3, color: [0.92, 0.92, 0.9] }); g.torus(0.04, 0.008, { y: 0.04, color: [0.85, 0.85, 0.82] }); } },
  bone_dust: { name: 'Bone dust', w: 0.1, value: 9, cat: 'reagent', model: (g) => { g.cyl(0.05, 0.06, 0.05, 8, { y: 0.025, color: [0.6, 0.5, 0.4] }); g.sphere(0.045, { y: 0.05, sy: 0.4, color: [0.92, 0.9, 0.84] }); } },
  honeycomb: { name: 'Honeycomb', w: 0.2, value: 9, cat: 'reagent', food: 6, model: (g) => { for (let i = 0; i < 6; i++) g.cyl(0.025, 0.025, 0.04, 6, { x: (i % 3) * 0.044 + (Math.floor(i / 3) % 2) * 0.022, z: Math.floor(i / 3) * 0.038, y: 0.02, color: [0.95, 0.7, 0.2] }); } },
  salt: { name: 'Salt', w: 0.3, value: 4, cat: 'reagent', model: (g) => { g.cyl(0.06, 0.07, 0.07, 8, { y: 0.035, color: [0.7, 0.6, 0.45] }); g.sphere(0.055, { y: 0.07, sy: 0.4, color: [0.97, 0.97, 0.97] }); } },
  troll_tusk: { name: 'Troll tusk', w: 0.8, value: 60, cat: 'reagent', model: (g) => g.cone(0.04, 0.3, 6, { y: 0.04, rz: -H, color: [0.88, 0.84, 0.7] }) },
  // new potions
  potion_regen: potion('Mending draught', [0.95, 0.45, 0.55], 38),
  potion_ironskin: potion('Ironskin tonic', [0.55, 0.55, 0.6], 45),
  potion_shadow: potion('Shadowmilk', [0.2, 0.2, 0.3], 48),
  potion_calm: potion('Calming draught', [0.65, 0.75, 0.95], 30),
  potion_bane: potion('Bane oil', [0.95, 0.4, 0.1], 50),
  // weapons
  silver_sword: { name: 'Silver sword', w: 2.4, value: 160, cat: 'tool', tool: 'silver_sword', model: (g) => {
    silverBlade(g, 0.78, [0.9, 0.92, 0.96]);
    g.box(0.035, 0.03, 0.22, { x: -0.015, y: 0.026, color: [0.75, 0.77, 0.8] });
    g.cyl(0.017, 0.017, 0.15, 8, { x: -0.11, y: 0.026, rz: H, color: [0.2, 0.25, 0.4] });
    g.sphere(0.028, { x: -0.205, y: 0.026, color: [0.55, 0.25, 0.8] });
  }, view: { ry: 0.9 } },
  mace: { name: 'Mace', w: 3.5, value: 80, cat: 'tool', tool: 'mace', model: (g) => {
    handle(g, -0.3, 0.3, 0.02, [0.35, 0.25, 0.15]);
    g.cyl(0.06, 0.06, 0.14, 8, { x: 0.36, y: 0.06, rz: H, color: DARKSTEEL });
    for (let i = 0; i < 6; i++) g.box(0.12, 0.03, 0.03, { x: 0.36, y: 0.06 + Math.cos(i) * 0.06, z: Math.sin(i) * 0.06, rx: i, color: DARKSTEEL });
  }, view: { ry: 0.9 } },
  emberblade: { name: 'Emberblade', w: 2.5, value: 600, cat: 'tool', tool: 'emberblade', model: (g) => {
    silverBlade(g, 0.82, [0.45, 0.42, 0.42], [1.0, 0.45, 0.1]);
    g.box(0.04, 0.035, 0.24, { x: -0.015, y: 0.026, color: [0.85, 0.6, 0.2] });
    g.cyl(0.018, 0.018, 0.16, 8, { x: -0.11, y: 0.026, rz: H, color: [0.5, 0.12, 0.08] });
    g.dodec(0.032, { x: -0.21, y: 0.026, color: [1.0, 0.4, 0.1] });
  }, view: { ry: 0.9 } },
  // gear
  white_cloak: { name: 'White wolf cloak', w: 3, value: 220, cat: 'gear', gear: { slot: 'back', armor: 5, stealth: 0.2 }, model: (g) => { g.block(0.7, 0.05, 0.9, { color: [0.93, 0.93, 0.9], vary: 0.05 }); g.block(0.72, 0.08, 0.15, { z: -0.4, y: 0.02, color: [0.85, 0.85, 0.82] }); } },
  silver_amulet: amulet('Silver amulet', [0.85, 0.87, 0.9], 90, { armor: 2, ward: 0.25 }),
  garnet_amulet: amulet('Garnet amulet', [0.7, 0.08, 0.15], 140, { health: 20 }),
  amethyst_amulet: amulet('Amethyst amulet', [0.55, 0.25, 0.8], 160, { stealth: 0.15, xp: 0.05 }),
  aldra_amulet: amulet('Amulet of the Kindler', [1.0, 0.45, 0.1], 0, { health: 25, armor: 4, ward: 0.3 }),
  // food
  honey_cake: { name: 'Honey cake', w: 0.3, value: 16, cat: 'dish', food: 30, model: (g) => { g.cyl(0.1, 0.11, 0.06, 10, { y: 0.03, color: [0.85, 0.6, 0.3] }); g.cyl(0.09, 0.09, 0.01, 10, { y: 0.064, color: [0.95, 0.72, 0.2] }); } },
  hunters_stew: { name: 'Hunter\'s stew', w: 0.6, value: 22, cat: 'dish', food: 50, model: (g) => bowl(g, [0.45, 0.28, 0.15], [[0.55, 0.3, 0.2], [0.7, 0.6, 0.45], [0.85, 0.5, 0.2]]) },
  smoked_fish: { name: 'Smoked fish', w: 0.4, value: 12, cat: 'dish', food: 26, model: (g) => fishBody(g, [0.6, 0.42, 0.25], [0.45, 0.3, 0.18]) },
  mead: { name: 'Mead', w: 0.5, value: 18, cat: 'dish', food: 8, model: (g) => { g.cyl(0.05, 0.045, 0.13, 10, { y: 0.065, color: [0.55, 0.38, 0.2] }); g.cyl(0.042, 0.042, 0.005, 10, { y: 0.128, color: [0.95, 0.75, 0.3] }); } },
});

Object.assign(ITEMS, {
  // what you wash up in, and what Maud gives you
  rags: { name: 'Sodden rags', w: 1, value: 0, cat: 'gear', gear: { slot: 'body', armor: 0, tint: [0.62, 0.6, 0.55] }, model: (g) => { g.block(0.5, 0.04, 0.45, { color: [0.62, 0.6, 0.55], vary: 0.15 }); } },
  traveller_clothes: { name: 'Alfred\'s old clothes', w: 1.5, value: 12, cat: 'gear', gear: { slot: 'body', armor: 1, tint: [0.42, 0.46, 0.32] }, model: (g) => { g.block(0.55, 0.06, 0.5, { color: [0.42, 0.46, 0.32] }); g.block(0.3, 0.07, 0.48, { x: 0.1, y: 0.04, color: [0.38, 0.3, 0.2] }); } },
  worn_boots: { name: 'Worn boots', w: 1, value: 6, cat: 'gear', gear: { slot: 'feet', armor: 1 }, model: (g) => { for (const z of [-0.1, 0.1]) { g.block(0.26, 0.12, 0.11, { z, color: [0.3, 0.22, 0.15] }); g.block(0.1, 0.22, 0.11, { x: -0.08, z, color: [0.3, 0.22, 0.15] }); } } },
  // found only underground
  coffin: { name: 'Stone coffin', w: 300, value: 0, cat: 'furniture', bulky: true, container: 12, model: (g) => { g.block(2.1, 0.7, 0.85, { color: [0.48, 0.47, 0.44] }); g.block(2.2, 0.14, 0.95, { y: 0.7, color: [0.55, 0.54, 0.5] }); g.box(0.5, 0.04, 0.3, { y: 0.86, x: -0.6, color: [0.45, 0.44, 0.42] }); g.box(0.12, 0.04, 0.6, { y: 0.86, x: 0.2, color: [0.45, 0.44, 0.42] }); } },
  iron_vein: { name: 'Iron vein', w: 500, value: 0, cat: 'scenery', bulky: true, vein: 'iron_ore', model: (g) => { g.dodec(0.7, { y: 0.5, sy: 0.75, color: [0.36, 0.33, 0.3], jitter: 0.08 }); for (let i = 0; i < 6; i++) g.ico(0.09, { x: Math.cos(i * 1.1) * 0.45, y: 0.55 + (i % 2) * 0.2, z: Math.sin(i * 1.1) * 0.45, color: [0.6, 0.38, 0.28] }); } },
  silver_vein: { name: 'Silver vein', w: 500, value: 0, cat: 'scenery', bulky: true, vein: 'silver_ore', model: (g) => { g.dodec(0.7, { y: 0.5, sy: 0.75, color: [0.36, 0.35, 0.36], jitter: 0.08 }); for (let i = 0; i < 6; i++) g.ico(0.09, { x: Math.cos(i * 1.1) * 0.45, y: 0.55 + (i % 2) * 0.2, z: Math.sin(i * 1.1) * 0.45, color: [0.9, 0.92, 0.96] }); } },
  gem_vein: { name: 'Gem-studded rock', w: 500, value: 0, cat: 'scenery', bulky: true, vein: 'gem', model: (g) => { g.dodec(0.65, { y: 0.45, sy: 0.75, color: [0.34, 0.32, 0.33], jitter: 0.08 }); for (let i = 0; i < 5; i++) g.ico(0.08, { x: Math.cos(i * 1.3) * 0.42, y: 0.5 + (i % 2) * 0.2, z: Math.sin(i * 1.3) * 0.42, color: i % 2 ? [0.7, 0.08, 0.15] : [0.55, 0.25, 0.8] }); } },
});

for (const [id, d] of Object.entries(ITEMS)) d.id = id;

// what you can make, where, and the skill level it takes
export const RECIPES = [
  // by hand, anywhere
  { out: 'workbench', n: 1, at: 'hand', in: { log: 3 }, skill: 'crafting' },
  { out: 'campfire', n: 1, at: 'hand', in: { stone: 5, firewood: 3 }, skill: 'crafting' },
  { out: 'torch', n: 1, at: 'hand', in: { stick: 1, wheat: 1 }, skill: 'crafting' },
  // at a workbench
  { out: 'plank', n: 4, at: 'workbench', in: { log: 1 }, skill: 'crafting' },
  { out: 'stick', n: 4, at: 'workbench', in: { plank: 1 }, skill: 'crafting' },
  { out: 'rope', n: 1, at: 'workbench', in: { wheat: 3 }, skill: 'crafting' },
  { out: 'fishing_rod', n: 1, at: 'workbench', in: { stick: 2, rope: 1 }, skill: 'crafting' },
  { out: 'chair', n: 1, at: 'workbench', in: { plank: 3 }, skill: 'crafting' },
  { out: 'stool', n: 1, at: 'workbench', in: { plank: 2 }, skill: 'crafting' },
  { out: 'crate', n: 1, at: 'workbench', in: { plank: 3 }, skill: 'crafting' },
  { out: 'flowers', n: 1, at: 'workbench', in: { stone: 1, berries: 2 }, skill: 'crafting' },
  { out: 'table', n: 1, at: 'workbench', in: { plank: 5 }, skill: 'crafting', lvl: 2 },
  { out: 'bench', n: 1, at: 'workbench', in: { plank: 4 }, skill: 'crafting', lvl: 2 },
  { out: 'barrel', n: 1, at: 'workbench', in: { plank: 5, rope: 1 }, skill: 'crafting', lvl: 2 },
  { out: 'sign', n: 1, at: 'workbench', in: { plank: 2, stick: 1 }, skill: 'crafting', lvl: 2 },
  { out: 'rug', n: 1, at: 'workbench', in: { wheat: 6 }, skill: 'crafting', lvl: 2 },
  { out: 'tanning_rack', n: 1, at: 'workbench', in: { stick: 6, rope: 2 }, skill: 'crafting', lvl: 2 },
  { out: 'scarecrow', n: 1, at: 'workbench', in: { stick: 3, wheat: 4 }, skill: 'crafting', lvl: 2 },
  { out: 'shelf', n: 1, at: 'workbench', in: { plank: 4 }, skill: 'crafting', lvl: 3 },
  { out: 'chest', n: 1, at: 'workbench', in: { plank: 6, iron_ingot: 1 }, skill: 'crafting', lvl: 3 },
  { out: 'bed', n: 1, at: 'workbench', in: { plank: 6, wheat: 4 }, skill: 'crafting', lvl: 3 },
  { out: 'lantern', n: 1, at: 'workbench', in: { iron_ingot: 1, stick: 1 }, skill: 'crafting', lvl: 3 },
  { out: 'quern', n: 1, at: 'workbench', in: { stone: 6, stick: 2 }, skill: 'crafting', lvl: 3 },
  { out: 'furnace', n: 1, at: 'workbench', in: { stone: 16 }, skill: 'crafting', lvl: 3 },
  { out: 'anvil', n: 1, at: 'workbench', in: { iron_ingot: 4, log: 1 }, skill: 'crafting', lvl: 3 },
  { out: 'counter', n: 1, at: 'workbench', in: { plank: 8 }, skill: 'crafting', lvl: 4 },
  { out: 'stove', n: 1, at: 'workbench', in: { stone: 10, iron_ingot: 2 }, skill: 'crafting', lvl: 4 },
  { out: 'oven', n: 1, at: 'workbench', in: { stone: 14 }, skill: 'crafting', lvl: 4 },
  { out: 'keg', n: 1, at: 'workbench', in: { plank: 6, iron_ingot: 1 }, skill: 'crafting', lvl: 4 },
  { out: 'leather_pack', n: 1, at: 'workbench', in: { leather: 4, rope: 2 }, skill: 'crafting', lvl: 5 },
  { out: 'leather_cap', n: 1, at: 'workbench', in: { leather: 1 }, skill: 'crafting', lvl: 2 },
  { out: 'leather_boots', n: 1, at: 'workbench', in: { leather: 2 }, skill: 'crafting', lvl: 2 },
  { out: 'leather_armor', n: 1, at: 'workbench', in: { leather: 4, rope: 1 }, skill: 'crafting', lvl: 3 },
  { out: 'fur_cloak', n: 1, at: 'workbench', in: { hide: 3, rope: 1 }, skill: 'crafting', lvl: 3 },
  { out: 'wooden_shield', n: 1, at: 'workbench', in: { plank: 4, iron_ingot: 1 }, skill: 'crafting', lvl: 2 },
  { out: 'iron_helm', n: 1, at: 'anvil', in: { iron_ingot: 3, leather: 1 }, skill: 'smithing', lvl: 3 },
  { out: 'iron_shield', n: 1, at: 'anvil', in: { iron_ingot: 4, plank: 2 }, skill: 'smithing', lvl: 4 },
  { out: 'chainmail', n: 1, at: 'anvil', in: { iron_ingot: 6, leather: 2 }, skill: 'smithing', lvl: 6 },
  { out: 'bowl', n: 2, at: 'workbench', in: { plank: 1 }, skill: 'crafting' },
  { out: 'bucket', n: 1, at: 'workbench', in: { plank: 2, iron_ingot: 1 }, skill: 'crafting' },
  { out: 'alchemy_table', n: 1, at: 'workbench', in: { plank: 4, stone: 2, iron_ingot: 1 }, skill: 'crafting', lvl: 2 },
  { out: 'clay_jar', n: 2, at: 'workbench', in: { stone: 1 }, skill: 'crafting' },
  { out: 'candle', n: 2, at: 'workbench', in: { wheat: 1, stick: 1 }, skill: 'crafting' },
  // at an anvil
  { out: 'knife', n: 1, at: 'anvil', in: { iron_ingot: 1, stick: 1 }, skill: 'smithing' },
  { out: 'hammer', n: 1, at: 'anvil', in: { iron_ingot: 1, stick: 1 }, skill: 'smithing' },
  { out: 'hoe', n: 1, at: 'anvil', in: { iron_ingot: 1, stick: 2 }, skill: 'smithing' },
  { out: 'axe', n: 1, at: 'anvil', in: { iron_ingot: 2, stick: 2 }, skill: 'smithing', lvl: 2 },
  { out: 'pickaxe', n: 1, at: 'anvil', in: { iron_ingot: 2, stick: 2 }, skill: 'smithing', lvl: 3 },
  { out: 'sword', n: 1, at: 'anvil', in: { iron_ingot: 3, leather: 1 }, skill: 'smithing', lvl: 5 },
  // milling and tanning (no fuel)
  { out: 'flour', n: 1, at: 'quern', in: { wheat: 3 }, time: 4, skill: 'farming' },
  { out: 'leather', n: 1, at: 'tanning', in: { hide: 1 }, time: 20, skill: 'hunting' },
  // brewing: slow, no fire
  { out: 'ale', n: 3, at: 'brewing', in: { wheat: 4 }, time: 60, skill: 'cooking', lvl: 3 },
  { out: 'cider', n: 3, at: 'brewing', in: { apple: 4 }, time: 60, skill: 'cooking', lvl: 3 },
  { out: 'berry_wine', n: 2, at: 'brewing', in: { berries: 6 }, time: 90, skill: 'cooking', lvl: 5 },
  // cooking and smelting (needs firewood in the station)
  { out: 'cooked_fish', n: 1, at: ['campfire', 'stove'], in: { raw_fish: 1 }, time: 6, skill: 'cooking' },
  { out: 'roast_meat', n: 1, at: ['campfire', 'stove'], in: { raw_meat: 1 }, time: 8, skill: 'cooking' },
  { out: 'baked_potato', n: 1, at: ['campfire', 'oven'], in: { potato: 1 }, time: 6, skill: 'cooking' },
  { out: 'grilled_mushroom', n: 1, at: ['campfire'], in: { mushroom: 2 }, time: 4, skill: 'cooking' },
  { out: 'herbal_tea', n: 1, at: ['campfire', 'stove'], in: { herbs: 2 }, time: 4, skill: 'cooking' },
  { out: 'omelette', n: 1, at: 'stove', in: { egg: 2 }, time: 5, skill: 'cooking', lvl: 2 },
  { out: 'carrot_soup', n: 1, at: 'stove', in: { carrot: 3 }, time: 8, skill: 'cooking', lvl: 2 },
  { out: 'mushroom_soup', n: 1, at: 'stove', in: { mushroom: 3 }, time: 8, skill: 'cooking', lvl: 2 },
  { out: 'bread', n: 2, at: 'oven', in: { flour: 2 }, time: 10, skill: 'cooking', lvl: 2 },
  { out: 'stew', n: 1, at: 'stove', in: { raw_meat: 1, carrot: 1, potato: 1 }, time: 12, skill: 'cooking', lvl: 3 },
  { out: 'fish_chowder', n: 1, at: 'stove', in: { raw_fish: 1, potato: 2 }, time: 10, skill: 'cooking', lvl: 3 },
  { out: 'berry_pie', n: 1, at: 'oven', in: { flour: 1, berries: 3 }, time: 12, skill: 'cooking', lvl: 4 },
  { out: 'apple_pie', n: 1, at: 'oven', in: { flour: 1, apple: 2 }, time: 12, skill: 'cooking', lvl: 4 },
  { out: 'fish_pie', n: 1, at: 'oven', in: { flour: 1, raw_fish: 1, potato: 1 }, time: 14, skill: 'cooking', lvl: 5 },
  { out: 'iron_ingot', n: 1, at: 'furnace', in: { iron_ore: 2 }, time: 10, skill: 'smithing' },
  // ----- the wider world -----
  { out: 'silver_ingot', n: 1, at: 'furnace', in: { silver_ore: 2 }, time: 14, skill: 'smithing', lvl: 3 },
  { out: 'silver_sword', n: 1, at: 'anvil', in: { silver_ingot: 3, iron_ingot: 1, leather: 1 }, skill: 'smithing', lvl: 7 },
  { out: 'mace', n: 1, at: 'anvil', in: { iron_ingot: 4, stick: 1 }, skill: 'smithing', lvl: 4 },
  { out: 'silver_amulet', n: 1, at: 'anvil', in: { silver_ingot: 1 }, skill: 'smithing', lvl: 4 },
  { out: 'garnet_amulet', n: 1, at: 'anvil', in: { silver_ingot: 1, gem: 1 }, skill: 'smithing', lvl: 6 },
  { out: 'amethyst_amulet', n: 1, at: 'anvil', in: { silver_ingot: 1, amethyst: 1 }, skill: 'smithing', lvl: 6 },
  { out: 'white_cloak', n: 1, at: 'workbench', in: { white_pelt: 1, leather: 1, rope: 1 }, skill: 'crafting', lvl: 5 },
  { out: 'fur_cloak', n: 1, at: 'workbench', in: { wolf_pelt: 2, rope: 1 }, skill: 'crafting', lvl: 3 },
  { out: 'leather', n: 1, at: 'tanning', in: { wolf_pelt: 1 }, time: 20, skill: 'hunting' },
  { out: 'bone_dust', n: 2, at: 'quern', in: { bones: 1 }, time: 6, skill: 'alchemy' },
  { out: 'honey_cake', n: 2, at: 'oven', in: { flour: 1, egg: 1, honeycomb: 1 }, time: 10, skill: 'cooking', lvl: 3 },
  { out: 'hunters_stew', n: 1, at: 'stove', in: { raw_meat: 1, mushroom: 1, potato: 1 }, time: 10, skill: 'cooking', lvl: 3 },
  { out: 'smoked_fish', n: 2, at: 'campfire', in: { raw_fish: 2, salt: 1 }, time: 10, skill: 'cooking', lvl: 2 },
  // ----- more kitchen, more workbench
  { out: 'grilled_trout', n: 1, at: ['campfire', 'stove'], in: { trout: 1 }, time: 7, skill: 'cooking' },
  { out: 'fish_skewer', n: 2, at: 'campfire', in: { raw_fish: 1, stick: 1 }, time: 5, skill: 'cooking' },
  { out: 'eel_stew', n: 1, at: 'stove', in: { eel: 1, potato: 1, onion: 1 }, time: 12, skill: 'cooking', lvl: 3 },
  { out: 'baked_pike', n: 1, at: 'oven', in: { pike: 1, herbs: 1, onion: 1 }, time: 16, skill: 'cooking', lvl: 5 },
  { out: 'cabbage_soup', n: 1, at: 'stove', in: { cabbage: 1, potato: 1 }, time: 10, skill: 'cooking', lvl: 2 },
  { out: 'onion_soup', n: 1, at: 'stove', in: { onion: 2, bread: 1 }, time: 10, skill: 'cooking', lvl: 2 },
  { out: 'herb_bread', n: 1, at: 'oven', in: { flour: 1, herbs: 2 }, time: 12, skill: 'cooking', lvl: 2 },
  { out: 'porridge', n: 1, at: 'stove', in: { wheat: 2, honeycomb: 1 }, time: 8, skill: 'cooking' },
  { out: 'roast_vegetables', n: 1, at: 'oven', in: { carrot: 1, potato: 1, onion: 1 }, time: 12, skill: 'cooking', lvl: 2 },
  { out: 'shepherds_pie', n: 1, at: 'oven', in: { raw_meat: 1, potato: 2, onion: 1, flour: 1 }, time: 18, skill: 'cooking', lvl: 5 },
  { out: 'herbal_tea', n: 2, at: ['campfire', 'stove'], in: { herbs: 1, chamomile: 1 }, time: 5, skill: 'cooking' },
  { out: 'spiced_cider', n: 1, at: 'stove', in: { cider: 1, honeycomb: 1 }, time: 6, skill: 'cooking', lvl: 2 },
  { out: 'mulled_wine', n: 1, at: 'stove', in: { wine: 1, honeycomb: 1, herbs: 1 }, time: 6, skill: 'cooking', lvl: 3 },
  { out: 'fur_hat', n: 1, at: 'workbench', in: { fox_pelt: 1, leather: 1 }, skill: 'crafting', lvl: 2 },
  { out: 'hunter_cloak', n: 1, at: 'workbench', in: { fox_pelt: 2, leather: 1 }, skill: 'crafting', lvl: 4 },
  { out: 'padded_jerkin', n: 1, at: 'workbench', in: { leather: 2, rope: 1 }, skill: 'crafting', lvl: 3 },
  { out: 'scale_mail', n: 1, at: 'anvil', in: { iron_ingot: 4, leather: 2 }, skill: 'smithing', lvl: 6 },
  { out: 'iron_boots', n: 1, at: 'anvil', in: { iron_ingot: 2, leather: 1 }, skill: 'smithing', lvl: 3 },
  { out: 'carved_figure', n: 2, at: 'workbench', in: { plank: 1 }, skill: 'crafting', lvl: 2 },
  { out: 'wicker_basket', n: 1, at: 'hand', in: { stick: 4 }, skill: 'crafting' },
  { out: 'mead', n: 3, at: 'brewing', in: { honeycomb: 3 }, time: 60, skill: 'cooking', lvl: 4 },
];

export const FIRE_STATIONS = new Set(['campfire', 'stove', 'oven', 'furnace']);
export const TIMED_STATIONS = new Set(['campfire', 'stove', 'oven', 'furnace', 'quern', 'tanning', 'brewing']);

// what kind of tool an item is (a rusty dagger is still a knife)
export function toolKind(id) { return (id && ITEMS[id]?.tool) || id; }

export function recipesAt(station) {
  return RECIPES.filter((r) => (Array.isArray(r.at) ? r.at.includes(station) : r.at === station));
}

// build all item models once
export function buildItemModels() {
  const out = {};
  let s = 100;
  for (const [id, d] of Object.entries(ITEMS)) {
    const g = new Geo(s++);
    d.model(g);
    const geo = g.build();
    // centre horizontally, base at y=0
    const bb = geo.boundingBox;
    geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    const b = geo.boundingBox;
    d.hx = Math.max(0.03, (b.max.x - b.min.x) / 2); d.hy = b.max.y - b.min.y; d.hz = Math.max(0.03, (b.max.z - b.min.z) / 2);
    d.solid = d.bulky || Math.max(d.hx, d.hz) > 0.3 || d.hy > 0.3;
    out[id] = geo;
  }
  return out;
}

export function itemName(id, n = 1) {
  const d = ITEMS[id];
  if (!d) return id;
  return n > 1 ? `${d.name} ×${n}` : d.name;
}
