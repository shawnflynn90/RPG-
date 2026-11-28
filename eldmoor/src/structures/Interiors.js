// Building interiors. Each house, shop, tavern, chapel, smithy, castle keep and longhall gets a furnished room,
// built the first time you step inside. Rooms live far below the world (like caves) and share their interface:
// floorAt / ceilAt / resolve / interact / lights. Residents who are "at home" appear inside, in bed at night.
import * as THREE from 'three';
import { Builder } from './Builder.js';
import { Collision } from '../world/Collision.js';
import { RNG } from '../core/math.js';
import { ANIM } from '../npc/Humanoid.js';

const ROOM_Y = -2600;

export class Interior {
  constructor(plot, index, mats, kind) {
    this.plot = plot;
    this.kind = kind;
    this.index = index;
    this.mats = mats;
    this.origin = new THREE.Vector3(-2900 + (index % 80) * 72, ROOM_Y, -2900 + Math.floor(index / 80) * 72);
    this.col = new Collision();
    this.lights = []; this.glows = []; this.interact = [];
    this.slots = { sleep: [], sit: [], stand: [], serve: [], pray: [], throne: [], work: [] };
    this.built = false;
    this.isInterior = true;
    const big = kind === 'castle' || kind === 'hall';
    this.W = big ? plot.hallW : kind === 'chapel' ? 9 : (plot.roomW || plot.w);
    this.D = big ? plot.hallD : kind === 'chapel' ? 18 : plot.d;
    this.H = kind === 'castle' ? 8 : kind === 'hall' ? 6.5 : kind === 'chapel' ? 7 : kind === 'tavern' ? 3.6 : 3.0;
    this.doorX = kind === 'chapel' || big ? 0 : (plot.doorX ?? 0);
    this.name = interiorName(plot, kind);
  }

  // world <-> local
  L(lx, lz) { return [this.origin.x + lx, this.origin.z + lz]; }
  floorAt() { return this.origin.y; }
  ceilAt() { return this.origin.y + this.H; }
  resolve(pos, r) { this.col.resolve(pos, r, pos.y, pos.y + 1.8, pos.y + 0.5); }
  get spawn() { const [x, z] = this.L(this.doorX, this.D / 2 - 1.2); return { x, z, y: this.origin.y }; }

