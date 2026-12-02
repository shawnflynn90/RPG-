// Caves, mines and barrows. Each has a mouth somewhere out in the hills (a ring of boulders, a timbered adit,
// a stone doorway in a grassy mound) and, far below, a string of rooms and passages that is only built while
// you're inside it. Down there it's dark: torches on the walls, your own torch, and whatever is waiting.
// Rooms hold foes, ore veins, herbs that only grow underground, books, coffins and chests; at the bottom,
// sometimes, something bigger.
import * as THREE from 'three';
import { Geo } from '../core/Geo.js';
import { RNG } from '../core/math.js';
import { DUNGEONS } from './Lore.js';
import { HALF, SCALE } from './World.js';
import { FOE_SETS } from '../npc/Foes.js';

const S = 20;          // distance between room centres
const HALL = 1.6;      // half the width of a passage
const STYLE = {
  cave: { wall: [0.34, 0.31, 0.28], wall2: [0.27, 0.25, 0.23], floor: [0.3, 0.27, 0.24], ceil: [0.2, 0.19, 0.17], H: 5.2 },
  mine: { wall: [0.38, 0.33, 0.27], wall2: [0.31, 0.27, 0.22], floor: [0.33, 0.28, 0.22], ceil: [0.24, 0.21, 0.17], H: 4.4 },
  crypt: { wall: [0.5, 0.49, 0.45], wall2: [0.41, 0.4, 0.38], floor: [0.37, 0.36, 0.34], ceil: [0.3, 0.3, 0.29], H: 5.6 },
};
// where each place's mouth can be
const WHERE = {
  deepholt: 'mountain', barrow: 'peak', webs: 'hills', greyfell: 'hills', smugglers: 'shore', trollden: 'hills',
  silverdeep: 'mountain', echoes: 'hills', monkscrypt: 'plain', wolfcave: 'forest', drowned: 'shore', redcap: 'hills',
};
const BOOKS_IN = {
  deepholt: ['lostminer', 'wailing'], barrow: ['longwinter', 'barrowfolk'], monkscrypt: ['kindling', 'almanac'], greyfell: ['barrowfolk'],
  smugglers: ['thief', 'redhand'], silverdeep: ['smithsecret'], webs: ['tracks'], echoes: ['stones'], trollden: ['fishing'], wolfcave: ['tracks'],
};
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

