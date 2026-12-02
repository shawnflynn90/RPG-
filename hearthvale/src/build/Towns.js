// Lays out every town: a square with a well, market stalls, lamp posts and a notice board, streets
// running out from it, and houses and shops along the streets built from ordinary building pieces.
// Each building is furnished with real, movable objects. Also records where people sleep and work.
import { G } from '../world/World.js';
import { RNG } from '../core/math.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
import { genderOf } from '../npc/Lives.js';
import { assignIdentities, PALETTE } from './Identity.js';

export const FIRST = ['Ada', 'Bram', 'Cora', 'Dunstan', 'Edda', 'Finn', 'Greta', 'Hugh', 'Ida', 'Jory', 'Kit', 'Lena', 'Mabel', 'Ned', 'Osric', 'Pip', 'Quinn', 'Rosa', 'Silas', 'Tilda', 'Ulric', 'Vera', 'Wat', 'Yara', 'Alder', 'Bess', 'Cedric', 'Dora', 'Elric', 'Fay', 'Gil', 'Hattie', 'Isolde', 'Jasper', 'Kate', 'Lorne', 'Maud', 'Nell', 'Oswin', 'Peg', 'Rowan', 'Sybil', 'Tam', 'Una', 'Walt', 'Wren', 'Agnes', 'Basil', 'Clem', 'Della'];
export const LAST = ['Miller', 'Thatcher', 'Cooper', 'Fletcher', 'Ashdown', 'Brook', 'Hale', 'Marsh', 'Reed', 'Stone', 'Tanner', 'Wood', 'Barley', 'Fenn', 'Holt', 'Quill', 'Rook', 'Shaw', 'Thorne', 'Wick'];

// special buildings and who runs them
const SHOPS = {
  store: { title: 'General Store', job: 'shopkeeper', w: 3 },
  smithy: { title: 'Smithy', job: 'smith', w: 3 },
  bakery: { title: 'Bakery', job: 'baker', w: 2 },
  tavern: { title: 'Tavern', job: 'innkeeper', w: 4, floors: 2 },
  carpenter: { title: 'Carpenter', job: 'carpenter', w: 3 },
  hall: { title: 'Town Hall', job: 'reeve', w: 3 },
  apothecary: { title: 'Apothecary', job: 'herbalist', w: 2 },
  // the landmarks some towns have (built in systems/Civic.js)
  college: { title: 'College of the Trades', job: 'master', w: 4, floors: 2 },
  chapel: { title: 'Chapel', job: 'priest', w: 3 },
};

// what ends up on the shelves in each kind of building
const SHELF_GOODS = {
  home: ['clay_jar', 'book', 'candle', 'mug', 'bread', 'apple', 'clay_jar', 'potato'],
  tavern: ['mug', 'mug', 'ale', 'cider', 'clay_jar', 'mug', 'candle', 'berry_wine'],
  store: ['clay_jar', 'candle', 'rope', 'bread', 'potato', 'carrot', 'mug', 'apple', 'torch', 'book'],
  bakery: ['bread', 'bread', 'flour', 'clay_jar', 'apple_pie', 'bread'],
  hall: ['book', 'book', 'candle', 'clay_jar', 'book'],
  apothecary: ['potion_heal', 'potion_stamina', 'chamomile', 'clay_jar', 'potion_swift', 'glowcap', 'book', 'moss', 'river_mint', 'potion_heal', 'candle', 'mountain_sage'],
};

export class Towns {
  constructor(game) {
    this.game = game;
    this.byTown = new Map();
    this.people = [];
    this.houses = [];
  }

  // pieces are deterministic and rebuilt every session; furniture is only spawned on a fresh world
  build() {
    // what each town is (the capital, a fortress, a port...) decides how it looks
    this.identity = assignIdentities(this.game.world);
    for (const t of this.game.world.towns) this.buildTown(t);
  }

  furnish() {
    for (const info of this.byTown.values()) this.furnishTown(info.town, info);
  }

