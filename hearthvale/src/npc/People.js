// Townsfolk. Each person has a home, a job and a daily routine (sleep, work, lunch, evenings at the tavern),
// walks the streets between them and opens doors on the way. Only the towns near you are simulated;
// everyone else is simply wherever their routine says they should be when you arrive.
// Also: customers who visit your shop.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';
import { G } from '../world/World.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const SKIN = [[0.96, 0.8, 0.66], [0.9, 0.7, 0.55], [0.78, 0.58, 0.42], [0.58, 0.4, 0.28], [0.42, 0.29, 0.2]];
const SHIRT = [[0.55, 0.2, 0.18], [0.2, 0.35, 0.55], [0.3, 0.45, 0.25], [0.6, 0.5, 0.3], [0.45, 0.3, 0.5], [0.75, 0.72, 0.62], [0.35, 0.3, 0.25], [0.6, 0.38, 0.15]];
const HAIR = [[0.15, 0.1, 0.07], [0.4, 0.25, 0.12], [0.75, 0.6, 0.3], [0.55, 0.2, 0.08], [0.6, 0.6, 0.6], [0.1, 0.08, 0.06]];
const APRON = { smith: [0.3, 0.22, 0.15], baker: [0.95, 0.94, 0.9], innkeeper: [0.85, 0.8, 0.7], server: [0.85, 0.8, 0.7], carpenter: [0.5, 0.38, 0.22] };

function bodyParts(n) {
  const skin = SKIN[n.skin % 5], shirt = SHIRT[n.shirt % 8], hair = n.age === 'old' ? [0.78, 0.78, 0.76] : HAIR[n.hair % 6];
  const legsCol = n.female ? shirt.map((c) => c * 0.8) : [0.3, 0.27, 0.24];
  const mk = (seed, f) => { const g = new Geo(seed); f(g); return g.build(); };
  const torso = mk(1, (g) => {
    g.box(0.42, 0.55, 0.24, { y: 0.275, color: shirt });
    g.box(0.44, 0.07, 0.26, { y: 0.02, color: C.darkWood });
    if (APRON[n.job]) g.box(0.36, 0.5, 0.02, { y: 0.15, z: -0.13, color: APRON[n.job] });
    if (n.female) g.cyl(0.21, 0.32, 0.6, 8, { y: -0.27, color: legsCol });
    // head
    g.box(0.24, 0.27, 0.24, { y: 0.72, color: skin });
    g.box(0.25, 0.08, 0.25, { y: 0.88, color: hair });
    g.box(0.25, 0.2, 0.06, { y: 0.78, z: 0.11, color: hair });
    if (n.female) g.box(0.27, 0.32, 0.07, { y: 0.68, z: 0.12, color: hair });
    else if (n.age === 'old' || n.hair % 3 === 0) g.box(0.2, 0.1, 0.04, { y: 0.62, z: -0.12, color: hair });
    g.box(0.04, 0.035, 0.01, { x: -0.06, y: 0.75, z: -0.121, color: C.black });
    g.box(0.04, 0.035, 0.01, { x: 0.06, y: 0.75, z: -0.121, color: C.black });
    g.box(0.04, 0.06, 0.04, { y: 0.71, z: -0.13, color: skin.map((c) => c * 0.92) });
    g.box(0.06, 0.08, 0.1, { y: 0.55, color: skin });
  });
  const leg = mk(2, (g) => { g.box(0.15, 0.72, 0.16, { y: -0.36, color: legsCol }); g.box(0.16, 0.12, 0.24, { y: -0.74, z: -0.03, color: [0.22, 0.15, 0.1] }); });
  const arm = mk(3, (g) => { g.box(0.12, 0.5, 0.13, { y: -0.25, color: shirt }); g.box(0.1, 0.12, 0.1, { y: -0.56, color: skin }); });
  return { torso, leg, arm };
}

export class People {
  constructor(game) {
    this.game = game;
    this.active = new Set();
    this.visitors = [];
    this.talking = null;
  }

