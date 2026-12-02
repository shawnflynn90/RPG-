// People on the roads between the towns: merchants pushing handcarts of goods, pilgrims walking the shrines,
// guards on patrol in pairs, farmers taking produce to market, a minstrel with a song. They're spawned on
// the roads a little way off whenever you're out in the country, walk on toward the next town keeping to the
// right, nod as they pass, trade if they've anything to sell, and are as real as anyone else: they see what
// you do, they can be robbed or hurt, and they remember.
import * as THREE from 'three';
import { Geo } from '../core/Geo.js';
import { FIRST, LAST } from '../build/Towns.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const KINDS = [
  { kind: 'merchant', job: 'merchant', shop: 'peddler', weight: 3, cart: true, speed: 1.25, greet: ['Fine goods, fair prices!', 'Mind the cart!', 'Morning! Buying anything?'] },
  { kind: 'farmer', job: 'farmer', shop: 'farm', weight: 3, speed: 1.4, greet: ['Fair weather for it.', 'Off to market, I am.', 'Morning.'] },
  { kind: 'pilgrim', job: 'pilgrim', weight: 2, speed: 1.1, greet: ['Hearth keep you.', 'Blessings on your road.', 'The shrines are kind this year.'] },
  { kind: 'guard', job: 'guard', weight: 2, pair: true, speed: 1.5, greet: ['Keep to the road, traveller.', 'Seen any Red Hand about?', 'Safe travels.'] },
  { kind: 'minstrel', job: 'minstrel', weight: 1, speed: 1.2, greet: ['♪ Oh the Hearth burned bright in the hall of the king... ♪', '♪ Fair Wenna of Saltmarsh, her eyes like the sea... ♪', 'Spare a copper for a song?'] },
  { kind: 'courier', job: 'courier', weight: 1, speed: 2.2, greet: ['Can\'t stop! Letters for Brackenford!', 'Make way!', 'Urgent post!'] },
];
const TOTAL = KINDS.reduce((a, k) => a + k.weight, 0);

