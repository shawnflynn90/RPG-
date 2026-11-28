// Builds every man-made thing in the world: towns and villages, the castle, walls and gates, farms,
// windmills, watchtowers, bandit outposts, ruins, standing stones, shrines, bridges, docks, cave mouths
// and signposts. Each site is merged into a handful of meshes and registers colliders and interactables.
import * as THREE from 'three';
import { Builder, frame } from './Builder.js';
import { obbOverlap } from '../world/TownPlan.js';
import { RNG, hash2 } from '../core/math.js';
import { SETTLEMENTS, LOCATION_STYLE } from '../world/worldData.js';


export function makeStructureMaterials(tx) {
  const std = (map, o = {}) => {
    const key = Object.keys(tx).find((k) => tx[k] === map);
    const nm = key ? tx[key + 'N'] : null;
    return new THREE.MeshStandardMaterial({ map, normalMap: nm || null, vertexColors: true, roughness: 0.9, metalness: 0, ...o });
  };
  const window = new THREE.MeshStandardMaterial({ color: 0x1b2430, emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.3, metalness: 0.1, vertexColors: true });
  return {
    timber: std(tx.timber), plaster: std(tx.timber), stone: std(tx.stone), planks: std(tx.planks),
    thatch: std(tx.thatch, { side: THREE.DoubleSide }), shingles: std(tx.shingles, { side: THREE.DoubleSide }),
    slate: std(tx.slate, { side: THREE.DoubleSide }), cloth: std(tx.cloth, { side: THREE.DoubleSide, roughness: 1 }),
    straw: std(tx.thatch), rock: std(tx.stone, { roughness: 1 }), bark: std(tx.bark),
    dark: new THREE.MeshBasicMaterial({ color: 0x050403, vertexColors: true }),
    iron: new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.5, metalness: 0.7, vertexColors: true }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc8a040, roughness: 0.35, metalness: 0.9, vertexColors: true }),
    fire: new THREE.MeshBasicMaterial({ color: 0xffa040, vertexColors: true }),
    daylight: new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false }),
    pane: new THREE.MeshBasicMaterial({ color: 0xd0e0ff, vertexColors: true, fog: false }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9 }),
    window,
  };
}

const ROOF_TINTS = { thatch: [0xfff4e0, 0xe8dcc0, 0xd8c8a0], shingles: [0xffffff, 0xd09080, 0xa8b0b8, 0xc0a080], slate: [0xffffff, 0xc8d0e0, 0xa0a8b8] };
const WALL_TINTS = [0xffffff, 0xfff2dc, 0xf0e6d0, 0xe8e0e8, 0xfff0e8, 0xdde6dd];
const CLOTH = [0xb02a2a, 0x2a4ab0, 0xd0a030, 0x3a8a3a, 0x8a3ab0, 0xe0e0d0, 0xc05a20];

export class Structures {
  constructor(world, collision, materials) {
    this.world = world;
    this.col = collision;
    this.mats = materials;
    this.group = new THREE.Group();
    this.group.name = 'structures';
    this.lights = [];
    this.glows = [];
    this.interact = [];
    this.animated = [];
    this.sites = []; // {group, x, z, far}
    this.caves = [];
    this.rng = new RNG(777);
  }

  h(x, z) { return this.world.height(x, z); }

  finish(b, name, x, z, alwaysVisible = false, viewDist = 1400) {
    const g = b.build(this.mats, name);
    this.group.add(g);
    this.lights.push(...b.lights);
    this.glows.push(...b.glows);
    this.interact.push(...b.interact);
    this.sites.push({ group: g, x, z, always: alwaysVisible, viewDist });
    return g;
  }

  buildAll(progress = () => {}) {
    const w = this.world;
    for (const s of SETTLEMENTS) this.settlement(s);
    progress(0.5);
    for (const site of w.sites) {
      switch (site.type) {
        case 'watchtower': this.watchtower(site); break;
        case 'camp': this.camp(site); break;
        case 'ruins': this.ruins(site); break;
        case 'stones': this.stones(site); break;
        case 'shrine': this.shrine(site); break;
        case 'farm': this.farm(site); break;
        case 'cave': this.caveMouth(site); break;
        case 'peak': this.cairn(site); break;
      }
    }
    progress(0.8);
    for (const br of w.bridges) this.bridge(br);
    this.signposts();
    this.fieldProps();
  }

  // ======================= buildings =======================
  // window with frame, glazing, mullions, sill and shutters, on the face at local z = faceZ (sign gives the outward side)
  windowAt(b, f, rot, lx, faceZ, wy, side, shutterTint) {
    const out = side * (Math.abs(faceZ) + 0.02);
    const [fx, fz] = f.p(lx, out);
    b.box('planks', fx, wy - 0.08, fz, 1.0, 1.24, 0.1, rot, 0x4a3424);
    const [gx, gz] = f.p(lx, out + side * 0.03);
    b.box('window', gx, wy, gz, 0.78, 1.0, 0.06, rot);
    const [mx, mz] = f.p(lx, out + side * 0.07);
    b.box('planks', mx, wy, mz, 0.06, 1.0, 0.04, rot, 0x3a2818);
    b.box('planks', mx, wy + 0.47, mz, 0.78, 0.06, 0.04, rot, 0x3a2818);
    const [sx, sz] = f.p(lx, out + side * 0.12);
    b.box('stone', sx, wy - 0.16, sz, 1.1, 0.1, 0.22, rot, 0xd8d4cc);
    if (shutterTint) {
      for (const k of [-1, 1]) {
        const [hx, hz] = f.p(lx + k * 0.74, out + side * 0.05);
        b.box('planks', hx, wy - 0.06, hz, 0.46, 1.16, 0.05, rot, shutterTint);
      }
    }
  }