  get towns() { return this.game.towns.byTown; }

  // ---------- rendering ----------
  makeBody(n) {
    const P = bodyParts(n);
    const grp = new THREE.Group();
    const hips = new THREE.Group();
    hips.position.y = 0.86;
    grp.add(hips);
    const torso = new THREE.Mesh(P.torso, this.game.mat);
    torso.castShadow = true;
    hips.add(torso);
    const legs = [-0.1, 0.1].map((x) => { const l = new THREE.Mesh(P.leg, this.game.mat); l.position.set(x, 0, 0); l.castShadow = true; hips.add(l); return l; });
    const arms = [-0.28, 0.28].map((x) => { const a = new THREE.Mesh(P.arm, this.game.mat); a.position.set(x, 0.52, 0); hips.add(a); return a; });
    if (n.female) legs.forEach((l) => (l.scale.y = 0.98));
    const s = n.age === 'old' ? 0.95 : 1;
    grp.scale.setScalar(s * (0.95 + (n.hair % 3) * 0.04));
    grp.userData.npc = n;
    torso.userData.npc = n;
    n.body = { grp, hips, torso, legs, arms, phase: Math.random() * 6 };
    this.game.scene.add(grp);
  }

  dropBody(n) {
    if (!n.body) return;
    this.game.scene.remove(n.body.grp);
    n.body.torso.geometry.dispose(); n.body.legs[0].geometry.dispose(); n.body.arms[0].geometry.dispose();
    n.body = null;
  }

  pose(n, dt) {
    const b = n.body;
    if (!b) return;
    b.grp.position.set(n.x, n.y, n.z);
    b.grp.rotation.set(0, n.face + Math.PI, 0);
    b.hips.rotation.set(0, 0, 0);
    b.hips.position.set(0, 0.86, 0);
    const moving = n.moving;
    b.phase += dt * (moving ? (n.run ? 11 : 7) : 2);
    let leg = 0, arm = 0;
    if (moving) { leg = Math.sin(b.phase) * (n.run ? 0.8 : 0.5); arm = -leg * 0.8; }
    b.legs[0].rotation.set(leg, 0, 0); b.legs[1].rotation.set(-leg, 0, 0);
    b.arms[0].rotation.set(arm, 0, 0.05); b.arms[1].rotation.set(-arm, 0, -0.05);
    if (n.pose === 'sit') {
      b.hips.position.y = 0.48;
      b.legs[0].rotation.x = b.legs[1].rotation.x = -1.45;
      b.arms[0].rotation.x = b.arms[1].rotation.x = -0.4;
    } else if (n.pose === 'sleep') {
      b.hips.rotation.x = -Math.PI / 2;
      b.hips.position.set(0, 0.62, 0.35);
    } else if (n.pose === 'work') {
      const s = Math.sin(b.phase * 2.2);
      b.arms[0].rotation.x = b.arms[1].rotation.x = -1.2 - s * 0.6;
      b.hips.rotation.x = 0.25;
    } else if (n.pose === 'talk') {
      b.arms[1].rotation.x = -0.5 + Math.sin(b.phase * 1.5) * 0.25;
    } else if (n.pose === 'shop') {
      b.arms[0].rotation.x = b.arms[1].rotation.x = -0.5;
    }
    b.grp.visible = !n.hidden && Math.abs(n.x - this.game.player.pos.x) + Math.abs(n.z - this.game.player.pos.z) < 150;
  }

