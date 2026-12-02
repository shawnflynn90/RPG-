// Life along the roads and out in the wilds, between the towns: a hermit's shack at the crossroads, hunters'
// lodges at the forest edge, fishers' huts by the water, waystations on the long roads, a peddler's cart,
// ruined watchtowers and abandoned farms with something left behind, wayside shrines where a prayer earns a
// blessing, and seven ancient standing stones that each give something for good. Treasure maps lead to
// chests buried out in the country.
import * as THREE from 'three';
import { Geo } from '../core/Geo.js';
import { RNG } from '../core/math.js';
import { G, HALF, SCALE } from './World.js';
import { FIRST, LAST } from '../build/Towns.js';
import { SHRINES, STONES, PLACES_LORE } from './Lore.js';

const TYPES = {
  hermit: { n: 1, icon: '⌂', road: true, house: 2, job: 'hermit', shop: 'hermit', names: ['Old Brannoc'], title: (r) => `${r}'s Crossroads Shack` },
  hunter: { n: 3, icon: '⌂', road: true, forest: true, house: 2, job: 'hunter', shop: 'hunter', names: ['Bryn Ashwood', 'Hilde Stagsworth', 'Corran Blackfen'], title: (r) => `${r.split(' ')[0]}'s Hunting Lodge` },
  fisher: { n: 2, icon: '⌂', road: true, water: true, house: 2, job: 'fisher', shop: 'fisher', names: ['Old Tam', 'Wenna Reed'], title: (r) => `${r}'s Fishing Hut` },
  waystation: { n: 2, icon: '⌂', road: true, house: 3, job: 'innkeeper', shop: 'waystation', names: ['Bertil Haystack', 'Agathe Cole'], title: (r, k) => INNS[k % INNS.length] },
  peddler: { n: 2, icon: '⚑', road: true, job: 'peddler', shop: 'peddler', names: ['Pell the Peddler', 'Marigold Thrupp'], title: (r) => `${r.split(' ')[0]}'s Wagon` },
  ruin: { n: 3, icon: '▲', road: true, far: 30, title: (r, k) => ['Old Watchtower', 'The Broken Tower', 'Greyfell Watch', 'The Lonely Tower', 'Crowsfoot Ruin'][k % 5] },
  farmstead: { n: 2, icon: '⌂', road: true, house: 2, title: (r, k) => ['The Empty Farm', 'Hollins Farm'][k] },
  shrine: { n: 5, icon: '✚', road: true, near: 9 },
  stone: { n: 7, icon: '◈', wild: true },
};
// a second wave, placed after the first so older saves keep everything where it was
const MORE = {
  farm: { icon: '⌂', road: true, house: 2, job: 'farmer', shop: 'farm', pair: true, clear: 26, title: (r) => `${r.split(' ')[1]} Farm` },
  brewery: { icon: '⌂', road: true, house: 3, job: 'brewer', shop: 'brewery', clear: 16, title: (r, k) => ['Barleycorn Brewery', 'The Hop and Kettle', 'Old Ironbarrel Brewhouse', 'Thistledown Brewery'][k % 4] },
  spa: { icon: '♨', road: true, house: 2, job: 'bathkeeper', shop: 'spa', clear: 20, title: (r, k) => ['Steamwell Springs', 'The Hot Pools', 'Mossbath Springs'][k % 3] },
  windmill: { icon: '✣', road: true, job: 'miller', shop: 'mill', clear: 20, title: (r) => `${r.split(' ')[1]}'s Mill` },
  lumber: { icon: '⚒', road: true, forest: true, job: 'woodcutter', shop: 'lumber', pair: true, clear: 16, title: (r, k) => ['Ashfall Lumber Camp', 'Oakcut Camp', 'Greenwood Sawpit', 'Fellwater Camp'][k % 4] },
};
const EXTRA = { farm: 14, brewery: 3, spa: 3, windmill: 4, lumber: 3, waystation: 4, hunter: 2, fisher: 2, peddler: 1, ruin: 2, shrine: 4 };
const INNS = ['The Rusty Lantern', 'The Weary Ox', 'The Crossed Keys', 'The Wandering Goose', 'The Green Man', 'The Last Lamp'];
const hash = (s) => { let h = 11; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

export class Places {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.residents = [];
    this.state = {};
    this.place();
    this.game.nature.chunks?.clear?.();
    this.game.nature.dirty = true;
  }

  place() {
    const g = this.game, w = g.world;
    const firstCamps = g.bandits.camps.slice(0, 14);
    this.pass(Object.entries(TYPES).map(([type, T]) => [type, T, 0, T.n]), new RNG(w.seed * 17 + 3), firstCamps);
    const more = Object.entries(EXTRA).map(([type, n]) => { const T = TYPES[type] || MORE[type]; return [type, T, T.n || 0, n]; });
    this.pass(more, new RNG(w.seed * 23 + 101), g.bandits.camps);
  }

  // where a castaway comes ashore: the nearest beach below the capital, and Maud's cottage on the way up.
  // Placed after everything else (and without the random stream) so nothing older moves.
  shore() {
    const g = this.game, w = g.world, cap = w.towns[0];
    let best = null;
    for (let a = 0; a < 72; a++) {
      const ang = a / 72 * Math.PI * 2, dx = Math.cos(ang), dz = Math.sin(ang);
      for (let r = 120; r < 1900; r += 10) {
        const x = cap.x + dx * r, z = cap.z + dz * r;
        if (w.height(x, z) >= 0.15) continue;
        // the first water this way: step back up onto the sand
        let br = r - 6;
        while (br > 100 && w.height(cap.x + dx * br, cap.z + dz * br) < 0.5) br -= 3;
        if (br > 260 && (!best || br < best.r)) best = { r: br, x: cap.x + dx * br, z: cap.z + dz * br, dx, dz };
        break;
      }
    }
    if (!best) best = { r: 320, x: cap.x + 320, z: cap.z, dx: 1, dz: 0 };
    const yaw = Math.atan2(best.dx, best.dz); // facing back toward the town
    this.beach = { x: best.x, z: best.z, yaw };
    (w.clearings = w.clearings || []).push({ x: best.x, z: best.z, r: 10 });
    // the cottage: a little way up from the beach, beside the way to town
    let spot = null;
    for (const along of [40, 50, 30, 60, 75, 90]) for (const side of [14, -14, 18, -18, 22, -22]) {
      if (spot) break;
      const x = best.x - best.dx * along - best.dz * side, z = best.z - best.dz * along + best.dx * side;
      const h = w.height(x, z);
      if (h > 1 && w.slope(x, z) < 0.25 && !this.list.some((p) => Math.hypot(p.x - x, p.z - z) < 40)) spot = { x, z, h, toRoad: [best.dz * side, -best.dx * side] };
    }
    if (!spot) return;
    const T = { icon: '⌂', house: 2, job: 'netmender', clear: 13 };
    const pl = { id: 'cottage0', type: 'cottage', k: 0, icon: '⌂', x: spot.x, z: spot.z, y: spot.h, toRoad: spot.toRoad, resident: 'Old Maud', props: [], name: 'Maud\'s Cottage' };
    this.list.push(pl);
    this.build(pl, T);
    this.furnish(pl);
    if (pl.npc) { pl.npc.female = true; pl.npc.age = 'old'; pl.npc.maud = true; pl.npc.lore = 'Maud has lived in this cottage by the shore all her life; her husband Alfred was a fisherman, gone these ten years. She is kind, chatty and fussy.'; }
    this.maud = pl.npc;
    (w.clearings = w.clearings || []).push({ x: pl.house.center.x, z: pl.house.center.z, r: 13 });
    this.game.nature.chunks?.clear?.();
    this.game.nature.dirty = true;
  }

  // bee farms: a later addition, placed after everything else so older valleys keep their shape
  apiaries() {
    const g = this.game, w = g.world, rng = new RNG(w.seed * 41 + 7);
    const T = { icon: '⌂', road: true, house: 2, job: 'beekeeper', shop: 'apiary', clear: 18, title: (r, k) => ['Goldendrop Apiary', 'The Humming Hives', 'Clover Hill Bees'][k % 3] };
    const names = ['Hattie Combe', 'Alder Skep', 'Una Wax'];
    for (let k = 0; k < 3; k++) {
      let spot = null;
      for (let tries = 0; tries < 1500 && !spot; tries++) {
        const r = w.roads[rng.int(0, w.roads.length - 1)];
        const i = Math.floor(r.pts.length * rng.float(0.2, 0.8));
        const p = r.pts[i], q = r.pts[Math.min(r.pts.length - 1, i + 1)];
        const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, side = rng.next() < 0.5 ? 1 : -1, off = rng.float(18, 24);
        const x = p.x - dz / l * side * off, z = p.z + dx / l * side * off;
        const rd = w.roadInfo(x, z);
        if (rd && rd.d < 14) continue;
        const h = w.height(x, z);
        if (h < 3 || w.slope(x, z) > 0.2) continue;
        if (w.nearestTown(x, z).d < 260 * SCALE) continue;
        if (this.list.some((pl) => Math.hypot(pl.x - x, pl.z - z) < 160 * SCALE) || g.dungeons.list.some((d) => Math.hypot(d.x - x, d.z - z) < 150) || g.bandits.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 300 * SCALE)) continue;
        spot = { x, z, h, toRoad: [p.x - x, p.z - z] };
      }
      if (!spot) continue;
      const pl = { id: `apiary${k}`, type: 'apiary', k, icon: T.icon, x: spot.x, z: spot.z, y: spot.h, toRoad: spot.toRoad, resident: names[k], props: [] };
      pl.name = T.title(pl.resident, k);
      this.list.push(pl);
      this.build(pl, T);
      this.furnish(pl);
      if (pl.npc) pl.npc.lore = 'Beekeepers say you must tell the bees everything: births, deaths, weddings. Bees that aren\'t told leave.';
      (w.clearings = w.clearings || []).push({ x: pl.house.center.x, z: pl.house.center.z, r: T.clear });
    }
    this.game.nature.chunks?.clear?.();
    this.game.nature.dirty = true;
  }

  pass(list, rng, camps) {
    const g = this.game, w = g.world;
    const roads = w.roads;
    const avoid = (x, z, r) => this.list.some((p) => Math.hypot(p.x - x, p.z - z) < r)
      || g.dungeons.list.some((d) => Math.hypot(d.x - x, d.z - z) < 150)
      || camps.some((c) => Math.hypot(c.x - x, c.z - z) < 300 * SCALE);
    for (const [type, T, k0, n] of list) {
      for (let k = k0; k < k0 + n; k++) {
        let spot = null;
        for (let tries = 0; tries < 1500 && !spot; tries++) {
          let x, z, toRoad = null;
          if (T.wild) {
            x = rng.float(-(SCALE === 1 ? 3500 : HALF * 0.85), SCALE === 1 ? 3500 : HALF * 0.85); z = rng.float(-(SCALE === 1 ? 3500 : HALF * 0.85), SCALE === 1 ? 3500 : HALF * 0.85);
            const rd = w.roadInfo(x, z);
            if (rd && rd.d < 80) continue;
          } else {
            const r = roads[rng.int(0, roads.length - 1)];
            const i = Math.floor(r.pts.length * rng.float(0.2, 0.8));
            const p = r.pts[i], q = r.pts[Math.min(r.pts.length - 1, i + 1)];
            const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
            const side = rng.next() < 0.5 ? 1 : -1, off = T.near || T.far || rng.float(18, 24);
            x = p.x - dz / l * side * off; z = p.z + dx / l * side * off;
            toRoad = [p.x - x, p.z - z];
            const rd = w.roadInfo(x, z);
            if (rd && rd.d < (T.near ? 6 : 14)) continue;
          }
          const h = w.height(x, z);
          if (h < 3 || w.slope(x, z) > (T.house || type === 'farm' ? 0.22 : 0.4)) continue;
          if (w.nearestTown(x, z).d < (T.wild ? 450 : type === 'farm' ? 220 : 320) * SCALE) continue;
          if (T.forest && w.forestMask(x, z) < 0.3) continue;
          if (T.water && !this.nearWater(x, z)) continue;
          if (avoid(x, z, (T.wild ? 600 : type === 'farm' ? 160 : 220) * SCALE)) continue;
          spot = { x, z, h, toRoad };
        }
        if (!spot) continue;
        const id = `${type}${k}`;
        const nr = new RNG(hash(id) + 77);
        const gen = () => `${FIRST[nr.int(0, FIRST.length - 1)]} ${LAST[nr.int(0, LAST.length - 1)]}`;
        const resident = T.job || T.names ? (T.names?.[k] || gen()) : null;
        const pl = { id, type, k, icon: T.icon, x: spot.x, z: spot.z, y: spot.h, toRoad: spot.toRoad, resident, partner: T.pair ? gen() : null, props: [] };
        pl.name = type === 'shrine' ? SHRINES[k % SHRINES.length].name : type === 'stone' ? `Standing stone: ${STONES[k].sign}` : T.title(resident, k);
        this.list.push(pl);
        this.build(pl, T);
        this.furnish(pl);
        // keep the trees off it
        const cx = pl.house ? pl.house.center.x : pl.x, cz = pl.house ? pl.house.center.z : pl.z;
        (w.clearings = w.clearings || []).push({ x: cx, z: cz, r: T.clear || (pl.type === 'stone' ? 11 : pl.type === 'waystation' ? 16 : 13) });
      }
    }
  }

  // the loose things in a place: laid out when it's built, and again after a load if they're missing
  furnish(pl) {
    const P = this.game.props;
    for (const [type, x, y, z, rot, data] of pl.props) {
      const p = P.spawn(type, x, y, z, rot, { rest: true, town: pl.town });
      if (p && data) p.data = JSON.parse(JSON.stringify(data));
    }
  }

  furnishMissing() {
    const P = this.game.props.list;
    for (const pl of this.list) {
      if (!pl.props.length) continue;
      const [t0, x0, , z0] = pl.props.find((q) => ['bed', 'chest', 'campfire', 'counter', 'keg', 'log', 'crate', 'barrel'].includes(q[0])) || pl.props[0];
      if (!P.some((p) => p.type === t0 && Math.hypot(p.x - x0, p.z - z0) < 2)) this.furnish(pl);
    }
  }

  // the farms' and the mills' fields
  ensureFields() {
    const g = this.game, now = g.now();
    for (const pl of this.list) for (const f of pl.fields || []) g.farming.addField(f, f.crop, now);
  }

  nearWater(x, z) {
    const w = this.game.world;
    for (let a = 0; a < 6.28; a += 0.5) if (w.height(x + Math.cos(a) * 45, z + Math.sin(a) * 45) < 0) return true;
    return false;
  }

  // ---------- building them ----------
  build(pl, T) {
    const g = this.game, w = g.world, P = g.props;
    const near = w.nearestTown(pl.x, pl.z).town;
    pl.town = near?.id;
    const rng = new RNG(hash(pl.id));
    const geo = new Geo(hash(pl.id) + 1);
    const mesh = () => { const m = new THREE.Mesh(geo.build(), g.mat); m.castShadow = true; m.receiveShadow = true; g.scene.add(m); pl.mesh = m; };
    const put = (type, x, z, rot = 0, y, data) => { pl.props.push([type, x, y ?? P.surfaceAt(x, z, 0.3, w.height(x, z) + 4) + 0.02, z, rot, data || null]); };
    if (T.house) {
      // a small house from the same pieces as the towns, its front to the road
      const [tx, tz] = pl.toRoad;
      let u, v, s;
      if (Math.abs(tx) > Math.abs(tz)) { v = [1, 0]; s = -Math.sign(tx); u = [0, 1]; } else { v = [0, 1]; s = -Math.sign(tz); u = [1, 0]; }
      const ox = Math.round(pl.x / G) * G, oz = Math.round(pl.z / G) * G;
      let y0 = -Infinity;
      for (const a of [0, T.house * G]) for (const b of [0, 2 * G]) { const x = ox + u[0] * a + v[0] * s * b, z = oz + u[1] * a + v[1] * s * b; y0 = Math.max(y0, w.height(x, z)); }
      const h = g.towns.house({ id: pl.id, x: ox, z: oz }, null, { u, v, s, A: 0, w: T.house, floors: 1, kind: 'home', y0, id: pl.id, roofStyle: 'timber', off: 0 });
      h.wild = true;
      pl.house = h;
      pl.y = h.y;
      const W = T.house * G, yF = h.y;
      const face = (d) => Math.atan2(d[0], d[1]);
      const toEnd = face(u), toFront = face([-h.inward[0], -h.inward[1]]);
      const H = (a, b) => h.H(a, b);
      const at = (type, a, b, rot, y = yF, data) => { const p = H(a, b); return put(type, p.x, p.z, rot, y, data); };
      if (pl.type !== 'waystation' && pl.type !== 'brewery') {
        at('bed', W - 1.0, 4.6, toFront); at('table', 3.2, 2.6, toEnd); at('chair', 2.3, 2.6, toEnd); at('stove', 0.75, 4.9, toEnd);
        at('chest', W - 0.5, 1.2, toEnd, yF, { items: this.chestFor(pl.type, rng) });
        at('shelf', W - 0.25, 3.0, toEnd);
      }
      if (pl.type === 'apiary') {
        // a row of straw skeps on stands along the side of the house, and a honey table out front
        for (let k = 0; k < 6; k++) {
          const p = H(W + 2.2 + (k % 3) * 1.7, 0.6 + Math.floor(k / 3) * 2.4), py = w.height(p.x, p.z);
          geo.box(0.9, 0.5, 0.6, { x: p.x, y: py + 0.25, z: p.z, color: [0.42, 0.3, 0.18] });
          geo.cone(0.42, 0.75, 9, { x: p.x, y: py + 0.85, z: p.z, color: [0.82, 0.7, 0.38] });
          for (const yy of [0.62, 0.82, 1.0]) geo.cyl(0.42 - (yy - 0.5) * 0.45, 0.42 - (yy - 0.5) * 0.45, 0.04, 9, { x: p.x, y: py + yy, z: p.z, color: [0.65, 0.52, 0.28] });
          geo.box(0.1, 0.06, 0.02, { x: p.x, y: py + 0.62, z: p.z - 0.4, color: [0.1, 0.08, 0.06] });
        }
        mesh();
        const o = H(W / 2, -2.0); put('table', o.x, o.z, toEnd); put('honey_jar', o.x - 0.3, o.z, 0, w.height(o.x, o.z) + 0.78); put('honeycomb', o.x + 0.3, o.z, 0, w.height(o.x, o.z) + 0.78);
      }
      if (pl.type === 'brewery') {
        at('counter', 4.5, 1.6, toFront); at('bed', W - 0.9, 5.0, toFront);
        for (let k = 0; k < 4; k++) at('keg', 1.0 + k * 1.6, 4.9, toEnd);
        for (let k = 0; k < 3; k++) at('barrel', 0.5, 1.0 + k * 0.7, toEnd);
        at('crate', W - 0.6, 1.0, toEnd); at('ale', 4.0, 1.6, toEnd, yF + 1.01); at('mug', 4.8, 1.6, toEnd, yF + 1.01);
        const o = H(W / 2, -2.2); put('barrel', o.x - 1, o.z, 0); put('barrel', o.x + 1, o.z, 0.5);
      }
      if (pl.type === 'farm') {
        const o = H(W / 2, -3); put('haybale', o.x - 2, o.z, 0.3); put('haybale', o.x - 2.6, o.z + 1, 1.1); put('barrel', o.x + 2.5, o.z, 0); put('bucket', o.x + 3.2, o.z + 0.4, 0);
        // two fields beside the house, and a pen behind
        const vv = h.inward;
        pl.fields = [
          { ...H(-6.5, 3), w: 5, d: 4, u, v: vv, crop: ['wheat', 'carrot', 'potato'][pl.k % 3] },
          { ...H(W + 6.5, 3), w: 5, d: 4, u, v: vv, crop: ['carrot', 'potato', 'wheat'][pl.k % 3] },
        ];
        const pc = H(W / 2, 2 * G + 7);
        pl.pen = { x: pc.x, z: pc.z, r: 4.5, list: [], kinds: [['cow', 'cow', 'sheep'], ['sheep', 'sheep', 'pig'], ['pig', 'cow', 'sheep']][pl.k % 3] };
        for (let k = 0; k < 16; k++) {
          if (k === 4) continue; // the gate
          const a = k / 16 * Math.PI * 2, fx = pc.x + Math.cos(a) * 6, fz = pc.z + Math.sin(a) * 6, fy = w.height(fx, fz);
          geo.box(0.12, 1.1, 0.12, { x: fx, y: fy + 0.55, z: fz, color: [0.42, 0.3, 0.18] });
          const b = (k + 0.5) / 16 * Math.PI * 2, bx = pc.x + Math.cos(b) * 5.93, bz = pc.z + Math.sin(b) * 5.93, by = w.height(bx, bz);
          for (const yy of [0.45, 0.9]) geo.box(2.4, 0.08, 0.06, { x: bx, y: by + yy, z: bz, ry: -b + Math.PI / 2, color: [0.5, 0.36, 0.22] });
          g.collision.addBox(bx, bz, 1.2, 0.1, -b + Math.PI / 2, by - 1, by + 1.1, 'place');
        }
        mesh();
      }
      if (pl.type === 'spa') {
        // a steaming pool in a stone rim beside the bathhouse
        const pc = H(W + 5.5, 2.5), py = w.height(pc.x, pc.z);
        pl.pool = { x: pc.x, z: pc.z, y: py };
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; geo.dodec(0.55, { x: pc.x + Math.cos(a) * 3.3, y: py + 0.15, z: pc.z + Math.sin(a) * 2.7, sy: 0.6, color: [0.55, 0.53, 0.5] }); }
        mesh();
        const water = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.1, 18), new THREE.MeshLambertMaterial({ color: 0x7fc4c8, transparent: true, opacity: 0.85 }));
        water.scale.z = 0.82; water.position.set(pc.x, py + 0.12, pc.z); g.scene.add(water);
        pl.steam = [];
        const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });
        for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 5), sm); m.userData.ph = k / 7; g.scene.add(m); pl.steam.push(m); }
        at('bench', W + 2, 0.5, toEnd); at('clay_jar', 1.0, 1.0, toEnd); at('candle', 3.2, 2.6, toEnd, yF + 0.8);
      }
      if (pl.type === 'hermit') { at('alchemy_table', 1.2, 2.0, toEnd); at('book_kindling', 3.2, 2.4, toEnd, yF + 0.8); at('candle', 3.4, 2.8, toEnd); at('clay_jar', 0.5, 1.0, toEnd); }
      if (pl.type === 'hunter') { const o = H(W / 2, -2.5); put('tanning_rack', o.x, o.z, toEnd); put('hide', o.x + 1.4, o.z, 0); put('campfire', o.x - 2, o.z + 0.5, 0); }
      if (pl.type === 'fisher') { const o = H(W / 2, -2.3); put('barrel', o.x, o.z, 0); put('raw_fish', o.x + 0.9, o.z, 0); put('fishing_rod', o.x - 1, o.z, 1); }
      if (pl.type === 'waystation') {
        at('counter', 2.0, 4.2, toFront); at('barrel', 0.5, 5.3, toEnd); at('barrel', 1.2, 5.4, toEnd); at('stove', 0.7, 3.2, toEnd);
        for (const [a, b] of [[5.6, 1.6], [7.6, 3.8]]) { at('table', a, b, toEnd); at('bench', a, b - 0.8, toFront); at('bench', a, b + 0.8, toFront + Math.PI); }
        at('bed', W - 0.9, 5.0, toFront); at('mug', 5.4, 1.6, toEnd, yF + 0.78); at('bread', 7.6, 3.8, toEnd, yF + 0.78);
        h.seats = [{ ...H(5.6, 0.8), y: yF + 0.45, faceIn: h.inward }, { ...H(7.6, 3.0), y: yF + 0.45, faceIn: h.inward }];
      }
      if (pl.type === 'farmstead') { at('broom', W - 0.3, 5.4, toEnd); at('book_farmyear', 3.2, 2.6, toEnd, yF + 0.8); const o = H(W / 2, -3); put('haybale', o.x, o.z, 0.3); }
      const inPt = (a, b, pose, faceDir, act) => ({ ...H(a, b), y: yF, pose, face: faceDir, act });
      // residents
      if (pl.resident) {
        const out = H(W / 2 + 0.8, -1.6);
        const bed = { ...H(W - 1.0, 4.6), y: yF + 0.05, pose: 'sleep', face: toFront + Math.PI };
        const fieldPt = (f, sx) => ({ x: f.x + f.u[0] * sx, z: f.z + f.u[1] * sx, pose: 'work', act: 'hoe', face: Math.atan2(f.v[0], f.v[1]) });
        let spots;
        if (pl.type === 'waystation') spots = [inPt(2.0, 4.95, 'shop', face([-h.inward[0], -h.inward[1]]))];
        else if (pl.type === 'brewery') spots = [inPt(4.5, 2.4, 'shop', toFront), inPt(2.6, 4.2, 'chore', face(h.inward)), inPt(4.5, 2.4, 'shop', toFront)];
        else if (pl.type === 'spa') spots = [{ ...H(W + 2.6, 0.2), pose: 'stand', face: face(u) }, inPt(1.0, 4.1, 'chore', face(h.inward))];
        else if (pl.type === 'farm') spots = [fieldPt(pl.fields[0], -2), fieldPt(pl.fields[0], 2), inPt(1.0, 4.1, 'chore', face(h.inward)), fieldPt(pl.fields[1], 0)];
        else spots = [{ ...out, pose: pl.type === 'hunter' ? 'chore' : 'stand', face: toFront }, inPt(1.0, 4.1, 'chore', face(h.inward)), inPt(2.3, 2.6, 'sit', face(u))];
        this.addResident(pl, T, spots, bed);
        if (pl.partner && pl.type === 'farm') {
          const pen = pl.pen;
          this.addResident(pl, T, [{ x: pen.x + 6.8, z: pen.z, pose: 'stand', face: -Math.PI / 2 }, inPt(2.6, 4.1, 'chore', face(h.inward)), fieldPt(pl.fields[1], 2), { ...out, pose: 'stand', face: toFront }], { ...H(W - 1.0, 4.6), y: yF + 0.05, pose: 'sleep', face: toFront + Math.PI }, false, pl.partner);
        }
      }
      return;
    }
    if (pl.type === 'windmill') {
      // a stone tower mill, sails turning in the wind, a field of wheat beside it
      const y = pl.y, [tx, tz] = pl.toRoad, fl = Math.hypot(tx, tz) || 1, fx = tx / fl, fz = tz / fl;
      geo.cyl(2.0, 2.5, 8, 10, { x: pl.x, y: y + 4, z: pl.z, color: [0.82, 0.8, 0.74] });
      geo.cone(2.4, 2.6, 10, { x: pl.x, y: y + 9.3, z: pl.z, color: [0.45, 0.3, 0.2] });
      geo.box(1.1, 2.0, 0.2, { x: pl.x + fx * 2.35, y: y + 1, z: pl.z + fz * 2.35, ry: Math.atan2(fx, fz), color: [0.4, 0.28, 0.17] });
      for (const hy of [3.4, 5.8]) geo.box(0.7, 0.7, 0.2, { x: pl.x + fx * 2.2, y: y + hy, z: pl.z + fz * 2.2, ry: Math.atan2(fx, fz), color: [0.15, 0.13, 0.12] });
      mesh();
      g.collision.addCircle(pl.x, pl.z, 2.5, y - 1, y + 9, 'place');
      const sg = new Geo(hash(pl.id) + 3);
      sg.cyl(0.3, 0.3, 0.5, 8, { rx: Math.PI / 2, color: [0.35, 0.25, 0.15] });
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        sg.box(0.18, 5.2, 0.12, { x: Math.sin(a) * 2.7, y: Math.cos(a) * 2.7, rz: -a, color: [0.45, 0.33, 0.2] });
        sg.box(1.2, 4.2, 0.05, { x: Math.sin(a) * 3.0 + Math.cos(a) * 0.65, y: Math.cos(a) * 3.0 - Math.sin(a) * 0.65, rz: -a, color: [0.92, 0.9, 0.84] });
      }
      const sails = new THREE.Mesh(sg.build(), g.mat);
      sails.position.set(pl.x + fx * 2.6, y + 7.4, pl.z + fz * 2.6);
      sails.rotation.y = Math.atan2(fx, fz);
      g.scene.add(sails);
      pl.sails = sails;
      const sx = -fz, sz = fx; // to the side
      const fv = Math.abs(fx) > Math.abs(fz) ? [Math.sign(fx), 0] : [0, Math.sign(fz)], fu = [Math.abs(fv[1]), Math.abs(fv[0])];
      pl.fields = [{ x: pl.x + sx * 13, z: pl.z + sz * 13, w: 5, d: 5, u: fu, v: fv, crop: 'wheat' }];
      put('haybale', pl.x + fx * 4 + sx * 2, pl.z + fz * 4 + sz * 2, 0.4); put('crate', pl.x + fx * 3.5 - sx * 2.2, pl.z + fz * 3.5 - sz * 2.2, 0.2); put('flour', pl.x + fx * 3.5 - sx * 2.2, pl.z + fz * 3.5 - sz * 2.2, 0, y + 0.62);
      this.addResident(pl, T, [{ x: pl.x + fx * 3.4, z: pl.z + fz * 3.4, pose: 'stand', face: Math.atan2(fx, fz) }, { x: pl.fields[0].x, z: pl.fields[0].z, pose: 'work', act: 'hoe', face: 0 }], { x: pl.x, z: pl.z + 0.1, pose: 'stand' });
      return;
    }
    if (pl.type === 'lumber') {
      // tents, a fire, stacks of logs and two woodcutters at work
      const y = pl.y;
      const B = g.building;
      for (let t = 0; t < 2; t++) { const a = t * 2.4 + 0.6, tx = pl.x + Math.cos(a) * 6, tz = pl.z + Math.sin(a) * 6; B.add({ type: 'tent', decor: true, x: tx, z: tz, y: w.height(tx, tz), rot: -a + Math.PI / 2, i: Math.floor(tx / G), j: Math.floor(tz / G) }, { owner: pl.id, town: pl.id, quiet: true }); }
      put('campfire', pl.x, pl.z, 0);
      put('workbench', pl.x + 3.5, pl.z - 2.5, 0.8);
      for (let k = 0; k < 6; k++) put('log', pl.x - 4 + (k % 3) * 0.1, pl.z + 3 + (k % 3) * 0.55, Math.PI / 2, y + 0.2 + Math.floor(k / 3) * 0.45);
      for (let k = 0; k < 4; k++) put('firewood', pl.x - 1.5 + k * 0.3, pl.z + 4.2, k);
      for (const [sx, sz] of [[5, 4], [-6, -3]]) { geo.cyl(0.4, 0.5, 0.5, 8, { x: pl.x + sx, y: w.height(pl.x + sx, pl.z + sz) + 0.25, z: pl.z + sz, color: [0.45, 0.32, 0.2] }); }
      mesh();
      const chop = (sx, sz) => ({ x: pl.x + sx, z: pl.z + sz + 1.1, pose: 'work', act: 'chop', face: Math.PI });
      this.addResident(pl, T, [chop(5, 4), { x: pl.x + 1.5, z: pl.z + 1, pose: 'sitGround', face: -2 }, chop(5, 4)], { x: pl.x + Math.cos(0.6) * 6, z: pl.z + Math.sin(0.6) * 6, pose: 'sitGround' }, true);
      this.addResident(pl, T, [chop(-6, -3), chop(-6, -3), { x: pl.x - 1.2, z: pl.z - 1, pose: 'sitGround', face: 1 }], { x: pl.x + Math.cos(3) * 6, z: pl.z + Math.sin(3) * 6, pose: 'sitGround' }, true, pl.partner);
      return;
    }
    if (pl.type === 'peddler') {
      // a covered wagon with a fire beside it
      const y = pl.y;
      geo.block(2.6, 0.6, 1.4, { x: pl.x, y: y + 0.6, z: pl.z, color: [0.48, 0.34, 0.2] });
      for (const sx of [-0.9, 0.9]) for (const sz of [-0.75, 0.75]) geo.cyl(0.45, 0.45, 0.1, 10, { x: pl.x + sx, y: y + 0.45, z: pl.z + sz, rx: Math.PI / 2, color: [0.35, 0.25, 0.15] });
      geo.cyl(0.75, 0.75, 2.6, 10, { x: pl.x, y: y + 1.25, z: pl.z, rz: Math.PI / 2, sy: 1, color: [0.88, 0.84, 0.72] });
      mesh();
      g.collision.addBox(pl.x, pl.z, 1.4, 0.9, 0, y, y + 2, 'place');
      put('campfire', pl.x + 3, pl.z + 1.5, 0);
      put('crate', pl.x - 2.2, pl.z + 1.2, 0.3);
      this.addResident(pl, T, [{ x: pl.x + 2.2, z: pl.z + 2.8, pose: 'stand', face: 0 }, { x: pl.x + 3.8, z: pl.z + 2.4, pose: 'sitGround', face: -1 }], { x: pl.x, z: pl.z + 1.6, pose: 'sitGround', face: 0 }, true);
      return;
    }
    if (pl.type === 'ruin') {
      // a broken stone tower: walls of uneven height round an empty floor
      const y = pl.y;
      const R = 3.2;
      for (let a = 0; a < 12; a++) {
        if (a === 2) continue; // the doorway
        const ang = a / 12 * Math.PI * 2, hgt = 1.2 + ((a * 7) % 5) * 0.9;
        const x = pl.x + Math.cos(ang) * R, z = pl.z + Math.sin(ang) * R;
        geo.box(1.8, hgt, 0.8, { x, y: y + hgt / 2 - 0.3, z, ry: -ang + Math.PI / 2, color: [0.5, 0.49, 0.46] });
        g.collision.addBox(x, z, 0.9, 0.4, -ang + Math.PI / 2, y - 1, y + hgt - 0.3, 'place');
      }
      for (let k = 0; k < 6; k++) geo.dodec(0.4 + (k % 3) * 0.15, { x: pl.x + Math.cos(k * 1.9) * 5, y: y + 0.1, z: pl.z + Math.sin(k * 1.9) * 5, color: [0.5, 0.49, 0.46] });
      mesh();
      put('chest', pl.x + 0.8, pl.z - 0.6, 1.2, undefined, { items: this.chestFor('ruin', rng) });
      put('bones', pl.x - 1, pl.z + 0.8, 0.5);
      put(['book_redhand', 'book_barrowfolk', 'book_longwinter'][pl.k % 3], pl.x - 0.4, pl.z - 1.2, 0.3);
      return;
    }
    if (pl.type === 'shrine') {
      const sh = SHRINES[pl.k % SHRINES.length], y = pl.y;
      geo.block(1.4, 0.4, 1.0, { x: pl.x, y, z: pl.z, color: [0.55, 0.54, 0.5] });
      if (sh.blessing === 'regen') { geo.cyl(0.18, 0.25, 1.1, 7, { x: pl.x, y: y + 0.95, z: pl.z, color: [0.6, 0.58, 0.54] }); geo.sphere(0.15, { x: pl.x, y: y + 1.6, z: pl.z, color: [0.6, 0.58, 0.54] }); geo.sphere(0.12, { x: pl.x, y: y + 1.25, z: pl.z - 0.2, color: [1, 0.55, 0.15] }); }
      else if (sh.blessing === 'swift') { for (let k = 0; k < 4; k++) geo.dodec(0.35 - k * 0.06, { x: pl.x, y: y + 0.55 + k * 0.38, z: pl.z, color: [0.55, 0.53, 0.5] }); geo.box(0.06, 1.6, 0.06, { x: pl.x + 0.4, y: y + 1.1, z: pl.z, rz: 0.15, color: [0.45, 0.33, 0.2] }); }
      else if (sh.blessing === 'strength') { geo.box(0.7, 0.35, 0.35, { x: pl.x, y: y + 0.6, z: pl.z, color: [0.15, 0.15, 0.17] }); geo.box(0.35, 0.25, 0.25, { x: pl.x, y: y + 0.45, z: pl.z, color: [0.15, 0.15, 0.17] }); }
      else if (sh.blessing === 'fortune') { geo.box(0.9, 0.6, 0.6, { x: pl.x, y: y + 0.7, z: pl.z, color: [0.52, 0.5, 0.47] }); geo.cyl(0.15, 0.12, 0.08, 8, { x: pl.x, y: y + 1.05, z: pl.z, color: [0.25, 0.25, 0.25] }); }
      else { for (const s of [-1, 1]) { geo.cyl(0.2, 0.28, 1.3, 7, { x: pl.x + s * 0.3, y: y + 1.05, z: pl.z, color: [0.48, 0.47, 0.45] }); geo.cone(0.22, 0.4, 7, { x: pl.x + s * 0.3, y: y + 1.9, z: pl.z, color: [0.45, 0.44, 0.42] }); } }
      for (let k = 0; k < 3; k++) geo.sphere(0.06, { x: pl.x - 0.5 + k * 0.5, y: y + 0.45, z: pl.z + 0.4, color: [0.9, 0.85, 0.5] });
      mesh();
      g.collision.addBox(pl.x, pl.z, 0.7, 0.5, 0, y - 1, y + 1.8, 'place');
      return;
    }
    if (pl.type === 'stone') {
      // a ring of grey stones round a tall carved one
      const y = pl.y;
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * Math.PI * 2, x = pl.x + Math.cos(a) * 6, z = pl.z + Math.sin(a) * 6;
        const hh = 1.4 + (k % 3) * 0.4, sy = w.height(x, z);
        geo.box(0.8, hh, 0.5, { x, y: sy + hh / 2 - 0.2, z, ry: -a, color: [0.55, 0.55, 0.52] });
        g.collision.addBox(x, z, 0.4, 0.25, -a, sy - 1, sy + hh, 'place');
      }
      geo.box(1.1, 3.4, 0.7, { x: pl.x, y: y + 1.5, z: pl.z, color: [0.5, 0.5, 0.48] });
      geo.box(0.5, 0.5, 0.05, { x: pl.x, y: y + 2.2, z: pl.z + 0.36, color: [0.75, 0.68, 0.45] });
      mesh();
      g.collision.addBox(pl.x, pl.z, 0.55, 0.35, 0, y - 1, y + 3.2, 'place');
    }
  }

  chestFor(type, rng) {
    const r = (a) => a[rng.int(0, a.length - 1)];
    const items = { coin_pouch: 1 };
    const pools = {
      hermit: ['herbs', 'lavender', 'sunpetal', 'candle', 'potion_heal', 'honeycomb'],
      hunter: ['hide', 'raw_meat', 'wolf_fang', 'leather', 'rope'],
      fisher: ['raw_fish', 'salt', 'rope', 'smoked_fish'],
      ruin: ['old_coins', 'potion_heal', 'iron_helm', 'treasure_map', 'gem', 'leather_armor', 'bone_dust'],
      farmstead: ['wheat_seeds', 'carrot_seeds', 'potato', 'treasure_map', 'necklace', 'old_coins'],
    }[type] || ['bread'];
    for (let k = 0; k < 3; k++) { const it = r(pools); items[it] = (items[it] || 0) + 1; }
    return items;
  }

  addResident(pl, T, spots, bed, sleepVisible = false, other = null) {
    const g = this.game, rng = new RNG(hash(pl.id) + (other ? 9 : 5));
    const name = other || pl.resident;
    const n = {
      id: other ? `wild_${pl.id}b` : `wild_${pl.id}`, name, female: ['Hilde', 'Wenna', 'Agathe', 'Marigold', 'Ada', 'Cora', 'Edda', 'Greta', 'Ida', 'Lena', 'Mabel', 'Rosa', 'Tilda', 'Vera', 'Yara', 'Bess', 'Dora', 'Fay', 'Hattie', 'Isolde', 'Kate', 'Maud', 'Nell', 'Peg', 'Sybil', 'Una', 'Wren', 'Agnes', 'Della'].some((f) => name.split(' ')[0] === f || name.includes(f + ' ')), job: T.job, town: pl.town, home: pl.house || null,
      wild: { spots, bed, seed: rng.int(0, 5), sleepVisible }, wildShop: T.shop, place: pl.id,
      traits: [['gruff', 'kind'], ['proud', 'chatty'], ['shy', 'wise'], ['cheerful', 'nosy']][rng.int(0, 3)],
      skin: rng.int(0, 4), shirt: rng.int(0, 7), hair: rng.int(0, 5), age: name.startsWith('Old') ? 'old' : 'adult', memory: [], disposition: 0,
      x: spots[0].x, z: spots[0].z, y: spots[0].y ?? g.world.height(spots[0].x, spots[0].z), lore: PLACES_LORE[pl.type] || '',
    };
    this.residents.push(n);
    pl.npc = n;
  }

  // ---------- coming and going ----------
  update(dt) {
    const g = this.game, pp = g.player.pos;
    // things that move every frame: mill sails, steam off the pools
    for (const pl of this.near150 || []) {
      if (pl.sails) pl.sails.rotateZ(dt * 0.6);
      if (pl.steam) for (const m of pl.steam) {
        const ph = (m.userData.ph + g.time * 0.08) % 1;
        m.position.set(pl.pool.x + Math.sin(ph * 9 + m.userData.ph * 20) * 1.6, pl.pool.y + 0.3 + ph * 3, pl.pool.z + Math.cos(ph * 7 + m.userData.ph * 13) * 1.3);
        m.scale.setScalar(0.5 + ph * 1.4);
      }
    }
    this.t = (this.t || 0) - dt;
    if (this.t > 0) return;
    this.near150 = this.list.filter((pl) => (pl.sails || pl.steam) && Math.hypot(pl.x - pp.x, pl.z - pp.z) < 250);
    // the farms' animals, while you're about
    for (const pl of this.list) {
      if (!pl.pen) continue;
      const d = Math.hypot(pl.pen.x - pp.x, pl.pen.z - pp.z);
      if (d < 200 && !pl.pen.live) {
        pl.pen.live = true;
        pl.pen.list = [];
        const st = this.state[pl.id] || (this.state[pl.id] = {});
        const n = Math.max(0, 3 - (st.lost || 0));
        for (let k = 0; k < n; k++) { const a = g.animals.make(pl.pen.kinds[k], pl.pen.x + (k - 1) * 1.8, pl.pen.z + (k % 2) * 1.5); a.pen = pl.pen; a.tame = pl; a.ownerTown = pl.town; a.place = pl.id; pl.pen.list.push(a); }
        const fr = pl.house.H(pl.house.w * 1.5, -4);
        for (let k = 0; k < 3; k++) { const c = g.animals.make('chicken', fr.x + k, fr.z - k * 0.5); c.pen = { x: fr.x, z: fr.z, r: 5, list: pl.pen.list }; c.tame = pl; c.ownerTown = pl.town; c.place = pl.id; pl.pen.list.push(c); }
      } else if (d > 300 && pl.pen.live) {
        for (const a of pl.pen.list) g.animals.remove(a);
        pl.pen.list = []; pl.pen.live = false;
      }
    }
    if (g.underground) return;
    this.t = 0.5;
    for (const n of this.residents) {
      const d = Math.hypot(n.x - pp.x, n.z - pp.z);
      if (d < 160 && !g.people.active.has(n)) { g.people.makeBody(n); g.people.active.add(n); n.wildK = null; }
      else if (d > 220 && g.people.active.has(n) && !n.hostile) { g.people.dropBody(n); g.people.active.delete(n); }
    }
    for (const pl of this.list) {
      const st = this.state[pl.id] || (this.state[pl.id] = {});
      if (!st.seen && Math.hypot(pl.x - pp.x, pl.z - pp.z) < (pl.type === 'stone' ? 45 : 35)) {
        st.seen = true;
        if (pl.type === 'stone') g.ui.toast('A ring of old standing stones. The tall one in the middle is carved.');
        else if (pl.type === 'shrine') g.ui.toast(`A wayside shrine: ${pl.name}.`);
        else { g.ui.toast(`${pl.name}.`); if (pl.resident) { g.hints.show('shack'); g.quests.release(); } }
      }
    }
  }

  near(pos) {
    for (const pl of this.list) {
      if (pl.pool && Math.hypot(pos.x - pl.pool.x, pos.z - pl.pool.z) < 4.2 && Math.abs(pos.y - pl.pool.y) < 3) return pl;
      if (pl.type !== 'shrine' && pl.type !== 'stone') continue;
      if (Math.hypot(pos.x - pl.x, pos.z - pl.z) < 2.6 && Math.abs(pos.y - pl.y) < 3) return pl;
    }
    return null;
  }

  // a prayer or a touch
  use(pl) {
    const g = this.game;
    const st = this.state[pl.id] || (this.state[pl.id] = {});
    if (pl.pool) {
      // a long soak: an hour passes, aches go, and you feel fresh for half a day
      const keeper = pl.npc && g.people.active.has(pl.npc) && !pl.npc.hidden;
      if (keeper) { if (g.gold < 6) { g.ui.toast('A soak costs 6 gold.'); return; } g.gold -= 6; g.audio.coins(); }
      const P = g.player;
      P.health = P.maxHealth; P.stamina = 100;
      g.sky.hour += 1; if (g.sky.hour >= 24) { g.sky.hour -= 24; }
      g.alchemy.bless('regen', g.sky.minutesPerDay * 30);
      g.alchemy.bless('stamina', g.sky.minutesPerDay * 30);
      g.audio.splash?.();
      g.ui.open({ id: 'spa', side: true, title: pl.name, body: () => '<div class="book"><p>You sink into the hot water up to your chin. Steam drifts over the stones; somewhere a bird is singing. An hour slips by.</p><p class="note">Fully rested. Wounds mend and breath comes easy for half a day.</p></div>', actions: {} });
      return;
    }
    if (pl.type === 'shrine') {
      const sh = SHRINES[pl.k % SHRINES.length];
      if (st.prayed === g.sky.day) { g.ui.toast('You have prayed here today.'); return; }
      st.prayed = g.sky.day; st.prayedEver = true;
      g.alchemy.bless(sh.blessing, g.sky.minutesPerDay * 60);
      g.audio.chime();
      g.skills.add('speech', 3);
      g.ui.open({ id: 'shrine', side: true, title: sh.name, body: () => `<div class="book"><p>${sh.text}</p><p class="note">${sh.effect}, for a day.</p></div>`, actions: {} });
      g.stats.prayers = (g.stats.prayers || 0) + 1;
      return;
    }
    if (pl.type === 'stone') {
      const S = STONES[pl.k];
      if (st.touched) { g.ui.toast(`The stone of ${S.sign} is quiet. You have its gift already.`); return; }
      st.touched = true;
      g.perks[S.gift] = (g.perks[S.gift] || 0) + 1;
      const all = this.list.filter((p) => p.type === 'stone').every((p) => this.state[p.id]?.touched);
      if (all) { for (const k of ['stamina', 'speed']) g.perks[k] = (g.perks[k] || 0) + 1; }
      g.recalcHealth();
      g.audio.chime();
      g.skills.add('athletics', 15);
      const found = this.list.filter((p) => p.type === 'stone' && this.state[p.id]?.touched).length;
      g.ui.open({ id: 'stone', side: true, title: `The stone of ${S.sign}`, body: () => `<div class="book"><p>${S.text}</p><p class="note">${found} of 7 stones touched.${all ? ' All seven! You feel the old stones settle in your bones: you tire more slowly and move more lightly.' : ''}</p></div>`, actions: {} });
    }
  }

  // ---------- treasure ----------
  readMap() {
    const g = this.game;
    if (!this.treasure) {
      const rng = new RNG(g.sky.day * 31 + (g.stats.maps || 0) * 7 + 1);
      const w = g.world;
      for (let k = 0; k < 500; k++) {
        const x = rng.float(-(SCALE === 1 ? 3400 : HALF * 0.83), SCALE === 1 ? 3400 : HALF * 0.83), z = rng.float(-(SCALE === 1 ? 3400 : HALF * 0.83), SCALE === 1 ? 3400 : HALF * 0.83), h = w.height(x, z);
        if (h < 4 || h > 180 || w.slope(x, z) > 0.4 || w.nearestTown(x, z).d < 300 * SCALE) continue;
        this.treasure = { x, z };
        break;
      }
    }
    const t = this.treasure;
    const pp = g.player.pos;
    const dirs = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    const dir = dirs[Math.round(((Math.atan2(t.z - pp.z, t.x - pp.x) + 6.283) % 6.283) / 0.785) % 8];
    const near = g.world.nearestTown(t.x, t.z).town;
    g.ui.open({ id: 'tmap', title: 'Treasure map', body: () => `<div class="book"><p>A rough sketch in brown ink: hills, a road, a tree, and an X. You work out roughly where it is: ${(Math.hypot(t.x - pp.x, t.z - pp.z) / 1000).toFixed(1)} km to the ${dir}, out past ${near?.name || 'the towns'}.</p><p class="note">The spot is marked on your map with a gold X. Dig there with a hoe.</p></div>`, actions: {} });
  }

  dig(pt) {
    const g = this.game, t = this.treasure;
    if (!t || Math.hypot(pt.x - t.x, pt.z - t.z) > 3.5) return false;
    this.treasure = null;
    g.inv.take('treasure_map', 1);
    g.stats.maps = (g.stats.maps || 0) + 1;
    const c = g.props.spawn('chest', pt.x, pt.y + 0.05, pt.z, Math.random() * 6, { rest: true });
    const r = (a) => a[Math.floor(Math.random() * a.length)];
    c.data = { items: { coin_pouch: 3 + Math.floor(Math.random() * 3), [r(['gem', 'amethyst'])]: 1, [r(['old_coins', 'necklace', 'silver_amulet', 'garnet_amulet'])]: 1, [r(['potion_fortune', 'potion_regen', 'potion_ironskin'])]: 1 } };
    g.audio.chime(); g.audio.coins();
    g.ui.toast('Your hoe strikes wood: a buried chest!');
    g.skills.add('farming', 10); g.skills.add('stealth', 10);
    return true;
  }

  marked(id) { return this.game.story?.reveals?.(id); }

  serialize() {
    return { state: this.state, treasure: this.treasure || null, npcs: Object.fromEntries(this.residents.map((n) => [n.id, [n.memory, n.disposition, n.anger || 0, n.fear || 0, n.trust || 0, n.dead ? 1 : 0, n.lastMet ?? null, n.talk ? { ...n.talk, prev: undefined } : null]])) };
  }

  load(s) {
    if (!s) return;
    this.state = s.state || {}; this.treasure = s.treasure || null;
    for (const n of this.residents) { const m = s.npcs?.[n.id]; if (m) { n.memory = m[0] || []; n.disposition = m[1] || 0; n.anger = m[2] || 0; n.fear = m[3] || 0; n.trust = m[4] || 0; n.dead = !!m[5]; if (n.dead) n.down = 1e9; if (m[6] !== null && m[6] !== undefined) n.lastMet = m[6]; if (m[7]) n.talk = m[7]; } }
  }
}