  house(b, x, z, rot, o = {}) {
    const r = this.rng;
    const w = o.w ?? r.float(6.5, 10.5), d = o.d ?? r.float(5.2, 7.5);
    const style = o.style ?? r.pick(['timber2', 'timber2', 'timber2', 'cottage', 'stone', 'stone']);
    const f = frame(x, 0, z, rot);
    let hmin = Infinity, hmax = -Infinity;
    for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0], [0, d / 2 + 1.5]]) {
      const [wx, wz] = f.p(lx, lz);
      const hh = this.h(wx, wz); hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh);
    }
    const y0 = hmax + 0.35;
    const wallTint = r.pick(WALL_TINTS);
    const shutter = r.pick([0x5a7a5a, 0x7a4a3a, 0x4a5a7a, 0x6a5a40, 0x8a7a5a, null]);
    // stone plinth
    b.box('stone', x, hmin - 1.2, z, w + 0.36, y0 - hmin + 1.2, d + 0.36, rot, 0xbdb8b0);
    let top;
    const floors = o.floors ?? (style === 'cottage' ? 1 : r.chance(0.7) ? 2 : 1);
    const fh = 2.9;
    const jet = style === 'timber2' && floors > 1 ? 0.3 : 0;
    if (style === 'timber2') {
      b.box('stone', x, y0, z, w, fh, d, rot, 0xe4e0d8);
      if (floors > 1) {
        b.box('timber', x, y0 + fh, z, w + jet * 2, fh, d + jet * 2, rot, wallTint);
        // jetty joists under the overhang
        for (let k = -w / 2 + 0.4; k <= w / 2 - 0.3; k += 0.9) {
          for (const side of [1, -1]) { const [jx, jz] = f.p(k, side * (d / 2 + jet / 2)); b.box('planks', jx, y0 + fh - 0.18, jz, 0.16, 0.18, jet + 0.1, rot, 0x4a3424); }
        }
        b.box('planks', x, y0 + fh - 0.05, z, w + jet * 2 + 0.05, 0.22, d + jet * 2 + 0.05, rot, 0x4a3424);
      }
      top = y0 + fh * floors;
    } else if (style === 'cottage') {
      b.box('timber', x, y0, z, w, fh + 0.25, d, rot, wallTint);
      top = y0 + fh + 0.25;
    } else {
      b.box('stone', x, y0, z, w, fh * floors, d, rot, 0xf2eee8);
      // quoins
      for (const [qx, qz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const [cx, cz] = f.p(qx * (w / 2), qz * (d / 2));
        b.box('stone', cx, y0, cz, 0.5, fh * floors, 0.5, rot, 0xd0ccc4);
      }
      top = y0 + fh * floors;
    }
    const roofMat = o.roof ?? (style === 'cottage' ? 'thatch' : style === 'stone' ? r.pick(['slate', 'slate', 'shingles']) : r.pick(['shingles', 'shingles', 'thatch', 'slate']));
    const roofH = (d + jet * 2) * (roofMat === 'thatch' ? 0.72 : 0.6);
    const wallMat = style === 'stone' ? 'stone' : 'timber';
    const over = roofMat === 'thatch' ? 0.7 : 0.55;
    const rw = w + jet * 2, rd = d + jet * 2;
    b.gable(roofMat, wallMat, x, top, z, rw, rd, roofH, rot, over, r.pick(ROOF_TINTS[roofMat]), wallMat === 'stone' ? 0xf2eee8 : wallTint);
    // roof underside, ridge cap and barge boards give the roof some thickness
    {
      const eave = -over * roofH / (rd / 2 + over);
      for (const ez of [-1, 1]) {
        const [ex, ezz] = f.p(0, ez * (rd / 2 + over));
        b.box(roofMat === 'thatch' ? 'thatch' : 'planks', ex, top + eave - (roofMat === 'thatch' ? 0.28 : 0.2), ezz, rw + over * 2, roofMat === 'thatch' ? 0.32 : 0.22, 0.12, rot, roofMat === 'thatch' ? 0xc0b090 : 0x4a3424);
      }
    }
    const [rx0, rz0] = f.p(0, 0);
    b.box(roofMat === 'thatch' ? 'thatch' : 'planks', rx0, top + roofH - 0.12, rz0, rw + over * 2 + 0.1, 0.26, 0.36, rot, roofMat === 'thatch' ? 0xb0a080 : 0x5a4030);
    if (roofMat !== 'thatch') {
      const s0 = rd / 2 + over, eave = -over * roofH / (rd / 2 + over);
      for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
        const [ax, az] = f.p(ex * (rw / 2 + over + 0.04), ez * s0);
        const [bx2, bz2] = f.p(ex * (rw / 2 + over + 0.04), 0);
        b.beam('planks', ax, top + eave - 0.05, az, bx2, top + roofH, bz2, 0.18, 0x4a3424);
      }
    }
    // chimney with cap
    if (style !== 'cottage' || r.chance(0.6)) {
      const cx = (r.chance(0.5) ? 1 : -1) * (w / 2 - 0.75);
      const [wx, wz] = f.p(cx, -d * 0.2);
      b.box('stone', wx, top - 0.5, wz, 0.95, roofH + 1.5, 0.95, rot, 0xb4aea6);
      b.box('stone', wx, top + roofH + 1.0, wz, 1.15, 0.18, 1.15, rot, 0x9a948c);
    }
    // door: frame, planks, lintel and a step
    const doorX = o.doorX ?? (r.chance(0.5) ? 0 : (r.chance(0.5) ? 1 : -1) * Math.min(w / 4, 1.6));
    const [dx, dz] = f.p(doorX, d / 2 + 0.05);
    b.box('planks', dx, y0, dz, 1.4, 2.4, 0.16, rot, 0x3a2818);
    const [ddx, ddz] = f.p(doorX, d / 2 + 0.11);
    b.box('planks', ddx, y0, ddz, 1.1, 2.18, 0.08, rot, r.pick([0x8a6a4a, 0x6a4a2a, 0x5a6a4a, 0x7a3a2a]));
    const [hx, hz] = f.p(doorX + 0.36, d / 2 + 0.17);
    b.box('iron', hx, y0 + 1.0, hz, 0.06, 0.1, 0.06, rot);
    const [stx, stz] = f.p(doorX, d / 2 + 0.5);
    b.box('stone', stx, y0 - 0.6, stz, 1.6, 0.6, 0.8, rot, 0xc8c4bc);
    // windows
    const nWin = Math.max(1, Math.floor(w / 2.8));
    for (let fl = 0; fl < floors; fl++) {
      const wy = y0 + fl * fh + 1.05;
      for (const side of [1, -1]) {
        for (let i = 0; i < nWin; i++) {
          const lx = -w / 2 + (w / nWin) * (i + 0.5);
          if (side === 1 && fl === 0 && Math.abs(lx - doorX) < 1.4) continue;
          this.windowAt(b, f, rot, lx, d / 2 + (fl > 0 ? jet : 0), wy, side, shutter);
        }
      }
      // gable-end window upstairs
    }
    if (floors === 1 || style === 'stone') {
      for (const side of [1, -1]) {
        const [gx, gz] = f.p(side * (w / 2 + 0.02), 0);
        b.box('planks', gx, y0 + 1.0, gz, 0.1, 1.2, 0.9, rot, 0x4a3424);
        const [gx2, gz2] = f.p(side * (w / 2 + 0.05), 0);
        b.box('window', gx2, y0 + 1.1, gz2, 0.06, 0.95, 0.7, rot);
      }
    }
    b.solid(x, z, w + 0.4 + jet * 2, d + 0.4 + jet * 2, rot, hmin - 2, top + roofH * 0.8, 'house');
    b.solid(stx, stz, 1.6, 0.8, rot, y0 - 1.5, y0, 'step');
    // shop front: awning and hanging sign
    if (o.shop) {
      const [ax, az] = f.p(0, d / 2 + 0.9);
      b.box('cloth', ax, y0 + 2.55, az, Math.min(w - 1, 5), 0.05, 1.7, rot, o.shopColor ?? r.pick(CLOTH), 0.32, 0);
      const [px, pz] = f.p(w / 2 - 0.4, d / 2 + 0.7);
      b.box('iron', px, y0 + 3.1, pz, 0.05, 0.05, 1.2, rot);
      const [sx, sz] = f.p(w / 2 - 0.4, d / 2 + 1.1);
      b.box('planks', sx, y0 + 2.4, sz, 0.08, 0.6, 0.8, rot, 0xc0a070);
    }
    // lantern by the door
    if (o.lantern || r.chance(0.3)) {
      const [lx, lz] = f.p(doorX + 0.95, d / 2 + 0.3);
      b.box('iron', lx, y0 + 2.2, lz, 0.22, 0.32, 0.22, rot);
      b.light(lx, y0 + 2.35, lz, 0xffb060, 0.8, 10, true);
    }
    // yard clutter at the back
    if (o.clutter !== false) {
      if (r.chance(0.4)) { const [bx, bz] = f.p(w / 2 - 0.6, -d / 2 - 0.9); this.barrel(b, bx, bz); }
      if (r.chance(0.3)) { const [bx, bz] = f.p(-w / 2 + 0.8, -d / 2 - 0.9); this.crate(b, bx, bz, rot); }
      if (r.chance(0.3)) {
        const [wx, wz] = f.p(-w / 2 - 0.7, -0.5);
        const yy = this.h(wx, wz);
        for (let k = 0; k < 3; k++) { const g = b.cyl('bark', 0, 0, 0, 0.16, 0.16, 1.8, 7, 0, 0xbbaa99); g.rotateZ(Math.PI / 2); g.rotateY(rot + Math.PI / 2); g.translate(wx, yy + 0.16 + k * 0.28, wz); }
      }
    }
    return { w, d, top, y0, roofH, doorX, floors };
  }

  chapel(b, x, z, rot) {
    const f = frame(x, 0, z, rot);
    const w = 9, d = 18;
    let hmin = Infinity, hmax = -Infinity;
    for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) {
      const [wx, wz] = f.p(lx, lz); const hh = this.h(wx, wz); hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh);
    }
    const y0 = hmax + 0.3;
    b.box('stone', x, hmin - 1.5, z, w + 0.6, y0 - hmin + 1.5, d + 0.6, rot, 0xc8c8c8);
    b.box('stone', x, y0, z, w, 7, d, rot, 0xf4f0e8);
    // nave roof: ridge along local z -> rotate frame by 90deg
    b.gable('slate', 'stone', x, y0 + 7, z, d, w, 5, rot + Math.PI / 2, 0.5, 0xffffff, 0xf4f0e8);
    // tower at the front
    const [tx, tz] = f.p(0, d / 2 + 2.4);
    b.box('stone', tx, hmin - 1, tz, 5, y0 - hmin + 1 + 15, 5, rot, 0xece8e0);
    b.pyramid('slate', tx, y0 + 15, tz, 5, 5, 7, rot, 0.3);
    b.box('gold', tx, y0 + 22, tz, 0.15, 1.6, 0.15, rot);
    b.box('gold', tx, y0 + 22.9, tz, 0.9, 0.15, 0.15, rot);
    // bell openings
    for (const s of [-1, 1]) {
      const [ox, oz] = f.p(s * 2.52, d / 2 + 2.4); b.box('dark', ox, y0 + 11.5, oz, 0.08, 2, 1.4, rot);
      const [px, pz] = f.p(0, d / 2 + 2.4 + s * 2.52); b.box('dark', px, y0 + 11.5, pz, 1.4, 2, 0.08, rot);
    }
    const [dx, dz] = f.p(0, d / 2 + 4.92);
    b.box('planks', dx, y0, dz, 1.6, 2.8, 0.12, rot, 0x7a5a3a);
    // tall windows
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const [wx, wz] = f.p(s * (w / 2 + 0.03), -d / 2 + 3 + i * 4);
      b.box('window', wx, y0 + 2.2, wz, 0.1, 3, 1.1, rot);
    }
    b.solid(x, z, w + 0.6, d + 0.6, rot, hmin - 2, y0 + 10, 'chapel');
    b.solid(tx, tz, 5.2, 5.2, rot, hmin - 2, y0 + 20, 'tower');
    return { y0 };
  }

  well(b, x, z) {
    const y = this.h(x, z);
    b.cyl('stone', x, y - 0.5, z, 1.3, 1.4, 1.4, 14, 0, 0xdddddd);
    b.cyl('dark', x, y + 0.85, z, 1.05, 1.05, 0.06, 14);
    for (const s of [-1, 1]) b.box('planks', x + s * 1.2, y + 0.8, z, 0.18, 2.2, 0.18, 0, 0x7a5a3a);
    b.box('planks', x, y + 2.9, z, 2.8, 0.15, 0.18);
    b.gable('shingles', 'planks', x, y + 3.0, z, 2.6, 2.0, 1.0, 0, 0.2);
    b.post(x, z, 1.45, y - 1, y + 3.5);
  }

  stall(b, x, z, rot) {
    const y = this.h(x, z);
    const f = frame(x, y, z, rot);
    const c = this.rng.pick(CLOTH);
    for (const [lx, lz] of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) {
      const [px, pz] = f.p(lx, lz); b.box('planks', px, y, pz, 0.14, lz < 0 ? 2.6 : 2.2, 0.14, rot, 0x6a4a30);
    }
    b.box('planks', x, y + 0.9, z, 3.3, 0.12, 2.0, rot, 0x9a7a5a);
    const [cx, cz] = f.p(0, 1.0);
    b.box('planks', cx, y, cz, 3.3, 0.9, 0.1, rot, 0x8a6a4a);
    b.box('cloth', x, y + 2.4, z, 3.6, 0.06, 2.4, rot, c, -0.17, 0);
    // goods
    for (let i = 0; i < 4; i++) {
      const [gx, gz] = f.p(-1.2 + i * 0.8, -0.2);
      b.box('cloth', gx, y + 1.02, gz, 0.5, 0.3, 0.5, rot + i, this.rng.pick([0xc04020, 0xd0b040, 0x60a040, 0xa06030]));
    }
    b.solid(x, z, 3.4, 2.1, rot, y - 1, y + 1.0, 'stall');
  }

  barrel(b, x, z, s = 1) {
    const y = this.h(x, z);
    b.cyl('planks', x, y, z, 0.38 * s, 0.38 * s, 1.0 * s, 10, this.rng.float(0, 6), 0xa08060);
    b.cyl('iron', x, y + 0.2 * s, z, 0.4 * s, 0.4 * s, 0.07, 10);
    b.cyl('iron', x, y + 0.75 * s, z, 0.4 * s, 0.4 * s, 0.07, 10);
    b.post(x, z, 0.4 * s, y - 1, y + 1.0 * s);
  }

  crate(b, x, z, rot, s = 1) {
    const y = this.h(x, z);
    b.box('planks', x, y - 0.05, z, 0.9 * s, 0.9 * s, 0.9 * s, rot, 0xc0a080);
    b.solid(x, z, 0.9 * s, 0.9 * s, rot, y - 1, y + 0.85 * s, 'crate');
  }

  hay(b, x, z) {
    const y = this.h(x, z);
    b.cyl('straw', x, y - 0.1, z, 1.1, 1.3, 1.6, 10, 0, 0xe8d090);
    b.cone('straw', x, y + 1.5, z, 1.15, 1.0, 10, 0xe8d090);
    b.post(x, z, 1.2, y - 1, y + 2.4);
  }

  cart(b, x, z, rot) {
    const y = this.h(x, z);
    const f = frame(x, y, z, rot);
    b.box('planks', x, y + 0.7, z, 1.6, 0.5, 2.6, rot, 0xa08060);
    for (const s of [-1, 1]) {
      const [wx, wz] = f.p(s * 0.9, 0.3);
      const g = b.cyl('planks', 0, 0, 0, 0.55, 0.55, 0.12, 12, 0, 0x6a4a30);
      g.rotateZ(Math.PI / 2); g.rotateY(rot); g.translate(wx, y + 0.55, wz);
    }
    const [hx, hz] = f.p(0, -2.0);
    const [ax, az] = f.p(-0.3, -1.3);
    const [bx2, bz2] = f.p(0.3, -1.3);
    b.beam('planks', ax, y + 0.75, az, hx, y + 0.3, hz, 0.1);
    b.beam('planks', bx2, y + 0.75, bz2, hx, y + 0.3, hz, 0.1);
    b.solid(x, z, 1.8, 2.8, rot, y - 1, y + 1.2, 'cart');
  }

  lanternPost(b, x, z, rot = 0) {
    const y = this.h(x, z);
    const f = frame(x, y, z, rot);
    b.box('stone', x, y - 0.3, z, 0.5, 0.5, 0.5, rot, 0xb8b4ac);
    b.box('planks', x, y, z, 0.2, 3.3, 0.2, rot, 0x3a2818);
    const [ax, az] = f.p(0.42, 0);
    b.box('planks', ax, y + 3.05, az, 0.95, 0.12, 0.12, rot, 0x3a2818);
    const [lx, lz] = f.p(0.8, 0);
    b.box('iron', lx, y + 2.55, lz, 0.28, 0.42, 0.28, rot);
    b.box('iron', lx, y + 2.97, lz, 0.36, 0.08, 0.36, rot);
    b.light(lx, y + 2.75, lz, 0xffb060, 0.9, 14, true);
    b.post(x, z, 0.25, y - 1, y + 3.3);
  }

  fenceLine(b, ax, az, bx, bz, collide = true) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 2.5));
    const rot = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = this.h(x, z);
      b.box('planks', x, y - 0.3, z, 0.16, 1.5, 0.16, 0, 0x7a6048);
      if (i < n) {
        const t2 = (i + 0.5) / n, mx = ax + (bx - ax) * t2, mz = az + (bz - az) * t2;
        const y2 = this.h(mx, mz);
        for (const hh of [0.5, 0.95]) b.box('planks', mx, y2 + hh, mz, len / n + 0.1, 0.1, 0.08, rot, 0x8a7058);
      }
    }
    if (collide) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, y = this.h(mx, mz);
      b.solid(mx, mz, len, 0.3, rot, y - 1, y + 1.1, 'fence');
    }
  }

  windmill(b, x, z, faceRot) {
    const y = this.h(x, z);
    b.cyl('stone', x, y - 1, z, 2.6, 3.6, 12, 14, 0, 0xf0ece4);
    b.cone('thatch', x, y + 11, z, 3.3, 3.6, 14, 0xf0e0c0);
    const f = frame(x, y, z, faceRot);
    const [dx, dz] = f.p(0, 3.45);
    b.box('planks', dx, y, dz, 1.1, 2.1, 0.12, faceRot, 0x8a6a4a);
    for (const hh of [4, 7.5]) { const [wx, wz] = f.p(0, 3.05 - hh * 0.07); b.box('window', wx, y + hh, wz, 0.6, 0.8, 0.12, faceRot); }
    b.post(x, z, 3.5, y - 1, y + 12);
    // sails (animated separately)
    const sails = new Builder(null);
    sails.cyl('planks', 0, -0.3, 0, 0.35, 0.35, 0.8, 8, 0, 0x5a4030);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = sails.box('planks', 0, 0, 0, 0.2, 8.5, 0.15, 0, 0x6a5040);
      arm.rotateZ(a); arm.translate(0, 0, 0.5);
      const sail = sails.box('cloth', 0, 1.2, 0, 1.6, 6.8, 0.04, 0, 0xe8dcc8);
      sail.translate(0.95, 0, 0); sail.rotateZ(a); sail.translate(0, 0, 0.55);
    }
    const sg = sails.build(this.mats, 'sails');
    const [hx, hz] = f.p(0, 3.9);
    sg.position.set(hx, y + 10.2, hz);
    sg.rotation.order = 'YXZ';
    sg.rotation.y = faceRot;
    sg.rotation.x = 0;
    sg.children.forEach((m) => { m.matrixAutoUpdate = true; });
    this.animated.push({ obj: sg, type: 'sails', speed: 0.6 + this.rng.float(0, 0.3) });
    return sg;
  }

  // ======================= settlements =======================
  settlement(s) {
    const b = new Builder(this.col);
    const w = this.world;
    const r = this.rng;
    const plan = s.plan;
    // buildings on their plots
    plan.stalls = [];
    const door = (p, hs, lz) => {
      const f = frame(p.x, 0, p.z, p.rot);
      const [dx, dz] = f.p(hs && hs.doorX !== undefined ? hs.doorX : 0, lz ?? p.d / 2 + 0.2);
      const [ox, oz] = f.p(hs && hs.doorX !== undefined ? hs.doorX : 0, (lz ?? p.d / 2 + 0.2) + 1.3);
      p.door = { x: dx, z: dz, out: { x: ox, z: oz }, y: hs ? hs.y0 : this.h(dx, dz) };
      if (hs) { p.floorY = hs.y0; p.top = hs.top; p.floors = hs.floors; }
    };
    for (const p of plan.plots) {
      switch (p.kind) {
        case 'chapel': {
          const f = frame(p.x, 0, p.z, p.rot);
          const [cx, cz] = f.p(0, -2.4);
          const ch = this.chapel(b, cx, cz, p.rot);
          door(p, { doorX: 0, y0: ch.y0, top: ch.y0 + 7, floors: 1 }, p.d / 2 + 1.0);
          break;
        }
        case 'tavern': {
          const hs = this.house(b, p.x, p.z, p.rot, { w: p.w, d: p.d, style: 'timber2', floors: 2, roof: 'shingles', lantern: true, doorX: 0 });
          door(p, hs);
          const f = frame(p.x, 0, p.z, p.rot);
          const [ax, az] = f.p(p.w / 2 - 1.2, p.d / 2 + 0.25);
          b.box('iron', ax, hs.y0 + 3.3, az, 0.05, 0.05, 1.4, p.rot);
          const [sx, sz] = f.p(p.w / 2 - 1.2, p.d / 2 + 0.9);
          b.box('planks', sx, hs.y0 + 2.3, sz, 0.1, 0.9, 1.1, p.rot, 0xc8a060);
          const name = s.type === 'port' ? 'The Salty Gull' : s.type === 'town' ? 'The Prancing Stag' : `The ${s.name} Arms`;
          b.interact.push({ x: sx, y: hs.y0 + 1.5, z: sz, r: 4, kind: 'read', prompt: 'Read sign', text: `${name} — Tavern & Lodgings.\n(Innkeepers and patrons arrive in a later update.)` });
          // tables outside
          for (const k of [-1, 1]) { const [tx, tz] = f.p(k * 2.8 - 1, p.d / 2 + 2.6); this.table(b, tx, tz, p.rot); }
          break;
        }
        case 'smithy': {
          const f = frame(p.x, 0, p.z, p.rot);
          const [hx, hz] = f.p(-p.w / 2 + 3.2, 0);
          const hs = this.house(b, hx, hz, p.rot, { w: 6.4, d: p.d, style: 'stone', floors: 1, roof: 'slate', clutter: false, doorX: 0 });
          const fx = f.p(p.w / 2 - 1.8, 0);
          this.forge(b, ...fx, p.rot);
          const [ax, az] = f.p(p.w / 2 - 1.8, 2.2);
          plan.forge = { x: ax, z: az, yaw: p.rot + Math.PI };
          { const ff = frame(hx, 0, hz, p.rot); const [dx, dz] = ff.p(0, p.d / 2 + 0.2); const [ox, oz] = ff.p(0, p.d / 2 + 1.5); p.door = { x: dx, z: dz, out: { x: ox, z: oz }, y: hs.y0 }; p.floorY = hs.y0; p.top = hs.top; p.floors = 1; p.roomW = 6.4; }
          break;
        }
        case 'stables': door(p, this.house(b, p.x, p.z, p.rot, { w: p.w, d: p.d, style: 'cottage', roof: 'thatch', floors: 1 })); break;
        case 'store': case 'bakery': case 'guild': case 'shop':
          door(p, this.house(b, p.x, p.z, p.rot, { w: p.w, d: p.d, style: r.pick(['timber2', 'timber2', 'stone']), floors: 2, shop: true }));
          break;
        default: door(p, this.house(b, p.x, p.z, p.rot, { w: p.w, d: p.d }));
      }
    }
    // market plaza
    const pz = plan.plaza;
    if (s.type !== 'hamlet') this.fountain(b, pz.x, pz.z);
    else this.well(b, pz.x + 4, pz.z + 4);
    if (s.type === 'town' || s.type === 'port' || s.type === 'village') {
      const n = s.type === 'village' ? 5 : 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.2, rr = pz.r * 0.62;
        const x = pz.x + Math.cos(a) * rr, z = pz.z + Math.sin(a) * rr;
        if (plan.streetEdge(x, z) < 1.5) continue;
        this.stall(b, x, z, Math.atan2(pz.x - x, pz.z - z));
        plan.stalls.push({ x, z, rot: Math.atan2(pz.x - x, pz.z - z) });
      }
      const [wx, wz] = [pz.x + pz.r * 0.35, pz.z - pz.r * 0.3];
      if (plan.streetEdge(wx, wz) > 1.5) this.well(b, wx, wz);
    }
    // street lamps along the verges
    let lamp = 0;
    for (const st of plan.streets) {
      const P = st.points;
      for (let i = 3; i < P.length - 1; i += 6) {
        const a = P[i - 1], c = P[i + 1];
        const dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1;
        const side = (lamp++ % 2) ? 1 : -1;
        const x = P[i].x + (-dz / l) * (st.halfW + 1.1) * side, z = P[i].z + (dx / l) * (st.halfW + 1.1) * side;
        const probe = { x, z, w: 1.2, d: 1.2, rot: 0 };
        if (plan.plots.some((q) => Math.hypot(q.x - x, q.z - z) < 12 && obbOverlap(q, probe, 0.4))) continue;
        if (Math.hypot(x - s.x, z - s.z) > s.r - 3 || (plan.keep && Math.hypot(x - plan.keep.x, z - plan.keep.z) < plan.keep.r + 2)) continue;
        if (w.riverDist(x, z) < 3) continue;
        this.lanternPost(b, x, z, Math.atan2(-dx, -dz) + (side > 0 ? 0 : Math.PI));
      }
    }
    if (s.windmill) {
      for (let t = 0; t < 60; t++) {
        const a = r.float(0, Math.PI * 2), rr = s.r * r.float(1.1, 1.6);
        const x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr;
        if (w.roadDist(x, z) < 10 || w.riverDist(x, z) < 10 || w.slope(x, z) > 0.2) continue;
        if (w.fields.some((f) => Math.hypot(f.x - x, f.z - z) < Math.max(f.w, f.l) * 0.6 + 4)) continue;
        this.windmill(b, x, z, Math.atan2(s.x - x, s.z - z));
        break;
      }
    }
    if (plan.keep) {
      if (plan.keep.kind === 'castle') this.castleCompound(b, s, plan.keep);
      else this.hallCompound(b, s, plan.keep);
    }
    if (plan.walled) this.townWalls(b, s);
    if (s.type === 'port') this.docks(b, s);
    this.finish(b, s.name, s.x, s.z, true);
  }

  table(b, x, z, rot) {
    const y = this.h(x, z);
    b.box('planks', x, y + 0.72, z, 1.8, 0.08, 0.9, rot, 0x8a6a4a);
    for (const [a, c] of [[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]]) {
      const f = frame(x, y, z, rot); const [px, pz] = f.p(a, c);
      b.box('planks', px, y, pz, 0.08, 0.72, 0.08, rot, 0x5a4030);
    }
    for (const k of [-1, 1]) { const f = frame(x, y, z, rot); const [bx, bz] = f.p(0, k * 0.8); b.box('planks', bx, y + 0.42, bz, 1.7, 0.06, 0.3, rot, 0x7a5a3a); }
    b.solid(x, z, 1.8, 2.0, rot, y - 1, y + 0.78, 'table');
  }

  forge(b, x, z, rot) {
    const fy = this.h(x, z);
    const f = frame(x, fy, z, rot);
    for (const [lx, lz] of [[-1.6, -2.6], [1.6, -2.6], [-1.6, 2.6], [1.6, 2.6]]) { const [px, pz] = f.p(lx, lz); b.box('bark', px, fy - 0.2, pz, 0.28, 3.4, 0.28, rot, 0x9a8a78); }
    b.gable('shingles', 'planks', x, fy + 3.1, z, 3.8, 5.8, 1.3, rot + Math.PI / 2, 0.25);
    const [hx, hz] = f.p(0, -1.4);
    b.box('stone', hx, fy - 0.2, hz, 1.8, 1.1, 1.6, rot, 0x9a9690);
    b.box('fire', hx, fy + 0.9, hz, 1.0, 0.1, 0.9, rot);
    b.box('stone', hx, fy + 0.9, hz - 0.0, 0.9, 2.6, 0.9, rot, 0x8a8680);
    const [ax, az] = f.p(0, 1.0);
    b.box('stone', ax, fy - 0.2, az, 0.6, 0.6, 0.6, rot, 0x777777);
    b.box('iron', ax, fy + 0.4, az, 0.4, 0.3, 1.0, rot);
    const [qx, qz] = f.p(1.2, 1.6);
    this.barrel(b, qx, qz, 0.8);
    b.light(hx, fy + 1.4, hz, 0xff6a20, 1.5, 12, true);
    b.solid(hx, hz, 1.8, 1.6, rot, fy - 1, fy + 1.0, 'forge');
    b.solid(ax, az, 0.6, 1.0, rot, fy - 1, fy + 0.7, 'anvil');
  }

  fountain(b, x, z) {
    const y = this.h(x, z);
    b.cyl('stone', x, y - 0.4, z, 3.2, 3.4, 1.05, 24, 0, 0xd8d4cc);
    b.cyl('dark', x, y + 0.62, z, 2.9, 2.9, 0.04, 24, 0, 0x203038);
    b.cyl('stone', x, y, z, 0.45, 0.6, 2.4, 12, 0, 0xe0dcd4);
    b.cyl('stone', x, y + 2.4, z, 1.2, 0.5, 0.35, 16, 0, 0xd8d4cc);
    b.cyl('stone', x, y + 2.75, z, 0.25, 0.3, 1.0, 10, 0, 0xe0dcd4);
    b.add('gold', new THREE.SphereGeometry(0.3, 12, 8), x, y + 3.9, z, 0);
    b.post(x, z, 3.4, y - 1, y + 0.65);
    b.interact.push({ x, y: y + 1, z, r: 4.5, kind: 'read', prompt: 'Read inscription', text: `"Here the roads of the realm meet."\n— carved in the year of the founding.` });
  }

  townWalls(b, s) {
    const w = this.world;
    const plan = s.plan;
    const R = plan.wallR + 2;
    const H = 8.5, T = 2.6;
    const gateHalf = 7.5 / R;
    const isGate = (a) => plan.gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g.angle), Math.cos(a - g.angle))) < gateHalf);
    const tower = (x, z, rr = 3.6, hh = 12.5) => {
      const y = this.h(x, z);
      b.cyl('stone', x, y - 3, z, rr, rr + 0.35, hh + 3, 18, 0, 0xe4e0d8);
      b.cyl('stone', x, y + hh, z, rr + 0.45, rr + 0.45, 1.3, 18, 0, 0xd8d4cc);
      b.cone('slate', x, y + hh + 1.3, z, rr + 0.8, rr * 1.7, 18, 0xffffff);
      for (let k = 0; k < 4; k++) b.box('dark', x + Math.cos(k * 1.57) * (rr + 0.02), y + hh - 3, z + Math.sin(k * 1.57) * (rr + 0.02), 0.25, 1.2, 0.25, k * 1.57);
      b.post(x, z, rr + 0.25, y - 3, y + hh + 1);
    };
    // wall segments around the circle, broken at the gates
    const step = 12 / R;
    let k = 0;
    for (let a = 0; a < Math.PI * 2 - 1e-6; a += step, k++) {
      const a2 = Math.min(a + step, Math.PI * 2);
      const mid = (a + a2) / 2;
      if (isGate(a) || isGate(a2) || isGate(mid)) continue;
      const ax = s.x + Math.cos(a) * R, az = s.z + Math.sin(a) * R, cx = s.x + Math.cos(a2) * R, cz = s.z + Math.sin(a2) * R;
      if (w.riverDist((ax + cx) / 2, (az + cz) / 2) < 6) continue;
      const mx = (ax + cx) / 2, mz = (az + cz) / 2;
      const len = Math.hypot(cx - ax, cz - az);
      const rot = Math.atan2(cx - ax, cz - az) + Math.PI / 2;
      const ya = this.h(ax, az), yc = this.h(cx, cz);
      const base = Math.min(ya, yc) - 3, top = Math.max(ya, yc) + H;
      b.box('stone', mx, base, mz, len + 0.6, top - base, T, rot, 0xe8e4dc);
      // battered plinth and a walkway lip
      b.box('stone', mx, base, mz, len + 0.6, top - base - H + 1.6, T + 0.9, rot, 0xccc8c0);
      const f = frame(mx, 0, mz, rot);
      const nm = Math.max(1, Math.floor(len / 1.9));
      for (let m = 0; m < nm; m++) {
        const lx = -len / 2 + (m + 0.5) * (len / nm);
        for (const side of [-1, 1]) {
          const [px, pz] = f.p(lx, side * (T / 2 - 0.25));
          b.box('stone', px, top, pz, 1.0, 1.1, 0.5, rot, 0xdeDAD2);
        }
      }
      b.solid(mx, mz, len + 0.6, T + 0.4, rot, base, top + 1.2, 'wall');
      if (k % 4 === 0) tower(ax, az);
    }
    // gatehouses
    for (const g of plan.gates) {
      const gx = s.x + Math.cos(g.angle) * R, gz = s.z + Math.sin(g.angle) * R;
      const rot = g.angle + Math.PI / 2;       // along the wall
      const f = frame(gx, 0, gz, Math.atan2(Math.cos(g.angle), Math.sin(g.angle)));
      const gy = this.h(gx, gz);
      const top = gy + H + 2;
      for (const side of [-1, 1]) {
        const [tx, tz] = f.p(side * 6.2, 0);
        const ty = this.h(tx, tz);
        b.box('stone', tx, ty - 3, tz, 4.6, top - ty + 6, 7.5, Math.atan2(Math.cos(g.angle), Math.sin(g.angle)), 0xe6e2da);
        b.pyramid('slate', tx, top + 3, tz, 4.6, 7.5, 3.2, Math.atan2(Math.cos(g.angle), Math.sin(g.angle)), 0.35);
        b.solid(tx, tz, 4.6, 7.5, Math.atan2(Math.cos(g.angle), Math.sin(g.angle)), ty - 3, top + 3, 'gatetower');
        for (let m = 0; m < 3; m++) { const [mx, mz] = f.p(side * 6.2 + (m - 1) * 1.4, 3.8); b.box('stone', mx, top + 3, mz, 0.9, 1.0, 0.5, rot, 0xdedad2); }
      }
      // arch over the road
      const grot = Math.atan2(Math.cos(g.angle), Math.sin(g.angle));
      b.box('stone', gx, gy + 5.6, gz, 7.9, top - gy - 2.6, 7.5, grot, 0xe6e2da);
      const arch = new THREE.CylinderGeometry(3.95, 3.95, 7.6, 20, 1, true, -Math.PI / 2, Math.PI);
      arch.rotateX(Math.PI / 2);
      b.add('stone', arch, gx, gy + 4.6, gz, grot + 0, 0xc8c4bc);
      b.box('iron', gx, gy + 4.2, gz, 7.6, 1.6, 0.25, grot);
      b.solid(gx, gz, 7.9, 7.5, grot, gy + 5.4, top + 1, 'gatearch');
      // banners and torches either side, outside
      for (const side of [-1, 1]) {
        const [bx, bz] = f.p(side * 6.2, 3.85);
        b.box('cloth', bx, gy + 4, bz, 1.6, 5.5, 0.06, grot, s.type === 'port' ? 0x1a3a7a : 0x8a1a1a);
        const [lx, lz] = f.p(side * 4.4, 4.1);
        b.box('iron', lx, gy + 3.2, lz, 0.18, 0.5, 0.18, grot);
        b.box('fire', lx, gy + 3.7, lz, 0.2, 0.25, 0.2, grot);
        b.light(lx, gy + 3.9, lz, 0xff8a30, 1.2, 14, true);
      }
      if (!g.sea) b.interact.push({ x: gx, y: gy + 1, z: gz, r: 6, kind: 'read', prompt: `${s.name} gate`, text: `The gates of ${s.name} stand open by day and by night.\n(Guards arrive in a later update.)` });
    }
  }

  castleCompound(b, s, keep) {
    const y = this.h(keep.x, keep.z);
    const rot = keep.rot;
    const f = frame(keep.x, y, keep.z, rot);
    const S = keep.r * 0.78;
    const WH = 11, T = 2.8;
    const ground = (lx, lz) => { const [x, z] = f.p(lx, lz); return this.h(x, z); };
    const wall = (ax, az, bx, bz, gap = 0) => {
      const len = Math.hypot(bx - ax, bz - az);
      const segs = gap ? [[0, (len - gap) / 2], [(len + gap) / 2, len]] : [[0, len]];
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      for (const [t0, t1] of segs) {
        const lx = ax + dx * (t0 + t1) / 2, lz = az + dz * (t0 + t1) / 2;
        const [x, z] = f.p(lx, lz);
        const L = t1 - t0;
        const lrot = rot + Math.atan2(dx, dz) + Math.PI / 2;
        const base = Math.min(ground(ax + dx * t0, az + dz * t0), ground(ax + dx * t1, az + dz * t1)) - 3;
        b.box('stone', x, base, z, L, y + WH - base, T, lrot, 0xdcd8d0);
        b.solid(x, z, L, T, lrot, base, y + WH + 1, 'castle');
        const nm = Math.floor(L / 2.0);
        const lf = frame(x, 0, z, lrot);
        for (let k = 0; k < nm; k++) {
          const ox = -L / 2 + (k + 0.5) * (L / nm);
          for (const side of [-1, 1]) { const [px, pz] = lf.p(ox, side * (T / 2 - 0.3)); b.box('stone', px, y + WH, pz, 1.0, 1.3, 0.6, lrot, 0xd4d0c8); }
        }
      }
    };
    wall(-S, S, S, S, 8);
    wall(S, S, S, -S);
    wall(S, -S, -S, -S);
    wall(-S, -S, -S, S);
    const tower = (lx, lz, r, hh) => {
      const [x, z] = f.p(lx, lz);
      const gy = this.h(x, z);
      b.cyl('stone', x, gy - 3, z, r, r + 0.5, y + hh - gy + 3, 20, 0, 0xe2ded6);
      b.cyl('stone', x, y + hh, z, r + 0.55, r + 0.55, 1.5, 20, 0, 0xd6d2ca);
      b.cone('slate', x, y + hh + 1.5, z, r + 1.0, r * 2.0, 20, 0xffffff);
      for (let k = 0; k < 3; k++) b.box('window', x + Math.cos(k * 2.1) * (r + 0.05), y + hh - 4 - k * 3, z + Math.sin(k * 2.1) * (r + 0.05), 0.5, 1.1, 0.5, k * 2.1);
      b.post(x, z, r + 0.4, gy - 4, y + hh + 2);
    };
    for (const [lx, lz] of [[-S, -S], [S, -S], [-S, S], [S, S]]) tower(lx, lz, 4.4, 18);
    // gatehouse facing the town
    for (const sx of [-1, 1]) {
      const [x, z] = f.p(sx * 6.8, S);
      const gy = this.h(x, z);
      b.box('stone', x, gy - 3, z, 5.6, y + 16 - gy + 3, 7.5, rot, 0xe6e2da);
      b.pyramid('slate', x, y + 16, z, 5.6, 7.5, 3.6, rot);
      b.solid(x, z, 5.6, 7.5, rot, gy - 4, y + 17, 'gatehouse');
    }
    const [gx, gz] = f.p(0, S);
    b.box('stone', gx, y + 6.5, gz, 8.2, 9.5, 7.5, rot, 0xe6e2da);
    const arch = new THREE.CylinderGeometry(4.0, 4.0, 7.6, 20, 1, true, -Math.PI / 2, Math.PI);
    arch.rotateX(Math.PI / 2);
    b.add('stone', arch, gx, y + 5.0, gz, rot, 0xc8c4bc);
    b.box('iron', gx, y + 4.6, gz, 7.8, 1.8, 0.25, rot);
    b.solid(gx, gz, 8.2, 7.5, rot, y + 6.3, y + 16, 'gatearch');
    for (const sx of [-1, 1]) { const [bx, bz] = f.p(sx * 6.8, S + 3.85); b.box('cloth', bx, y + 6, bz, 2.2, 7, 0.08, rot, 0x2a3a8a); }
    // the keep
    const KS = Math.min(20, S * 0.75), KH = 25;
    const [kx, kz] = f.p(0, -S * 0.3);
    b.box('stone', kx, y - 3, kz, KS, KH + 3, KS, rot, 0xf0ece4);
    b.box('stone', kx, y - 3, kz, KS + 1.2, 4.5, KS + 1.2, rot, 0xd0ccc4);
    const kf = frame(kx, 0, kz, rot);
    const h2 = KS / 2;
    for (const [lx, lz] of [[-h2, -h2], [h2, -h2], [-h2, h2], [h2, h2]]) {
      const [tx, tz] = kf.p(lx, lz);
      b.cyl('stone', tx, y, tz, 2.4, 2.4, KH + 5, 14, 0, 0xe8e4dc);
      b.cone('slate', tx, y + KH + 5, tz, 2.9, 6, 14, 0xffffff);
    }
    const nm = Math.floor(KS / 2.3);
    for (let k = 0; k < nm; k++) for (const side of [-1, 1]) {
      const o = -h2 + 1.2 + k * ((KS - 2.4) / Math.max(1, nm - 1));
      const [px, pz] = kf.p(o, side * (h2 - 0.3)); b.box('stone', px, y + KH, pz, 1.1, 1.4, 0.6, rot, 0xe0dcd4);
      const [qx, qz] = kf.p(side * (h2 - 0.3), o); b.box('stone', qx, y + KH, qz, 0.6, 1.4, 1.1, rot, 0xe0dcd4);
    }
    for (let fl = 0; fl < 4; fl++) for (let k = -1; k <= 1; k++) for (const side of [-1, 1]) {
      const [wx, wz] = kf.p(k * KS * 0.25, side * (h2 + 0.05)); b.box('window', wx, y + 4 + fl * 5.2, wz, 0.9, 1.8, 0.12, rot);
      const [vx, vz] = kf.p(side * (h2 + 0.05), k * KS * 0.25); b.box('window', vx, y + 4 + fl * 5.2, vz, 0.12, 1.8, 0.9, rot);
    }
    const [dx, dz] = kf.p(0, h2 + 0.06);
    b.box('planks', dx, y, dz, 2.6, 4, 0.14, rot, 0x6a4a30);
    b.solid(kx, kz, KS + 1.2, KS + 1.2, rot, y - 4, y + KH + 2, 'keep');
    const [bx, bz] = kf.p(0, 0);
    b.box('planks', bx, y + KH, bz, 0.25, 8, 0.25, rot, 0x5a4030);
    b.box('cloth', bx, y + KH + 6, bz, 0.05, 1.8, 3, rot, s.type === 'port' ? 0x1a3a7a : 0x8a1a1a);
    // great hall and stables along the inner walls
    const [hx, hz] = f.p(-S + 7, S * 0.25);
    this.house(b, hx, hz, rot + Math.PI / 2, { w: Math.min(22, S * 1.1), d: 9, style: 'stone', floors: 1, roof: 'slate', lantern: true, clutter: false });
    const [sx2, sz2] = f.p(S - 6, S * 0.25);
    this.house(b, sx2, sz2, rot - Math.PI / 2, { w: Math.min(14, S * 0.8), d: 7, style: 'cottage', roof: 'thatch', clutter: false });
    for (const [lx, lz] of [[-5, S - 6], [5, S - 6]]) { const [x, z] = f.p(lx, lz); this.lanternPost(b, x, z); }
    { const [ox, oz] = kf.p(0, h2 + 1.4); keep.door = { x: dx, z: dz, out: { x: ox, z: oz }, y }; keep.hallW = KS - 2; keep.hallD = KS - 2; keep.floorY = y; }
  }

  hallCompound(b, s, keep) {
    const y = this.h(keep.x, keep.z);
    const rot = keep.rot;
    const f = frame(keep.x, y, keep.z, rot);
    // low stone wall ring with a gate towards the town
    const R = keep.r - 1;
    const n = Math.round((Math.PI * 2 * R) / 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const lx = Math.sin(a) * R, lz = Math.cos(a) * R;
      if (Math.abs(lx) < 4 && lz > 0) continue; // gate
      const [x, z] = f.p(lx, lz);
      const gy = this.h(x, z);
      b.box('stone', x, gy - 1, z, 4.3, 2.6, 1.0, rot - a + Math.PI / 2, 0xcfcac2);
      b.solid(x, z, 4.3, 1.0, rot - a + Math.PI / 2, gy - 1, gy + 1.6, 'hallwall');
    }
    for (const sx of [-1, 1]) {
      const [x, z] = f.p(sx * 4.4, R);
      const gy = this.h(x, z);
      b.box('stone', x, gy - 1, z, 1.4, 4.5, 1.4, rot, 0xcfcac2);
      b.box('fire', x, gy + 3.5, z, 0.6, 0.18, 0.6, rot);
      b.light(x, gy + 4.1, z, 0xff8a30, 1.3, 14, true);
      b.post(x, z, 0.9, gy - 1, gy + 3.5);
    }
    // the longhall
    const L = Math.min(26, keep.r * 1.35), W = 10;
    const [hx, hz] = f.p(0, -2);
    const hy = this.h(hx, hz) + 0.6;
    b.box('stone', hx, hy - 2, hz, W + 0.6, 2.2, L + 0.6, rot, 0xbdb8b0);
    b.box('planks', hx, hy, hz, W, 3.4, L, rot, 0xa07a58);
    b.gable('shingles', 'planks', hx, hy + 3.4, hz, L, W, 6.2, rot + Math.PI / 2, 1.0, 0x9a7060, 0xa07a58);
    const hf = frame(hx, hy, hz, rot);
    // carved gable posts and a great door
    for (const side of [-1, 1]) { const [px, pz] = hf.p(0, side * (L / 2 + 0.5)); b.box('planks', px, hy + 3.2, pz, 0.3, 7, 0.3, rot, 0x4a3424); }
    const [dx, dz] = hf.p(0, L / 2 + 0.06);
    b.box('planks', dx, hy, dz, 2.4, 3.0, 0.16, rot, 0x5a3a24);
    for (let k = 0; k < 4; k++) for (const side of [-1, 1]) {
      const [wx, wz] = hf.p(side * (W / 2 + 0.03), -L / 2 + 3 + k * ((L - 6) / 3));
      b.box('window', wx, hy + 1.2, wz, 0.08, 1.2, 0.8, rot);
    }
    b.solid(hx, hz, W + 0.6, L + 0.6, rot, hy - 2.5, hy + 8, 'hall');
    const [bx, bz] = f.p(5, R - 5);
    b.box('planks', bx, this.h(bx, bz), bz, 0.25, 7, 0.25, rot, 0x5a4030);
    b.box('cloth', bx, this.h(bx, bz) + 4.5, bz, 0.05, 2.0, 1.4, rot, 0x2a5a2a);
    { const [ox, oz] = hf.p(0, L / 2 + 1.4); keep.door = { x: dx, z: dz, out: { x: ox, z: oz }, y: hy }; keep.hallW = W; keep.hallD = L; keep.floorY = hy; keep.hallRot = rot; }
  }

  palisade(b, cx, cz, R, H, s) {
    const w = this.world;
    const n = Math.round((Math.PI * 2 * R) / 0.5);
    let segStart = null;
    const flush = (endIdx) => {
      if (segStart === null) return;
      const a0 = (segStart / n) * Math.PI * 2, a1 = (endIdx / n) * Math.PI * 2;
      const steps = Math.max(1, Math.round((a1 - a0) * R / 4));
      for (let k = 0; k < steps; k++) {
        const t0 = a0 + (a1 - a0) * (k / steps), t1 = a0 + (a1 - a0) * ((k + 1) / steps);
        const x0 = cx + Math.cos(t0) * R, z0 = cz + Math.sin(t0) * R, x1 = cx + Math.cos(t1) * R, z1 = cz + Math.sin(t1) * R;
        const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = this.h(mx, mz);
        b.solid(mx, mz, Math.hypot(x1 - x0, z1 - z0) + 0.2, 0.5, Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, y - 2, y + H, 'palisade');
      }
      segStart = null;
    };
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
      const open = w.roadDist(x, z) < 6.5 || w.riverDist(x, z) < 4 || this.world.height(x, z) < 1 || (s && s.openAngle !== undefined && Math.abs(Math.atan2(Math.sin(a - s.openAngle), Math.cos(a - s.openAngle))) < 0.16);
      if (open) { flush(i); continue; }
      if (segStart === null) segStart = i;
      const y = this.h(x, z);
      const hh = H + hash2(i, 7, 3) * 0.6;
      b.cyl('bark', x, y - 1, z, 0.2, 0.22, hh + 1, 6, i, 0xc0b0a0);
      b.cone('bark', x, y + hh, z, 0.2, 0.5, 6, 0xc0b0a0);
    }
    flush(n);
  }

  docks(b, s) {
    const w = this.world;
    const g = s.plan.gates.find((q) => q.sea) || { angle: Math.PI / 2 };
    const ux = Math.cos(g.angle), uz = Math.sin(g.angle);
    const R = s.plan.wallR + 14;
    // find the shore along the sea-gate direction
    let t = R;
    for (; t < R + 300; t += 2) if (w.height(s.x + ux * t, s.z + uz * t) < 0.6) break;
    const rot = Math.atan2(ux, uz);
    const L = 44, deckY = 2.0;
    for (const off of [-16, 16]) {
      const ox = -uz * off, oz = ux * off;
      const sx = s.x + ux * (t - 8) + ox, sz = s.z + uz * (t - 8) + oz;
      const cx = sx + ux * L / 2, cz = sz + uz * L / 2;
      b.box('planks', cx, deckY - 0.3, cz, 4, 0.3, L, rot, 0xb0987a);
      b.solid(cx, cz, 4, L, rot, deckY - 0.6, deckY, 'dock');
      for (let k = 0; k <= L; k += 4) for (const s2 of [-1, 1]) {
        const px = sx + ux * k + (-uz) * s2 * 2.1, pz = sz + uz * k + ux * s2 * 2.1;
        b.cyl('bark', px, -6, pz, 0.22, 0.22, deckY + 6.6, 7, 0, 0x8a7a68);
        b.post(px, pz, 0.25, -6, deckY + 0.6);
      }
      // moored boat
      const bx = cx + (-uz) * Math.sign(off) * 5, bz = cz + ux * Math.sign(off) * 5;
      const boat = new Builder(null);
      boat.box('planks', 0, -0.4, 0, 2.2, 0.9, 6, 0, 0x8a6a4a);
      boat.box('planks', 0, 0.1, 3.2, 1.4, 0.5, 0.8, 0, 0x8a6a4a);
      boat.box('planks', 0, 0.3, 0, 2.0, 0.12, 0.4, 0, 0x6a4a30);
      boat.cyl('bark', 0, 0, -0.5, 0.1, 0.12, 6, 6, 0, 0xa08060);
      boat.box('cloth', 0, 1.4, -0.5, 0.04, 4, 2.6, 0, 0xe8dcc8);
      const gb = boat.build(this.mats, 'boat');
      gb.position.set(bx, 0, bz);
      gb.rotation.y = rot;
      gb.children.forEach((m) => { m.matrixAutoUpdate = true; });
      this.group.add(gb);
      this.animated.push({ obj: gb, type: 'bob', phase: bx * 0.1 });
      this.crate(b, sx + ux * 5, sz + uz * 5, rot);
      this.barrel(b, sx + ux * 8 + (-uz) * 1.1, sz + uz * 8 + ux * 1.1);
    }
    // a path from the sea gate to the docks
    for (let k = R - 12; k < t; k += 3) {
      const px = s.x + ux * k, pz = s.z + uz * k;
      b.box('planks', px, this.h(px, pz) - 0.1, pz, 3.6, 0.2, 3.1, rot, 0x9a8468);
    }
  }

  // ======================= wilderness sites =======================
  watchtower(site) {
    const b = new Builder(this.col);
    const rot = this.rng.float(0, Math.PI * 2);
    const y = this.h(site.x, site.z);
    const f = frame(site.x, y, site.z, rot);
    const P = 9; // platform height
    const wood = 0x8a6a4a;
    // posts and bracing
    for (const [lx, lz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
      const [x, z] = f.p(lx, lz);
      b.box('bark', x, y - 1, z, 0.45, P + 4.4, 0.45, rot, 0xb09a88);
      b.post(x, z, 0.3, y - 1, y + P + 3);
    }
    for (const lvl of [0.4, 4.4]) for (let side = 0; side < 4; side++) {
      const c = [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]];
      const a = c[side], d = c[(side + 1) % 4];
      const [ax, az] = f.p(...a), [dx, dz] = f.p(...d);
      b.beam('planks', ax, y + lvl, az, dx, y + lvl + 4.2, dz, 0.18, 0x7a5a40);
    }
    // platform
    const [px, pz] = f.p(0, 0);
    b.box('planks', px, y + P - 0.25, pz, 6, 0.25, 6, rot, 0xa08060);
    b.solid(px, pz, 6, 6, rot, y + P - 0.3, y + P, 'platform');
    // railings (gap on the -x side near +z for the stairs)
    const rail = (ax, az, bx2, bz2) => {
      const [x0, z0] = f.p(ax, az), [x1, z1] = f.p(bx2, bz2);
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, len = Math.hypot(x1 - x0, z1 - z0);
      const rr = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
      b.box('planks', mx, y + P + 0.95, mz, len, 0.12, 0.12, rr, wood);
      b.box('planks', mx, y + P + 0.45, mz, len, 0.1, 0.1, rr, wood);
      b.solid(mx, mz, len, 0.2, rr, y + P, y + P + 1.1, 'rail');
    };
    rail(-3, -3, 3, -3); rail(3, -3, 3, 3); rail(3, 3, -3, 3); rail(-3, -3, -3, 1.2);
    site.rot = rot;
    // roof
    b.pyramid('shingles', px, y + P + 3.3, pz, 6.2, 6.2, 2.4, rot, 0.4, 0xd0b0a0);
    // stairs: three flights of ten steps around the outside, with corner landings
    const step = (lx, lz, top, alongX) => {
      const [x, z] = f.p(lx, lz);
      b.box('planks', x, y + top - 0.12, z, alongX ? 0.62 : 1.2, 0.12, alongX ? 1.2 : 0.62, rot, 0xa08060);
      b.solid(x, z, alongX ? 0.62 : 1.2, alongX ? 1.2 : 0.62, rot, y + top - 0.35, y + top, 'step');
    };
    const land = (lx, lz, top) => {
      const [x, z] = f.p(lx, lz);
      b.box('planks', x, y + top - 0.15, z, 1.4, 0.15, 1.4, rot, 0xa08060);
      b.solid(x, z, 1.4, 1.4, rot, y + top - 0.35, y + top, 'landing');
      b.box('bark', x, y - 0.5, z, 0.3, top + 0.4, 0.3, rot, 0xb09a88);
    };
    const S = 3.9, N = 10, rise = P / (N * 3);
    let hgt = 0;
    for (let i = 0; i < N; i++) { hgt += rise; step(S, 2.7 - i * 0.6, hgt, false); }
    land(S, -S, hgt);
    for (let i = 0; i < N; i++) { hgt += rise; step(2.7 - i * 0.6, -S, hgt, true); }
    land(-S, -S, hgt);
    for (let i = 0; i < N; i++) { hgt += rise; step(-S, -2.7 + i * 0.6, hgt, false); }
    // stringers
    const [s1x, s1z] = f.p(S + 0.62, 2.9), [s1bx, s1bz] = f.p(S + 0.62, -2.9);
    b.beam('planks', s1x, y, s1z, s1bx, y + P / 3, s1bz, 0.12, 0x6a5040);
    const [s2x, s2z] = f.p(2.9, -S - 0.62), [s2bx, s2bz] = f.p(-2.9, -S - 0.62);
    b.beam('planks', s2x, y + P / 3, s2z, s2bx, y + (2 * P) / 3, s2bz, 0.12, 0x6a5040);
    const [s3x, s3z] = f.p(-S - 0.62, -2.9), [s3bx, s3bz] = f.p(-S - 0.62, 2.9);
    b.beam('planks', s3x, y + (2 * P) / 3, s3z, s3bx, y + P, s3bz, 0.12, 0x6a5040);
    // brazier on top
    const [fx, fz] = f.p(1.6, -1.6);
    b.cyl('iron', fx, y + P, fz, 0.45, 0.25, 0.7, 8);
    b.box('fire', fx, y + P + 0.65, fz, 0.5, 0.1, 0.5, 0);
    b.light(fx, y + P + 1.1, fz, 0xff8030, 1.3, 20, true);
    // a banner and a barrel at the foot
    this.barrel(b, ...f.p(-1.5, 4.0));
    this.finish(b, site.name, site.x, site.z, false, 1800);
  }

  camp(site) {
    const b = new Builder(this.col);
    const r = this.rng;
    const y = this.h(site.x, site.z);
    // opening towards the nearest road (and the trail)
    const openA = site.openAngle ?? 0;
    this.palisade(b, site.x, site.z, 21, 3.4, { openAngle: openA });
    // campfire
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; b.rock('rock', site.x + Math.cos(a) * 1.1, y + 0.05, site.z + Math.sin(a) * 1.1, 0.3, k, 0x888888); }
    for (let k = 0; k < 4; k++) {
      const g = b.cyl('bark', 0, 0, 0, 0.12, 0.12, 1.6, 6, 0, 0x6a5040); g.rotateZ(1.2); g.rotateY((k / 4) * Math.PI * 2); g.translate(site.x, y + 0.3, site.z);
    }
    b.box('fire', site.x, y + 0.15, site.z, 0.6, 0.3, 0.6, 0.6);
    b.light(site.x, y + 1.0, site.z, 0xff7a2a, 2.2, 22, true);
    b.post(site.x, site.z, 1.3, y - 1, y + 0.4);
    b.interact.push({ x: site.x, y: y + 0.5, z: site.z, r: 3, kind: 'rest', prompt: 'Rest by the fire', text: 'You rest by the crackling fire. Health and stamina restored.' });
    // logs to sit on
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const x = site.x + Math.cos(a) * 3.2, z = site.z + Math.sin(a) * 3.2;
      const g = b.cyl('bark', 0, 0, 0, 0.3, 0.3, 2.2, 8, 0, 0x9a8a78); g.rotateZ(Math.PI / 2); g.rotateY(-a); g.translate(x, this.h(x, z) + 0.3, z);
    }
    // tents
    const nt = r.int(3, 5);
    for (let k = 0; k < nt; k++) {
      const a = openA + Math.PI + ((k - (nt - 1) / 2) / nt) * Math.PI * 1.4;
      const x = site.x + Math.cos(a) * 12, z = site.z + Math.sin(a) * 12;
      const ty = this.h(x, z);
      const tr = Math.atan2(site.x - x, site.z - z) + Math.PI / 2;
      const c = r.pick([0xb8a888, 0xa89878, 0x8a7a68, 0x9a3a2a]);
      b.gable('cloth', 'cloth', x, ty - 0.1, z, 4.2, 3.6, 2.6, tr, 0.15, c, c);
      b.box('dark', x, ty, z, 4.0, 0.05, 3.4, tr);
      b.solid(x, z, 4.2, 3.6, tr, ty - 1, ty + 2.2, 'tent');
    }
    // loot clutter and a weapon rack
    for (let k = 0; k < 5; k++) {
      const a = r.float(0, Math.PI * 2), rr = r.float(5, 9);
      const x = site.x + Math.cos(a) * rr, z = site.z + Math.sin(a) * rr;
      if (k % 2) this.crate(b, x, z, a); else this.barrel(b, x, z);
    }
    const ra = openA + 0.9;
    const rx = site.x + Math.cos(ra) * 7, rz = site.z + Math.sin(ra) * 7, ry = this.h(rx, rz);
    b.box('planks', rx, ry, rz, 2.2, 0.12, 0.12, ra, 0x5a4030);
    for (let k = 0; k < 4; k++) {
      const off = -0.8 + k * 0.5;
      b.box('iron', rx + Math.sin(ra) * off, ry, rz + Math.cos(ra) * off, 0.06, 1.6, 0.12, ra, 0xcccccc, 0.15);
    }
    // lookout
    const la = openA + 0.45;
    const lx = site.x + Math.cos(la) * 17, lz = site.z + Math.sin(la) * 17, ly = this.h(lx, lz);
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('bark', lx + ox, ly - 0.5, lz + oz, 0.25, 5, 0.25, 0, 0xa08a78);
    b.box('planks', lx, ly + 4, lz, 2.6, 0.2, 2.6, 0, 0x9a7a5a);
    b.box('planks', lx, ly + 4.2, lz, 2.6, 0.9, 0.1, 0, 0x8a6a4a);
    // banner
    const bxp = site.x + Math.cos(openA) * 20, bzp = site.z + Math.sin(openA) * 20;
    for (const s2 of [-4, 4]) {
      const x = bxp + Math.cos(openA + Math.PI / 2) * s2, z = bzp + Math.sin(openA + Math.PI / 2) * s2, yy = this.h(x, z);
      b.box('bark', x, yy - 0.5, z, 0.2, 6, 0.2, 0, 0x9a8a78);
      b.box('cloth', x, yy + 3, z, 0.05, 2.2, 1.0, -openA, 0x6a1010);
      b.box('iron', x, yy + 5.5, z, 0.3, 0.3, 0.3, 0.7, 0xdddddd); // skull-ish
    }
    this.finish(b, site.name, site.x, site.z, false, 1200);
  }

  ruins(site) {
    const b = new Builder(this.col);
    const r = this.rng;
    const y = this.h(site.x, site.z);
    const rot = r.float(0, Math.PI);
    const f = frame(site.x, y, site.z, rot);
    const W = r.float(16, 22), D = r.float(11, 15);
    const tint = 0xb8b4a8;
    const wallRun = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.round(len / 1.6);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const lx = ax + (bx - ax) * t, lz = az + (bz - az) * t;
        const hgt = Math.max(0, 6 * Math.pow(hash2(k, Math.round(ax * 10 + bz), 5), 1.6) + Math.sin(k * 0.7) * 1.2) + 0.4;
        if (hash2(k, Math.round(az * 10), 9) < 0.15) continue;
        const [x, z] = f.p(lx, lz);
        const gy = this.h(x, z);
        const lr = rot + Math.atan2(bx - ax, bz - az) + Math.PI / 2;
        b.box('stone', x, gy - 0.6, z, len / n + 0.05, hgt + 0.6, 1.3, lr, tint);
        b.solid(x, z, len / n, 1.3, lr, gy - 1, gy + hgt, 'ruin');
      }
    };
    wallRun(-W / 2, -D / 2, W / 2, -D / 2);
    wallRun(W / 2, -D / 2, W / 2, D / 2);
    wallRun(-W / 2, D / 2, -2, D / 2);
    wallRun(2.5, D / 2, W / 2, D / 2);
    wallRun(-W / 2, -D / 2, -W / 2, D / 2);
    // arch remains at the entrance
    for (const s of [-1, 1]) { const [x, z] = f.p(s * 2.2, D / 2); const gy = this.h(x, z); b.box('stone', x, gy - 0.5, z, 1.0, 6, 1.4, rot, tint); b.post(x, z, 0.8, gy - 1, gy + 5.5); }
    const [ax, az] = f.p(-0.6, D / 2);
    b.box('stone', ax, y + 5.5, az, 3.0, 1.0, 1.4, rot, tint, 0, 0.12);
    // columns, some fallen
    for (let k = 0; k < 6; k++) {
      const lx = -W / 2 + 3 + k * ((W - 6) / 5), lz = 0;
      const [x, z] = f.p(lx, lz);
      const gy = this.h(x, z);
      if (hash2(k, 3, 11) < 0.35) {
        const g = b.cyl('stone', 0, 0, 0, 0.5, 0.5, 5, 10, 0, tint); g.rotateZ(Math.PI / 2); g.rotateY(rot + k); g.translate(x + 1, gy + 0.45, z);
      } else {
        const hh = 2 + hash2(k, 4, 12) * 4;
        b.cyl('stone', x, gy - 0.3, z, 0.5, 0.58, hh, 10, 0, tint);
        b.post(x, z, 0.55, gy - 1, gy + hh);
      }
    }
    for (let k = 0; k < 18; k++) {
      const a = r.float(0, Math.PI * 2), rr = r.float(2, W * 0.7);
      const x = site.x + Math.cos(a) * rr, z = site.z + Math.sin(a) * rr;
      b.rock('rock', x, this.h(x, z), z, r.float(0.3, 0.9), k, 0xaaa8a0, 0.6);
    }
    this.finish(b, site.name, site.x, site.z, false, 1500);
  }

  stones(site) {
    const b = new Builder(this.col);
    const y = this.h(site.x, site.z);
    const n = 9, R = 9;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const x = site.x + Math.cos(a) * R, z = site.z + Math.sin(a) * R, gy = this.h(x, z);
      const hh = 3 + hash2(k, 1, 2) * 1.8;
      b.box('rock', x, gy - 0.8, z, 1.4, hh + 0.8, 0.7, -a + Math.PI / 2, 0x9a9890, (hash2(k, 2, 3) - 0.5) * 0.15, (hash2(k, 3, 4) - 0.5) * 0.12);
      b.solid(x, z, 1.4, 0.8, -a + Math.PI / 2, gy - 1, gy + hh, 'stone');
    }
    b.box('rock', site.x, y - 0.3, site.z, 2.6, 1.0, 1.4, 0.4, 0x8a8880);
    b.solid(site.x, site.z, 2.6, 1.4, 0.4, y - 1, y + 0.7, 'altar');
    b.interact.push({ x: site.x, y: y + 1, z: site.z, r: 3.5, kind: 'read', prompt: 'Touch the altar', text: 'The stone is warm, and faint runes glow beneath your fingers… (Standing Stone blessings come in a later update.)' });
    b.light(site.x, y + 1.3, site.z, 0x80a0ff, 0.6, 10, false);
    this.finish(b, site.name, site.x, site.z, false, 1600);
  }

  shrine(site) {
    const b = new Builder(this.col);
    const y = this.h(site.x, site.z);
    const rot = site.yaw ?? 0;
    b.box('stone', site.x, y - 0.5, site.z, 2.4, 1.0, 2.4, rot, 0xcccccc);
    b.box('stone', site.x, y + 0.5, site.z, 1.6, 0.5, 1.6, rot, 0xdddddd);
    // robed figure
    b.cyl('stone', site.x, y + 1.0, site.z, 0.28, 0.55, 1.6, 10, 0, 0xe8e4da);
    b.add('stone', new THREE.SphereGeometry(0.24, 10, 8), site.x, y + 2.85, site.z, 0, 0xe8e4da);
    b.cyl('stone', site.x, y + 2.55, site.z, 0.3, 0.3, 0.18, 10, 0, 0xe8e4da);
    const f = frame(site.x, y, site.z, rot);
    for (const s of [-1, 1]) {
      const [cx, cz] = f.p(s * 0.6, 0.7);
      b.cyl('cloth', cx, y + 0.75, cz, 0.05, 0.05, 0.22, 6, 0, 0xfff8e0);
      b.light(cx, y + 1.05, cz, 0xffd080, 0.4, 6, true);
    }
    b.solid(site.x, site.z, 2.4, 2.4, rot, y - 1, y + 2.6, 'shrine');
    b.interact.push({ x: site.x, y: y + 1, z: site.z, r: 3.2, kind: 'rest', prompt: 'Pray at the shrine', text: 'You kneel and pray. A quiet calm settles over you. Health and stamina restored.' });
    this.finish(b, site.name, site.x, site.z, false, 900);
  }

  farm(site) {
    const b = new Builder(this.col);
    const r = this.rng;
    const rot = r.float(0, Math.PI * 2);
    const f = frame(site.x, 0, site.z, rot);
    const [hx, hz] = f.p(-6, 0);
    this.house(b, hx, hz, rot, { w: 9, d: 6.5, style: 'cottage', roof: 'thatch', lantern: true });
    // barn
    const [bx, bz] = f.p(9, -2);
    const by = Math.max(this.h(bx, bz), this.h(...f.p(9, 4)), this.h(...f.p(9, -8))) + 0.2;
    b.box('stone', bx, by - 1.5, bz, 8.4, 1.6, 12.4, rot, 0xbbbbbb);
    b.box('planks', bx, by, bz, 8, 4.2, 12, rot, 0xb07050);
    b.gable('thatch', 'planks', bx, by + 4.2, bz, 8.0, 12.0, 4.5, rot + Math.PI / 2, 0.6, 0xe8d8b0, 0xb07050);
    const [dx, dz] = f.p(5.0, -2);
    b.box('dark', dx, by, dz, 0.1, 3.2, 3.4, rot);
    b.solid(bx, bz, 8.2, 12.2, rot, by - 2, by + 7, 'barn');
    // hay, cart, fence paddock
    for (let k = 0; k < 3; k++) { const [x, z] = f.p(2 + k * 2.8, 9); this.hay(b, x, z); }
    const [cx, cz] = f.p(1, -6.5);
    this.cart(b, cx, cz, rot + 0.4);
    const pts = [[-14, 7], [-14, 22], [6, 22], [6, 13]].map(([lx, lz]) => f.p(lx, lz));
    for (let k = 0; k < pts.length - 1; k++) this.fenceLine(b, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
    const [wx, wz] = f.p(-3, 9);
    this.well(b, wx, wz);
    this.finish(b, site.name, site.x, site.z, false, 1500);
  }

  caveMouth(site) {
    const b = new Builder(this.col);
    const rot = site.yaw;
    const y = this.h(site.x, site.z);
    const f = frame(site.x, y, site.z, rot);
    // the dark mouth, set into the hillside
    const [mx, mz] = f.p(0, 4.2);
    b.box('dark', mx, y - 0.5, mz, 3.8, 4.8, 5, rot);
    // framing boulders
    const tint = 0x8a8478;
    const rocks = [[-2.8, 0, 3.2, 2.0], [2.8, 0, 3.2, 2.0], [-2.6, 2.8, 3.4, 1.7], [2.6, 2.8, 3.4, 1.7], [0, 5.0, 3.6, 2.4], [-1.6, 4.4, 3.0, 1.6], [1.7, 4.5, 3.0, 1.5], [-4.2, 0.6, 4.4, 2.4], [4.2, 0.6, 4.4, 2.4], [0, 6.8, 5.0, 2.6]];
    rocks.forEach(([lx, ly, lz, rr], i) => { const [x, z] = f.p(lx, lz); b.rock('rock', x, y + ly, z, rr, i + site.x, tint, 0.85); });
    for (const s of [-1, 1]) { const [x, z] = f.p(s * 2.8, 3.2); b.post(x, z, 1.7, y - 2, y + 8); }
    if (site.name.includes('Mine')) {
      for (const s of [-1, 1]) { const [x, z] = f.p(s * 1.8, 2.0); b.box('bark', x, y - 0.3, z, 0.35, 4.2, 0.35, rot, 0x9a8a78); }
      const [tx, tz] = f.p(0, 2.0); b.box('bark', tx, y + 3.8, tz, 4.2, 0.4, 0.4, rot, 0x9a8a78);
    }
    // a torch on a pole by the entrance
    const [lx, lz] = f.p(2.6, -0.6);
    b.box('bark', lx, y, lz, 0.14, 1.8, 0.14, rot, 0x6a5040);
    b.box('fire', lx, y + 1.8, lz, 0.18, 0.25, 0.18, rot);
    b.light(lx, y + 2.1, lz, 0xff8030, 0.9, 10, true);
    const [ex, ez] = f.p(0, 1.6);
    b.interact.push({ x: ex, y: y + 1, z: ez, r: 3.2, kind: 'cave', prompt: `Enter ${site.name}`, cave: site });
    this.caves.push({ site, mouth: { x: ex, z: ez, y, rot } });
    this.finish(b, site.name, site.x, site.z, false, 1200);
  }

  cairn(site) {
    const b = new Builder(this.col);
    const y = this.h(site.x, site.z);
    for (let k = 0; k < 6; k++) b.rock('rock', site.x + Math.sin(k * 2.3) * 0.3, y + k * 0.45, site.z + Math.cos(k * 1.7) * 0.3, 0.75 - k * 0.09, k, 0x9a968c, 0.6);
    b.box('planks', site.x, y + 2.3, site.z, 0.1, 2.2, 0.1, 0, 0x6a5040);
    b.box('cloth', site.x + 0.45, y + 3.6, site.z, 0.8, 0.5, 0.04, 0, 0x2a4ab0);
    b.post(site.x, site.z, 0.9, y - 1, y + 2.2);
    this.finish(b, site.name, site.x, site.z, false, 2500);
  }

  bridge(br) {
    const b = new Builder(this.col);
    const dx = br.bx - br.ax, dz = br.bz - br.az;
    const len = Math.hypot(dx, dz) + 8;
    const rot = Math.atan2(dx, dz);
    const cx = br.cx, cz = br.cz;
    const deck = br.y;
    const W = 7;
    const f = frame(cx, deck, cz, rot);
    const bottom = br.water - 4;
    // arch profile (along the bridge) extruded across its width
    const n = Math.max(1, Math.round(len / 13));
    const pier = 2.6;
    const span = (len - pier * (n - 1)) / n;
    const shape = new THREE.Shape();
    shape.moveTo(-len / 2, bottom); shape.lineTo(len / 2, bottom); shape.lineTo(len / 2, deck - 0.25); shape.lineTo(-len / 2, deck - 0.25); shape.closePath();
    const spring = Math.max(br.water + 0.4, bottom + 1);
    for (let i = 0; i < n; i++) {
      const u0 = -len / 2 + i * (span + pier) + (i === 0 ? 2.5 : 0), u1 = u0 + span - (i === 0 ? 2.5 : 0) - (i === n - 1 ? 2.5 : 0);
      const a = (u1 - u0) / 2, uc = (u0 + u1) / 2;
      const rise = Math.max(0.6, Math.min(a, deck - 1.3 - spring));
      const Rc = (a * a + rise * rise) / (2 * rise), vc = spring + rise - Rc;
      const hole = new THREE.Path();
      hole.moveTo(u0, bottom + 0.3); hole.lineTo(u1, bottom + 0.3); hole.lineTo(u1, spring);
      const a0 = Math.atan2(spring - vc, u1 - uc), a1 = Math.atan2(spring - vc, u0 - uc);
      for (let k = 1; k <= 20; k++) { const t = a0 + (a1 - a0) * (k / 20); hole.lineTo(uc + Math.cos(t) * Rc, vc + Math.sin(t) * Rc); }
      hole.lineTo(u0, bottom + 0.3);
      shape.holes.push(hole);
      // voussoir ring stones around the arch face
      for (const side of [-1, 1]) {
        for (let k = 0; k <= 8; k++) {
          const t = a0 + (a1 - a0) * (k / 8);
          const ux = uc + Math.cos(t) * (Rc + 0.25), vy = vc + Math.sin(t) * (Rc + 0.25);
          const [px, pz] = f.p(side * (W / 2 + 0.06), ux);
          b.box('stone', px, vy - 0.3, pz, 0.14, 0.6, 0.5, rot + 0, 0xbab4aa, -(t - Math.PI / 2), 0);
        }
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false, curveSegments: 4 });
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    geo.rotateY(-Math.PI / 2);
    geo.translate(W / 2, 0, 0);
    b.add('stone', geo, cx, 0, cz, rot, 0xd6d0c6);
    // deck paving, parapets with caps
    b.box('stone', cx, deck - 0.27, cz, W - 1.4, 0.28, len, rot, 0xa8a49c);
    b.solid(cx, cz, W, len, rot, deck - 1.4, deck, 'bridge');
    for (const side of [-1, 1]) {
      const [px, pz] = f.p(side * (W / 2 - 0.3), 0);
      b.box('stone', px, deck - 0.3, pz, 0.6, 1.25, len, rot, 0xcfc9bf);
      b.box('stone', px, deck + 0.95, pz, 0.78, 0.18, len + 0.2, rot, 0xb8b2a8);
      b.solid(px, pz, 0.6, len, rot, deck, deck + 1.15, 'parapet');
    }
    // pier cutwaters upstream and downstream
    for (let i = 1; i < n; i++) {
      const u = -len / 2 + i * (span + pier) - pier / 2;
      for (const side of [-1, 1]) {
        const g = new THREE.CylinderGeometry(pier * 0.72, pier * 0.72, deck - 0.8 - bottom, 3, 1);
        g.translate(0, (deck - 0.8 - bottom) / 2, 0);
        const [px, pz] = f.p(side * (W / 2), u);
        b.add('stone', g, px, bottom, pz, rot + (side > 0 ? Math.PI / 2 : -Math.PI / 2), 0xc8c2b8);
        const cap = new THREE.ConeGeometry(pier * 0.72, 1.4, 3);
        cap.translate(0, 0.7, 0);
        b.add('stone', cap, px, deck - 0.8, pz, rot + (side > 0 ? Math.PI / 2 : -Math.PI / 2), 0xb8b2a8);
      }
    }
    for (const side of [-1, 1]) { const [lx, lz] = f.p(side * (W / 2 - 0.3), len / 2 - 0.5); this.lanternPost(b, lx, lz, rot + (side > 0 ? -Math.PI / 2 : Math.PI / 2)); }
    this.finish(b, 'bridge', cx, cz, false, 1800);
  }

  signposts() {
    const w = this.world;
    const byId = Object.fromEntries(SETTLEMENTS.map((s) => [s.id, s]));
    const b = new Builder(this.col);
    for (const s of SETTLEMENTS) {
      for (const rd of w.roads) {
        if (rd.street) continue;
        let pts;
        if (rd.a === s.id) pts = rd.points; else if (rd.b === s.id) pts = [...rd.points].reverse(); else continue;
        const other = byId[rd.a === s.id ? rd.b : rd.a];
        const idx = pts.findIndex((p) => Math.hypot(p.x - s.x, p.z - s.z) > s.r * 1.12 + 14);
        if (idx < 0) continue;
        const p = pts[idx], q = pts[Math.min(pts.length - 1, idx + 8)];
        const dirx = q.x - p.x, dirz = q.z - p.z, l = Math.hypot(dirx, dirz) || 1;
        const nx = -dirz / l, nz = dirx / l;
        const x = p.x + nx * 4.6, z = p.z + nz * 4.6;
        const y = this.h(x, z);
        b.box('bark', x, y - 0.3, z, 0.18, 3.1, 0.18, 0, 0x8a7a68);
        const pointAway = Math.atan2(dirx, dirz) - Math.PI / 2;
        const back = Math.atan2(-dirx, -dirz) - Math.PI / 2;
        const g1 = b.box('planks', 0, 0, 0, 1.5, 0.3, 0.06, 0, 0xc0a070); g1.translate(0.6, 2.3, 0); g1.rotateY(pointAway); g1.translate(x, y, z);
        const g2 = b.box('planks', 0, 0, 0, 1.5, 0.3, 0.06, 0, 0xa08050); g2.translate(0.6, 1.85, 0); g2.rotateY(back); g2.translate(x, y, z);
        b.post(x, z, 0.15, y - 1, y + 2.8);
        const km = (rd.points.length * 4 / 1000).toFixed(1);
        b.interact.push({ x, y: y + 1.5, z, r: 3, kind: 'read', prompt: 'Read signpost', text: `→ ${other.name}  (${km} km)\n← ${s.name}` });
      }
    }
    this.finish(b, 'signposts', 0, 0, true);
  }

  fieldProps() {
    const b = new Builder(this.col);
    const r = new RNG(55);
    for (const f of this.world.fields) {
      if (f.crop === 'fallow' || r.chance(0.55)) continue;
      const ca = Math.cos(f.rot), sa = Math.sin(f.rot);
      // haystacks on some fields
      for (let k = 0; k < 3; k++) {
        const u = r.float(-f.w * 0.35, f.w * 0.35), v = r.float(-f.l * 0.35, f.l * 0.35);
        const x = f.x + u * ca - v * sa, z = f.z + u * sa + v * ca;
        this.hay(b, x, z);
      }
      // scarecrow
      const x = f.x, z = f.z, y = this.h(x, z);
      b.box('bark', x, y - 0.3, z, 0.12, 2.6, 0.12, 0, 0x8a7a68);
      b.box('bark', x, y + 1.6, z, 1.6, 0.1, 0.1, f.rot, 0x8a7a68);
      b.box('cloth', x, y + 1.1, z, 0.6, 0.8, 0.3, f.rot, 0x6a5a3a);
      b.add('straw', new THREE.SphereGeometry(0.22, 8, 6), x, y + 2.1, z, 0, 0xe0c890);
      b.cone('straw', x, y + 2.25, z, 0.4, 0.35, 8, 0x7a6a40);
    }
    this.finish(b, 'field props', 0, 0, true);
  }

  // ======================= runtime =======================
  update(dt, time, px, pz, night) {
    for (const a of this.animated) {
      if (a.type === 'sails') { a.obj.rotateZ(-dt * a.speed); }
      else if (a.type === 'bob') { a.obj.position.y = Math.sin(time * 0.9 + a.phase) * 0.12 - 0.05; a.obj.rotation.z = Math.sin(time * 0.7 + a.phase) * 0.04; }
    }
    for (const s of this.sites) {
      if (s.always) continue;
      s.group.visible = Math.hypot(s.x - px, s.z - pz) < s.viewDist;
    }
    this.mats.window.emissiveIntensity = night * 1.6 + 0.05;
  }
}

export function locationStyle(type) { return LOCATION_STYLE[type]; }
