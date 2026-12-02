// Wildlife: deer and rabbits graze and bolt when you come close; boars mind their own business until
// provoked; wolves hunt in packs in the forests and hills, mostly at night. Village hens peck about the
// squares (they belong to the town). Animals are spawned around the player and forgotten when far away.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';

export const KINDS = {
  deer: { name: 'deer', hp: 30, speed: 7.5, walk: 1.2, flee: 16, meat: 3, hide: 0.5, xp: 25 },
  rabbit: { name: 'rabbit', hp: 8, speed: 6.5, walk: 0.8, flee: 9, meat: 1, hide: 0, xp: 10 },
  chicken: { name: 'hen', hp: 6, speed: 3.2, walk: 0.6, flee: 3, meat: 1, hide: 0, xp: 4, egg: true },
  wolf: { name: 'wolf', hp: 40, speed: 7.0, walk: 1.4, flee: 0, meat: 1, hide: 1, xp: 35, hunter: true, dmg: 9, sight: 30 },
  bear: { name: 'bear', hp: 130, speed: 6.4, walk: 0.9, flee: 0, meat: 4, hide: 2, xp: 70, dmg: 20, sight: 12, claws: true },
  fox: { name: 'fox', hp: 7, speed: 7.5, walk: 1.0, flee: 12, meat: 0, hide: 0.6, xp: 12 },
  goat: { name: 'mountain goat', hp: 22, speed: 6.5, walk: 0.8, flee: 15, meat: 2, hide: 0.5, xp: 18 },
  // farm animals: they belong to somebody
  cow: { name: 'cow', hp: 60, speed: 3.5, walk: 0.5, flee: 3, meat: 4, hide: 1, xp: 6, farm: true },
  sheep: { name: 'sheep', hp: 25, speed: 4.5, walk: 0.6, flee: 4, meat: 2, hide: 1, xp: 5, farm: true },
  pig: { name: 'pig', hp: 35, speed: 4, walk: 0.6, flee: 3, meat: 3, hide: 0.5, xp: 5, farm: true },
  boar: { name: 'boar', hp: 55, speed: 6.0, walk: 0.9, flee: 0, meat: 3, hide: 1, xp: 40, dmg: 12, sight: 6 },
};

