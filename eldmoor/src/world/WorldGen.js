// Generates the kingdom: a 6 km heightmap shaped around authored features, a river, a lake,
// a routed road network, flattened settlements and auto-placed points of interest.
import {
  Simplex, RNG, clamp, lerp, smoothstep, distToSegment, chaikin, resample, catmullRom, sleep0,
} from '../core/math.js';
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
    progress(0.62, 'Paving the roads');
    await sleep0();
    this.rampBridges();
    this.carveRoads();
    this.buildRoadFar();
    progress(0.68, 'Charting the wilds');
    await sleep0();
    this.placeSites();
    this.applyPads();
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
      const detail = n3.ridged(wx * 0.004, wz * 0.004, 3);
      h += amp * (0.12 + 0.88 * Math.pow(r, 1.35)) + detail * 22 * mask;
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
      if (s.type === 'castle') target = this.height(s.x, s.z) - 1.5;
      if (s.type === 'port') target = Math.max(3.5, target);
      target = Math.max(target, 4);
      s.y = target;
      this.flattenTo(s.x, s.z, s.r * 0.9, target, s.type === 'castle' ? s.r * 0.7 : s.r * 0.9);
      this.exclusions.push({ x: s.x, z: s.z, r: s.r * 1.05 });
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
      for (let pass = 0; pass < 4; pass++) {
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
          const a = p[Math.max(0, runStart - 4)], b = p[Math.min(n - 1, i + 3)];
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

  carveRoads() {
    const N = this.N;
    const roadY = new Float32Array(N * N);
    const REACH = 13;
    for (const road of this.roads) {
      const p = road.points;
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
            const [d, t] = distToSegment(px, pz, a.x, a.z, b.x, b.z);
            const k = j * N + i;
            if (d < this.roadD[k]) { this.roadD[k] = d; roadY[k] = lerp(a.y, b.y, t); }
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
      if (rd < 110 || rd > 700) return null;
      const h = this.height(x, z);
      if (h > this.snowLine(x, z) - 30) return null;
      return { x, z, score: this.forestMask(x, z) + rng.float(0, 0.3) };
    }, 650, 480);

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
    const greyspire = RANGES.find((r) => r.name === 'Greyspire Massif');
    // Greyspire first: highest point in the massif
    const gs = peaks.filter((p) => Math.hypot(p.x - greyspire.x, p.z - greyspire.z) < greyspire.r * 0.6)[0];
    if (gs) chosen.push(gs);
    for (const p of peaks) {
      if (chosen.length >= PEAK_NAMES.length) break;
      if (chosen.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > 1300)) chosen.push(p);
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
        S[o] = rd < 6 ? Math.round(255 * (1 - smoothstep(2.0, 4.2, rd))) : 0;
        let g = 0;
        const rv = this.riverD[k] - this.riverW[k];
        if (rv < 6 && this.h[k] > -1.5) g = Math.max(g, 1 - smoothstep(1, 6, rv));
        g = Math.max(g, (1 - smoothstep(5, 9, rd)) * 0.35); // worn verges
        S[o + 1] = Math.round(255 * g);
        S[o + 3] = Math.round(255 * this.forestMask(x, z));
      }
    }
    // settlement ground: packed dirt and cobbled plazas
    for (const s of SETTLEMENTS) {
      this.forRadius(s.x, s.z, s.r * 1.1, (k, px, pz, d) => {
        const n = this.n3.noise(px * 0.03, pz * 0.03) * 0.25;
        const g = 1 - smoothstep(s.r * 0.35, s.r * 1.05, d + n * s.r * 0.4);
        const o = k * 4;
        this.splat[o + 1] = Math.max(this.splat[o + 1], Math.round(255 * g * 0.85));
        if (d < s.r * 0.22 && s.type !== 'hamlet') this.splat[o] = Math.max(this.splat[o], Math.round(255 * (1 - smoothstep(s.r * 0.17, s.r * 0.22, d))));
        this.splat[o + 3] = Math.round(this.splat[o + 3] * smoothstep(s.r * 0.8, s.r * 1.6, d));
      });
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
    for (const s of SETTLEMENTS) this.locations.push({ id: s.id, name: s.name, type: s.type, x: s.x, z: s.z, y: s.y, r: s.r, desc: s.desc, ref: s });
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
