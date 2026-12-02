// What sets each town apart, made real: the walls, gatehouses and gate wardens of the frontier fortresses (no
// entry without good reason, a toll, a writ, a silver tongue or a bribe), the College of the Trades where masters
// teach for a fee, the chapel and its priest in the cathedral town, and the yards that show what each town lives
// by (boats and nets at the port, ore carts at the mine, log stacks, haystacks, a training yard...).
// Everything here is built after the rest of the world, from the map alone, so older saves are untouched; only
// your admissions and lessons are saved.
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';
import { G } from '../world/World.js';
import { RNG } from '../core/math.js';
import { identityOf } from '../build/Identity.js';
import { FIRST, LAST } from '../build/Towns.js';
import { genderOf } from '../npc/Lives.js';
import { SKILLS, xpToNext } from './Skills.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const GATE_W = 2.6;       // half the width of a gateway
const WALL_H = 5.4;       // how high the curtain wall stands above the ground
const TOLL = 15, BRIBE = 25, WRIT = 60, LESSON_MAX = 12;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// who teaches what at the College, where they stand, and what they tell you
const MASTERS = [
  { skill: 'smithing', title: 'Master Smith', station: 'furnace', up: false, hu: 1.6,
    tips: ['Watch the colour, not the clock. Cherry-red to draw it out, straw-yellow to temper. Again.', 'Your hammer\'s doing the work of your arm. Let it fall; guide it, don\'t push it.', 'Quench in oil for a blade that bends, water for one that breaks. Remember which you want.'] },
  { skill: 'crafting', title: 'Master Joiner', station: 'workbench', up: false, hu: 4.6,
    tips: ['Measure from the same edge every time, and half your mistakes go away.', 'Cut on the waste side of the line. The wood you keep is the wood you can\'t put back.', 'A good joint wants no glue and no nail. Try that one again, tighter.'] },
  { skill: 'cooking', title: 'Master Cook', station: 'stove', up: false, hu: 7.4,
    tips: ['Salt early in the pot, late on the meat. Taste as you go; it\'s free.', 'A hot pan and a patient cook. Don\'t keep poking it.', 'Bread tells you when it\'s done: knock the bottom, listen for the hollow.'] },
  { skill: 'alchemy', title: 'Master Alchemist', station: 'alchemy_table', up: true, hu: 1.6,
    tips: ['Taste everything once, write down what it did, and never taste the glowing ones twice.', 'Three reagents that share a virtue make a draught worth carrying. Two make a puddle.', 'Heat wakes the oils in a herb; too much heat kills them. Low and slow.'] },
  { skill: 'building', title: 'Master Mason', station: 'lectern', up: true, hu: 4.6,
    tips: ['Footings first and footings deep. A house is only as good as what it stands on.', 'Lap your roof the way rain runs, top course over bottom, never the other way.', 'Stone for the ground floor, timber above: the damp rises, and timber hates it.'] },
  { skill: 'trading', title: 'Master of Trade', station: 'counter', up: true, hu: 7.4,
    tips: ['Never name your price first. Let them tell you what it\'s worth to them.', 'Buy where it\'s cheap, carry it where it\'s dear. Fish to the hills, iron to the coast.', 'A customer who leaves happy comes back. One who leaves cheated tells ten others.'] },
];

// the yard that shows what each town lives by: [decor type, across, along, turn]
const YARDS = {
  capital: [['statue', 21, 21, 0.8], ['banner', 16.5, 16.5, 0], ['banner', 25.5, 25.5, 0], ['flowerbed', 21, 17.2, 0], ['flowerbed', 17.2, 21, Math.PI / 2]],
  fortress: [['target', 18, 25, Math.PI], ['target', 22, 25, Math.PI], ['weaponrack', 25, 17, -Math.PI / 2], ['banner', 16, 16, 0], ['stakes', 20, 15.5, 0]],
  college: [['statue', 21, 21, 0.8], ['flowerbed', 17.5, 24, 0], ['flowerbed', 24, 17.5, Math.PI / 2], ['lectern', 18, 18, 0.8]],
  port: [['boat', 18.5, 18, 0.3], ['boat', 24, 22, -0.4], ['netrack', 18, 24.5, 0], ['netrack', 25, 16.5, Math.PI / 2]],
  mining: [['orecart', 17, 17, 0.6], ['orecart', 20, 16.5, 0.2], ['orepile', 24.5, 19, 0], ['orepile', 19, 23.5, 0], ['orepile', 23, 24, 0]],
  timber: [['logstack', 18, 17, 0], ['logstack', 18, 21.5, 0], ['logstack', 24.5, 19, Math.PI / 2], ['stakes', 22, 25, 0]],
  holy: [['shrine', 21, 21, 0.8], ['flowerbed', 18, 24, 0], ['flowerbed', 24, 18, Math.PI / 2], ['flowerbed', 18, 18, 0.8]],
  market: [['stall', 17.5, 17.5, 0.8], ['stall', 23.5, 17.5, 0], ['stall', 17.5, 23.5, Math.PI / 2], ['banner', 25, 25, 0]],
  farming: [['haystack', 18, 18, 0], ['haystack', 23, 17, 0], ['haystack', 19.5, 23, 0], ['scarecrow', 25, 24, 0.4]],
};

