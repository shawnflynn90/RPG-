// When several things come at you at once: bandits, wolves, the dead, angry townsfolk. They have bodies, so
// they don't stand inside each other or inside you. They spread out round you instead of queuing in a line,
// and only a few close in to strike at a time; the rest circle a little way off, watching for an opening,
// and step in when one of the others falls back or goes down.
import { WALK_IGNORE } from '../world/Collision.js';

const MAX_ATTACKERS = 3;

export class Crowd {
  constructor(game) {
    this.game = game;
  }

  // everyone currently fighting the player, with how wide they are
  gather() {
    const g = this.game, out = [];
    const sc = (o) => o.scale || 1;
    for (const b of g.bandits.list) if (!b.dead && b.state === 'attack') out.push({ o: b, r: 0.4, reach: 1.6 });
    for (const f of g.foes.list) if (!f.dead && f.state === 'attack') out.push({ o: f, r: (f.bodyKind === 'human' ? 0.4 : 0.55) * sc(f), reach: f.job === 'troll' ? 2.4 : f.bodyKind === 'human' ? 1.6 : 1.5 });
    for (const a of g.animals.list) if (!a.dead && a.state === 'attack') out.push({ o: a, r: a.P.r * 0.6, reach: 1.7, animal: true });
    for (const n of g.people.active) if ((n.hostile || (n.pursue && n.job === 'guard')) && !n.down) out.push({ o: n, r: 0.35, reach: 1.5, person: true });
    return out;
  }

  update(dt) {
    const g = this.game, P = g.player.pos;
    const list = this.gather();
    if (!list.length) return;
    for (const e of list) { const o = e.o; e.dx = o.x - P.x; e.dz = o.z - P.z; e.d = Math.hypot(e.dx, e.dz) || 0.01; e.ang = Math.atan2(e.dz, e.dx); }
    const near = list.filter((e) => e.d < 9 && Math.abs((e.o.y ?? P.y) - P.y) < 3);
    // who gets to swing: the closest few (anyone already mid-swing keeps their turn)
    near.sort((a, b) => (b.o.windup > 0) - (a.o.windup > 0) || a.d - b.d);
    near.forEach((e, i) => { e.turn = i < MAX_ATTACKERS; });
    // spread them round you: nudge bearings apart so nobody stands in another's way
    const ring = [...near].sort((a, b) => a.ang - b.ang);
    for (let pass = 0; pass < 3 && ring.length > 1; pass++) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        let gap = b.ang - a.ang; if (i === ring.length - 1) gap += Math.PI * 2;
        const want = Math.max(0.5, (a.r + b.r + 0.3) / Math.max(1.2, Math.min(a.d, b.d)));
        if (gap < want) { const push = (want - gap) / 2; a.ang -= push; b.ang += push; }
      }
    }
    for (const e of list) e.o.hold = false;
    for (const e of near) {
      const o = e.o;
      const hold = !e.turn;
      o.hold = hold;
      const dist = hold ? 4.2 + e.r : Math.max(e.reach * 0.85, Math.min(e.d, e.reach + 0.2));
      const tx = P.x + Math.cos(e.ang) * dist, tz = P.z + Math.sin(e.ang) * dist;
      const mx = tx - o.x, mz = tz - o.z, m = Math.hypot(mx, mz);
      // waiting their turn: circle at a distance and don't strike; with a turn: slide toward their own side of you
      const speed = hold ? 3.2 : 2.0;
      if (m > 0.05 && (hold || e.d < e.reach + 1.2)) {
        const k = Math.min(1, speed * dt / m);
        g.collision.shove(o, mx * k, mz * k, Math.min(0.5, e.r));
      }
      if (hold) {
        o.windup = 0;
        if (o.atkT !== undefined) o.atkT = Math.max(o.atkT, 0.4);
        if (!e.animal) { o.face = Math.atan2(P.x - o.x, P.z - o.z); o.moving = m > 0.3; }
        else o.heading = Math.atan2(o.x - P.x, o.z - P.z) + Math.PI;
      }
    }
    // bodies: no standing inside one another, or inside you
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (Math.abs((a.o.y ?? 0) - (b.o.y ?? 0)) > 2) continue;
        let dx = b.o.x - a.o.x, dz = b.o.z - a.o.z, d = Math.hypot(dx, dz);
        const over = a.r + b.r - d;
        if (over <= 0) continue;
        if (d < 1e-4) { dx = Math.cos(i * 2.3); dz = Math.sin(i * 2.3); d = 1; }
        const ux = dx / d, uz = dz / d, k = over * 0.5;
        g.collision.shove(a.o, -ux * k, -uz * k, Math.min(0.5, a.r)); g.collision.shove(b.o, ux * k, uz * k, Math.min(0.5, b.r));
      }
      const dx = a.o.x - P.x, dz = a.o.z - P.z, d = Math.hypot(dx, dz) || 0.01;
      const over = 0.35 + a.r - d;
      if (over > 0 && Math.abs((a.o.y ?? P.y) - P.y) < 2) g.collision.shove(a.o, dx / d * over, dz / d * over, Math.min(0.5, a.r));
    }
    // keep them out of walls after all that pushing
    for (const e of list) {
      const o = e.o, y = o.y ?? P.y, tmp = { x: o.x, z: o.z };
      g.collision.resolve(tmp, Math.min(0.5, e.r), y + 0.2, y + 1.6, y + 0.45, e.person ? WALK_IGNORE : undefined);
      o.x = tmp.x; o.z = tmp.z;
    }
  }
}