  build() {
    if (this.built) return;
    this.built = true;
    const b = new Builder(this.col);
    const rng = new RNG(this.index * 31 + 7);
    const { W, D, H } = this;
    const y = this.origin.y;
    const ox = this.origin.x, oz = this.origin.z;
    const stone = this.kind === 'chapel' || this.kind === 'castle';
    const wallMat = stone ? 'stone' : 'timber';
    const wallTint = stone ? 0xe8e4dc : 0xfff4e4;
    // floor, walls, ceiling
    b.box(stone ? 'stone' : 'planks', ox, y - 0.3, oz, W + 1, 0.3, D + 1, 0, stone ? 0xb0aca4 : 0xb89a78);
    const T = 0.4;
    const dW = 1.4;
    b.box(wallMat, ox, y, oz - D / 2 - T / 2, W + 2 * T, H, T, 0, wallTint);              // back
    b.box(wallMat, ox - W / 2 - T / 2, y, oz, T, H, D, 0, wallTint);                    // left
    b.box(wallMat, ox + W / 2 + T / 2, y, oz, T, H, D, 0, wallTint);                    // right
    const fx = this.doorX;
    const lw = fx + W / 2 - dW / 2, rw = W / 2 - fx - dW / 2;
    if (lw > 0.05) b.box(wallMat, ox - W / 2 + lw / 2, y, oz + D / 2 + T / 2, lw, H, T, 0, wallTint);
    if (rw > 0.05) b.box(wallMat, ox + W / 2 - rw / 2, y, oz + D / 2 + T / 2, rw, H, T, 0, wallTint);
    b.box(wallMat, ox + fx, y + 2.4, oz + D / 2 + T / 2, dW, H - 2.4, T, 0, wallTint);
    b.box('planks', ox + fx, y, oz + D / 2 + T / 2 + 0.05, dW - 0.1, 2.4, 0.1, 0, 0x6a4a2a); // the closed door
    b.box('iron', ox + fx + 0.45, y + 1.0, oz + D / 2 + 0.12, 0.06, 0.12, 0.08, 0);
    b.box(stone ? 'stone' : 'planks', ox, y + H, oz, W + 1, 0.3, D + 1, 0, stone ? 0x9a968e : 0x8a6a4a);
    // colliders for walls
    this.col.addBox(ox, oz - D / 2 - T / 2, W / 2 + T, T / 2, 0, y - 1, y + H, 'wall');
    this.col.addBox(ox - W / 2 - T / 2, oz, T / 2, D / 2 + T, 0, y - 1, y + H, 'wall');
    this.col.addBox(ox + W / 2 + T / 2, oz, T / 2, D / 2 + T, 0, y - 1, y + H, 'wall');
    this.col.addBox(ox, oz + D / 2 + T / 2, W / 2 + T, T / 2, 0, y - 1, y + H, 'wall');
    // ceiling beams
    if (!stone) for (let k = -D / 2 + 1; k < D / 2; k += 1.6) b.box('planks', ox, y + H - 0.25, oz + k, W, 0.22, 0.2, 0, 0x5a3e28);
    // windows: daylight panes in the side walls
    for (const sx of [-1, 1]) for (let k = -D / 2 + 1.8; k < D / 2 - 1.2; k += 3.2) {
      b.box('pane', ox + sx * (W / 2 + 0.01), y + 1.2, oz + k, 0.05, 1.1, 0.8, 0, 0xffffff);
      b.box('planks', ox + sx * (W / 2 + 0.04), y + 1.15, oz + k, 0.06, 1.24, 0.96, 0, 0x4a3424);
    }
    // the way out
    const [ex, ez] = this.L(fx, D / 2 - 0.4);
    this.interact.push({ x: ex, y: y + 1, z: ez, r: 1.9, kind: 'exitcave', prompt: 'Leave' });
    this.furnish(b, rng);
    this.group = b.build(this.mats, 'interior');
    this.group.visible = false;
  }

