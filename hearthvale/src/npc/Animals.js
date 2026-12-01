// Wildlife: deer and rabbits graze in the meadows and woods around you and bolt when you come close.
// Hunt them for meat. They are spawned around the player and forgotten when far away.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';

const KINDS = {
  deer: { hp: 3, speed: 7.5, walk: 1.2, flee: 16, meat: 3, scale: 1 },
  rabbit: { hp: 1, speed: 6.5, walk: 0.8, flee: 9, meat: 1, scale: 1 },
  chicken: { hp: 1, speed: 3.2, walk: 0.6, flee: 3, meat: 1, scale: 1, egg: true },
};

function parts(kind) {
  const mk = (seed, f) => { const g = new Geo(seed); f(g); return g.build(); };
  if (kind === 'deer') {
    const fur = [0.58, 0.4, 0.25];
    return {
      body: mk(1, (g) => { g.box(0.42, 0.45, 1.15, { y: 0, color: fur }); g.box(0.36, 0.3, 0.18, { y: 0.05, z: 0.62, color: [0.9, 0.86, 0.8] }); g.box(0.24, 0.6, 0.26, { y: 0.35, z: -0.6, rx: 0.5, color: fur }); g.box(0.22, 0.24, 0.42, { y: 0.7, z: -0.85, color: fur }); g.box(0.1, 0.1, 0.1, { y: 0.66, z: -1.08, color: C.black }); for (const s of [-1, 1]) { g.box(0.06, 0.18, 0.1, { x: s * 0.13, y: 0.88, z: -0.75, rz: s * 0.4, color: fur }); g.cyl(0.015, 0.02, 0.35, 4, { x: s * 0.08, y: 1.0, z: -0.78, rz: s * 0.3, color: [0.75, 0.7, 0.6] }); } }),
      leg: mk(2, (g) => { g.box(0.09, 0.75, 0.09, { y: -0.375, color: fur }); g.box(0.1, 0.06, 0.12, { y: -0.75, color: C.black }); }),
      legY: 0.0, bodyY: 0.98, legs: [[-0.14, -0.45], [0.14, -0.45], [-0.14, 0.45], [0.14, 0.45]],
    };
  }
  if (kind === 'chicken') {
    return {
      body: mk(3, (g) => { g.sphere(0.16, { y: 0.0, sz: 1.3, color: C.white }); g.sphere(0.08, { y: 0.15, z: -0.15, color: C.white }); g.cone(0.03, 0.06, 4, { y: 0.15, z: -0.24, rx: -1.57, color: C.carrot }); g.box(0.03, 0.06, 0.06, { y: 0.24, z: -0.14, color: C.red }); g.box(0.04, 0.12, 0.12, { y: 0.06, z: 0.2, rx: -0.6, color: C.white }); }),
      leg: mk(4, (g) => g.box(0.025, 0.16, 0.025, { y: -0.08, color: C.carrot })),
      bodyY: 0.22, legs: [[-0.05, 0], [0.05, 0]],
    };
  }
  const fur = [0.55, 0.47, 0.38];
  return {
    body: mk(5, (g) => { g.sphere(0.16, { y: 0.0, sz: 1.4, color: fur }); g.sphere(0.1, { y: 0.1, z: -0.2, color: fur }); for (const s of [-1, 1]) g.box(0.04, 0.2, 0.06, { x: s * 0.04, y: 0.27, z: -0.18, rx: 0.3, color: fur }); g.sphere(0.05, { y: 0.05, z: 0.24, color: C.white }); }),
    leg: mk(6, (g) => g.box(0.05, 0.12, 0.08, { y: -0.06, color: fur })),
    bodyY: 0.14, legs: [[-0.07, -0.12], [0.07, -0.12], [-0.08, 0.15], [0.08, 0.15]],
  };
}

