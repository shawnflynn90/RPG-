// Generates the kingdom: a 6 km heightmap shaped around authored features, a river, a lake,
// a routed road network, flattened settlements and auto-placed points of interest.
import {
  Simplex, RNG, clamp, lerp, smoothstep, distToSegment, chaikin, resample, catmullRom, sleep0,
} from '../core/math.js';
import { planSettlement, clipRoadsAtGates } from './TownPlan.js';
import {
  WORLD_SIZE, HALF, CELL, SEED, SETTLEMENTS, ROAD_LINKS, LAKE, RIVER, RANGES, BUMPS,
  NAME_POOLS, AUTO_COUNTS, PEAK_NAMES, LOCATION_STYLE,
} from './worldData.js';

const BIG = 1e9;

export class World {
  constructor() {
    this.size = WORLD_SIZE;
    this.half = HALF;
    this.cell = CELL;
    this.N = WORLD_SIZE / CELL + 1;
    const NN = this.N * this.N;
    this.h = new Float32Array(NN);
    this.splat = new Uint8Array(NN * 4); // R road, G dirt/settlement, B farmland, A forest
    this.roadD = new Float32Array(NN).fill(BIG);
    this.riverD = new Float32Array(NN).fill(BIG);
    this.roadStreet = new Uint8Array(NN);
    this.trailD = new Float32Array(NN).fill(BIG);
    this.trails = [];
    this.riverW = new Float32Array(NN);
    this.riverL = new Float32Array(NN);
    this.n1 = new Simplex(SEED);
    this.n2 = new Simplex(SEED + 11);
    this.n3 = new Simplex(SEED + 23);
    this.n4 = new Simplex(SEED + 37);
    this.n5 = new Simplex(SEED + 51);
    this.rng = new RNG(SEED * 7 + 3);
    this.locations = [];
    this.roads = [];
    this.bridges = [];
    this.fields = [];
    this.exclusions = []; // {x,z,r} areas where vegetation must not grow
    this.lake = { ...LAKE };
    this.river = null;
  }

  // ---------- sampling ----------
  toGrid(x) { return (x + HALF) / CELL; }

  height(x, z) {
    const N = this.N;
    let gx = (x + HALF) / CELL, gz = (z + HALF) / CELL;
    gx = clamp(gx, 0, N - 1.001); gz = clamp(gz, 0, N - 1.001);
    const i = gx | 0, j = gz | 0;
    const fx = gx - i, fz = gz - j;
    const k = j * N + i;
    const h = this.h;
    const a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
  }