export class Civic {
  constructor(game) {
    this.game = game;
    this.admit = {};   // town id -> the moment (in days) your leave to enter runs out
    this.tried = {};   // `${town}:${what}` -> the day you last tried it (talking your way in, bribing)
    this.taught = {};  // master's id -> the day of your last lesson
    this.blessed = {}; // town id -> the day of your last blessing
    this.forts = [];
    this.halls = new Map(); // town id -> the College or the chapel
    this.t = 0;
    this.warned = new Set();
    const T = game.towns;
    for (const t of game.world.towns) {
      const id = T.identity?.get(t.id);
      if (!id) continue;
      if (id === 'fortress') this.fortify(t);
      if (id === 'college') this.landmark(t, 'college');
      if (id === 'holy') this.landmark(t, 'chapel');
      this.yard(t, id);
    }
  }

  // ---------- where things go ----------
  // the open ground in one corner of the town, between two streets: (across one, along the other)
  quad(t, k) {
    const a = DIRS[k % 4], b = DIRS[(k + 1) % 4];
    return { a, b, P: (x, z) => ({ x: t.x + a[0] * x + b[0] * z, z: t.z + a[1] * x + b[1] * z }) };
  }

  yard(t, id) {
    const list = YARDS[id];
    if (!list) return;
    const B = this.game.building, q = this.quad(t, t.idx + 3);
    const base = Math.atan2(q.a[0], q.a[1]);
    for (const [type, x, z, r] of list) {
      const p = q.P(x, z);
      B.add({ type, decor: true, x: p.x, z: p.z, y: t.level, rot: base + r, i: Math.floor(p.x / G), j: Math.floor(p.z / G) }, { owner: t.id, town: t.id, quiet: true });
    }
  }

  // ---------- the College of the Trades, the chapel ----------
  landmark(t, kind) {
    const g = this.game, T = g.towns, info = T.byTown.get(t.id);
    if (!info) return;
    const k = t.idx + 1, q = this.quad(t, k);
    const college = kind === 'college';
    const n = info.houses.length + 1000;
    const h = T.house(t, info, {
      u: q.a, v: q.b, s: 1, A: 5 * G, off: 6 * G, w: college ? 4 : 3, floors: college ? 2 : 1, kind, y0: t.level,
      id: `${t.id}h${n}`, pal: college ? { wall: 'whitewash', roof: 'slate', ground: 'stone' } : { wall: 'stone', roof: 'slate', ground: 'stone' },
    });
    // from the corner of the square, between the houses at the end of the two streets
    h.via = [q.P(10.8, 10.8), q.P(14, 14)];
    h.landmark = kind;
    info.houses.push(h); T.houses.push(h);
    this.halls.set(t.id, h);
    // the flowerbeds out front and a lamp
    const along = Math.atan2(-h.u[1], h.u[0]);
    for (const a of college ? [0.5, 1.5, 3.5] : [0.5, 2.5]) { const p = h.H(a * G, -0.5); g.building.add({ type: 'flowerbed', decor: true, x: p.x, z: p.z, y: t.level, rot: along, i: Math.floor(p.x / G), j: Math.floor(p.z / G) }, { owner: t.id, town: t.id, quiet: true }); }
    if (!college) { const p = h.H(-1.2, -1.2); g.building.add({ type: 'shrine', decor: true, x: p.x, z: p.z, y: t.level, rot: Math.atan2(-h.inward[0], -h.inward[1]), i: Math.floor(p.x / G), j: Math.floor(p.z / G) }, { owner: t.id, town: t.id, quiet: true }); }
    // the people who keep it: a master for each trade, or the priest
    const rng = new RNG(t.idx * 4111 + (college ? 7 : 13));
    const roles = college ? MASTERS : [{ title: 'Priest', priest: true, hu: 4.5 }];
    for (const m of roles) {
      const p = this.person(t, info, rng, college ? 'master' : 'priest', h);
      p.age = rng.next() < 0.45 ? 'old' : 'adult';
      const y = h.y + (m.up ? 3 : 0);
      const spot = h.H(m.hu, m.priest ? 4.4 : 3.9);
      p.spot = { x: spot.x, z: spot.z, y, face: Math.atan2(-h.inward[0], -h.inward[1]) };
      if (m.skill) { p.teach = m.skill; p.title = m.title; }
    }
  }

  // someone new for a town, numbered after everyone already there
  person(t, info, rng, job, home) {
    const g = this.game;
    let max = -1;
    for (const p of info.people) { const k = +p.id.slice(p.id.lastIndexOf('p') + 1); if (k > max) max = k; }
    const traits = ['cheerful', 'gruff', 'chatty', 'shy', 'curious', 'stern', 'kind', 'nosy', 'proud', 'gentle', 'witty', 'lazy', 'hard-working', 'superstitious'];
    const p = {
      id: `${t.id}p${max + 1}`, name: `${FIRST[rng.int(0, FIRST.length - 1)]} ${LAST[rng.int(0, LAST.length - 1)]}`, female: rng.next() < 0.5, job, town: t.id, home, work: null,
      traits: [traits[rng.int(0, traits.length - 1)], traits[rng.int(0, traits.length - 1)]].filter((v, i, a) => a.indexOf(v) === i),
      skin: rng.int(0, 4), shirt: rng.int(0, 7), hair: rng.int(0, 5), age: 'adult', memory: [], disposition: 0,
    };
    const gf = genderOf(p.name); if (gf !== null) p.female = gf;
    info.people.push(p); g.towns.people.push(p);
    if (home) (home.residents = home.residents || []).push(p);
    return p;
  }

