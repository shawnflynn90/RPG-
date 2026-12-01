// Quests from townsfolk. People with a favour to ask have a "!" over their heads; talk to them to hear it.
// Each quest has steps (bring something, hunt something, build or make something, carry a letter) and
// pays in gold, experience and goodwill. New favours turn up as you finish old ones.
import * as THREE from 'three';
import { ITEMS } from '../items/Items.js';
import { SKILLS } from './Skills.js';

const T = {
  firewood: { title: 'Firewood for the Winter', jobs: ['townsfolk', 'labourer', 'farmer'], old: true,
    text: (n) => `My old bones can't swing an axe like they used to, and the nights are getting cold. Could you bring me 8 pieces of firewood? Split a log with an axe and you'll have plenty.`,
    steps: [{ type: 'deliver', item: 'firewood', n: 8 }], reward: { gold: 45, xp: { woodcutting: 40 }, rep: 4 } },
  flour: { title: 'The Baker\'s Shortage', jobs: ['baker'],
    text: () => 'The mill\'s broken and I\'ve no flour for tomorrow\'s loaves. Bring me 4 sacks of flour? Grind wheat at a millstone, three sheaves a sack.',
    steps: [{ type: 'deliver', item: 'flour', n: 4 }], reward: { gold: 60, xp: { farming: 40 }, items: { bread: 3 }, rep: 4 } },
  wolves: { title: 'Wolves at the Fold', jobs: ['farmer', 'woodcutter'],
    text: () => 'Wolves have been taking lambs from the edge of the woods. They come out at night, deep in the forest. Kill three of them and you\'ll have my thanks, and coin.',
    steps: [{ type: 'kill', kind: 'wolf', n: 3 }], reward: { gold: 90, xp: { combat: 60, hunting: 40 }, rep: 6 } },
  home: { title: 'A Home of Your Own', jobs: ['reeve'],
    text: () => 'Every newcomer should have a roof over their head. Build yourself a house (walls, a door and a roof), or buy one of the empty ones in town. Come back when you have a home.',
    steps: [{ type: 'home' }], reward: { gold: 120, xp: { building: 60 }, rep: 6 } },
  business: { title: 'Open for Business', jobs: ['innkeeper', 'shopkeeper'],
    text: () => 'The valley could use another good shop. Set up a counter of your own, stock it, and make ten sales. I\'d like to see a newcomer make a go of it.',
    steps: [{ type: 'sales', n: 10 }], reward: { gold: 100, xp: { trading: 60 }, rep: 5 } },
  apprentice: { title: 'The Smith\'s Apprentice', jobs: ['smith'],
    text: () => 'Want to learn the trade? Smelt three iron bars in a furnace (two ore a bar), then forge any tool at an anvil. Show me you can do it and I\'ll pay you for your trouble.',
    steps: [{ type: 'make', item: 'iron_ingot', n: 3 }, { type: 'craftAt', station: 'anvil', n: 1 }], reward: { gold: 80, xp: { smithing: 80 }, items: { knife: 1 }, rep: 4 } },
  locket: { title: 'The Lost Locket', jobs: ['townsfolk', 'vendor', 'server'], female: true,
    text: (n, q) => `I lost my mother's silver locket picking mushrooms in the woods ${q.where}. It's all I have of her. Would you look for it? I've marked roughly where on your map.`,
    steps: [{ type: 'find', item: 'locket' }], reward: { gold: 70, xp: { hunting: 20 }, rep: 8 } },
  feast: { title: 'A Feast for the Tavern', jobs: ['innkeeper'],
    text: () => 'There\'s a wedding party booked and my cook\'s run off. I need three hearty stews and two pies, any kind. Can you cook?',
    steps: [{ type: 'deliver', item: 'stew', n: 3 }, { type: 'deliver', item: ['berry_pie', 'apple_pie', 'fish_pie'], n: 2 }], reward: { gold: 150, xp: { cooking: 90 }, rep: 6 } },
  fish: { title: 'Fresh Catch', jobs: ['vendor', 'fisher'],
    text: () => 'My nets came up empty all week. Bring me five fresh fish and I\'ll pay fair.',
    steps: [{ type: 'deliver', item: 'raw_fish', n: 5 }], reward: { gold: 45, xp: { fishing: 45 }, rep: 3 } },
  timber: { title: 'Timber for the Carpenter', jobs: ['carpenter'],
    text: () => 'I\'ve a roof to frame and no timber. Six good logs, if you can carry them.',
    steps: [{ type: 'deliver', item: 'log', n: 6 }], reward: { gold: 50, xp: { woodcutting: 40 }, rep: 3 } },
  boars: { title: 'Boar Trouble', jobs: ['guard'],
    text: () => 'Wild boars have been tearing up the fields outside town. Take a sword or an axe to two of them. Careful: they charge when hurt.',
    steps: [{ type: 'kill', kind: 'boar', n: 2 }], reward: { gold: 70, xp: { combat: 50 }, rep: 5 } },
  ale: { title: 'Ale for the Tavern', jobs: ['server'],
    text: () => 'We\'re down to the last barrel. Brew us some ale: four sheaves of wheat in a brewing keg makes three tankards. Bring six.',
    steps: [{ type: 'deliver', item: 'ale', n: 6 }], reward: { gold: 70, xp: { cooking: 50 }, rep: 4 } },
  glowcaps: { title: 'Glowcaps for the Apothecary', jobs: ['herbalist'],
    text: () => 'I\'m out of glowcaps. They grow in the deepest, darkest parts of the forest and you can spot them at night by their light. Bring me four?',
    steps: [{ type: 'deliver', item: 'glowcap', n: 4 }], reward: { gold: 60, xp: { alchemy: 50 }, items: { potion_nightsight: 1 }, rep: 4 } },
  remedy: { title: 'A Remedy for the Sick', jobs: ['herbalist'],
    text: () => 'Half the village has a fever and I can\'t brew fast enough. Make two healing draughts at an alchemy table and bring them here. Herbs and hearthmoss both have healing in them.',
    steps: [{ type: 'deliver', item: 'potion_heal', n: 2 }], reward: { gold: 90, xp: { alchemy: 70 }, rep: 6 } },
  bandits: { title: 'Bandits on the Roads', jobs: ['guard'],
    text: (n, q) => `There's a bandit camp ${q.where}, ${q.campName}. They've been robbing travellers. Clear it out and the town will pay you well. Mind yourself: there are a fair few of them, and their chief is a brute.`,
    steps: [{ type: 'clear' }], reward: { gold: 160, xp: { combat: 90, stealth: 30 }, rep: 8 } },
  letter: { title: 'A Letter to Deliver', jobs: ['reeve', 'townsfolk', 'shopkeeper', 'farmer'], courier: true,
    text: (n, q) => `Would you carry this letter to ${q.toName} in ${q.toTown}? It's important, and the roads are long. They'll pay you on delivery.`,
    steps: [{ type: 'carry' }], reward: { gold: 30, xp: { trading: 25 }, rep: 3 } },
};