  // ---------- furniture kit ----------
  bed(b, lx, lz, rot = 0) {
    const [x, z] = this.L(lx, lz), y = this.origin.y;
    b.box('planks', x, y, z, 1.1, 0.45, 2.0, rot, 0x6a4a2a);
    b.box('cloth', x, y + 0.45, z, 1.0, 0.18, 1.9, rot, 0xe8dcc8);
    b.box('cloth', x + Math.sin(rot) * 0.4, y + 0.6, z + Math.cos(rot) * 0.4, 1.0, 0.08, 1.1, rot, this.blanket);
    b.box('cloth', x - Math.sin(rot) * 0.7, y + 0.62, z - Math.cos(rot) * 0.7, 0.7, 0.12, 0.35, rot, 0xf4f0e8);
    b.box('planks', x - Math.sin(rot) * 1.0, y, z - Math.cos(rot) * 1.0, 1.1, 0.95, 0.08, rot, 0x5a3a22);
    b.solid(x, z, 1.1, 2.0, rot, y - 1, y + 0.65, 'bed');
    this.slots.sleep.push({ x: x - Math.sin(rot) * 0.35, z: z - Math.cos(rot) * 0.35, y: y + 0.5, yaw: rot, anim: ANIM.sleep });
  }
  table(b, lx, lz, w = 1.6, d = 0.9, seats = 2) {
    const [x, z] = this.L(lx, lz), y = this.origin.y;
    b.box('planks', x, y + 0.74, z, w, 0.07, d, 0, 0x8a6a48);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('planks', x + a * (w / 2 - 0.08), y, z + c * (d / 2 - 0.08), 0.08, 0.74, 0.08, 0, 0x5a4030);
    b.solid(x, z, w, d, 0, y - 1, y + 0.8, 'table');
    // stools and something on the table
    const per = Math.max(1, Math.floor(seats / 2));
    for (const side of [-1, 1]) for (let k = 0; k < per; k++) {
      const sx = x + (per > 1 ? (k / (per - 1) - 0.5) * (w - 0.5) : 0), sz = z + side * (d / 2 + 0.38);
      b.cyl('planks', sx, y, sz, 0.17, 0.19, 0.45, 8, 0, 0x7a5a3a);
      this.slots.sit.push({ x: sx, z: sz, y: y + 0.02, yaw: side > 0 ? Math.PI : 0, anim: ANIM.sit });
    }
    b.cyl('iron', x + 0.2, y + 0.78, z, 0.07, 0.06, 0.12, 8, 0, 0x8a8a8a);
    b.cyl('planks', x - 0.3, y + 0.78, z + 0.1, 0.12, 0.1, 0.05, 10, 0, 0xc0a080);
  }
  hearth(b, lx, lz, rot) {
    const [x, z] = this.L(lx, lz), y = this.origin.y;
    b.box('stone', x, y, z, 1.8, 1.1, 0.9, rot, 0x9a948c);
    b.box('stone', x, y + 1.1, z, 1.3, this.H - 1.1, 0.7, rot, 0xa8a29a);
    b.box('dark', x + Math.sin(rot) * 0.2, y + 0.1, z + Math.cos(rot) * 0.2, 1.0, 0.7, 0.55, rot);
    b.box('fire', x + Math.sin(rot) * 0.25, y + 0.12, z + Math.cos(rot) * 0.25, 0.7, 0.25, 0.4, rot);
    b.solid(x, z, 1.8, 0.9, rot, y - 1, y + this.H, 'hearth');
    this.lights.push({ x: x + Math.sin(rot) * 0.9, y: y + 0.8, z: z + Math.cos(rot) * 0.9, color: 0xff8a3a, intensity: 1.6, range: 14, flicker: true });
    this.glows.push({ x: x + Math.sin(rot) * 0.3, y: y + 0.4, z: z + Math.cos(rot) * 0.3, s: 1.2 });
  }
  candle(b, lx, lz, h = 0.8) {
    const [x, z] = this.L(lx, lz), y = this.origin.y + h;
    b.cyl('cloth', x, y, z, 0.03, 0.03, 0.16, 6, 0, 0xfff4e0);
    this.lights.push({ x, y: y + 0.3, z, color: 0xffc070, intensity: 0.5, range: 7, flicker: true });
    this.glows.push({ x, y: y + 0.2, z, s: 0.35 });
  }
  shelf(b, lx, lz, rot, w = 1.6) {
    const [x, z] = this.L(lx, lz), y = this.origin.y;
    b.box('planks', x, y, z, w, 1.9, 0.4, rot, 0x6a4a2a);
    for (let k = 0; k < 4; k++) {
      b.box('planks', x, y + 0.3 + k * 0.45, z + Math.cos(rot) * 0.03, w - 0.1, 0.04, 0.36, rot, 0x8a6a48);
      for (let m = 0; m < 3; m++) {
        const ox = (m - 1) * (w / 3.4);
        b.cyl(m % 2 ? 'cloth' : 'planks', x + Math.cos(rot) * ox, y + 0.34 + k * 0.45, z - Math.sin(rot) * ox, 0.08, 0.1, 0.2, 7, 0, [0xa05030, 0x6a8a4a, 0xc8b080, 0x8a6a4a][(k + m) % 4]);
      }
    }
    b.solid(x, z, w, 0.4, rot, y - 1, y + 1.9, 'shelf');
  }
  barrel(b, lx, lz) {
    const [x, z] = this.L(lx, lz), y = this.origin.y;
    b.cyl('planks', x, y, z, 0.38, 0.38, 1.0, 10, 0, 0xa08060);
    b.cyl('iron', x, y + 0.2, z, 0.4, 0.4, 0.06, 10);
    b.cyl('iron', x, y + 0.8, z, 0.4, 0.4, 0.06, 10);
    b.post(x, z, 0.4, y - 1, y + 1);
  }
  rug(b, lx, lz, w, d, tint) { const [x, z] = this.L(lx, lz); b.box('cloth', x, this.origin.y, z, w, 0.02, d, 0, tint); }

