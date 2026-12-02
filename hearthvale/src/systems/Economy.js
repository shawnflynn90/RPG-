// Money: what the merchants sell and buy, the jobs posted on town notice boards, and the shops you run
// yourself (put a counter somewhere, stock it, open up, and customers come).
import { identityOf } from '../build/Identity.js';
import { ITEMS, recipesAt } from '../items/Items.js';

// people you can hire for your shops
export const ROLES = {
  shopkeeper: { name: 'Shopkeeper', wage: 12, desc: 'Opens up and minds the counter, restocks it from your chests and barrels nearby, and brings in more customers' },
  cook: { name: 'Cook', wage: 15, desc: 'Cooks at your stove, oven or campfire nearby with ingredients (and firewood) from your chests, and puts the dishes on the counter' },
  farmhand: { name: 'Farmhand', wage: 10, desc: 'Harvests and replants your crops near the shop and stores what they pick in your chests' },
};

export const SHOP_STOCK = {
  store: ['leather_cap', 'leather_boots', 'fur_cloak', 'clay_jar', 'candle', 'mug', 'book', 'plate', 'bowl', 'bucket', 'bread', 'apple', 'potato', 'carrot', 'wheat_seeds', 'carrot_seeds', 'firewood', 'plank', 'stick', 'stone', 'rope', 'torch', 'lantern', 'fishing_rod', 'hoe', 'chest', 'barrel', 'crate', 'chair', 'table', 'bed', 'rug', 'flowers', 'counter', 'sign', 'wicker_basket', 'carved_figure', 'honey_jar', 'cabbage_seeds', 'onion_sets'],
  smith: ['iron_ingot', 'iron_ore', 'axe', 'pickaxe', 'hammer', 'hoe', 'knife', 'sword', 'iron_helm', 'chainmail', 'wooden_shield', 'iron_shield', 'lantern', 'anvil', 'stove', 'furnace', 'iron_boots', 'scale_mail', 'padded_jerkin'],
  baker: ['bread', 'berry_pie', 'apple_pie', 'flour', 'wheat', 'wheat_seeds', 'oven', 'quern', 'herb_bread', 'porridge'],
  carpenter: ['plank', 'log', 'stick', 'rope', 'workbench', 'tanning_rack', 'keg', 'chair', 'stool', 'table', 'bench', 'bed', 'chest', 'barrel', 'crate', 'shelf', 'counter', 'sign'],
  innkeeper: ['stew', 'roast_meat', 'cooked_fish', 'bread', 'mushroom_soup', 'fish_chowder', 'apple_pie', 'ale', 'cider', 'onion_soup', 'cabbage_soup', 'shepherds_pie', 'spiced_cider', 'mulled_wine', 'herbal_tea'],
  server: ['stew', 'roast_meat', 'bread', 'ale'],
  reeve: [],
  stablemaster: ['carrot', 'apple', 'haybale', 'rope'],
  apothecary: ['potion_heal', 'potion_stamina', 'potion_swift', 'potion_nightsight', 'chamomile', 'moss', 'river_mint', 'mountain_sage', 'glowcap', 'snowbell', 'bloodroot', 'quartz', 'alchemy_table', 'clay_jar', 'candle'],
  produce: ['apple', 'carrot', 'potato', 'berries', 'herbs', 'wheat_seeds', 'carrot_seeds', 'cabbage_seeds', 'onion_sets', 'cabbage', 'onion', 'sapling', 'pine_cone'],
  grocer: ['bread', 'egg', 'flour', 'potato', 'wheat', 'mushroom'],
  fishmonger: ['raw_fish', 'cooked_fish', 'fishing_rod', 'raw_meat', 'hide', 'leather'],
  // out on the roads
  hermit: ['potion_heal', 'potion_regen', 'potion_calm', 'potion_nightsight', 'lavender', 'sunpetal', 'nightshade', 'frost_lichen', 'honeycomb', 'herbal_tea', 'book_almanac', 'book_kindling', 'book_stones', 'candle'],
  hunter: ['hide', 'leather', 'wolf_pelt', 'raw_meat', 'roast_meat', 'knife', 'fur_cloak', 'leather_boots', 'leather_cap', 'bear_claw', 'wolf_fang', 'book_tracks', 'potion_stamina', 'torch', 'fox_pelt', 'fur_hat', 'hunter_cloak'],
  fisher: ['raw_fish', 'cooked_fish', 'smoked_fish', 'salt', 'fishing_rod', 'river_mint', 'book_fishing', 'rope', 'trout', 'eel', 'grilled_trout', 'fish_skewer'],
  waystation: ['hunters_stew', 'stew', 'bread', 'honey_cake', 'ale', 'mead', 'cider', 'roast_meat', 'smoked_fish', 'torch', 'potion_heal'],
  farm: ['wheat', 'carrot', 'potato', 'cabbage', 'onion', 'egg', 'cheese', 'raw_meat', 'wheat_seeds', 'carrot_seeds', 'cabbage_seeds', 'onion_sets', 'hide', 'haybale', 'apple', 'feather', 'honey_jar'],
  brewery: ['ale', 'cider', 'mead', 'wine', 'keg', 'barrel', 'mug', 'bread', 'spiced_cider'],
  apiary: ['honeycomb', 'honey_jar', 'mead', 'candle', 'honey_cake', 'porridge', 'potion_regen'],
  spa: ['herbal_tea', 'potion_regen', 'potion_stamina', 'lavender', 'honey_cake', 'salt', 'candle'],
  mill: ['flour', 'wheat', 'wheat_seeds', 'bread', 'quern'],
  lumber: ['log', 'plank', 'firewood', 'stick', 'axe', 'rope', 'workbench'],
  peddler: ['treasure_map', 'necklace', 'silver_amulet', 'lantern', 'rope', 'book_seventowns', 'book_redhand', 'book_thief', 'book_hearthtable', 'potion_swift', 'potion_shadow', 'mace', 'iron_shield', 'salt', 'candle'],
};
// the towns' traders carry a little of the wider world too
SHOP_STOCK.store.push('book_seventowns', 'book_timber', 'book_farmyear', 'salt', 'honeycomb');
SHOP_STOCK.smith.push('mace', 'silver_ingot', 'book_smithsecret');
SHOP_STOCK.apothecary.push('lavender', 'sunpetal', 'salt', 'potion_regen', 'potion_calm', 'book_almanac');
SHOP_STOCK.innkeeper.push('mead', 'honey_cake', 'hunters_stew', 'book_longwinter', 'book_hearthtable');
SHOP_STOCK.stablemaster.push('book_horses');
SHOP_STOCK.fishmonger.push('salt', 'smoked_fish');
// what each kind of trader will buy from you
// goods whose price swings with the day's market
const MARKET = [
  { name: 'fish', items: ['raw_fish', 'trout', 'eel', 'pike', 'cooked_fish', 'smoked_fish', 'grilled_trout'] },
  { name: 'timber', items: ['log', 'plank', 'firewood', 'stick'] },
  { name: 'grain and bread', pl: true, items: ['wheat', 'flour', 'bread', 'herb_bread'] },
  { name: 'iron', items: ['iron_ore', 'iron_ingot'] },
  { name: 'meat', items: ['raw_meat', 'roast_meat', 'sausage'] },
  { name: 'vegetables', pl: true, items: ['carrot', 'potato', 'cabbage', 'onion'] },
  { name: 'ale and cider', pl: true, items: ['ale', 'cider', 'mead', 'spiced_cider'] },
  { name: 'herbs', pl: true, items: ['herbs', 'chamomile', 'moss', 'lavender', 'glowcap'] },
  { name: 'hides and leather', pl: true, items: ['hide', 'leather', 'wolf_pelt', 'fox_pelt'] },
  { name: 'stone', items: ['stone'] },
];