  buildTown(t) {
    const B = this.game.building;
    const rng = new RNG(t.idx * 977 + 13);
    const info = { town: t, houses: [], stalls: [], plaza: { x: t.x, z: t.z }, people: [], board: null, fields: [] };
    this.byTown.set(t.id, info);
    const y0 = t.level;
    const roofStyle = t.kind === 'city' || t.kind === 'town' ? 'tile' : 'timber';
    const pal = PALETTE[this.identity?.get(t.id)] || { wall: roofStyle, roof: roofStyle };
    const decor = (type, x, z, rot = 0) => B.add({ type, decor: true, x, z, y: y0, rot, i: Math.floor(x / G), j: Math.floor(z / G) }, { owner: t.id, town: t.id, quiet: true });

    // ---- square ----
    const decorAt = (type, p, rot) => decor(type, p.x, p.z, rot);
    decor('well', t.x, t.z);
    info.board = { x: t.x + 6, z: t.z - 9.5 };
    decor('board', info.board.x, info.board.z, 0);
    const corners = [[-10, -10], [10, -10], [-10, 10], [10, 10]];
    for (const [dx, dz] of corners) decor('lamppost', t.x + dx, t.z + dz, Math.atan2(dx, dz) + Math.PI);
    const nStalls = t.kind === 'hamlet' ? 1 : t.kind === 'village' ? 2 : 3;
    const stallSpots = [[-6, 6.5, 0], [6, 6.5, 0], [-6, -6.5, Math.PI], [6, -6.5, Math.PI]];
    for (let k = 0; k < nStalls; k++) {
      const [dx, dz, r] = stallSpots[k];
      decor('stall', t.x + dx, t.z + dz, r);
      info.stalls.push({ x: t.x + dx, z: t.z + dz, rot: r, k });
    }

    // ---- which special buildings this town has ----
    const specials = {
      city: ['tavern', 'store', 'smithy', 'bakery', 'carpenter', 'hall'],
      town: ['tavern', 'store', 'smithy', 'bakery', 'hall'],
      village: ['tavern', 'store', 'smithy'],
      hamlet: ['store'],
    }[t.kind].slice();

    // ---- houses along every street ----
    let hn = 0;
    for (const a of t.arms) {
      const [dx, dz] = DIRS[a];
      const u = [dx, dz], v = [-dz, dx];
      for (const s of [1, -1]) {
        let A = 5 * G;
        const end = (4 + t.L) * G;
        let first = true;
        while (A < end - 2 * G + 0.1) {
          const kind = first && specials.length && (s === 1 || specials.length > t.arms.length) ? specials.shift() : 'home';
          const w = kind === 'home' ? (rng.next() < 0.5 ? 2 : 3) : SHOPS[kind].w;
          if (A + w * G > end + 0.1) break;
          const floors = kind === 'home' ? (rng.next() < 0.3 ? 2 : 1) : SHOPS[kind].floors || 1;
          const h = this.house(t, info, { u, v, s, A, w, floors, kind, pal, y0, id: `${t.id}h${hn++}`, rng });
          info.houses.push(h);
          this.houses.push(h);
          this.yard(h, decorAt, first);
          A += (w + 1) * G;
          first = false;
        }
      }
      // a lamp at the street end
      const e = (4 + t.L - 0.5) * G;
      decor('lamppost', t.x + dx * e + v[0] * 4.5 * 1, t.z + dz * e + v[1] * 4.5, 0);
    }
    // anything left over goes on the first houses that are homes
    for (const h of info.houses) {
      if (!specials.length) break;
      if (h.kind === 'home' && !h.forSale) { h.kind = specials.shift(); h.title = SHOPS[h.kind].title; }
    }
    // towns have an apothecary in one of the smaller houses near the square
    if (t.kind === 'city' || t.kind === 'town') {
      const h = info.houses.find((x) => x.kind === 'home' && x.w === 2 && x.floors === 1) || info.houses.find((x) => x.kind === 'home');
      if (h) { h.kind = 'apothecary'; h.title = SHOPS.apothecary.title; this.slots(h); }
    }
    // one or two houses stand empty, for sale
    const homes = info.houses.filter((h) => h.kind === 'home');
    const sale = homes.slice(-Math.min(homes.length > 6 ? 2 : 1, homes.length));
    for (const h of sale) { h.forSale = true; h.price = h.w * 120 + h.floors * 100; }

    // ---- back lanes: a second row of houses behind the first, in the bigger places ----
    if (t.kind !== 'hamlet') {
      const r2 = new RNG(t.idx * 31 + 7);
      for (const a of t.arms) {
        const [dx, dz] = DIRS[a];
        const u = [dx, dz], v = [-dz, dx];
        const end = (4 + t.L) * G;
        for (const s of [1, -1]) {
          let A = 10 * G;
          while (A < end - 2 * G + 0.1) {
            const w = r2.next() < 0.55 ? 2 : 3;
            if (A + w * G > end + 0.1) break;
            const floors = r2.next() < 0.35 ? 2 : 1;
            const h = this.house(t, info, { u, v, s, A, w, floors, kind: 'home', pal, y0, id: `${t.id}h${hn++}`, off: 6 * G, extra: true });
            info.houses.push(h);
            this.houses.push(h);
            this.yard(h, decorAt, A === 10 * G);
            A += (w + 1) * G;
          }
        }
        const e = (4 + t.L) * G;
        decor('lamppost', t.x + dx * e + v[0] * 13.5, t.z + dz * e + v[1] * 13.5, 0);
        decor('lamppost', t.x + dx * e - v[0] * 13.5, t.z + dz * e - v[1] * 13.5, 0);
      }
      // ---- stables and a paddock at the end of one street ----
      const a = t.arms[t.arms.length - 1];
      const [dx, dz] = DIRS[a], u = [dx, dz], v = [-dz, dx];
      const P = (al, ac) => ({ x: t.x + u[0] * al + v[0] * ac, z: t.z + u[1] * al + v[1] * ac });
      const a0 = (4 + t.L + 2) * G, a1 = a0 + 4 * G, c0 = 2.5 * G, c1 = c0 + 3 * G;
      const alongRot = Math.atan2(-u[1], u[0]), acrossRot = Math.atan2(-v[1], v[0]);
      const ground = (p) => this.game.world.height(p.x, p.z);
      const fence = (p, rot) => B.add({ type: 'picket', decor: true, x: p.x, z: p.z, y: ground(p) - 0.05, rot, i: Math.floor(p.x / G), j: Math.floor(p.z / G) }, { owner: t.id, town: t.id, quiet: true });
      for (let k = 0; k < 4; k++) { fence(P(a0 + (k + 0.5) * G, c1), alongRot); if (k !== 0) fence(P(a0 + (k + 0.5) * G, c0), alongRot); }
      for (let k = 0; k < 3; k++) { fence(P(a0, c0 + (k + 0.5) * G), acrossRot); fence(P(a1, c0 + (k + 0.5) * G), acrossRot); }
      const trough = P(a1 - 1.2, c1 - 1.0);
      B.add({ type: 'trough', decor: true, x: trough.x, z: trough.z, y: ground(trough), rot: alongRot, i: Math.floor(trough.x / G), j: Math.floor(trough.z / G) }, { owner: t.id, town: t.id, quiet: true });
      info.stables = { center: P((a0 + a1) / 2, (c0 + c1) / 2), gate: P(a0 + 0.5 * G, c0 - 1.2), half: [2 * G - 0.8, 1.5 * G - 0.8], u, v, keeper: P(a0 + 0.5 * G, c0 - 1.6) };
    }

    // ---- fields outside the town along the first street ----
    const fa = t.arms[0];
    const [fdx, fdz] = DIRS[fa];
    const fv = [-fdz, fdx];
    for (const s of [1, -1]) {
      const along = (4 + t.L + 4) * G, across = s * 7 * G;
      info.fields.push({ x: t.x + fdx * along + fv[0] * across, z: t.z + fdz * along + fv[1] * across, w: 5, d: 4, u: [fdx, fdz], v: fv, crop: s > 0 ? 'wheat' : 'carrot' });
    }
    this.populate(t, info, rng);
    this.populateMore(t, info);
  }

