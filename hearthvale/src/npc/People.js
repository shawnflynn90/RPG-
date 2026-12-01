// Townsfolk. Each person has a home, a job and a daily routine (sleep, work, lunch, evenings at the tavern),
// walks the streets between them and opens doors on the way. They notice you: they turn to look, greet
// you, comment on what you're doing, run from trouble, fight back when hit, and guards come after
// lawbreakers. Only the towns near you are simulated; everyone else is wherever their routine puts them.
// Also: customers who visit your shop.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';
import { G } from '../world/World.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const SKIN = [[0.96, 0.8, 0.66], [0.9, 0.7, 0.55], [0.78, 0.58, 0.42], [0.58, 0.4, 0.28], [0.42, 0.29, 0.2]];
export const SHIRT = [[0.55, 0.2, 0.18], [0.2, 0.35, 0.55], [0.3, 0.45, 0.25], [0.6, 0.5, 0.3], [0.45, 0.3, 0.5], [0.75, 0.72, 0.62], [0.35, 0.3, 0.25], [0.6, 0.38, 0.15]];
export const HAIR = [[0.15, 0.1, 0.07], [0.4, 0.25, 0.12], [0.75, 0.6, 0.3], [0.55, 0.2, 0.08], [0.6, 0.6, 0.6], [0.1, 0.08, 0.06]];
const APRON = { smith: [0.3, 0.22, 0.15], baker: [0.95, 0.94, 0.9], innkeeper: [0.85, 0.8, 0.7], server: [0.85, 0.8, 0.7], carpenter: [0.5, 0.38, 0.22] };
export const TOWN_COLORS = [[0.6, 0.15, 0.15], [0.15, 0.3, 0.6], [0.2, 0.45, 0.25], [0.55, 0.45, 0.1], [0.4, 0.2, 0.5], [0.15, 0.45, 0.5], [0.5, 0.3, 0.15]];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function bodyParts(n, townIdx) {
  const skin = SKIN[n.skin % 5], hair = n.age === 'old' ? [0.78, 0.78, 0.76] : HAIR[n.hair % 6];
  const pants = n.look?.pants;
  const guard = n.job === 'guard';
  const bandit = n.job === 'bandit' || n.job === 'chief';
  const shirt = n.look?.shirt || (guard ? [0.45, 0.45, 0.48] : bandit ? [0.32, 0.24, 0.17] : SHIRT[n.shirt % 8]);
  const legsCol = pants || (n.female && !guard ? shirt.map((c) => c * 0.8) : [0.3, 0.27, 0.24]);
  const tabard = TOWN_COLORS[townIdx % TOWN_COLORS.length];
  const mk = (seed, f) => { const g = new Geo(seed); f(g); return g.build(); };
  const torso = mk(1, (g) => {
    g.box(0.42, 0.55, 0.24, { y: 0.275, color: shirt });
    g.box(0.44, 0.07, 0.26, { y: 0.03, color: [0.3, 0.2, 0.12] }); // belt
    g.box(0.06, 0.05, 0.02, { y: 0.03, z: -0.13, color: [0.75, 0.6, 0.3] }); // buckle
    if (guard) { g.box(0.34, 0.62, 0.02, { y: 0.2, z: -0.125, color: tabard }); g.box(0.34, 0.62, 0.02, { y: 0.2, z: 0.125, color: tabard }); g.box(0.1, 0.1, 0.01, { y: 0.35, z: -0.137, color: [0.9, 0.8, 0.35] }); }
    else if (APRON[n.job]) g.box(0.36, 0.55, 0.02, { y: 0.12, z: -0.13, color: APRON[n.job] });
    if (n.female && !guard) g.cyl(0.21, 0.33, 0.62, 9, { y: -0.28, color: legsCol });
    // head
    g.box(0.24, 0.27, 0.24, { y: 0.72, color: skin });
    g.box(0.05, 0.07, 0.05, { y: 0.71, z: -0.135, color: skin.map((c) => c * 0.9) }); // nose
    for (const s of [-1, 1]) { g.box(0.045, 0.035, 0.01, { x: s * 0.06, y: 0.76, z: -0.121, color: [0.98, 0.98, 0.96] }); g.box(0.022, 0.03, 0.012, { x: s * 0.06, y: 0.76, z: -0.124, color: C.black }); g.box(0.07, 0.015, 0.012, { x: s * 0.06, y: 0.8, z: -0.123, color: hair.map((c) => c * 0.8) }); }
    g.box(0.08, 0.015, 0.01, { y: 0.655, z: -0.121, color: [0.6, 0.32, 0.28] }); // mouth
    for (const s of [-1, 1]) g.box(0.03, 0.06, 0.05, { x: s * 0.13, y: 0.73, color: skin }); // ears
    if (bandit) {
      g.box(0.25, 0.1, 0.06, { y: 0.66, z: -0.12, color: [0.15, 0.13, 0.12] }); // mask
      if (n.job === 'chief') { g.sphere(0.15, { y: 0.84, sy: 0.75, color: [0.45, 0.38, 0.32] }); g.cone(0.04, 0.16, 4, { x: 0.12, y: 0.95, rz: -0.6, color: [0.85, 0.82, 0.75] }); g.cone(0.04, 0.16, 4, { x: -0.12, y: 0.95, rz: 0.6, color: [0.85, 0.82, 0.75] }); }
      else { g.cone(0.17, 0.32, 8, { y: 0.95, color: [0.2, 0.18, 0.16] }); g.box(0.27, 0.32, 0.08, { y: 0.72, z: 0.11, color: [0.2, 0.18, 0.16] }); }
    } else if (guard) {
      g.sphere(0.15, { y: 0.84, sy: 0.75, color: [0.62, 0.64, 0.68] });
      g.box(0.29, 0.03, 0.29, { y: 0.8, color: [0.5, 0.52, 0.56] });
      g.box(0.025, 0.12, 0.02, { y: 0.74, z: -0.14, color: [0.55, 0.57, 0.6] }); // nasal guard
    } else if (n.hairStyle !== undefined) {
      // the player's own look
      const st = n.hairStyle;
      if (st !== 2) { g.box(0.25, 0.08, 0.25, { y: 0.88, color: hair }); g.box(0.25, 0.2, 0.06, { y: 0.78, z: 0.11, color: hair }); }
      if (st === 1) g.box(0.27, 0.36, 0.07, { y: 0.66, z: 0.12, color: hair });
      if (st === 3) { g.box(0.08, 0.3, 0.08, { y: 0.66, z: 0.17, color: hair }); g.sphere(0.05, { y: 0.83, z: 0.15, color: hair }); }
      if (n.beard) g.box(0.2, 0.12, 0.05, { y: 0.62, z: -0.12, color: hair });
    } else {
      g.box(0.25, 0.08, 0.25, { y: 0.88, color: hair });
      g.box(0.25, 0.2, 0.06, { y: 0.78, z: 0.11, color: hair });
      if (n.female) g.box(0.27, 0.34, 0.07, { y: 0.67, z: 0.12, color: hair });
      else if (n.age === 'old' || n.hair % 3 === 0) g.box(0.2, 0.11, 0.05, { y: 0.62, z: -0.12, color: hair }); // beard
      if (n.job === 'farmer') { g.cyl(0.26, 0.26, 0.02, 10, { y: 0.92, color: C.straw }); g.cone(0.14, 0.14, 10, { y: 0.99, color: C.straw }); }
      else if (n.job === 'baker') g.cyl(0.14, 0.12, 0.14, 10, { y: 0.96, color: C.white });
      else if (n.female && n.hair % 4 === 1) g.sphere(0.145, { y: 0.83, sy: 0.75, color: [0.75, 0.68, 0.55] }); // headscarf
    }
    g.box(0.07, 0.08, 0.1, { y: 0.56, color: skin }); // neck
  });
  const leg = mk(2, (g) => { g.box(0.15, 0.72, 0.16, { y: -0.36, color: legsCol }); g.box(0.16, 0.13, 0.25, { y: -0.74, z: -0.035, color: [0.22, 0.15, 0.1] }); });
  const armL = mk(3, (g) => { g.box(0.12, 0.5, 0.13, { y: -0.25, color: shirt }); g.box(0.1, 0.12, 0.1, { y: -0.56, color: skin }); });
  const armR = mk(4, (g) => {
    g.box(0.12, 0.5, 0.13, { y: -0.25, color: shirt }); g.box(0.1, 0.12, 0.1, { y: -0.56, color: skin });
    if (guard) { g.cyl(0.02, 0.02, 2.0, 6, { y: -0.3, z: -0.05, color: C.darkWood }); g.cone(0.04, 0.22, 4, { y: 0.8, z: -0.05, color: [0.7, 0.72, 0.76] }); }
    else if (bandit) { g.cyl(0.018, 0.018, 0.14, 6, { y: -0.6, z: -0.08, rx: 1.5, color: [0.35, 0.22, 0.12] }); g.box(0.02, 0.06, 0.7, { y: -0.6, z: -0.5, color: [0.72, 0.74, 0.78] }); g.box(0.03, 0.03, 0.16, { y: -0.6, z: -0.15, rx: 0, ry: 1.57, color: [0.5, 0.42, 0.3] }); }
    else if (n.job === 'woodcutter') { g.cyl(0.018, 0.018, 0.7, 6, { y: -0.55, z: -0.1, rx: 1.5, color: C.wood }); g.box(0.03, 0.12, 0.14, { y: -0.58, z: -0.44, color: [0.5, 0.52, 0.56] }); }
    else if (n.job === 'smith') { g.cyl(0.016, 0.016, 0.35, 6, { y: -0.6, z: -0.1, rx: 1.5, color: C.wood }); g.box(0.07, 0.07, 0.13, { y: -0.6, z: -0.28, color: [0.4, 0.4, 0.42] }); }
  });
  return { torso, leg, armL, armR };
}

