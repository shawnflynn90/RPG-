// Townsfolk. Each person has a home, a job and a daily routine (sleep, work, lunch, evenings at the tavern),
// walks the streets between them and opens doors on the way. They notice you: they turn to look, greet
// you, comment on what you're doing, run from trouble, fight back when hit, and guards come after
// lawbreakers. Only the towns near you are simulated; everyone else is wherever their routine puts them.
// Also: customers who visit your shop.
import * as THREE from 'three';
import { WALK_IGNORE } from '../world/Collision.js';
import { Geo, C } from '../core/Geo.js';
import { G, DEEP } from '../world/World.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const SKIN = [[0.96, 0.8, 0.66], [0.9, 0.7, 0.55], [0.78, 0.58, 0.42], [0.58, 0.4, 0.28], [0.42, 0.29, 0.2]];
export const SHIRT = [[0.55, 0.2, 0.18], [0.2, 0.35, 0.55], [0.3, 0.45, 0.25], [0.6, 0.5, 0.3], [0.45, 0.3, 0.5], [0.75, 0.72, 0.62], [0.35, 0.3, 0.25], [0.6, 0.38, 0.15]];
export const HAIR = [[0.15, 0.1, 0.07], [0.4, 0.25, 0.12], [0.75, 0.6, 0.3], [0.55, 0.2, 0.08], [0.6, 0.6, 0.6], [0.1, 0.08, 0.06]];
const APRON = { smith: [0.3, 0.22, 0.15], baker: [0.95, 0.94, 0.9], innkeeper: [0.85, 0.8, 0.7], server: [0.85, 0.8, 0.7], carpenter: [0.5, 0.38, 0.22] };
export const TOWN_COLORS = [[0.6, 0.15, 0.15], [0.15, 0.3, 0.6], [0.2, 0.45, 0.25], [0.55, 0.45, 0.1], [0.4, 0.2, 0.5], [0.15, 0.45, 0.5], [0.5, 0.3, 0.15]];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// the restless dead and other things from below, built on the same body as everyone else
const BONE = [0.86, 0.84, 0.74];
const MONSTER = {
  skeleton: { skin: BONE, shirt: BONE, pants: BONE, ribs: true, eyes: [0.05, 0.05, 0.05], weapon: 'rusty' },
  wight: { skin: [0.62, 0.66, 0.62], shirt: [0.24, 0.26, 0.3], pants: [0.2, 0.2, 0.22], helm: [0.42, 0.36, 0.3], eyes: [0.45, 0.85, 1.0], weapon: 'rusty' },
  wight_lord: { skin: [0.6, 0.64, 0.6], shirt: [0.3, 0.24, 0.32], pants: [0.2, 0.2, 0.22], helm: [0.55, 0.5, 0.42], crown: [0.6, 0.55, 0.4], eyes: [0.45, 0.85, 1.0], weapon: 'sword' },
  barrow_king: { skin: BONE, shirt: [0.28, 0.16, 0.36], pants: [0.2, 0.12, 0.26], ribs: true, crown: [0.85, 0.68, 0.25], eyes: [0.4, 0.8, 1.0], weapon: 'sword' },
  warden: { skin: [0.82, 0.68, 0.58], shirt: [0.18, 0.18, 0.22], pants: [0.15, 0.15, 0.18], hood: [0.15, 0.15, 0.18], eyes: null, weapon: 'sword' },
  troll: { skin: [0.42, 0.5, 0.38], shirt: [0.42, 0.5, 0.38], pants: [0.35, 0.28, 0.2], tusks: true, eyes: [0.9, 0.7, 0.2], weapon: 'club' },
};

export function bodyParts(n, townIdx) {
  const M = MONSTER[n.job];
  if (M) return monsterParts(n, M);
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
      const K = n.kit || {};
      if (K.body === 'leather_armor') { g.box(0.44, 0.5, 0.26, { y: 0.3, color: [0.45, 0.28, 0.15] }); g.box(0.06, 0.52, 0.27, { x: 0.1, y: 0.3, rz: 0.5, color: [0.25, 0.16, 0.09] }); }
      if (K.head === 'iron_helm') { g.sphere(0.15, { y: 0.84, sy: 0.75, color: [0.55, 0.56, 0.6] }); g.box(0.025, 0.12, 0.02, { y: 0.74, z: -0.14, color: [0.5, 0.52, 0.56] }); }
      else if (K.head === 'leather_cap') g.sphere(0.145, { y: 0.84, sy: 0.7, color: [0.42, 0.28, 0.16] });
      else if (K.head === null && n.job !== 'chief') g.box(0.25, 0.08, 0.25, { y: 0.88, color: hair });
      else if (n.job === 'chief') { g.sphere(0.15, { y: 0.84, sy: 0.75, color: [0.45, 0.38, 0.32] }); g.cone(0.04, 0.16, 4, { x: 0.12, y: 0.95, rz: -0.6, color: [0.85, 0.82, 0.75] }); g.cone(0.04, 0.16, 4, { x: -0.12, y: 0.95, rz: 0.6, color: [0.85, 0.82, 0.75] }); }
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
  const armL = mk(3, (g) => {
    g.box(0.12, 0.5, 0.13, { y: -0.25, color: shirt }); g.box(0.1, 0.12, 0.1, { y: -0.56, color: skin });
    if (bandit && n.kit?.shield) { g.cyl(0.26, 0.26, 0.04, 10, { x: -0.09, y: -0.38, rz: 1.5708, color: [0.5, 0.36, 0.2] }); g.cyl(0.06, 0.06, 0.05, 8, { x: -0.11, y: -0.38, rz: 1.5708, color: [0.45, 0.45, 0.48] }); }
  });
  const armR = mk(4, (g) => {
    g.box(0.12, 0.5, 0.13, { y: -0.25, color: shirt }); g.box(0.1, 0.12, 0.1, { y: -0.56, color: skin });
    if (bandit) {
      // whatever they're actually carrying
      const w = n.kit?.weapon || 'sword', RUST = [0.5, 0.33, 0.22], STEELC = [0.72, 0.74, 0.78], WOODC = [0.35, 0.22, 0.12];
      if (w === 'rusty_dagger' || w === 'knife') { g.cyl(0.016, 0.016, 0.12, 6, { y: -0.6, z: -0.07, rx: 1.5, color: WOODC }); g.box(0.018, 0.045, 0.3, { y: -0.6, z: -0.28, color: w === 'knife' ? STEELC : RUST }); }
      else if (w === 'old_axe' || w === 'axe') { g.cyl(0.018, 0.018, 0.62, 6, { y: -0.6, z: -0.28, rx: 1.5, color: WOODC }); g.box(0.03, 0.16, 0.14, { y: -0.54, z: -0.54, color: w === 'axe' ? STEELC : RUST }); }
      else if (w === 'mace') { g.cyl(0.02, 0.02, 0.55, 6, { y: -0.6, z: -0.25, rx: 1.5, color: WOODC }); g.sphere(0.07, { y: -0.6, z: -0.56, color: [0.45, 0.45, 0.48] }); }
      else { g.cyl(0.018, 0.018, 0.14, 6, { y: -0.6, z: -0.08, rx: 1.5, color: WOODC }); g.box(0.02, 0.06, 0.7, { y: -0.6, z: -0.5, color: STEELC }); g.box(0.03, 0.03, 0.16, { y: -0.6, z: -0.15, rx: 0, ry: 1.57, color: [0.5, 0.42, 0.3] }); }
    }
    else if (n.job === 'woodcutter') { g.cyl(0.018, 0.018, 0.7, 6, { y: -0.55, z: -0.1, rx: 1.5, color: C.wood }); g.box(0.03, 0.12, 0.14, { y: -0.58, z: -0.44, color: [0.5, 0.52, 0.56] }); }
    else if (n.job === 'smith') { g.cyl(0.016, 0.016, 0.35, 6, { y: -0.6, z: -0.1, rx: 1.5, color: C.wood }); g.box(0.07, 0.07, 0.13, { y: -0.6, z: -0.28, color: [0.4, 0.4, 0.42] }); }
  });
  // the guard's spear is its own piece, gripped at the hand, so it can stay upright or be levelled
  const spear = guard ? mk(5, (g) => { g.cyl(0.02, 0.02, 2.0, 6, { y: 0.26, color: C.darkWood }); g.cone(0.04, 0.22, 4, { y: 1.36, color: [0.7, 0.72, 0.76] }); }) : null;
  // a hoe for the people who work the fields, in their hands only while they're at it
  const hoe = n.job === 'farmer' || n.job === 'labourer' ? mk(6, (g) => { g.cyl(0.018, 0.018, 1.3, 6, { y: -0.4, color: C.wood }); g.box(0.17, 0.15, 0.025, { y: -1.07, z: -0.02, color: [0.5, 0.5, 0.53] }); }) : null;
  return { torso, leg, armL, armR, spear, hoe };
}