export class Quests {
  constructor(game) {
    this.game = game;
    this.list = [];       // all quests that have been offered: offered / active / done
    this.marks = new Map();
  }

  // hand out the first favours: a different set in each town
  assign() {
    if (this.list.length) return;
    const g = this.game;
    g.world.towns.forEach((t, ti) => {
      const info = g.towns.byTown.get(t.id);
      const keys = ti === 0 ? ['firewood', 'home', 'apprentice', 'flour', 'business', 'locket', 'wolves', 'feast', 'glowcaps', 'bandits', 'letter'] : Object.keys(T).filter((k, i) => (i + ti * 3) % 4 === 0 || k === 'letter');
      for (const k of keys) this.offer(k, info);
    });
  }

  offer(key, info) {
    const def = T[key], g = this.game;
    const taken = new Set(this.list.filter((q) => q.state !== 'done').map((q) => q.giver));
    const cands = info.people.filter((n) => def.jobs.includes(n.job) && !taken.has(n.id) && (!def.old || n.age === 'old' || true) && (!def.female || n.female));
    if (!cands.length) return null;
    const n = cands[(info.town.idx * 7 + key.length) % cands.length];
    const q = { id: `${key}:${n.id}:${this.list.length}`, key, title: def.title, giver: n.id, giverName: n.name, town: info.town.id, state: 'offered', steps: def.steps.map((s) => ({ ...s, have: 0 })), reward: def.reward };
    if (key === 'locket') {
      // somewhere in the nearest woods
      const t = info.town;
      for (let k = 0; k < 200; k++) {
        const a = (k * 2.4) % 6.28, r = t.R + 90 + (k % 7) * 30;
        const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
        if (g.world.forestMask(x, z) > 0.4 && g.world.height(x, z) > 2) { q.spot = { x, z }; break; }
      }
      if (!q.spot) q.spot = { x: t.x + t.R + 120, z: t.z };
      const DIRN = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
      q.where = `to the ${DIRN[Math.round(((Math.atan2(q.spot.z - t.z, q.spot.x - t.x) + 6.283) % 6.283) / 0.785) % 8]} of town`;
    }
    if (key === 'bandits') {
      const t = info.town, camps = g.bandits?.camps || [];
      const c = [...camps].sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
      if (!c) return null;
      q.camp = c.id; q.campName = c.name; q.spot = { x: c.x, z: c.z };
      const DIRN = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
      q.where = `${(Math.hypot(c.x - t.x, c.z - t.z) / 1000).toFixed(1)} km to the ${DIRN[Math.round(((Math.atan2(c.z - t.z, c.x - t.x) + 6.283) % 6.283) / 0.785) % 8]}`;
      q.steps[0].camp = c.id;
    }
    if (key === 'letter') {
      const others = g.towns.people.filter((p) => p.town !== info.town.id && p.job !== 'guard' && !p.visitor);
      const to = others[(info.town.idx * 13 + 5) % others.length];
      q.to = to.id; q.toName = to.name; q.toTown = g.world.towns.find((tt) => tt.id === to.town).name;
      const d = Math.hypot(g.world.towns.find((tt) => tt.id === to.town).x - info.town.x, g.world.towns.find((tt) => tt.id === to.town).z - info.town.z);
      q.reward = { ...def.reward, gold: def.reward.gold + Math.round(d / 60) };
    }
    q.text = def.text(n, q);
    this.list.push(q);
    return q;
  }

