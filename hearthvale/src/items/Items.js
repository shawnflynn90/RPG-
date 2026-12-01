// Every kind of thing that can exist as a loose object in the world: what it is called, how heavy it is,
// what it is worth, what it does, and what it looks like. Models are built at the origin with their base at y=0.
import { Geo, C } from '../core/Geo.js';

const H = Math.PI / 2;

// ---------- small model helpers ----------
function bowl(g, liquid) {
  g.cyl(0.13, 0.09, 0.08, 9, { y: 0.04, color: C.wood });
  g.cyl(0.115, 0.115, 0.01, 9, { y: 0.075, color: liquid, vary: 0.03 });
}
function pie(g, top) {
  g.cyl(0.17, 0.15, 0.06, 10, { y: 0.03, color: C.bread });
  g.cyl(0.14, 0.14, 0.01, 10, { y: 0.065, color: top });
}
function pouch(g, tie) {
  g.sphere(0.07, { y: 0.06, sy: 0.85, color: C.cloth });
  g.cyl(0.02, 0.03, 0.04, 6, { y: 0.13, color: tie });
}
function tool(g, head) {
  g.cyl(0.022, 0.026, 0.85, 6, { x: 0, y: 0.03, rz: H, color: C.darkWood });
  head(g);
}

export const ITEMS = {
  // ----- materials -----
  log: { name: 'Log', w: 12, value: 4, cat: 'material', model: (g) => { g.cyl(0.2, 0.2, 1.8, 8, { y: 0.2, rz: H, color: C.bark }); g.cyl(0.17, 0.17, 1.81, 8, { y: 0.2, rz: H, color: [0.8, 0.66, 0.45] }); } },
  plank: { name: 'Plank', w: 2, value: 2, cat: 'material', model: (g) => g.block(1.4, 0.06, 0.24, { color: C.plank }) },
  firewood: { name: 'Firewood', w: 1, value: 1, cat: 'material', fuel: 1, model: (g) => { g.block(0.45, 0.12, 0.13, { color: [0.78, 0.62, 0.42] }); g.block(0.45, 0.03, 0.13, { y: 0.12, color: C.bark }); } },
  stick: { name: 'Stick', w: 0.3, value: 1, cat: 'material', model: (g) => { g.cyl(0.025, 0.03, 0.9, 5, { y: 0.03, rz: H, color: C.bark }); g.cyl(0.012, 0.015, 0.25, 4, { x: 0.15, y: 0.07, z: 0.05, rz: H, ry: 0.6, color: C.bark }); } },
  stone: { name: 'Stone', w: 2, value: 1, cat: 'material', model: (g) => g.dodec(0.14, { y: 0.1, sy: 0.75, color: C.rock, jitter: 0.06 }) },
  iron_ore: { name: 'Iron ore', w: 3, value: 6, cat: 'material', model: (g) => { g.dodec(0.15, { y: 0.11, sy: 0.75, color: [0.42, 0.38, 0.36], jitter: 0.06 }); g.box(0.07, 0.06, 0.07, { x: 0.08, y: 0.17, rz: 0.5, color: C.copper }); g.box(0.06, 0.05, 0.06, { x: -0.07, y: 0.15, z: 0.06, rx: 0.4, color: C.copper }); } },
  iron_ingot: { name: 'Iron ingot', w: 2, value: 15, cat: 'material', model: (g) => { g.block(0.3, 0.07, 0.12, { color: C.iron }); g.block(0.24, 0.02, 0.08, { y: 0.07, color: C.steel }); } },

  // ----- produce -----
  berries: { name: 'Berries', w: 0.2, value: 2, cat: 'food', food: 6, model: (g) => { g.cyl(0.1, 0.1, 0.01, 6, { y: 0.005, color: C.leaf }); for (let i = 0; i < 7; i++) g.ico(0.035, { x: Math.cos(i * 2.4) * 0.05 * (i % 3), y: 0.04 + (i % 2) * 0.03, z: Math.sin(i * 2.4) * 0.05 * (i % 3), color: C.berry }); } },
  apple: { name: 'Apple', w: 0.2, value: 2, cat: 'food', food: 8, model: (g) => { g.ico(0.07, { y: 0.065, color: C.apple }, 1); g.cyl(0.005, 0.005, 0.04, 4, { y: 0.14, color: C.bark }); } },
  mushroom: { name: 'Mushroom', w: 0.1, value: 2, cat: 'food', food: 4, model: (g) => { g.cyl(0.03, 0.04, 0.1, 6, { y: 0.05, color: C.white }); g.cone(0.09, 0.07, 8, { y: 0.13, color: C.mush }); } },
  wheat: { name: 'Wheat', w: 0.5, value: 2, cat: 'crop', model: (g) => { g.cyl(0.05, 0.05, 0.75, 6, { y: 0.05, rz: H, color: C.straw }); g.cyl(0.07, 0.04, 0.28, 6, { x: 0.45, y: 0.06, rz: H, color: C.wheat }); g.cyl(0.055, 0.055, 0.05, 6, { x: -0.1, y: 0.05, rz: H, color: C.darkWood }); } },
  flour: { name: 'Flour', w: 1, value: 6, cat: 'material', model: (g) => { g.sphere(0.16, { y: 0.13, sy: 0.85, color: C.white }); g.cyl(0.04, 0.06, 0.08, 6, { y: 0.28, color: C.cloth }); } },
  carrot: { name: 'Carrot', w: 0.2, value: 3, cat: 'food', food: 6, model: (g) => { g.cone(0.035, 0.2, 6, { x: 0.02, y: 0.035, rz: -H, color: C.carrot }); g.cone(0.03, 0.1, 5, { x: -0.12, y: 0.04, rz: H, color: C.green }); } },
  potato: { name: 'Potato', w: 0.3, value: 2, cat: 'food', food: 3, model: (g) => g.dodec(0.065, { y: 0.045, sx: 1.3, sy: 0.75, color: C.potato, jitter: 0.02 }) },
  raw_fish: { name: 'Raw fish', w: 0.6, value: 6, cat: 'food', food: 3, model: (g) => { g.sphere(0.13, { y: 0.05, sx: 1.9, sy: 0.4, sz: 0.55, color: C.fish }); g.tris([0, 0, 0, 0.1, 0.07, 0, 0.1, -0.07, 0], { x: -0.24, y: 0.05, color: C.fish }); g.tris([0, 0, 0, 0.1, -0.07, 0, 0.1, 0.07, 0], { x: -0.24, y: 0.05, color: C.fish }); } },
  raw_meat: { name: 'Raw meat', w: 1, value: 8, cat: 'food', food: 2, model: (g) => { g.block(0.22, 0.08, 0.15, { color: C.meat }); g.cyl(0.015, 0.015, 0.1, 5, { x: 0.14, y: 0.04, rz: H, color: C.white }); } },
  egg: { name: 'Egg', w: 0.1, value: 2, cat: 'food', food: 3, model: (g) => g.sphere(0.035, { y: 0.04, sy: 1.3, color: [0.92, 0.86, 0.74] }) },

  // ----- dishes -----
  bread: { name: 'Bread', w: 0.5, value: 14, cat: 'dish', food: 30, model: (g) => { g.sphere(0.15, { y: 0.06, sx: 1.4, sy: 0.55, color: C.bread }); g.box(0.02, 0.02, 0.15, { x: 0.05, y: 0.13, ry: 0.4, color: [0.6, 0.4, 0.2] }); } },
  cooked_fish: { name: 'Grilled fish', w: 0.5, value: 14, cat: 'dish', food: 25, model: (g) => { g.sphere(0.13, { y: 0.05, sx: 1.9, sy: 0.4, sz: 0.55, color: [0.72, 0.5, 0.28] }); g.tris([0, 0, 0, 0.1, 0.07, 0, 0.1, -0.07, 0], { x: -0.24, y: 0.05, color: [0.6, 0.4, 0.2] }); } },
  roast_meat: { name: 'Roast meat', w: 0.8, value: 18, cat: 'dish', food: 35, model: (g) => { g.sphere(0.11, { y: 0.08, sx: 1.3, color: C.cooked }); g.cyl(0.018, 0.018, 0.16, 5, { x: 0.18, y: 0.08, rz: H, color: C.white }); } },
  baked_potato: { name: 'Baked potato', w: 0.3, value: 6, cat: 'dish', food: 18, model: (g) => { g.dodec(0.07, { y: 0.05, sx: 1.3, sy: 0.75, color: [0.5, 0.36, 0.2], jitter: 0.02 }); g.box(0.05, 0.01, 0.03, { y: 0.1, color: [0.95, 0.85, 0.4] }); } },
  grilled_mushroom: { name: 'Grilled mushrooms', w: 0.2, value: 6, cat: 'dish', food: 12, model: (g) => { g.cyl(0.008, 0.008, 0.4, 4, { y: 0.04, rz: H, color: C.wood }); for (let i = 0; i < 3; i++) g.sphere(0.04, { x: -0.08 + i * 0.08, y: 0.05, sy: 0.7, color: [0.55, 0.35, 0.2] }); } },
  stew: { name: 'Hearty stew', w: 1, value: 30, cat: 'dish', food: 60, model: (g) => bowl(g, [0.55, 0.3, 0.15]) },
  mushroom_soup: { name: 'Mushroom soup', w: 0.8, value: 16, cat: 'dish', food: 40, model: (g) => bowl(g, [0.7, 0.6, 0.45]) },
  fish_chowder: { name: 'Fish chowder', w: 1, value: 28, cat: 'dish', food: 55, model: (g) => bowl(g, [0.9, 0.85, 0.7]) },
  berry_pie: { name: 'Berry pie', w: 0.8, value: 26, cat: 'dish', food: 45, model: (g) => pie(g, C.berry) },
  apple_pie: { name: 'Apple pie', w: 0.8, value: 26, cat: 'dish', food: 45, model: (g) => pie(g, [0.85, 0.65, 0.3]) },

  // ----- seeds -----
  wheat_seeds: { name: 'Wheat seeds', w: 0.1, value: 2, cat: 'seed', grows: 'wheat', model: (g) => pouch(g, C.wheat) },
  carrot_seeds: { name: 'Carrot seeds', w: 0.1, value: 3, cat: 'seed', grows: 'carrot', model: (g) => pouch(g, C.carrot) },
  sapling: { name: 'Sapling', w: 1, value: 4, cat: 'seed', tree: 'oak', model: (g) => { g.sphere(0.1, { y: 0.08, sy: 0.8, color: C.soil }); g.cyl(0.01, 0.015, 0.4, 4, { y: 0.3, color: C.bark }); g.ico(0.12, { y: 0.5, color: C.leaf2 }); } },
  pine_cone: { name: 'Pine cone', w: 0.1, value: 2, cat: 'seed', tree: 'pine', model: (g) => g.cone(0.045, 0.1, 7, { y: 0.05, rz: H, color: [0.45, 0.3, 0.18] }) },

  // ----- tools -----
  axe: { name: 'Axe', w: 2, value: 40, cat: 'tool', tool: 'axe', model: (g) => tool(g, (t) => { t.block(0.08, 0.035, 0.14, { x: 0.38, y: 0.015, color: C.iron }); t.block(0.05, 0.03, 0.2, { x: 0.38, y: 0.017, z: 0.08, color: C.steel }); }) },
  pickaxe: { name: 'Pickaxe', w: 3, value: 55, cat: 'tool', tool: 'pickaxe', model: (g) => tool(g, (t) => { t.cyl(0.02, 0.035, 0.5, 5, { x: 0.38, y: 0.03, rx: H, color: C.iron }); }) },
  hammer: { name: 'Hammer', w: 1.5, value: 30, cat: 'tool', tool: 'hammer', model: (g) => tool(g, (t) => t.block(0.09, 0.08, 0.2, { x: 0.38, y: 0, color: C.iron })) },
  hoe: { name: 'Hoe', w: 1.5, value: 30, cat: 'tool', tool: 'hoe', model: (g) => tool(g, (t) => t.block(0.04, 0.03, 0.16, { x: 0.4, y: 0.015, z: 0.07, color: C.iron })) },
  fishing_rod: { name: 'Fishing rod', w: 1, value: 15, cat: 'tool', tool: 'rod', model: (g) => { g.cyl(0.01, 0.022, 1.6, 5, { x: 0.3, y: 0.025, rz: H, color: C.wood }); g.cyl(0.04, 0.04, 0.04, 8, { x: -0.3, y: 0.05, rx: H, color: C.iron }); } },
  sword: { name: 'Sword', w: 2.5, value: 70, cat: 'tool', tool: 'sword', model: (g) => { g.block(0.75, 0.02, 0.06, { x: 0.32, color: C.steel }); g.block(0.04, 0.03, 0.22, { x: -0.06, color: C.iron }); g.cyl(0.02, 0.02, 0.16, 6, { x: -0.16, y: 0.02, rz: H, color: C.darkWood }); } },

  // ----- furniture & workstations (too bulky for the backpack: carry them in your arms) -----
  workbench: { name: 'Workbench', w: 30, value: 30, cat: 'station', bulky: true, station: 'workbench', model: (g) => { g.block(1.6, 0.1, 0.8, { y: 0.8, color: C.wood }); for (const [x, z] of [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]]) g.block(0.1, 0.8, 0.1, { x, z, color: C.darkWood }); g.block(1.4, 0.04, 0.6, { y: 0.25, color: C.darkWood }); g.block(0.5, 0.02, 0.15, { x: 0.3, y: 0.9, z: 0.1, ry: 0.3, color: C.steel }); g.block(0.15, 0.12, 0.15, { x: -0.6, y: 0.9, z: -0.2, color: C.iron }); } },
  campfire: { name: 'Campfire', w: 10, value: 15, cat: 'station', bulky: true, station: 'campfire', fire: 0.45, model: (g) => { for (let i = 0; i < 8; i++) g.dodec(0.13, { x: Math.cos(i * 0.785) * 0.45, y: 0.08, z: Math.sin(i * 0.785) * 0.45, color: C.rock }); for (let i = 0; i < 4; i++) g.cyl(0.05, 0.06, 0.7, 5, { x: Math.cos(i * 1.57) * 0.12, y: 0.25, z: Math.sin(i * 1.57) * 0.12, rx: Math.sin(i * 1.57) * 0.5, rz: -Math.cos(i * 1.57) * 0.5, color: C.bark }); g.block(0.8, 0.12, 0.05, { y: 0.75, z: 0, color: C.darkWood }); g.cyl(0.02, 0.02, 0.8, 4, { x: -0.4, y: 0.4, color: C.darkWood }); g.cyl(0.02, 0.02, 0.8, 4, { x: 0.4, y: 0.4, color: C.darkWood }); } },
  stove: { name: 'Stove', w: 60, value: 90, cat: 'station', bulky: true, station: 'stove', fire: 0.5, model: (g) => { g.block(1.1, 0.85, 0.75, { color: C.stone }); g.block(0.5, 0.3, 0.05, { y: 0.15, z: 0.37, color: C.black }); g.block(1.15, 0.08, 0.8, { y: 0.85, color: C.iron }); g.cyl(0.08, 0.08, 1.4, 6, { x: -0.4, y: 1.6, z: -0.25, color: C.black }); g.cyl(0.2, 0.17, 0.25, 8, { x: 0.15, y: 1.05, color: C.black }); } },
  oven: { name: 'Bread oven', w: 80, value: 70, cat: 'station', bulky: true, station: 'oven', fire: 0.4, model: (g) => { g.block(1.4, 0.7, 1.2, { color: C.stone }); g.sphere(0.6, { y: 0.7, sy: 0.75, color: [0.66, 0.5, 0.42] }); g.block(0.4, 0.3, 0.1, { y: 0.75, z: 0.55, color: C.black }); } },
  quern: { name: 'Millstone', w: 40, value: 35, cat: 'station', bulky: true, station: 'quern', model: (g) => { g.block(0.8, 0.5, 0.8, { color: C.wood }); g.cyl(0.35, 0.35, 0.12, 10, { y: 0.56, color: C.stone }); g.cyl(0.33, 0.33, 0.12, 10, { y: 0.68, color: C.rock }); g.cyl(0.02, 0.02, 0.3, 5, { x: 0.22, y: 0.85, color: C.darkWood }); } },
  furnace: { name: 'Furnace', w: 90, value: 60, cat: 'station', bulky: true, station: 'furnace', fire: 0.6, model: (g) => { g.cyl(0.45, 0.65, 1.5, 8, { y: 0.75, color: C.stone }); g.cyl(0.25, 0.35, 0.6, 8, { y: 1.8, color: [0.5, 0.45, 0.4] }); g.block(0.35, 0.35, 0.1, { y: 0.25, z: 0.58, color: C.black }); } },
  chest: { name: 'Chest', w: 15, value: 35, cat: 'furniture', bulky: true, container: 24, model: (g) => { g.block(0.9, 0.45, 0.55, { color: C.wood }); g.block(0.92, 0.12, 0.57, { y: 0.45, color: C.darkWood }); g.block(0.06, 0.58, 0.58, { x: -0.3, color: C.iron }); g.block(0.06, 0.58, 0.58, { x: 0.3, color: C.iron }); g.block(0.08, 0.1, 0.02, { y: 0.42, z: 0.29, color: C.gold }); } },
  barrel: { name: 'Barrel', w: 12, value: 25, cat: 'furniture', bulky: true, container: 12, model: (g) => { g.cyl(0.3, 0.27, 0.85, 10, { y: 0.425, color: C.wood }); g.cyl(0.31, 0.31, 0.05, 10, { y: 0.2, color: C.iron }); g.cyl(0.31, 0.31, 0.05, 10, { y: 0.65, color: C.iron }); g.cyl(0.26, 0.26, 0.02, 10, { y: 0.85, color: C.darkWood }); } },
  crate: { name: 'Crate', w: 6, value: 10, cat: 'furniture', bulky: true, container: 8, model: (g) => { g.block(0.6, 0.6, 0.6, { color: C.plank }); g.block(0.62, 0.08, 0.62, { y: 0.52, color: C.wood }); g.block(0.62, 0.08, 0.62, { y: 0, color: C.wood }); g.box(0.05, 0.75, 0.62, { y: 0.3, rz: 0.78, x: 0, color: C.wood }); } },
  bed: { name: 'Bed', w: 30, value: 60, cat: 'furniture', bulky: true, bed: true, model: (g) => { g.block(1.05, 0.3, 2.1, { color: C.darkWood }); g.block(0.95, 0.16, 2.0, { y: 0.3, color: C.cloth }); g.block(0.97, 0.06, 1.3, { y: 0.44, z: 0.32, color: [0.55, 0.22, 0.2] }); g.block(0.6, 0.12, 0.35, { y: 0.44, z: -0.75, color: C.white }); g.block(1.05, 0.9, 0.08, { z: -1.05, color: C.darkWood }); } },
  chair: { name: 'Chair', w: 5, value: 15, cat: 'furniture', bulky: true, seat: 0.47, model: (g) => { g.block(0.46, 0.05, 0.46, { y: 0.44, color: C.wood }); for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) g.block(0.05, 0.44, 0.05, { x, z, color: C.darkWood }); g.block(0.46, 0.5, 0.05, { y: 0.49, z: -0.21, color: C.wood }); } },
  stool: { name: 'Stool', w: 3, value: 8, cat: 'furniture', bulky: true, seat: 0.5, model: (g) => { g.cyl(0.2, 0.2, 0.05, 8, { y: 0.48, color: C.wood }); for (let i = 0; i < 3; i++) g.cyl(0.025, 0.03, 0.48, 5, { x: Math.cos(i * 2.09) * 0.13, y: 0.24, z: Math.sin(i * 2.09) * 0.13, color: C.darkWood }); } },
  table: { name: 'Table', w: 15, value: 25, cat: 'furniture', bulky: true, model: (g) => { g.block(1.6, 0.07, 0.9, { y: 0.73, color: C.wood }); for (const [x, z] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) g.block(0.08, 0.73, 0.08, { x, z, color: C.darkWood }); } },
  bench: { name: 'Bench', w: 10, value: 18, cat: 'furniture', bulky: true, seat: 0.46, model: (g) => { g.block(1.6, 0.06, 0.35, { y: 0.42, color: C.wood }); g.block(0.06, 0.42, 0.3, { x: -0.65, color: C.darkWood }); g.block(0.06, 0.42, 0.3, { x: 0.65, color: C.darkWood }); } },
  shelf: { name: 'Shelf', w: 10, value: 20, cat: 'furniture', bulky: true, model: (g) => { g.block(1.2, 1.7, 0.04, { z: -0.16, color: C.darkWood }); for (const y of [0.05, 0.6, 1.15, 1.65]) g.block(1.2, 0.04, 0.36, { y, color: C.wood }); g.block(0.04, 1.7, 0.36, { x: -0.58, color: C.darkWood }); g.block(0.04, 1.7, 0.36, { x: 0.58, color: C.darkWood }); } },
  counter: { name: 'Shop counter', w: 25, value: 40, cat: 'station', bulky: true, station: 'counter', container: 30, model: (g) => { g.block(1.8, 0.95, 0.6, { color: C.wood }); g.block(1.9, 0.06, 0.7, { y: 0.95, color: C.darkWood }); g.block(1.7, 0.7, 0.02, { y: 0.12, z: 0.3, color: C.plank }); g.block(0.25, 0.12, 0.18, { x: 0.65, y: 1.01, color: C.iron }); } },
  sign: { name: 'Shop sign', w: 4, value: 10, cat: 'station', bulky: true, station: 'sign', model: (g) => { g.cyl(0.05, 0.06, 2.2, 6, { y: 1.1, color: C.darkWood }); g.block(0.9, 0.04, 0.05, { y: 2.1, x: 0.4, color: C.darkWood }); g.block(0.8, 0.5, 0.05, { x: 0.45, y: 1.5, color: C.plank }); g.block(0.6, 0.06, 0.06, { x: 0.45, y: 1.6, color: C.gold }); } },
  lantern: { name: 'Lantern', w: 1.5, value: 30, cat: 'furniture', light: true, model: (g) => { g.block(0.2, 0.02, 0.2, { color: C.black }); g.block(0.16, 0.24, 0.16, { y: 0.02, color: [1.0, 0.85, 0.45], vary: 0 }); g.block(0.22, 0.03, 0.22, { y: 0.26, color: C.black }); g.cone(0.12, 0.08, 4, { y: 0.33, ry: 0.78, color: C.black }); g.cyl(0.03, 0.03, 0.02, 6, { y: 0.39, rx: H, color: C.black }); for (const [x, z] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) g.block(0.02, 0.26, 0.02, { x, z, color: C.black }); } },
  rug: { name: 'Rug', w: 3, value: 12, cat: 'furniture', flat: true, model: (g) => { g.block(1.8, 0.015, 1.2, { color: [0.6, 0.22, 0.18] }); g.block(1.5, 0.017, 0.9, { color: [0.75, 0.6, 0.3] }); g.block(1.2, 0.019, 0.6, { color: [0.3, 0.32, 0.5] }); } },
  flowers: { name: 'Flower pot', w: 2, value: 8, cat: 'furniture', model: (g) => { g.cyl(0.14, 0.1, 0.22, 8, { y: 0.11, color: [0.7, 0.38, 0.25] }); g.ico(0.15, { y: 0.32, color: C.leaf2 }); for (let i = 0; i < 5; i++) g.ico(0.045, { x: Math.cos(i * 1.26) * 0.11, y: 0.4, z: Math.sin(i * 1.26) * 0.11, color: [[0.9, 0.3, 0.4], [0.95, 0.85, 0.3], [0.6, 0.4, 0.85]][i % 3] }); } },
};