  // ---------- routines ----------
  plan(n, hour, info) {
    const h = n.home, t = info.town;
    const r = (k) => ((n.id.length * 31 + n.name.charCodeAt(0) * 7 + k * 13) % 100) / 100;
    const late = n.job === 'innkeeper' || n.job === 'server';
    const sleepFrom = late ? 23.5 : 21.5 + r(1) * 1.5, wake = late ? 7.5 : 5.8 + r(2);
    if (hour >= sleepFrom || hour < wake) {
      if (h && h.beds?.length) {
        const k = (h.residents || []).indexOf(n);
        const bed = h.beds[k] && h.kind === 'home' ? h.beds[k] : null;
        if (bed) return { key: 'sleep', house: h, x: bed.x, z: bed.z, y: bed.y + 0.05, pose: 'sleep', face: Math.atan2(h.face[0], h.face[1]) + Math.PI };
        return { key: 'sleep', house: h, ...h.idle, pose: 'stand', hidden: true };
      }
      return { key: 'sleep', ...this.plazaSpot(t, r(3)), pose: 'stand', hidden: true };
    }
    const working = hour >= 8 && hour < (late ? 23 : 18) && !(hour >= 12 && hour < 13 && !n.shop);
    if (working) {
      if (n.stall) {
        const st = n.stall, c = Math.cos(st.rot), s = Math.sin(st.rot);
        return { key: 'stall', x: st.x - s * 1.2, z: st.z - c * 1.2, pose: 'shop', face: st.rot };
      }
      if (n.work && n.work.work) {
        const w = n.work.work;
        return { key: 'work', house: n.work, x: w.x, z: w.z, y: w.y, pose: n.work.kind === 'hall' ? 'sit' : 'shop', face: Math.atan2(n.work.face[0], n.work.face[1]), seat: n.work.kind === 'hall' };
      }
      const slot = Math.floor(hour * 1.5 + r(4) * 7);
      if (n.job === 'farmer' && info.fields.length) {
        const f = info.fields[(slot + n.id.length) % info.fields.length];
        const a = (r(slot) - 0.5) * f.w * 1.8, b = (r(slot + 1) - 0.5) * f.d * 1.8;
        return { key: `farm${slot}`, x: f.x + f.u[0] * a + f.v[0] * b, z: f.z + f.u[1] * a + f.v[1] * b, pose: 'work', face: r(slot + 2) * 6 };
      }
      if (n.job === 'woodcutter' || n.job === 'fisher') {
        const arm = t.arms[slot % t.arms.length];
        const e = (4 + t.L + 6) * G;
        return { key: `out${slot}`, x: t.x + DIRS[arm][0] * e + (r(slot) - 0.5) * 20, z: t.z + DIRS[arm][1] * e + (r(slot + 1) - 0.5) * 20, pose: n.job === 'woodcutter' ? 'work' : 'stand', face: r(slot) * 6 };
      }
      return { key: `wander${slot}`, ...this.streetSpot(t, r(slot) * 0.999, r(slot + 5)), pose: 'stand', face: r(slot) * 6 };
    }
    // lunch, evenings, mornings
    const tav = info.houses.find((x) => x.kind === 'tavern');
    if ((hour >= 18 || (hour >= 12 && hour < 13)) && tav && r(5) < 0.55) {
      const seat = tav.seats[Math.floor(r(6) * tav.seats.length)];
      return { key: 'tavern', house: tav, x: seat.x, z: seat.z, y: seat.y, pose: 'sit', face: Math.atan2(seat.faceIn[0], seat.faceIn[1]), seat: true };
    }
    if (h && h.kind === 'home' && (hour < 9 || hour >= 19)) {
      const k = (h.residents || []).indexOf(n);
      const s = h.seats[k % h.seats.length];
      return { key: 'home', house: h, x: s.x, z: s.z, y: s.y, pose: 'sit', face: k % 2 ? Math.atan2(-h.u[0], -h.u[1]) : Math.atan2(h.u[0], h.u[1]), seat: true };
    }
    return { key: `plaza${Math.floor(hour)}`, ...this.plazaSpot(t, r(7 + Math.floor(hour))), pose: 'stand', face: r(8) * 6 };
  }

  plazaSpot(t, k) { const a = k * 6.283, r = 4 + (k * 37 % 1) * 6; return { x: t.x + Math.cos(a) * r, z: t.z + Math.sin(a) * r }; }