function monsterParts(n, M) {
  const mk = (seed, f) => { const g = new Geo(seed); f(g); return g.build(); };
  const torso = mk(11, (g) => {
    if (M.ribs) {
      g.box(0.1, 0.55, 0.1, { y: 0.275, color: M.skin }); // spine
      for (let k = 0; k < 5; k++) g.box(0.38 - k * 0.03, 0.04, 0.22, { y: 0.48 - k * 0.08, color: M.skin });
      g.box(0.3, 0.1, 0.18, { y: 0.03, color: M.skin }); // pelvis
      if (M.shirt !== M.skin) { g.box(0.44, 0.5, 0.05, { y: 0.27, z: 0.12, color: M.shirt }); g.box(0.46, 0.08, 0.26, { y: 0.52, color: M.shirt }); } // a rotten robe
    } else {
      g.box(0.42, 0.55, 0.24, { y: 0.275, color: M.shirt });
      g.box(0.44, 0.07, 0.26, { y: 0.03, color: [0.25, 0.18, 0.1] });
    }
    // skull or head
    g.box(0.24, 0.27, 0.24, { y: 0.72, color: M.skin });
    if (M.eyes) for (const s of [-1, 1]) g.box(0.05, 0.045, 0.01, { x: s * 0.06, y: 0.76, z: -0.122, color: M.eyes });
    if (M.ribs) { g.box(0.12, 0.03, 0.01, { y: 0.64, z: -0.122, color: [0.2, 0.18, 0.15] }); g.box(0.03, 0.04, 0.01, { y: 0.7, z: -0.123, color: [0.15, 0.13, 0.12] }); }
    if (M.helm) { g.sphere(0.15, { y: 0.84, sy: 0.75, color: M.helm }); g.box(0.29, 0.03, 0.29, { y: 0.8, color: M.helm.map((c) => c * 0.8) }); }
    if (M.crown) for (let k = 0; k < 6; k++) g.cone(0.03, 0.12, 4, { x: Math.cos(k * 1.05) * 0.12, y: 0.92 + (M.helm ? 0.04 : 0), z: Math.sin(k * 1.05) * 0.12, color: M.crown });
    if (M.crown && !M.helm) g.cyl(0.14, 0.14, 0.04, 10, { y: 0.88, color: M.crown });
    if (M.hood) { g.box(0.28, 0.3, 0.28, { y: 0.76, z: 0.02, color: M.hood }); g.box(0.2, 0.2, 0.02, { y: 0.71, z: -0.125, color: [0.05, 0.05, 0.06] }); for (const s of [-1, 1]) g.box(0.035, 0.02, 0.01, { x: s * 0.05, y: 0.74, z: -0.135, color: [0.85, 0.85, 0.8] }); }
    if (M.tusks) for (const s of [-1, 1]) g.cone(0.02, 0.09, 4, { x: s * 0.06, y: 0.68, z: -0.13, color: [0.92, 0.9, 0.8] });
    g.box(0.07, 0.08, 0.1, { y: 0.56, color: M.skin });
  });
  const limb = (col, w = 0.12) => (g) => { g.box(M.ribs ? 0.06 : w, 0.5, M.ribs ? 0.06 : 0.13, { y: -0.25, color: col }); g.box(M.ribs ? 0.08 : 0.1, 0.12, M.ribs ? 0.08 : 0.1, { y: -0.56, color: M.skin }); };
  const leg = mk(12, (g) => { g.box(M.ribs ? 0.07 : 0.15, 0.72, M.ribs ? 0.07 : 0.16, { y: -0.36, color: M.pants }); g.box(0.14, 0.1, 0.22, { y: -0.75, z: -0.03, color: M.ribs ? M.skin : [0.22, 0.15, 0.1] }); });
  const armL = mk(13, limb(M.shirt));
  const armR = mk(14, (g) => {
    limb(M.shirt)(g);
    if (M.weapon === 'rusty') { g.cyl(0.018, 0.018, 0.14, 6, { y: -0.6, z: -0.08, rx: 1.5, color: [0.3, 0.2, 0.12] }); g.box(0.02, 0.06, 0.62, { y: -0.6, z: -0.46, color: [0.5, 0.36, 0.25] }); }
    if (M.weapon === 'sword') { g.cyl(0.018, 0.018, 0.16, 6, { y: -0.6, z: -0.08, rx: 1.5, color: [0.2, 0.15, 0.1] }); g.box(0.02, 0.07, 0.8, { y: -0.6, z: -0.56, color: [0.75, 0.78, 0.82] }); g.box(0.03, 0.03, 0.2, { y: -0.6, z: -0.15, ry: 1.57, color: [0.7, 0.55, 0.25] }); }
    if (M.weapon === 'club') { g.cyl(0.04, 0.09, 0.9, 7, { y: -0.6, z: -0.45, rx: 1.5, color: [0.4, 0.3, 0.18] }); }
  });
  return { torso, leg, armL, armR, spear: null, hoe: null };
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
    let spear = null;
    if (P.spear) { spear = new THREE.Mesh(P.spear, this.game.mat); spear.position.set(0, -0.56, -0.05); arms[1].add(spear); }
    let hoe = null;
    if (P.hoe) { hoe = new THREE.Mesh(P.hoe, this.game.mat); hoe.position.set(0, -0.56, -0.02); hoe.rotation.x = 0.9; hoe.visible = false; arms[1].add(hoe); }
    n.body = { grp, hips, torso, legs, arms, spear, hoe, phase: Math.random() * 6 };
    if (n.hp === undefined) n.hp = n.maxHp = n.job === 'guard' ? 90 : n.age === 'child' ? 20 : 45;
    this.game.scene.add(grp);
  }

  dropBody(n) {
    if (!n.body) return;
    this.game.scene.remove(n.body.grp);
    n.body.torso.geometry.dispose(); n.body.legs[0].geometry.dispose(); n.body.arms[0].geometry.dispose(); n.body.arms[1].geometry.dispose();
    n.body.spear?.geometry.dispose(); n.body.hoe?.geometry.dispose();
    n.body = null;
  }

  // Bodies face -z, so a limb swung forward has a positive x rotation and leaning forward is a negative one.
  // A lean tilts the hips group, which carries the legs, so the legs are turned back by the same amount.
  pose(n, dt) {
    const b = n.body;
    if (!b) return;
    b.grp.position.set(n.x, n.y, n.z);
    b.grp.rotation.set(0, n.face + Math.PI, 0);
    b.hips.rotation.set(0, 0, 0);
    b.hips.position.set(0, 0.86, 0);
    const moving = n.moving && !n.down; // the fallen don't walk
    b.phase += dt * (moving ? (n.run ? 11 : 7) : 2);
    let leg = 0, arm = 0;
    if (moving) { leg = Math.sin(b.phase) * (n.run ? 0.8 : 0.5); arm = -leg * 0.8; }
    b.legs[0].rotation.set(leg, 0, 0); b.legs[1].rotation.set(-leg, 0, 0);
    b.arms[0].rotation.set(arm, 0, 0.05); b.arms[1].rotation.set(-arm, 0, -0.05);
    const lean = (a, drop = 0) => {
      b.hips.rotation.x = -a; b.hips.position.y = 0.86 - drop;
      b.legs[0].rotation.x += a; b.legs[1].rotation.x += a;
    };
    const act = n.plan?.act;
    if (n.down) {
      b.hips.rotation.set(-Math.PI / 2, 0, 0.3);
      b.hips.position.set(0, 0.15, 0.4);
      b.arms[0].rotation.z = 0.6; b.arms[1].rotation.z = -0.6;
    } else if (n.pose === 'sit') {
      b.hips.position.y = 0.48;
      b.legs[0].rotation.x = b.legs[1].rotation.x = 1.45;
      b.arms[0].rotation.x = b.arms[1].rotation.x = 0.45;
    } else if (n.pose === 'sitGround') {
      b.hips.position.y = 0.2;
      b.legs[0].rotation.x = 1.5; b.legs[1].rotation.x = 1.35;
      b.arms[0].rotation.x = 0.3; b.arms[1].rotation.x = 0.7 + Math.sin(b.phase * 0.8) * 0.15;
    } else if (n.pose === 'sleep') {
      // on their back, same spot in the bed
      b.grp.rotation.y += Math.PI;
      b.hips.rotation.x = Math.PI / 2;
      b.hips.position.set(0, 0.62, -0.35);
    } else if (n.pose === 'work' && act === 'chop') {
      // an overhead swing that comes down hard, then a pause to pull the blade free
      const c = (b.phase * 0.55) % 1;
      const up = c < 0.6 ? c / 0.6 : 1 - (c - 0.6) / 0.12;
      const sw = 0.5 + Math.max(0, up) * 2.1;
      b.arms[0].rotation.x = b.arms[1].rotation.x = sw;
      b.arms[0].rotation.z = 0.25; b.arms[1].rotation.z = -0.25;
      lean(0.12 + (c >= 0.6 && c < 0.72 ? 0.18 : 0));
      b.legs[0].rotation.x += 0.2; b.legs[1].rotation.x -= 0.15;
    } else if (n.pose === 'work' && act === 'garden') {
      // bent over a flowerbed, hands busy near the ground
      const s = Math.sin(b.phase * 2.4);
      lean(0.85, 0.1);
      b.arms[0].rotation.x = 0.35 + s * 0.25; b.arms[1].rotation.x = 0.35 - s * 0.25;
      b.legs[0].rotation.x += 0.15; b.legs[1].rotation.x -= 0.15;
    } else if (n.pose === 'work') {
      // hoeing: lean in, both hands on the handle, chop down and draw back
      const s = Math.sin(b.phase * 2.2);
      lean(0.3 + s * 0.08, 0.04);
      b.arms[0].rotation.x = 0.75 + s * 0.45; b.arms[1].rotation.x = 0.6 + s * 0.45;
      b.arms[0].rotation.z = 0.22; b.arms[1].rotation.z = -0.22;
      b.legs[0].rotation.x += 0.25; b.legs[1].rotation.x -= 0.2;
    } else if (n.pose === 'chore') {
      // sweeping, tidying, stirring a pot
      const s = Math.sin(b.phase * 1.6);
      lean(0.12);
      b.arms[0].rotation.x = 0.55 + s * 0.3; b.arms[1].rotation.x = 0.45 - s * 0.3;
      b.arms[0].rotation.z = 0.15; b.arms[1].rotation.z = -0.15;
    } else if (n.pose === 'talk') {
      b.arms[1].rotation.x = 0.45 + Math.sin(b.phase * 1.5) * 0.25;
    } else if (n.pose === 'shop') {
      b.arms[0].rotation.x = b.arms[1].rotation.x = 0.5;
    } else if (n.pose === 'fight') {
      // fists up, or the guard's spear levelled; the swing comes down when they strike
      const w = n.windup > 0 ? 1 - n.windup / 0.45 : 0;
      b.arms[0].rotation.x = 1.3;
      b.arms[1].rotation.x = n.job === 'guard' ? 1.2 + w * 0.35 : 2.4 - w * 1.9;
    } else if (n.pose === 'cower') {
      b.arms[0].rotation.set(2.4, 0, 0.6); b.arms[1].rotation.set(2.4, 0, -0.6);
      b.hips.position.y = 0.6; b.legs[0].rotation.x = b.legs[1].rotation.x = 0.9;
    }
    // in a conversation scene: pointing the way, or holding something out to you
    if (n.gesture === 'point' && !n.down) { b.arms[1].rotation.set(1.45, 0, -0.1); }
    else if (n.gesture === 'give' && !n.down) { b.arms[0].rotation.set(0.95, 0, 0.12); b.arms[1].rotation.set(0.95, 0, -0.12); }
    if (n.staggerT > 0 && !n.down) {
      // knocked off balance: rocked back, arms flung out
      b.hips.rotation.x = 0.25; b.hips.position.y = 0.82;
      b.arms[0].rotation.set(0.6, 0, 0.9); b.arms[1].rotation.set(0.6, 0, -0.9);
      b.legs[0].rotation.x = -0.25; b.legs[1].rotation.x = 0.3;
    }
    if (b.hoe) b.hoe.visible = n.pose === 'work' && act === 'hoe' && !n.moving && !n.down;
    if (b.spear) {
      // held upright whatever the arm does, levelled at you in a fight
      const ax = b.arms[1].rotation.x + b.hips.rotation.x;
      b.spear.rotation.x = n.pose === 'fight' && !n.down ? -Math.PI / 2 - ax : -ax;
    }
    b.grp.visible = !n.hidden && Math.abs(n.x - this.game.player.pos.x) + Math.abs(n.z - this.game.player.pos.z) < 150;
  }

  // ---------- routines ----------
  plan(n, hour, info) {
    const h = n.home, t = info.town;
    const r = (k) => ((n.id.length * 31 + n.name.charCodeAt(0) * 7 + n.name.charCodeAt(2) * 3 + k * 13) % 100) / 100;
    if (n.job === 'guard') return this.guardPlan(n, hour, info, r);
    // the College masters at their benches, the priest at the altar, in the day
    if (n.spot && hour >= 8 && hour < 18.5 && !(hour >= 12.5 && hour < 13.2)) return { key: 'teach', house: n.home, x: n.spot.x, z: n.spot.z, y: n.spot.y, pose: 'shop', face: n.spot.face };
    // working for the player
    if (n.workplace && hour >= 8 && hour < 19) {
      const w = this.game.business.workSpot(n, hour);
      if (w) return { key: `shift${w.key || ''}`, ...w, shift: true };
    }
    if (n.age === 'child') {
      if (hour >= 20 || hour < 7.5) return h ? { key: 'sleep', house: h, ...h.idle, pose: 'stand', hidden: true } : { key: 'sleep', ...this.plazaSpot(t, r(3)), hidden: true };
      if (hour < 9 && h && h.kind === 'home') return this.choreAt(n, h, 0, 'play');
      // playing: at home, in their own front yard, or running about the square with the others
      const slot = Math.floor(hour + this.hash01(n, 2) * 5);
      const k = this.hash01(n, slot + 11);
      if (h && h.kind === 'home' && k < 0.3) return this.choreAt(n, h, slot, 'play');
      if (h && h.kind === 'home' && k < 0.7) {
        const y = h.H(h.w * G * (0.2 + 0.6 * r(slot)), -1.2 - r(slot + 1) * 1.2);
        return { key: `yard${slot}`, x: y.x, z: y.z, pose: 'stand', face: r(slot) * 6, run: true };
      }
      const spot = slot % 4 ? this.plazaSpot(t, ((slot * 37) % 100) / 100) : this.streetSpot(t, r(slot) * 0.999, r(slot + 3));
      return { key: `play${slot}`, ...spot, pose: 'stand', face: r(slot) * 6, run: this.hash01(n, slot) < 0.6 };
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
    // everyone keeps their own hours, so the streets don't fill all at once
    const keeper = n.shop || n.stall;
    const start = keeper ? 8 : 7.5 + this.hash01(n, 31) * 1.5, end = late ? 23 : keeper ? 18 : 17 + this.hash01(n, 32) * 2;
    const lunchAt = 11.5 + this.hash01(n, 33) * 1.5;
    const atLunch = hour >= lunchAt && hour < lunchAt + 1 && !n.shop;
    // out in the fields or the woods, they eat where they are
    const afield = /^(farm|out|picnic)/.test(n.planKey || '');
    if (atLunch && afield && hour >= start && hour < end) return { key: 'picnic', x: n.x, z: n.z, pose: 'sitGround', face: n.face };
    const working = hour >= start && hour < end && !atLunch;
    if (working) {
      if (n.stall) {
        const st = n.stall, c = Math.cos(st.rot), s = Math.sin(st.rot);
        return { key: 'stall', x: st.x - s * 1.2, z: st.z - c * 1.2, pose: 'shop', face: st.rot };
      }
      if (n.work && n.work.work) {
        const w = n.work.work;
        return { key: 'work', house: n.work, x: w.x, z: w.z, y: w.y, pose: n.work.kind === 'hall' ? 'sit' : 'shop', face: Math.atan2(n.work.face[0], n.work.face[1]), seat: n.work.kind === 'hall' };
      }
      // activities last a couple of hours, and people change over at different times
      const slot = Math.floor(hour / 3 + this.hash01(n, 1) * 3);
      const farmhand = n.job === 'farmer' || (n.job === 'labourer' && r(slot + 3) < 0.5);
      if (farmhand && info.fields.length) {
        const base = h ? h.door.street : t;
        const near = [...info.fields].sort((a, b) => Math.hypot(a.x - base.x, a.z - base.z) - Math.hypot(b.x - base.x, b.z - base.z));
        const f = near[Math.floor(this.hash01(n, 3) * Math.min(2, near.length) + (slot % 2 ? 0 : 0))];
        const a = (r(slot) - 0.5) * f.w * 1.8, b = (r(slot + 1) - 0.5) * f.d * 1.8;
        return { key: `farm${slot}`, x: f.x + f.u[0] * a + f.v[0] * b, z: f.z + f.u[1] * a + f.v[1] * b, pose: 'work', act: 'hoe', face: r(slot + 2) * 6 };
      }
      if (n.job === 'woodcutter' || n.job === 'fisher') {
        const arm = t.arms[slot % t.arms.length];
        const e = (4 + t.L + 6) * G;
        return { key: `out${slot}`, x: t.x + DIRS[arm][0] * e + (r(slot) - 0.5) * 20, z: t.z + DIRS[arm][1] * e + (r(slot + 1) - 0.5) * 20, pose: n.job === 'woodcutter' ? 'work' : 'stand', act: 'chop', face: r(slot) * 6 };
      }
      return this.errand(n, h, info, slot, r);
    }
    // lunch, evenings, mornings: a seat at the tavern if they have one, otherwise home
    const tav = info.houses.find((x) => x.kind === 'tavern');
    const lunch = atLunch;
    if ((hour >= 18 || lunch) && tav) {
      const k = this.tavernSeat(n, info, tav, lunch);
      if (k >= 0) {
        const seat = tav.seats[k];
        return { key: 'tavern', house: tav, x: seat.x, z: seat.z, y: seat.y, pose: 'sit', face: Math.atan2(seat.faceIn[0], seat.faceIn[1]), seat: true };
      }
    }
    if (h && h.kind !== 'home') {
      // shopkeepers live over the shop: an evening tidying up downstairs
      const sp = h.work || h.idle;
      return { key: 'shopHome', house: h, x: sp.x, z: sp.z, y: sp.y ?? h.y, pose: 'chore', face: Math.atan2(h.face[0], h.face[1]) };
    }
    if (h && h.kind === 'home') {
      // a few step out for an evening stroll or a chat by the well
      if (((hour >= 18 && hour < 20.5) || lunch) && this.hash01(n, lunch ? 99 : 98) < (lunch ? 0.2 : 0.1)) return { key: `plaza${lunch ? 'L' : 'E'}`, ...this.plazaSpot(t, r(7 + Math.floor(hour))), pose: 'talk', face: r(8) * 6 };
      const k = (h.residents || []).filter((x) => x.age !== 'child').indexOf(n);
      if (k >= 0 && k < h.seats.length && (lunch || hour < 9 || hour >= 18.5 || r(Math.floor(hour * 2)) < 0.5)) {
        const s2 = h.seats[k];
        return { key: 'home', house: h, x: s2.x, z: s2.z, y: s2.y, pose: 'sit', face: k % 2 ? Math.atan2(-h.u[0], -h.u[1]) : Math.atan2(h.u[0], h.u[1]), seat: true };
      }
      return this.choreAt(n, h, Math.floor(hour * 2), 'chore');
    }
    return { key: `plaza${Math.floor(hour)}`, ...this.plazaSpot(t, r(7 + Math.floor(hour))), pose: 'stand', face: r(8) * 6 };
  }

  // a spot inside their own home: at the stove, tidying the shelf, sweeping by the door
  choreAt(n, h, slot, kind) {
    const W = h.w * G, u = h.u, inw = h.inward;
    const spots = [
      { p: h.H(0.95, 4.0), f: inw },
      { p: h.H(W - 1.05, 3.0), f: u },
      { p: h.H(1.5, 1.6), f: [-u[0], -u[1]] },
      { p: h.H(W / 2 + 0.4, 4.2), f: inw },
    ];
    const k = Math.max(0, (h.residents || []).indexOf(n));
    let sp = spots[(k + slot) % spots.length];
    // never a spot on (or under) the stairs
    for (let i = 1; i < spots.length && this.onStairs(h, sp.p.x, sp.p.z); i++) sp = spots[(k + slot + i) % spots.length];
    const pose = kind === 'play' ? 'stand' : 'chore';
    return { key: `${kind}In${(k + slot) % spots.length}`, house: h, x: sp.p.x, z: sp.p.z, y: h.y, pose, face: Math.atan2(sp.f[0], sp.f[1]) };
  }

  // the working day for someone with no workshop: housework, the garden, shopping, the market, a stroll
  errand(n, h, info, slot, r) {
    const t = info.town;
    const home = h && h.kind === 'home';
    const k = r(slot + 9);
    if (home && k < 0.2) return this.choreAt(n, h, slot, 'chore');
    if (home && k < 0.3) {
      const g = h.H(h.w * 1.5 + (r(slot) - 0.5) * 3, -1.5);
      return { key: `garden${slot}`, x: g.x, z: g.z, pose: 'work', act: 'garden', face: Math.atan2(h.inward[0], h.inward[1]) };
    }
    if (k < 0.42) {
      // buying something: in front of the counter, facing the shopkeeper
      const shops = info.houses.filter((x) => x.work && x.kind !== 'hall' && x.kind !== 'tavern' && !x.forSale && x.residents?.length);
      if (shops.length) {
        const base = h ? h.door.street : t;
        shops.sort((a, b) => Math.hypot(a.door.street.x - base.x, a.door.street.z - base.z) - Math.hypot(b.door.street.x - base.x, b.door.street.z - base.z));
        const s = shops[Math.floor(this.hash01(n, slot + 2) * Math.min(3, shops.length))];
        const side = (r(slot + 4) - 0.5) * 1.6;
        const x = s.work.x - s.inward[0] * 1.7 + s.u[0] * side, z = s.work.z - s.inward[1] * 1.7 + s.u[1] * side;
        return { key: `shop${slot}`, house: s, x, z, y: s.y, pose: 'talk', face: Math.atan2(s.inward[0], s.inward[1]) };
      }
    }
    if (k < 0.5 && info.stalls.length) {
      // at a market stall, spread round the front of it
      const base = h ? h.door.street : t;
      const stalls = [...info.stalls].sort((a, b) => Math.hypot(a.x - base.x, a.z - base.z) - Math.hypot(b.x - base.x, b.z - base.z));
      const st = stalls[Math.floor(this.hash01(n, slot + 5) * Math.min(2, stalls.length))];
      const c = Math.cos(st.rot), sn = Math.sin(st.rot), side = (this.hash01(n, slot + 6) - 0.5) * 2.6, back = 1.3 + this.hash01(n, slot + 7) * 0.9;
      return { key: `market${slot}`, x: st.x + sn * back + c * side, z: st.z + c * back - sn * side, pose: 'talk', face: st.rot + Math.PI };
    }
    if (home && k < 0.58) {
      // out front, watching the street go by
      const d = h.door.out;
      const off = ((h.residents || []).indexOf(n) % 2 ? 1 : -1) * 0.9;
      return { key: `porch${slot}`, x: d.x + h.u[0] * off, z: d.z + h.u[1] * off, pose: 'stand', face: Math.atan2(-h.inward[0], -h.inward[1]) };
    }
    // out and about: chatting in the square or along the street
    if (this.hash01(n, slot + 8) < 0.38) return { key: `square${slot}`, ...this.plazaSpot(t, this.hash01(n, slot + 9)), pose: 'talk', face: this.hash01(n, slot + 10) * 6.28 };
    const mine = h ? this.armOf(t, h.door.street.x, h.door.street.z) : null;
    const armK = mine && mine.arm >= 0 ? (t.arms.indexOf(mine.arm) + 0.5) / t.arms.length : this.hash01(n, slot);
    return { key: `wander${slot}`, ...this.streetSpot(t, armK, this.hash01(n, slot + 5)), pose: 'stand', face: this.hash01(n, slot + 6) * 6.28 };
  }

  hash01(n, k) {
    let x = 2166136261 ^ (k * 2654435761);
    for (let i = 0; i < n.id.length; i++) { x ^= n.id.charCodeAt(i); x = Math.imul(x, 16777619); }
    x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); x ^= x >>> 15;
    return (x >>> 0) / 4294967296;
  }

  // the tavern has so many seats; regulars get them in turn, nobody shares
  tavernSeat(n, info, tav, lunch) {
    if (!info.tavernSeats) {
      const hash = (p, k) => { let x = k; for (const ch of p.id) x = (x * 31 + ch.charCodeAt(0)) % 9973; return x; };
      const adults = info.people.filter((p) => p.age !== 'child' && p.job !== 'guard' && p.job !== 'innkeeper' && p.job !== 'server' && !p.stall);
      const pickN = (k, m) => new Map([...adults].sort((a, b) => hash(a, k) - hash(b, k)).slice(0, m).map((p, i) => [p, i]));
      info.tavernSeats = { lunch: pickN(7, Math.ceil(tav.seats.length / 2)), eve: pickN(3, tav.seats.length) };
    }
    const m = lunch ? info.tavernSeats.lunch : info.tavernSeats.eve;
    return m.has(n) ? m.get(n) : -1;
  }

  // guards walk a beat round the square and out to the ends of the streets, in day and night shifts
  guardPlan(n, hour, info, r) {
    const t = info.town;
    // a gate warden keeps the gate, day and night
    if (n.post) return { key: 'post', x: n.post.x, z: n.post.z, pose: 'stand', face: n.post.face };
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
    const fy = n?.y ?? from.y;
    const upstairs = (h, y) => !!h && y !== undefined && y > h.y + 1.5;
    // a walled town: in and out by the gates
    const E = t.walled;
    const outside = (p) => !!E && Math.max(Math.abs(p.x - t.x), Math.abs(p.z - t.z)) > E - 1;
    const fromOut = !fromHouse && outside(from), toOut = !toHouse && outside(to);
    // a few steps across a field or the square: straight there
    if (!fromHouse && !toHouse && fromOut === toOut && Math.hypot(to.x - from.x, to.z - from.z) < 30) return [{ x: to.x, z: to.z, y: to.y }];
    // from one room to another in the same house: no need to go out into the street (but up or down by the stairs)
    if (fromHouse && fromHouse === toHouse) {
      const a = upstairs(fromHouse, fy), b = upstairs(toHouse, to.y);
      return [...(a !== b ? this.stairPath(fromHouse, b) : []), { x: to.x, z: to.z, y: to.y }];
    }
    const pts = [];
    if (fromHouse && upstairs(fromHouse, fy)) pts.push(...this.stairPath(fromHouse, false));
    if (fromHouse) pts.push({ ...fromHouse.door.in, door: fromHouse }, { ...fromHouse.door.out, door: fromHouse });
    const viaFrom = fromHouse?.via ? [...fromHouse.via].reverse() : [];
    const viaTo = toHouse?.via || [];
    const A = fromHouse ? (viaFrom.length ? viaFrom[viaFrom.length - 1] : fromHouse.door.street) : from;
    const Bp = toHouse ? (viaTo.length ? viaTo[0] : toHouse.door.street) : to;
    const sa = this.armOf(t, A.x, A.z), sb = this.armOf(t, Bp.x, Bp.z);
    if (fromHouse) pts.push(fromHouse.door.street, ...viaFrom);
    if (fromOut && sa.arm >= 0) { const gw = this.game.civic?.gateway(t, sa.arm); if (gw) pts.push(gw[1], gw[0]); }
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
    if (toOut && sb.arm >= 0) { const gw = this.game.civic?.gateway(t, sb.arm); if (gw) pts.push(gw[0], gw[1]); }
    if (toHouse) pts.push(...viaTo, toHouse.door.street, { ...toHouse.door.out, door: toHouse }, { ...toHouse.door.in, door: toHouse, y: toHouse.y });
    if (upstairs(toHouse, to.y)) pts.push(...this.stairPath(toHouse, true));
    pts.push({ x: to.x, z: to.z, y: to.y });
    return pts;
  }

  // a house's staircase: where it stands, which way it climbs, and which side you step on from
  stairsOf(h) {
    if (!this._stairs) {
      this._stairs = new Map();
      const B = this.game.building;
      for (const p of B.pieces.values()) if (p.type === 'stairs' && p.house) {
        const f = B.frame(p), c = Math.cos(f.ry), sn = Math.sin(f.ry);
        this._stairs.set(p.house, { x: f.x, z: f.z, y: p.y, rx: -sn, rz: -c }); // steps rise toward the piece's -z
      }
    }
    const S = this._stairs.get(h.id);
    if (S && S.sx === undefined) {
      // step on from the side facing the middle of the house
      const cx = (h.center?.x ?? S.x) - S.x, cz = (h.center?.z ?? S.z) - S.z, px = S.rz, pz = -S.rx;
      const k = cx * px + cz * pz >= 0 ? 1 : -1;
      S.sx = px * k; S.sz = pz * k;
    }
    return S || null;
  }

  // up (or down) the stairs: the foot, the bottom step, the top step, and onto the landing
  stairPath(h, up) {
    const S = this.stairsOf(h);
    if (!S) return [];
    const P = (a, b, y) => ({ x: S.x + S.rx * a + S.sx * b, z: S.z + S.rz * a + S.sz * b, y });
    const pts = [P(-1.1, 1.3, S.y), P(-1.1, 0, S.y + 0.5), P(1.25, 0, S.y + 3), P(1.95, 0, S.y + 3)];
    return up ? pts : pts.reverse();
  }

  // is a spot inside the staircase's footprint?
  onStairs(h, x, z) {
    const S = h.floors > 1 && this.stairsOf(h);
    if (!S) return false;
    const dx = x - S.x, dz = z - S.z;
    return Math.abs(dx * S.rx + dz * S.rz) < 1.75 && Math.abs(dx * S.sx + dz * S.sz) < 1.05;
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
    this.separate(dt);
  }

  // ---------- bodies in each other's way ----------
  // People are solid: nobody walks through anybody. Those settled in place (seated, behind a counter,
  // in a bed, talking to you) hold their ground and others are nudged round them, the player included.
  isFixed(n) { return !n.moving && (n.pose === 'sit' || n.pose === 'sitGround' || n.pose === 'sleep' || n.pose === 'shop' || n === this.talking); }
  radius(n) { return n.age === 'child' ? 0.22 : 0.3; }

  separate(dt) {
    const list = [];
    for (const n of this.active) if (n.body && !n.hidden && !n.down) list.push(n);
    for (const v of this.visitors) if (v.body && !v.hidden) list.push(v);
    const grid = new Map();
    const K = (cx, cz) => cx * 100003 + cz;
    list.forEach((n, i) => {
      n._si = i;
      const k = K(Math.floor(n.x), Math.floor(n.z));
      let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(n);
    });
    this.grid = grid;
    const col = this.game.collision;
    const shove = (n, dx, dz) => {
      const tmp = { x: n.x, z: n.z };
      col.slide(tmp, dx, dz, 0.25, n.y + 0.1, n.y + 1.7, n.y + 0.5, WALK_IGNORE);
      n.x = tmp.x; n.z = tmp.z;
    };
    for (const n of list) {
      const cx = Math.floor(n.x), cz = Math.floor(n.z), rn = this.radius(n), fn = this.isFixed(n);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = grid.get(K(cx + i, cz + j));
        if (!a) continue;
        for (const m of a) {
          if (m._si <= n._si || Math.abs(m.y - n.y) > 1.2) continue;
          let dx = m.x - n.x, dz = m.z - n.z, d = Math.hypot(dx, dz);
          const over = rn + this.radius(m) - d;
          if (over <= 0) continue;
          if (d < 1e-4) { const a2 = (n._si * 2.4) % 6.283; dx = Math.cos(a2); dz = Math.sin(a2); d = 1; }
          const ux = dx / d, uz = dz / d, fm = this.isFixed(m);
          if (fn && fm) continue;
          const sn = fm ? 1 : fn ? 0 : 0.5, sm = 1 - sn;
          const k = Math.min(over, 3 * dt + over * 0.5);
          if (sn) shove(n, -ux * k * sn, -uz * k * sn);
          if (sm) shove(m, ux * k * sm, uz * k * sm);
        }
      }
    }
    // the player: walk into a person standing still and you stop; someone walking steps round you
    const P = this.game.player;
    if (P.riding) return;
    const px = P.pos.x, pz = P.pos.z;
    this.near(px, pz, (n) => {
      if (Math.abs(n.y - P.pos.y) > 1.4) return;
      const dx = n.x - px, dz = n.z - pz, d = Math.hypot(dx, dz) || 1e-4;
      const over = 0.32 + this.radius(n) - d;
      if (over <= 0) return;
      if (n.moving && !n.hostile) shove(n, dx / d * over, dz / d * over);
      else { P.pos.x -= dx / d * over; P.pos.z -= dz / d * over; }
    });
  }

  near(x, z, fn) {
    if (!this.grid) return;
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = this.grid.get((cx + i) * 100003 + cz + j);
      if (a) for (const m of a) fn(m);
    }
  }

  // walking: step aside for anyone in the way, to the right unless they are already on that side
  steer(n, ux, uz) {
    const rx0 = -uz, rz0 = ux; // to the right of the way they're walking
    let sx = 0, sz = 0;
    const look = (ox, oz, r) => {
      const rx = ox - n.x, rz = oz - n.z, ahead = rx * ux + rz * uz;
      if (ahead <= 0 || ahead > 1.8) return;
      const side = rx * rx0 + rz * rz0;
      if (Math.abs(side) > r + 0.35) return;
      const w = (1 - ahead / 1.8) * 1.3 * (side > 0.05 ? -1 : 1);
      sx += rx0 * w; sz += rz0 * w;
    };
    this.near(n.x, n.z, (m) => { if (m !== n && Math.abs(m.y - n.y) < 1.2) look(m.x, m.z, this.radius(m)); });
    const P = this.game.player.pos;
    if (Math.abs(P.y - n.y) < 1.4) look(P.x, P.z, 0.32);
    if (!sx && !sz) return [ux, uz];
    const vx = ux + sx, vz = uz + sz, l = Math.hypot(vx, vz) || 1;
    return [vx / l, vz / l];
  }

  activate(info, hour) {
    info.active = true;
    for (const n of info.people) {
      if (n.dead) continue;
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
    // standing about indoors: never inside a wall or the stairs
    if (p.house && !p.seat && p.pose !== 'sleep' && p.pose !== 'sit') {
      const tmp = { x: n.x, z: n.z };
      this.game.collision.resolve(tmp, 0.25, n.y + 0.1, n.y + 1.7, n.y + 0.5, WALK_IGNORE);
      n.x = tmp.x; n.z = tmp.z;
    }
    n.inside = p.house || null;
    n.path = [];
    n.pose = p.pose; n.face = p.face ?? 0; n.hidden = !!p.hidden;
  }

  step(n, dt, hour) {
    const info = this.towns.get(n.town);
    const P = this.game.player;
    if (n.sayT > 0) n.sayT -= dt;
    if (n.wokenT > 0) n.wokenT -= dt;
    if (n.dead) { n.moving = false; n.down = 1e9; this.pose(n, dt); return; }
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
    if (n === this.talking) { n._talked = true; n.moving = false; n.pose = n.plan?.seat ? 'sit' : n.plan?.pose === 'sitGround' ? 'sitGround' : 'talk'; this.pose(n, dt); return; }
    // the conversation's over: back to what they were doing (not stuck mid-gesture), and no turning straight to
    // gossip with a neighbour while you're still standing there
    if (n._talked) {
      n._talked = false;
      if (n.plan && !n.path?.length) n.pose = n.plan.pose || 'stand';
      n.chatCD = Math.max(n.chatCD || 0, this.game.time + 30);
    }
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
    // folk who live out in the wilds keep a simple day: about their place, then indoors at night
    if (n.traveller) { if (n === this.talking) n.moving = false; else this.game.travellers.step(n, dt); this.pose(n, dt); return; }
    if (n.wild) { this.wildStep(n, dt, hour); return; }
    n.thinkT = (n.thinkT || 0) - dt;
    if (n.thinkT <= 0 && !n.chatting) {
      n.thinkT = 1 + Math.random();
      const p = this.plan(n, hour, info);
      if (p.key !== n.planKey) {
        n.planKey = p.key;
        n.plan = p;
        const far = Math.hypot(p.x - n.x, p.z - n.z) > (p.shift || n.onShift ? 30 : 70);
        if (p.shift) {
          // at work for the player: walk over if it's close, otherwise they simply turn up
          // (only where you can't see them pop up)
          if (far && this.unseen(n)) { this.place(n, p); this.arrive(n); }
          else { n.path = far ? this.route(n, info.town, { x: n.x, z: n.z }, n.inside, p, p.house || null) : [{ x: p.x, z: p.z, y: p.y }]; n.hidden = false; n.inside = null; }
          n.onShift = true;
        } else {
          if (n.onShift && far && this.unseen(n)) { this.place(n, p); this.arrive(n); }
          else { n.path = this.route(n, info.town, { x: n.x, z: n.z }, n.inside, p, p.house || null); n.hidden = false; n.inside = null; }
          n.onShift = false;
        }
      }
    }
    if (n.path.length) {
      const tg = n.path[0];
      const dx = tg.x - n.x, dz = tg.z - n.z, d = Math.hypot(dx, dz);
      n.run = !!n.plan?.run || (!n.inside && (this.game.weather?.rain || 0) > 0.45 && n.age !== 'old'); // hurrying out of the rain
      if (tg.door && d < 2.2) this.openDoor(tg.door, n);
      if (d < 0.25) {
        if (tg.y !== undefined) n.y = tg.y;
        n.path.shift();
        if (!n.path.length) this.arrive(n);
      } else {
        // caught on a doorframe or a crowd for too long: they find their way through
        if (n._wp !== tg) { n._wp = tg; n._wpT = 0; n._wpD = d; }
        n._wpT += dt;
        if (d < n._wpD - 0.4) { n._wpD = d; n._wpT = 0; }
        if (n._wpT > 6) {
          n._wpT = 0;
          this.stuckCount = (this.stuckCount || 0) + 1;
          // only where nobody can see it happen, and never through a wall in front of you
          if (this.unseen(n)) { n.x = tg.x; n.z = tg.z; if (tg.y !== undefined) n.y = tg.y; this.pose(n, dt); return; }
          if (this.game.collision.clear(n.x, n.z, tg.x, tg.z, n.y)) n._wpD = d; // just a crowd: keep trying
          else { n.path.shift(); if (!n.path.length) this.arrive(n); this.pose(n, dt); return; }
        }
        // nearly there but someone is standing on the spot: this will do
        if (n.path.length === 1 && d < 1.0) { let taken = false; this.near(tg.x, tg.z, (m) => { if (m !== n && Math.hypot(m.x - tg.x, m.z - tg.z) < 0.55 && (!m.moving || Math.hypot(m.x - n.x, m.z - n.z) < 0.9)) taken = true; }); if (taken) { n.path.shift(); this.arrive(n); this.pose(n, dt); return; } }
        const m = Math.min(d, (n.run ? 3.4 : 1.9) * dt);
        const [vx, vz] = tg.door || d < 0.6 ? [dx / d, dz / d] : this.steer(n, dx / d, dz / d);
        this.walk(n, vx * m, vz * m, tg);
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

  wildStep(n, dt, hour) {
    const w = n.wild;
    // hurrying over to someone (Maud, when a castaway comes up the beach)
    if (n.intercept) {
      const t = n.intercept, dx = t.x - n.x, dz = t.z - n.z, d = Math.hypot(dx, dz);
      n.hidden = false;
      n.wildK = null;
      // indoors: out through the door first
      if (n.wildIn && n.home?.door) { n.wpath = this.doorway(n.home, true); n.wildIn = false; }
      if (n.wpath?.length) { this.wildWalk(n, dt, 2.2); this.pose(n, dt); return; }
      if (d > 2) { this.walk(n, dx / d * Math.min(d - 2, 2.2 * dt), dz / d * Math.min(d - 2, 2.2 * dt)); n.y = this.groundY(n.x, n.z, n.y); n.moving = true; n.pose = 'walk'; }
      else { n.moving = false; n.pose = 'talk'; }
      n.face = Math.atan2(dx, dz);
      this.pose(n, dt);
      return;
    }
    const night = hour >= 21.5 || hour < 6.5;
    const spots = w.spots;
    const k = night ? -1 : Math.floor(hour / 2.5 + w.seed) % spots.length;
    if (n.wildIn === undefined) n.wildIn = !!(n.home?.door && spots[0].y !== undefined);
    if (k !== n.wildK) {
      n.wildK = k;
      const t = k < 0 ? w.bed : spots[k];
      n.wildT = t;
      // in and out of the house by the door, never through the wall
      const tin = !!(n.home?.door && t.y !== undefined);
      n.wpath = tin !== n.wildIn ? this.doorway(n.home, n.wildIn) : [];
      n.wildIn = tin;
      n.plan = { act: t.act, pose: t.pose };
      n.hidden = false;
    }
    const t = n.wildT;
    if (n.wpath?.length) { this.wildWalk(n, dt, 1.5); this.pose(n, dt); return; }
    const dx = t.x - n.x, dz = t.z - n.z, d = Math.hypot(dx, dz);
    if (d > 0.3) {
      const m = Math.min(d, 1.5 * dt);
      if (this.walk(n, dx / d * m, dz / d * m, t)) {
        n._wildStuck = (n._wildStuck || 0) + dt;
        // caught on something for a good while: they get there when nobody's looking
        if (n._wildStuck > 8 && this.unseen(n)) { n.x = t.x; n.z = t.z; n._wildStuck = 0; }
      } else n._wildStuck = 0;
      n.y = t.y ?? this.groundY(n.x, n.z, n.y);
      n.face = Math.atan2(dx, dz); n.moving = true; n.pose = 'walk';
    } else {
      n.moving = false;
      if (t.y !== undefined) n.y = t.y;
      n.pose = t.pose || 'stand';
      if (t.face !== undefined && Math.hypot(n.x - this.game.player.pos.x, n.z - this.game.player.pos.z) > 4) n.face = t.face;
      n.hidden = k < 0 && !w.sleepVisible;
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
    // (someone deep in conversation with a neighbour looks at them, not at you: turning both ways at once
    // made them shudder on the spot)
    if (d < 3.5 && !n.chatting && n.pose !== 'sit' && n.pose !== 'sitGround' && n.pose !== 'work') {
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

  // one step of walking. Walls always stop them; furniture and doors don't on their usual rounds (they sit on
  // chairs and open doors as they go). Climbing stairs is left to the path's heights.
  walk(n, dx, dz, tg) {
    if (tg && tg.y !== undefined && Math.abs(tg.y - n.y) > 0.3) { n.x += dx; n.z += dz; return false; }
    const tmp = { x: n.x, z: n.z };
    const hit = this.game.collision.slide(tmp, dx, dz, 0.25, n.y + 0.1, n.y + 1.7, n.y + 0.5, WALK_IGNORE);
    n.x = tmp.x; n.z = tmp.z;
    return hit;
  }

  // is this person out of the player's sight? (far off, or behind them)
  unseen(n) {
    const g = this.game, P = g.player.pos, dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz);
    if (d > 45 || Math.abs(n.y - P.y) > 6) return true;
    if (d < 12) return false;
    const yaw = g.player.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    return (dx * fx + dz * fz) / d < 0.1;
  }

  // the way through a house's door: from inside out, or outside in
  doorway(h, fromInside) {
    const yin = h.y ?? h.door.in.y;
    const pin = { x: h.door.in.x, z: h.door.in.z, y: yin, door: h }, pout = { x: h.door.out.x, z: h.door.out.z, door: h };
    return fromInside ? [pin, pout] : [pout, pin];
  }

  wildWalk(n, dt, speed) {
    const tg = n.wpath[0], dx = tg.x - n.x, dz = tg.z - n.z, d = Math.hypot(dx, dz);
    if (tg.door) this.openDoor(tg.door, n);
    n._wpT = (n._wpT || 0) + dt;
    if (d < 0.3 || (n._wpT > 8 && this.unseen(n))) {
      n.x = tg.x; n.z = tg.z; if (tg.y !== undefined) n.y = tg.y;
      n.wpath.shift(); n._wpT = 0; return;
    }
    const m = Math.min(d, speed * dt);
    if (tg.y !== undefined) { n.x += dx / d * m; n.z += dz / d * m; n.y += (tg.y - n.y) * Math.min(1, m / Math.max(0.3, d)); }
    else { this.walk(n, dx / d * m, dz / d * m); n.y = this.groundY(n.x, n.z, n.y); }
    n.face = Math.atan2(dx, dz); n.moving = true; n.pose = 'walk'; n.hidden = false;
  }

  // which house (if any) is this point inside?
  houseAt(town, x, z, y) {
    const info = this.towns.get(town);
    for (const h of info?.houses || []) {
      if (y < h.y - 0.6 || y > h.y + 3 * h.floors) continue;
      const o = h.H(0, 0), dx = x - o.x, dz = z - o.z;
      const a = dx * h.u[0] + dz * h.u[1], b = dx * h.inward[0] + dz * h.inward[1];
      if (a > 0 && a < h.w * G && b > 0 && b < 2 * G) return h;
    }
    return null;
  }

  // going after the player: straight at them, or out of one house and into another by the doors
  chase(n, speed, dt) {
    const P = this.game.player.pos;
    const hp = this.houseAt(n.town, P.x, P.z, P.y), hn = this.houseAt(n.town, n.x, n.z, n.y);
    const key = (hn?.id || '-') + (hn && n.y > hn.y + 1.5 ? '^' : '') + '>' + (hp?.id || '-') + (hp && P.y > hp.y + 1.5 ? '^' : '');
    if (n.chaseKey !== key) {
      n.chaseKey = key;
      const up = (h, y) => h && h.floors > 1 && y > h.y + 1.5;
      const nUp = up(hn, n.y), pUp = up(hp, P.y);
      if (hp === hn) n.chasePts = hn && nUp !== pUp ? this.stairPath(hn, pUp) : [];
      else n.chasePts = [...(nUp ? this.stairPath(hn, false) : []), ...(hn ? this.doorway(hn, true) : []), ...(hp ? this.doorway(hp, false) : []), ...(pUp ? this.stairPath(hp, true) : [])];
    }
    const tg = n.chasePts[0];
    if (tg) {
      if (tg.door) this.openDoor(tg.door, n);
      if (this.moveToward(n, tg.x, tg.z, speed, dt, true) < 0.45) { if (tg.y !== undefined) n.y = tg.y; n.chasePts.shift(); }
      return;
    }
    this.moveToward(n, P.x, P.z, speed, dt);
  }

  moveToward(n, x, z, speed, dt, viaDoor) {
    const dx = x - n.x, dz = z - n.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { n.moving = false; return d; }
    const m = Math.min(d, speed * dt);
    const tmp = { x: n.x, z: n.z };
    this.game.collision.slide(tmp, dx / d * m, dz / d * m, 0.3, n.y + 0.1, n.y + 1.7, n.y + 0.5, viaDoor ? WALK_IGNORE : (c) => c.tag === 'prop');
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
      if (d > 2.4) { this.chase(n, d > 12 ? 5.0 : 3, dt); n.run = d > 12; }
      else { n.moving = false; n.pose = 'stand'; this.lookAt(n); g.law.confront(n); }
      return;
    }
    if (d > 45 || g.dying) { n.lostT += dt; if (n.lostT > 6 || g.dying) { this.calm(n); this.say(n, pick(['And stay away!', 'Coward!', 'Hmph. Good riddance.'])); } }
    else n.lostT = 0;
    if (n.hold) { n.pose = 'fight'; n.windup = 0; this.lookAt(n); return; }
    if (d > 1.5) { this.chase(n, n.job === 'guard' ? 5.2 : 4.4, dt); n.run = true; n.pose = 'fight'; n.windup = 0; return; }
    if (g.combat.staggered(n, dt)) { n.pose = 'fight'; return; }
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
    if (n.dead) return;
    if (n.down) {
      // a blow to someone lying senseless: that's murder
      n.dead = true; n.down = 1e9; n.hostile = false; n.pursue = false; n.chatting = null;
      g.audio.hit();
      g.law.crime('murder', { x: n.x, z: n.z, victim: n, town: g.world.towns.find((t) => t.id === n.town) });
      g.stats.murders = (g.stats.murders || 0) + 1;
      return;
    }
    if (n.visitor) { this.say(n, 'Hey! I\'m a paying customer!'); n.wait = 0.01; n.stage = 'out'; n.path = [...(n.back || [])]; return; }
    const first = !n.hostile;
    n.hp -= dmg;
    g.audio.hit();
    // knocked back a little
    const a = Math.atan2(n.x - g.player.pos.x, n.z - g.player.pos.z);
    g.collision.shove(n, Math.sin(a) * 0.4, Math.cos(a) * 0.4, this.radius(n));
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
    const t = y < DEEP ? -Infinity : this.game.world.height(x, z);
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
      const cy = n.y + (n.down ? 0.25 : n.pose === 'sleep' ? 0.7 : n.pose === 'sitGround' ? 0.7 : n.pose === 'sit' ? 1.0 : 1.2);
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
          if (this.walk(n, dx / d * m, dz / d * m, tg)) {
            n._wpT = (n._wpT || 0) + dt;
            if (n._wpT > 6) { n._wpT = 0; if (this.unseen(n)) { n.x = tg.x; n.z = tg.z; } else n.path.shift(); }
          } else n._wpT = 0;
          n.face = Math.atan2(dx, dz);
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