  forNpc(n) { return this.list.filter((q) => q.giver === n.id && q.state !== 'done'); }
  deliverTo(n) { return this.list.find((q) => q.key === 'letter' && q.state === 'active' && q.to === n.id); }
  active() { return this.list.filter((q) => q.state === 'active'); }

  accept(q) {
    const g = this.game;
    q.state = 'active';
    if (q.key === 'sales' || q.steps.some((s) => s.type === 'sales')) q.steps.forEach((s) => { if (s.type === 'sales') s.start = g.stats.sales || 0; });
    if (q.key === 'letter') g.inv.add('letter');
    if (q.key === 'locket' && !g.props.list.some((p) => p.type === 'locket')) {
      const y = g.world.height(q.spot.x, q.spot.z);
      g.props.spawn('locket', q.spot.x, y + 0.05, q.spot.z, 0, { rest: true, data: { quest: q.id } });
    }
    g.ui.toast(`New quest: ${q.title}`);
    g.audio.chime();
    this.refresh();
  }

  // ---------- progress ----------
  event(type, data) {
    for (const q of this.active()) {
      for (const s of q.steps) {
        if (type === 'kill' && s.type === 'kill' && s.kind === data.kind) s.have = Math.min(s.n, s.have + 1);
        if (type === 'make' && s.type === 'make' && s.item === data.item) s.have = Math.min(s.n, s.have + (data.n || 1));
        if (type === 'craft' && s.type === 'craftAt' && s.station === data.station) s.have = Math.min(s.n, s.have + 1);
        if (type === 'clear' && s.type === 'clear' && s.camp === data.camp) s.have = 1;
      }
    }
    this.refresh();
  }

  stepDone(q, s) {
    const g = this.game;
    switch (s.type) {
      case 'deliver': return this.count(s.item) >= s.n;
      case 'kill': case 'make': case 'craftAt': return s.have >= s.n;
      case 'clear': return s.have >= 1;
      case 'sales': return (g.stats.sales || 0) - (s.start || 0) >= s.n;
      case 'find': return g.inv.count(s.item) > 0;
      case 'carry': return false;
      case 'home': return [...g.building.houses.values()].some((h) => h.owner === 'player') || this.builtHome();
      default: return false;
    }
  }

  count(item) {
    const g = this.game;
    if (Array.isArray(item)) return item.reduce((a, k) => a + g.inv.count(k), 0);
    return g.inv.count(item);
  }

  builtHome() {
    const g = this.game;
    let door = 0, roof = 0, wall = 0;
    for (const p of g.building.pieces.values()) if (!p.town) { if (p.type === 'doorway') door++; else if (p.type === 'roof') roof++; else if (['wall', 'window', 'stonewall'].includes(p.type)) wall++; }
    return door && roof >= 2 && wall >= 3;
  }

  ready(q) { return q.state === 'active' && q.steps.every((s) => this.stepDone(q, s)); }

