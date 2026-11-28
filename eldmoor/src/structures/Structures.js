// Builds every man-made thing in the world: towns and villages, the castle, walls and gates, farms,
// windmills, watchtowers, bandit outposts, ruins, standing stones, shrines, bridges, docks, cave mouths
// and signposts. Each site is merged into a handful of meshes and registers colliders and interactables.
import * as THREE from 'three';
import { Builder, frame } from './Builder.js';
import { RNG, hash2 } from '../core/math.js';
import { SETTLEMENTS, LOCATION_STYLE } from '../world/worldData.js';


export function makeStructureMaterials(tx) {
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.9, metalness: 0, ...o });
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
    for (const s of SETTLEMENTS) {
      if (s.type === 'castle') this.castle(s); else this.settlement(s);
    }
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
  house(b, x, z, rot, o = {}) {
    const r = this.rng;
    const w = o.w ?? r.float(6.5, 10.5), d = o.d ?? r.float(5.2, 7.5);
    const style = o.style ?? r.pick(['timber2', 'timber2', 'cottage', 'cottage', 'stone']);
    const f = frame(x, 0, z, rot);
    // footprint heights
    let hmin = Infinity, hmax = -Infinity;
    for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) {
      const [wx, wz] = f.p(lx, lz);
      const hh = this.h(wx, wz); hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh);
    }
    const y0 = hmax + 0.25;
    const wallTint = r.pick(WALL_TINTS);
    // foundation
    b.box('stone', x, hmin - 1.2, z, w + 0.4, y0 - hmin + 1.2, d + 0.4, rot, 0xcfcfcf);
    let top;
    const floors = o.floors ?? (style === 'cottage' ? 1 : r.chance(0.6) ? 2 : 1);
    const fh = 3.0;
    if (style === 'timber2') {
      b.box('stone', x, y0, z, w, fh, d, rot, 0xe0dcd4);
      if (floors > 1) b.box('timber', x, y0 + fh, z, w + 0.5, fh, d + 0.5, rot, wallTint);
      top = y0 + fh * floors;
    } else if (style === 'cottage') {
      b.box('timber', x, y0, z, w, fh + 0.2, d, rot, wallTint);
      top = y0 + fh + 0.2;
    } else {
      for (let i = 0; i < floors; i++) b.box('stone', x, y0 + i * fh, z, w, fh, d, rot, 0xf0ece6);
      top = y0 + fh * floors;
    }
    const roofMat = o.roof ?? (style === 'cottage' ? 'thatch' : style === 'stone' ? r.pick(['slate', 'shingles']) : r.pick(['shingles', 'thatch', 'shingles']));
    const roofH = d * (roofMat === 'thatch' ? 0.75 : 0.58);
    const jet = style === 'timber2' && floors > 1 ? 0.25 : 0;
    const wallMat = style === 'stone' ? 'stone' : 'timber';
    b.gable(roofMat, wallMat, x, top, z, w + jet * 2, d + jet * 2, roofH, rot, roofMat === 'thatch' ? 0.7 : 0.5, r.pick(ROOF_TINTS[roofMat]), wallMat === 'stone' ? 0xf0ece6 : wallTint);
    // chimney
    if (style !== 'cottage' || r.chance(0.5)) {
      const cx = (r.chance(0.5) ? 1 : -1) * (w / 2 - 0.7);
      const [wx, wz] = f.p(cx, -d * 0.18);
      b.box('stone', wx, top - 0.5, wz, 0.9, roofH + 1.6, 0.9, rot, 0xbbbbbb);
    }
    // door + frame
    const [dx, dz] = f.p(o.doorX ?? 0, d / 2 + 0.04);
    b.box('planks', dx, y0, dz, 1.15, 2.15, 0.14, rot, 0x9a7a5a);
    b.box('planks', dx, y0 + 2.15, dz, 1.5, 0.22, 0.2, rot, 0x5a4030);
    // windows with shutters
    const nWin = Math.max(1, Math.floor(w / 3.2));
    for (let fl = 0; fl < floors; fl++) {
      const wy = y0 + fl * fh + 1.1;
      for (const side of [1, -1]) {
        for (let i = 0; i < nWin; i++) {
          const lx = -w / 2 + (w / nWin) * (i + 0.5);
          if (side === 1 && fl === 0 && Math.abs(lx - (o.doorX ?? 0)) < 1.3) continue;
          const off = d / 2 + (fl > 0 ? jet : 0) + 0.03;
          const [wx, wz] = f.p(lx, side * off);
          b.box('window', wx, wy, wz, 0.8, 1.0, 0.1, rot);
          const [s1x, s1z] = f.p(lx - 0.62, side * (off + 0.02));
          const [s2x, s2z] = f.p(lx + 0.62, side * (off + 0.02));
          b.box('planks', s1x, wy - 0.05, s1z, 0.42, 1.1, 0.06, rot, 0x6a8a6a);
          b.box('planks', s2x, wy - 0.05, s2z, 0.42, 1.1, 0.06, rot, 0x6a8a6a);
        }
      }
    }
    b.solid(x, z, w + 0.5, d + 0.5, rot, hmin - 2, top + roofH * 0.8, 'house');
    // lantern by the door
    if (o.lantern || r.chance(0.35)) {
      const [lx, lz] = f.p((o.doorX ?? 0) + 1.0, d / 2 + 0.25);
      b.box('iron', lx, y0 + 2.2, lz, 0.22, 0.32, 0.22, rot);
      b.light(lx, y0 + 2.35, lz, 0xffb060, 0.8, 10, true);
    }
    return { w, d, top, y0, roofH };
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

  lanternPost(b, x, z) {
    const y = this.h(x, z);
    b.box('planks', x, y, z, 0.2, 3.2, 0.2, 0, 0x4a3424);
    b.box('planks', x + 0.4, y + 3.0, z, 0.9, 0.12, 0.12, 0, 0x4a3424);
    b.box('iron', x + 0.75, y + 2.6, z, 0.25, 0.35, 0.25);
    b.light(x + 0.75, y + 2.75, z, 0xffb060, 0.9, 14, true);
    b.post(x, z, 0.15, y - 1, y + 3.3);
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
    const roadPts = [];
    for (const rd of w.roads) for (let i = 0; i < rd.points.length; i++) {
      const p = rd.points[i];
      if (Math.hypot(p.x - s.x, p.z - s.z) < s.r * 1.05) roadPts.push({ p, prev: rd.points[Math.max(0, i - 1)], next: rd.points[Math.min(rd.points.length - 1, i + 1)] });
    }
    const placed = [];
    const plazaR = s.type === 'hamlet' ? 10 : s.r * 0.2;
    const fits = (x, z, rad) => {
      if (Math.hypot(x - s.x, z - s.z) > s.r - rad) return false;
      if (Math.hypot(x - s.x, z - s.z) < plazaR + rad) return false;
      if (w.riverDist(x, z) < rad + 6) return false;
      for (const q of placed) if (Math.hypot(q.x - x, q.z - z) < q.rad + rad + 1.5) return false;
      return true;
    };
    const roadClear = (x, z, rot, wd, dd) => {
      const f = frame(x, 0, z, rot);
      for (const [lx, lz] of [[-wd / 2, -dd / 2], [wd / 2, -dd / 2], [-wd / 2, dd / 2], [wd / 2, dd / 2], [0, 0], [0, dd / 2], [0, -dd / 2]]) {
        const [px, pz] = f.p(lx, lz);
        if (w.roadDist(px, pz) < 4.2) return false;
      }
      return true;
    };
    const candidate = (wd, dd) => {
      for (let t = 0; t < 60; t++) {
        let x, z, rot;
        if (roadPts.length && r.chance(0.8)) {
          const rp = r.pick(roadPts);
          const dx = rp.next.x - rp.prev.x, dz = rp.next.z - rp.prev.z, l = Math.hypot(dx, dz) || 1;
          const side = r.chance(0.5) ? 1 : -1;
          const nx = (-dz / l) * side, nz = (dx / l) * side;
          const dist = 4.6 + dd / 2 + r.float(0, 3.5);
          x = rp.p.x + nx * dist; z = rp.p.z + nz * dist;
          rot = Math.atan2(-nx, -nz);
        } else {
          const a = r.float(0, Math.PI * 2), rr = r.float(plazaR + 8, s.r * 0.92);
          x = s.x + Math.cos(a) * rr; z = s.z + Math.sin(a) * rr;
          rot = Math.atan2(s.x - x, s.z - z) + r.float(-0.3, 0.3);
        }
        const rad = Math.hypot(wd, dd) / 2;
        if (!fits(x, z, rad) || !roadClear(x, z, rot, wd + 0.6, dd + 0.6)) continue;
        if (w.slope(x, z) > 0.35) continue;
        placed.push({ x, z, rad });
        return { x, z, rot };
      }
      return null;
    };

    // landmark buildings first
    if (s.type === 'town' || s.type === 'port' || s.type === 'village') {
      const c = candidate(12, 23);
      if (c) this.chapel(b, c.x, c.z, c.rot);
      const t = candidate(14, 10);
      if (t) {
        const hs = this.house(b, t.x, t.z, t.rot, { w: 13, d: 9.5, style: 'timber2', floors: 2, roof: 'shingles', lantern: true });
        const f = frame(t.x, 0, t.z, t.rot);
        const [sx, sz] = f.p(2.2, hs.d / 2 + 0.9);
        b.box('planks', sx, hs.y0 + 3.3, sz, 1.2, 0.8, 0.08, t.rot, 0xc0a060); // tavern sign
        b.interact.push({ x: sx, y: hs.y0 + 1.5, z: sz, r: 4, kind: 'read', prompt: 'Read sign', text: `${s.type === 'port' ? 'The Salty Gull' : s.type === 'town' ? 'The Prancing Stag' : 'The Hearth & Horn'} — Tavern. (Closed for now — innkeepers arrive in a later update.)` });
      }
      const sm = candidate(10, 9);
      if (sm) {
        this.house(b, sm.x, sm.z, sm.rot, { w: 8, d: 6.5, style: 'stone', floors: 1 });
        const f = frame(sm.x, 0, sm.z, sm.rot);
        const [fx, fz] = f.p(5.4, 0);
        const fy = this.h(fx, fz);
        for (const [lx, lz] of [[3.8, -2.5], [7.0, -2.5], [3.8, 2.5], [7.0, 2.5]]) { const [px, pz] = f.p(lx, lz); b.box('planks', px, fy, pz, 0.25, 3.2, 0.25, sm.rot, 0x5a4030); }
        b.gable('shingles', 'planks', fx, fy + 3.2, fz, 3.6, 5.6, 1.2, sm.rot + Math.PI / 2, 0.2);
        b.box('stone', fx, fy, fz, 1.6, 1.0, 1.6, sm.rot, 0x999999);
        b.box('fire', fx, fy + 1.0, fz, 0.9, 0.12, 0.9, sm.rot);
        const [ax, az] = f.p(5.4, 1.6);
        b.box('iron', ax, fy, az, 0.5, 0.75, 0.9, sm.rot);
        b.light(fx, fy + 1.4, fz, 0xff7020, 1.4, 12, true);
        b.solid(fx, fz, 1.8, 1.8, sm.rot, fy - 1, fy + 1.0);
      }
    }
    // houses
    for (let i = 0; i < s.houses; i++) {
      const wd = r.float(6.5, 10.5), dd = r.float(5.2, 7.5);
      const c = candidate(wd + 0.8, dd + 0.8);
      if (!c) continue;
      this.house(b, c.x, c.z, c.rot, { w: wd, d: dd });
      // yard clutter
      const f = frame(c.x, 0, c.z, c.rot);
      if (r.chance(0.5)) { const [bx, bz] = f.p(wd / 2 + 0.9, dd / 2 - 0.5); this.barrel(b, bx, bz); }
      if (r.chance(0.3)) { const [bx, bz] = f.p(-wd / 2 - 0.9, -dd / 2 + 0.6); this.crate(b, bx, bz, c.rot); }
      if (r.chance(0.25)) {
        const [wx, wz] = f.p(-wd / 2 - 0.8, 0.5);
        const y = this.h(wx, wz);
        for (let k = 0; k < 3; k++) { const g = b.cyl('bark', 0, 0, 0, 0.16, 0.16, 1.8, 6, 0, 0xbbaa99); g.rotateZ(Math.PI / 2); g.rotateY(c.rot + Math.PI / 2); g.translate(wx, y + 0.16 + k * 0.28, wz); }
      }
    }
    // plaza: well, market stalls, lanterns
    const wellA = r.float(0, Math.PI * 2);
    let wx = s.x + Math.cos(wellA) * plazaR * 0.55, wz = s.z + Math.sin(wellA) * plazaR * 0.55;
    for (let t = 0; t < 12 && w.roadDist(wx, wz) < 5; t++) { const a = r.float(0, 6.28); wx = s.x + Math.cos(a) * plazaR * 0.6; wz = s.z + Math.sin(a) * plazaR * 0.6; }
    this.well(b, wx, wz);
    if (s.type === 'town' || s.type === 'port') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + r.float(-0.2, 0.2), rr = plazaR * r.float(0.65, 0.95);
        const x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr;
        if (w.roadDist(x, z) < 5 || Math.hypot(x - wx, z - wz) < 5) continue;
        this.stall(b, x, z, Math.atan2(s.x - x, s.z - z));
      }
    }
    let lampCount = 0;
    for (let i = 0; i < roadPts.length; i += 7) {
      const rp = roadPts[i];
      const dx = rp.next.x - rp.prev.x, dz = rp.next.z - rp.prev.z, l = Math.hypot(dx, dz) || 1;
      const side = i % 2 ? 1 : -1;
      const x = rp.p.x + (-dz / l) * 4.2 * side, z = rp.p.z + (dx / l) * 4.2 * side;
      if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < q.rad + 0.5)) continue;
      if (w.riverDist(x, z) < 3) continue;
      this.lanternPost(b, x, z);
      if (++lampCount > (s.type === 'hamlet' ? 3 : 18)) break;
    }
    if (s.windmill) {
      for (let t = 0; t < 40; t++) {
        const a = r.float(0, Math.PI * 2), rr = s.r * r.float(0.95, 1.4);
        const x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr;
        if (w.roadDist(x, z) < 10 || w.riverDist(x, z) < 10 || w.slope(x, z) > 0.2) continue;
        if (w.fields.some((f) => Math.hypot(f.x - x, f.z - z) < Math.max(f.w, f.l) * 0.6 + 4)) continue;
        this.windmill(b, x, z, Math.atan2(s.x - x, s.z - z));
        break;
      }
    }
    if (w.riverDist(s.x, s.z) < s.r * 0.6) this.townBridge(s);
    if (s.walls) this.townWalls(b, s);
    else if (s.type === 'village' || s.type === 'port') this.palisade(b, s.x, s.z, s.r * 1.02, 3.6, s);
    if (s.type === 'port') this.docks(b, s);
    // a few carts and hay
    for (let i = 0; i < (s.type === 'hamlet' ? 3 : 5); i++) {
      const a = r.float(0, Math.PI * 2), rr = r.float(plazaR, s.r * 0.95);
      const x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr;
      if (!fits(x, z, 2) || w.roadDist(x, z) < 5) continue;
      placed.push({ x, z, rad: 2 });
      if (r.chance(0.5)) this.cart(b, x, z, r.float(0, 6)); else this.hay(b, x, z);
    }
    this.finish(b, s.name, s.x, s.z, true);
  }

  // a bridge across the river where it runs through a settlement
  townBridge(s) {
    const w = this.world;
    const pts = w.river.points;
    let bi = 0, bd = Infinity;
    pts.forEach((p, i) => { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; bi = i; } });
    const p = pts[bi], a = pts[Math.max(0, bi - 2)], c = pts[Math.min(pts.length - 1, bi + 2)];
    const dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    const deck = p.level + 2.6;
    const reach = (sign) => {
      for (let t = p.w; t < p.w + 30; t += 1) if (w.height(p.x + nx * t * sign, p.z + nz * t * sign) >= deck - 0.3) return t;
      return p.w + 30;
    };
    const t1 = reach(1), t2 = reach(-1);
    const br = { ax: p.x - nx * t2, az: p.z - nz * t2, bx: p.x + nx * t1, bz: p.z + nz * t1, y: deck, water: p.level };
    br.cx = (br.ax + br.bx) / 2; br.cz = (br.az + br.bz) / 2;
    this.bridge(br);
  }

  townWalls(b, s) {
    const w = this.world;
    const R = s.r * 1.04;
    const n = Math.round((Math.PI * 2 * R) / 16);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = R * (1 + 0.05 * w.n3.noise(Math.cos(a) * 2, Math.sin(a) * 2));
      pts.push({ x: s.x + Math.cos(a) * rr, z: s.z + Math.sin(a) * rr });
    }
    const H = 7.5, T = 2.2;
    const tower = (x, z, r = 3.4, hh = 11.5) => {
      const y = this.h(x, z);
      b.cyl('stone', x, y - 2, z, r, r + 0.3, hh + 2, 14, 0, 0xe6e2da);
      b.cone('slate', x, y + hh, z, r + 0.7, 5, 14, 0xffffff);
      b.post(x, z, r + 0.2, y - 3, y + hh);
    };
    for (let i = 0; i < n; i++) {
      const a = pts[i], c = pts[(i + 1) % n];
      // gate if a road crosses this segment
      let gate = false, water = false;
      for (let k = 0; k <= 6; k++) {
        const x = a.x + (c.x - a.x) * (k / 6), z = a.z + (c.z - a.z) * (k / 6);
        if (w.roadDist(x, z) < 6) gate = true;
        if (w.riverDist(x, z) < 5) water = true;
      }
      const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2;
      const len = Math.hypot(c.x - a.x, c.z - a.z);
      const rot = Math.atan2(c.x - a.x, c.z - a.z) + Math.PI / 2;
      if (water) { tower(a.x, a.z, 3, 9); tower(c.x, c.z, 3, 9); continue; }
      const ya = this.h(a.x, a.z), yc = this.h(c.x, c.z);
      const base = Math.min(ya, yc) - 2.5, top = Math.max(ya, yc) + H;
      if (gate) {
        // gatehouse: two towers and an arch over the road
        b.box('stone', mx, top - 2.2, mz, len + 1, 2.4, T + 1, rot, 0xe6e2da);
        b.box('stone', mx, top + 0.2, mz, len + 1, 1.0, T + 1.2, rot, 0xd6d2ca);
        b.box('iron', mx, top - 3.2, mz, len - 1, 1.0, 0.3, rot);
        tower(a.x, a.z, 3.6, 13);
        tower(c.x, c.z, 3.6, 13);
        // banners
        for (const p of [a, c]) {
          const dx = s.x - p.x, dz = s.z - p.z, l = Math.hypot(dx, dz);
          b.box('cloth', p.x - (dx / l) * 3.9, this.h(p.x, p.z) + 5, p.z - (dz / l) * 3.9, 1.4, 4, 0.06, rot, 0x9a2020);
        }
        b.solid(mx, mz, len + 1, T + 1, rot, top - 2.4, top + 1.2, 'gate');
        continue;
      }
      b.box('stone', mx, base, mz, len + 0.4, top - base, T, rot, 0xe6e2da);
      // crenellations
      const nm = Math.floor(len / 2);
      const f = frame(mx, 0, mz, rot);
      for (let k = 0; k < nm; k++) {
        const lx = -len / 2 + (k + 0.5) * (len / nm);
        for (const side of [-1, 1]) {
          const [px, pz] = f.p(lx, side * (T / 2 - 0.25));
          b.box('stone', px, top, pz, 0.9, 1.0, 0.5, rot, 0xdedad2);
        }
      }
      b.solid(mx, mz, len + 0.4, T, rot, base, top + 1, 'wall');
      if (i % 4 === 0) tower(a.x, a.z);
    }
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
    // march south to find the shore
    let sx = s.x, sz = s.z;
    for (let t = 0; t < 120; t++) { sz += 4; if (w.height(sx, sz) < 0.5) break; }
    for (const off of [-22, 18]) {
      const px = sx + off;
      let start = sz - 12;
      for (let t = 0; t < 30; t++) { if (w.height(px, start) < 1.5) break; start += 2; }
      start -= 6;
      const L = 42;
      const deckY = 2.0;
      b.box('planks', px, deckY - 0.3, start + L / 2, 4, 0.3, L, 0, 0xb0987a);
      b.solid(px, start + L / 2, 4, L, 0, deckY - 0.6, deckY, 'dock');
      for (let k = 0; k <= L; k += 4) for (const s2 of [-1, 1]) {
        b.cyl('bark', px + s2 * 2.1, -6, start + k, 0.22, 0.22, deckY + 6.6, 6, 0, 0x8a7a68);
        b.post(px + s2 * 2.1, start + k, 0.25, -6, deckY + 0.6);
      }
      // moored boat
      const bx = px + (off < 0 ? -5 : 5), bz = start + L * 0.65;
      const boat = new Builder(null);
      boat.box('planks', 0, -0.4, 0, 2.2, 0.9, 6, 0, 0x8a6a4a);
      boat.box('planks', 0, 0.1, 3.2, 1.4, 0.5, 0.8, 0, 0x8a6a4a);
      boat.box('planks', 0, 0.3, 0, 2.0, 0.12, 0.4, 0, 0x6a4a30);
      boat.cyl('bark', 0, 0, -0.5, 0.1, 0.12, 6, 6, 0, 0xa08060);
      const sail = boat.box('cloth', 0, 1.4, -0.5, 0.04, 4, 2.6, 0, 0xe8dcc8);
      const g = boat.build(this.mats, 'boat');
      g.position.set(bx, 0, bz);
      g.children.forEach((m) => { m.matrixAutoUpdate = true; });
      this.group.add(g);
      this.animated.push({ obj: g, type: 'bob', phase: bx * 0.1 });
      // crates and nets on the dock
      this.crate(b, px - 1, start + 6, 0.3);
      this.barrel(b, px + 1.1, start + 9);
    }
  }

  // ======================= castle =======================
  castle(s) {
    const b = new Builder(this.col);
    const w = this.world;
    const y = s.y;
    // gate faces the road
    let rot = 0;
    for (const rd of w.roads) {
      const pts = rd.a === s.id ? rd.points : rd.b === s.id ? [...rd.points].reverse() : null;
      if (!pts) continue;
      const p = pts.find((q) => Math.hypot(q.x - s.x, q.z - s.z) > 45) || pts[pts.length - 1];
      rot = Math.atan2(p.x - s.x, p.z - s.z);
      break;
    }
    const f = frame(s.x, y, s.z, rot);
    const S = 33; // half size
    const WH = 11, T = 2.6;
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
        const base = Math.min(ground(ax + dx * t0, az + dz * t0), ground(ax + dx * t1, az + dz * t1)) - 4;
        b.box('stone', x, base, z, L, y + WH - base, T, lrot, 0xd8d4cc);
        b.solid(x, z, L, T, lrot, base, y + WH + 1, 'castle');
        const nm = Math.floor(L / 2.2);
        const lf = frame(x, 0, z, lrot);
        for (let k = 0; k < nm; k++) {
          const ox = -L / 2 + (k + 0.5) * (L / nm);
          const [px, pz] = lf.p(ox, T / 2 - 0.3);
          b.box('stone', px, y + WH, pz, 1.1, 1.3, 0.6, lrot, 0xd0ccc4);
          const [qx, qz] = lf.p(ox, -T / 2 + 0.3);
          b.box('stone', qx, y + WH, qz, 1.1, 1.3, 0.6, lrot, 0xd0ccc4);
        }
      }
    };
    wall(-S, S, S, S, 7);  // front, with gate
    wall(S, S, S, -S);
    wall(S, -S, -S, -S);
    wall(-S, -S, -S, S);
    const tower = (lx, lz, r, hh) => {
      const [x, z] = f.p(lx, lz);
      const gy = this.h(x, z);
      b.cyl('stone', x, gy - 4, z, r, r + 0.5, y + hh - gy + 4, 16, 0, 0xe0dcd4);
      b.cyl('stone', x, y + hh, z, r + 0.5, r + 0.5, 1.4, 16, 0, 0xd8d4cc);
      b.cone('slate', x, y + hh + 1.4, z, r + 0.9, r * 1.8, 16, 0xffffff);
      for (let k = 0; k < 3; k++) b.box('window', x + Math.cos(k * 2.1) * (r + 0.05), y + hh - 4 - k * 3, z + Math.sin(k * 2.1) * (r + 0.05), 0.5, 1.1, 0.5, k * 2.1);
      b.post(x, z, r + 0.4, gy - 5, y + hh + 2);
      return [x, z];
    };
    for (const [lx, lz] of [[-S, -S], [S, -S], [-S, S], [S, S]]) tower(lx, lz, 4.6, 17);
    // gatehouse
    for (const sx of [-1, 1]) {
      const [x, z] = f.p(sx * 6.5, S);
      const gy = this.h(x, z);
      b.box('stone', x, gy - 4, z, 6, y + 16 - gy + 4, 7, rot, 0xe6e2da);
      b.pyramid('slate', x, y + 16, z, 6, 7, 3.5, rot);
      b.solid(x, z, 6, 7, rot, gy - 5, y + 17, 'gatehouse');
    }
    const [gx, gz] = f.p(0, S);
    b.box('stone', gx, y + 7, gz, 7.4, 9, 7, rot, 0xe6e2da);
    b.box('iron', gx, y + 4.6, gz + 0, 7, 2.4, 0.25, rot);
    b.solid(gx, gz, 7.4, 7, rot, y + 6.8, y + 16, 'gatearch');
    for (const sx of [-1, 1]) { const [bx, bz] = f.p(sx * 6.5, S + 3.6); b.box('cloth', bx, y + 6, bz, 2.2, 7, 0.08, rot, 0x2a3a8a); }
    // keep
    const [kx, kz] = f.p(0, -10);
    const KH = 26;
    b.box('stone', kx, y - 3, kz, 20, KH + 3, 20, rot, 0xf0ece4);
    const kf = frame(kx, 0, kz, rot);
    for (const [lx, lz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) {
      const [tx, tz] = kf.p(lx, lz);
      b.cyl('stone', tx, y, tz, 2.4, 2.4, KH + 5, 12, 0, 0xe8e4dc);
      b.cone('slate', tx, y + KH + 5, tz, 2.9, 6, 12, 0xffffff);
    }
    for (let k = 0; k < 8; k++) for (const side of [-1, 1]) {
      const [px, pz] = kf.p(-8 + k * 2.3, side * 9.7); b.box('stone', px, y + KH, pz, 1.1, 1.4, 0.6, rot, 0xe0dcd4);
      const [qx, qz] = kf.p(side * 9.7, -8 + k * 2.3); b.box('stone', qx, y + KH, qz, 0.6, 1.4, 1.1, rot, 0xe0dcd4);
    }
    for (let fl = 0; fl < 4; fl++) for (let k = -1; k <= 1; k++) for (const side of [-1, 1]) {
      const [wx, wz] = kf.p(k * 5, side * 10.05); b.box('window', wx, y + 4 + fl * 5.5, wz, 0.9, 1.8, 0.12, rot);
      const [vx, vz] = kf.p(side * 10.05, k * 5); b.box('window', vx, y + 4 + fl * 5.5, vz, 0.12, 1.8, 0.9, rot);
    }
    const [dx, dz] = kf.p(0, 10.06);
    b.box('planks', dx, y, dz, 2.6, 4, 0.14, rot, 0x6a4a30);
    b.solid(kx, kz, 20, 20, rot, y - 4, y + KH + 2, 'keep');
    // banner pole
    const [bx, bz] = kf.p(0, 0);
    b.box('planks', bx, y + KH, bz, 0.25, 8, 0.25, rot, 0x5a4030);
    const flag = b.box('cloth', bx, y + KH + 6, bz, 0.05, 1.8, 3, rot, 0x8a1a1a);
    flag.translate(0, 0, 0);
    // great hall + stables + well
    const [hx, hz] = f.p(-17, 12);
    const hf = this.house(b, hx, hz, rot + Math.PI / 2, { w: 22, d: 10, style: 'stone', floors: 1, roof: 'slate', lantern: true });
    const [sx2, sz2] = f.p(20, 14);
    this.house(b, sx2, sz2, rot - Math.PI / 2, { w: 14, d: 7, style: 'cottage', roof: 'thatch' });
    const [wx2, wz2] = f.p(10, 4);
    this.well(b, wx2, wz2);
    for (const [lx, lz] of [[-4, 24], [4, 24], [-20, -26], [20, -26]]) { const [x, z] = f.p(lx, lz); this.lanternPost(b, x, z); }
    void hf;
    this.finish(b, s.name, s.x, s.z, true);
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
    // opening towards the nearest road
    let best = 1e9, openA = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.2) {
      const d = this.world.roadDist(site.x + Math.cos(a) * 200, site.z + Math.sin(a) * 200);
      if (d < best) { best = d; openA = a; }
    }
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
    const len = Math.hypot(dx, dz) + 6;
    const rot = Math.atan2(dx, dz);
    const cx = br.cx, cz = br.cz;
    const deck = br.y;
    const W = 6.5;
    const f = frame(cx, deck, cz, rot);
    b.box('stone', cx, deck - 1.4, cz, W, 1.4, len, rot, 0xd8d4cc);
    b.box('planks', cx, deck - 0.02, cz, W - 1.2, 0.04, len, rot, 0x9a8a70);
    b.solid(cx, cz, W, len, rot, deck - 1.5, deck, 'bridge');
    for (const s of [-1, 1]) {
      const [px, pz] = f.p(s * (W / 2 - 0.3), 0);
      b.box('stone', px, deck, pz, 0.6, 1.0, len, rot, 0xd0ccc4);
      b.solid(px, pz, 0.6, len, rot, deck, deck + 1.1, 'parapet');
    }
    // piers and arches
    const nPier = Math.max(1, Math.floor(len / 11));
    for (let k = 0; k <= nPier; k++) {
      const lz = -len / 2 + (k / nPier) * len;
      const [px, pz] = f.p(0, lz);
      b.box('stone', px, br.water - 4, pz, W, deck - 1.4 - br.water + 4, 2.4, rot, 0xc8c4bc);
    }
    for (let k = 0; k < nPier; k++) {
      const lz = -len / 2 + ((k + 0.5) / nPier) * len;
      const span = len / nPier - 2.4;
      const [px, pz] = f.p(0, lz);
      const g = new THREE.CylinderGeometry(span / 2, span / 2, W, 16, 1, true, 0, Math.PI);
      g.rotateZ(Math.PI / 2); g.rotateX(Math.PI / 2);
      b.add('stone', g, px, deck - 1.4 - span / 2 * 0.1, pz, rot + Math.PI / 2, 0xbab6ae);
    }
    for (const s of [-1, 1]) { const [lx, lz] = f.p(s * (W / 2 + 0.1), len / 2 - 1); this.lanternPost(b, lx, lz); }
    this.finish(b, 'bridge', cx, cz, false, 1600);
  }

  signposts() {
    const w = this.world;
    const byId = Object.fromEntries(SETTLEMENTS.map((s) => [s.id, s]));
    const b = new Builder(this.col);
    for (const s of SETTLEMENTS) {
      for (const rd of w.roads) {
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