const BUYS = {
  store: (d) => d.cat !== 'quest',
  smith: (d) => ['iron_ore', 'iron_ingot', 'stone'].includes(d.id) || d.cat === 'tool' || d.cat === 'gear',
  baker: (d) => ['wheat', 'flour', 'berries', 'apple', 'egg'].includes(d.id) || d.cat === 'dish',
  carpenter: (d) => ['log', 'plank', 'stick', 'firewood'].includes(d.id) || d.cat === 'furniture' || d.cat === 'station',
  innkeeper: (d) => d.cat === 'food' || d.cat === 'dish' || d.cat === 'crop',
  server: (d) => d.cat === 'dish',
  produce: (d) => d.cat === 'food' || d.cat === 'crop' || d.cat === 'seed',
  grocer: (d) => d.cat === 'food' || d.cat === 'crop' || d.cat === 'dish',
  fishmonger: (d) => ['raw_fish', 'cooked_fish', 'raw_meat', 'hide', 'leather'].includes(d.id),
  reeve: () => false,
  stablemaster: (d) => ['carrot', 'apple', 'wheat', 'haybale', 'rope', 'leather'].includes(d.id),
  apothecary: (d) => d.cat === 'reagent' || d.cat === 'potion' || ['herbs', 'mushroom', 'berries'].includes(d.id),
  hermit: (d) => d.cat === 'reagent' || d.cat === 'potion' || d.cat === 'book' || ['herbs', 'mushroom'].includes(d.id),
  hunter: (d) => ['hide', 'leather', 'wolf_pelt', 'white_pelt', 'raw_meat', 'bear_claw', 'wolf_fang', 'troll_tusk'].includes(d.id),
  fisher: (d) => ['raw_fish', 'cooked_fish', 'smoked_fish', 'salt'].includes(d.id),
  waystation: (d) => d.cat === 'food' || d.cat === 'dish' || d.cat === 'crop',
  peddler: (d) => d.cat !== 'quest' && d.cat !== 'scenery',
  farm: (d) => ['wheat_seeds', 'carrot_seeds', 'potato', 'haybale', 'bucket', 'hoe'].includes(d.id),
  brewery: (d) => ['wheat', 'apple', 'honeycomb', 'berries', 'mug'].includes(d.id),
  apiary: (d) => ['honeycomb', 'flowers', 'berries', 'lavender', 'clay_jar', 'candle'].includes(d.id),
  spa: (d) => ['lavender', 'herbs', 'chamomile', 'salt', 'honeycomb'].includes(d.id),
  mill: (d) => ['wheat'].includes(d.id),
  lumber: (d) => d.cat === 'dish' || d.cat === 'food',
};
const SHOP_OF_JOB = { stablemaster: 'stablemaster', herbalist: 'apothecary', shopkeeper: 'store', smith: 'smith', baker: 'baker', carpenter: 'carpenter', innkeeper: 'innkeeper', server: 'server', reeve: 'reeve' };