  // gradient magnitude (rise/run)
  slope(x, z) {
    const e = CELL;
    const dx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e);
    const dz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
    return Math.hypot(dx, dz);
  }

  normal(x, z, out = { x: 0, y: 1, z: 0 }) {
    const e = CELL;
    const dx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e);
    const dz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    out.x = -dx / l; out.y = 1 / l; out.z = -dz / l;
    return out;
  }

  sampleArr(arr, x, z) {
    const N = this.N;
    const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1);
    const j = clamp(Math.round((z + HALF) / CELL), 0, N - 1);
    return arr[j * N + i];
  }
  roadDist(x, z) {
    const d = this.sampleArr(this.roadD, x, z);
    if (d < 12 || !this.roadFar) return d;
    const G = this.roadFarCell, GN = this.roadFarN;
    const i = clamp(Math.round((x + HALF) / G), 0, GN - 1), j = clamp(Math.round((z + HALF) / G), 0, GN - 1);
    return Math.max(12, this.roadFar[j * GN + i]);
  }

  // coarse distance-to-road field (chamfer distance transform)
  buildRoadFar() {
    const G = 16, GN = Math.floor(WORLD_SIZE / G) + 1;
    const D = new Float32Array(GN * GN).fill(BIG);
    for (const r of this.roads) for (const p of r.points) {
      const i = clamp(Math.round((p.x + HALF) / G), 0, GN - 1), j = clamp(Math.round((p.z + HALF) / G), 0, GN - 1);
      D[j * GN + i] = 0;
    }
    const a = G, b = G * 1.4142;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const k = j * GN + i; let v = D[k];
      if (i > 0) v = Math.min(v, D[k - 1] + a);
      if (j > 0) { v = Math.min(v, D[k - GN] + a); if (i > 0) v = Math.min(v, D[k - GN - 1] + b); if (i < GN - 1) v = Math.min(v, D[k - GN + 1] + b); }
      D[k] = v;
    }
    for (let j = GN - 1; j >= 0; j--) for (let i = GN - 1; i >= 0; i--) {
      const k = j * GN + i; let v = D[k];
      if (i < GN - 1) v = Math.min(v, D[k + 1] + a);
      if (j < GN - 1) { v = Math.min(v, D[k + GN] + a); if (i < GN - 1) v = Math.min(v, D[k + GN + 1] + b); if (i > 0) v = Math.min(v, D[k + GN - 1] + b); }
      D[k] = v;
    }
    this.roadFar = D; this.roadFarCell = G; this.roadFarN = GN;
  }
  riverDist(x, z) { return this.sampleArr(this.riverD, x, z) - this.sampleArr(this.riverW, x, z); }
  splatAt(x, z, ch) {
    const N = this.N;
    const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1);
    const j = clamp(Math.round((z + HALF) / CELL), 0, N - 1);
    return this.splat[(j * N + i) * 4 + ch] / 255;
  }

  // water surface height at a point (or -Infinity if dry land everywhere around)
  waterLevel(x, z) {
    let lvl = 0; // sea
    const dl = Math.hypot(x - this.lake.x, z - this.lake.z);
    if (dl < this.lake.r * 1.18 + 70) lvl = Math.max(lvl, this.lake.level);
    const i = clamp(Math.round((x + HALF) / CELL), 0, this.N - 1);
    const j = clamp(Math.round((z + HALF) / CELL), 0, this.N - 1);
    const k = j * this.N + i;
    if (this.riverD[k] < this.riverW[k] + 2) lvl = Math.max(lvl, this.riverL[k]);
    return lvl;
  }

  snowLine(x, z) {
    return lerp(440, 265, smoothstep(-1300, -2500, z)) - 40 * smoothstep(-1900, -2700, x) + this.n3.noise(x * 0.004, z * 0.004) * 35;
  }

  forestMask(x, z) {
    const n = this.n5;
    let f = n.fbm(x * 0.0011 + 17, z * 0.0011 - 4, 4) * 0.9 + n.noise(x * 0.006, z * 0.006) * 0.18;
    f += 0.12;
    // the old forest east around Thornwick and the hollow at Oakhollow
    f += 0.45 * (1 - smoothstep(300, 1100, Math.hypot(x - 1850, z - 700)));
    f += 0.35 * (1 - smoothstep(200, 700, Math.hypot(x + 950, z + 760)));
    f += 0.25 * (1 - smoothstep(300, 900, Math.hypot(x + 1400, z + 1150)));
    // farmland plains around the capital are open
    f -= 0.45 * (1 - smoothstep(300, 900, Math.hypot(x - 100, z - 700)));
    f -= 0.3 * (1 - smoothstep(200, 600, Math.hypot(x + 1750, z - 900)));
    return clamp(smoothstep(0.02, 0.42, f), 0, 1);
  }

  // ---------- generation ----------
  async generate(progress = () => {}) {
    const t0 = performance.now();
    progress(0.02, 'Raising the mountains');
    await this.genBase(progress);
    progress(0.36, 'Settling the land');
    await sleep0();
    this.applyBumps();
    this.flattenSettlements();
    progress(0.42, 'Filling Mirrormere');
    await sleep0();
    this.carveLake();
    progress(0.46, 'Carving the Aldwater');
    await sleep0();
    this.carveRiver();
    progress(0.54, 'Surveying the roads');
    await sleep0();
    this.routeRoads();
    this.planTowns();
    this.snapCrossings();
    this.roadHeights();
    progress(0.62, 'Paving the roads');
    await sleep0();
    this.rampBridges();
    this.carveRoads();
    this.bridgeEmbankments();
    this.buildRoadFar();
    progress(0.68, 'Charting the wilds');
    await sleep0();
    this.placeSites();
    this.applyPads();
    progress(0.71, 'Blazing the mountain trails');
    await sleep0();
    this.routeTrails();
    progress(0.74, 'Ploughing the fields');
    await sleep0();
    this.paintSplat();
    this.makeFields();
    this.buildLocationList();
    console.log(`[world] generated in ${(performance.now() - t0).toFixed(0)} ms`);
  }

  mountain(wx, wz) {
    let amp = 0, mask = 0;
    const n = this.n2;
    for (const r of RANGES) {
      let m = 0;
      if (r.kind === 'band') {
        const v = r.axis === 'z' ? wz : wx;
        const along = r.axis === 'z' ? wx : wz;
        m = smoothstep(r.from, r.to, v + n.fbm(along * 0.0013, 3.3, 3) * 260);
      } else if (r.kind === 'blob') {
        const d = Math.hypot(wx - r.x, wz - r.z);
        m = 1 - smoothstep(r.r * 0.15, r.r, d);
      } else if (r.kind === 'ridge') {
        const [d] = distToSegment(wx, wz, r.ax, r.az, r.bx, r.bz);
        m = 1 - smoothstep(r.r * 0.1, r.r, d);
      } else if (r.kind === 'chain') {
        // nearest point on the ridge line, with height and width interpolated along it
        let best = 1e9, bh = 0, br = 1;
        const P = r.pts;
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i], b = P[i + 1];
          const [d, t] = distToSegment(wx, wz, a.x, a.z, b.x, b.z);
          const rr = lerp(a.r, b.r, t);
          if (d / rr < best) { best = d / rr; bh = lerp(a.h, b.h, t); br = rr; }
        }
        const mm = 1 - smoothstep(0.08, 1, best + n.noise(wx * 0.002, wz * 0.002) * 0.12);
        if (mm > 0) {
          const s = mm * mm * (3 - 2 * mm);
          amp = Math.max(amp, s * bh);
          mask = Math.max(mask, mm);
        }
        void br;
        continue;
      }
      if (m > 0) {
        const s = m * m * (3 - 2 * m);
        amp = Math.max(amp, s * r.height);
        mask = Math.max(mask, m);
      }
    }
    return [amp, mask];
  }

  baseHeight(x, z) {
    const n1 = this.n1, n2 = this.n2, n3 = this.n3, n4 = this.n4;
    const wx = x + n1.fbm(x * 0.00045, z * 0.00045, 3) * 260;
    const wz = z + n2.fbm(x * 0.00045 + 40, z * 0.00045 - 40, 3) * 260;
    let h = 30 + n1.fbm(wx * 0.0008, wz * 0.0008, 4) * 26;
    h += Math.max(0, n3.fbm(wx * 0.0016 + 9, wz * 0.0016 + 2, 4) + 0.05) * 62; // rolling hills
    h += n4.fbm(x * 0.0045, z * 0.0045, 3) * 4.5; // small undulation
    h += n4.noise(x * 0.025, z * 0.025) * 0.5;

    const [amp, mask] = this.mountain(wx, wz);
    if (amp > 0.5) {
      const r = n4.ridged(wx * 0.00105 + 3.1, wz * 0.00105 - 7.7, 6);
      const soft = n1.fbm(wx * 0.0012 - 4, wz * 0.0012 + 9, 4) * 0.5 + 0.5;
      const detail = n3.ridged(wx * 0.004, wz * 0.004, 3);
      h += amp * (0.12 + 0.88 * (0.65 * Math.pow(r, 1.25) + 0.35 * soft)) + detail * 14 * mask;
    }

    // coastline: south and east sea
    const coastZ = 2230 + n2.fbm(x * 0.0011, 7.3, 3) * 230;
    const coastX = 2470 + n1.fbm(3.1, z * 0.0011, 3) * 190;
    const c = Math.max(z - coastZ, x - coastX);
    const cliff = smoothstep(0.0, 0.35, n3.fbm(x * 0.0009 - 5, z * 0.0009 + 5, 2));
    const width = lerp(340, 70, cliff);
    const t = smoothstep(-width, 160, c);
    h = lerp(h, -26 + n1.noise(x * 0.003, z * 0.003) * 4, t);
    return h;
  }

  async genBase(progress) {
    const N = this.N, h = this.h;
    for (let j = 0; j < N; j++) {
      const z = -HALF + j * CELL;
      const row = j * N;
      for (let i = 0; i < N; i++) h[row + i] = this.baseHeight(-HALF + i * CELL, z);
      if ((j & 63) === 0) {
        progress(0.02 + 0.34 * (j / N), 'Raising the mountains');
        await sleep0();
      }
    }
  }

  // iterate texels within radius of (x,z); fn(k, px, pz, d)
  forRadius(x, z, r, fn) {
    const N = this.N;
    const i0 = clamp(Math.floor((x - r + HALF) / CELL), 0, N - 1), i1 = clamp(Math.ceil((x + r + HALF) / CELL), 0, N - 1);
    const j0 = clamp(Math.floor((z - r + HALF) / CELL), 0, N - 1), j1 = clamp(Math.ceil((z + r + HALF) / CELL), 0, N - 1);
    for (let j = j0; j <= j1; j++) {
      const pz = -HALF + j * CELL;
      for (let i = i0; i <= i1; i++) {
        const px = -HALF + i * CELL;
        const d = Math.hypot(px - x, pz - z);
        if (d <= r) fn(j * N + i, px, pz, d);
      }
    }
  }

  applyBumps() {
    for (const b of BUMPS) {
      this.forRadius(b.x, b.z, b.r, (k, px, pz, d) => {
        const t = 1 - d / b.r;
        this.h[k] += b.height * t * t * (3 - 2 * t);
      });
    }
  }

  flattenTo(x, z, r, target, falloff, guardRiver = false) {
    const n = this.n4;
    this.forRadius(x, z, r + falloff, (k, px, pz, d) => {
      let w = 1 - smoothstep(r, r + falloff, d);
      if (guardRiver && this.riverD[k] < this.riverW[k] + 6) w *= 0;
      if (w <= 0) return;
      const tgt = target + n.noise(px * 0.02, pz * 0.02) * 0.35;
      this.h[k] = lerp(this.h[k], tgt, w);
    });
  }

  flattenSettlements() {
    for (const s of SETTLEMENTS) {
      let sum = 0, cnt = 0;
      for (let a = -s.r; a <= s.r; a += 10) for (let b = -s.r; b <= s.r; b += 10) {
        if (a * a + b * b > s.r * s.r) continue;
        sum += this.height(s.x + a, s.z + b); cnt++;
      }
      let target = sum / cnt;
      if (s.type === 'port') target = Math.max(3.5, target);
      target = Math.max(target, 4);
      s.y = target;
      this.flattenTo(s.x, s.z, s.r * 1.12, target, s.r * 0.8);
      this.exclusions.push({ x: s.x, z: s.z, r: s.r * 1.12 });
    }
  }

  carveLake() {
    const L = this.lake;
    const n = this.n1;
    this.forRadius(L.x, L.z, L.r + 260, (k, px, pz, d0) => {
      const ang = Math.atan2(pz - L.z, px - L.x);
      const d = d0 * (1 + 0.18 * n.noise(Math.cos(ang) * 1.3 + 4, Math.sin(ang) * 1.3 - 2));
      const h = this.h[k];
      if (d < L.r) {
        const bed = L.level - 1.5 - 16 * (1 - (d / L.r) ** 2);
        this.h[k] = Math.min(h, bed);
      } else {
        const t = smoothstep(L.r, L.r + 240, d);
        const shore = L.level - 1.5 + (d - L.r) * 0.04;
        let nh = Math.min(h, lerp(shore, h, t));
        // a gentle rim so the lake never spills over low ground
        if (d > L.r + 45) nh = lerp(nh, Math.max(nh, L.level + 0.4 + (d - L.r - 45) * 0.012), 1 - smoothstep(L.r + 150, L.r + 255, d));
        this.h[k] = nh;
      }
    });
  }

  carveRiver() {
    const ctrl = RIVER.ctrl;
    const pts = resample(catmullRom(ctrl, 16), 8);
    const n = pts.length;
    let prev = Infinity;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const hh = this.height(p.x, p.z);
      let lvl = Math.min(prev - 0.01, hh - 1.6);
      if (i === 0) lvl = hh - 2.5;
      prev = lvl;
      p.level = lvl;
      p.w = 4.5 + 10 * (i / (n - 1));
      p.depth = 1.6 + 2.4 * (i / (n - 1));
    }
    // smooth level profile (keeps it nearly monotonic)
    for (let pass = 0; pass < 3; pass++) {
      const L = pts.map((p) => p.level);
      for (let i = 1; i < n - 1; i++) {
        let s = 0, c = 0;
        for (let k = -4; k <= 4; k++) { const q = clamp(i + k, 0, n - 1); s += L[q]; c++; }
        pts[i].level = Math.min(s / c, pts[i - 1].level - 0.005);
      }
    }
    for (const p of pts) p.level = Math.max(p.level, 0.15);
    // once at sea, sea level
    for (let i = 0; i < n; i++) if (this.height(pts[i].x, pts[i].z) < 0.2 && i > n * 0.8) {
      for (let k = i; k < n; k++) pts[k].level = 0.15;
      break;
    }
    this.river = { ...RIVER, points: pts };

    const BANK = 150;
    for (let s = 0; s < n - 1; s++) {
      const a = pts[s], b = pts[s + 1];
      const R = Math.max(a.w, b.w) + BANK;
      const N = this.N;
      const i0 = clamp(Math.floor((Math.min(a.x, b.x) - R + HALF) / CELL), 0, N - 1);
      const i1 = clamp(Math.ceil((Math.max(a.x, b.x) + R + HALF) / CELL), 0, N - 1);
      const j0 = clamp(Math.floor((Math.min(a.z, b.z) - R + HALF) / CELL), 0, N - 1);
      const j1 = clamp(Math.ceil((Math.max(a.z, b.z) + R + HALF) / CELL), 0, N - 1);
      for (let j = j0; j <= j1; j++) {
        const pz = -HALF + j * CELL;
        for (let i = i0; i <= i1; i++) {
          const px = -HALF + i * CELL;
          const [d, t] = distToSegment(px, pz, a.x, a.z, b.x, b.z);
          const k = j * N + i;
          if (d < this.riverD[k]) {
            this.riverD[k] = d;
            this.riverL[k] = lerp(a.level, b.level, t);
            this.riverW[k] = lerp(a.w, b.w, t) * (1 + 0.12 * this.n2.noise(px * 0.01, pz * 0.01));
          }
        }
      }
    }
    const NN = this.N * this.N;
    for (let k = 0; k < NN; k++) {
      const d = this.riverD[k];
      if (d > 400) continue;
      const w = this.riverW[k], L = this.riverL[k];
      const h = this.h[k];
      if (d < w) {
        const depth = 1.8 + w * 0.18;
        const bed = L - depth * (1 - (d / w) ** 2) - 0.25;
        this.h[k] = Math.min(h, bed);
      } else {
        const bank = 14 + clamp((h - L) * 1.6, 0, 140);
        const target = L + 0.3 + (d - w) * 0.06;
        const t = smoothstep(w, w + bank, d);
        this.h[k] = Math.min(h, lerp(target, h, t));
      }
    }
  }

  // ---- A* road routing on a coarse grid ----
  routeRoads() {
    const G = 16;
    const GN = Math.floor(WORLD_SIZE / G) + 1;
    const gh = new Float32Array(GN * GN);
    const block = new Float32Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = -HALF + i * G, z = -HALF + j * G;
      const k = j * GN + i;
      const hh = this.height(x, z);
      gh[k] = hh;
      let b = 0;
      if (hh < 1.2) b = BIG;
      const dl = Math.hypot(x - this.lake.x, z - this.lake.z);
      if (dl < this.lake.r + 30 && hh < this.lake.level + 0.6) b = BIG;
      if (this.riverDist(x, z) < 3) b += 700;
      if (Math.abs(x) > HALF - 250 || Math.abs(z) > HALF - 250) b += 2000;
      block[k] = b;
    }
    const roadFlag = new Uint8Array(GN * GN);
    const byId = Object.fromEntries(SETTLEMENTS.map((s) => [s.id, s]));
    const toCell = (x, z) => [clamp(Math.round((x + HALF) / G), 0, GN - 1), clamp(Math.round((z + HALF) / G), 0, GN - 1)];

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const gScore = new Float32Array(GN * GN);
    const came = new Int32Array(GN * GN);
    const closed = new Uint8Array(GN * GN);

    for (const [aId, bId] of ROAD_LINKS) {
      const A = byId[aId], B = byId[bId];
      const [si, sj] = toCell(A.x, A.z), [ei, ej] = toCell(B.x, B.z);
      gScore.fill(BIG); came.fill(-1); closed.fill(0);
      const start = sj * GN + si, goal = ej * GN + ei;
      const heap = new MinHeap();
      gScore[start] = 0;
      heap.push(start, 0);
      while (heap.size) {
        const cur = heap.pop();
        if (cur === goal) break;
        if (closed[cur]) continue;
        closed[cur] = 1;
        const ci = cur % GN, cj = (cur / GN) | 0;
        for (const [di, dj] of dirs) {
          const ni = ci + di, nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) continue;
          const nk = nj * GN + ni;
          if (closed[nk] || block[nk] >= BIG) continue;
          const len = (di && dj ? 1.4142 : 1) * G;
          const dh = Math.abs(gh[nk] - gh[cur]);
          const sl = dh / len;
          let cost = len * (1 + 55 * sl * sl + (sl > 0.22 ? 30 * (sl - 0.22) : 0));
          if (gh[nk] > 260) cost += len * (gh[nk] - 260) * 0.006;
          cost += block[nk];
          if (roadFlag[nk]) cost *= 0.35;
          const g = gScore[cur] + cost;
          if (g < gScore[nk]) {
            gScore[nk] = g; came[nk] = cur;
            const hx = ni - ei, hz = nj - ej;
            heap.push(nk, g + Math.hypot(hx, hz) * G * 0.35);
          }
        }
      }
      // reconstruct
      const cells = [];
      let c = goal;
      let guard = 0;
      while (c !== -1 && guard++ < 100000) { cells.push(c); if (c === start) break; c = came[c]; }
      cells.reverse();
      for (const k of cells) roadFlag[k] = 1;
      let pts = cells.map((k) => ({ x: -HALF + (k % GN) * G, z: -HALF + ((k / GN) | 0) * G }));
      pts[0] = { x: A.x, z: A.z };
      pts[pts.length - 1] = { x: B.x, z: B.z };
      pts = resample(chaikin(pts, 3), 4);
      this.roads.push({ a: aId, b: bId, points: pts, halfW: 3 });
    }
  }

  // town plans: streets, plots, gates; approach roads clipped at the walls
  planTowns() {
    SETTLEMENTS.forEach((s, i) => {
      const plan = planSettlement(this, s, SEED * 31 + i * 101);
      clipRoadsAtGates(this, s, plan);
      s.plan = plan;
      for (const st of plan.streets) this.roads.push({ a: s.id, b: s.id, points: st.points, halfW: st.halfW, street: true, town: s.id, walled: !!s.walls });
      for (const p of plan.plots) this.exclusions.push({ x: p.x, z: p.z, r: Math.hypot(p.w, p.d) / 2 + 1 });
    });
  }

  // roads that cross the river close to an existing crossing share its bridge
  snapCrossings() {
    const crossings = [];
    for (const road of this.roads) {
      if (road.street) continue;
      for (let guard = 0; guard < 6; guard++) {
        const p = road.points, n = p.length;
        let changed = false;
        for (let i = 0; i < n; i++) {
          if (this.riverDist(p[i].x, p[i].z) >= 5) continue;
          let ia = i, ib = i;
          while (ib < n - 1 && this.riverDist(p[ib + 1].x, p[ib + 1].z) < 5) ib++;
          while (ia > 0 && this.riverDist(p[ia].x, p[ia].z) < 11) ia--;
          while (ib < n - 1 && this.riverDist(p[ib].x, p[ib].z) < 11) ib++;
          const mx = (p[ia].x + p[ib].x) / 2, mz = (p[ia].z + p[ib].z) / 2;
          const ex = crossings.find((c) => Math.hypot(c.mx - mx, c.mz - mz) < 60);
          if (ex && !(Math.hypot(ex.a.x - p[ia].x, ex.a.z - p[ia].z) + Math.hypot(ex.b.x - p[ib].x, ex.b.z - p[ib].z) < 2 || Math.hypot(ex.b.x - p[ia].x, ex.b.z - p[ia].z) + Math.hypot(ex.a.x - p[ib].x, ex.a.z - p[ib].z) < 2)) {
            const flip = Math.hypot(ex.a.x - p[ia].x, ex.a.z - p[ia].z) > Math.hypot(ex.b.x - p[ia].x, ex.b.z - p[ia].z);
            const e1 = flip ? ex.b : ex.a, e2 = flip ? ex.a : ex.b;
            road.points = resample([...p.slice(0, ia), { x: e1.x, z: e1.z }, { x: e2.x, z: e2.z }, ...p.slice(ib + 1)], 4);
            changed = true;
            break;
          }
          if (!ex) crossings.push({ mx, mz, a: { x: p[ia].x, z: p[ia].z }, b: { x: p[ib].x, z: p[ib].z } });
          i = ib;
        }
        if (!changed) break;
      }
    }
  }

  roadHeights() {
    // heights along each road
    for (const road of this.roads) {
      const p = road.points;
      const n = p.length;
      const deck = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        p[i].y = this.height(p[i].x, p[i].z);
        const rd = this.riverDist(p[i].x, p[i].z);
        p[i].bridge = rd < 5;
        if (rd < 22) {
          const L = this.sampleArr(this.riverL, p[i].x, p[i].z);
          deck[i] = L + 3.4;
        } else deck[i] = -BIG;
        p[i].y = Math.max(p[i].y, deck[i]);
      }
      for (let pass = 0; pass < (road.street ? 1 : 4); pass++) {
        const Y = p.map((q) => q.y);
        for (let i = 1; i < n - 1; i++) {
          let s = 0, c = 0;
          for (let k = -6; k <= 6; k++) { const q = clamp(i + k, 0, n - 1); s += Y[q]; c++; }
          p[i].y = Math.max(s / c, deck[i]);
        }
      }
      // collect bridges (contiguous runs of bridge points)
      let runStart = -1;
      for (let i = 0; i <= n; i++) {
        const isB = i < n && p[i].bridge;
        if (isB && runStart < 0) runStart = i;
        if (!isB && runStart >= 0) {
          // extend each end until it is well clear of the water
          let ia = Math.max(0, runStart - 2), ib = Math.min(n - 1, i + 1);
          while (ia > 0 && this.riverDist(p[ia].x, p[ia].z) < 11) ia--;
          while (ib < n - 1 && this.riverDist(p[ib].x, p[ib].z) < 11) ib++;
          const a = p[ia], b = p[ib];
          const exists = this.bridges.some((br) => Math.hypot(br.cx - (a.x + b.x) / 2, br.cz - (a.z + b.z) / 2) < 30);
          if (!exists) {
            const L = this.sampleArr(this.riverL, (a.x + b.x) / 2, (a.z + b.z) / 2);
            this.bridges.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, cx: (a.x + b.x) / 2, cz: (a.z + b.z) / 2, y: Math.max(a.y, b.y, L + 3.4), water: L });
          }
          runStart = -1;
        }
      }
    }
  }

  // raise road profiles into ramps that meet each bridge deck
  rampBridges() {
    for (const road of this.roads) {
      for (const br of this.bridges) {
        for (const p of road.points) {
          const [d] = distToSegment(p.x, p.z, br.ax, br.az, br.bx, br.bz);
          if (d > 45) continue;
          p.y = Math.max(p.y, br.y - 0.05 - Math.max(0, d - 2) * 0.11);
        }
      }
    }
  }

  // raise the banks at each end of a bridge to meet its deck
  bridgeEmbankments() {
    for (const br of this.bridges) {
      const dx = br.bx - br.ax, dz = br.bz - br.az, l = Math.hypot(dx, dz) || 1;
      const ax = br.ax - (dx / l) * 6, az = br.az - (dz / l) * 6, bx = br.bx + (dx / l) * 6, bz = br.bz + (dz / l) * 6;
      this.forRadius(br.cx, br.cz, l / 2 + 40, (k, px, pz) => {
        if (this.riverD[k] < this.riverW[k] + 3) return;
        const [d] = distToSegment(px, pz, ax, az, bx, bz);
        if (d > 30) return;
        const target = br.y - 0.12 - Math.max(0, d - 4) * 0.25;
        if (this.h[k] < target) this.h[k] = lerp(this.h[k], target, 1 - smoothstep(14, 30, d));
      });
    }
  }

  carveRoads() {
    const N = this.N;
    const roadY = new Float32Array(N * N);
    const REACH = 13;
    for (const road of this.roads) {
      const p = road.points;
      const wOff = road.halfW - 3;
      for (let s = 0; s < p.length - 1; s++) {
        const a = p[s], b = p[s + 1];
        const i0 = clamp(Math.floor((Math.min(a.x, b.x) - REACH + HALF) / CELL), 0, N - 1);
        const i1 = clamp(Math.ceil((Math.max(a.x, b.x) + REACH + HALF) / CELL), 0, N - 1);
        const j0 = clamp(Math.floor((Math.min(a.z, b.z) - REACH + HALF) / CELL), 0, N - 1);
        const j1 = clamp(Math.ceil((Math.max(a.z, b.z) + REACH + HALF) / CELL), 0, N - 1);
        for (let j = j0; j <= j1; j++) {
          const pz = -HALF + j * CELL;
          for (let i = i0; i <= i1; i++) {
            const px = -HALF + i * CELL;
            const [d0, t] = distToSegment(px, pz, a.x, a.z, b.x, b.z);
            const d = d0 - wOff;
            const k = j * N + i;
            if (d < this.roadD[k]) { this.roadD[k] = d; roadY[k] = lerp(a.y, b.y, t); this.roadStreet[k] = road.walled ? 2 : road.street ? 1 : 0; }
          }
        }
      }
    }
    for (let k = 0; k < N * N; k++) {
      const d = this.roadD[k];
      if (d > REACH) continue;
      let w = 1 - smoothstep(3.2, REACH, d);
      const rw = this.riverW[k];
      w *= smoothstep(rw + 1, rw + 9, this.riverD[k]);
      if (w > 0) this.h[k] = lerp(this.h[k], roadY[k] - 0.05, w);
    }
  }

  // ---- auto placed points of interest ----
  minDistTo(list, x, z) {
    let m = BIG;
    for (const p of list) m = Math.min(m, Math.hypot(p.x - x, p.z - z));
    return m;
  }

  placeSites() {
    const rng = this.rng;
    const all = () => [...SETTLEMENTS, ...this.sites];
    this.sites = [];
    const names = Object.fromEntries(Object.entries(NAME_POOLS).map(([k, v]) => [k, [...v]]));
    const takeName = (type) => names[type].shift() || `${LOCATION_STYLE[type].label}`;
    const inBounds = (x, z, m = 300) => Math.abs(x) < HALF - m && Math.abs(z) < HALF - m;
    const dry = (x, z) => this.height(x, z) > 3 && this.riverDist(x, z) > 25 && Math.hypot(x - this.lake.x, z - this.lake.z) > this.lake.r + 60;

    const pickBest = (type, count, gen, minSpacing, minSettle) => {
      for (let n = 0; n < count; n++) {
        let best = null, bestScore = -BIG;
        for (let tries = 0; tries < 500; tries++) {
          const c = gen();
          if (!c || !inBounds(c.x, c.z)) continue;
          if (this.minDistTo(SETTLEMENTS, c.x, c.z) < minSettle) continue;
          if (this.minDistTo(this.sites.filter((s) => s.type === type), c.x, c.z) < minSpacing) continue;
          if (this.minDistTo(this.sites, c.x, c.z) < 140) continue;
          if (c.score > bestScore) { bestScore = c.score; best = c; }
        }
        if (best) this.sites.push({ ...best, type, name: takeName(type), id: `${type}_${n}` });
      }
    };

    const randomRoadPoint = () => {
      const r = rng.pick(this.roads);
      const i = rng.int(0, r.points.length - 2);
      const a = r.points[i], b = r.points[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      return { x: a.x, z: a.z, nx: -dz / l, nz: dx / l };
    };

    // watchtowers: prominent spots near roads
    pickBest('watchtower', AUTO_COUNTS.watchtower, () => {
      const p = randomRoadPoint();
      const off = rng.float(35, 220) * (rng.chance(0.5) ? 1 : -1);
      const x = p.x + p.nx * off, z = p.z + p.nz * off;
      if (!dry(x, z) || this.slope(x, z) > 0.32) return null;
      if (this.roadDist(x, z) < 18) return null;
      const h = this.height(x, z);
      if (h > this.snowLine(x, z) - 20) return null;
      let avg = 0;
      for (let a = 0; a < 8; a++) avg += this.height(x + Math.cos(a) * 120, z + Math.sin(a) * 120);
      avg /= 8;
      return { x, z, score: h - avg + rng.float(0, 6) };
    }, 700, 380);

    // caves: steep mountain flanks
    pickBest('cave', AUTO_COUNTS.cave, () => {
      const x = rng.float(-HALF + 400, HALF - 400), z = rng.float(-HALF + 400, HALF - 400);
      const h = this.height(x, z);
      if (h < 25 || h > 520) return null;
      const s = this.slope(x, z);
      if (s < 0.75 || s > 2.2) return null;
      // walk downhill to the foot of the slope
      let px = x, pz = z;
      for (let k = 0; k < 40; k++) {
        const nrm = this.normal(px, pz);
        const l = Math.hypot(nrm.x, nrm.z) || 1;
        px += (nrm.x / l) * 3; pz += (nrm.z / l) * 3;
        if (this.slope(px, pz) < 0.4) break;
      }
      if (this.slope(px, pz) > 0.5 || !dry(px, pz)) return null;
      if (this.roadDist(px, pz) < 30) return null;
      // direction into the hill = uphill from the pad
      const ux = x - px, uz = z - pz, ul = Math.hypot(ux, uz);
      if (ul < 6) return null;
      const yaw = Math.atan2(ux / ul, uz / ul);
      // ensure the cliff rises behind the mouth
      const behind = this.height(px + (ux / ul) * 14, pz + (uz / ul) * 14) - this.height(px, pz);
      if (behind < 7) return null;
      return { x: px, z: pz, yaw, score: behind + rng.float(0, 5) };
    }, 650, 350);

    // bandit camps: forested, away from towns and roads
    pickBest('camp', AUTO_COUNTS.camp, () => {
      const x = rng.float(-HALF + 400, HALF - 400), z = rng.float(-HALF + 400, HALF - 400);
      if (!dry(x, z) || this.slope(x, z) > 0.22) return null;
      const rd = this.roadDist(x, z);
      if (rd < 110 || rd > 1100) return null;
      const h = this.height(x, z);
      if (h > this.snowLine(x, z) - 30) return null;
      let best = 1e9, openAngle = 0;
      for (let a = 0; a < Math.PI * 2; a += 0.2) {
        const d = this.roadDist(x + Math.cos(a) * 200, z + Math.sin(a) * 200);
        if (d < best) { best = d; openAngle = a; }
      }
      return { x, z, openAngle, score: this.forestMask(x, z) * 0.6 + this.mountain(x, z)[1] * 0.9 + rng.float(0, 0.4) };
    }, 600, 450);

    pickBest('ruins', AUTO_COUNTS.ruins, () => {
      const x = rng.float(-HALF + 400, HALF - 400), z = rng.float(-HALF + 400, HALF - 400);
      if (!dry(x, z) || this.slope(x, z) > 0.25) return null;
      if (this.roadDist(x, z) < 60) return null;
      const h = this.height(x, z);
      if (h > this.snowLine(x, z) - 10) return null;
      return { x, z, score: h * 0.02 + rng.float(0, 1) };
    }, 700, 420);

    pickBest('stones', AUTO_COUNTS.stones, () => {
      const x = rng.float(-HALF + 400, HALF - 400), z = rng.float(-HALF + 400, HALF - 400);
      if (!dry(x, z) || this.slope(x, z) > 0.18) return null;
      if (this.roadDist(x, z) < 40) return null;
      return { x, z, score: (1 - this.forestMask(x, z)) + rng.float(0, 0.4) };
    }, 900, 400);

    pickBest('shrine', AUTO_COUNTS.shrine, () => {
      const p = randomRoadPoint();
      const off = rng.float(10, 16) * (rng.chance(0.5) ? 1 : -1);
      const x = p.x + p.nx * off, z = p.z + p.nz * off;
      if (!dry(x, z) || this.slope(x, z) > 0.3) return null;
      const yaw = Math.atan2(-p.nx * Math.sign(off), -p.nz * Math.sign(off));
      return { x, z, yaw, score: rng.float(0, 1) };
    }, 650, 260);

    // farms: open flat land near villages
    const farmers = SETTLEMENTS.filter((s) => s.type !== 'castle');
    pickBest('farm', AUTO_COUNTS.farm, () => {
      const s = rng.pick(farmers);
      const a = rng.float(0, Math.PI * 2), r = s.r + rng.float(160, 420);
      const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
      if (!dry(x, z) || this.slope(x, z) > 0.12) return null;
      const rd = this.roadDist(x, z);
      if (rd < 30 || rd > 260) return null;
      if (this.height(x, z) > this.snowLine(x, z) - 60) return null;
      return { x, z, score: -this.slope(x, z) * 10 + rng.float(0, 1) };
    }, 260, 200);

    // peaks: highest points across ranges
    const peaks = [];
    for (let t = 0; t < 4000; t++) {
      const x = rng.float(-HALF + 350, HALF - 350), z = rng.float(-HALF + 350, HALF - 350);
      peaks.push({ x, z, h: this.height(x, z) });
    }
    peaks.sort((a, b) => b.h - a.h);
    const chosen = [];
    for (const p of peaks) {
      if (chosen.length >= PEAK_NAMES.length) break;
      if (Math.abs(p.x) > HALF - 700 || Math.abs(p.z) > HALF - 700) continue; // skip the boundary walls
      if (chosen.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > 900)) chosen.push(p);
    }
    // climb each to its local summit
    for (const p of chosen) {
      for (let k = 0; k < 60; k++) {
        let bx = p.x, bz = p.z, bh = this.height(p.x, p.z);
        for (let a = 0; a < 8; a++) {
          const x = p.x + Math.cos(a * Math.PI / 4) * 8, z = p.z + Math.sin(a * Math.PI / 4) * 8;
          const h = this.height(x, z);
          if (h > bh) { bh = h; bx = x; bz = z; }
        }
        if (bx === p.x && bz === p.z) break;
        p.x = bx; p.z = bz;
      }
    }
    chosen.forEach((p, i) => this.sites.push({ x: p.x, z: p.z, type: 'peak', name: PEAK_NAMES[i], id: `peak_${i}` }));
  }

  // ---- footpaths from the road network up to peaks, caves, camps and ruins ----
  routeTrails() {
    const G = 8, GN = Math.floor(WORLD_SIZE / G) + 1;
    const targets = this.sites.filter((t) => ['peak', 'cave', 'camp', 'ruins', 'stones', 'watchtower'].includes(t.type) && this.roadDist(t.x, t.z) > 35);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [1, 2], [-2, 1], [-1, 2], [2, -1], [1, -2], [-2, -1], [-1, -2]];
    const H = new Float32Array(GN * GN), goal = new Uint8Array(GN * GN), block = new Uint8Array(GN * GN), rdist = new Float32Array(GN * GN);
    const walled = SETTLEMENTS.filter((st) => st.walls);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = -HALF + i * G, z = -HALF + j * G, k = j * GN + i;
      H[k] = this.height(x, z);
      if (Math.abs(x) > HALF - 60 || Math.abs(z) > HALF - 60 || H[k] < 0.8 || this.riverDist(x, z) < 4) block[k] = 1;
      if (Math.hypot(x - this.lake.x, z - this.lake.z) < this.lake.r * 1.18 + 70 && H[k] < this.lake.level + 0.5) block[k] = 1;
      for (const st of walled) if (Math.abs(x - st.x) < st.r + 14 && Math.hypot(x - st.x, z - st.z) < st.r + 10) block[k] = 1;
      rdist[k] = this.roadDist(x, z);
      if (rdist[k] < 4 && !block[k]) goal[k] = 1;
    }
    // keep paths out of camps, towers, farms and ruins (except at their own entrance)
    const siteR = { camp: 31, watchtower: 8, ruins: 13, stones: 11, shrine: 4, farm: 30, cave: 0, peak: 0 };
    const siteCells = new Map();
    for (const st of this.sites) {
      const r = siteR[st.type];
      if (!r) continue;
      const cells = [];
      for (let j = Math.floor((st.z - r + HALF) / G); j <= Math.ceil((st.z + r + HALF) / G); j++) for (let i = Math.floor((st.x - r + HALF) / G); i <= Math.ceil((st.x + r + HALF) / G); i++) {
        if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
        if (Math.hypot(-HALF + i * G - st.x, -HALF + j * G - st.z) < r) { const k = j * GN + i; if (!block[k]) { block[k] = 2; cells.push(k); } }
      }
      siteCells.set(st, cells);
    }
    const g = new Float32Array(GN * GN), came = new Int32Array(GN * GN), stamp = new Int32Array(GN * GN);
    let run = 0;
    for (const tg of targets) {
      run++;
      // aim for the entrance: camps through their gap, towers to the foot of the stairs
      let tx = tg.x, tz = tg.z;
      if (tg.type === 'camp') { tx = tg.x + Math.cos(tg.openAngle) * 34; tz = tg.z + Math.sin(tg.openAngle) * 34; }
      if (tg.type === 'ruins' || tg.type === 'stones' || tg.type === 'watchtower') for (const k of siteCells.get(tg) || []) block[k] = 0;
      const si = clamp(Math.round((tx + HALF) / G), 0, GN - 1), sj = clamp(Math.round((tz + HALF) / G), 0, GN - 1);
      const start = sj * GN + si;
      const heap = new MinHeap();
      stamp[start] = run; g[start] = 0; came[start] = -1;
      heap.push(start, 0);
      let found = -1, expanded = 0;
      while (heap.size && expanded < 400000) {
        const cur = heap.pop();
        if (stamp[cur] === -run) continue;
        if (goal[cur]) { found = cur; break; }
        const gc = g[cur];
        stamp[cur] = -run; expanded++;
        const ci = cur % GN, cj = (cur / GN) | 0;
        // the last few cells of this path, to keep it from looping back on itself
        const anc = [];
        for (let a = came[cur], n2 = 0; a >= 0 && n2 < 4 && stamp[a] === -run; a = came[a], n2++) anc.push(a % GN, (a / GN) | 0);
        for (const [di, dj] of dirs) {
          const ni = ci + di, nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) continue;
          const nk = nj * GN + ni;
          if (block[nk] || stamp[nk] === -run) continue;
          // no hairpins: a path may not fold back next to where it just was
          let fold = false;
          for (let q = 0; q < anc.length; q += 2) if (Math.max(Math.abs(ni - anc[q]), Math.abs(nj - anc[q + 1])) <= 1) { fold = true; break; }
          if (fold) continue;
          const len = Math.hypot(di, dj) * G;
          const sl = Math.abs(H[nk] - H[cur]) / len;
          const ng = gc + len * (1 + 18 * sl * sl + (sl > 0.45 ? 400 * (sl - 0.45) : 0) + (sl > 0.9 ? 3000 : 0));
          if (stamp[nk] !== run || ng < g[nk]) {
            stamp[nk] = run; g[nk] = ng; came[nk] = cur;
            heap.push(nk, ng + rdist[nk] * 0.6);
          }
        }
      }
      if (tg.type === 'ruins' || tg.type === 'stones' || tg.type === 'watchtower') for (const k of siteCells.get(tg) || []) block[k] = 2;
      if (found < 0) continue;
      const cells = [];
      for (let c = found, guard = 0; c !== -1 && guard < 20000; c = came[c], guard++) { cells.push(c); if (c === start) break; }
      for (const c of cells) goal[c] = 1; // later trails can join this one
      let pts = cells.map((k) => ({ x: -HALF + (k % GN) * G, z: -HALF + ((k / GN) | 0) * G }));
      pts = resample(chaikin(pts, 1), 3);
      for (const p of pts) p.y = this.height(p.x, p.z);
      for (let pass = 0; pass < 2; pass++) {
        const Y = pts.map((q) => q.y);
        for (let i = 1; i < pts.length - 1; i++) {
          let sum = 0, c = 0;
          for (let k = -2; k <= 2; k++) { sum += Y[clamp(i + k, 0, pts.length - 1)]; c++; }
          pts[i].y = sum / c;
        }
      }
      // limit the grade so every path is walkable: the path cuts into steep ground where needed
      const GMAX = 0.5;
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 1; i < pts.length; i++) { const ds = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); pts[i].y = clamp(pts[i].y, pts[i - 1].y - GMAX * ds, pts[i - 1].y + GMAX * ds); }
        for (let i = pts.length - 2; i >= 0; i--) { const ds = Math.hypot(pts[i].x - pts[i + 1].x, pts[i].z - pts[i + 1].z); pts[i].y = clamp(pts[i].y, pts[i + 1].y - GMAX * ds, pts[i + 1].y + GMAX * ds); }
      }
      const tr = { to: tg.id, points: pts };
      // a sharp summit gets a small level top where the path arrives
      if (tg.type === 'peak') {
        const end = pts[pts.length - 1];
        this.flattenTo(tg.x, tg.z, 7, end.y, 9);
        for (let i = pts.length - 1; i >= 0 && Math.hypot(pts[i].x - tg.x, pts[i].z - tg.z) < 16; i--) pts[i].y = Math.min(pts[i].y, end.y);
      }
      this.trails.push(tr);
      this.carveTrail(tr);
      // later trails see this one in the terrain
      for (const c of cells) H[c] = this.height(-HALF + (c % GN) * G, -HALF + ((c / GN) | 0) * G);
      tg.trail = true;
    }
  }

  carveTrail(tr) {
    const N = this.N, REACH = 13;
    const p = tr.points;
    const near = new Map();
    for (let s2 = 0; s2 < p.length - 1; s2++) {
      const a = p[s2], b = p[s2 + 1];
      const i0 = clamp(Math.floor((Math.min(a.x, b.x) - REACH + HALF) / CELL), 0, N - 1), i1 = clamp(Math.ceil((Math.max(a.x, b.x) + REACH + HALF) / CELL), 0, N - 1);
      const j0 = clamp(Math.floor((Math.min(a.z, b.z) - REACH + HALF) / CELL), 0, N - 1), j1 = clamp(Math.ceil((Math.max(a.z, b.z) + REACH + HALF) / CELL), 0, N - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const [d, t] = distToSegment(-HALF + i * CELL, -HALF + j * CELL, a.x, a.z, b.x, b.z);
        const k = j * N + i;
        const cur = near.get(k);
        if (!cur || d < cur[0]) near.set(k, [d, lerp(a.y, b.y, t)]);
      }
    }
    for (const [k, [d, y]] of near) {
      if (d > REACH) continue;
      // where another path is already closer, leave it alone
      if (this.trailD[k] < d - 0.5) continue;
      // flat tread ~4 m wide, then banks whose width grows with the depth of the cut
      const depth = Math.abs(this.h[k] - y);
      const bank = 3.4 + Math.min(REACH - 3.4, depth * 0.9);
      const w = (1 - smoothstep(2.6, bank, d)) * smoothstep(this.riverW[k] + 1, this.riverW[k] + 6, this.riverD[k]);
      this.h[k] = lerp(this.h[k], y, w);
      if (d < this.trailD[k]) this.trailD[k] = d;
    }
  }

  trailDist(x, z) { return this.sampleArr(this.trailD, x, z); }

  applyPads() {
    const padR = { watchtower: 12, camp: 26, ruins: 22, stones: 14, shrine: 6, farm: 34, cave: 9 };
    for (const s of this.sites) {
      if (s.type === 'peak') continue;
      const r = padR[s.type];
      let target = this.height(s.x, s.z);
      if (s.type !== 'cave') {
        let sum = 0, c = 0;
        for (let a = 0; a < 12; a++) { sum += this.height(s.x + Math.cos(a) * r * 0.6, s.z + Math.sin(a) * r * 0.6); c++; }
        target = (target + sum / c) / 2;
      }
      s.y = target;
      this.flattenTo(s.x, s.z, r, target, r * 0.9, true);
      this.exclusions.push({ x: s.x, z: s.z, r: r + 4 });
    }
    // refresh settlement heights (roads/rivers might have nudged them)
    for (const s of SETTLEMENTS) s.y = this.height(s.x, s.z);
  }

  paintSplat() {
    const N = this.N, S = this.splat;
    for (let j = 0; j < N; j++) {
      const z = -HALF + j * CELL;
      for (let i = 0; i < N; i++) {
        const x = -HALF + i * CELL;
        const k = j * N + i;
        const o = k * 4;
        const rd = this.roadD[k];
        const road = rd < 6 ? 1 - smoothstep(2.0, 4.0, rd) : 0;
        S[o] = Math.round(255 * road);
        let g = 0;
        const rv = this.riverD[k] - this.riverW[k];
        if (rv < 6 && this.h[k] > -1.5) g = Math.max(g, 1 - smoothstep(1, 6, rv));
        const street = this.roadStreet[k];
        if (street === 0) g = Math.max(g, (1 - smoothstep(4.5, 8, rd)) * 0.35); // worn verges on country roads
        if (street === 2) g = Math.max(g, road); // cobbled streets inside the walls
        const td = this.trailD[k];
        if (td < 3) g = Math.max(g, (1 - smoothstep(0.9, 2.1, td)) * 0.92);
        S[o + 1] = Math.round(255 * g);
        S[o + 3] = Math.round(255 * this.forestMask(x, z));
      }
    }
    for (const s of SETTLEMENTS) {
      const plan = s.plan;
      this.forRadius(s.x, s.z, s.r * 1.6, (k, px, pz, d) => {
        const o = k * 4;
        this.splat[o + 3] = Math.round(this.splat[o + 3] * smoothstep(s.r * 1.05, s.r * 1.6, d));
        if (d > s.r * 1.1) return;
        // cobbled market plaza
        const pd = Math.hypot(px - plan.plaza.x, pz - plan.plaza.z);
        if (pd < plan.plaza.r + 2) {
          const v = 1 - smoothstep(plan.plaza.r - 1, plan.plaza.r + 2, pd);
          this.splat[o] = Math.max(this.splat[o], Math.round(255 * v));
          if (s.type !== 'hamlet') this.splat[o + 1] = Math.max(this.splat[o + 1], Math.round(255 * v));
        }
        // castle courtyard
        if (plan.keep) {
          const kd = Math.hypot(px - plan.keep.x, pz - plan.keep.z);
          if (kd < plan.keep.r + 2) {
            const v = 1 - smoothstep(plan.keep.r - 2, plan.keep.r + 2, kd);
            this.splat[o + 1] = Math.max(this.splat[o + 1], Math.round(255 * v * 0.8));
          }
        }
        // just inside the walls, a worn track
        if (plan.walled && d > s.r - 6 && d < s.r + 3) this.splat[o + 1] = Math.max(this.splat[o + 1], 150);
      });
      // trodden yards in front of doors
      for (const p of plan.plots) {
        const c = Math.cos(p.rot), sn = Math.sin(p.rot);
        const fx = p.x + (p.d / 2 + 1.2) * sn, fz = p.z + (p.d / 2 + 1.2) * c;
        this.forRadius(fx, fz, 2.4, (k, px, pz, d) => {
          const o = k * 4;
          this.splat[o + 1] = Math.max(this.splat[o + 1], Math.round(255 * (1 - d / 2.4) * 0.5));
        });
      }
    }
    for (const s of this.sites) {
      if (s.type === 'peak') continue;
      const r = { watchtower: 10, camp: 24, ruins: 18, stones: 10, shrine: 4, farm: 26, cave: 8 }[s.type];
      this.forRadius(s.x, s.z, r, (k, px, pz, d) => {
        const o = k * 4;
        const g = 1 - smoothstep(r * 0.4, r, d + this.n3.noise(px * 0.05, pz * 0.05) * r * 0.3);
        this.splat[o + 1] = Math.max(this.splat[o + 1], Math.round(255 * g * 0.7));
      });
    }
  }

  makeFields() {
    const rng = new RNG(SEED + 99);
    const owners = [
      ...SETTLEMENTS.filter((s) => s.type === 'hamlet' || s.type === 'village' || s.type === 'town' || s.type === 'port').map((s) => ({ x: s.x, z: s.z, r: s.r, n: s.type === 'hamlet' ? 10 : 7 })),
      ...this.sites.filter((s) => s.type === 'farm').map((s) => ({ x: s.x, z: s.z, r: 30, n: 5 })),
    ];
    for (const o of owners) {
      let placed = 0;
      for (let t = 0; t < 120 && placed < o.n; t++) {
        const a = rng.float(0, Math.PI * 2), r = o.r * 1.15 + rng.float(20, o.r + 160);
        const cx = o.x + Math.cos(a) * r, cz = o.z + Math.sin(a) * r;
        const w = rng.float(30, 70), l = rng.float(40, 95), rot = rng.float(0, Math.PI);
        if (this.slope(cx, cz) > 0.12 || this.height(cx, cz) < 3) continue;
        if (this.roadDist(cx, cz) < Math.min(w, l) * 0.5 + 6) continue;
        if (this.riverDist(cx, cz) < 50) continue;
        if (this.minDistTo(SETTLEMENTS, cx, cz) < 0) continue;
        if (SETTLEMENTS.some((s) => Math.hypot(s.x - cx, s.z - cz) < s.r + Math.max(w, l) * 0.5)) continue;
        if (this.sites.some((s) => s.type !== 'farm' && Math.hypot(s.x - cx, s.z - cz) < 60 + l * 0.5)) continue;
        if (this.fields.some((f) => Math.hypot(f.x - cx, f.z - cz) < (f.l + l) * 0.45)) continue;
        if (Math.hypot(cx - this.lake.x, cz - this.lake.z) < this.lake.r + 80) continue;
        const crop = rng.pick(['wheat', 'wheat', 'barley', 'fallow', 'cabbage']);
        const f = { x: cx, z: cz, w, l, rot, crop };
        this.fields.push(f);
        placed++;
        const ca = Math.cos(rot), sa = Math.sin(rot);
        const R = Math.hypot(w, l) * 0.5 + 4;
        this.forRadius(cx, cz, R, (k, px, pz) => {
          const dx = px - cx, dz = pz - cz;
          const u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
          const e = Math.max(Math.abs(u) - w * 0.5, Math.abs(v) - l * 0.5);
          if (e < 2) {
            const val = 1 - smoothstep(-2, 2, e);
            const ofs = k * 4;
            if (this.roadD[k] < 4) return;
            this.splat[ofs + 2] = Math.max(this.splat[ofs + 2], Math.round(255 * val));
            this.splat[ofs + 3] = Math.round(this.splat[ofs + 3] * (1 - val));
          }
        });
        this.exclusions.push({ x: cx, z: cz, r: Math.min(w, l) * 0.5 });
        f.poly = true;
      }
    }
  }

  buildLocationList() {
    this.locations = [];
    for (const s of SETTLEMENTS) {
      this.locations.push({ id: s.id, name: s.name, type: s.type, x: s.x, z: s.z, y: s.y, r: s.r, desc: s.desc, ref: s });
      const k = s.plan && s.plan.keep;
      if (k && k.kind === 'castle') this.locations.push({ id: `${s.id}_keep`, name: k.name, type: 'castle', x: k.x, z: k.z, y: s.y, r: k.r, desc: `The lord's seat of ${s.name}.` });
    }
    for (const s of this.sites) this.locations.push({ id: s.id, name: s.name, type: s.type, x: s.x, z: s.z, y: this.height(s.x, s.z), r: 20, ref: s });
    this.locations.push({ id: 'mirrormere', name: this.lake.name, type: 'lake', x: this.lake.x, z: this.lake.z, y: this.lake.level, r: this.lake.r });
    for (const l of this.locations) l.discovered = false;
  }

  // Inside a settlement? returns the settlement or null
  settlementAt(x, z) {
    for (const s of SETTLEMENTS) if (Math.hypot(s.x - x, s.z - z) < s.r * 1.1) return s;
    return null;
  }
}

class MinHeap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(key, pri) {
    const k = this.k, p = this.p;
    let i = k.length;
    k.push(key); p.push(pri);
    while (i > 0) {
      const par = (i - 1) >> 1;
      if (p[par] <= p[i]) break;
      [k[par], k[i]] = [k[i], k[par]]; [p[par], p[i]] = [p[i], p[par]];
      i = par;
    }
  }
  pop() {
    const k = this.k, p = this.p;
    const top = k[0];
    const lk = k.pop(), lp = p.pop();
    if (k.length) {
      k[0] = lk; p[0] = lp;
      let i = 0;
      const n = k.length;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < n && p[l] < p[m]) m = l;
        if (r < n && p[r] < p[m]) m = r;
        if (m === i) break;
        [k[m], k[i]] = [k[i], k[m]]; [p[m], p[i]] = [p[i], p[m]];
        i = m;
      }
    }
    return top;
  }
}
