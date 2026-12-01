// The shape of the land. Everything here is a pure function of position (plus a little data computed once:
// where the towns sit and where the roads run), so the 8 x 8 km world never has to be stored in memory.
import { Simplex, RNG, hash2, clamp, lerp, smoothstep, chaikin, resample } from '../core/math.js';

export const WORLD = 8192;
export const HALF = WORLD / 2;
export const G = 3;          // building grid (metres)
export const WATER = 0;      // sea and lake level
export const DEEP = -150;    // below this you're underground: caves and crypts, no terrain, no water
export const SEED = 4242;

const TOWN_NAMES = ['Hearthvale', 'Millbrook', 'Ashford', 'Thornbury', 'Oakhollow', 'Riverend', 'Stonemere', 'Fernwick',
  'Highmoor', 'Saltmarsh', 'Brackenford', 'Wolfden', 'Elderglen', 'Duncombe'];

// town sizes: arms = number of streets leaving the square, L = street length in grid cells
const KINDS = {
  city: { arms: 4, L: 16, label: 'Town' },
  town: { arms: 4, L: 11, label: 'Town' },
  village: { arms: 3, L: 9, label: 'Village' },
  hamlet: { arms: 2, L: 7, label: 'Hamlet' },
};
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export class World {
  constructor(seed = SEED) {
    this.seed = seed;
    this.n1 = new Simplex(seed);
    this.n2 = new Simplex(seed + 1);
    this.n3 = new Simplex(seed + 2);
    this.n4 = new Simplex(seed + 3);
    this.towns = [];
    this.roads = [];
    this.roadBuckets = new Map();
    this.placeTowns();
    this.routeRoads();
  }

  // ---------------- raw terrain ----------------
  mountainMask(x, z) {
    return smoothstep(0.08, 0.42, this.n2.fbm(x / 2900 + 11.3, z / 2900 - 4.1, 3));
  }

  forestMask(x, z) {
    return smoothstep(-0.05, 0.35, this.n3.fbm(x / 850, z / 850, 4));
  }

  base(x, z) {
    const n1 = this.n1;
    // island falloff: the realm is ringed by sea
    const ex = Math.abs(x) / HALF, ez = Math.abs(z) / HALF;
    const edge = Math.pow(Math.pow(ex, 6) + Math.pow(ez, 6), 1 / 6);
    const sea = smoothstep(0.72, 0.97, edge + n1.noise(x / 900, z / 900) * 0.05);
    let h = 16 + 34 * n1.fbm(x / 1700, z / 1700, 4);
    h += 9 * n1.fbm(x / 420 + 7.7, z / 420 - 3.1, 3);
    const mm = this.mountainMask(x, z);
    if (mm > 0) {
      const r = this.n4.ridged(x / 1150, z / 1150, 5);
      h += mm * (40 + 300 * Math.pow(r, 1.7));
    }
    return lerp(h, -28, sea);
  }

  // terrain with towns levelled (no roads)
  baseT(x, z) {
    let h = this.base(x, z);
    for (const t of this.towns) {
      const dx = Math.abs(x - t.x), dz = Math.abs(z - t.z);
      if (dx > t.R + 70 || dz > t.R + 70) continue;
      const d = Math.max(dx, dz) * 0.7 + Math.hypot(dx, dz) * 0.3;
      const w = 1 - smoothstep(t.R, t.R + 65, d);
      if (w > 0) h = lerp(h, t.level, w);
    }
    return h;
  }

  height(x, z) {
    let h = this.baseT(x, z);
    const r = this.roadInfo(x, z);
    if (r && r.d < 13) h = lerp(h, r.h, 1 - smoothstep(3.5, 13, r.d));
    return h;
  }

  slope(x, z) {
    const e = 1.5;
    const dx = this.height(x + e, z) - this.height(x - e, z);
    const dz = this.height(x, z + e) - this.height(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }

  // what the ground is made of: used for colours, footsteps and what may grow there
  groundAt(x, z, h = this.height(x, z)) {
    const t = this.townAt(x, z, 0);
    if (t) { const s = this.streetAt(t, x, z); if (s) return s; }
    const r = this.roadInfo(x, z);
    if (r && r.d < 3.3) return 'road';
    if (h < 2.2) return 'sand';
    const sl = this.slope(x, z);
    if (h > 215 + this.n3.noise(x / 300, z / 300) * 25) return 'snow';
    if (sl > 0.85) return 'rock';
    if (h > 150 && sl > 0.45) return 'rock';
    if (this.forestMask(x, z) > 0.55 && h < 170) return 'forest';
    return 'grass';
  }

  // ---------------- towns ----------------
  placeTowns() {
    const rng = new RNG(this.seed * 7 + 3);
    const anchors = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) anchors.push([i * 2300, j * 2300]);
    anchors.push([-1150, -1150], [1150, 1150], [1150, -1150], [-1150, 1150]);
    const kinds = ['city', 'town', 'town', 'village', 'village', 'village', 'village', 'hamlet', 'hamlet', 'village', 'hamlet', 'town', 'hamlet'];
    anchors.forEach(([ax, az], idx) => {
      let best = null;
      for (let k = 0; k < 70; k++) {
        const x = ax + rng.float(-650, 650), z = az + rng.float(-650, 650);
        const h = this.base(x, z);
        if (h < 5 || h > 120) continue;
        if (this.mountainMask(x, z) > 0.35) continue;
        let lo = Infinity, hi = -Infinity, sum = 0;
        for (let a = 0; a < 12; a++) {
          const ang = a / 12 * Math.PI * 2;
          for (const rr of [30, 70]) {
            const v = this.base(x + Math.cos(ang) * rr, z + Math.sin(ang) * rr);
            lo = Math.min(lo, v); hi = Math.max(hi, v); sum += v;
          }
        }
        const score = hi - lo + (lo < 3 ? 40 : 0);
        if (!best || score < best.score) best = { x, z, score, level: Math.max(4, sum / 24) };
      }
      if (!best) return;
      const kind = kinds[idx] || 'hamlet';
      const K = KINDS[kind];
      const cx = Math.round(best.x / G) * G, cz = Math.round(best.z / G) * G;
      if (this.towns.some((t) => Math.hypot(t.x - cx, t.z - cz) < 900)) return;
      const arms = [0, 1, 2, 3].sort(() => rng.next() - 0.5).slice(0, K.arms).sort();
      const L = K.L + rng.int(-1, 1);
      const R = (4 + L + 1) * G + 6;
      this.towns.push({
        id: `t${this.towns.length}`, idx: this.towns.length, name: '', kind, label: K.label,
        x: cx, z: cz, level: Math.round(best.level * 2) / 2, arms, L, R,
      });
    });
    // the capital first, names in order
    this.towns.sort((a, b) => (b.kind === 'city') - (a.kind === 'city'));
    this.towns.forEach((t, i) => { t.idx = i; t.id = `t${i}`; t.name = TOWN_NAMES[i % TOWN_NAMES.length]; });
  }

  townAt(x, z, pad = 0) {
    for (const t of this.towns) if (Math.abs(x - t.x) < t.R + pad && Math.abs(z - t.z) < t.R + pad) return t;
    return null;
  }

  // the square (8x8 cells) and street arms (2 cells wide) of a town, in world metres
  streetAt(t, x, z) {
    const lx = (x - t.x) / G, lz = (z - t.z) / G;
    if (Math.abs(lx) <= 4 && Math.abs(lz) <= 4) return 'plaza';
    for (const a of t.arms) {
      const [dx, dz] = DIRS[a];
      const along = lx * dx + lz * dz, across = Math.abs(lx * dz - lz * dx);
      if (along > 3.5 && along < 4 + t.L + 0.6 && across <= 1.05) return 'street';
    }
    return null;
  }

  armEnd(t, a, extra = 2) {
    const [dx, dz] = DIRS[a];
    const d = (4 + t.L + extra) * G;
    return { x: t.x + dx * d, z: t.z + dz * d };
  }

  // ---------------- roads ----------------
  routeRoads() {
    const T = this.towns;
    if (T.length < 2) return;
    // minimum spanning tree + a few extra links
    const edges = [];
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) edges.push([Math.hypot(T[i].x - T[j].x, T[i].z - T[j].z), i, j]);
    edges.sort((a, b) => a[0] - b[0]);
    const parent = T.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const links = [], extra = [];
    for (const e of edges) {
      const a = find(e[1]), b = find(e[2]);
      if (a !== b) { parent[a] = b; links.push(e); } else if (extra.length < 4 && e[0] < 2900) extra.push(e);
    }
    links.push(...extra);

    // cost grid
    const C = 32, N = WORLD / C;
    const hg = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hg[j * N + i] = this.baseT(-HALF + (i + 0.5) * C, -HALF + (j + 0.5) * C);
    this.costGrid = { C, N, hg };
    for (const [, i, j] of links) {
      const a = T[i], b = T[j];
      const ea = this.bestArm(a, b), eb = this.bestArm(b, a);
      const pa = this.armEnd(a, ea), pb = this.armEnd(b, eb);
      const path = this.astar(pa, pb);
      if (!path) continue;
      const inner = (t, arm) => this.armEnd(t, arm, -0.5);
      let pts = [inner(a, ea), pa, ...path.slice(1, -1), pb, inner(b, eb)];
      pts = chaikin(pts, 2);
      pts = [inner(a, ea), ...pts.slice(1, -1), inner(b, eb)];
      pts = resample(pts, 6);
      // heights: follow the land, smoothed, pinned to town level at the ends
      const raw = pts.map((p) => Math.max(1.2, this.baseT(p.x, p.z)));
      const hs = raw.map((_, k) => {
        let s = 0, n = 0;
        for (let q = -5; q <= 5; q++) { const v = raw[clamp(k + q, 0, raw.length - 1)]; s += v; n++; }
        return s / n;
      });
      hs[0] = a.level; hs[hs.length - 1] = b.level;
      for (let k = 1; k < 4; k++) { hs[k] = lerp(a.level, hs[k], k / 4); hs[hs.length - 1 - k] = lerp(b.level, hs[hs.length - 1 - k], k / 4); }
      const road = { a: a.id, b: b.id, pts: pts.map((p, k) => ({ x: p.x, z: p.z, h: hs[k] })) };
      road.len = pts.length * 6;
      this.roads.push(road);
      a.links = (a.links || []).concat(b.id); b.links = (b.links || []).concat(a.id);
      a.usedArms = new Set([...(a.usedArms || []), ea]); b.usedArms = new Set([...(b.usedArms || []), eb]);
    }
    // index road segments in 32 m buckets
    const B = 32;
    for (const r of this.roads) {
      for (let k = 0; k < r.pts.length - 1; k++) {
        const p = r.pts[k], q = r.pts[k + 1];
        const seg = { ax: p.x, az: p.z, ah: p.h, bx: q.x, bz: q.z, bh: q.h };
        const i0 = Math.floor((Math.min(p.x, q.x) - 14) / B), i1 = Math.floor((Math.max(p.x, q.x) + 14) / B);
        const j0 = Math.floor((Math.min(p.z, q.z) - 14) / B), j1 = Math.floor((Math.max(p.z, q.z) + 14) / B);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const key = i * 65536 + j;
          let a = this.roadBuckets.get(key);
          if (!a) this.roadBuckets.set(key, (a = []));
          a.push(seg);
        }
      }
    }
  }

  bestArm(t, other) {
    const dx = other.x - t.x, dz = other.z - t.z;
    let best = t.arms[0], bd = -Infinity;
    for (const a of t.arms) { const d = DIRS[a][0] * dx + DIRS[a][1] * dz; if (d > bd) { bd = d; best = a; } }
    return best;
  }

  astar(from, to) {
    const { C, N, hg } = this.costGrid;
    const toCell = (p) => [clamp(Math.floor((p.x + HALF) / C), 0, N - 1), clamp(Math.floor((p.z + HALF) / C), 0, N - 1)];
    const [si, sj] = toCell(from), [gi, gj] = toCell(to);
    const start = sj * N + si, goal = gj * N + gi;
    const g = new Float32Array(N * N).fill(Infinity);
    const came = new Int32Array(N * N).fill(-1);
    const closed = new Uint8Array(N * N);
    // binary heap
    const heap = [], pri = [];
    const push = (n, p) => {
      heap.push(n); pri.push(p);
      let i = heap.length - 1;
      while (i > 0) { const pa = (i - 1) >> 1; if (pri[pa] <= pri[i]) break; [heap[i], heap[pa]] = [heap[pa], heap[i]]; [pri[i], pri[pa]] = [pri[pa], pri[i]]; i = pa; }
    };
    const pop = () => {
      const top = heap[0], ln = heap.pop(), lp = pri.pop();
      if (heap.length) {
        heap[0] = ln; pri[0] = lp;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < heap.length && pri[l] < pri[m]) m = l;
          if (r < heap.length && pri[r] < pri[m]) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]]; [pri[i], pri[m]] = [pri[m], pri[i]]; i = m;
        }
      }
      return top;
    };
    const hEst = (n) => Math.hypot((n % N) - gi, Math.floor(n / N) - gj) * C;
    g[start] = 0; push(start, hEst(start));
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let iter = 0;
    while (heap.length && iter++ < 200000) {
      const n = pop();
      if (n === goal) break;
      if (closed[n]) continue;
      closed[n] = 1;
      const i = n % N, j = (n / N) | 0;
      for (const [di, dj] of nb) {
        const a = i + di, b = j + dj;
        if (a < 1 || b < 1 || a >= N - 1 || b >= N - 1) continue;
        const m = b * N + a;
        if (closed[m]) continue;
        const len = (di && dj ? 1.414 : 1) * C;
        const dh = Math.abs(hg[m] - hg[n]);
        const grade = dh / len;
        let cost = len * (1 + grade * grade * 260) + (grade > 0.22 ? len * 30 : 0);
        if (hg[m] < 1.5) cost += len * 40;
        // stay out of other towns
        const wx = -HALF + (a + 0.5) * C, wz = -HALF + (b + 0.5) * C;
        const t = this.townAt(wx, wz, 10);
        if (t && Math.hypot(wx - to.x, wz - to.z) > t.R * 0.6 && Math.hypot(wx - from.x, wz - from.z) > t.R * 0.6) cost += len * 25;
        const ng = g[n] + cost;
        if (ng < g[m]) { g[m] = ng; came[m] = n; push(m, ng + hEst(m)); }
      }
    }
    if (came[goal] < 0) return null;
    const out = [];
    for (let n = goal; n !== -1; n = came[n]) out.push({ x: -HALF + ((n % N) + 0.5) * C, z: -HALF + (((n / N) | 0) + 0.5) * C });
    out.reverse();
    out[0] = { x: from.x, z: from.z }; out[out.length - 1] = { x: to.x, z: to.z };
    return out;
  }

  roadInfo(x, z) {
    const a = this.roadBuckets.get(Math.floor(x / 32) * 65536 + Math.floor(z / 32));
    if (!a) return null;
    let best = null, bd = Infinity;
    for (const s of a) {
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - s.ax) * dx + (z - s.az) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = s.ax + dx * t - x, qz = s.az + dz * t - z;
      const d = qx * qx + qz * qz;
      if (d < bd) { bd = d; best = { d: 0, h: s.ah + (s.bh - s.ah) * t }; }
    }
    if (best) best.d = Math.sqrt(bd);
    return best;
  }

  nearestTown(x, z) {
    let best = null, bd = Infinity;
    for (const t of this.towns) { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = t; } }
    return { town: best, d: bd };
  }

  // stable pseudo-random value for a spot
  rand(x, z, k = 0) { return hash2(Math.floor(x * 10), Math.floor(z * 10), this.seed + k); }
}

export const GROUND_COLORS = {
  grass: [0.38, 0.56, 0.22], forest: [0.27, 0.42, 0.17], sand: [0.82, 0.74, 0.52], rock: [0.48, 0.46, 0.43],
  snow: [0.93, 0.95, 0.98], road: [0.55, 0.44, 0.3], street: [0.58, 0.55, 0.5], plaza: [0.62, 0.58, 0.52],
  tilled: [0.36, 0.25, 0.15], under: [0.3, 0.36, 0.42],
};