  // build one house out of pieces
  house(t, info, o) {
    const B = this.game.building;
    const { u, v, s, A, w, floors, kind, y0, id } = o;
    const pal = o.pal || { wall: 'timber', roof: 'timber' };
    const L = (a, c) => ({ x: t.x + u[0] * a + v[0] * c, z: t.z + u[1] * a + v[1] * c });
    // house-local: hu along the street from the plot start, hv from the front wall inward
    const off = o.off ?? 2 * G; // how far the front wall stands from the middle of the street
    const H = (hu, hv) => L(A + hu, s * (off + hv));
    const opts = { owner: t.id, house: id, town: t.id, quiet: true };
    const yF = y0 + 0.35;
    const cellAt = (hu, hv) => { const p = H(hu, hv); return [Math.floor(p.x / G), Math.floor(p.z / G)]; };
    const edgeAt = (p) => {
      const fx = p.x / G, fz = p.z / G;
      if (Math.abs(fx - Math.round(fx)) < 0.01) return { e: 1, i: Math.round(fx), j: Math.floor(fz) };
      return { e: 0, i: Math.floor(fx), j: Math.round(fz) };
    };
    const dirIndex = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0));
    const add = (spec) => B.add(spec, opts);
    const inward = [v[0] * s, v[1] * s]; // from the street into the house
    const doorCell = kind === 'home' ? 0 : Math.floor(w / 2);
    const stairCell = w - 1;

    for (let f = 0; f < floors; f++) {
      const yb = yF + f * 3;
      for (let a = 0; a < w; a++) for (let r = 0; r < 2; r++) {
        const [i, j] = cellAt((a + 0.5) * G, (r + 0.5) * G);
        if (f === 0) add({ type: 'foundation', i, j, y: yF, style: 'stone' });
        else if (!(floors > 1 && a === stairCell && r === 1)) add({ type: 'floor', i, j, y: yb });
      }
      // walls round the outside
      const wstyle = f === 0 && (kind === 'smithy' || kind === 'hall' || pal.ground === 'stone') ? 'stone' : pal.wall;
      for (let a = 0; a < w; a++) {
        const front = edgeAt(H((a + 0.5) * G, 0));
        const back = edgeAt(H((a + 0.5) * G, 2 * G));
        const frontType = f === 0 && a === doorCell ? 'doorway' : (a + f) % 2 === 0 || w === 2 ? 'window' : 'wall';
        add({ type: wstyle === 'stone' && frontType === 'wall' ? 'stonewall' : frontType, ...front, y: yb, style: wstyle });
        add({ type: (a + f) % 2 ? 'window' : 'wall', ...back, y: yb, style: wstyle });
      }
      for (let r = 0; r < 2; r++) {
        for (const hu of [0, w * G]) {
          const e = edgeAt(H(hu, (r + 0.5) * G));
          add({ type: r === 0 && f === floors - 1 && w > 2 ? 'window' : 'wall', ...e, y: yb, style: wstyle });
        }
      }
    }
    // stairs up to the next floor, along the back wall
    if (floors > 1) {
      const [i, j] = cellAt((stairCell + 0.5) * G, 1.5 * G);
      add({ type: 'stairs', i, j, y: yF, rot: dirIndex(-u[0], -u[1]) });
    }
    // roof: two slopes meeting over the middle
    const yr = yF + floors * 3;
    for (let a = 0; a < w; a++) {
      for (let r = 0; r < 2; r++) {
        const [i, j] = cellAt((a + 0.5) * G, (r + 0.5) * G);
        const up = r === 0 ? inward : [-inward[0], -inward[1]];
        add({ type: 'roof', i, j, y: yr, rot: dirIndex(up[0], up[1]), style: pal.roof });
      }
    }
    for (const hu of [0, w * G]) for (let r = 0; r < 2; r++) {
      const e = edgeAt(H(hu, (r + 0.5) * G));
      // which way along this edge is the ridge (the middle of the house)?
      const mid = H(hu, G), here = H(hu, (r + 0.5) * G);
      const toMid = e.e === 0 ? mid.x - here.x : mid.z - here.z;
      add({ type: 'gable', ...e, y: yr, rot: toMid > 0 ? 0 : 1, style: pal.wall });
    }

    const doorOut = H((doorCell + 0.5) * G, -1.4);
    const doorIn = H((doorCell + 0.5) * G, 1.0);
    const h = {
      id, town: t.id, kind, title: kind === 'home' ? 'House' : SHOPS[kind].title, w, floors, s, u, v, A, y: yF,
      H, door: { out: doorOut, in: doorIn, street: H((doorCell + 0.5) * G, -2.6 * 1) }, beds: [], seats: [], work: null,
      owner: null, inward,
      center: H(w * G / 2, G),
      extra: !!o.extra,
    };
    // houses on a back lane are reached from the end of the main street, along the lane
    if (o.extra) {
      const lane = s * (off - 1.6 * G);
      h.via = [L((4 + t.L + 1) * G, lane), L(A + (doorCell + 0.5) * G, lane)];
    }
    B.houses.set(id, h);
    this.slots(h);
    return h;
  }

  // a picket fence along the street with a gap for the path, fences between neighbours, flower beds
  yard(h, decorAt, first) {
    const W = h.w * G;
    const along = Math.atan2(-h.u[1], h.u[0]), across = Math.atan2(-h.v[1], h.v[0]);
    const doorCell = h.kind === 'home' ? 0 : Math.floor(h.w / 2);
    for (let a = 0; a < h.w; a++) {
      if (a === doorCell) continue;
      decorAt('picket', h.H((a + 0.5) * G, -2.75), along);
      decorAt('flowerbed', h.H((a + 0.5) * G, -0.5), along);
    }
    decorAt('picket', h.H(W + 1.5, -1.4), across);
    if (first) decorAt('picket', h.H(-1.5, -1.4), across);
  }

  // where people sleep, sit and work in each building (the furniture may be moved, the spots stay)
  slots(h) {
    // the plot: house, front yard and half the gap to the neighbours
    const W0 = h.w * G;
    const c1 = h.H(-1.4, -3.05), c2 = h.H(W0 + 1.4, 6.4);
    h.plot = { x0: Math.min(c1.x, c2.x), x1: Math.max(c1.x, c2.x), z0: Math.min(c1.z, c2.z), z1: Math.max(c1.z, c2.z) };
    const t0 = h.H(0, 0);
    h.inYard = (x, z) => ((x - t0.x) * h.inward[0] + (z - t0.z) * h.inward[1]) < 0.15;
    const W = h.w * G, yF = h.y, H = (a, b, y = yF) => ({ ...h.H(a, b), y });
    const front = [-h.inward[0], -h.inward[1]];
    h.face = front;
    h.seats = [];
    if (h.kind === 'home') {
      h.beds = h.floors > 1 ? [H(1.2, 4.6, yF + 3), H(3.4, 1.4, yF + 3)] : [H(W - 1.0, 4.6)];
      h.seats = [H(h.w === 3 ? 3.6 : 2.7, 2.6), H(h.w === 3 ? 5.4 : 4.5, 2.6)];
      h.idle = H(1.6, 4.2);
    } else if (h.kind === 'tavern') {
      h.work = H(2.0, 5.1); h.beds = [H(1.2, 1.6, yF + 3), H(4.6, 1.6, yF + 3)];
      for (const [a, b] of [[5.5, 1.6], [8.6, 1.6], [8.6, 4.3]]) for (const d of [-0.8, 0.8]) for (const o of [-0.45, 0.45]) h.seats.push({ ...H(a + o, b + d), faceIn: d < 0 ? h.inward : front });
      h.idle = H(6.5, 3.0);
    } else {
      h.work = { store: H(W / 2, 5.1), smithy: H(W / 2, 3.4), bakery: H(3.6, 3.4), carpenter: H(W / 2, 3.2), hall: H(W / 2, 4.3), apothecary: H(W / 2, 3.4) }[h.kind] || H(W / 2, 3.5);
      h.beds = [H(W - 1.0, 4.9)];
      h.idle = H(1.5, 1.5);
    }
  }

  // ---------- furniture: real, movable objects ----------
  furnishTown(t, info, only = null) {
    const P = this.game.props;
    const yF = t.level + 0.35;
    const put = (type, p, face, y = yF, extra = {}) => P.spawn(type, p.x, y, p.z, Math.atan2(face[0], face[1]), { rest: true, town: t.id, ...extra });
    // a shelf with real, movable things on its boards
    let seed = t.idx * 31;
    const shelf = (p, face, kind) => {
      const sh = put('shelf', p, face);
      const pool = SHELF_GOODS[kind] || SHELF_GOODS.home;
      const c = Math.cos(sh.rot), s = Math.sin(sh.rot);
      for (const by of sh.def.boards) {
        const n = 2 + (seed++ % 3);
        for (let k = 0; k < n; k++) {
          const it = pool[(seed++ * 7) % pool.length];
          const lx = -0.42 + (k + 0.5) * (0.84 / n), lz = 0.02;
          P.spawn(it, sh.x + lx * c + lz * s, sh.y + by + 0.01, sh.z - lx * s + lz * c, sh.rot + (seed % 5) * 0.3, { rest: true, town: t.id });
        }
      }
      return sh;
    };
    for (const h of only || info.houses) {
      const toFront = [-h.inward[0], -h.inward[1]], toBack = h.inward, toEnd = h.u, toStart = [-h.u[0], -h.u[1]];
      const W = h.w * G;
      const up = h.floors > 1 ? 3 : 0;
      if (h.forSale) {
        const sp = h.H(-0.9 + (h.kind === 'home' ? 0 : 0), -1.2);
        put('sign', sp, toFront, t.level, { data: { forSale: h.id, price: h.price } });
        put('bed', h.H(W - 1.3, 4.6), toFront);
        continue;
      }
      switch (h.kind) {
        case 'home': {
          const by = yF + up;
          const bedSpots = h.floors > 1 ? [h.H(1.2, 4.6), h.H(3.4, 1.4)] : [h.H(W - 1.0, 4.6)];
          for (const b of bedSpots.slice(0, h.residents?.length || 1)) { put('bed', b, h.floors > 1 && b === bedSpots[1] ? toBack : toFront, by); }
          const tb = h.H(h.w === 3 ? 4.5 : 3.6, 2.6);
          put('table', tb, toEnd);
          put('chair', h.H(h.w === 3 ? 3.6 : 2.7, 2.6), toEnd);
          put('chair', h.H(h.w === 3 ? 5.4 : 4.5, 2.6), toStart);
          put('stove', h.H(0.75, 4.9), toEnd);
          put('barrel', h.H(0.5, 3.6), toEnd);
          put('chest', h.H(W - 0.5, 1.2), toStart);
          shelf(h.H(W - 0.25, 3.0), toStart, 'home');
          if (h.floors === 1) put('rug', h.H(W / 2 + 0.5, 3.0), toEnd);
          const foods = ['bread', 'apple', 'carrot', 'potato', 'egg', 'raw_fish', 'cheese', 'sausage'];
          const tableTop = yF + 0.78;
          const T = (du, dv) => ({ x: tb.x + h.u[0] * du + h.inward[0] * dv, z: tb.z + h.u[1] * du + h.inward[1] * dv });
          put('plate', T(-0.45, 0), toEnd, tableTop); put('plate', T(0.45, 0), toEnd, tableTop);
          put('mug', T(-0.45, 0.25), toEnd, tableTop); put('mug', T(0.45, -0.25), toEnd, tableTop);
          put(foods[(h.A | 0) % foods.length], T(0, 0.1), toEnd, tableTop);
          if ((h.A | 0) % 3 === 0) put('candle', T(0, -0.25), toEnd, tableTop);
          put('cooking_pot', h.H(0.75, 4.9), toEnd, yF + 0.92);
          put('bucket', h.H(0.45, 2.6), toEnd);
          put('broom', h.H(W - 0.3, 5.6), toStart);
          if ((h.A | 0) % 2) put('basket', h.H(1.6, 5.5), toEnd); else put('clay_jar', h.H(1.5, 5.6), toEnd);
          put('lantern', h.H(W - 0.4, 0.4), toEnd, yF);
          break;
        }
        case 'tavern': {
          put('counter', h.H(2.0, 4.3), toFront);
          put('barrel', h.H(0.5, 5.4), toEnd); put('barrel', h.H(1.2, 5.5), toEnd);
          shelf(h.H(3.2, 5.7), toFront, 'tavern');
          put('stove', h.H(0.7, 3.4), toEnd);
          for (const [a, b] of [[5.5, 1.6], [8.6, 1.6], [8.6, 4.3]]) {
            put('table', h.H(a, b), toEnd);
            put('bench', h.H(a, b - 0.8), toBack);
            put('bench', h.H(a, b + 0.8), toFront);
          }
          for (const [a2, b2] of [[5.5, 1.6], [8.6, 1.6], [8.6, 4.3]]) { put('mug', h.H(a2 - 0.4, b2 - 0.15), toEnd, yF + 0.78); put('plate', h.H(a2 + 0.3, b2 + 0.1), toEnd, yF + 0.78); put(['cheese', 'bread', 'roast_meat'][(a2 | 0) % 3], h.H(a2 + 0.3, b2 + 0.1), toEnd, yF + 0.81); }
          put('wine', h.H(2.7, 4.3), toFront, yF + 1.01); put('mug', h.H(1.2, 4.3), toFront, yF + 1.01);
          put('stew', h.H(1.6, 4.3), toFront, yF + 1.01);
          put('bread', h.H(2.5, 4.3), toFront, yF + 1.01);
          for (const [a, b] of [[1.2, 1.6], [4.6, 1.6], [7.8, 1.6], [10.8, 1.6]]) put('bed', h.H(a, b), toBack, yF + 3);
          put('lantern', h.H(6.0, 0.4), toEnd); put('lantern', h.H(11.6, 5.6), toEnd);
          break;
        }
        case 'store': {
          put('counter', h.H(W / 2, 4.3), toFront);
          shelf(h.H(1.0, 5.7), toFront, 'store'); shelf(h.H(W - 1.0, 5.7), toFront, 'store');
          put('crate', h.H(0.5, 0.6), toEnd); put('crate', h.H(0.5, 1.3), toEnd); put('barrel', h.H(W - 0.5, 0.6), toEnd);
          put('basket', h.H(0.5, 0.6), toEnd, yF + 0.62); put('clay_jar', h.H(0.5, 1.3), toEnd, yF + 0.62);
          for (const [k, it] of ['candle', 'rope', 'bowl', 'cheese'].entries()) put(it, h.H(W / 2 - 0.6 + k * 0.4, 4.3), toFront, yF + 1.01);
          put('broom', h.H(W - 0.3, 3.0), toStart); put('bucket', h.H(W - 0.5, 1.4), toEnd);
          put('lantern', h.H(W - 0.6, 3.5), toEnd);
          break;
        }
        case 'smithy': {
          put('furnace', h.H(1.2, 4.6), toFront);
          put('workbench', h.H(W - 1.4, 4.9), toFront);
          put('counter', h.H(W / 2, 2.6), toFront);
          put('iron_ingot', h.H(W - 1.6, 4.9), toFront, yF + 0.9); put('iron_ingot', h.H(W - 1.3, 4.9), toFront, yF + 0.9);
          put('anvil', h.H(2.6, 4.6), toFront);
          put('axe', h.H(W / 2 - 0.5, 2.6), toEnd, yF + 1.01); put('hammer', h.H(W / 2 + 0.1, 2.6), toEnd, yF + 1.01); put('sword', h.H(W / 2 + 0.3, 2.45), toEnd, yF + 1.01);
          put('iron_helm', h.H(W - 1.0, 4.9), toFront, yF + 0.9); put('bucket', h.H(1.9, 4.0), toEnd);
          put('barrel', h.H(0.5, 1.0), toEnd);
          break;
        }
        case 'bakery': {
          put('oven', h.H(1.2, 4.9), toFront);
          put('counter', h.H(3.6, 2.6), toFront);
          put('quern', h.H(5.2, 4.9), toFront);
          put('bread', h.H(3.3, 2.6), toFront, yF + 1.01); put('berry_pie', h.H(3.9, 2.6), toFront, yF + 1.01); put('bread', h.H(3.0, 2.6), toFront, yF + 1.01); put('apple_pie', h.H(4.2, 2.6), toFront, yF + 1.06);
          put('flour', h.H(0.4, 3.2), toEnd); put('flour', h.H(0.4, 3.7), toEnd); put('basket', h.H(5.6, 4.0), toEnd); put('broom', h.H(0.4, 1.0), toEnd);
          shelf(h.H(5.7, 1.5), toStart, 'bakery');
          break;
        }
        case 'carpenter': {
          put('workbench', h.H(1.6, 4.9), toFront);
          put('counter', h.H(W / 2, 2.4), toFront);
          for (let k = 0; k < 3; k++) put('log', h.H(W - 1.2, 4.0 + k * 0.45), toEnd);
          put('plank', h.H(1.6, 4.9), toEnd, yF + 0.9);
          put('chair', h.H(W - 0.8, 1.0), toEnd); put('stool', h.H(W - 1.6, 1.0), toEnd);
          put('table', h.H(W - 1.4, 2.6), toEnd); put('bowl', h.H(W - 1.6, 2.6), toEnd, yF + 0.78); put('bucket', h.H(0.4, 3.2), toEnd); put('crate', h.H(0.5, 1.0), toEnd);
          break;
        }
        case 'apothecary': {
          put('counter', h.H(W / 2, 2.6), toFront);
          put('alchemy_table', h.H(1.4, 4.9), toFront);
          shelf(h.H(W - 0.25, 4.2), toStart, 'apothecary');
          shelf(h.H(W - 0.25, 1.4), toStart, 'apothecary');
          put('potion_heal', h.H(W / 2 - 0.3, 2.6), toFront, yF + 1.01); put('potion_swift', h.H(W / 2 + 0.2, 2.6), toFront, yF + 1.01);
          put('flowers', h.H(0.4, 0.5), toEnd); put('candle', h.H(W / 2 + 0.6, 2.6), toFront, yF + 1.01);
          break;
        }
        case 'hall': {
          put('table', h.H(W / 2, 3.4), toEnd);
          put('chair', h.H(W / 2, 4.3), toFront);
          put('bench', h.H(W / 2, 1.3), toBack);
          put('chest', h.H(0.6, 5.4), toEnd); shelf(h.H(W - 0.6, 5.0), toStart, 'hall');
          put('flowers', h.H(0.5, 0.5), toEnd);
          put('book', h.H(W / 2 - 0.4, 3.4), toEnd, yF + 0.78); put('candle', h.H(W / 2 + 0.4, 3.4), toEnd, yF + 0.78); put('clay_jar', h.H(W / 2, 3.2), toEnd, yF + 0.78);
          break;
        }
      }
    }
    if (only) return;
    // hay by the stables
    if (info.stables) {
      const st = info.stables;
      for (let k = 0; k < 3; k++) P.spawn('haybale', st.gate.x + st.u[0] * (1.5 + k * 1.1) - st.v[0] * 1.5, this.game.world.height(st.gate.x, st.gate.z), st.gate.z + st.u[1] * (1.5 + k * 1.1) - st.v[1] * 1.5, Math.atan2(st.u[0], st.u[1]), { rest: true, town: t.id });
    }
    // goods on the market stalls
    const goods = [['apple', 'carrot', 'potato', 'berries'], ['bread', 'egg', 'wheat_seeds', 'carrot_seeds'], ['raw_fish', 'raw_fish', 'mushroom', 'apple']];
    for (const st of info.stalls) {
      const c = Math.cos(st.rot), s = Math.sin(st.rot);
      goods[st.k % 3].forEach((it, k) => {
        const lx = -0.9 + k * 0.6;
        P.spawn(it, st.x + lx * c, t.level + 0.98, st.z - lx * s, st.rot, { rest: true, town: t.id });
      });
    }
    // crates and barrels by the well
    P.spawn('barrel', t.x + 2.2, t.level, t.z + 1.6, 0.3, { rest: true, town: t.id });
    P.spawn('crate', t.x - 2.3, t.level, t.z - 1.4, 0.7, { rest: true, town: t.id });
    P.spawn('bench', t.x + 9.5, t.level, t.z + 2, Math.PI / 2, { rest: true, town: t.id });
  }

  // ---------- people ----------
  populate(t, info, rng) {
    const name = () => `${FIRST[rng.int(0, FIRST.length - 1)]} ${LAST[rng.int(0, LAST.length - 1)]}`;
    const traits = ['cheerful', 'gruff', 'chatty', 'shy', 'curious', 'stern', 'kind', 'nosy', 'proud', 'gentle', 'witty', 'lazy', 'hard-working', 'superstitious'];
    let n = 0;
    const mk = (job, home, work) => {
      const p = {
        id: `${t.id}p${n++}`, name: name(), female: rng.next() < 0.5, job, town: t.id, home, work, traits: [traits[rng.int(0, traits.length - 1)], traits[rng.int(0, traits.length - 1)]].filter((v, i, a) => a.indexOf(v) === i),
        skin: rng.int(0, 4), shirt: rng.int(0, 7), hair: rng.int(0, 5), age: rng.next() < 0.15 ? 'old' : 'adult', memory: [], disposition: 0,
      };
      { const gf = genderOf(p.name); if (gf !== null) p.female = gf; } // a Kate is a woman, a Bram a man
      info.people.push(p); this.people.push(p);
      if (home) (home.residents = home.residents || []).push(p);
      return p;
    };
    for (const h of info.houses) {
      if (h.forSale) continue;
      if (h.kind === 'home') {
        const jobs = ['farmer', 'farmer', 'woodcutter', 'fisher', 'labourer', 'townsfolk', 'townsfolk'];
        mk(jobs[rng.int(0, jobs.length - 1)], h, null);
        if (rng.next() < 0.6) mk(rng.next() < 0.5 ? 'townsfolk' : 'farmer', h, null);
      } else {
        const owner = mk(SHOPS[h.kind].job, h, h);
        owner.shop = h.kind;
        if (h.kind === 'tavern') { const b = mk('server', h, h); b.shop = 'tavern'; }
      }
    }
    // the town guard lives at the hall
    const hall = info.houses.find((h) => h.kind === 'hall');
    const nGuards = { city: 4, town: 3, village: 2, hamlet: 1 }[t.kind];
    for (let k = 0; k < nGuards; k++) { const gd = mk('guard', hall || null, null); gd.female = genderOf(gd.name) ?? false; gd.age = 'adult'; }
    // market vendors live in the first homes
    const homes = info.houses.filter((h) => h.kind === 'home' && !h.forSale);
    info.stalls.forEach((st, k) => {
      const v = mk('vendor', homes[k % Math.max(1, homes.length)] || null, null);
      v.stall = st; v.shop = ['produce', 'grocer', 'fishmonger'][st.k % 3];
    });
    info.nextId = n;
  }

  // the people of the back lanes, the stablemaster, and the town's children
  populateMore(t, info) {
    const rng = new RNG(t.idx * 53 + 11);
    const name = (last) => `${FIRST[rng.int(0, FIRST.length - 1)]} ${last || LAST[rng.int(0, LAST.length - 1)]}`;
    const traits = ['cheerful', 'gruff', 'chatty', 'shy', 'curious', 'stern', 'kind', 'nosy', 'proud', 'gentle', 'witty', 'lazy', 'hard-working', 'superstitious'];
    let n = info.nextId;
    const mk = (job, home, extra = {}) => {
      const p = {
        id: `${t.id}p${n++}`, name: name(extra.last), female: rng.next() < 0.5, job, town: t.id, home, work: null, traits: [traits[rng.int(0, traits.length - 1)], traits[rng.int(0, traits.length - 1)]].filter((v, i, a) => a.indexOf(v) === i),
        skin: extra.skin ?? rng.int(0, 4), shirt: rng.int(0, 7), hair: rng.int(0, 5), age: extra.age || (rng.next() < 0.15 ? 'old' : 'adult'), memory: [], disposition: 0,
      };
      { const gf = genderOf(p.name); if (gf !== null) p.female = gf; } // a Kate is a woman, a Bram a man
      info.people.push(p); this.people.push(p);
      if (home) (home.residents = home.residents || []).push(p);
      return p;
    };
    const jobs = ['farmer', 'woodcutter', 'fisher', 'labourer', 'townsfolk', 'townsfolk', 'labourer'];
    for (const h of info.houses) {
      if (!h.extra) continue;
      const a = mk(jobs[rng.int(0, jobs.length - 1)], h);
      if (rng.next() < 0.7) mk(rng.next() < 0.5 ? 'townsfolk' : jobs[rng.int(0, jobs.length - 1)], h, { last: a.name.split(' ')[1] });
    }
    if (info.stables) {
      const home = info.houses.find((h) => h.extra && h.kind === 'home') || info.houses.find((h) => h.kind === 'home' && !h.forSale);
      const sm = mk('stablemaster', home);
      sm.stables = info.stables;
    }
    // families: children live with their parents
    for (const h of info.houses) {
      if (h.kind !== 'home' || h.forSale || !h.residents?.length || rng.next() > 0.45) continue;
      const parent = h.residents[0];
      const kids = 1 + (rng.next() < 0.35 ? 1 : 0);
      for (let k = 0; k < kids; k++) mk('child', h, { age: 'child', last: parent.name.split(' ')[1], skin: parent.skin });
    }
  }

  rollContents(p) {
    const land = this.game.law.landAt(p.x, p.z);
    const kind = land?.house?.kind || 'home';
    const r = Math.random;
    const items = {};
    const add = (id, n = 1) => { items[id] = (items[id] || 0) + n; };
    const any = (list, n) => { for (let k = 0; k < n; k++) add(list[Math.floor(r() * list.length)]); };
    if (p.type === 'barrel') any(kind === 'tavern' ? ['ale', 'cider', 'wine', 'apple'] : ['apple', 'potato', 'carrot', 'wheat', 'flour', 'raw_fish'], 2 + Math.floor(r() * 4));
    else if (p.type === 'crate') any(kind === 'store' ? ['candle', 'rope', 'torch', 'plank', 'bowl', 'clay_jar', 'mug'] : kind === 'smithy' ? ['iron_ore', 'iron_ingot', 'stone', 'firewood'] : ['firewood', 'potato', 'carrot', 'rope', 'stick'], 2 + Math.floor(r() * 4));
    else {
      any(['bread', 'cheese', 'candle', 'book', 'mug', 'sausage', 'apple', 'leather_boots', 'herbs'], 2 + Math.floor(r() * 3));
      if (r() < 0.55) add('coin_pouch');
      if (r() < 0.15) add('necklace');
      if (r() < 0.12) add(['leather_cap', 'fur_cloak', 'leather_armor', 'potion_heal', 'wine'][Math.floor(r() * 5)]);
      if (kind === 'hall') { add('coin_pouch', 2); add('book', 2); }
    }
    return items;
  }

  // furnish houses that have no furniture yet (new houses in an older save)
  furnishMissing() {
    for (const info of this.byTown.values()) {
      const missing = info.houses.filter((h) => h.extra && !this.game.props.list.some((p) => p.town === info.town.id && p.type === 'bed' && Math.hypot(p.x - h.center.x, p.z - h.center.z) < h.w * 1.6 + 1));
      if (missing.length) this.furnishTown(info.town, info, missing);
    }
  }
}
