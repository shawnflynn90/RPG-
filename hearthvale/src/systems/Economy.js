// Money: what the merchants sell and buy, the jobs posted on town notice boards, and the shops you run
// yourself (put a counter somewhere, stock it, open up, and customers come).
import { ITEMS } from '../items/Items.js';

export const SHOP_STOCK = {
  store: ['clay_jar', 'candle', 'mug', 'book', 'bread', 'apple', 'potato', 'carrot', 'wheat_seeds', 'carrot_seeds', 'firewood', 'plank', 'stick', 'stone', 'rope', 'torch', 'lantern', 'fishing_rod', 'hoe', 'chest', 'barrel', 'crate', 'chair', 'table', 'bed', 'rug', 'flowers', 'counter', 'sign'],
  smith: ['iron_ingot', 'iron_ore', 'axe', 'pickaxe', 'hammer', 'hoe', 'knife', 'sword', 'lantern', 'anvil', 'stove', 'furnace'],
  baker: ['bread', 'berry_pie', 'apple_pie', 'flour', 'wheat', 'wheat_seeds', 'oven', 'quern'],
  carpenter: ['plank', 'log', 'stick', 'rope', 'workbench', 'tanning_rack', 'keg', 'chair', 'stool', 'table', 'bench', 'bed', 'chest', 'barrel', 'crate', 'shelf', 'counter', 'sign'],
  innkeeper: ['stew', 'roast_meat', 'cooked_fish', 'bread', 'mushroom_soup', 'fish_chowder', 'apple_pie', 'ale', 'cider'],
  server: ['stew', 'roast_meat', 'bread', 'ale'],
  reeve: [],
  apothecary: ['potion_heal', 'potion_stamina', 'potion_swift', 'potion_nightsight', 'chamomile', 'moss', 'river_mint', 'mountain_sage', 'glowcap', 'snowbell', 'bloodroot', 'quartz', 'alchemy_table', 'clay_jar', 'candle'],
  produce: ['apple', 'carrot', 'potato', 'berries', 'herbs', 'wheat_seeds', 'carrot_seeds', 'sapling', 'pine_cone'],
  grocer: ['bread', 'egg', 'flour', 'potato', 'wheat', 'mushroom'],
  fishmonger: ['raw_fish', 'cooked_fish', 'fishing_rod', 'raw_meat', 'hide', 'leather'],
};
// what each kind of trader will buy from you
const BUYS = {
  store: (d) => d.cat !== 'quest',
  smith: (d) => ['iron_ore', 'iron_ingot', 'stone'].includes(d.id) || d.cat === 'tool',
  baker: (d) => ['wheat', 'flour', 'berries', 'apple', 'egg'].includes(d.id) || d.cat === 'dish',
  carpenter: (d) => ['log', 'plank', 'stick', 'firewood'].includes(d.id) || d.cat === 'furniture' || d.cat === 'station',
  innkeeper: (d) => d.cat === 'food' || d.cat === 'dish' || d.cat === 'crop',
  server: (d) => d.cat === 'dish',
  produce: (d) => d.cat === 'food' || d.cat === 'crop' || d.cat === 'seed',
  grocer: (d) => d.cat === 'food' || d.cat === 'crop' || d.cat === 'dish',
  fishmonger: (d) => ['raw_fish', 'cooked_fish', 'raw_meat', 'hide', 'leather'].includes(d.id),
  reeve: () => false,
  apothecary: (d) => d.cat === 'reagent' || d.cat === 'potion' || ['herbs', 'mushroom', 'berries'].includes(d.id),
};
const SHOP_OF_JOB = { herbalist: 'apothecary', shopkeeper: 'store', smith: 'smith', baker: 'baker', carpenter: 'carpenter', innkeeper: 'innkeeper', server: 'server', reeve: 'reeve' };

export const buyPrice = (id) => Math.max(1, Math.ceil(ITEMS[id].value * 1.3));
export const sellPrice = (id) => Math.max(1, Math.floor(ITEMS[id].value * 0.55));

export class Economy {
  constructor(game) {
    this.game = game;
    this.stock = new Map();
    this.contracts = new Map(); // town id -> []
    this.day = -1;
  }

  shopOf(n) { return n.stall ? n.shop : SHOP_OF_JOB[n.job] || null; }
  isTrader(n) { const s = this.shopOf(n); return !!s && SHOP_STOCK[s].length > 0; }
  willBuy(n, id) { const s = this.shopOf(n); return !!s && BUYS[s](ITEMS[id]); }

  stockFor(n) {
    let s = this.stock.get(n.id);
    if (!s) {
      s = {};
      for (const it of SHOP_STOCK[this.shopOf(n)] || []) {
        const d = ITEMS[it];
        s[it] = d.bulky ? 1 + (it.length % 2) : d.cat === 'tool' ? 1 + (it.length % 2) : 3 + ((it.length * 7 + n.name.length) % 8);
      }
      this.stock.set(n.id, s);
    }
    return s;
  }