  furnish(b, rng) {
    const { W, D } = this;
    this.blanket = rng.pick([0x8a2a2a, 0x2a4a7a, 0x4a6a3a, 0x7a5a2a, 0x6a3a6a]);
    const k = this.kind;
    const sideX = W / 2 - 0.9;
    if (k === 'tavern') {
      // bar counter along the back, kegs behind, tables, hearth
      const [cx, cz] = this.L(-W * 0.15, -D / 2 + 2.0);
      b.box('planks', cx, this.origin.y, cz, W * 0.55, 1.1, 0.6, 0, 0x6a4a2a);
      b.box('planks', cx, this.origin.y + 1.1, cz, W * 0.55 + 0.2, 0.06, 0.8, 0, 0x8a6a48);
      b.solid(cx, cz, W * 0.55, 0.6, 0, this.origin.y - 1, this.origin.y + 1.15, 'bar');
      for (let i = 0; i < 4; i++) {
        const [kx, kz] = this.L(-W * 0.4 + i * 1.0, -D / 2 + 0.6);
        const g = b.cyl('planks', 0, 0, 0, 0.36, 0.36, 0.9, 10, 0, 0x9a7050); g.rotateX(Math.PI / 2); g.translate(kx, this.origin.y + 1.4, kz);
      }
      this.slots.serve.push({ x: cx, z: cz - 0.8, y: this.origin.y, yaw: 0, anim: ANIM.idle }, { x: cx + 1.5, z: cz - 0.8, y: this.origin.y, yaw: 0, anim: ANIM.idle });
      this.slots.serve.push({ x: this.origin.x + 1, z: this.origin.z + 0.5, y: this.origin.y, yaw: 1.2, anim: ANIM.talk });
      this.table(b, -W / 4, 0.3, 2.0, 0.9, 4); this.table(b, W / 4, 0.3, 2.0, 0.9, 4);
      this.table(b, -W / 4, D / 2 - 2.4, 1.6, 0.9, 2); this.table(b, W / 4 + 0.6, -D / 2 + 2.6, 1.6, 0.9, 2);
      this.hearth(b, W / 2 - 0.5, -0.5, -Math.PI / 2);
      for (const [a, c] of [[-W / 4, 0.3], [W / 4, 0.3]]) this.candle(b, a, c, 0.8);
      this.rug(b, 0, 0, W * 0.5, D * 0.4, 0x7a2a2a);
      this.slots.stand.push({ x: this.origin.x - W / 2 + 1.2, z: this.origin.z + 0.5, y: this.origin.y, yaw: 1.5, anim: ANIM.talk });
    } else if (k === 'chapel') {
      for (let r = 0; r < 6; r++) for (const sx of [-1, 1]) {
        const [px, pz] = this.L(sx * 2.1, -D / 2 + 6 + r * 1.6);
        b.box('planks', px, this.origin.y, pz, 3.0, 0.45, 0.45, 0, 0x6a4a2a);
        b.box('planks', px, this.origin.y + 0.45, pz + 0.22, 3.0, 0.5, 0.08, 0, 0x5a3a22);
        b.solid(px, pz, 3.0, 0.5, 0, this.origin.y - 1, this.origin.y + 0.5, 'pew');
        this.slots.sit.push({ x: px + (r % 2 ? 0.6 : -0.6), z: pz - 0.05, y: this.origin.y + 0.02, yaw: Math.PI, anim: ANIM.sit });
      }
      const [ax, az] = this.L(0, -D / 2 + 2.2);
      b.box('stone', ax, this.origin.y, az, 2.4, 1.0, 1.0, 0, 0xe0dcd4);
      b.box('cloth', ax, this.origin.y + 1.0, az, 2.5, 0.03, 1.1, 0, 0xc8b060);
      b.box('gold', ax, this.origin.y + 1.03, az, 0.1, 0.8, 0.1, 0);
      b.box('gold', ax, this.origin.y + 1.5, az, 0.5, 0.08, 0.08, 0);
      b.solid(ax, az, 2.4, 1.0, 0, this.origin.y - 1, this.origin.y + 1.0, 'altar');
      this.slots.pray.push({ x: ax, z: az + 1.2, y: this.origin.y, yaw: Math.PI, anim: ANIM.talk });
      for (const sx of [-1, 1]) { this.candle(b, sx * 1.0, -D / 2 + 2.2, 1.05); this.candle(b, sx * 3.6, -D / 2 + 4.0, 1.2); }
      const [wx, wz] = this.L(0, -D / 2 + 0.05);
      b.box('pane', wx, this.origin.y + 2.6, wz, 1.6, 3.2, 0.05, 0, 0xb0c8ff);
      this.rug(b, 0, 0, 1.4, D - 3, 0x7a1a2a);
    } else if (k === 'castle' || k === 'hall') {
      const throneZ = -D / 2 + 2;
      const [tx, tz] = this.L(0, throneZ);
      b.box('stone', tx, this.origin.y, tz, 4.5, 0.5, 3.0, 0, 0xc8c2b8);
      b.box('planks', tx, this.origin.y + 0.5, tz - 0.3, 1.3, 0.55, 1.0, 0, 0x6a3a1a);
      b.box('planks', tx, this.origin.y + 0.5, tz - 0.8, 1.3, 2.4, 0.15, 0, 0x5a2a12);
      b.box('gold', tx, this.origin.y + 2.9, tz - 0.8, 0.5, 0.25, 0.16, 0);
      b.solid(tx, tz, 4.5, 3.0, 0, this.origin.y - 1, this.origin.y + 0.5, 'dais');
      this.slots.throne.push({ x: tx, z: tz - 0.25, y: this.origin.y + 0.55, yaw: 0, anim: ANIM.sit });
      this.slots.stand.push({ x: tx + 2.4, z: tz + 1.6, y: this.origin.y, yaw: -0.4, anim: ANIM.idle }, { x: tx - 2.4, z: tz + 1.6, y: this.origin.y, yaw: 0.4, anim: ANIM.idle });
      // long tables, banners, pillars, fire
      this.table(b, -W / 4, 1.5, 1.4, D * 0.45, 0); this.table(b, W / 4, 1.5, 1.4, D * 0.45, 0);
      for (const sx of [-1, 1]) for (let r = 0; r < 4; r++) this.slots.sit.push({ x: this.origin.x + sx * (W / 4 - 0.9 * sx), z: this.origin.z + 1.5 - D * 0.18 + r * D * 0.12, y: this.origin.y + 0.02, yaw: -sx * Math.PI / 2, anim: ANIM.sit });
      for (const sx of [-1, 1]) {
        const [bx, bz] = this.L(sx * (W / 2 - 0.05), -D / 2 + 4);
        b.box('cloth', bx, this.origin.y + 2, bz, 0.05, 4, 1.4, 0, this.plot.town?.type === 'port' ? 0x1a3a7a : 0x8a1a1a);
        for (let r = 0; r < 3; r++) { const [px, pz] = this.L(sx * (W / 2 - 1.6), -D / 2 + 4 + r * (D - 6) / 2); b.cyl('stone', px, this.origin.y, pz, 0.45, 0.5, this.H, 12, 0, 0xd8d4cc); b.post(px, pz, 0.5, this.origin.y - 1, this.origin.y + this.H); }
      }
      if (k === 'hall') {
        const [fx2, fz2] = this.L(0, 1.5);
        b.box('stone', fx2, this.origin.y, fz2, 1.6, 0.35, 3.2, 0, 0x8a847c);
        b.box('fire', fx2, this.origin.y + 0.35, fz2, 1.0, 0.2, 2.4, 0);
        b.solid(fx2, fz2, 1.6, 3.2, 0, this.origin.y - 1, this.origin.y + 0.4, 'firepit');
        this.lights.push({ x: fx2, y: this.origin.y + 1.2, z: fz2, color: 0xff8a3a, intensity: 2.2, range: 18, flicker: true });
        this.glows.push({ x: fx2, y: this.origin.y + 0.6, z: fz2, s: 2 });
      } else {
        this.hearth(b, W / 2 - 0.5, 3, -Math.PI / 2);
        for (const [a, c] of [[-2.6, throneZ + 1], [2.6, throneZ + 1]]) {
          const [x, z] = this.L(a, c);
          b.cyl('iron', x, this.origin.y, z, 0.25, 0.15, 1.3, 8);
          b.box('fire', x, this.origin.y + 1.3, z, 0.4, 0.15, 0.4, 0);
          this.lights.push({ x, y: this.origin.y + 1.8, z, color: 0xff9040, intensity: 1.4, range: 14, flicker: true });
          this.glows.push({ x, y: this.origin.y + 1.5, z, s: 0.9 });
        }
      }
      this.rug(b, 0, 0, 2.2, D - 4, 0x6a1a1a);
    } else if (k === 'shop' || k === 'store' || k === 'bakery' || k === 'guild') {
      const [cx, cz] = this.L(0, -D / 2 + 2.3);
      b.box('planks', cx, this.origin.y, cz, W * 0.6, 1.0, 0.7, 0, 0x7a5a3a);
      b.box('planks', cx, this.origin.y + 1.0, cz, W * 0.6 + 0.1, 0.05, 0.8, 0, 0x9a7a58);
      b.solid(cx, cz, W * 0.6, 0.7, 0, this.origin.y - 1, this.origin.y + 1.05, 'counter');
      this.slots.serve.push({ x: cx, z: cz - 0.9, y: this.origin.y, yaw: 0, anim: ANIM.idle });
      this.shelf(b, -W / 4, -D / 2 + 0.35, 0, W * 0.4);
      this.shelf(b, W / 4, -D / 2 + 0.35, 0, W * 0.4);
      this.shelf(b, -sideX + 0.3, 0.8, Math.PI / 2, 2.0);
      this.barrel(b, sideX - 0.2, D / 2 - 1.2); this.barrel(b, sideX - 0.2, D / 2 - 2.1);
      this.candle(b, 0.6, -D / 2 + 2.3, 1.05);
      // the family lives upstairs: a bed in the corner
      this.bed(b, sideX - 0.3, 0.2, Math.PI);
      this.slots.stand.push({ x: this.origin.x, z: this.origin.z + 0.6, y: this.origin.y, yaw: Math.PI, anim: ANIM.idle });
    } else {
      // a home: beds, a table, the hearth, storage
      const beds = Math.max(1, Math.min(3, (this.plot.residents || []).length || 2));
      const space = W - 1.0;
      for (let i = 0; i < beds; i++) this.bed(b, -W / 2 + 0.75 + i * Math.min(1.3, space / beds), -D / 2 + 1.15, 0);
      this.table(b, 0.3, 0.6, 1.5, 0.85, 4);
      this.hearth(b, W / 2 - 0.5, -0.3, -Math.PI / 2);
      this.shelf(b, -W / 2 + 0.3, D / 2 - 1.6, Math.PI / 2, 1.4);
      this.barrel(b, W / 2 - 0.6, D / 2 - 1.0);
      const [chx, chz] = this.L(-W / 2 + 1.2 + Math.min(1.3, space / beds), -D / 2 + 2.4);
      b.box('planks', chx, this.origin.y, chz, 0.9, 0.55, 0.5, 0, 0x7a5030);
      b.solid(chx, chz, 0.9, 0.5, 0, this.origin.y - 1, this.origin.y + 0.55, 'chest');
      this.rug(b, 0.3, 0.6, 2.4, 1.8, rng.pick([0x7a3a2a, 0x3a4a6a, 0x6a5a3a]));
      this.candle(b, 0.0, 0.6, 0.8);
      this.slots.stand.push({ x: this.origin.x + W / 2 - 1.6, z: this.origin.z + 0.6, y: this.origin.y, yaw: -1.5, anim: ANIM.work });
      if (this.kind === 'smithy') { this.barrel(b, -W / 2 + 0.6, 0.6); }
      if (this.kind === 'stables') for (let i = 0; i < 3; i++) { const [hx, hz] = this.L(-W / 2 + 1.5 + i * 2.5, D / 2 - 1.5); b.cyl('straw', hx, this.origin.y, hz, 0.7, 0.8, 1.0, 10, 0, 0xe0c890); }
    }
  }