export const buyPrice = (id) => Math.max(1, Math.ceil(ITEMS[id].value * 1.3));
export const sellPrice = (id) => Math.max(1, Math.floor(ITEMS[id].value * 0.55));

export class Economy {
  constructor(game) {
    this.game = game;
    this.stock = new Map();
    this.contracts = new Map(); // town id -> []
    this.day = -1;
  }

  shopOf(n) { return n.wildShop || (n.stall ? n.shop : SHOP_OF_JOB[n.job] || null); }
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
  priceBuy(n, id) { const g = this.game; return Math.max(1, Math.ceil(ITEMS[id].value * 1.3 * g.skills.buyMult() * g.law.priceMult(n.town) * g.alchemy.priceBuy() * this.marketMult(n.town, id, true))); }
  priceSell(n, id) { const g = this.game; return Math.max(1, Math.floor(ITEMS[id].value * 0.55 * g.skills.sellMult() / g.law.priceMult(n.town) * g.alchemy.priceSell() * this.marketMult(n.town, id, false))); }

  // ---------- the day's market: one thing short in each town (dear), one thing plentiful (cheap) ----------
  market(townId) {
    const t = this.game.world.towns.find((x) => x.id === townId);
    if (!t) return null;
    const day = this.day ?? this.game.sky.day;
    const key = `${townId}:${day}`;
    if (this.marketCache?.key === key) return this.marketCache.m;
    const h = (k) => { let v = (day * 2654435761 + t.idx * 40503 + k * 97) >>> 0; v ^= v >>> 13; v = Math.imul(v, 1274126177) >>> 0; return (v >>> 0) / 4294967296; };
    const i = Math.floor(h(1) * MARKET.length);
    let j = Math.floor(h(2) * MARKET.length); if (j === i) j = (j + 1) % MARKET.length;
    const m = { short: MARKET[i], glut: MARKET[j], town: t };
    this.marketCache = { key, m };
    return m;
  }