  newDay(day) {
    this.day = day;
    this.stock.clear();
    for (const t of this.game.world.towns) this.makeContracts(t, day);
  }

  makeContracts(t, day) {
    const wants = ['log', 'firewood', 'plank', 'stone', 'iron_ore', 'raw_fish', 'raw_meat', 'berries', 'apple', 'wheat', 'carrot', 'potato', 'mushroom', 'bread', 'stew', 'cooked_fish', 'roast_meat', 'chair', 'table', 'barrel', 'iron_ingot', 'flour', 'berry_pie', 'egg'];
    const who = this.game.towns.byTown.get(t.id)?.people || [];
    const list = [];
    for (let k = 0; k < 3; k++) {
      const r = (day * 131 + t.idx * 977 + k * 61) % 9973;
      const it = wants[r % wants.length];
      const d = ITEMS[it];
      const n = d.bulky ? 1 : d.value >= 14 ? 1 + (r % 3) : 3 + (r % 8);
      const p = who.length ? who[r % who.length] : null;
      list.push({ id: `${t.id}:${day}:${k}`, item: it, n, reward: Math.ceil(d.value * n * 1.7 + 8), from: p ? p.name : 'The reeve', town: t.id });
    }
    this.contracts.set(t.id, list);
  }

  // ---------- trading with a merchant ----------
  priceBuy(n, id) { const g = this.game; return Math.max(1, Math.ceil(ITEMS[id].value * 1.3 * g.skills.buyMult() * g.law.priceMult(n.town) * g.alchemy.priceBuy())); }
  priceSell(n, id) { const g = this.game; return Math.max(1, Math.floor(ITEMS[id].value * 0.55 * g.skills.sellMult() / g.law.priceMult(n.town) * g.alchemy.priceSell())); }

  buy(n, id) {
    const g = this.game, s = this.stockFor(n), price = this.priceBuy(n, id);
    if (!s[id]) return 'Sold out';
    if (g.gold < price) return 'Not enough gold';
    g.gold -= price; s[id]--;
    g.audio.coins();
    g.skills.add('trading', Math.max(1, price / 8));
    g.give(id, 1, n);
    return null;
  }

  sell(n, id) {
    const g = this.game;
    if (!g.inv.count(id)) return 'You have none';
    if (!this.willBuy(n, id)) return 'Not interested';
    g.inv.take(id, 1);
    const price = this.priceSell(n, id);
    g.gold += price;
    g.skills.add('trading', Math.max(1, price / 6));
    const s = this.stockFor(n);
    s[id] = (s[id] || 0) + 1;
    g.audio.coins();
    return null;
  }

  deliver(c) {
    const g = this.game;
    if (g.inv.count(c.item) < c.n) return `You need ${c.n} × ${ITEMS[c.item].name}`;
    g.inv.take(c.item, c.n);
    g.gold += c.reward;
    g.stats.jobs = (g.stats.jobs || 0) + 1;
    g.law.addRep(c.town, 2);
    g.skills.add('trading', 10);
    const list = this.contracts.get(c.town);
    list.splice(list.indexOf(c), 1);
    g.audio.coins();
    return null;
  }

  serialize() { return { day: this.day, contracts: [...this.contracts], stock: [...this.stock] }; }
  load(s) {
    if (!s) return;
    this.day = s.day;
    this.contracts = new Map(s.contracts || []);
    this.stock = new Map(s.stock || []);
  }
}

// ---------------- your own shops ----------------
export class Business {
  constructor(game) {
    this.game = game;
    this.t = 0;
  }

  // every counter you own is a shop
  shops() {
    const out = [];
    for (const p of this.game.props.list) {
      if (p.type !== 'counter' || p.owner !== 'player' || p.held) continue;
      if (!p.data) p.data = {};
      if (!p.data.shop) p.data.shop = { name: 'My Shop', open: false, markup: 1.2, till: 0, rep: 0.1, sold: 0 };
      if (!p.data.items) p.data.items = {};
      out.push({ counter: p, info: p.data.shop, items: p.data.items });
    }
    return out;
  }

  stockCount(items) { let n = 0; for (const k in items) n += items[k]; return n; }