export class People {
  constructor(game) {
    this.game = game;
    this.active = new Set();
    this.visitors = [];
    this.talking = null;
    this.commentT = 0;
  }

  get towns() { return this.game.towns.byTown; }

  // ---------- rendering ----------
  makeBody(n) {
    const t = this.game.world.towns.find((tt) => tt.id === n.town);
    const P = bodyParts(n, t ? t.idx : 0);
    const grp = new THREE.Group();
    const hips = new THREE.Group();
    hips.position.y = 0.86;
    grp.add(hips);
    const torso = new THREE.Mesh(P.torso, this.game.mat);
    torso.castShadow = true;
    hips.add(torso);
    const legs = [-0.1, 0.1].map((x) => { const l = new THREE.Mesh(P.leg, this.game.mat); l.position.set(x, 0, 0); l.castShadow = true; hips.add(l); return l; });
    const arms = [[-0.28, P.armL], [0.28, P.armR]].map(([x, geo]) => { const a = new THREE.Mesh(geo, this.game.mat); a.position.set(x, 0.52, 0); hips.add(a); return a; });
    const s = n.age === 'old' ? 0.95 : n.age === 'child' ? 0.62 : 1;
    grp.scale.setScalar(s * (0.95 + (n.hair % 3) * 0.04));
    grp.userData.npc = n;
    torso.userData.npc = n;
    n.body = { grp, hips, torso, legs, arms, phase: Math.random() * 6 };
    if (n.hp === undefined) n.hp = n.maxHp = n.job === 'guard' ? 90 : n.age === 'child' ? 20 : 45;
    this.game.scene.add(grp);
  }

