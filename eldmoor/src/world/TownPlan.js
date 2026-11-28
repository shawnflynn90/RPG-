// Lays out each settlement: gates where the roads arrive, a market plaza, radial and ring streets
// with grass verges, building plots lining the streets, and the lord's castle or hall at the rear.
// Walled settlements get their approach roads clipped at the gates; streets carry on inside.
import { RNG, distToSegment, resample, clamp } from '../core/math.js';

const TAU = Math.PI * 2;
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// separating-axis overlap test for two rotated rectangles {x,z,w,d,rot} (+ margin)
export function obbOverlap(a, b, margin = 0) {
  const axes = [];
  for (const r of [a, b]) {
    const c = Math.cos(r.rot), s = Math.sin(r.rot);
    axes.push([c, -s], [s, c]);
  }
  const corners = (r) => {
    const c = Math.cos(r.rot), s = Math.sin(r.rot), hw = r.w / 2 + margin / 2, hd = r.d / 2 + margin / 2;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [r.x + lx * c + lz * s, r.z - lx * s + lz * c]);
  };
  const ca = corners(a), cb = corners(b);
  for (const [ax, az] of axes) {
    let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
    for (const [x, z] of ca) { const p = x * ax + z * az; amin = Math.min(amin, p); amax = Math.max(amax, p); }
    for (const [x, z] of cb) { const p = x * ax + z * az; bmin = Math.min(bmin, p); bmax = Math.max(bmax, p); }
    if (amax < bmin || bmax < amin) return false;
  }
  return true;
}

function plotPoints(p) {
  const c = Math.cos(p.rot), s = Math.sin(p.rot), hw = p.w / 2, hd = p.d / 2;
  const pts = [];
  for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [0, -hd], [0, hd], [-hw, 0], [hw, 0], [0, 0]]) pts.push([p.x + lx * c + lz * s, p.z - lx * s + lz * c]);
  return pts;
}