  // how many customers an hour a shop draws
  appeal(shop) {
    const g = this.game, c = shop.counter, w = g.world;
    const { town, d } = w.nearestTown(c.x, c.z);
    const road = w.roadInfo(c.x, c.z);
    let place = d < (town?.R || 0) + 40 ? 1 : road && road.d < 40 ? 0.6 : d < 600 ? 0.35 : 0.2;
    let seats = 0, sign = 0, decor = 0;
    g.props.near(c.x, c.z, 12, (p) => {
      if (['chair', 'stool', 'bench'].includes(p.type)) seats++;
      if (p.type === 'sign' && p.owner === 'player') sign = 1;
      if (['flowers', 'rug', 'lantern', 'table', 'shelf'].includes(p.type)) decor++;
    });
    const items = shop.items;
    const kinds = Object.keys(items).filter((k) => items[k] > 0).length;
    return place * (1 + Math.min(seats, 8) * 0.06 + sign * 0.3 + Math.min(decor, 6) * 0.04 + Math.min(kinds, 6) * 0.05) * (0.5 + shop.info.rep);
  }

  update(dt, hour) {
    const g = this.game;
    const gameHours = dt * 24 / (g.sky.minutesPerDay * 60);
    for (const shop of this.shops()) {
      const s = shop.info;
      if (!s.open || hour < 7 || hour > 21 || !this.stockCount(shop.items)) continue;
      const rate = 2.2 * this.appeal(shop) * Math.max(0.15, 1.6 - s.markup * 0.6) * (g.skills.level('trading') >= 5 ? 1.25 : 1); // customers per game hour
      if (Math.random() < rate * gameHours) {
        const c = shop.counter;
        const pp = g.player.pos;
        if (Math.hypot(c.x - pp.x, c.z - pp.z) < 140 && g.people.visitors.length < 6) {
          // a real customer walks in from the nearest town or road
          const { town } = g.world.nearestTown(c.x, c.z);
          const a = town ? Math.atan2(town.z - c.z, town.x - c.x) : Math.random() * 6.28;
          const from = { x: c.x + Math.cos(a) * 45 + (Math.random() - 0.5) * 10, z: c.z + Math.sin(a) * 45 + (Math.random() - 0.5) * 10 };
          g.people.spawnVisitor(shop, from);
        } else this.sell(shop, null);
      }
    }
  }

  pickItem(items) {
    let total = 0;
    const w = {};
    for (const k in items) if (items[k] > 0) { const d = ITEMS[k]; w[k] = items[k] * (d.cat === 'dish' ? 4 : d.food ? 2 : 1); total += w[k]; }
    let r = Math.random() * total;
    for (const k in w) { r -= w[k]; if (r <= 0) return k; }
    return null;
  }

  sell(shop, customer) {
    const g = this.game;
    const it = this.pickItem(shop.items);
    if (!it) return null;
    shop.items[it]--;
    if (!shop.items[it]) delete shop.items[it];
    const price = Math.max(1, Math.round(ITEMS[it].value * shop.info.markup));
    shop.info.till += price;
    shop.info.sold++;
    g.stats.sales = (g.stats.sales || 0) + 1;
    g.skills.add('trading', 2);
    const d = ITEMS[it];
    shop.info.rep = Math.min(1.5, shop.info.rep + (d.cat === 'dish' ? 0.012 : 0.004) * (shop.info.markup < 1.6 ? 1 : 0.3));
    const near = Math.hypot(shop.counter.x - g.player.pos.x, shop.counter.z - g.player.pos.z) < 60;
    if (near || customer) { g.ui.toast(`${shop.info.name}: sold ${d.name} for ${price}g`); g.audio.coins(); }
    return it;
  }

  freeSeat(shop, n) {
    const c = shop.counter;
    let best = null;
    this.game.props.near(c.x, c.z, 10, (p) => {
      if (!['chair', 'stool', 'bench'].includes(p.type) || p.taken || !p.resting) return;
      if (!best || Math.random() < 0.4) best = p;
    });
    if (!best) return null;
    const seat = { x: best.x, z: best.z, y: best.y, face: best.rot, prop: best, set taken(v) { best.taken = v; }, get taken() { return best.taken; } };
    return seat;
  }

  // the door a customer should use to reach a counter inside a building
  doorFor(c, from) {
    let best = null, bd = 14;
    for (const d of this.game.building.doors) {
      const dd = Math.hypot(d.f.x - c.x, d.f.z - c.z);
      if (dd < bd && Math.abs(d.f.y - c.y) < 1.5) { bd = dd; best = d; }
    }
    if (!best) return null;
    const f = best.f, nx = Math.sin(f.ry), nz = Math.cos(f.ry);
    const side = (c.x - f.x) * nx + (c.z - f.z) * nz > 0 ? 1 : -1;
    // only if the counter is actually enclosed: a wall between the counter and the street
    return { d: best, in: { x: f.x + nx * side * 1.2, z: f.z + nz * side * 1.2 }, out: { x: f.x - nx * side * 1.6, z: f.z - nz * side * 1.6 }, y: f.y };
  }
}