  streetSpot(t, k, k2) {
    const arm = t.arms[Math.floor(k * t.arms.length)];
    const along = (5 + k2 * (t.L - 2)) * G;
    const side = (k2 * 10 % 1) < 0.5 ? -1.6 : 1.6;
    const [dx, dz] = DIRS[arm];
    return { x: t.x + dx * along - dz * side, z: t.z + dz * along + dx * side };
  }

  // ---------- routing through the town ----------
  armOf(t, x, z) {
    const lx = x - t.x, lz = z - t.z;
    if (Math.abs(lx) <= 4 * G && Math.abs(lz) <= 4 * G) return { arm: -1, pt: { x, z } };
    let best = null, bd = Infinity;
    for (const a of t.arms) {
      const [dx, dz] = DIRS[a];
      const along = Math.max(0, Math.min((4 + t.L) * G, lx * dx + lz * dz));
      const px = t.x + dx * along, pz = t.z + dz * along;
      const d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; best = { arm: a, pt: { x: px, z: pz }, along }; }
    }
    return best;
  }

  route(n, t, from, fromHouse, to, toHouse) {
    const pts = [];
    if (fromHouse) pts.push({ ...fromHouse.door.in, door: fromHouse }, { ...fromHouse.door.out, door: fromHouse });
    const A = fromHouse ? fromHouse.door.street : from, Bp = toHouse ? toHouse.door.street : to;
    const sa = this.armOf(t, A.x, A.z), sb = this.armOf(t, Bp.x, Bp.z);
    if (fromHouse) pts.push(fromHouse.door.street);
    if (sa.arm >= 0) pts.push(sa.pt);
    if (sa.arm !== sb.arm) {
      // step round the well
      const ua = sa.arm >= 0 ? DIRS[sa.arm] : [0, 0], ub = sb.arm >= 0 ? DIRS[sb.arm] : [0, 0];
      let ox = ua[0] + ub[0], oz = ua[1] + ub[1];
      if (Math.abs(ox) + Math.abs(oz) < 0.5) { ox = -ua[1] || 1; oz = ua[0]; }
      const l = Math.hypot(ox, oz) || 1;
      pts.push({ x: t.x + ox / l * 4, z: t.z + oz / l * 4 });
    }
    if (sb.arm >= 0) pts.push(sb.pt);
    if (toHouse) pts.push(toHouse.door.street, { ...toHouse.door.out, door: toHouse }, { ...toHouse.door.in, door: toHouse, y: toHouse.y });
    pts.push({ x: to.x, z: to.z, y: to.y });
    return pts;
  }

  // ---------- simulation ----------
  update(dt, hour) {
    const pp = this.game.player.pos;
    for (const info of this.towns.values()) {
      const t = info.town;
      const d = Math.hypot(t.x - pp.x, t.z - pp.z);
      if (!info.active && d < 380) this.activate(info, hour);
      else if (info.active && d > 480) this.deactivate(info);
    }
    for (const n of this.active) this.step(n, dt, hour);
    this.updateVisitors(dt);
  }

  activate(info, hour) {
    info.active = true;
    for (const n of info.people) {
      const p = this.plan(n, hour, info);
      this.place(n, p);
      this.makeBody(n);
      this.active.add(n);
    }
  }

  deactivate(info) {
    info.active = false;
    for (const n of info.people) { this.dropBody(n); this.active.delete(n); }
  }

  place(n, p) {
    n.plan = p; n.planKey = p.key;
    n.x = p.x; n.z = p.z;
    n.y = p.y ?? this.game.world.height(p.x, p.z);
    n.inside = p.house || null;
    n.path = [];
    n.pose = p.pose; n.face = p.face ?? 0; n.hidden = !!p.hidden;
  }

  step(n, dt, hour) {
    const info = this.towns.get(n.town);
    if (n === this.talking) { n.moving = false; n.pose = n.plan?.seat ? 'sit' : 'talk'; this.pose(n, dt); return; }
    if (n.fleeT > 0) n.fleeT -= dt;
    n.thinkT = (n.thinkT || 0) - dt;
    if (n.thinkT <= 0) {
      n.thinkT = 1 + Math.random();
      const p = this.plan(n, hour, info);
      if (p.key !== n.planKey) {
        n.planKey = p.key;
        n.plan = p;
        n.path = this.route(n, info.town, { x: n.x, z: n.z }, n.inside, p, p.house || null);
        n.inside = null;
        n.hidden = false;
      }
    }
    if (n.path.length) {
      const tg = n.path[0];
      const dx = tg.x - n.x, dz = tg.z - n.z, d = Math.hypot(dx, dz);
      const sp = n.fleeT > 0 ? 4.2 : 1.45;
      n.run = n.fleeT > 0;
      if (tg.door && d < 2.2) this.openDoor(tg.door, n);
      if (d < 0.25) {
        if (tg.y !== undefined) n.y = tg.y;
        n.path.shift();
        if (!n.path.length) this.arrive(n);
      } else {
        const m = Math.min(d, sp * dt);
        n.x += dx / d * m; n.z += dz / d * m;
        n.face = Math.atan2(dx, dz);
        if (tg.y !== undefined) n.y += (tg.y - n.y) * Math.min(1, m / Math.max(0.3, d));
        else if (!n.inside) n.y = this.groundY(n.x, n.z, n.y);
        n.moving = true;
        n.pose = 'walk';
      }
    } else n.moving = false;
    this.pose(n, dt);
  }

  groundY(x, z, y) {
    const t = this.game.world.height(x, z);
    const s = this.game.collision.groundAt(x, z, 0.2, y + 0.5);
    return Math.max(t, s);
  }

  arrive(n) {
    const p = n.plan;
    n.moving = false;
    n.inside = p.house || null;
    n.pose = p.pose;
    if (p.face !== undefined) n.face = p.face;
    n.hidden = !!p.hidden;
    if (p.y !== undefined) n.y = p.y;
  }

  openDoor(h, n) {
    if (!h.doorRef) {
      for (const d of this.game.building.doors) if (d.piece.house === h.id) { h.doorRef = d; break; }
    }
    const d = h.doorRef;
    if (d && d.target === 0) {
      d.auto = 1.6;
      const f = d.f, nx = Math.sin(f.ry), nz = Math.cos(f.ry);
      d.autoSide = (n.x - f.x) * nx + (n.z - f.z) * nz > 0 ? -1 : 1;
    }
  }

  // struck by the player
  hurt(n) {
    n.disposition = (n.disposition || 0) - 3;
    n.memory.push('The traveller struck me!');
    n.fleeT = 6;
    const a = Math.atan2(n.x - this.game.player.pos.x, n.z - this.game.player.pos.z);
    n.path = [{ x: n.x + Math.sin(a) * 15, z: n.z + Math.cos(a) * 15 }];
    n.planKey = 'flee';
    n.plan = { key: 'flee', pose: 'stand', x: n.path[0].x, z: n.path[0].z };
    n.inside = null;
    this.game.ui.subtitle(n.name, ['Ow! What was that for?', 'Help! Help!', 'Leave me be!', 'Have you gone mad?'][Math.floor(Math.random() * 4)]);
    this.game.audio.hit();
  }

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    const test = (n) => {
      if (!n.body || n.hidden) return;
      const cy = n.y + (n.pose === 'sleep' ? 0.7 : n.pose === 'sit' ? 1.0 : 1.2);
      const ox = origin.x - n.x, oy = origin.y - cy, oz = origin.z - n.z;
      const r = 0.45;
      const b = ox * dir.x + oy * dir.y + oz * dir.z, c = ox * ox + oy * oy + oz * oz - r * r;
      const disc = b * b - c;
      if (disc < 0) return;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < bt) { bt = t; best = n; }
    };
    for (const n of this.active) test(n);
    for (const n of this.visitors) test(n);
    return best ? { npc: best, t: bt } : null;
  }

  // ---------- customers for the player's shops ----------
  spawnVisitor(shop, from) {
    const rnd = Math.floor(Math.random() * 1e6);
    const n = { id: `v${rnd}`, name: 'Customer', visitor: true, female: Math.random() < 0.5, job: 'customer', skin: rnd % 5, shirt: (rnd >> 3) % 8, hair: (rnd >> 6) % 6, age: 'adult', memory: [], traits: [], shop };
    n.x = from.x; n.z = from.z; n.y = this.game.world.height(from.x, from.z);
    const c = shop.counter;
    const fx = Math.sin(c.rot), fz = Math.cos(c.rot);
    const stand = { x: c.x + fx * 1.0, z: c.z + fz * 1.0 };
    const door = this.game.business.doorFor(c, from);
    n.path = [];
    if (door) n.path.push({ x: door.out.x, z: door.out.z }, { x: door.in.x, z: door.in.z, y: door.y, doorPiece: door.d });
    n.path.push({ x: stand.x, z: stand.z, y: door ? door.y : undefined });
    n.back = [...(door ? [{ x: door.in.x, z: door.in.z, doorPiece: door.d }, { x: door.out.x, z: door.out.z, y: this.game.world.height(door.out.x, door.out.z) }] : []), { x: from.x, z: from.z }];
    n.stage = 'in';
    n.face = 0; n.pose = 'walk';
    this.makeBody(n);
    this.visitors.push(n);
    return n;
  }

  updateVisitors(dt) {
    for (const n of [...this.visitors]) {
      if (n === this.talking) { n.moving = false; this.pose(n, dt); continue; }
      if (n.wait > 0) {
        n.wait -= dt;
        if (n.wait <= 0) {
          if (n.stage === 'buy') {
            const sold = this.game.business.sell(n.shop, n);
            const seat = sold && this.game.business.freeSeat(n.shop, n);
            if (seat) { n.stage = 'eat'; n.seat = seat; seat.taken = n; n.path = [{ x: seat.x, z: seat.z }]; n.seatPose = seat; }
            else { n.stage = 'out'; n.path = [...n.back]; }
          } else if (n.stage === 'eat') {
            if (n.seat) n.seat.taken = null;
            n.stage = 'out'; n.pose = 'stand';
            n.path = [{ x: n.x + Math.sin(n.face) * 0.8, z: n.z + Math.cos(n.face) * 0.8 }, ...n.back];
          }
        }
        this.pose(n, dt);
        continue;
      }
      if (n.path.length) {
        const tg = n.path[0];
        const dx = tg.x - n.x, dz = tg.z - n.z, d = Math.hypot(dx, dz);
        if (tg.doorPiece && d < 2.2 && tg.doorPiece.target === 0) { tg.doorPiece.auto = 1.6; tg.doorPiece.autoSide = 1; }
        if (d < 0.25) { if (tg.y !== undefined) n.y = tg.y; n.path.shift(); }
        else {
          const m = Math.min(d, 1.5 * dt);
          n.x += dx / d * m; n.z += dz / d * m; n.face = Math.atan2(dx, dz);
          if (tg.y !== undefined) n.y += (tg.y - n.y) * Math.min(1, m / Math.max(0.3, d)); else n.y = this.groundY(n.x, n.z, n.y);
          n.moving = true; n.pose = 'walk';
        }
      } else {
        n.moving = false;
        if (n.stage === 'in') { n.stage = 'buy'; n.wait = 2.5; n.pose = 'talk'; n.face = n.shop.counter.rot + Math.PI; }
        else if (n.stage === 'eat') { n.wait = 25 + Math.random() * 25; n.pose = 'sit'; n.face = n.seatPose.face; n.y = n.seatPose.y; }
        else if (n.stage === 'out') { this.dropBody(n); this.visitors.splice(this.visitors.indexOf(n), 1); continue; }
      }
      this.pose(n, dt);
    }
  }
}