  dropBody(n) {
    if (!n.body) return;
    this.game.scene.remove(n.body.grp);
    n.body.torso.geometry.dispose(); n.body.legs[0].geometry.dispose(); n.body.arms[0].geometry.dispose(); n.body.arms[1].geometry.dispose();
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
    if (n.down) {
      b.hips.rotation.set(-Math.PI / 2, 0, 0.3);
      b.hips.position.set(0, 0.15, 0.4);
      b.arms[0].rotation.z = 0.6; b.arms[1].rotation.z = -0.6;
    } else if (n.pose === 'sit') {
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
    } else if (n.pose === 'fight') {
      // fists up, or the guard's spear levelled; the swing comes down when they strike
      const w = n.windup > 0 ? 1 - n.windup / 0.45 : 0;
      b.arms[0].rotation.x = -1.3;
      b.arms[1].rotation.x = n.job === 'guard' ? -1.5 + w * 0.6 : -2.2 + w * 1.8;
    } else if (n.pose === 'cower') {
      b.arms[0].rotation.set(-2.2, 0, 0.6); b.arms[1].rotation.set(-2.2, 0, -0.6);
      b.hips.position.y = 0.6; b.legs[0].rotation.x = b.legs[1].rotation.x = -0.9;
    }
    b.grp.visible = !n.hidden && Math.abs(n.x - this.game.player.pos.x) + Math.abs(n.z - this.game.player.pos.z) < 150;
  }