export class Animals {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.parts = { deer: parts('deer'), rabbit: parts('rabbit'), chicken: parts('chicken') };
    this.spawnT = 0;
  }

  make(kind, x, z) {
    const P = this.parts[kind];
    const grp = new THREE.Group();
    const body = new THREE.Mesh(P.body, this.game.mat);
    body.position.y = P.bodyY;
    body.castShadow = true;
    grp.add(body);
    const legs = P.legs.map(([lx, lz]) => {
      const l = new THREE.Mesh(P.leg, this.game.mat);
      l.position.set(lx, P.bodyY - (kind === 'deer' ? 0.2 : 0.06), lz);
      grp.add(l);
      return l;
    });
    const a = { kind, def: KINDS[kind], x, z, y: this.game.world.height(x, z), heading: Math.random() * 6.28, speed: 0, state: 'graze', t: Math.random() * 4, hp: KINDS[kind].hp, grp, legs, phase: 0, body };
    grp.userData.animal = a;
    body.userData.animal = a;
    this.game.scene.add(grp);
    this.list.push(a);
    return a;
  }

  remove(a) {
    this.game.scene.remove(a.grp);
    this.list.splice(this.list.indexOf(a), 1);
  }

  update(dt, pp) {
    const w = this.game.world;
    // keep a handful of animals around the player out in the wild
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 2;
      for (const a of [...this.list]) if (Math.hypot(a.x - pp.x, a.z - pp.z) > 260 && !a.tame) this.remove(a);
      const wild = this.list.filter((a) => !a.tame).length;
      if (wild < 14) {
        const ang = Math.random() * 6.28, r = 110 + Math.random() * 120;
        const x = pp.x + Math.cos(ang) * r, z = pp.z + Math.sin(ang) * r;
        const h = w.height(x, z);
        if (h > 2 && h < 170 && !w.townAt(x, z, 40) && w.slope(x, z) < 0.6) {
          const kind = Math.random() < 0.45 ? 'deer' : 'rabbit';
          const n = kind === 'deer' ? 1 + Math.floor(Math.random() * 3) : 1;
          for (let k = 0; k < n; k++) this.make(kind, x + k * 3, z + k * 2);
        }
      }
      // chickens peck about every village square
      for (const t of w.towns) {
        const d = Math.hypot(t.x - pp.x, t.z - pp.z);
        if (d < 220 && !t.hens) { t.hens = []; for (let k = 0; k < 4; k++) { const c = this.make('chicken', t.x + 14 + k, t.z + 12 - k); c.tame = t; t.hens.push(c); } }
        if (d > 320 && t.hens) { for (const c of t.hens) if (this.list.includes(c)) this.remove(c); t.hens = null; }
      }
    }
    for (const a of this.list) {
      const dx = a.x - pp.x, dz = a.z - pp.z, d = Math.hypot(dx, dz);
      a.t -= dt;
      if (a.dead) continue;
      const scared = d < a.def.flee || (a.hurt && d < 60);
      if (scared && a.state !== 'flee') { a.state = 'flee'; a.t = 4 + Math.random() * 2; }
      if (a.state === 'flee') {
        const away = Math.atan2(dx, dz);
        a.heading = away + Math.sin(this.game.time * 2 + a.x) * 0.4;
        a.speed = a.def.speed;
        if (a.t <= 0 && !scared) { a.state = 'graze'; a.t = 3; a.hurt = false; }
      } else if (a.t <= 0) {
        if (a.state === 'graze') { a.state = 'walk'; a.t = 2 + Math.random() * 4; a.heading += (Math.random() - 0.5) * 2.5; }
        else { a.state = 'graze'; a.t = 3 + Math.random() * 6; }
      }
      if (a.state === 'graze') a.speed = 0;
      if (a.state === 'walk') a.speed = a.def.walk;
      if (a.tame) {
        // hens stay near the square
        const t = a.tame, tx = t.x + 13 - a.x, tz = t.z + 11 - a.z;
        if (Math.hypot(tx, tz) > 9) a.heading = Math.atan2(tx, tz);
      }
      const nx = a.x + Math.sin(a.heading) * a.speed * dt, nz = a.z + Math.cos(a.heading) * a.speed * dt;
      const nh = w.height(nx, nz);
      if (nh > 0.5 && Math.abs(nh - a.y) < 2) { a.x = nx; a.z = nz; a.y = nh; }
      else a.heading += 1.5;
      const tmp = { x: a.x, z: a.z };
      if (this.game.collision.resolve(tmp, 0.4, a.y + 0.1, a.y + 1, a.y + 0.3)) { a.x = tmp.x; a.z = tmp.z; a.heading += 0.8; }
      a.phase += dt * a.speed * (a.kind === 'deer' ? 2.2 : 5);
      a.grp.position.set(a.x, a.y, a.z);
      a.grp.rotation.y = a.heading + Math.PI;
      const sw = a.speed > 0 ? Math.sin(a.phase) * (a.state === 'flee' ? 0.7 : 0.35) : 0;
      a.legs.forEach((l, i) => { l.rotation.x = (i % 2 === (i < 2 ? 0 : 1) ? sw : -sw); });
      a.body.rotation.x = a.state === 'graze' && a.kind === 'deer' ? 0.25 : 0;
      a.grp.visible = d < 200;
      // hens lay eggs now and then
      if (a.def.egg && Math.random() < dt / 240) this.game.props.spawn('egg', a.x, a.y + 0.2, a.z, 0);
    }
  }

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    for (const a of this.list) {
      if (a.dead) continue;
      const r = a.kind === 'deer' ? 0.75 : 0.3;
      const cy = a.y + (a.kind === 'deer' ? 1.0 : 0.15);
      const ox = origin.x - a.x, oy = origin.y - cy, oz = origin.z - a.z;
      const b = ox * dir.x + oy * dir.y + oz * dir.z, c = ox * ox + oy * oy + oz * oz - r * r;
      const disc = b * b - c;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < bt) { bt = t; best = a; }
    }
    return best ? { animal: best, t: bt } : null;
  }

  hit(a, dmg, from) {
    a.hp -= dmg;
    a.hurt = true;
    a.state = 'flee'; a.t = 6;
    this.game.audio.hit();
    if (a.hp <= 0) {
      a.dead = true;
      for (let k = 0; k < a.def.meat; k++) this.game.props.pop('raw_meat', a.x, a.y + 0.6, a.z, 1.2);
      if (a.tame) a.tame.hens = a.tame.hens.filter((c) => c !== a);
      this.remove(a);
      return true;
    }
    return false;
  }
}