  progressText(q, s) {
    const g = this.game;
    const name = (it) => (Array.isArray(it) ? 'pies' : ITEMS[it].name.toLowerCase().replace('draught', 'draughts'));
    switch (s.type) {
      case 'deliver': return `Bring ${s.n} ${name(s.item)} to ${q.giverName} (${Math.min(s.n, this.count(s.item))}/${s.n})`;
      case 'kill': return `Kill ${s.n} ${s.kind}s (${s.have}/${s.n})`;
      case 'make': return `Make ${s.n} ${name(s.item)} (${s.have}/${s.n})`;
      case 'craftAt': return `Forge something at an anvil (${s.have}/${s.n})`;
      case 'sales': return `Make ${s.n} sales in your own shop (${Math.min(s.n, (g.stats.sales || 0) - (s.start || 0))}/${s.n})`;
      case 'find': return g.inv.count(s.item) ? `Return the locket to ${q.giverName}` : 'Find the locket in the woods (marked on your map)';
      case 'carry': return `Take the letter to ${q.toName} in ${q.toTown}`;
      case 'home': return 'Build a house with walls, a door and a roof, or buy one';
      case 'clear': return s.have ? `Return to ${q.giverName}` : `Clear out ${q.campName} (marked on your map)`;
      default: return '';
    }
  }

  // turn a finished quest in to its giver (or a letter to its recipient)
  complete(q) {
    const g = this.game;
    for (const s of q.steps) {
      if (s.type === 'deliver') {
        let need = s.n;
        for (const it of Array.isArray(s.item) ? s.item : [s.item]) { const k = Math.min(need, g.inv.count(it)); g.inv.take(it, k); need -= k; }
      }
      if (s.type === 'find') g.inv.take(s.item, 1);
    }
    if (q.key === 'letter') g.inv.take('letter', 1);
    q.state = 'done';
    const r = q.reward;
    g.gold += r.gold || 0;
    for (const [k, v] of Object.entries(r.xp || {})) g.skills.add(k, v);
    for (const [k, v] of Object.entries(r.items || {})) g.give(k, v);
    if (r.rep) g.law.addRep(q.town, r.rep);
    const giver = g.towns.people.find((p) => p.id === q.giver);
    if (giver) g.minds.feel(giver, { anger: -3, fear: -2, trust: 3 }, `The newcomer helped me: ${q.title}.`);
    g.minds.rumor(q.town, 'help', true, 'the help');
    g.stats.quests = (g.stats.quests || 0) + 1;
    g.audio.coins(); g.audio.chime();
    g.ui.toast(`Quest complete: ${q.title}. +${r.gold} gold${Object.keys(r.xp || {}).length ? ', ' + Object.entries(r.xp).map(([k, v]) => `+${v} ${SKILLS[k].name}`).join(', ') : ''}`);
    g.goal('quest');
    // somebody else in town will have something new
    const info = g.towns.byTown.get(q.town);
    const next = Object.keys(T).filter((k) => !this.list.some((x) => x.key === k && x.town === q.town && x.state !== 'done'));
    if (next.length) this.offer(next[(g.sky.day + this.list.length) % next.length], info);
    this.refresh();
  }

  // ---------- markers over heads ----------
  markTexture(ch, col) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    x.font = 'bold 54px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = 'rgba(40,25,10,0.9)'; x.strokeText(ch, 32, 34);
    x.fillStyle = col; x.fillText(ch, 32, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true });
  }

  refresh() { this.dirty = true; }

  update() {
    const g = this.game;
    if (!this.mats) this.mats = { offer: this.markTexture('!', '#ffd45a'), ready: this.markTexture('?', '#ffd45a'), letter: this.markTexture('✉', '#ffffff'), story: this.markTexture('★', '#ffcc33') };
    for (const n of g.people.active) {
      if (!n.body) continue;
      const qs = this.forNpc(n);
      let kind = null;
      if (qs.some((q) => this.ready(q))) kind = 'ready';
      else if (qs.some((q) => q.state === 'offered')) kind = 'offer';
      else if (this.deliverTo(n)) kind = 'letter';
      else if (g.story?.wants(n)) kind = 'story';
      if (n.down || n.hostile) kind = null;
      if (kind !== n.markKind) {
        if (n.mark) { n.body.grp.remove(n.mark); n.mark = null; }
        if (kind) { n.mark = new THREE.Sprite(this.mats[kind]); n.mark.scale.set(0.45, 0.45, 1); n.mark.position.y = 2.25; n.body.grp.add(n.mark); }
        n.markKind = kind;
      }
      if (n.mark && !n.body.grp.children.includes(n.mark)) { n.markKind = null; n.mark = null; }
    }
  }

  serialize() { return this.list; }
  load(s) { this.list = s || []; }
}
