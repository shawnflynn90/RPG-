// Alchemy. Every ingredient has two hidden properties. Taste one to learn its first property; brew two
// or three together at an alchemy table and any property they share becomes a potion (and you learn it).
// Different ingredients grow in different places: meadows, forest edges, deep woods, shores, mountain
// slopes, the snow line; some come from wolves, hens or the rocks you mine.
import { ITEMS } from '../items/Items.js';

export const EFFECTS = {
  heal: { name: 'Restore health', potion: 'potion_heal', secs: 0 },
  stamina: { name: 'Tireless', potion: 'potion_stamina', secs: 150 },
  swift: { name: 'Swiftness', potion: 'potion_swift', secs: 120 },
  strength: { name: 'Strength', potion: 'potion_strength', secs: 120 },
  nightsight: { name: 'Nightsight', potion: 'potion_nightsight', secs: 300 },
  fortune: { name: 'Fortune', potion: 'potion_fortune', secs: 240 },
  burden: { name: 'Packmule', potion: 'potion_burden', secs: 300 },
  growth: { name: 'Growth', potion: 'potion_growth', secs: 0 },
  regen: { name: 'Mending', potion: 'potion_regen', secs: 120 },
  ironskin: { name: 'Ironskin', potion: 'potion_ironskin', secs: 150 },
  shadow: { name: 'Shadowed', potion: 'potion_shadow', secs: 120 },
  calm: { name: 'Calm', potion: 'potion_calm', secs: 240 },
  bane: { name: 'Bane-oiled blade', potion: 'potion_bane', secs: 150 },
};

export const REAGENTS = {
  herbs: { props: ['heal', 'stamina'], where: 'Meadows and woods everywhere' },
  chamomile: { props: ['stamina', 'fortune'], where: 'Sunny meadows' },
  moss: { props: ['heal', 'growth'], where: 'Forest floor' },
  glowcap: { props: ['nightsight', 'heal'], where: 'Deep, dark forest (they glow at night)' },
  snowbell: { props: ['swift', 'nightsight'], where: 'High mountains, near the snow' },
  mountain_sage: { props: ['swift', 'fortune'], where: 'Rocky mountain slopes' },
  river_mint: { props: ['stamina', 'burden'], where: 'Lake and sea shores' },
  bloodroot: { props: ['strength', 'growth'], where: 'Forest edges' },
  wolf_fang: { props: ['strength', 'swift'], where: 'Wolves' },
  quartz: { props: ['strength', 'nightsight'], where: 'Mining rocks high in the hills' },
  feather: { props: ['burden', 'fortune'], where: 'Village hens' },
  mushroom: { props: ['growth', 'burden'], where: 'Woods' },
  bear_claw: { props: ['strength', 'heal'], where: 'Bears, deep in the forests and hills' },
  nightshade: { props: ['shadow', 'bane'], where: 'The darkest, oldest woods' },
  sunpetal: { props: ['regen', 'fortune'], where: 'High sunny meadows above the farms' },
  lavender: { props: ['calm', 'stamina'], where: 'Meadows near the towns' },
  frost_lichen: { props: ['ironskin', 'nightsight'], where: 'Rocks at the snow line' },
  cave_pearl: { props: ['ironskin', 'fortune'], where: 'Deep in caves' },
  spider_silk: { props: ['shadow', 'burden'], where: 'Giant spiders in the caves' },
  bone_dust: { props: ['bane', 'ironskin'], where: 'Old bones from the crypts, ground in a quern' },
  honeycomb: { props: ['regen', 'stamina'], where: 'Wild hives in old trees at the forest edge' },
  salt: { props: ['calm', 'burden'], where: 'The salt pans by the sea; Saltmarsh traders' },
  troll_tusk: { props: ['strength', 'regen'], where: 'Trolls' },
};

export class Alchemy {
  constructor(game) {
    this.game = game;
    this.known = {};    // reagent -> [known properties]
    this.active = {};   // effect -> { t, power }
  }

  knows(item, prop) { return (this.known[item] || []).includes(prop); }
  learn(item, prop) { (this.known[item] = this.known[item] || []); if (!this.known[item].includes(prop)) this.known[item].push(prop); }