export class Travellers {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.t = 2;
    this.n = 0;
    this.cartGeo = (() => {
      const g = new Geo(901);
      g.block(1.3, 0.5, 0.85, { y: 0.45, color: [0.5, 0.36, 0.22] });
      for (const s of [-1, 1]) g.cyl(0.38, 0.38, 0.08, 10, { y: 0.38, x: -0.15, z: s * 0.5, rx: Math.PI / 2, color: [0.35, 0.25, 0.15] });
      for (const s of [-1, 1]) g.box(0.9, 0.06, 0.06, { x: 0.95, y: 0.75, z: s * 0.32, color: [0.45, 0.33, 0.2] });
      g.block(0.5, 0.25, 0.35, { x: -0.3, y: 0.95, color: [0.75, 0.68, 0.5] }); // sacks
      g.block(0.45, 0.35, 0.4, { x: 0.25, y: 0.95, z: 0.1, color: [0.55, 0.4, 0.25] }); // a crate
      g.sphere(0.12, { x: 0.25, y: 1.4, z: -0.25, color: [0.85, 0.2, 0.15] }); // apples
      return g.build();
    })();
  }

  wanted() {
    const g = this.game;
    if (g.underground) return 0;
    const night = g.sky.hour < 6 || g.sky.hour > 21;
    return night ? 1 : 7;
  }

  // a spot on a road some way off, out of the way of where you are looking
  spawnOne() {
    const g = this.game, w = g.world, pp = g.player.pos;
    const roads = w.roads;
    for (let tries = 0; tries < 30; tries++) {
      const r = roads[Math.floor(Math.random() * roads.length)];
      const i = Math.floor(Math.random() * r.pts.length);
      const p = r.pts[i];
      const d = Math.hypot(p.x - pp.x, p.z - pp.z);
      if (d < 110 || d > 280) continue;
      if (w.townAt(p.x, p.z, 30)) continue;
      // head along the road, toward the player's end more often than not so you meet them
      const ahead = r.pts[Math.min(r.pts.length - 1, i + 8)], behind = r.pts[Math.max(0, i - 8)];
      const dir = Math.hypot(ahead.x - pp.x, ahead.z - pp.z) < Math.hypot(behind.x - pp.x, behind.z - pp.z) || Math.random() < 0.3 ? 1 : -1;
      const roll = Math.random() * TOTAL;
      let acc = 0, K = KINDS[0];
      for (const k of KINDS) { acc += k.weight; if (roll < acc) { K = k; break; } }
      const town = w.nearestTown(p.x, p.z).town;
      const group = K.pair ? 2 : 1;
      for (let m = 0; m < group; m++) this.make(K, r, i - dir * m * 2, dir, town, m);
      return;
    }
  }

  make(K, road, idx, dir, town, m) {
    const g = this.game;
    idx = Math.max(0, Math.min(road.pts.length - 1, idx));
    const p = road.pts[idx];
    const female = K.kind !== 'guard' && Math.random() < 0.45;
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const n = {
      id: `trav${this.n++}`, name: K.kind === 'minstrel' ? `${name.split(' ')[0]} the minstrel` : name, female, job: K.job, town: town?.id, traits: [pick(['cheerful', 'gruff', 'chatty', 'shy', 'tired', 'curious']), pick(['kind', 'proud', 'nosy', 'witty'])],
      skin: Math.floor(Math.random() * 5), shirt: K.kind === 'pilgrim' ? 5 : Math.floor(Math.random() * 8), hair: Math.floor(Math.random() * 6), age: Math.random() < 0.15 ? 'old' : 'adult', memory: [], disposition: 0,
      x: p.x, z: p.z, y: g.world.height(p.x, p.z), face: 0,
      traveller: { road, idx, dir, speed: K.speed * (0.9 + Math.random() * 0.2) * (m ? 1 : 1), side: 1.4 + m * 0.9, kind: K.kind, greet: K.greet, greeted: false },
      wildShop: K.shop || null, pose: 'walk',
    };
    if (K.kind === 'pilgrim') n.look = { shirt: [0.78, 0.74, 0.66], pants: [0.6, 0.56, 0.5] };
    g.people.makeBody(n);
    g.people.active.add(n);
    if (K.cart) { n.cart = new THREE.Mesh(this.cartGeo, g.mat); n.cart.castShadow = true; g.scene.add(n.cart); }
    this.list.push(n);
    return n;
  }

  remove(n) {
    const g = this.game;
    g.people.dropBody(n);
    g.people.active.delete(n);
    if (n.cart) { g.scene.remove(n.cart); n.cart = null; }
    this.list.splice(this.list.indexOf(n), 1);
  }

  update(dt) {
    const g = this.game, pp = g.player.pos;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 3;
      for (const n of [...this.list]) {
        const d = Math.hypot(n.x - pp.x, n.z - pp.z);
        if ((d > 340 && !n.hostile && !n.pursue) || (n.traveller.done && d > 60)) this.remove(n);
      }
      const walking = this.list.filter((n) => !n.down && !n.dead).length;
      if (walking < this.wanted()) this.spawnOne();
    }
    for (const n of this.list) if (n.cart) {
      // the handcart goes ahead of whoever is pushing it
      const a = n.face;
      n.cart.position.set(n.x + Math.sin(a) * 1.6, n.y, n.z + Math.cos(a) * 1.6);
      n.cart.rotation.y = a + Math.PI / 2;
    }
  }

  // called by People.step for travellers: keep walking along the road, to the right-hand side
  step(n, dt) {
    const g = this.game, T = n.traveller, P = g.player.pos;
    const pts = T.road.pts;
    const d = Math.hypot(n.x - P.x, n.z - P.z);
    // a nod as you pass
    if (!T.greeted && d < 5 && Math.abs(n.y - P.y) < 2 && !g.law.bounty[n.town]) { T.greeted = true; g.chatter.flash(n, pick(T.greet)); }
    // stop for a chat if the player is standing in front of them
    if (d < 2.2) { n.moving = false; n.pose = 'stand'; n.face = Math.atan2(P.x - n.x, P.z - n.z); return; }
    const next = T.idx + T.dir;
    if (next < 0 || next >= pts.length) { T.done = true; n.moving = false; n.pose = 'stand'; n.hidden = true; return; }
    const a = pts[T.idx], b = pts[next];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    // keep to the right of the way you're going
    const tx = b.x + (-dz / l) * T.side, tz = b.z + (dx / l) * T.side;
    const ex = tx - n.x, ez = tz - n.z, e = Math.hypot(ex, ez);
    if (e < 0.8) { T.idx = next; return; }
    const m = Math.min(e, T.speed * dt);
    const tmp = { x: n.x, z: n.z };
    if (g.collision.slide(tmp, ex / e * m, ez / e * m, 0.3, n.y + 0.1, n.y + 1.7, n.y + 0.5, (c) => c.tag === 'prop' || c.tag === 'gate')) {
      // something across the road (a cart, a fence someone built): step round it to the right
      T.blocked = (T.blocked || 0) + dt;
      if (T.blocked > 1.5) { T.side = (T.side || 1.5) + 0.8 * Math.sign(T.side || 1); T.blocked = 0; if (Math.abs(T.side) > 6) { T.idx = next; T.side = Math.sign(T.side) * 1.5; } }
    } else T.blocked = 0;
    n.x = tmp.x; n.z = tmp.z;
    n.y = g.world.height(n.x, n.z);
    n.face = Math.atan2(ex, ez);
    n.moving = true; n.pose = 'walk'; n.run = T.kind === 'courier';
  }
}