  // ---------- the walls ----------
  fortify(t) {
    const g = this.game, W = g.world, info = g.towns.byTown.get(t.id);
    const E = (5.5 + t.L) * G;
    t.walled = E;
    const geo = new Geo(t.idx * 101 + 7), col = g.collision;
    const F = { t, E, gates: [], wardens: [] };
    const stone = C.stone, dark = [0.48, 0.47, 0.44], slate = [0.3, 0.32, 0.38];
    const cloth = [[0.62, 0.14, 0.12], [0.16, 0.26, 0.5], [0.2, 0.4, 0.22]][this.forts.length % 3];
    const ground = (x, z) => W.height(x, z);
    // an axis-aligned block: centre, half sizes, from y0 to y1
    const block = (x, z, hx, hz, y0, y1, color = stone, vary = 0.05) => geo.box(hx * 2, y1 - y0, hz * 2, { x, y: (y0 + y1) / 2, z, color, vary });
    const solid = (x, z, hx, hz, y0, y1) => { const c = col.addBox(x, z, hx, hz, 0, y0, y1, 'wall'); c.noStand = true; return c; };
    const merlons = (x0, z0, x1, z1, y, nx, nz, off) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(len / 1.1));
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n, x = x0 + (x1 - x0) * f + nx * off, z = z0 + (z1 - z0) * f + nz * off;
        block(x, z, Math.abs(nz) * 0.28 + Math.abs(nx) * 0.2, Math.abs(nx) * 0.28 + Math.abs(nz) * 0.2, y, y + 0.7, stone, 0.08);
      }
    };
    const thick = 0.6; // half thickness of the curtain wall
    for (let a = 0; a < 4; a++) {
      const [nx, nz] = DIRS[a], px = -nz, pz = nx;
      const gate = t.arms.includes(a);
      const cx = t.x + nx * E, cz = t.z + nz * E;
      // the curtain wall in 3 m lengths, following the ground
      const ends = gate ? [[-E + 2.6, -GATE_W - 2.8], [GATE_W + 2.8, E - 2.6]] : [[-E + 2.6, E - 2.6]];
      for (const [q0, q1] of ends) {
        const n = Math.max(1, Math.round((q1 - q0) / 3));
        for (let k = 0; k < n; k++) {
          const a0 = q0 + (q1 - q0) * k / n, a1 = q0 + (q1 - q0) * (k + 1) / n, am = (a0 + a1) / 2, half = (a1 - a0) / 2 + 0.02;
          const x = cx + px * am, z = cz + pz * am;
          const hs = [a0, am, a1].map((q) => ground(cx + px * q, cz + pz * q));
          if (Math.max(...hs) < 0.2) continue; // the sea comes up to the wall here
          const y0 = Math.min(...hs) - 1.2, top = Math.max(...hs) + WALL_H;
          const hx = Math.abs(px) * half + Math.abs(nx) * thick, hz = Math.abs(pz) * half + Math.abs(nz) * thick;
          block(x, z, hx, hz, y0, top);
          block(x, z, hx + Math.abs(nx) * 0.25, hz + Math.abs(nz) * 0.25, y0, Math.min(...hs) + 0.7, dark, 0.06); // a sloped plinth, more or less
          for (const yy of [1.8, 3.6]) block(x + nx * thick, z + nz * thick, Math.abs(px) * half + Math.abs(nx) * 0.03, Math.abs(pz) * half + Math.abs(nz) * 0.03, Math.min(...hs) + yy, Math.min(...hs) + yy + 0.08, dark, 0.02);
          merlons(x - px * half, z - pz * half, x + px * half, z + pz * half, top, nx, nz, thick - 0.2);
          solid(x, z, hx, hz, y0, top + 0.7);
        }
      }
      // the gatehouse: two square towers, the arch between them, and the portcullis
      if (gate) {
        const y = ground(cx, cz), top = y + WALL_H + 2.6;
        for (const s of [-1, 1]) {
          const q = s * (GATE_W + 1.4), x = cx + px * q, z = cz + pz * q;
          const hx = Math.abs(px) * 1.4 + Math.abs(nx) * 1.8, hz = Math.abs(pz) * 1.4 + Math.abs(nz) * 1.8;
          block(x, z, hx, hz, y - 1.2, top);
          block(x, z, hx + 0.2, hz + 0.2, y - 1.2, y + 0.8, dark, 0.06);
          merlons(x - px * 1.4 + nx * 1.6, z - pz * 1.4 + nz * 1.6, x + px * 1.4 + nx * 1.6, z + pz * 1.4 + nz * 1.6, top, 0, 0, 0);
          merlons(x - px * 1.4 - nx * 1.6, z - pz * 1.4 - nz * 1.6, x + px * 1.4 - nx * 1.6, z + pz * 1.4 - nz * 1.6, top, 0, 0, 0);
          // arrow slits and a hanging banner on the face toward the road
          for (const yy of [3.2, 5.6]) block(x + nx * 1.82, z + nz * 1.82, Math.abs(px) * 0.08 + Math.abs(nx) * 0.03, Math.abs(pz) * 0.08 + Math.abs(nz) * 0.03, y + yy, y + yy + 0.8, C.black, 0);
          const bq = s * (GATE_W + 0.75);
          block(cx + px * bq + nx * 1.86, cz + pz * bq + nz * 1.86, Math.abs(px) * 0.45 + Math.abs(nx) * 0.02, Math.abs(pz) * 0.45 + Math.abs(nz) * 0.02, y + 4.4, y + 6.6, cloth, 0.03);
          block(cx + px * bq + nx * 1.89, cz + pz * bq + nz * 1.89, Math.abs(px) * 0.16 + Math.abs(nx) * 0.02, Math.abs(pz) * 0.16 + Math.abs(nz) * 0.02, y + 5.5, y + 5.9, C.gold, 0);
          solid(x, z, hx, hz, y - 1.2, top + 0.7);
        }
        // the arch: a heavy lintel and the stones of the arch underneath
        block(cx, cz, Math.abs(px) * GATE_W + Math.abs(nx) * 1.7, Math.abs(pz) * GATE_W + Math.abs(nz) * 1.7, y + 4.5, top - 0.6);
        for (let k = 0; k < 7; k++) {
          const f = (k + 0.5) / 7, q = (f - 0.5) * 2 * GATE_W, rise = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)) * 0.8;
          block(cx + px * q, cz + pz * q, Math.abs(px) * (GATE_W / 7) + Math.abs(nx) * 1.75, Math.abs(pz) * (GATE_W / 7) + Math.abs(nz) * 1.75, y + 3.7 + rise, y + 4.55, dark, 0.04);
        }
        merlons(cx - px * GATE_W + nx * 1.5, cz - pz * GATE_W + nz * 1.5, cx + px * GATE_W + nx * 1.5, cz + pz * GATE_W + nz * 1.5, top - 0.6, 0, 0, 0);
        // the portcullis, a mesh of its own so it can rise
        const pg = new Geo(a + 5);
        const span = GATE_W * 2;
        for (let k = 0; k <= 8; k++) { const q = -GATE_W + span * k / 8; pg.box(Math.abs(px) * 0.09 + Math.abs(nx) * 0.09, 4.2, Math.abs(pz) * 0.09 + Math.abs(nz) * 0.09, { x: px * q, y: 2.1, z: pz * q, color: [0.2, 0.19, 0.18] }); pg.cone(0.07, 0.25, 4, { x: px * q, y: -0.1, z: pz * q, rx: Math.PI, color: [0.2, 0.19, 0.18] }); }
        for (let k = 0; k < 6; k++) pg.box(Math.abs(px) * span + 0.1, 0.08, Math.abs(pz) * span + 0.1, { y: 0.4 + k * 0.7, color: [0.24, 0.22, 0.2] });
        const bars = new THREE.Mesh(pg.build(), g.mat);
        bars.position.set(cx + nx * 0.9, y, cz + nz * 0.9);
        bars.castShadow = true;
        g.scene.add(bars);
        const gt = { a, x: cx, z: cz, y, nx, nz, px, pz, bars, lift: 0, open: false, col: null };
        gt.box = () => { const c = col.addBox(cx + nx * 0.9, cz + nz * 0.9, Math.abs(px) * GATE_W + Math.abs(nx) * 0.25, Math.abs(pz) * GATE_W + Math.abs(nz) * 0.25, 0, y - 1, y + 4.3, 'gate'); c.noStand = true; return c; };
        gt.col = gt.box();
        F.gates.push(gt);
        // a lantern either side for the night watch
        for (const s of [-1, 1]) { const p = { x: cx + px * s * (GATE_W + 0.6) + nx * 3.2, z: cz + pz * s * (GATE_W + 0.6) + nz * 3.2 }; g.building.add({ type: 'lamppost', decor: true, x: p.x, z: p.z, y: ground(p.x, p.z), rot: Math.atan2(nx, nz), i: Math.floor(p.x / G), j: Math.floor(p.z / G) }, { owner: t.id, town: t.id, quiet: true }); }
      }
    }
    // round towers at the corners, with slate caps
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = t.x + sx * E, z = t.z + sz * E, y = ground(x, z);
      if (y < 0.2) continue;
      const top = y + WALL_H + 3;
      geo.cyl(2.3, 2.6, top - y + 1.2, 8, { x, y: (top + y - 1.2) / 2, z, color: stone, vary: 0.05 });
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; block(x + Math.cos(a) * 2.1, z + Math.sin(a) * 2.1, 0.32, 0.32, top, top + 0.7, stone, 0.08); }
      geo.cone(2.7, 3.0, 8, { x, y: top + 2.3, z, color: slate, vary: 0.04 });
      const c = col.addCircle(x, z, 2.6, y - 1.2, top + 0.7, 'wall'); c.noStand = true;
    }
    const mesh = new THREE.Mesh(geo.build(), g.mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.scene.add(mesh);
    F.mesh = mesh;
    // a warden at every gate, standing out front by the road
    const hall = info?.houses.find((h) => h.kind === 'hall') || null;
    const rng = new RNG(t.idx * 7919 + 101);
    for (const gt of F.gates) {
      const p = this.person(t, info, rng, 'guard', hall);
      p.female = genderOf(p.name) ?? false;
      const side = gt.a % 2 ? -1 : 1;
      p.post = { x: gt.x + gt.nx * 3.3 + gt.px * side * (GATE_W + 0.9), z: gt.z + gt.nz * 3.3 + gt.pz * side * (GATE_W + 0.9), face: Math.atan2(gt.nx, gt.nz) - side * 0.5 };
      p.warden = t.id;
      gt.warden = p;
      F.wardens.push(p);
    }
    this.forts.push(F);
  }

  fortOf(tid) { return this.forts.find((f) => f.t.id === tid); }

  inside(F, x, z, pad = 0.4) { return Math.abs(x - F.t.x) < F.E - pad && Math.abs(z - F.t.z) < F.E - pad; }

  // the way in and out of a walled town: just inside and just outside the gate on an arm
  gateway(t, arm) {
    const E = t.walled;
    if (!E) return null;
    const [dx, dz] = DIRS[arm];
    return [{ x: t.x + dx * (E - 3.5), z: t.z + dz * (E - 3.5) }, { x: t.x + dx * (E + 4), z: t.z + dz * (E + 4) }];
  }

  // ---------- who may enter ----------
  admitted(t) {
    const g = this.game, tid = t.id;
    if ((this.admit[tid] || 0) > g.now()) return 'leave';
    if ((g.law.bounty[tid] || 0) > 0) return null;
    if (g.inv.count('writ_passage')) return 'writ';
    if (g.law.repOf(tid) >= 15) return 'known';
    if (g.story?.kindle?.lit?.includes(tid)) return 'kindler';
    for (const h of g.building.houses.values()) if (h.town === tid && h.owner === 'player') return 'owner';
    return null;
  }

  // good reasons to be let in
  business(t) {
    const g = this.game, tid = t.id, out = [];
    const person = (id) => g.towns.people.find((p) => p.id === id);
    for (const q of g.quests.list) {
      if (q.state !== 'active') continue;
      if (q.key === 'letter' && person(q.to)?.town === tid) out.push(`a letter for ${person(q.to).name}`);
      else if (q.town === tid && !person(q.giver)?.wild) out.push(`work for ${person(q.giver)?.name || 'someone inside'}`);
    }
    if (g.story?.ch === 'kindle' && g.story.kindle?.towns.includes(tid) && !g.story.kindle.lit.includes(tid) && g.inv.count('hearth_brand')) out.unshift('fire from the Hearth for the reeve');
    return out;
  }

  let(t, days, why) {
    const g = this.game;
    this.admit[t.id] = Math.max(this.admit[t.id] || 0, g.now() + days);
    const F = this.fortOf(t.id);
    if (F) F.welcomed = true;
    if (why) g.ui.toast(why);
  }

  // ---------- each frame ----------
  update(dt) {
    this.t -= dt;
    const g = this.game, P = g.player.pos;
    const think = this.t <= 0;
    if (think) this.t = 0.2;
    for (const F of this.forts) {
      const far = Math.max(Math.abs(P.x - F.t.x), Math.abs(P.z - F.t.z)) > F.E + 90;
      if (far && F.gates.every((gt) => gt.lift === 0 && !gt.open)) { F.welcomed = false; continue; }
      if (think) {
        const inside = this.inside(F, P.x, P.z);
        const ok = inside || !!this.admitted(F.t);
        // slipping in behind someone while the gate is up: the warden may see you
        if (inside && !F.wasInside && !this.admitted(F.t) && F.wasInside !== undefined && !g.underground) this.slipped(F);
        F.wasInside = inside;
        if (ok && !inside && !F.welcomed) {
          const near = F.gates.find((gt) => Math.hypot(P.x - gt.x, P.z - gt.z) < 26);
          if (near) {
            F.welcomed = true;
            const why = this.admitted(F.t);
            const line = { writ: 'The warden reads your writ and waves you through.', known: 'The warden knows your face and lifts the gate.', kindler: '"The Kindler! Open the gate!"', owner: 'The warden nods you through: you\'ve a house inside.', leave: 'The warden remembers you and raises the portcullis.' }[why];
            if (line) g.ui.toast(line);
          }
        }
        // a warden who watched you walk up to the gate remembers you for a few moments
        if (!ok && !inside && F.gates.some((gt) => Math.hypot(P.x - gt.x, P.z - gt.z) < 16) && F.wardens.some((w) => !w.dead && !w.down && g.stealth.canSee(w))) F.watched = g.time;
        if (!ok && !inside && !this.warned.has(F.t.id) && F.gates.some((gt) => Math.hypot(P.x - gt.x, P.z - gt.z) < 22)) {
          this.warned.add(F.t.id);
          g.ui.toast(`The gates of ${F.t.name} are shut. Speak to the gate warden.`);
        }
        for (const gt of F.gates) {
          // the gate goes up for you when you're let in, and for townsfolk and travellers passing through
          let want = ok && Math.hypot(P.x - gt.x, P.z - gt.z) < 40;
          if (!want) want = this.traffic(F, gt);
          // never drop it on someone standing underneath
          if (!want && gt.open && (Math.hypot(P.x - gt.x - gt.nx * 0.9, P.z - gt.z - gt.nz * 0.9) < GATE_W + 0.8 || this.traffic(F, gt, 3.2))) want = true;
          if (want !== gt.open) {
            gt.open = want;
            if (want) { col0(g, gt); } else gt.col = gt.box();
            if (Math.hypot(P.x - gt.x, P.z - gt.z) < 45) g.audio.thud(0.5);
          }
        }
      }
      for (const gt of F.gates) {
        const target = gt.open ? 3.9 : 0;
        if (gt.lift !== target) {
          gt.lift = gt.open ? Math.min(target, gt.lift + dt * 1.6) : Math.max(0, gt.lift - dt * 3.2);
          gt.bars.position.y = gt.y + gt.lift;
        }
      }
    }
    function col0(game, gt) { if (gt.col) { game.collision.remove(gt.col); gt.col = null; } }
  }

  // anyone (but you) on their way through this gate? (walking, in the road through it: not a guard standing nearby)
  traffic(F, gt, r = 7) {
    const g = this.game;
    const near = (n) => {
      const dx = n.x - gt.x, dz = n.z - gt.z, along = dx * gt.nx + dz * gt.nz, across = dx * gt.px + dz * gt.pz;
      return Math.abs(along) < r && Math.abs(across) < GATE_W + 1.2;
    };
    for (const n of g.people.active) if (n.moving && !n.dead && n !== gt.warden && near(n)) return true;
    for (const n of g.travellers?.list || []) if (n.moving !== false && near(n)) return true;
    return false;
  }

  slipped(F) {
    const g = this.game;
    const watched = F.watched !== undefined && g.time - F.watched < 4;
    const seen = F.wardens.find((w) => !w.dead && !w.down && Math.hypot(w.x - g.player.pos.x, w.z - g.player.pos.z) < 18 && (watched || g.stealth.canSee(w)));
    if (!seen) { g.ui.toast(`You slip into ${F.t.name} unnoticed.`); g.skills.add('stealth', 12); return; }
    g.people.say(seen, pick(['Oi! Nobody passes without leave!', 'Stop there! You\'ve no business in here!', 'Halt! That\'s a fine, sneaking in!']));
    g.law.bounty[F.t.id] = (g.law.bounty[F.t.id] || 0) + 20;
    g.law.addRep(F.t.id, -3);
    g.minds.feel(seen, { anger: 1, trust: -1 }, 'Caught the newcomer sneaking through the gate.');
    g.ui.toast(`Caught slipping into ${F.t.name}. Fine: ${g.law.bounty[F.t.id]} gold.`);
  }

  // ---------- conversations ----------
  greeting(n) {
    const g = this.game;
    if (n.plan?.pose === 'sleep') return null;
    if (n.warden) {
      const t = g.world.towns.find((x) => x.id === n.warden);
      if (this.inside(this.fortOf(t.id), g.player.pos.x, g.player.pos.z)) return null;
      if ((g.law.bounty[t.id] || 0) > 0 && !this.admitted(t)) return `You. There's a fine owing in ${t.name}, ${g.law.bounty[t.id]} gold. Nobody with a debt to the town comes through this gate.`;
      if (this.admitted(t)) return `Pass, friend. Keep the peace inside ${t.name}'s walls.`;
      return pick([`Halt. Nobody comes into ${t.name} without good reason. What's your business?`, `State your business. ${t.name}'s gates don't open for just anyone.`, `Hold there. This is a garrison town, stranger. Who are you, and what do you want inside?`]);
    }
    if (n.job === 'master') return n.memory.length ? `Back for another lesson? ${SKILLS[n.teach].name}, ${this.lessonPrice(n)} gold.` : `Welcome to the College of the Trades. I'm ${n.title.toLowerCase().replace('master ', 'the ')} here: I teach ${SKILLS[n.teach].name.toLowerCase()}, ${this.lessonPrice(n)} gold a lesson.`;
    if (n.job === 'priest') return pick(['Peace be with you, traveller. The chapel is open to all.', 'Come in, come in. The candles are lit and the door\'s never barred.', 'Welcome. Rest a while; the road is long.']);
    return null;
  }

  lessonPrice(n) { return 15 + 10 * this.game.skills.level(n.teach); }

  buttons(n) {
    const g = this.game, b = (k, text, primary, off) => `<button class="btn${primary ? ' primary' : ''}" data-act="civic" data-arg="${k}"${off ? ' disabled' : ''}>${text}</button>`;
    if (n.warden) {
      const t = g.world.towns.find((x) => x.id === n.warden), F = this.fortOf(t.id);
      if (!F || this.inside(F, g.player.pos.x, g.player.pos.z) || this.admitted(t)) return '';
      const day = g.sky.day, owe = g.law.bounty[t.id] || 0;
      let s = '';
      if (owe > 0) s += b('fine', `Pay the fine (${owe}g)`, true, g.gold < owe);
      else {
        s += b('business', 'I have business inside.', true);
        s += b('toll', `Pay the toll (${TOLL}g)`, false, g.gold < TOLL);
        s += b('talk', 'Talk your way in', false, this.tried[`${t.id}:talk`] === day);
      }
      s += b('bribe', `Slip the warden ${BRIBE + Math.ceil(owe / 2)}g`, false, g.gold < BRIBE + Math.ceil(owe / 2) || this.tried[`${t.id}:bribe`] === day);
      return s;
    }
    if (n.job === 'master') {
      const L = g.skills.level(n.teach), price = this.lessonPrice(n);
      return b('lesson', `Take a lesson in ${SKILLS[n.teach].name.toLowerCase()} (${price}g)`, true, g.gold < price || L >= LESSON_MAX || this.taught[n.id] === g.sky.day);
    }
    if (n.job === 'priest') return b('bless', 'Ask a blessing (5g for the alms box)', true, g.gold < 5 || this.blessed[n.town] === g.sky.day);
    if (n.job === 'reeve' && identityOf(g, n.town)?.id !== 'fortress' && !g.inv.count('writ_passage') && this.forts.length) return b('writ', `Buy a writ of passage (${WRIT}g)`, false, g.gold < WRIT);
    return '';
  }

  act(n, k) {
    const g = this.game, me = (text) => ({ me: true, text }), say = (text) => ({ who: n.name, text });
    const day = g.sky.day;
    if (n.warden) {
      const t = g.world.towns.find((x) => x.id === n.warden);
      const owe = g.law.bounty[t.id] || 0;
      if (k === 'fine') {
        if (g.gold < owe) return [say('That\'s not enough to cover it.')];
        g.gold -= owe; g.law.bounty[t.id] = 0; g.law.addRep(t.id, 2); g.audio.coins();
        return [me(`Here, ${owe} gold. That's what's owed.`), say('Paid in full. Now, what\'s your business?')];
      }
      if (k === 'business') {
        const why = this.business(t);
        if (why.length) {
          this.let(t, 3);
          n.memory.push(`Let the newcomer into ${t.name}: ${why[0]}.`);
          return [me(`I've ${why[0]}.`), say(`${why[0][0].toUpperCase() + why[0].slice(1)}? Aye, that'll do. In you go. Three days, mind, then you'll need a reason again.`)];
        }
        return [me('I have business inside.'), say(pick([`What business? I've no word of you. Toll's ${TOLL} gold, or come back with a writ from a reeve.`, 'Everyone says that. Name a name, show me a letter, or pay the toll like honest folk.', `Not good enough. If someone inside's expecting you, bring proof. Otherwise it's ${TOLL} gold.`]))];
      }
      if (k === 'toll') {
        if (g.law.repOf(t.id) <= -10) return [me(`Here's the toll, ${TOLL} gold.`), say('Keep your coin. I know what you are, and so does everyone in there. Not today.')];
        if (g.gold < TOLL) return [say('That\'s short.')];
        g.gold -= TOLL; g.audio.coins();
        this.let(t, 1);
        return [me(`The toll, then. ${TOLL} gold.`), say('Right you are. Gate\'s yours till this time tomorrow.')];
      }
      if (k === 'talk') {
        this.tried[`${t.id}:talk`] = day;
        const L = g.skills.level('trading');
        const chance = Math.min(0.85, 0.2 + L * 0.035 + Math.max(0, g.law.repOf(t.id)) * 0.02 + (n.disposition || 0) * 0.05 + (n.traits.includes('kind') || n.traits.includes('chatty') ? 0.15 : 0) - (n.traits.includes('stern') ? 0.15 : 0));
        g.skills.add('trading', 5);
        if (Math.random() < chance) {
          this.let(t, 1);
          n.disposition = (n.disposition || 0) + 0.5;
          return [me(pick(['I\'ve come a long way, and I\'ve coin to spend at your market. The town loses by keeping me out.', 'You look like a fair man, warden, and I\'m a fair traveller. One day; you\'ll not regret it.', 'I\'ve walked from the coast in this weather. Have a heart.'])), say(pick(['...Ach. Go on, then. One day, and I never saw you.', 'You\'ve a tongue on you. Fine. In you go, but behave.', 'Hm. Fair enough. Don\'t make me regret it.']))];
        }
        return [me('Come now, surely you can make an exception.'), say(pick(['No exceptions. That\'s the whole point of a wall.', 'Nice try. Toll or a writ.', 'I\'ve heard better from drunks. No.']))];
      }
      if (k === 'bribe') {
        const price = BRIBE + Math.ceil(owe / 2);
        if (g.gold < price) return [say('Is that meant to be a bribe? Insulting.')];
        this.tried[`${t.id}:bribe`] = day;
        const chance = Math.min(0.9, 0.55 + g.skills.level('stealth') * 0.02 + (n.traits.includes('lazy') ? 0.2 : 0) + (n.traits.includes('proud') || n.traits.includes('stern') ? -0.3 : 0) - (owe > 0 ? 0.15 : 0));
        if (Math.random() < chance) {
          g.gold -= price; g.audio.coins();
          this.let(t, 1);
          g.skills.add('stealth', 6);
          n.memory.push('Took a bribe from the newcomer to let them through the gate.');
          return [me(`*presses ${price} gold into the warden's hand* For your trouble.`), say(pick(['...I didn\'t see anything. One day.', '*pockets it* Gate\'s open. You were never here.', 'Generous. Go on, quick, before the captain sees.']))];
        }
        g.law.bounty[t.id] = owe + 20; g.law.addRep(t.id, -3);
        g.minds.feel(n, { anger: 1.5, trust: -2 }, 'The newcomer tried to bribe me at the gate.');
        n.disposition = (n.disposition || 0) - 2;
        g.ui.toast(`Attempted bribery in ${t.name}. Fine: ${g.law.bounty[t.id]} gold.`);
        return [me(`*holds out ${price} gold* For your trouble.`), say(pick(['A bribe? To me? That\'s a fine, and you\'re lucky it\'s not the cells.', 'Put that away before I take your hand with it. You\'re fined.', 'I\'ll pretend I didn\'t see that... no, I won\'t. Twenty gold fine.']))];
      }
    }
    if (k === 'lesson' && n.job === 'master') {
      const L = g.skills.level(n.teach), price = this.lessonPrice(n);
      if (L >= LESSON_MAX) return [say('There\'s nothing more I can teach you. The rest you learn by doing.')];
      if (this.taught[n.id] === day) return [say('Enough for one day. Come back tomorrow and we\'ll go again.')];
      if (g.gold < price) return [say('Lessons aren\'t free, I\'m afraid.')];
      g.gold -= price; g.audio.coins();
      this.taught[n.id] = day;
      g.skills.add(n.teach, Math.round(xpToNext(L) * 0.6));
      g.law.addRep(n.town, 1);
      g.stats.lessons = (g.stats.lessons || 0) + 1;
      n.memory.push(`Gave the newcomer a lesson in ${SKILLS[n.teach].name.toLowerCase()}.`);
      n.disposition = (n.disposition || 0) + 0.3;
      const m = MASTERS.find((x) => x.skill === n.teach);
      return [me(`I'd like a lesson in ${SKILLS[n.teach].name.toLowerCase()}.`), say(pick(m.tips)), say(pick(['Good. You\'re getting it.', 'Better than yesterday. Same time tomorrow?', 'That\'ll do for today. Practise what I showed you.']))];
    }
    if (k === 'bless' && n.job === 'priest') {
      if (g.gold < 5) return [say('Keep your coin, child. But the alms box feeds the poor, and it is empty.')];
      if (this.blessed[n.town] === day) return [say('You have had your blessing today. Go in peace.')];
      g.gold -= 5; g.audio.chime();
      this.blessed[n.town] = day;
      g.player.health = Math.max(g.player.health, g.player.maxHealth || 100);
      g.warmT = Math.max(g.warmT || 0, 240);
      g.law.addRep(n.town, 1);
      g.ui.toast('Blessed: your wounds mend and the cold leaves your bones.');
      return [me('Would you bless me, father? Here, for the alms box.'), say(pick(['May the Hearth keep you warm and the road keep you safe. Go in peace.', 'Bless you, and all who walk with you. May your fire never go out.', 'There. Walk in the light, and come back to us whole.']))];
    }
    if (k === 'writ' && n.job === 'reeve') {
      if (g.gold < WRIT) return [say('A writ costs sixty gold. The seal isn\'t cheap.')];
      g.gold -= WRIT; g.audio.coins();
      g.give('writ_passage', 1, n);
      return [me('I need a writ of passage, for the walled towns.'), say(`Sealed and signed. The wardens at ${this.forts.map((F) => F.t.name).join(' and ')} will let you through on that. Don't lose it.`)];
    }
    return null;
  }

  // what someone knows about their own town, for the conversations
  persona(n) {
    const g = this.game, id = identityOf(g, n.town);
    if (!id) return '';
    const t = g.world.towns.find((x) => x.id === n.town);
    let s = `${t.name} is the valley's ${id.title}: ${id.blurb}`;
    const forts = this.forts.filter((F) => F.t.id !== n.town).map((F) => F.t.name);
    if (forts.length) s += ` (Other towns: ${forts.join(' and ')} ${forts.length > 1 ? 'are walled fortresses' : 'is a walled fortress'} that let nobody in without reason, a toll or a writ from a reeve.)`;
    if (n.warden) s += `\nYou are the gate warden at ${t.name}'s gate. Nobody gets in without good reason (work or a letter for someone inside), the ${TOLL} gold toll, or a reeve's writ of passage. You can be talked round, and some say bribed, but you won't admit it.`;
    if (n.job === 'master') s += `\nYou are ${n.title} at the College of the Trades and teach ${SKILLS[n.teach].name.toLowerCase()}: one lesson a day, for ${this.lessonPrice(n)} gold (the newcomer can ask with the lesson button).`;
    if (n.job === 'priest') s += '\nYou are the priest of the chapel. You bless travellers for a few coins in the alms box and keep the shrine-bell.';
    return s;
  }

  // ---------- furniture for the College and the chapel (only once, and kept in the save like any other) ----------
  furnish() {
    const P = this.game.props;
    for (const [tid, h] of this.halls) {
      if (P.list.some((p) => p.data?.landmark === tid)) continue;
      const put = (type, a, b, face, up = 0, extra = {}) => { const p = h.H(a, b); return P.spawn(type, p.x, h.y + up, p.z, Math.atan2(face[0], face[1]), { rest: true, town: tid, ...extra }); };
      const front = [-h.inward[0], -h.inward[1]], back = h.inward, end = h.u;
      const mark = { data: { landmark: tid } };
      if (h.landmark === 'college') {
        put('furnace', 1.6, 5.2, front, 0, mark); put('anvil', 2.8, 4.6, front);
        put('workbench', 4.6, 5.2, front); put('log', 5.8, 5.4, end); put('plank', 4.6, 5.2, end, 0.9);
        put('stove', 7.4, 5.3, front); put('cooking_pot', 7.4, 5.3, front, 0.92); put('barrel', 8.4, 5.4, end);
        for (const a of [2.0, 5.0]) { put('bench', a, 1.6, back); }
        put('lantern', 0.4, 0.4, end); put('lantern', 11.6, 0.4, end);
        put('alchemy_table', 1.6, 5.2, front, 3); put('book', 1.2, 5.2, front, 3.9);
        put('table', 4.6, 5.0, end, 3); put('book', 4.4, 5.0, end, 3.78); put('candle', 4.9, 5.0, end, 3.78);
        put('counter', 7.4, 5.0, front, 3); put('clay_jar', 7.0, 5.0, front, 4.01); put('candle', 7.8, 5.0, front, 4.01);
        put('shelf', 0.25, 2.5, end, 3); put('bench', 3.0, 1.4, back, 3); put('bench', 6.0, 1.4, back, 3);
        put('bed', 10.8, 1.6, back, 3);
      } else {
        put('table', 4.5, 5.2, front, 0, mark); put('candle', 4.1, 5.2, front, 0.78); put('candle', 4.9, 5.2, front, 0.78); put('book', 4.5, 5.2, front, 0.78);
        for (const b of [1.4, 2.8]) for (const a of [2.6, 6.4]) put('bench', a, b, back);
        put('flowers', 1.0, 5.4, end); put('flowers', 8.0, 5.4, end); put('lantern', 0.4, 0.4, end); put('lantern', 8.6, 0.4, end);
        put('bed', 8.0, 4.0, front);
      }
    }
  }

  serialize() { return { admit: this.admit, taught: this.taught, blessed: this.blessed }; }
  load(s) { if (!s) return; this.admit = s.admit || {}; this.taught = s.taught || {}; this.blessed = s.blessed || {}; }
}