function parts(kind) {
  const mk = (seed, f) => { const g = new Geo(seed); f(g); return g.build(); };
  if (kind === 'deer') {
    const fur = [0.58, 0.4, 0.25];
    return {
      body: mk(1, (g) => { g.box(0.42, 0.45, 1.15, { y: 0, color: fur }); g.box(0.36, 0.3, 0.18, { y: 0.05, z: 0.62, color: [0.9, 0.86, 0.8] }); g.box(0.24, 0.6, 0.26, { y: 0.35, z: -0.6, rx: 0.5, color: fur }); g.box(0.22, 0.24, 0.42, { y: 0.7, z: -0.85, color: fur }); g.box(0.1, 0.1, 0.1, { y: 0.66, z: -1.08, color: C.black }); for (const s of [-1, 1]) { g.box(0.06, 0.18, 0.1, { x: s * 0.13, y: 0.88, z: -0.75, rz: s * 0.4, color: fur }); g.cyl(0.015, 0.02, 0.35, 4, { x: s * 0.08, y: 1.0, z: -0.78, rz: s * 0.3, color: [0.75, 0.7, 0.6] }); g.cyl(0.012, 0.015, 0.18, 4, { x: s * 0.14, y: 1.12, z: -0.82, rz: s * 0.9, color: [0.75, 0.7, 0.6] }); } for (const s of [-1, 1]) g.box(0.02, 0.03, 0.03, { x: s * 0.11, y: 0.76, z: -0.98, color: C.black }); }),
      leg: mk(2, (g) => { g.box(0.09, 0.75, 0.09, { y: -0.375, color: fur }); g.box(0.1, 0.06, 0.12, { y: -0.75, color: C.black }); }),
      bodyY: 0.98, legY: -0.2, legs: [[-0.14, -0.45], [0.14, -0.45], [-0.14, 0.45], [0.14, 0.45]], r: 0.75, cy: 1.0,
    };
  }
  if (kind === 'wolf') {
    const fur = [0.45, 0.45, 0.47], pale = [0.72, 0.7, 0.68];
    return {
      body: mk(7, (g) => {
        g.box(0.36, 0.38, 0.95, { color: fur }); g.box(0.3, 0.2, 0.7, { y: -0.12, color: pale });
        g.box(0.4, 0.42, 0.3, { y: 0.06, z: -0.4, color: fur }); // ruff
        g.box(0.26, 0.26, 0.3, { y: 0.2, z: -0.66, color: fur }); // head
        g.box(0.14, 0.13, 0.22, { y: 0.13, z: -0.88, color: pale }); // snout
        g.box(0.06, 0.05, 0.05, { y: 0.18, z: -0.99, color: C.black });
        for (const s of [-1, 1]) { g.cone(0.05, 0.14, 4, { x: s * 0.08, y: 0.38, z: -0.6, color: fur }); g.box(0.03, 0.025, 0.02, { x: s * 0.07, y: 0.25, z: -0.81, color: [0.9, 0.75, 0.2] }); }
        g.cyl(0.05, 0.08, 0.45, 5, { y: 0.05, z: 0.62, rx: -1.0, color: fur }); // tail
      }),
      leg: mk(8, (g) => { g.box(0.08, 0.5, 0.09, { y: -0.25, color: fur }); g.box(0.09, 0.05, 0.12, { y: -0.5, z: -0.02, color: [0.3, 0.3, 0.3] }); }),
      bodyY: 0.68, legY: -0.15, legs: [[-0.12, -0.35], [0.12, -0.35], [-0.12, 0.35], [0.12, 0.35]], r: 0.55, cy: 0.7,
    };
  }
  if (kind === 'bear') {
    const fur = [0.3, 0.2, 0.13];
    return {
      body: mk(11, (g) => {
        g.sphere(0.6, { sz: 1.45, sy: 0.85, color: fur });
        g.sphere(0.4, { y: 0.25, z: -0.45, color: fur }); // hump
        g.sphere(0.3, { y: 0.2, z: -0.95, color: fur }); // head
        g.box(0.2, 0.17, 0.25, { y: 0.12, z: -1.22, color: [0.5, 0.38, 0.28] });
        g.box(0.08, 0.06, 0.05, { y: 0.17, z: -1.35, color: C.black });
        for (const s of [-1, 1]) { g.sphere(0.07, { x: s * 0.18, y: 0.45, z: -0.9, color: fur }); g.box(0.04, 0.04, 0.03, { x: s * 0.12, y: 0.28, z: -1.18, color: C.black }); }
      }),
      leg: mk(12, (g) => { g.box(0.22, 0.6, 0.24, { y: -0.3, color: fur }); g.box(0.24, 0.08, 0.3, { y: -0.62, z: -0.04, color: [0.2, 0.14, 0.1] }); }),
      bodyY: 0.95, legY: -0.25, legs: [[-0.28, -0.6], [0.28, -0.6], [-0.28, 0.6], [0.28, 0.6]], r: 0.9, cy: 0.95,
    };
  }
  if (kind === 'fox') {
    const fur = [0.85, 0.42, 0.15];
    return {
      body: mk(13, (g) => { g.box(0.2, 0.2, 0.55, { color: fur }); g.box(0.16, 0.12, 0.4, { y: -0.06, color: [0.95, 0.92, 0.88] }); g.box(0.17, 0.16, 0.2, { y: 0.1, z: -0.34, color: fur }); g.cone(0.06, 0.14, 4, { y: 0.06, z: -0.5, rx: -1.57, color: fur }); for (const s of [-1, 1]) g.cone(0.04, 0.1, 4, { x: s * 0.06, y: 0.24, z: -0.32, color: fur }); g.cyl(0.03, 0.08, 0.4, 6, { y: 0.02, z: 0.42, rx: -1.2, color: fur }); g.sphere(0.04, { y: -0.08, z: 0.6, color: C.white }); }),
      leg: mk(14, (g) => g.box(0.05, 0.25, 0.05, { y: -0.12, color: [0.25, 0.18, 0.12] })),
      bodyY: 0.33, legY: -0.08, legs: [[-0.07, -0.2], [0.07, -0.2], [-0.07, 0.2], [0.07, 0.2]], r: 0.3, cy: 0.33,
    };
  }
  if (kind === 'goat') {
    const fur = [0.85, 0.82, 0.76];
    return {
      body: mk(15, (g) => { g.box(0.34, 0.38, 0.8, { color: fur }); g.box(0.2, 0.4, 0.22, { y: 0.28, z: -0.42, rx: 0.4, color: fur }); g.box(0.17, 0.2, 0.3, { y: 0.48, z: -0.6, color: fur }); g.box(0.06, 0.15, 0.06, { y: 0.3, z: -0.72, color: fur }); for (const s of [-1, 1]) g.cone(0.03, 0.28, 5, { x: s * 0.06, y: 0.68, z: -0.5, rx: 0.7, color: [0.35, 0.3, 0.25] }); }),
      leg: mk(16, (g) => { g.box(0.07, 0.55, 0.07, { y: -0.27, color: fur }); g.box(0.08, 0.05, 0.08, { y: -0.55, color: [0.2, 0.18, 0.15] }); }),
      bodyY: 0.75, legY: -0.15, legs: [[-0.1, -0.3], [0.1, -0.3], [-0.1, 0.3], [0.1, 0.3]], r: 0.5, cy: 0.75,
    };
  }
  if (kind === 'boar') {
    const fur = [0.3, 0.22, 0.16];
    return {
      body: mk(9, (g) => {
        g.sphere(0.4, { sz: 1.55, sy: 0.9, color: fur });
        g.box(0.06, 0.12, 0.8, { y: 0.36, color: [0.2, 0.15, 0.1] }); // bristle ridge
        g.box(0.32, 0.32, 0.35, { y: 0.0, z: -0.62, color: fur });
        g.box(0.2, 0.16, 0.18, { y: -0.08, z: -0.85, color: [0.45, 0.35, 0.3] }); // snout
        g.box(0.14, 0.1, 0.02, { y: -0.08, z: -0.95, color: [0.3, 0.22, 0.2] });
        for (const s of [-1, 1]) { g.cone(0.025, 0.14, 4, { x: s * 0.1, y: -0.06, z: -0.9, rx: -0.9, color: [0.95, 0.92, 0.82] }); g.box(0.07, 0.12, 0.03, { x: s * 0.12, y: 0.2, z: -0.55, rz: s * 0.4, color: fur }); g.box(0.03, 0.03, 0.02, { x: s * 0.1, y: 0.08, z: -0.8, color: C.black }); }
      }),
      leg: mk(10, (g) => { g.box(0.1, 0.32, 0.1, { y: -0.16, color: fur }); g.box(0.1, 0.05, 0.12, { y: -0.33, color: C.black }); }),
      bodyY: 0.55, legY: -0.2, legs: [[-0.16, -0.35], [0.16, -0.35], [-0.16, 0.35], [0.16, 0.35]], r: 0.6, cy: 0.55,
    };
  }
  if (kind === 'cow') {
    const hide = [0.92, 0.9, 0.86], spot = [0.25, 0.2, 0.18];
    return {
      body: mk(21, (g) => {
        g.box(0.6, 0.6, 1.4, { color: hide });
        g.box(0.62, 0.45, 0.45, { y: 0.05, z: 0.2, color: spot }); g.box(0.4, 0.3, 0.3, { x: 0.12, y: 0.12, z: -0.45, color: spot });
        g.box(0.36, 0.38, 0.45, { y: 0.2, z: -0.88, color: hide }); g.box(0.3, 0.2, 0.12, { y: 0.08, z: -1.12, color: [0.85, 0.65, 0.6] });
        for (const s of [-1, 1]) { g.cone(0.04, 0.16, 4, { x: s * 0.18, y: 0.45, z: -0.85, rz: -s * 1.0, color: [0.9, 0.88, 0.8] }); g.box(0.1, 0.05, 0.12, { x: s * 0.24, y: 0.3, z: -0.8, color: hide }); }
        g.box(0.2, 0.14, 0.2, { y: -0.32, z: 0.25, color: [0.9, 0.7, 0.68] }); // udder
        g.cyl(0.03, 0.03, 0.5, 4, { y: -0.05, z: 0.72, rx: 0.3, color: hide });
      }),
      leg: mk(22, (g) => { g.box(0.14, 0.62, 0.14, { y: -0.31, color: hide }); g.box(0.15, 0.08, 0.16, { y: -0.63, color: [0.2, 0.18, 0.16] }); }),
      bodyY: 1.0, legY: -0.25, legs: [[-0.2, -0.5], [0.2, -0.5], [-0.2, 0.5], [0.2, 0.5]], r: 0.8, cy: 1.0,
    };
  }
  if (kind === 'sheep') {
    const wool = [0.93, 0.92, 0.88];
    return {
      body: mk(23, (g) => { g.sphere(0.42, { sz: 1.35, sy: 0.85, color: wool, vary: 0.04 }); for (let k = 0; k < 6; k++) g.sphere(0.18, { x: Math.cos(k) * 0.28, y: 0.25, z: -0.35 + k * 0.14, color: wool }); g.box(0.2, 0.24, 0.3, { y: 0.1, z: -0.6, color: [0.2, 0.18, 0.17] }); for (const s of [-1, 1]) g.box(0.12, 0.05, 0.06, { x: s * 0.15, y: 0.17, z: -0.55, color: [0.2, 0.18, 0.17] }); }),
      leg: mk(24, (g) => g.box(0.07, 0.4, 0.07, { y: -0.2, color: [0.2, 0.18, 0.17] })),
      bodyY: 0.65, legY: -0.2, legs: [[-0.14, -0.3], [0.14, -0.3], [-0.14, 0.3], [0.14, 0.3]], r: 0.55, cy: 0.65,
    };
  }
  if (kind === 'pig') {
    const skin = [0.92, 0.68, 0.64];
    return {
      body: mk(25, (g) => { g.sphere(0.36, { sz: 1.5, sy: 0.85, color: skin }); g.box(0.26, 0.24, 0.2, { y: 0.0, z: -0.55, color: skin }); g.cyl(0.08, 0.08, 0.06, 8, { y: -0.02, z: -0.67, rx: 1.57, color: [0.85, 0.55, 0.55] }); for (const s of [-1, 1]) { g.box(0.08, 0.1, 0.03, { x: s * 0.11, y: 0.16, z: -0.5, rz: s * 0.5, color: skin }); g.box(0.03, 0.03, 0.02, { x: s * 0.07, y: 0.07, z: -0.66, color: [0.1, 0.1, 0.1] }); } g.torus(0.04, 0.012, { y: 0.15, z: 0.52, color: skin }); }),
      leg: mk(26, (g) => g.box(0.09, 0.26, 0.09, { y: -0.13, color: skin })),
      bodyY: 0.45, legY: -0.15, legs: [[-0.14, -0.3], [0.14, -0.3], [-0.14, 0.3], [0.14, 0.3]], r: 0.5, cy: 0.45,
    };
  }
  if (kind === 'chicken') {
    return {
      body: mk(3, (g) => { g.sphere(0.16, { y: 0.0, sz: 1.3, color: C.white }); g.sphere(0.08, { y: 0.15, z: -0.15, color: C.white }); g.cone(0.03, 0.06, 4, { y: 0.15, z: -0.24, rx: -1.57, color: C.carrot }); g.box(0.03, 0.06, 0.06, { y: 0.24, z: -0.14, color: C.red }); g.box(0.04, 0.12, 0.12, { y: 0.06, z: 0.2, rx: -0.6, color: C.white }); }),
      leg: mk(4, (g) => g.box(0.025, 0.16, 0.025, { y: -0.08, color: C.carrot })),
      bodyY: 0.22, legY: -0.06, legs: [[-0.05, 0], [0.05, 0]], r: 0.3, cy: 0.2,
    };
  }
  const fur = [0.55, 0.47, 0.38];
  return {
    body: mk(5, (g) => { g.sphere(0.16, { y: 0.0, sz: 1.4, color: fur }); g.sphere(0.1, { y: 0.1, z: -0.2, color: fur }); for (const s of [-1, 1]) g.box(0.04, 0.2, 0.06, { x: s * 0.04, y: 0.27, z: -0.18, rx: 0.3, color: fur }); g.sphere(0.05, { y: 0.05, z: 0.24, color: C.white }); }),
    leg: mk(6, (g) => g.box(0.05, 0.12, 0.08, { y: -0.06, color: fur })),
    bodyY: 0.14, legY: -0.06, legs: [[-0.07, -0.12], [0.07, -0.12], [-0.08, 0.15], [0.08, 0.15]], r: 0.3, cy: 0.15,
  };
}

