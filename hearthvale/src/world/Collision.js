// Simple, fast collision world: circles (trees, posts, towers) and oriented boxes (walls, houses,
// steps, floors, furniture) in a spatial hash. Boxes double as ground you can stand on.

const CELL = 8;

// people walking their usual routes step past furniture (they sit on it, sleep in it) and open doors as they go:
// only the building itself stops them
// (and the portcullis of a walled town goes up for them: see systems/Civic.js)
export const WALK_IGNORE = (c) => c.tag === 'prop' || c.tag === 'door' || c.tag === 'gate';

export class Collision {
  constructor() {
    this.grid = new Map();
    this.stamp = 0;
    this.count = 0;
  }

  key(i, j) { return i * 100003 + j; }

  insert(c, minX, minZ, maxX, maxZ) {
    c._s = 0;
    c._cells = [];
    const i0 = Math.floor(minX / CELL), i1 = Math.floor(maxX / CELL);
    const j0 = Math.floor(minZ / CELL), j1 = Math.floor(maxZ / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = this.key(i, j);
      let a = this.grid.get(k);
      if (!a) { a = []; this.grid.set(k, a); }
      a.push(c);
      c._cells.push(k);
    }
    this.count++;
    return c;
  }

  remove(c) {
    if (!c || !c._cells) return;
    for (const k of c._cells) {
      const a = this.grid.get(k);
      if (!a) continue;
      const i = a.indexOf(c);
      if (i >= 0) a.splice(i, 1);
      if (!a.length) this.grid.delete(k);
    }
    c._cells = null;
    this.count--;
  }

  addCircle(x, z, r, y0 = -1e4, y1 = 1e4, tag) {
    return this.insert({ type: 0, x, z, r, y0, y1, tag }, x - r, z - r, x + r, z + r);
  }