  // place residents at furniture according to what they are doing
  placeOccupants(npcs) {
    const used = new Map();
    const take = (role) => {
      const list = this.slots[role]?.length ? this.slots[role] : this.slots.stand.length ? this.slots.stand : this.slots.sit;
      const i = used.get(list) || 0;
      used.set(list, i + 1);
      return list[i % Math.max(1, list.length)] || { x: this.origin.x, z: this.origin.z, y: this.origin.y, yaw: 0, anim: ANIM.idle };
    };
    for (const n of npcs) {
      let role = n.indoorRole || 'sit';
      if (role === 'throne' && !this.slots.throne.length) role = 'stand';
      const s = take(role === 'cower' ? 'stand' : role);
      n.ix = s.x; n.iz = s.z; n.iy = s.y; n.iyaw = s.yaw; n.ianim = role === 'cower' ? ANIM.cower : s.anim;
      if (!n.alive) n.ianim = ANIM.dead;
    }
  }
}

export function interiorKind(plot) {
  if (plot.kind === 'castle' || plot.kind === 'hall') return plot.kind;
  return plot.kind || 'house';
}

function interiorName(plot, kind) {
  const s = plot.town;
  if (kind === 'castle' || kind === 'hall') return plot.name;
  if (kind === 'tavern') return s?.type === 'port' ? 'The Salty Gull' : s?.type === 'town' ? 'The Prancing Stag' : `The ${s?.name ?? ''} Arms`;
  if (kind === 'chapel') return `Chapel of ${s?.name ?? ''}`;
  if (kind === 'smithy') return `${s?.name ?? ''} Smithy`;
  const owner = plot.residents?.find((n) => n.age !== 'child');
  const shopNames = { store: 'General Goods', bakery: 'Bakery', guild: 'Guildhall', shop: 'Shop', stables: 'Stables' };
  if (shopNames[kind]) return owner ? `${owner.last}'s ${shopNames[kind]}` : shopNames[kind];
  return owner ? `${owner.first} ${owner.last}'s House` : 'Empty House';
}

// manages all interiors and their doors
export class Interiors {
  constructor(world, mats) {
    this.world = world;
    this.mats = mats;
    this.rooms = new Map();
    this.count = 0;
    this.doors = [];
    for (const l of world.locations) {
      const s = l.ref;
      if (!s || !s.plan) continue;
      for (const p of s.plan.plots) if (p.door) this.doors.push(this.doorFor(p));
      const k = s.plan.keep;
      if (k && k.door) { k.kind2 = k.kind; this.doors.push(this.doorFor(k, k.kind)); }
    }
  }

  doorFor(plot, forceKind) {
    const kind = forceKind || interiorKind(plot);
    return { x: plot.door.x, y: (plot.door.y ?? 0) + 1, z: plot.door.z, r: 2.4, kind: 'enter', plot, roomKind: kind, prompt: () => `Enter ${this.room(plot, kind, true)}` };
  }

  room(plot, kind, nameOnly) {
    let r = this.rooms.get(plot.id);
    if (!r) { r = new Interior(plot, this.count++, this.mats, kind); this.rooms.set(plot.id, r); }
    return nameOnly ? r.name : r;
  }
}