export function planSettlement(world, s, seed) {
  const rng = new RNG(seed);
  const R = s.r;
  const walled = !!s.walls;
  const plan = { streets: [], plots: [], gates: [], wallR: R, walled, plaza: null, keep: null };

  // ---- gates: where network roads meet the town circle ----
  const raw = [];
  for (const road of world.roads) {
    if (road.a !== s.id && road.b !== s.id) continue;
    const fromStart = road.a === s.id;
    const pts = fromStart ? road.points : [...road.points].reverse();
    const idx = pts.findIndex((p) => Math.hypot(p.x - s.x, p.z - s.z) >= R);
    if (idx < 0) continue;
    const p = pts[idx];
    raw.push({ angle: Math.atan2(p.z - s.z, p.x - s.x), road, fromStart });
  }
  for (const g of raw) {
    const near = plan.gates.find((q) => angDiff(q.angle, g.angle) < 0.4);
    if (near) { near.roads.push(g); continue; }
    plan.gates.push({ angle: g.angle, roads: [g] });
  }
  // a sea gate for ports
  if (s.type === 'port') {
    let best = null;
    for (let a = 0; a < TAU; a += 0.05) {
      const x = s.x + Math.cos(a) * R * 1.5, z = s.z + Math.sin(a) * R * 1.5;
      const h = world.height(x, z);
      if (!best || h < best.h) best = { a, h };
    }
    if (best && !plan.gates.some((g) => angDiff(g.angle, best.a) < 0.5)) plan.gates.push({ angle: best.a, roads: [], sea: true });
  }
  for (const g of plan.gates) { g.x = s.x + Math.cos(g.angle) * R; g.z = s.z + Math.sin(g.angle) * R; }

  // ---- the rear: the direction furthest from every gate, away from the sea ----
  let rear = 0, bestScore = -Infinity;
  for (let a = 0; a < TAU; a += 0.04) {
    let m = Math.PI;
    for (const g of plan.gates) m = Math.min(m, angDiff(a, g.angle));
    const wx = s.x + Math.cos(a) * R * 1.3, wz = s.z + Math.sin(a) * R * 1.3;
    const wet = world.height(wx, wz) < 1.5 || world.riverDist(wx, wz) < 10 ? 2 : 0;
    const score = m - wet;
    if (score > bestScore) { bestScore = score; rear = a; }
  }
  plan.rearAngle = rear;
  const ux = Math.cos(rear), uz = Math.sin(rear);

  // ---- plaza and the lord's seat ----
  const big = s.type === 'town' || s.type === 'port';
  const hamlet = s.type === 'hamlet';
  plan.plaza = { x: s.x, z: s.z, r: hamlet ? 11 : R * (big ? 0.15 : 0.17) };
  if (s.lord) {
    const kr = s.lord.kind === 'castle' ? R * (big ? 0.21 : 0.2) : R * 0.17;
    const kd = R - kr - 10;
    plan.keep = { x: s.x + ux * kd, z: s.z + uz * kd, r: kr, rot: Math.atan2(-ux, -uz), kind: s.lord.kind, name: s.lord.name };
  }

  // ---- streets ----
  const addStreet = (pts, halfW, kind) => {
    const pl = resample(pts, 4);
    if (pl.length < 2) return;
    plan.streets.push({ points: pl, halfW, kind });
  };
  const mainW = big ? 4.2 : hamlet ? 3 : 3.6;
  const sideW = big ? 3.2 : 2.8;
  const inKeep = (x, z, pad = 0) => plan.keep && Math.hypot(x - plan.keep.x, z - plan.keep.z) < plan.keep.r + pad;
  const wet = (x, z) => world.riverDist(x, z) < 4 || world.height(x, z) < 0.6;

  if (!hamlet) {
    // radial streets from each gate to the plaza
    plan.gates.forEach((g, i) => {
      const out = R + (walled ? 12 : 0);
      addStreet([{ x: s.x + Math.cos(g.angle) * out, z: s.z + Math.sin(g.angle) * out }, { x: s.x + Math.cos(g.angle) * plan.plaza.r * 0.7, z: s.z + Math.sin(g.angle) * plan.plaza.r * 0.7 }], i === 0 ? mainW : sideW + 0.4, 'gate');
    });
    // the castle road
    if (plan.keep) addStreet([{ x: s.x + ux * plan.plaza.r * 0.7, z: s.z + uz * plan.plaza.r * 0.7 }, { x: plan.keep.x - ux * (plan.keep.r - 2), z: plan.keep.z - uz * (plan.keep.r - 2) }], mainW, 'castle');
    // extra radial lanes to fill wide gaps
    const radials = [...plan.gates.map((g) => g.angle), ...(plan.keep ? [rear] : [])].sort((a, b) => a - b);
    const lanes = [];
    for (let i = 0; i < radials.length; i++) {
      const a0 = radials[i], a1 = i + 1 < radials.length ? radials[i + 1] : radials[0] + TAU;
      const gap = a1 - a0;
      const n = Math.floor(gap / 0.95);
      for (let k = 1; k <= n; k++) lanes.push(a0 + (gap * k) / (n + 1));
    }
    for (const a of lanes) {
      const pts = [];
      for (let r = plan.plaza.r * 0.7; r <= R - 14; r += 6) {
        const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
        if (inKeep(x, z, 10) || wet(x, z)) break;
        pts.push({ x, z });
      }
      if (pts.length > 3) addStreet(pts, sideW, 'lane');
    }
    // ring streets
    const rings = big ? [0.47, 0.74] : [0.6];
    for (const f of rings) {
      const rr = R * f;
      let cur = [];
      const flush = () => { if (cur.length > 3) addStreet(cur, sideW, 'ring'); cur = []; };
      for (let a = 0; a <= TAU + 0.001; a += 0.06) {
        const x = s.x + Math.cos(a + rear) * rr, z = s.z + Math.sin(a + rear) * rr;
        if (inKeep(x, z, 9) || wet(x, z)) { flush(); continue; }
        cur.push({ x, z });
      }
      flush();
    }
  } else {
    // hamlets: the through-roads are the street; add a short green lane
    for (const g of plan.gates) {
      addStreet([{ x: s.x + Math.cos(g.angle) * R, z: s.z + Math.sin(g.angle) * R }, { x: s.x, z: s.z }], mainW, 'gate');
    }
  }

  // ---- distance to any street (edge distance) ----
  const segs = [];
  for (const st of plan.streets) for (let i = 0; i < st.points.length - 1; i++) segs.push([st.points[i], st.points[i + 1], st.halfW]);
  const streetEdge = (x, z) => {
    let m = Infinity;
    for (const [a, b, hw] of segs) {
      if (Math.abs(a.x - x) > 40 && Math.abs(b.x - x) > 40) continue;
      if (Math.abs(a.z - z) > 40 && Math.abs(b.z - z) > 40) continue;
      m = Math.min(m, distToSegment(x, z, a.x, a.z, b.x, b.z)[0] - hw);
    }
    return m;
  };
  plan.streetEdge = streetEdge;

  const fits = (p) => {
    for (const [x, z] of plotPoints(p)) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d > R - (walled ? 5 : 0)) return false;
      if (d < plan.plaza.r + 1.5) return false;
      if (inKeep(x, z, 4)) return false;
      if (streetEdge(x, z) < 1.8) return false;
      if (world.riverDist(x, z) < 6 || world.height(x, z) < 1.2) return false;
    }
    for (const q of plan.plots) if (Math.hypot(q.x - p.x, q.z - p.z) < (q.w + q.d + p.w + p.d) * 0.6 && obbOverlap(p, q, 1.2)) return false;
    return true;
  };

  // ---- landmark buildings around the plaza ----
  const specials = hamlet ? [] : big ? ['chapel', 'tavern', 'smithy', 'store', 'bakery', 'stables', 'guild'] : ['chapel', 'tavern', 'smithy', 'store'];
  const SIZES = { chapel: [11, 21], tavern: [14, 10], smithy: [10, 8], store: [10, 8], bakery: [9, 8], stables: [14, 9], guild: [12, 9] };
  for (const kind of specials) {
    const [w, d] = SIZES[kind];
    let done = false;
    for (let t = 0; t < 80 && !done; t++) {
      const a = rng.float(0, TAU);
      const dist = plan.plaza.r + 2.5 + d / 2 + rng.float(0, 2);
      const p = { x: s.x + Math.cos(a) * dist, z: s.z + Math.sin(a) * dist, w, d, rot: Math.atan2(-Math.cos(a), -Math.sin(a)), kind };
      if (fits(p)) { plan.plots.push(p); done = true; }
    }
    // otherwise along any street
    if (!done) {
      for (let t = 0; t < 200 && !done; t++) {
        const st = rng.pick(plan.streets);
        const p = alongStreet(st, rng.float(0.1, 0.9), rng.chance(0.5) ? 1 : -1, w, d, 2.5);
        p.kind = kind;
        if (p && fits(p)) { plan.plots.push(p); done = true; }
      }
    }
  }

  // ---- houses and shops along every street ----
  function alongStreet(st, t, side, w, d, setback) {
    const P = st.points;
    const fi = t * (P.length - 1);
    const i = clamp(Math.floor(fi), 0, P.length - 2);
    const a = P[i], b = P[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    const f = fi - i;
    const cx = a.x + dx * f, cz = a.z + dz * f;
    const nx = (-dz / l) * side, nz = (dx / l) * side;
    const off = st.halfW + setback + d / 2;
    const x = cx + nx * off, z = cz + nz * off;
    // front (local +z) faces the street
    return { x, z, w, d, rot: Math.atan2(-nx, -nz) };
  }
  const order = [...plan.streets].sort((a, b) => b.halfW - a.halfW);
  for (const st of order) {
    let len = 0;
    for (let i = 0; i < st.points.length - 1; i++) len += Math.hypot(st.points[i + 1].x - st.points[i].x, st.points[i + 1].z - st.points[i].z);
    for (const side of [1, -1]) {
      let pos = rng.float(1, 4);
      while (pos < len - 3) {
        const w = rng.float(6.5, 10.5), d = rng.float(6, 8.5);
        const p = alongStreet(st, (pos + w / 2) / len, side, w, d, rng.float(2.2, 3.6));
        if (fits(p)) {
          p.kind = rng.chance(big ? 0.18 : 0.1) ? 'shop' : 'house';
          plan.plots.push(p);
          pos += w + rng.float(1.2, 3.2);
        } else pos += 2.5;
      }
    }
  }
  // hamlets: a few extra cottages off the road
  if (hamlet) {
    for (let t = 0; t < 120 && plan.plots.length < 12; t++) {
      const a = rng.float(0, TAU), rr = rng.float(18, R * 0.95);
      const p = { x: s.x + Math.cos(a) * rr, z: s.z + Math.sin(a) * rr, w: rng.float(7, 10), d: rng.float(5.5, 7.5), rot: Math.atan2(s.x - (s.x + Math.cos(a) * rr), s.z - (s.z + Math.sin(a) * rr)), kind: 'house' };
      if (fits(p)) plan.plots.push(p);
    }
  }
  return plan;
}

// Clip network roads at the walls of walled settlements so they end at the gates.
export function clipRoadsAtGates(world, s, plan) {
  if (!plan.walled) return;
  for (const g of plan.gates) {
    for (const r of g.roads) {
      const road = r.road;
      const R = plan.wallR + 12;
      const gx = s.x + Math.cos(g.angle) * R, gz = s.z + Math.sin(g.angle) * R;
      let pts = road.points;
      if (r.fromStart) {
        const idx = pts.findIndex((p) => Math.hypot(p.x - s.x, p.z - s.z) >= R + 8);
        pts = [{ x: gx, z: gz }, ...pts.slice(Math.max(0, idx))];
      } else {
        let idx = -1;
        for (let i = pts.length - 1; i >= 0; i--) if (Math.hypot(pts[i].x - s.x, pts[i].z - s.z) >= R + 8) { idx = i; break; }
        pts = [...pts.slice(0, idx + 1), { x: gx, z: gz }];
      }
      road.points = resample(pts, 4);
    }
  }
}