  // box centred at x,z with half extents hx,hz, rotated by rot (radians, about Y), spanning y0..y1
  addBox(x, z, hx, hz, rot, y0, y1, tag) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
    return this.insert({ type: 1, x, z, hx, hz, c, s, y0, y1, tag }, x - ex, z - ez, x + ex, z + ez);
  }

  query(x, z, r, fn) {
    this.stamp++;
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.grid.get(this.key(i, j));
      if (!a) continue;
      for (const c of a) {
        if (c._s === this.stamp) continue;
        c._s = this.stamp;
        fn(c);
      }
    }
  }

  // Highest standable surface top under (x,z) within radius r that is <= maxY
  groundAt(x, z, r, maxY) {
    let best = -Infinity;
    this.query(x, z, r, (c) => {
      if (c.y1 > maxY || c.noStand) return;
      if (c.type === 0) {
        if (Math.hypot(x - c.x, z - c.z) < c.r + r * 0.5) best = Math.max(best, c.y1);
      } else {
        const dx = x - c.x, dz = z - c.z;
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        if (Math.abs(lx) < c.hx + r * 0.5 && Math.abs(lz) < c.hz + r * 0.5) best = Math.max(best, c.y1);
      }
    });
    return best;
  }

  // Push a vertical capsule (circle radius r, from feet to head) out of colliders. Mutates pos.
  resolve(pos, r, feet, head, stepTop, ignore) {
    let hit = false;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      this.query(pos.x, pos.z, r + 1, (c) => {
        if (c.noBlock || (ignore && (typeof ignore === 'function' ? ignore(c) : c[ignore])) || c.y1 <= stepTop || c.y0 >= head) return; // can step onto it or pass beneath
        if (c.type === 0) {
          const dx = pos.x - c.x, dz = pos.z - c.z;
          const d = Math.hypot(dx, dz);
          const m = c.r + r;
          if (d < m && d > 1e-6) {
            pos.x = c.x + (dx / d) * m; pos.z = c.z + (dz / d) * m; moved = hit = true;
          }
        } else {
          const dx = pos.x - c.x, dz = pos.z - c.z;
          // to box local (rotation by -rot)
          let lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
          const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
          let ox = lx - qx, oz = lz - qz;
          const d = Math.hypot(ox, oz);
          if (d < r) {
            if (d > 1e-6) {
              lx = qx + (ox / d) * r; lz = qz + (oz / d) * r;
            } else {
              // inside: push along smallest penetration
              const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
              if (px < pz) lx = Math.sign(lx || 1) * (c.hx + r); else lz = Math.sign(lz || 1) * (c.hz + r);
            }
            // back to world (rotation by +rot)
            pos.x = c.x + lx * c.c + lz * c.s;
            pos.z = c.z - lx * c.s + lz * c.c;
            moved = hit = true;
          }
        }
      });
      if (!moved) break;
    }
    return hit;
  }

  // Move a capsule by (dx, dz) in small steps, so a hard shove can never carry it through a thin wall
  // (a single push-out after a big jump would pop it out on the far side). Mutates pos; true if it hit anything.
  slide(pos, dx, dz, r, feet, head, stepTop, ignore) {
    const len = Math.hypot(dx, dz);
    if (!(len > 0)) return this.resolve(pos, r, feet, head, stepTop, ignore);
    const n = Math.min(40, Math.ceil(len / Math.max(0.05, r * 0.5)));
    let hit = false;
    for (let i = 0; i < n; i++) {
      pos.x += dx / n; pos.z += dz / n;
      if (this.resolve(pos, r, feet, head, stepTop, ignore)) hit = true;
    }
    return hit;
  }

  // does a capsule at (x, z) overlap this collider?
  touches(c, x, z, r) {
    if (c.type === 0) return Math.hypot(x - c.x, z - c.z) < c.r + r;
    const dx = x - c.x, dz = z - c.z;
    const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
    const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
    return Math.hypot(lx - qx, lz - qz) < r;
  }

  // shove a creature (anything with x, y, z): bodies are stopped by walls, furniture and fences. Whatever they're
  // already standing in (a table they'd squeezed past) is let go, rather than popping them out sideways through a wall.
  shove(o, dx, dz, r = 0.3) {
    if (!Number.isFinite(dx) || !Number.isFinite(dz)) return false;
    const y = o.y ?? 0, tmp = { x: o.x, z: o.z };
    let stuck = null;
    this.query(o.x, o.z, r + 1, (c) => {
      if (c.noBlock || c.y1 <= y + 0.45 || c.y0 >= y + 1.7 || c.tag !== 'prop') return;
      if (this.touches(c, o.x, o.z, r)) (stuck = stuck || new Set()).add(c);
    });
    const hit = this.slide(tmp, dx, dz, r, y + 0.1, y + 1.7, y + 0.45, stuck ? (c) => stuck.has(c) : undefined);
    o.x = tmp.x; o.z = tmp.z;
    return hit;
  }

  // could something of radius r walk straight from a to b at height y without meeting a wall?
  clear(ax, az, bx, bz, y, r = 0.2, ignore = WALK_IGNORE) {
    const tmp = { x: ax, z: az };
    this.slide(tmp, bx - ax, bz - az, r, y + 0.1, y + 1.7, y + 0.5, ignore);
    return Math.hypot(tmp.x - bx, tmp.z - bz) < 0.15;
  }

  // Ceiling check: lowest collider bottom above `feet` overlapping the position
  ceilingAt(x, z, r, feet) {
    let best = Infinity;
    this.query(x, z, r, (c) => {
      if (c.y0 <= feet + 0.3 || c.noCeil) return;
      if (c.type === 0) { if (Math.hypot(x - c.x, z - c.z) < c.r + r) best = Math.min(best, c.y0); }
      else {
        const dx = x - c.x, dz = z - c.z;
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        if (Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r) best = Math.min(best, c.y0);
      }
    });
    return best;
  }
}