export class Animals {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.parts = {};
    for (const k in KINDS) this.parts[k] = parts(k);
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
      l.position.set(lx, P.bodyY + P.legY, lz);
      grp.add(l);
      return l;
    });
    const a = { kind, def: KINDS[kind], P, x, z, y: this.game.world.height(x, z), heading: Math.random() * 6.28, speed: 0, state: 'graze', t: Math.random() * 4, hp: KINDS[kind].hp, grp, legs, phase: 0, body, atkT: 0, windup: 0 };
    grp.userData.animal = a;
    body.userData.animal = a;
    this.game.scene.add(grp);
    this.list.push(a);
    return a;
  }

  remove(a) {
    this.game.scene.remove(a.grp);
    const i = this.list.indexOf(a);
    if (i >= 0) this.list.splice(i, 1);
  }

  spawnAround(pp) {
    const w = this.game.world, night = this.game.sky.night > 0.5;
    const ang = Math.random() * 6.28, r = 110 + Math.random() * 120;
    const x = pp.x + Math.cos(ang) * r, z = pp.z + Math.sin(ang) * r;
    const h = w.height(x, z);
    if (h < 2 || h > 200 || w.slope(x, z) > 0.6) return;
    const { d: dTown } = w.nearestTown(x, z);
    if (dTown < 160) return;
    const fm = w.forestMask(x, z), mm = w.mountainMask(x, z);
    const roll = Math.random();
    let kind, n = 1;
    if ((fm > 0.45 || mm > 0.3) && dTown > 350 && roll < (night ? 0.45 : 0.1)) { kind = 'wolf'; n = 2 + Math.floor(Math.random() * 2); }
    else if ((fm > 0.55 || mm > 0.35) && dTown > 450 && roll < 0.22) kind = 'bear';
    else if (mm > 0.3 && h > 80 && roll < 0.55) { kind = 'goat'; n = 2 + Math.floor(Math.random() * 3); }
    else if (roll > 0.85) kind = 'fox';
    else if (fm > 0.35 && roll < 0.35) kind = 'boar';
    else kind = Math.random() < 0.5 ? 'deer' : 'rabbit';
    if (kind === 'deer') n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) this.make(kind, x + k * 2.5, z + (k % 2) * 2);
  }

  update(dt, pp) {
    const g = this.game, w = g.world;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 2;
      for (const a of [...this.list]) if (Math.hypot(a.x - pp.x, a.z - pp.z) > 270 && !a.tame) this.remove(a);
      const wild = this.list.filter((a) => !a.tame).length;
      if (wild < 16) this.spawnAround(pp);
      // hens peck about every village square
      for (const t of w.towns) {
        const d = Math.hypot(t.x - pp.x, t.z - pp.z);
        if (d < 220 && !t.hens) { t.hens = []; for (let k = 0; k < 4; k++) { const c = this.make('chicken', t.x + 14 + k, t.z + 12 - k); c.tame = t; t.hens.push(c); } }
        if (d > 320 && t.hens) { for (const c of t.hens) this.remove(c); t.hens = null; }
      }
    }
    const playerInTown = w.townAt(pp.x, pp.z, 25);
    for (const a of this.list) {
      const dx = a.x - pp.x, dz = a.z - pp.z, d = Math.abs(a.y - pp.y) > 10 ? 999 : Math.hypot(dx, dz);
      a.t -= dt;
      const D = a.def;
      // ----- predators and angry boars -----
      const vis = g.stealth.visibility();
      if (D.claws && d < D.sight * vis && !a.angry && !g.dying) { a.angry = true; g.audio.growl(true); }
      const hunting = D.hunter && !a.scared && !playerInTown && d < D.sight * vis * (g.sky.night > 0.5 ? 1.3 : 1) && !g.dying;
      if ((hunting || a.angry) && a.state !== 'flee') {
        if (a.state !== 'attack') { a.state = 'attack'; if (D.hunter) g.audio.growl(false); }
        if (d > 60 || g.dying || (playerInTown && D.hunter)) { a.state = 'walk'; a.angry = false; a.t = 3; a.heading = Math.atan2(dx, dz); }
      }
      if (a.state === 'attack') {
        a.heading = Math.atan2(-dx, -dz);
        a.speed = d > 1.7 ? D.speed : 0;
        if (g.combat.staggered(a, dt)) { a.speed = 0; }
        else if (a.hold) { a.speed = 0; a.windup = 0; }
        else {
        a.atkT -= dt;
        if (a.windup > 0) {
          a.windup -= dt;
          if (a.windup <= 0) { if (d < 2.1) g.player.hurt(D.dmg, `a ${D.name}`, a); a.atkT = 0.9 + Math.random() * 0.6; }
        } else if (d < 1.9 && a.atkT <= 0) a.windup = 0.35;
        }
      } else {
        const scared = (D.flee && d < D.flee * Math.min(1.3, vis + 0.15)) || (a.hurt && d < 60);
        if (scared && a.state !== 'flee') { a.state = 'flee'; a.t = 4 + Math.random() * 2; }
        if (a.state === 'flee') {
          a.heading = Math.atan2(dx, dz) + Math.sin(g.time * 2 + a.x) * 0.4;
          a.speed = D.speed;
          if (a.t <= 0 && !scared) { a.state = 'graze'; a.t = 3; a.hurt = false; a.scared = false; }
        } else if (a.t <= 0) {
          if (a.state === 'graze') { a.state = 'walk'; a.t = 2 + Math.random() * 4; a.heading += (Math.random() - 0.5) * 2.5; }
          else { a.state = 'graze'; a.t = 3 + Math.random() * 6; }
        }
        if (a.state === 'graze') a.speed = 0;
        if (a.state === 'walk') a.speed = D.walk;
        if (a.pen) {
          const tx = a.pen.x - a.x, tz = a.pen.z - a.z;
          if (Math.hypot(tx, tz) > a.pen.r) a.heading = Math.atan2(tx, tz);
        } else if (a.tame) {
          const t = a.tame, tx = t.x + 13 - a.x, tz = t.z + 11 - a.z;
          if (Math.hypot(tx, tz) > 9) a.heading = Math.atan2(tx, tz);
        }
      }
      const nx = a.x + Math.sin(a.heading) * a.speed * dt, nz = a.z + Math.cos(a.heading) * a.speed * dt;
      const nh = w.height(nx, nz);
      const tmp = { x: a.x, z: a.z };
      let bumped = false;
      if (nh > 0.5 && Math.abs(nh - a.y) < 2) bumped = g.collision.slide(tmp, nx - a.x, nz - a.z, 0.4, a.y + 0.1, a.y + 1, a.y + 0.3);
      else { a.heading += 1.5; bumped = g.collision.resolve(tmp, 0.4, a.y + 0.1, a.y + 1, a.y + 0.3); }
      a.x = tmp.x; a.z = tmp.z; a.y = w.height(a.x, a.z);
      if (bumped && a.state !== 'attack') a.heading += 0.8;
      a.phase += dt * Math.max(a.speed, a.windup > 0 ? 6 : 0) * (a.kind === 'deer' ? 2.2 : 4);
      a.grp.position.set(a.x, a.y, a.z);
      a.grp.rotation.y = a.heading + Math.PI;
      const sw = a.speed > 0 ? Math.sin(a.phase) * (a.speed > 3 ? 0.7 : 0.35) : 0;
      a.legs.forEach((l, i) => { l.rotation.x = (i % 2 === (i < 2 ? 0 : 1) ? sw : -sw); });
      a.body.rotation.x = a.windup > 0 ? -0.25 : a.state === 'graze' && (a.kind === 'deer' || a.kind === 'boar') ? 0.2 : 0;
      a.grp.visible = d < 200;
      if (D.egg && Math.random() < dt / 240) g.props.spawn(Math.random() < 0.35 ? 'feather' : 'egg', a.x, a.y + 0.2, a.z, 0, { town: a.tame?.id || a.ownerTown });
    }
  }

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    for (const a of this.list) {
      if (a.dead) continue;
      const r = a.P.r, cy = a.y + a.P.cy;
      const ox = origin.x - a.x, oy = origin.y - cy, oz = origin.z - a.z;
      const b = ox * dir.x + oy * dir.y + oz * dir.z, c = ox * ox + oy * oy + oz * oz - r * r;
      const disc = b * b - c;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < bt) { bt = t; best = a; }
    }
    return best ? { animal: best, t: bt } : null;
  }

  // returns true when the animal dies
  hit(a, dmg) {
    const g = this.game;
    const mult = g.stealth.sneakMult(a);
    if (mult > 1) { g.ui.toast(`Sneak attack! ×${mult.toFixed(1)}`); g.skills.add('stealth', 6); }
    a.hp -= dmg * mult;
    a.hurt = true;
    g.audio.hit();
    if (a.def.hunter || a.kind === 'boar' || a.kind === 'bear') {
      if (a.hp < a.def.hp * 0.3 && a.kind === 'wolf') { a.state = 'flee'; a.scared = true; a.t = 8; a.angry = false; }
      else { a.angry = true; a.state = 'attack'; }
    } else { a.state = 'flee'; a.t = 6; }
    if (a.hp > 0) return false;
    a.dead = true;
    const hunt = g.skills.level('hunting');
    const meat = a.def.meat + (hunt >= 3 && a.def.meat > 1 ? 1 : 0) + (hunt >= 10 && a.def.meat ? 1 : 0);
    for (let k = 0; k < meat; k++) g.props.pop('raw_meat', a.x, a.y + 0.6, a.z, 1.2);
    if (a.def.hide && (a.def.hide >= 1 || hunt >= 5 || hunt >= 10 || Math.random() < a.def.hide + (hunt - 1) * 0.08)) g.props.pop(a.kind === 'wolf' ? 'wolf_pelt' : a.kind === 'fox' ? 'fox_pelt' : 'hide', a.x, a.y + 0.6, a.z, 1.0);
    if (a.kind === 'bear') for (let k = 0; k < 1 + (Math.random() < 0.5 ? 1 : 0); k++) g.props.pop('bear_claw', a.x, a.y + 0.6, a.z, 1.0);
    if (a.kind === 'wolf') for (let k = 0; k < 1 + (Math.random() < 0.4 ? 1 : 0); k++) g.props.pop('wolf_fang', a.x, a.y + 0.6, a.z, 1.0);
    if (a.kind === 'chicken') for (let k = 0; k < 2; k++) g.props.pop('feather', a.x, a.y + 0.4, a.z, 0.8);
    g.skills.add('hunting', a.def.xp);
    if (a.def.hunter || a.kind === 'boar' || a.kind === 'bear') g.skills.add('combat', a.kind === 'bear' ? 50 : 20);
    g.quests.event('kill', { kind: a.kind });
    if (a.pen) {
      // somebody's cow
      a.pen.list = a.pen.list.filter((c) => c !== a);
      const t = g.world.towns.find((tt) => tt.id === a.ownerTown);
      g.law.crime('killing', { x: a.x, z: a.z, town: t, value: a.kind === 'cow' ? 40 : a.kind === 'chicken' ? 8 : 20 });
      const st = g.places.state[a.place] || (g.places.state[a.place] = {}); st.lost = (st.lost || 0) + 1;
    } else if (a.tame) {
      // that was somebody's hen
      a.tame.hens = a.tame.hens.filter((c) => c !== a);
      g.law.crime('killing', { x: a.x, z: a.z, town: a.tame, value: 8 });
    }
    this.remove(a);
    return true;
  }
}