for (const [id, d] of Object.entries(ITEMS)) d.id = id;

// what you can make, and where
export const RECIPES = [
  // by hand, anywhere
  { out: 'workbench', n: 1, at: 'hand', in: { log: 3 } },
  { out: 'campfire', n: 1, at: 'hand', in: { stone: 5, firewood: 3 } },
  { out: 'fishing_rod', n: 1, at: 'hand', in: { stick: 3 } },
  // at a workbench
  { out: 'plank', n: 4, at: 'workbench', in: { log: 1 } },
  { out: 'stick', n: 4, at: 'workbench', in: { plank: 1 } },
  { out: 'axe', n: 1, at: 'workbench', in: { stick: 2, iron_ingot: 1 } },
  { out: 'pickaxe', n: 1, at: 'workbench', in: { stick: 2, iron_ingot: 2 } },
  { out: 'hammer', n: 1, at: 'workbench', in: { stick: 1, iron_ingot: 1 } },
  { out: 'hoe', n: 1, at: 'workbench', in: { stick: 2, iron_ingot: 1 } },
  { out: 'sword', n: 1, at: 'workbench', in: { stick: 1, iron_ingot: 3 } },
  { out: 'chair', n: 1, at: 'workbench', in: { plank: 3 } },
  { out: 'stool', n: 1, at: 'workbench', in: { plank: 2 } },
  { out: 'table', n: 1, at: 'workbench', in: { plank: 5 } },
  { out: 'bench', n: 1, at: 'workbench', in: { plank: 4 } },
  { out: 'bed', n: 1, at: 'workbench', in: { plank: 6, wheat: 4 } },
  { out: 'chest', n: 1, at: 'workbench', in: { plank: 6, iron_ingot: 1 } },
  { out: 'barrel', n: 1, at: 'workbench', in: { plank: 5 } },
  { out: 'crate', n: 1, at: 'workbench', in: { plank: 3 } },
  { out: 'shelf', n: 1, at: 'workbench', in: { plank: 4 } },
  { out: 'counter', n: 1, at: 'workbench', in: { plank: 8 } },
  { out: 'sign', n: 1, at: 'workbench', in: { plank: 2, stick: 1 } },
  { out: 'lantern', n: 1, at: 'workbench', in: { iron_ingot: 1, stick: 1 } },
  { out: 'rug', n: 1, at: 'workbench', in: { wheat: 6 } },
  { out: 'flowers', n: 1, at: 'workbench', in: { stone: 1, berries: 2 } },
  { out: 'quern', n: 1, at: 'workbench', in: { stone: 6, stick: 2 } },
  { out: 'stove', n: 1, at: 'workbench', in: { stone: 10, iron_ingot: 2 } },
  { out: 'oven', n: 1, at: 'workbench', in: { stone: 14 } },
  { out: 'furnace', n: 1, at: 'workbench', in: { stone: 16 } },
  // milling (no fuel)
  { out: 'flour', n: 1, at: 'quern', in: { wheat: 3 }, time: 4 },
  // cooking and smelting (needs firewood in the station)
  { out: 'cooked_fish', n: 1, at: ['campfire', 'stove'], in: { raw_fish: 1 }, time: 6 },
  { out: 'roast_meat', n: 1, at: ['campfire', 'stove'], in: { raw_meat: 1 }, time: 8 },
  { out: 'baked_potato', n: 1, at: ['campfire', 'oven'], in: { potato: 1 }, time: 6 },
  { out: 'grilled_mushroom', n: 1, at: ['campfire'], in: { mushroom: 2 }, time: 4 },
  { out: 'stew', n: 1, at: 'stove', in: { raw_meat: 1, carrot: 1, potato: 1 }, time: 12 },
  { out: 'mushroom_soup', n: 1, at: 'stove', in: { mushroom: 3 }, time: 8 },
  { out: 'fish_chowder', n: 1, at: 'stove', in: { raw_fish: 1, potato: 2 }, time: 10 },
  { out: 'bread', n: 2, at: 'oven', in: { flour: 2 }, time: 10 },
  { out: 'berry_pie', n: 1, at: 'oven', in: { flour: 1, berries: 3 }, time: 12 },
  { out: 'apple_pie', n: 1, at: 'oven', in: { flour: 1, apple: 2 }, time: 12 },
  { out: 'iron_ingot', n: 1, at: 'furnace', in: { iron_ore: 2 }, time: 10 },
];

export const FIRE_STATIONS = new Set(['campfire', 'stove', 'oven', 'furnace']);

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