  // ---------- routines ----------
  plan(n, hour, info) {
    const h = n.home, t = info.town;
    const r = (k) => ((n.id.length * 31 + n.name.charCodeAt(0) * 7 + n.name.charCodeAt(2) * 3 + k * 13) % 100) / 100;
    if (n.job === 'guard') return this.guardPlan(n, hour, info, r);
    // working for the player
    if (n.workplace && hour >= 8 && hour < 19) {
      const w = this.game.business.workSpot(n, hour);
      if (w) return { key: `shift${w.key || ''}`, ...w, shift: true };
    }
    if (n.age === 'child') {
      if (hour >= 20 || hour < 7.5) return h ? { key: 'sleep', house: h, ...h.idle, pose: 'stand', hidden: true } : { key: 'sleep', ...this.plazaSpot(t, r(3)), hidden: true };
      if (hour < 9 && h) { const s = h.seats[1 % h.seats.length]; return { key: 'home', house: h, x: s.x, z: s.z, y: s.y, pose: 'sit', face: Math.atan2(-h.u[0], -h.u[1]), seat: true }; }
      // playing: running about the square and the streets
      const slot = Math.floor(hour * 6 + r(4) * 10);
      const spot = slot % 3 ? this.plazaSpot(t, ((slot * 37) % 100) / 100) : this.streetSpot(t, r(slot) * 0.999, r(slot + 3));
      return { key: `play${slot}`, ...spot, pose: 'stand', face: r(slot) * 6, run: true };
    }
    if (n.job === 'stablemaster' && n.stables && hour >= 7 && hour < 19) {
      const k = n.stables.keeper;
      return { key: 'stables', x: k.x, z: k.z, pose: 'shop', face: Math.atan2(-n.stables.v[0], -n.stables.v[1]) };
    }
    const late = n.job === 'innkeeper' || n.job === 'server';
    const sleepFrom = late ? 23.5 : 21.5 + r(1) * 1.5, wake = late ? 7.5 : 5.8 + r(2);
    if ((hour >= sleepFrom || hour < wake) && !(n.wokenT > 0)) {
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
      if (h && h.kind === 'home' && r(slot + 9) < 0.3) {
        // tending the garden out front
        const g = h.H(h.w * 1.5 + (r(slot) - 0.5) * 3, -1.5);
        return { key: `garden${slot}`, x: g.x, z: g.z, pose: 'work', face: Math.atan2(h.inward[0], h.inward[1]) };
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

  // guards walk a beat round the square and out to the ends of the streets, in day and night shifts
  guardPlan(n, hour, info, r) {
    const t = info.town;
    const nightShift = r(9) < 0.4;
    const onDuty = nightShift ? hour >= 20 || hour < 8 : hour >= 7 && hour < 21;
    if (!onDuty) {
      const hall = info.houses.find((h) => h.kind === 'hall') || n.home;
      return { key: 'off', house: hall, ...(hall ? hall.idle : this.plazaSpot(t, r(3))), pose: 'stand', hidden: true };
    }
    const beat = [{ x: t.x + 9, z: t.z + 9 }, ...t.arms.map((a) => ({ x: t.x + DIRS[a][0] * (4 + t.L) * G - DIRS[a][1] * 2, z: t.z + DIRS[a][1] * (4 + t.L) * G + DIRS[a][0] * 2 })), { x: t.x - 9, z: t.z - 9 }];
    const slot = Math.floor(hour * 3 + r(4) * beat.length) % beat.length;
    return { key: `beat${slot}`, ...beat[slot], pose: 'stand', face: r(slot) * 6 };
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
    const viaFrom = fromHouse?.via ? [...fromHouse.via].reverse() : [];
    const viaTo = toHouse?.via || [];
    const A = fromHouse ? (viaFrom.length ? viaFrom[viaFrom.length - 1] : fromHouse.door.street) : from;
    const Bp = toHouse ? (viaTo.length ? viaTo[0] : toHouse.door.street) : to;
    const sa = this.armOf(t, A.x, A.z), sb = this.armOf(t, Bp.x, Bp.z);
    if (fromHouse) pts.push(fromHouse.door.street, ...viaFrom);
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
    if (toHouse) pts.push(...viaTo, toHouse.door.street, { ...toHouse.door.out, door: toHouse }, { ...toHouse.door.in, door: toHouse, y: toHouse.y });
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
    this.commentT -= dt;
    for (const n of this.game.business.staffList()) {
      const info = this.towns.get(n.town);
      const onShift = hour >= 8 && hour < 19 && n.workplace;
      const near = n.workplace && Math.hypot(n.workplace.x - pp.x, n.workplace.z - pp.z) < 200;
      if (!info.active && onShift && near && !this.active.has(n)) { n.solo = true; this.place(n, this.plan(n, hour, info)); n.onShift = true; this.makeBody(n); this.active.add(n); }
      else if (n.solo && (!onShift || !near) && !info.active) { n.solo = false; this.dropBody(n); this.active.delete(n); }
      else if (n.solo && info.active) n.solo = false;
    }
    for (const n of this.active) this.step(n, dt, hour);
    this.updateVisitors(dt);
  }

  activate(info, hour) {
    info.active = true;
    for (const n of info.people) {
      if (this.active.has(n)) { n.solo = false; continue; }
      n.hostile = false; n.pursue = false; n.down = 0; n.fleeT = 0;
      const p = this.plan(n, hour, info);
      this.place(n, p);
      this.makeBody(n);
      this.active.add(n);
    }
  }

  deactivate(info) {
    info.active = false;
    for (const n of info.people) { if (n.solo) continue; this.dropBody(n); this.active.delete(n); n.hp = n.maxHp; }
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
    const P = this.game.player;
    if (n.sayT > 0) n.sayT -= dt;
    if (n.wokenT > 0) n.wokenT -= dt;
    // knocked out
    if (n.down > 0) {
      n.down -= dt;
      n.moving = false;
      if (n.down <= 0) {
        n.down = 0; n.hp = Math.round(n.maxHp * 0.5);
        this.calm(n);
        this.say(n, pick(['Ugh... my head...', 'You... you brute!', 'Stay away from me!']));
        this.flee(n, 8);
      }
      this.pose(n, dt);
      return;
    }
    if (n === this.talking) { n.moving = false; n.pose = n.plan?.seat ? 'sit' : 'talk'; this.pose(n, dt); return; }
    if (n.hostile || n.pursue) { this.fight(n, dt); this.pose(n, dt); return; }
    if (n.fleeT > 0) {
      n.fleeT -= dt;
      const a = Math.atan2(n.x - P.pos.x, n.z - P.pos.z);
      this.moveToward(n, n.x + Math.sin(a) * 5, n.z + Math.cos(a) * 5, 4.2, dt);
      n.run = true;
      if (n.fleeT <= 0) { n.planKey = null; n.inside = null; }
      this.pose(n, dt);
      return;
    }
    n.thinkT = (n.thinkT || 0) - dt;
    if (n.thinkT <= 0) {
      n.thinkT = 1 + Math.random();
      const p = this.plan(n, hour, info);
      if (p.key !== n.planKey) {
        n.planKey = p.key;
        n.plan = p;
        const far = Math.hypot(p.x - n.x, p.z - n.z) > (p.shift || n.onShift ? 30 : 70);
        if (p.shift) {
          // at work for the player: walk over if it's close, otherwise they simply turn up
          if (far) { this.place(n, p); this.arrive(n); } else { n.path = [{ x: p.x, z: p.z, y: p.y }]; n.hidden = false; n.inside = null; }
          n.onShift = true;
        } else {
          if (n.onShift && far) { this.place(n, p); this.arrive(n); }
          else { n.path = this.route(n, info.town, { x: n.x, z: n.z }, n.inside, p, p.house || null); n.hidden = false; n.inside = null; }
          n.onShift = false;
        }
      }
    }
    if (n.path.length) {
      const tg = n.path[0];
      const dx = tg.x - n.x, dz = tg.z - n.z, d = Math.hypot(dx, dz);
      n.run = !!n.plan?.run;
      if (tg.door && d < 2.2) this.openDoor(tg.door, n);
      if (d < 0.25) {
        if (tg.y !== undefined) n.y = tg.y;
        n.path.shift();
        if (!n.path.length) this.arrive(n);
      } else {
        const m = Math.min(d, (n.run ? 3.2 : 1.45) * dt);
        n.x += dx / d * m; n.z += dz / d * m;
        n.face = Math.atan2(dx, dz);
        if (tg.y !== undefined) n.y += (tg.y - n.y) * Math.min(1, m / Math.max(0.3, d));
        else if (!n.inside) n.y = this.groundY(n.x, n.z, n.y);
        n.moving = true;
        n.pose = 'walk';
      }
    } else {
      n.moving = false;
      this.notice(n, dt);
    }
    this.pose(n, dt);
  }

  // standing about: turn to look at you when you're close, and sometimes say something
  notice(n, dt) {
    const g = this.game, P = g.player.pos;
    const d = Math.hypot(n.x - P.x, n.z - P.z);
    if (n.pose === 'sleep' || n.hidden || Math.abs(n.y - P.y) > 2.5) return;
    g.minds.init(n);
    // frightened people keep their distance
    if (n.fear >= 5 && d < 5 && n.job !== 'guard') {
      this.say(n, pick(['Stay away from me!', 'D-don\'t come any closer!', 'Leave me alone!']));
      this.flee(n, 3);
      return;
    }
    // a grudge can boil over
    if (n.anger >= 8 && d < 2.5 && g.law.brave(n) && !(n.grudgeT > g.time)) {
      n.grudgeT = g.time + 40;
      if (Math.random() < 0.5) { this.say(n, pick(['You! I haven\'t forgotten what you did!', 'I\'ve been waiting for you!'])); this.attack(n, 'grudge'); return; }
      this.say(n, pick(['I\'m watching you.', 'Don\'t push your luck.']));
    }
    // a drawn blade makes people nervous
    if (g.tool === 'sword' && !g.held && d < 3 && n.job !== 'guard' && !(n.bladeT > g.time)) {
      n.bladeT = g.time + 60;
      g.minds.feel(n, { fear: 1 });
      this.say(n, pick(['Careful where you point that!', 'Whoa, easy with the sword!', 'Put that away, you\'re scaring folk.']));
      return;
    }
    if (d < 3.5 && n.pose !== 'sit' && n.pose !== 'work') {
      const want = Math.atan2(P.x - n.x, P.z - n.z);
      let diff = ((want - n.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      n.face += diff * Math.min(1, dt * 4);
    } else if (n.plan && n.plan.face !== undefined && d > 6 && !n.moving) n.face = n.plan.face;
    if (d < 4.5 && this.commentT <= 0 && !(n.sayT > 0) && !this.game.ui.panelOpen) {
      const line = this.comment(n);
      if (line) { this.say(n, line); this.commentT = 9 + Math.random() * 8; n.lastComment = this.game.time; }
    }
  }

  comment(n) {
    const g = this.game, P = g.player, t = n.town;
    if (n.lastComment && g.time - n.lastComment < 90) return null;
    const rep = g.law.repOf(t), owed = g.law.bounty[t] || 0;
    const held = g.held?.def;
    const hour = g.sky.hour;
    const opts = [];
    const mood = g.minds.mood(n);
    if (mood === 'afraid' || mood === 'nervous') return pick(['...', 'P-please...', 'Oh, it\'s you...']);
    if (mood === 'furious') return pick(['You\'ve got some nerve.', 'Get out of my sight.', 'Hmph!']);
    if (mood === 'annoyed') opts.push('Hmph.', 'Still sore about earlier, you know.');
    if (mood === 'friend') opts.push('Good to see you, friend!', 'Ah! Come by for supper sometime.', 'There\'s my favourite newcomer.');
    if (owed > 0) opts.push('I know what you did.', 'Criminal...', 'Guards should lock you up.');
    if (n.disposition <= -3) opts.push('Keep away from me.', 'Hmph.', 'I\'ve got my eye on you.');
    if (held && held.bulky) opts.push(`Moving house? That ${held.name.toLowerCase()} looks heavy.`, `Where are you off to with a ${held.name.toLowerCase()}?`);
    else if (held && held.id === 'log') opts.push('Good bit of timber, that.');
    else if (held && held.cat === 'dish') opts.push(`Mm, that ${held.name.toLowerCase()} smells good!`);
    if (!g.held && g.tool === 'sword') opts.push('Put that blade away in town, will you?', 'No need for steel here, friend.');
    if (P.health < 40) opts.push('You look hurt! See a bed and some food.', 'You\'re bleeding, friend.');
    if (P.hunger < 15) opts.push('You look half starved. The tavern does a good stew.');
    if (hour >= 21 || hour < 5) opts.push('Late to be out and about.', 'Shouldn\'t you be abed?');
    if (hour >= 5 && hour < 9) opts.push('Morning!', 'Early start, eh?');
    const shops = g.business.shops().filter((s) => s.info.sold > 5);
    if (shops.length && rep >= 0) opts.push(`I hear ${shops[0].info.name} does good business.`, `Folk talk about ${shops[0].info.name}. Well done.`);
    if (rep >= 15) opts.push(`Good to see you, friend!`, 'Ah, the town\'s favourite newcomer!');
    else if (rep >= 5) opts.push('Hello again!', 'Good day to you.');
    else if (!opts.length) opts.push('Hello there.', 'Afternoon.', 'Lovely weather.', 'Mind how you go.');
    if (n.job === 'guard' && !owed) opts.push('Keep the peace, citizen.', 'All quiet today.');
    return pick(opts);
  }

  say(n, text) {
    n.sayT = 3;
    const P = this.game.player.pos;
    if (Math.hypot(n.x - P.x, n.z - P.z) < 30) this.game.ui.subtitle(n.name, text, 4);
  }

  lookAt(n) { const P = this.game.player.pos; n.face = Math.atan2(P.x - n.x, P.z - n.z); }

  moveToward(n, x, z, speed, dt) {
    const dx = x - n.x, dz = z - n.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { n.moving = false; return d; }
    const m = Math.min(d, speed * dt);
    n.x += dx / d * m; n.z += dz / d * m;
    const tmp = { x: n.x, z: n.z };
    this.game.collision.resolve(tmp, 0.3, n.y + 0.1, n.y + 1.7, n.y + 0.5);
    n.x = tmp.x; n.z = tmp.z;
    n.y = this.groundY(n.x, n.z, n.y);
    n.face = Math.atan2(dx, dz);
    n.moving = true;
    n.pose = 'walk';
    n.inside = null;
    return d;
  }

  // ---------- trouble ----------
  attack(n, why) {
    if (n.down || n.visitor) return;
    if (!n.hostile) this.say(n, pick(n.job === 'guard' ? ['You\'re under arrest!', 'Stop, criminal!'] : ['Right, you\'re for it!', 'Come here!', 'That\'s it!']));
    n.hostile = true; n.pursue = false; n.why = why; n.lostT = 0; n.atkT = 0.5; n.windup = 0;
    n.hidden = false; n.path = [];
    this.game.minds.feel(n, { anger: 2 });
    if (n.job === 'guard' && why !== 'backup') {
      for (const q of this.active) if (q !== n && q.job === 'guard' && q.town === n.town && !q.hidden && !q.down && !q.hostile && Math.hypot(q.x - n.x, q.z - n.z) < 70) { this.attack(q, 'backup'); }
      this.say(n, 'To me! Guards!');
    }
  }

  flee(n, secs) {
    if (n.job === 'guard') return;
    n.fleeT = secs; n.hostile = false; n.path = []; n.hidden = false;
  }

  calm(n) {
    n.hostile = false; n.pursue = false; n.windup = 0; n.planKey = null; n.path = []; n.inside = null; n.rage = 0;
  }

  fight(n, dt) {
    const g = this.game, P = g.player;
    const d = Math.hypot(n.x - P.pos.x, n.z - P.pos.z);
    // a guard closing in to arrest you
    if (n.pursue && !n.hostile) {
      if (!(g.law.bounty[n.town] > 0)) { n.pursue = false; return; }
      if (d > 2.4) { this.moveToward(n, P.pos.x, P.pos.z, d > 12 ? 5.0 : 3, dt); n.run = d > 12; }
      else { n.moving = false; n.pose = 'stand'; this.lookAt(n); g.law.confront(n); }
      return;
    }
    if (d > 45 || g.dying) { n.lostT += dt; if (n.lostT > 6 || g.dying) { this.calm(n); this.say(n, pick(['And stay away!', 'Coward!', 'Hmph. Good riddance.'])); } }
    else n.lostT = 0;
    if (d > 1.5) { this.moveToward(n, P.pos.x, P.pos.z, n.job === 'guard' ? 5.2 : 4.4, dt); n.run = true; n.pose = 'fight'; n.windup = 0; return; }
    n.moving = false; n.pose = 'fight';
    this.lookAt(n);
    n.atkT -= dt;
    if (n.windup > 0) {
      n.windup -= dt;
      if (n.windup <= 0) {
        if (d < 2.0) P.hurt((n.job === 'guard' ? 13 : 7) * (n.rage || 1), n.job === 'guard' ? 'a guard' : n.name, n);
        n.atkT = (1.1 + Math.random() * 0.6) / (n.rage || 1);
      }
    } else if (n.atkT <= 0) n.windup = 0.45;
  }

  // the player hits someone
  strike(n, dmg) {
    const g = this.game;
    if (n.down) return;
    if (n.visitor) { this.say(n, 'Hey! I\'m a paying customer!'); n.wait = 0.01; n.stage = 'out'; n.path = [...(n.back || [])]; return; }
    const first = !n.hostile;
    n.hp -= dmg;
    g.audio.hit();
    // knocked back a little
    const a = Math.atan2(n.x - g.player.pos.x, n.z - g.player.pos.z);
    n.x += Math.sin(a) * 0.4; n.z += Math.cos(a) * 0.4;
    g.minds.feel(n, { anger: 4, fear: 2, trust: -3 }, 'The newcomer struck me.');
    if (n.hp <= 0) {
      n.down = 45; n.hostile = false; n.pursue = false; n.hp = 0;
      this.say(n, 'Ugh...');
      g.law.crime('knockout', { x: n.x, z: n.z, victim: n, town: g.world.towns.find((t) => t.id === n.town) });
      g.skills.add('combat', 6);
      return;
    }
    if (first) g.law.crime('assault', { x: n.x, z: n.z, victim: n, town: g.world.towns.find((t) => t.id === n.town) });
    // losing badly: yield and run (guards never yield)
    if (n.hostile && n.job !== 'guard' && n.hp < n.maxHp * 0.35) {
      this.calm(n);
      this.say(n, pick(['Alright, alright! I yield!', 'Enough! Enough, I give up!', 'Stop! Please, you win!']));
      g.minds.feel(n, { fear: 5 }, 'I lost a fight with the newcomer.');
      this.flee(n, 12);
      return;
    }
    if (g.law.brave(n) || n.hostile) this.attack(n, 'hit');
    else { this.say(n, pick(['Ow! Please, stop!', 'Help! Somebody help!', 'Don\'t hurt me!'])); this.flee(n, 10); }
    g.skills.add('combat', 2);
  }

  // something thrown hits a person
  hitBy(n, p, speed) {
    if (n.down || n.hidden || n.hitCool > this.game.time) return;
    n.hitCool = this.game.time + 1;
    const dmg = Math.min(30, p.def.w * speed * 0.25);
    if (dmg < 2) { this.say(n, pick(['Hey! Watch it!', 'Oi! Careful!'])); n.disposition -= 0.5; return; }
    this.strike(n, dmg);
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

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    const test = (n) => {
      if (!n.body || n.hidden) return;
      const cy = n.y + (n.down ? 0.25 : n.pose === 'sleep' ? 0.7 : n.pose === 'sit' ? 1.0 : 1.2);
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
    const n = { id: `v${rnd}`, name: 'Customer', visitor: true, female: Math.random() < 0.5, job: 'customer', skin: rnd % 5, shirt: (rnd >> 3) % 8, hair: (rnd >> 6) % 6, age: 'adult', memory: [], traits: [], shop, town: this.game.world.nearestTown(from.x, from.z).town?.id };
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
            if (!sold) this.say(n, pick(['Nothing left? Shame.', 'Empty shelves... I\'ll come back another day.']));
            else if (Math.random() < 0.3) this.say(n, pick(['Lovely, thank you!', 'Smells wonderful.', 'I\'ll be back for more.']));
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
          const m = Math.min(d, (n.stage === 'out' && n.fled ? 4 : 1.5) * dt);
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