  // eating an ingredient tells you its first property you didn't know yet
  taste(item) {
    const r = REAGENTS[item];
    if (!r) return null;
    const unknown = r.props.find((p) => !this.knows(item, p));
    this.game.skills.add('alchemy', 3);
    if (!unknown) return `${ITEMS[item].name}: nothing new to learn by taste.`;
    if (this.known[item]?.length) return `${ITEMS[item].name} tastes of nothing more you can place. Brew with it to learn the rest.`;
    this.learn(item, unknown);
    return `You taste the ${ITEMS[item].name.toLowerCase()}: ${EFFECTS[unknown].name.toLowerCase()}.`;
  }

  // what these ingredients would make (only shared properties count)
  preview(items) {
    const count = {};
    for (const it of items) for (const p of REAGENTS[it]?.props || []) count[p] = (count[p] || 0) + 1;
    return Object.keys(count).filter((p) => count[p] >= 2).sort((a, b) => count[b] - count[a]);
  }

  brew(items) {
    const g = this.game;
    if (items.length < 2) return { err: 'Choose at least two ingredients.' };
    for (const it of items) if (!g.inv.count(it)) return { err: `You have no ${ITEMS[it].name.toLowerCase()}.` };
    for (const it of items) g.inv.take(it, 1);
    const shared = this.preview(items);
    g.stats.brewed = (g.stats.brewed || 0) + 1;
    if (!shared.length) {
      g.skills.add('alchemy', 4);
      g.audio.plop();
      return { fail: true, text: 'The mixture turns to grey sludge. These ingredients share nothing.' };
    }
    for (const p of shared) for (const it of items) if (REAGENTS[it].props.includes(p)) this.learn(it, p);
    const main = shared[0];
    const L = g.skills.level('alchemy');
    const n = 1 + (Math.random() < Math.min(0.5, (L - 1) * 0.05) + (L >= 10 ? 0.2 : 0) ? 1 : 0) + (items.length === 3 && shared.length >= 2 ? 1 : 0);
    g.skills.add('alchemy', 12 + shared.length * 6);
    g.quests.event('make', { item: EFFECTS[main].potion, n });
    g.audio.ding();
    return { potion: EFFECTS[main].potion, n, shared };
  }

  // ---------- drinking ----------
  power() { return 1 + (this.game.skills.level('alchemy') - 1) * 0.08; }

  drink(id) {
    const g = this.game, P = g.player;
    const eff = Object.entries(EFFECTS).find(([, e]) => e.potion === id);
    if (!eff) return null;
    const [k, e] = eff;
    const pw = this.power();
    if (k === 'heal') { P.health = Math.min(P.maxHealth, P.health + 60 * pw); return 'Warmth spreads through you. Your wounds close.'; }
    if (k === 'growth') return 'It tastes of soil and rain. Better poured on crops.';
    if (k === 'stamina') P.stamina = 100;
    this.active[k] = { t: e.secs * pw, power: pw };
    return `${e.name} for ${Math.round(e.secs * pw / 60 * 10) / 10} minutes.`;
  }

  on(k) { return this.active[k]?.t > 0; }
  speedMult() { return this.on('swift') ? 1.3 : 1; }
  strengthMult() { return this.on('strength') ? 1.5 : 1; }
  priceBuy() { return this.on('fortune') ? 0.85 : 1; }
  priceSell() { return this.on('fortune') ? 1.15 : 1; }
  carryBonus() { return this.on('burden') ? 30 : 0; }
  armorBonus() { return this.on('ironskin') ? 30 * (this.active.ironskin.power || 1) : 0; }
  stealthMult() { return this.on('shadow') ? 0.5 : 1; }
  baneMult(undead) { return this.on('bane') ? (undead ? 1.8 : 1.35) : 1; }
  // a blessing from a wayside shrine: a long, gentle version of a potion
  bless(k, secs) { this.active[k] = { t: secs, power: 0.7, blessing: true }; }

  update(dt) {
    const P = this.game.player;
    if (this.on('regen')) P.health = Math.min(P.maxHealth, P.health + dt * 1.5 * (this.active.regen.power || 1));
    for (const k in this.active) {
      const a = this.active[k];
      a.t -= dt;
      if (a.t <= 0) { delete this.active[k]; this.game.ui.toast(`${EFFECTS[k].name} wears off.`); }
    }
  }

  hud() {
    return Object.entries(this.active).map(([k, a]) => `${EFFECTS[k].name} ${Math.floor(a.t / 60)}:${String(Math.floor(a.t % 60)).padStart(2, '0')}`);
  }

  serialize() { return { known: this.known, active: this.active }; }
  load(s) { if (s) { this.known = s.known || {}; this.active = s.active || {}; } }
}
