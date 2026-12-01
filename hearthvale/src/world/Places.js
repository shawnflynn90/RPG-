// Life along the roads and out in the wilds, between the towns: a hermit's shack at the crossroads, hunters'
// lodges at the forest edge, fishers' huts by the water, waystations on the long roads, a peddler's cart,
// ruined watchtowers and abandoned farms with something left behind, wayside shrines where a prayer earns a
// blessing, and seven ancient standing stones that each give something for good. Treasure maps lead to
// chests buried out in the country.
import * as THREE from 'three';
import { Geo } from '../core/Geo.js';
import { RNG } from '../core/math.js';
import { G } from './World.js';
import { SHRINES, STONES, PLACES_LORE } from './Lore.js';

const TYPES = {
  hermit: { n: 1, icon: '⌂', road: true, house: 2, job: 'hermit', shop: 'hermit', names: ['Old Brannoc'], title: (r) => `${r}'s Crossroads Shack` },
  hunter: { n: 3, icon: '⌂', road: true, forest: true, house: 2, job: 'hunter', shop: 'hunter', names: ['Bryn Ashwood', 'Hilde Stagsworth', 'Corran Blackfen'], title: (r) => `${r.split(' ')[0]}'s Hunting Lodge` },
  fisher: { n: 2, icon: '⌂', road: true, water: true, house: 2, job: 'fisher', shop: 'fisher', names: ['Old Tam', 'Wenna Reed'], title: (r) => `${r}'s Fishing Hut` },
  waystation: { n: 2, icon: '⌂', road: true, house: 3, job: 'innkeeper', shop: 'waystation', names: ['Bertil Haystack', 'Agathe Cole'], title: (r, k) => ['The Rusty Lantern', 'The Weary Ox'][k] },
  peddler: { n: 2, icon: '⚑', road: true, job: 'peddler', shop: 'peddler', names: ['Pell the Peddler', 'Marigold Thrupp'], title: (r) => `${r.split(' ')[0]}'s Wagon` },
  ruin: { n: 3, icon: '▲', road: true, far: 30, title: (r, k) => ['Old Watchtower', 'The Broken Tower', 'Greyfell Watch'][k] },
  farmstead: { n: 2, icon: '⌂', road: true, house: 2, title: (r, k) => ['The Empty Farm', 'Hollins Farm'][k] },
  shrine: { n: 5, icon: '✚', road: true, near: 9 },
  stone: { n: 7, icon: '◈', wild: true },
};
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
    const rng = new RNG(w.seed * 17 + 3);
    const roads = w.roads;
    const avoid = (x, z, r) => this.list.some((p) => Math.hypot(p.x - x, p.z - z) < r)
      || g.dungeons.list.some((d) => Math.hypot(d.x - x, d.z - z) < 150)
      || g.bandits.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 300);
    for (const [type, T] of Object.entries(TYPES)) {
      for (let k = 0; k < T.n; k++) {
        let spot = null;
        for (let tries = 0; tries < 1500 && !spot; tries++) {
          let x, z, toRoad = null;
          if (T.wild) {
            x = rng.float(-3500, 3500); z = rng.float(-3500, 3500);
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
          if (h < 3 || w.slope(x, z) > (T.house ? 0.22 : 0.4)) continue;
          if (w.nearestTown(x, z).d < (T.wild ? 450 : 320)) continue;
          if (T.forest && w.forestMask(x, z) < 0.3) continue;
          if (T.water && !this.nearWater(x, z)) continue;
          if (avoid(x, z, T.wild ? 600 : 220)) continue;
          spot = { x, z, h, toRoad };
        }
        if (!spot) continue;
        const id = `${type}${k}`;
        const resident = T.names ? T.names[k % T.names.length] : null;
        const pl = { id, type, k, icon: T.icon, x: spot.x, z: spot.z, y: spot.h, toRoad: spot.toRoad, resident };
        pl.name = type === 'shrine' ? SHRINES[k % SHRINES.length].name : type === 'stone' ? `Standing stone: ${STONES[k].sign}` : T.title(resident, k);
        this.list.push(pl);
        this.build(pl, T);
        // keep the trees off it
        const cx = pl.house ? pl.house.center.x : pl.x, cz = pl.house ? pl.house.center.z : pl.z;
        (w.clearings = w.clearings || []).push({ x: cx, z: cz, r: pl.type === 'stone' ? 11 : pl.type === 'waystation' ? 16 : 13 });
      }
    }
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
    const put = (type, x, z, rot = 0, y) => P.spawn(type, x, y ?? P.surfaceAt(x, z, 0.3, w.height(x, z) + 4) + 0.02, z, rot, { rest: true, town: pl.town });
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
      const at = (type, a, b, rot, y = yF) => { const p = H(a, b); return put(type, p.x, p.z, rot, y); };
      if (pl.type !== 'waystation') {
        at('bed', W - 1.0, 4.6, toFront); at('table', 3.2, 2.6, toEnd); at('chair', 2.3, 2.6, toEnd); at('stove', 0.75, 4.9, toEnd);
        const ch = at('chest', W - 0.5, 1.2, toEnd);
        if (ch) ch.data = { items: this.chestFor(pl.type, rng) };
        at('shelf', W - 0.25, 3.0, toEnd);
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
      // residents
      if (pl.resident) {
        const inPt = (a, b, pose, faceDir) => ({ ...H(a, b), y: yF, pose, face: faceDir });
        const out = H(W / 2 + 0.8, -1.6);
        const spots = pl.type === 'waystation'
          ? [inPt(2.0, 4.95, 'shop', face([-h.inward[0], -h.inward[1]])), inPt(2.0, 4.95, 'shop', face([-h.inward[0], -h.inward[1]]))]
          : [{ ...out, pose: pl.type === 'hunter' ? 'chore' : 'stand', face: toFront }, inPt(1.0, 4.1, 'chore', face(h.inward)), inPt(2.3, 2.6, 'sit', face(u))];
        this.addResident(pl, T, spots, { ...H(W - 1.0, 4.6), y: yF + 0.05, pose: 'sleep', face: toFront + Math.PI });
      }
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
      const ch = put('chest', pl.x + 0.8, pl.z - 0.6, 1.2);
      if (ch) ch.data = { items: this.chestFor('ruin', rng) };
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

  addResident(pl, T, spots, bed, sleepVisible = false) {
    const g = this.game, rng = new RNG(hash(pl.id) + 5);
    const name = pl.resident;
    const n = {
      id: `wild_${pl.id}`, name, female: ['Hilde', 'Wenna', 'Agathe', 'Marigold'].some((f) => name.includes(f)), job: T.job, town: pl.town, home: pl.house || null,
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
    this.t = (this.t || 0) - dt;
    if (this.t > 0) return;
    this.t = 0.5;
    if (g.underground) return;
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
        else { g.ui.toast(`${pl.name}.`); if (pl.resident) g.hints.show('shack'); }
      }
    }
  }

  near(pos) {
    for (const pl of this.list) {
      if (pl.type !== 'shrine' && pl.type !== 'stone') continue;
      if (Math.hypot(pos.x - pl.x, pos.z - pl.z) < 2.6 && Math.abs(pos.y - pl.y) < 3) return pl;
    }
    return null;
  }

  // a prayer or a touch
  use(pl) {
    const g = this.game;
    const st = this.state[pl.id] || (this.state[pl.id] = {});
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
        const x = rng.float(-3400, 3400), z = rng.float(-3400, 3400), h = w.height(x, z);
        if (h < 4 || h > 180 || w.slope(x, z) > 0.4 || w.nearestTown(x, z).d < 300) continue;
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
    return { state: this.state, treasure: this.treasure || null, npcs: Object.fromEntries(this.residents.map((n) => [n.id, [n.memory, n.disposition, n.anger || 0, n.fear || 0, n.trust || 0]])) };
  }

  load(s) {
    if (!s) return;
    this.state = s.state || {}; this.treasure = s.treasure || null;
    for (const n of this.residents) { const m = s.npcs?.[n.id]; if (m) { n.memory = m[0]; n.disposition = m[1]; n.anger = m[2]; n.fear = m[3]; n.trust = m[4]; } }
  }
}