  marketMult(townId, id, buying) {
    const m = townId && this.market(townId);
    if (!m) return 1;
    // what the town lives by is always cheap there; what it lacks is always dear; the market town haggles kindest
    const who = identityOf(this.game, townId);
    let k = 1;
    if (who?.cheap && MARKET.find((x) => x.name === who.cheap)?.items.includes(id)) k *= buying ? 0.82 : 0.8;
    if (who?.dear && MARKET.find((x) => x.name === who.dear)?.items.includes(id)) k *= buying ? 1.15 : 1.25;
    if (who?.id === 'market') k *= buying ? 0.95 : 1.05;
    if (m.short.items.includes(id)) return k * (buying ? 1.3 : 1.5);
    if (m.glut.items.includes(id)) return k * (buying ? 0.75 : 0.65);
    return k;
  }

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
    const caught = g.crime?.onSell(n, id);
    if (caught) { g.ui.closePanel(); return caught; }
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
    this.staff = [];
    this.workT = 0;
  }

  // ---------- staff ----------
  staffList() { return this.staff; }

  syncStaff() {
    const g = this.game;
    for (const n of this.staff) { n.workplace = null; n.role = null; }
    this.staff = [];
    for (const shop of this.shops()) {
      const list = shop.counter.data.staff || [];
      shop.counter.data.staff = list.filter((w) => {
        const n = g.towns.people.find((p) => p.id === w.npc);
        if (!n) return false;
        n.workplace = shop.counter; n.role = w.role; n.wage = w.wage;
        this.staff.push(n);
        return true;
      });
    }
  }

  canHire(n) {
    return !n.visitor && !n.workplace && n.age !== 'child' && !['guard', 'reeve', 'innkeeper', 'server', 'smith', 'baker', 'carpenter', 'shopkeeper', 'herbalist', 'vendor', 'stablemaster', 'master', 'priest'].includes(n.job) && !n.post;
  }

  hire(n, counter, role) {
    const g = this.game;
    const d = counter.data;
    d.staff = d.staff || [];
    d.staff.push({ npc: n.id, role, wage: ROLES[role].wage, since: g.sky.day });
    g.minds.feel(n, { trust: 1 }, `The newcomer hired me as a ${ROLES[role].name.toLowerCase()} at ${d.shop.name}.`);
    this.syncStaff();
    n.planKey = null;
  }

  dismiss(n, quit) {
    const g = this.game;
    for (const shop of this.shops()) shop.counter.data.staff = (shop.counter.data.staff || []).filter((w) => w.npc !== n.id);
    if (!quit) g.minds.feel(n, { anger: 1, trust: -1 }, 'The newcomer let me go from their shop.');
    n.workplace = null; n.planKey = null;
    this.syncStaff();
  }

  // where someone stands while working
  workSpot(n, hour) {
    const c = n.workplace;
    if (!c || c.held) return null;
    const fx = Math.sin(c.rot), fz = Math.cos(c.rot);
    if (n.role === 'cook') {
      const st = this.near(c, 12, (p) => p.def.fire && p.def.station !== 'furnace' && p.owner === 'player');
      if (st) return { x: st.x + Math.sin(st.rot) * 1.1, z: st.z + Math.cos(st.rot) * 1.1, y: st.y, pose: 'chore', face: st.rot + Math.PI, key: 'cook' };
    }
    if (n.role === 'farmhand') {
      const plots = [...this.game.farming.plots.values()].filter((pl) => pl.owner === 'player' && Math.hypot(pl.x - c.x, pl.z - c.z) < 50);
      if (plots.length) { const pl = plots[Math.floor(hour * 2) % plots.length]; return { x: pl.x + 0.8, z: pl.z, y: pl.y, pose: 'work', face: -Math.PI / 2, key: `farm${Math.floor(hour * 2)}` }; }
    }
    return { x: c.x - fx * 0.85, z: c.z - fz * 0.85, y: c.y, pose: 'shop', face: c.rot, key: 'counter' };
  }

  near(c, r, test) {
    let best = null, bd = r;
    this.game.props.near(c.x, c.z, r, (p) => { if (p === c || p.held || !test(p)) return; const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < bd) { bd = d; best = p; } });
    return best;
  }

  stores(c) {
    const out = [];
    this.game.props.near(c.x, c.z, 12, (p) => { if (p !== c && p.def.container && p.owner === 'player' && p.type !== 'counter') { p.data = p.data || {}; p.data.items = p.data.items || {}; out.push(p.data.items); } });
    return out;
  }

  takeFrom(stores, id, n) {
    let have = 0;
    for (const s of stores) have += s[id] || 0;
    if (have < n) return false;
    for (const s of stores) { const k = Math.min(n, s[id] || 0); s[id] -= k; if (!s[id]) delete s[id]; n -= k; if (!n) break; }
    return true;
  }

  // one hour of work by everyone on the payroll
  workHour(hour) {
    const g = this.game;
    for (const shop of this.shops()) {
      const staff = shop.counter.data.staff || [];
      if (!staff.length) continue;
      const stores = this.stores(shop.counter);
      const order = { farmhand: 0, cook: 1, shopkeeper: 2 };
      const hasCook = staff.some((w) => w.role === 'cook');
      for (const w of [...staff].sort((a, b) => order[a.role] - order[b.role])) {
        if (w.role === 'shopkeeper') {
          shop.info.open = true;
          let count = this.stockCount(shop.items);
          for (const s of stores) for (const id of Object.keys(s)) {
            const d = ITEMS[id];
            if (!d || d.cat === 'tool' || d.cat === 'quest' || id === 'firewood' || count >= 30) continue;
            // with a cook on staff, leave the ingredients for the kitchen
            if (hasCook && !['dish', 'potion', 'goods'].includes(d.cat)) continue;
            const k = Math.min(s[id], 30 - count);
            shop.items[id] = (shop.items[id] || 0) + k; s[id] -= k; if (!s[id]) delete s[id]; count += k;
          }
        } else if (w.role === 'cook') {
          const st = this.near(shop.counter, 12, (p) => p.def.fire && p.def.station !== 'furnace' && p.owner === 'player');
          if (!st) continue;
          st.data = st.data || {};
          if (!(st.data.fuel > 0) && this.takeFrom(stores, 'firewood', 1)) g.stations.addFuel(st, 1);
          if (!(st.data.fuel > 0)) continue;
          const recipes = recipesAt(st.def.station).filter((r) => (r.lvl || 1) <= 3).sort((a, b) => ITEMS[b.out].value - ITEMS[a.out].value);
          for (let k = 0; k < 2; k++) {
            const r = recipes.find((rc) => Object.entries(rc.in).every(([id, n]) => stores.reduce((a, s) => a + (s[id] || 0), 0) >= n));
            if (!r) break;
            for (const [id, n] of Object.entries(r.in)) this.takeFrom(stores, id, n);
            shop.items[r.out] = (shop.items[r.out] || 0) + r.n;
            st.data.fuel = Math.max(0, st.data.fuel - 0.5);
            st.data.lit = 20;
          }
        } else if (w.role === 'farmhand') {
          const c = shop.counter;
          for (const pl of g.farming.plots.values()) {
            if (pl.owner !== 'player' || Math.hypot(pl.x - c.x, pl.z - c.z) > 50) continue;
            if (pl.crop && g.farming.stage(pl, g.now()) >= 1) {
              const crop = pl.crop;
              const out = g.farming.harvest(pl);
              const box = stores[0] || shop.items;
              for (const [id, n] of out) box[id] = (box[id] || 0) + n;
              g.farming.plant(pl, crop, g.now());
            }
          }
        }
      }
    }
  }

  // wages are paid each morning, from the shop's till first
  payday() {
    const g = this.game;
    for (const shop of this.shops()) {
      for (const w of [...(shop.counter.data.staff || [])]) {
        const n = g.towns.people.find((p) => p.id === w.npc);
        let owe = w.wage;
        const fromTill = Math.min(owe, shop.info.till); shop.info.till -= fromTill; owe -= fromTill;
        if (owe > 0 && g.gold >= owe) { g.gold -= owe; owe = 0; }
        if (owe > 0) {
          if (n) { g.minds.feel(n, { anger: 3, trust: -3 }, 'The newcomer could not pay my wages, so I quit.'); this.dismiss(n, true); }
          g.ui.toast(`${n?.name || 'A worker'} quit: you couldn't pay their wage.`);
        } else if (n) g.minds.feel(n, { trust: 0.3 });
      }
    }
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
    this.workT += gameHours;
    while (this.workT >= 1) { this.workT -= 1; if (hour >= 8 && hour < 19) this.workHour(hour); }
    for (const shop of this.shops()) {
      const s = shop.info;
      if (!s.open || hour < 7 || hour > 21 || !this.stockCount(shop.items)) continue;
      const keeper = (shop.counter.data.staff || []).some((w) => w.role === 'shopkeeper') ? 1.4 : 1;
      const rate = keeper * 2.2 * this.appeal(shop) * Math.max(0.15, 1.6 - s.markup * 0.6) * (g.skills.level('trading') >= 5 ? 1.25 : 1); // customers per game hour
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