export class Dungeons {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.state = {};
    this.current = null;
    this.lights = [];
    this.place();
  }

  // ---------- the mouths, out in the world ----------
  place() {
    DUNGEONS.forEach((def, idx) => { if (!def.late) this.placeOne(def, idx); });
  }

  // the later dungeons, once everything else in the valley has its place
  placeLate() {
    DUNGEONS.forEach((def, idx) => { if (def.late) this.placeOne(def, idx, true); });
  }

  placeOne(def, idx, late) {
    const g = this.game, w = g.world;
    const cap = w.towns[0];
    const camps = g.bandits?.camps || [];
    {
      const rng = new RNG(hash(def.id) + w.seed * 7);
      const kind = WHERE[def.id] || 'hills';
      let best = null;
      for (let k = 0; k < 2500 && !best; k++) {
        const x = rng.float(-(SCALE === 1 ? 3600 : HALF * 0.88), (SCALE === 1 ? 3600 : HALF * 0.88)), z = rng.float(-(SCALE === 1 ? 3600 : HALF * 0.88), (SCALE === 1 ? 3600 : HALF * 0.88));
        const h = w.height(x, z), sl = w.slope(x, z);
        const ok = {
          mountain: h > 85 && h < 200 && sl > 0.3 && sl < 1.2,
          peak: h > 150 && h < 240 && sl > 0.25 && sl < 1.2,
          hills: h > 22 && h < 140 && sl > 0.22 && sl < 0.9,
          shore: h > 4 && h < 22 && sl > 0.12 && sl < 0.8,
          plain: h > 12 && h < 120 && sl < 0.25,
          forest: h > 18 && h < 150 && sl < 0.8 && w.forestMask(x, z) > 0.5,
        }[kind];
        if (!ok) continue;
        const near = w.nearestTown(x, z).d;
        if (near < 480 * SCALE) continue;
        if (def.id === 'deepholt' && (Math.hypot(x - cap.x, z - cap.z) < 800 * SCALE || Math.hypot(x - cap.x, z - cap.z) > 2200 * SCALE)) continue;
        if (def.id === 'barrow' && Math.hypot(x - cap.x, z - cap.z) < 1800 * SCALE) continue;
        const rd = w.roadInfo(x, z);
        if (rd && rd.d < 60) continue;
        if (camps.some((c) => Math.hypot(c.x - x, c.z - z) < 300 * SCALE)) continue;
        if (this.list.some((d) => Math.hypot(d.x - x, d.z - z) < 520 * SCALE)) continue;
        if (late && (g.places?.list || []).some((p) => Math.hypot(p.x - x, p.z - z) < 140 * SCALE)) continue;
        best = { x, z, h };
      }
      if (!best) { // nowhere perfect: anywhere open will do
        for (let k = 0; k < 2000 && !best; k++) {
          const x = rng.float(-(SCALE === 1 ? 3400 : HALF * 0.83), SCALE === 1 ? 3400 : HALF * 0.83), z = rng.float(-(SCALE === 1 ? 3400 : HALF * 0.83), SCALE === 1 ? 3400 : HALF * 0.83), h = w.height(x, z);
          if (h > 10 && w.nearestTown(x, z).d > 450 * SCALE && !this.list.some((d) => Math.hypot(d.x - x, d.z - z) < 400 * SCALE)) best = { x, z, h };
        }
      }
      if (!best) return;
      // the mouth faces downhill
      const e = 3, gx = w.height(best.x + e, best.z) - w.height(best.x - e, best.z), gz = w.height(best.x, best.z + e) - w.height(best.x, best.z - e);
      let fx = -gx, fz = -gz; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      if (Math.hypot(gx, gz) < 0.05) { fx = 0; fz = 1; }
      const d = { ...def, idx, x: best.x, z: best.z, y: best.h, fx, fz, Y: -420 - idx * 30 };
      d.front = { x: d.x + fx * 4.5, z: d.z + fz * 4.5 };
      (w.clearings = w.clearings || []).push({ x: d.x + fx * 2, z: d.z + fz * 2, r: 9 });
      this.list.push(d);
      this.buildMouth(d);
    }
  }

  buildMouth(d) {
    const g = this.game, w = g.world, col = g.collision;
    const geo = new Geo(hash(d.id));
    const rx = d.fz, rz = -d.fx; // to the right, looking out of the mouth
    const P = (a, b) => ({ x: d.x + rx * a + d.fx * b, z: d.z + rz * a + d.fz * b });
    const ry = Math.atan2(d.fx, d.fz);
    const at = (a, b, up = 0) => { const p = P(a, b); return { x: p.x, z: p.z, y: w.height(p.x, p.z) + up }; };
    const base = d.y;
    const put = (fn, a, b, up, o) => { const p = at(a, b, up); fn({ ...o, x: p.x, y: p.y, z: p.z }); };
    // a dark doorway everyone can see from a distance
    const dark = (wd, ht) => { const p = at(0, -0.6); geo.box(wd, ht, 0.5, { x: p.x, y: base + ht / 2 - 0.2, z: p.z, ry, color: [0.02, 0.02, 0.02], vary: 0 }); };
    if (d.kind === 'cave') {
      geo.dodec(7, { ...at(0, -6, 1), sy: 0.6, color: [0.38, 0.35, 0.31], jitter: 0.5 }); // the hill it opens into
      for (let k = 0; k < 9; k++) {
        const a = -2.6 + (k / 8) * 5.2;
        const up = k === 0 || k === 8 ? 1 : Math.sin((k / 8) * Math.PI) * 3.4 + 0.6;
        put((o) => geo.dodec(1.1 + (k % 3) * 0.35, { ...o, color: [0.42 - (k % 2) * 0.05, 0.38, 0.34], jitter: 0.2 }), a, -0.3, up, {});
      }
      dark(3.4, 3.4);
      if (d.id === 'webs') for (let k = 0; k < 6; k++) put((o) => geo.box(3.4, 0.03, 0.03, { ...o, rz: (k - 2.5) * 0.4, ry, color: [0.9, 0.9, 0.88] }), 0, 0.1, 1.8 + (k % 3) * 0.4, {});
    } else if (d.kind === 'mine') {
      geo.dodec(7, { ...at(0, -6, 1), sy: 0.6, color: [0.4, 0.36, 0.3], jitter: 0.5 });
      for (const s of [-1, 1]) {
        put((o) => geo.box(0.32, 4.2, 0.32, { ...o, ry, color: [0.42, 0.3, 0.18] }), s * 1.9, 0, 2.1, {});
        put((o) => geo.box(0.2, 2.2, 0.2, { ...o, ry, rz: s * 0.7, color: [0.4, 0.29, 0.17] }), s * 1.3, 0.05, 3.2, {});
        for (let k = 0; k < 4; k++) put((o) => geo.dodec(0.9, { ...o, color: [0.4, 0.36, 0.3] }), s * (2.8 + k * 0.6), -0.6 - k * 0.3, 0.5 + k * 0.4, {});
      }
      put((o) => geo.box(4.6, 0.36, 0.36, { ...o, ry, color: [0.42, 0.3, 0.18] }), 0, 0, 4.2, {});
      put((o) => geo.box(1.6, 0.5, 0.08, { ...o, ry, color: [0.5, 0.38, 0.22] }), 0, 0.25, 4.75, {});
      dark(3.4, 3.9);
      // rails running out of the adit
      for (const s of [-0.5, 0.5]) for (let k = 0; k < 4; k++) put((o) => geo.box(0.08, 0.08, 2, { ...o, ry, color: [0.35, 0.33, 0.32] }), s, 1 + k * 2, 0.08, {});
      for (let k = 0; k < 8; k++) put((o) => geo.box(1.4, 0.1, 0.22, { ...o, ry, color: [0.38, 0.28, 0.17] }), 0, 0.5 + k, 0.03, {});
    } else {
      // a grassy barrow mound with a stone doorway
      const big = d.id === 'barrow' ? 1.5 : 1;
      geo.sphere(8 * big, { ...at(0, -7 * big, -1.5), sy: 0.45, color: [0.33, 0.42, 0.22], vary: 0.05 });
      for (const s of [-1, 1]) put((o) => geo.box(0.9, 3.8, 0.9, { ...o, ry, color: [0.55, 0.54, 0.5] }), s * 1.9, 0, 1.9, {});
      put((o) => geo.box(5, 0.9, 1.3, { ...o, ry, color: [0.5, 0.49, 0.46] }), 0, 0, 4.1, {});
      dark(2.9, 3.5);
      const n = d.id === 'barrow' ? 9 : 5;
      for (let k = 0; k < n; k++) {
        const a = (k / (n - 1) - 0.5) * 2.6;
        put((o) => geo.box(0.7, 2.4 + (k % 2) * 0.8, 0.5, { ...o, ry: ry + a, color: [0.52, 0.51, 0.48] }), Math.sin(a) * 9 * big, Math.cos(a) * 3 - 2, 1.1, {});
      }
    }
    const mesh = new THREE.Mesh(geo.build(), g.mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.scene.add(mesh);
    d.mouth = mesh;
    // you can't walk into the rock around the mouth
    for (const s of [-1, 1]) { const p = P(s * 2.6, -0.4); col.addCircle(p.x, p.z, 1.1, base - 2, base + 6, 'dungeon'); }
    const back = P(0, -1.2); col.addBox(back.x, back.z, 1.8, 0.6, ry, base - 2, base + 6, 'dungeon');
  }

  // ---------- underground: the plan ----------
  plan(d) {
    const rng = new RNG(hash(d.id) * 3 + 1);
    const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const cells = new Map();
    const key = (i, j) => `${i},${j}`;
    const rooms = [];
    const add = (i, j, depth, main) => { const r = { i, j, depth, main, kind: 'room' }; cells.set(key(i, j), rooms.length); rooms.push(r); return rooms.length - 1; };
    const edges = [];
    add(0, 0, 0, true);
    let ci = 0, cj = 0, last = 0, dir = rng.int(0, 3);
    for (let s = 1; s < d.size; s++) {
      const opts = [dir, (dir + 1) % 4, (dir + 3) % 4].filter((k) => !cells.has(key(ci + DIR[k][0], cj + DIR[k][1])));
      if (!opts.length) break;
      dir = rng.next() < 0.55 && opts.includes(dir) ? dir : opts[rng.int(0, opts.length - 1)];
      ci += DIR[dir][0]; cj += DIR[dir][1];
      const r = add(ci, cj, s, true);
      edges.push([last, r]); last = r;
    }
    const mainLast = last;
    // side rooms off the main way: dead ends, often with something worth finding
    const nb = 2 + rng.int(0, 2);
    for (let b = 0; b < nb; b++) {
      const from = 1 + rng.int(0, Math.max(0, rooms.filter((r) => r.main).length - 3));
      let p = from;
      for (let s = 0; s < 1 + rng.int(0, 1); s++) {
        const r0 = rooms[p];
        const opts = [0, 1, 2, 3].filter((k) => !cells.has(key(r0.i + DIR[k][0], r0.j + DIR[k][1])));
        if (!opts.length) break;
        const k = opts[rng.int(0, opts.length - 1)];
        const r = add(r0.i + DIR[k][0], r0.j + DIR[k][1], r0.depth + 1, false);
        edges.push([p, r]); p = r;
      }
      if (p !== from) rooms[p].loot = true;
    }
    rooms[mainLast].boss = !!d.boss;
    rooms[mainLast].loot = true;
    if (d.miniboss) { const m = rooms.filter((r) => r.main)[Math.max(1, rooms.filter((r) => r.main).length - 2)]; if (m) m.mini = true; }
    // sizes and places
    const ox = d.x, oz = d.z;
    for (const r of rooms) {
      const big = r.boss ? 7.5 : r.mini ? 6.5 : 4 + rng.float(0, 2.4);
      r.hx = r.depth === 0 ? 4.5 : big; r.hz = r.depth === 0 ? 4.5 : r.boss || r.mini ? big : 4 + rng.float(0, 2.4);
      r.x = ox + r.i * S; r.z = oz + r.j * S;
    }
    // passages between neighbouring rooms
    const nodes = [...rooms];
    const adj = nodes.map(() => []);
    for (const [a, b] of edges) {
      const A = rooms[a], B = rooms[b];
      const ax = Math.sign(B.i - A.i), az = Math.sign(B.j - A.j);
      const sa = ax ? A.hx : A.hz, sb = ax ? B.hx : B.hz;
      const len = S - sa - sb;
      const cx = A.x + ax * (sa + len / 2), cz = A.z + az * (sa + len / 2);
      const h = { kind: 'hall', x: cx, z: cz, hx: ax ? len / 2 : HALL, hz: az ? len / 2 : HALL, ax, az, a, b };
      const hi = nodes.length; nodes.push(h); adj.push([]);
      adj[a].push(hi); adj[hi].push(a, b); adj[b].push(hi);
      (A.doors = A.doors || []).push([ax, az]); (B.doors = B.doors || []).push([-ax, -az]);
    }
    // the way from any room to any other
    const next = nodes.map(() => new Int16Array(nodes.length).fill(-1));
    for (let s = 0; s < nodes.length; s++) {
      const prev = new Int16Array(nodes.length).fill(-1), q = [s]; prev[s] = s;
      while (q.length) { const u = q.shift(); for (const v of adj[u]) if (prev[v] < 0) { prev[v] = u; q.push(v); } }
      for (let t = 0; t < nodes.length; t++) { if (t === s || prev[t] < 0) continue; let v = t; while (prev[v] !== s) v = prev[v]; next[s][t] = v; }
    }
    return { rooms, nodes, adj, next };
  }

  // ---------- underground: building it ----------
  build(d) {
    const g = this.game, col = g.collision;
    const P = this.plan(d);
    const st = STYLE[d.kind];
    const Y = d.Y, H = st.H;
    const rng = new RNG(hash(d.id) + 99);
    const geo = new Geo(hash(d.id) + 5);
    const tags = [];
    const box = (x, z, hx, hz, y0, y1, extra = {}) => { const c = col.addBox(x, z, hx, hz, 0, y0, y1, 'dungeon'); Object.assign(c, extra); tags.push(c); };
    const circle = (x, z, r) => { tags.push(col.addCircle(x, z, r, Y - 1, Y + H, 'dungeon')); };
    const sconces = [];
    const wallBox = (x, z, hx, hz) => {
      geo.box(hx * 2, H, hz * 2, { x, y: Y + H / 2, z, color: st.wall, vary: 0.06 });
      box(x, z, hx, hz, Y - 0.5, Y + H + 0.5);
      if (d.kind === 'cave') { // jagged rock faces
        const n = Math.max(1, Math.round(Math.max(hx, hz) * 2 / 1.6));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n - 0.5;
          const px = x + (hx > hz ? t * hx * 2 : 0), pz = z + (hz > hx ? t * hz * 2 : 0);
          geo.dodec(0.7 + rng.float(0, 0.7), { x: px, y: Y + rng.float(0.5, H - 0.5), z: pz, color: rng.next() < 0.5 ? st.wall : st.wall2, jitter: 0.15 });
        }
      } else if (d.kind === 'crypt') { // courses of dressed stone
        for (let yy = 0.5; yy < H; yy += 0.7) geo.box(hx * 2 + 0.04, 0.06, hz * 2 + 0.04, { x, y: Y + yy, z, color: st.wall2, vary: 0 });
      }
    };
    for (const n of P.nodes) {
      // floor and ceiling
      geo.box(n.hx * 2, 0.5, n.hz * 2, { x: n.x, y: Y - 0.25, z: n.z, color: st.floor, vary: 0.05 });
      box(n.x, n.z, n.hx, n.hz, Y - 0.6, Y);
      geo.box(n.hx * 2 + 1.6, 0.6, n.hz * 2 + 1.6, { x: n.x, y: Y + H + 0.3, z: n.z, color: st.ceil, vary: 0.05 });
      box(n.x, n.z, n.hx + 0.8, n.hz + 0.8, Y + H, Y + H + 0.6, { noStand: true });
      if (n.kind === 'hall') {
        // side walls along the passage
        if (n.ax) { wallBox(n.x, n.z - HALL - 0.4, n.hx, 0.4); wallBox(n.x, n.z + HALL + 0.4, n.hx, 0.4); }
        else { wallBox(n.x - HALL - 0.4, n.z, 0.4, n.hz); wallBox(n.x + HALL + 0.4, n.z, 0.4, n.hz); }
        if (d.kind === 'mine') { // timbering and rails
          const L = Math.max(n.hx, n.hz) * 2, along = n.ax ? [1, 0] : [0, 1], side = n.ax ? [0, 1] : [1, 0];
          for (let t = -L / 2 + 1; t < L / 2; t += 3) {
            for (const s of [-1, 1]) geo.box(0.22, H, 0.22, { x: n.x + along[0] * t + side[0] * s * (HALL - 0.15), y: Y + H / 2, z: n.z + along[1] * t + side[1] * s * (HALL - 0.15), color: [0.4, 0.29, 0.17] });
            geo.box(side[0] ? 3.4 : 0.24, 0.24, side[1] ? 3.4 : 0.24, { x: n.x + along[0] * t, y: Y + H - 0.2, z: n.z + along[1] * t, color: [0.4, 0.29, 0.17] });
          }
          for (const s of [-0.5, 0.5]) geo.box(n.ax ? L : 0.07, 0.07, n.ax ? 0.07 : L, { x: n.x + side[0] * s, y: Y + 0.04, z: n.z + side[1] * s, color: [0.35, 0.33, 0.32] });
        }
        continue;
      }
      // a room: four walls, each with a gap where a passage leaves
      const doors = n.doors || [];
      for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const has = doors.some(([a, b]) => a === sx && b === sz);
        const L = sx ? n.hz : n.hx; // half length of this wall
        const wx = n.x + sx * (n.hx + 0.4), wz = n.z + sz * (n.hz + 0.4);
        const segs = has ? [[-L - 0.8, -HALL], [HALL, L + 0.8]] : [[-L - 0.8, L + 0.8]];
        for (const [a, b] of segs) {
          const c = (a + b) / 2, h = (b - a) / 2;
          if (sx) wallBox(wx, n.z + c, 0.4, h); else wallBox(n.x + c, wz, h, 0.4);
        }
        // a torch on this wall
        if (!has || L > 4) {
          const t = has ? (L + HALL) / 2 * (rng.next() < 0.5 ? 1 : -1) : 0;
          const tx = sx ? wx - sx * 0.45 : n.x + t, tz = sz ? wz - sz * 0.45 : n.z + t;
          if (n.depth === 0 || rng.next() < 0.7) {
            geo.box(0.08, 0.5, 0.08, { x: tx, y: Y + 2.3, z: tz, rx: sz * 0.4, rz: -sx * 0.4, color: [0.3, 0.22, 0.14] });
            geo.box(0.16, 0.22, 0.16, { x: tx - sx * 0.12, y: Y + 2.62, z: tz - sz * 0.12, color: [1.0, 0.6, 0.15], vary: 0 });
            sconces.push({ x: tx - sx * 0.3, y: Y + 2.8, z: tz - sz * 0.3 });
          }
        }
      }
      // what's in the room
      const inner = (m = 1.6) => ({ x: n.x + rng.float(-n.hx + m, n.hx - m), z: n.z + rng.float(-n.hz + m, n.hz - m) });
      if (d.kind === 'cave') {
        for (let k = 0; k < 3 + rng.int(0, 3); k++) {
          const p = inner(1.2);
          if (Math.abs(p.x - n.x) < 1.8 || Math.abs(p.z - n.z) < 1.8) continue; // keep the middle clear
          const h = rng.float(0.8, 2.2);
          geo.cone(0.35 + h * 0.1, h, 6, { x: p.x, y: Y + h / 2, z: p.z, color: st.wall2 });
          circle(p.x, p.z, 0.35);
          geo.cone(0.3, rng.float(0.6, 1.6), 6, { x: p.x + rng.float(-2, 2), y: Y + H - 0.5, z: p.z + rng.float(-2, 2), rx: Math.PI, color: st.ceil });
        }
        // glowing fungus on the walls
        for (let k = 0; k < 4; k++) { const p = inner(0.4); geo.sphere(0.12, { x: p.x, y: Y + 0.1, z: p.z, sy: 0.5, color: [0.35, 0.85, 1.0], vary: 0.1 }); }
      } else if (d.kind === 'crypt' && n.hx > 5 && n.hz > 5) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const px = n.x + sx * (n.hx - 2.2), pz = n.z + sz * (n.hz - 2.2);
          geo.box(0.9, H, 0.9, { x: px, y: Y + H / 2, z: pz, color: st.wall });
          geo.box(1.1, 0.3, 1.1, { x: px, y: Y + 0.15, z: pz, color: st.wall2 });
          box(px, pz, 0.45, 0.45, Y - 0.5, Y + H);
        }
      } else if (d.kind === 'mine') {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) geo.box(0.26, H, 0.26, { x: n.x + sx * (n.hx - 0.3), y: Y + H / 2, z: n.z + sz * (n.hz - 0.3), color: [0.4, 0.29, 0.17] });
        geo.box(n.hx * 2, 0.26, 0.3, { x: n.x, y: Y + H - 0.2, z: n.z, color: [0.4, 0.29, 0.17] });
      }
      if (n.depth === 0) {
        // the way back up: a shaft of daylight
        const bx = n.x - (n.doors?.[0]?.[0] || 0) * (n.hx - 1), bz = n.z - (n.doors?.[0]?.[1] || 1) * (n.hz - 1);
        geo.box(1.6, H, 1.6, { x: bx, y: Y + H / 2, z: bz, color: [0.95, 0.92, 0.8], vary: 0 });
        for (let k = 0; k < 6; k++) geo.box(1.8, 0.25, 0.5, { x: bx, y: Y + 0.12 + k * 0.25, z: bz + (k - 3) * 0.02, color: st.wall2 });
        d.exit = { x: bx, z: bz };
        d.start = { x: n.x, z: n.z };
      }
    }
    const mesh = new THREE.Mesh(geo.build(), g.mat);
    mesh.receiveShadow = true;
    g.scene.add(mesh);
    return { def: d, mesh, tags, sconces, ...P, Y, H,
      nodeAt(x, z) {
        for (let i = 0; i < P.nodes.length; i++) { const n = P.nodes[i]; if (Math.abs(x - n.x) <= n.hx + 0.3 && Math.abs(z - n.z) <= n.hz + 0.3) return i; }
        return -1;
      },
      hop(a, b) { return P.next[a]?.[b] ?? -1; },
    };
  }

  roomOf(x, z) { const D = this.current; if (!D) return -1; const i = D.nodeAt(x, z); return i >= 0 && D.nodes[i].kind === 'room' ? i : -1; }

  // ---------- going in and out ----------
  near(pos, r = 4) {
    if (this.current) return null;
    for (const d of this.list) if (Math.hypot(pos.x - d.front.x, pos.z - d.front.z) < r && Math.abs(pos.y - d.y) < 6) return d;
    return null;
  }

  atExit(pos) { const D = this.current; return D && Math.hypot(pos.x - D.def.exit.x, pos.z - D.def.exit.z) < 3.2; }

  enter(d) {
    const g = this.game;
    if (d.locked && !g.inv.count(d.locked)) { g.ui.toast(`The way into ${d.name} is sealed by an old stone door with a great lock. You'd need the key.`); return; }
    if (g.player.riding) g.player.dismount();
    if (g.held) g.dropHeld(true);
    const D = this.build(d);
    this.current = D;
    g.underground = d;
    const st = this.state[d.id] || (this.state[d.id] = {});
    st.found = true;
    if (st.day !== undefined && g.sky.day - st.day > 10) { st.dead = (st.dead || []).filter((id) => id.endsWith('B')); } // a fresh lot moves in
    st.day = st.day ?? g.sky.day;
    this.populate(D, st);
    if (!st.stocked) { this.stock(D); st.stocked = true; }
    const s = d.start;
    const ex = d.exit;
    g.player.place(s.x + (s.x - ex.x) * 0.2, s.z + (s.z - ex.z) * 0.2, Math.atan2(ex.x - s.x, ex.z - s.z), D.Y + 0.05);
    g.player.vel.set(0, 0, 0);
    g.ui.toast(`${d.name}`);
    g.hints.show('dungeon');
    g.audio.thud?.(0.6);
    this.ensureLights();
  }

  exit() {
    const g = this.game, D = this.current;
    if (!D) return;
    g.foes.clear();
    g.scene.remove(D.mesh); D.mesh.geometry.dispose();
    for (const c of D.tags) g.collision.remove(c);
    for (const l of this.lights) l.intensity = 0;
    this.current = null;
    g.underground = null;
    const d = D.def;
    g.player.place(d.front.x + d.fx * 1.5, d.front.z + d.fz * 1.5, Math.atan2(-d.fx, -d.fz) + Math.PI, g.world.height(d.front.x, d.front.z) + 0.1);
    g.player.vel.set(0, 0, 0);
    g.ui.toast('Back out into the open air.');
  }

  returnPos() { const d = this.current.def; return { x: d.front.x + d.fx * 1.5, y: this.game.world.height(d.front.x, d.front.z) + 0.1, z: d.front.z + d.fz * 1.5 }; }

  populate(D, st) {
    const g = this.game, d = D.def;
    const rng = new RNG(hash(d.id) + 7);
    const set = FOE_SETS[d.foes] || ['skeleton'];
    const dead = new Set(st.dead || []);
    D.rooms.forEach((r, ri) => {
      if (r.depth === 0) return;
      const n = r.boss ? 1 : 1 + Math.min(2, Math.floor((r.hx * r.hz) / 30) + (rng.next() < 0.3 ? 1 : 0));
      for (let k = 0; k < n; k++) {
        const id = `${d.id}r${ri}f${k}`;
        const p = { x: r.x + rng.float(-r.hx + 1.5, r.hx - 1.5), z: r.z + rng.float(-r.hz + 1.5, r.hz - 1.5) };
        if (dead.has(id)) continue;
        g.foes.spawn({ id, kind: set[rng.int(0, set.length - 1)], x: p.x, z: p.z, y: D.Y, room: ri, dungeon: d.id });
      }
      const extra = r.boss ? d.boss : r.mini ? d.miniboss : null;
      if (extra) {
        const id = `${d.id}r${ri}B`;
        if (!dead.has(id)) g.foes.spawn({ id, kind: set[0], boss: extra, x: r.x, z: r.z + (r.mini ? 0 : 1), y: D.Y, room: ri, dungeon: d.id, face: Math.PI });
      }
    });
  }

  onFoeDead(f) {
    const st = this.state[f.dungeon] || (this.state[f.dungeon] = {});
    if (f.summoned) return;
    (st.dead = st.dead || []).push(f.id);
    const D = this.current;
    if (D && this.game.foes.list.every((o) => o.dead)) {
      st.cleared = this.game.sky.day;
      this.game.ui.toast(`${D.def.name} is quiet now.`);
      this.game.audio.chime();
      this.game.skills.add('combat', 40);
    }
  }

  // the things worth finding, put down the first time you come
  stock(D) {
    const g = this.game, d = D.def, P = g.props;
    const rng = new RNG(hash(d.id) + 13);
    const Y = D.Y;
    const spot = (r, m = 1.4) => ({ x: r.x + rng.float(-r.hx + m, r.hx - m), z: r.z + rng.float(-r.hz + m, r.hz - m) });
    const lootFor = (big) => {
      const items = { coin_pouch: 1 + rng.int(0, big ? 3 : 1) };
      const pool = { cave: ['cave_pearl', 'glowcap', 'gem', 'potion_heal', 'spider_silk', 'amethyst'], mine: ['iron_ingot', 'silver_ore', 'gem', 'potion_heal', 'lantern', 'pickaxe'], crypt: ['old_coins', 'amethyst', 'gem', 'necklace', 'bone_dust', 'potion_regen', 'silver_amulet'] }[d.kind];
      for (let k = 0; k < (big ? 4 : 2); k++) { const it = pool[rng.int(0, pool.length - 1)]; items[it] = (items[it] || 0) + 1; }
      if (big && rng.next() < 0.5) items[['iron_helm', 'chainmail', 'mace', 'garnet_amulet', 'potion_ironskin', 'treasure_map'][rng.int(0, 5)]] = 1;
      return items;
    };
    const books = [...(BOOKS_IN[d.id] || [])];
    D.rooms.forEach((r) => {
      if (r.depth === 0) return;
      if (r.loot) {
        const p = spot(r, 1.8);
        const c = P.spawn(d.kind === 'crypt' ? 'coffin' : 'chest', p.x, Y + 0.02, p.z, rng.float(0, 6), { rest: true });
        if (c) c.data = { items: lootFor(r.boss) };
      }
      if (d.kind !== 'crypt' && rng.next() < 0.6) { const p = spot(r, 0.8); P.spawn(rng.next() < (d.id === 'silverdeep' ? 0.7 : 0.25) ? 'silver_vein' : rng.next() < 0.15 ? 'gem_vein' : 'iron_vein', p.x, Y + 0.02, p.z, rng.float(0, 6), { rest: true }); }
      if (d.kind === 'crypt') {
        for (let k = 0; k < 1 + rng.int(0, 2); k++) { const p = spot(r); const c = P.spawn('coffin', p.x, Y + 0.02, p.z, rng.next() < 0.5 ? 0 : Math.PI / 2, { rest: true }); if (c) c.data = { items: rng.next() < 0.5 ? { bones: 1, old_coins: 1 } : { bones: 1 } }; }
        if (rng.next() < 0.5) { const p = spot(r, 0.6); P.spawn('candle', p.x, Y + 0.02, p.z, 0, { rest: true }); }
        if (rng.next() < 0.5) { const p = spot(r, 0.6); P.spawn('clay_jar', p.x, Y + 0.02, p.z, 0, { rest: true }); }
      }
      if (d.kind === 'cave') {
        if (rng.next() < 0.6) { const p = spot(r, 0.6); P.spawn(rng.next() < 0.6 ? 'glowcap' : 'cave_pearl', p.x, Y + 0.02, p.z, 0, { rest: true }); }
        if (d.foes === 'spider' && rng.next() < 0.5) { const p = spot(r, 0.6); P.spawn('spider_silk', p.x, Y + 0.02, p.z, 0, { rest: true }); }
        if (rng.next() < 0.4) { const p = spot(r, 0.6); P.spawn('bones', p.x, Y + 0.02, p.z, rng.float(0, 6), { rest: true }); }
      }
      if (d.kind === 'mine' && rng.next() < 0.5) { const p = spot(r, 1); P.spawn(rng.next() < 0.5 ? 'crate' : 'barrel', p.x, Y + 0.02, p.z, rng.float(0, 6), { rest: true }); }
      if (books.length && (r.loot || rng.next() < 0.25)) { const p = spot(r, 1); P.spawn(`book_${books.shift()}`, p.x, Y + 0.02, p.z, rng.float(0, 6), { rest: true }); }
    });
  }

  // ---------- light down there ----------
  ensureLights() {
    const g = this.game;
    if (this.lights.length) return;
    for (let k = 0; k < 5; k++) { const l = new THREE.PointLight(0xffa04a, 0, 16, 1.6); g.scene.add(l); this.lights.push(l); }
  }

  update(dt) {
    const g = this.game, pp = g.player.pos;
    // discovering a mouth from outside
    if (!this.current) {
      this.discT = (this.discT || 0) - dt;
      if (this.discT <= 0) {
        this.discT = 1;
        for (const d of this.list) {
          const st = this.state[d.id] || (this.state[d.id] = {});
          if (!st.seen && Math.hypot(pp.x - d.x, pp.z - d.z) < 70) { st.seen = true; g.ui.toast(`Discovered: ${d.name}. ${d.legend}`); g.hints.show('dungeon'); g.audio.chime(); }
        }
      }
      return;
    }
    const D = this.current;
    this.lightT = (this.lightT || 0) - dt;
    if (this.lightT <= 0) {
      this.lightT = 0.25;
      const near = [...D.sconces].sort((a, b) => Math.hypot(a.x - pp.x, a.z - pp.z) - Math.hypot(b.x - pp.x, b.z - pp.z));
      this.lights.forEach((l, i) => { const s = near[i]; if (s) { l.position.set(s.x, s.y, s.z); l.intensity = 9; } else l.intensity = 0; });
    }
    for (const l of this.lights) if (l.intensity > 0) l.intensity = 8 + Math.sin(g.time * 11 + l.position.x) * 0.8;
    // fell through something: back to the start
    if (pp.y < D.Y - 20) g.player.place(D.def.start.x, D.def.start.z, 0, D.Y + 0.5);
  }

  serialize() { return this.state; }
  load(s) { this.state = s || {}; }
}
