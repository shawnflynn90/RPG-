// Skills that improve with use. Every swing, harvest, meal and sale earns experience in the matching
// skill; levels make you better at it (faster chopping, bigger harvests, better prices) and unlock recipes.
export const SKILLS = {
  woodcutting: { name: 'Woodcutting', how: 'Chop trees and split logs', perks: ['Each level: stronger axe blows', 'Level 4: an extra log from most trees', 'Level 8: two extra logs'] },
  mining: { name: 'Mining', how: 'Break rocks and ore', perks: ['Each level: stronger pickaxe blows', 'Level 4: more stone and ore per rock', 'Level 7: gems of ore from plain rocks'] },
  farming: { name: 'Farming', how: 'Till, plant, harvest and mill', perks: ['Each level: a better chance of a bigger harvest', 'Level 5: crops grow a quarter faster'] },
  fishing: { name: 'Fishing', how: 'Catch fish', perks: ['Each level: fish bite sooner and stay on longer', 'Level 5: sometimes two fish at once'] },
  hunting: { name: 'Hunting', how: 'Hunt animals and tan hides', perks: ['Level 3: extra meat', 'Level 5: a hide from every kill'] },
  cooking: { name: 'Cooking', how: 'Cook, bake and brew', perks: ['Each level: dishes cook faster', 'Unlocks recipes: soups at 2, stews and brewing at 3, pies at 4, fish pie and wine at 5'] },
  crafting: { name: 'Crafting', how: 'Make things at a workbench', perks: ['Unlocks furniture and workstations as you level', 'Level 6: a spare plank or stick now and then'] },
  smithing: { name: 'Smithing', how: 'Smelt and forge at a furnace and anvil', perks: ['Unlocks tools: axe at 2, pickaxe at 3, sword at 5'] },
  building: { name: 'Building', how: 'Raise building pieces', perks: ['Level 3: stone walls cost less', 'Level 5: one plank saved on every wall'] },
  trading: { name: 'Trading', how: 'Buy, sell and run a shop', perks: ['Each level: merchants give you better prices', 'Level 5: more customers at your shops'] },
  alchemy: { name: 'Alchemy', how: 'Taste ingredients and brew potions', perks: ['Each level: stronger, longer-lasting potions', 'Now and then an extra potion from a brew'] },
  stealth: { name: 'Stealth', how: 'Sneak about (C), steal unseen, pick pockets, strike the unaware', perks: ['Each level: harder to notice', 'Sneak attacks hit harder as you level', 'Better odds when picking pockets'] },
  athletics: { name: 'Athletics', how: 'Run, sprint, swim and jump', perks: ['Each level: a little faster', 'Sprinting tires you less'] },
  riding: { name: 'Riding', how: 'Ride horses', perks: ['Each level: your horse gallops faster'] },
  speech: { name: 'Speech', how: 'Talk, persuade, calm, haggle and give gifts', perks: ['Each level: easier to talk people down', 'Gifts and apologies go further'] },
  combat: { name: 'Combat', how: 'Fight wolves, boars and worse', perks: ['Each level: harder hits and more health'] },
};

// a mastery at level 10 of every skill: something you can do that you couldn't before
export const MASTERY_LEVEL = 10;
export const MASTERIES = {
  woodcutting: ['Forester', 'An extra log from every tree, and now and then a wild honeycomb from the hollow'],
  mining: ['Prospector', 'Iron rocks sometimes hold a vein of silver'],
  farming: ['Green Thumb', 'Every harvest yields one more of the crop'],
  fishing: ['Angler', 'Pike and golden carp bite twice as often'],
  hunting: ['Trapper', 'An extra cut of meat and a pelt from every beast'],
  cooking: ['Hearty Cook', 'Dishes you eat fill you a quarter more'],
  crafting: ['Fine Hands', 'One in five things you make at a bench comes out as two'],
  smithing: ['Master Smith', 'One in five forgings saves you an iron bar'],
  building: ['Master Builder', 'Every building piece costs one less of its main material'],
  trading: ['Silver Tongue', 'Merchants pay you a tenth more'],
  alchemy: ['Distiller', 'Brews more often give an extra potion'],
  stealth: ['Ghost', 'Harder still to notice, and sneak attacks land harder'],
  athletics: ['Tireless', 'Sprinting tires you a third less'],
  riding: ['Horse Whisperer', 'Wild horses trust you after two treats, and your horse gallops faster'],
  speech: ['Well Spoken', 'Favours pay a sixth more gold'],
  combat: ['Veteran', 'More critical blows, and you shrug off a little of every hit'],
};

export const MAX_LEVEL = 20;
// experience needed to go from level L to L+1
export const xpToNext = (L) => Math.round(30 * Math.pow(L, 1.5));

export class Skills {
  constructor(game) {
    this.game = game;
    this.xp = {};
    for (const k in SKILLS) this.xp[k] = 0;
    this.pending = {};
    this.flushT = 0;
  }

  level(k) {
    let L = 1, x = this.xp[k] || 0;
    while (L < MAX_LEVEL && x >= xpToNext(L)) { x -= xpToNext(L); L++; }
    return L;
  }

  // progress into the current level, 0..1
  progress(k) {
    let L = 1, x = this.xp[k] || 0;
    while (L < MAX_LEVEL && x >= xpToNext(L)) { x -= xpToNext(L); L++; }
    return L >= MAX_LEVEL ? 1 : x / xpToNext(L);
  }

  add(k, amount) {
    if (!SKILLS[k] || amount <= 0) return;
    amount *= 1 + (this.game.perk?.('xp') || 0) + (this.game.gearStat?.('xp') || 0);
    const before = this.level(k);
    this.xp[k] += amount;
    this.pending[k] = (this.pending[k] || 0) + amount;
    const after = this.level(k);
    if (after > before) {
      this.game.audio.chime();
      this.game.ui.levelUp(SKILLS[k].name, after);
      if (k === 'combat') this.game.recalcHealth();
      if (before < MASTERY_LEVEL && after >= MASTERY_LEVEL && MASTERIES[k]) { const [t, d] = MASTERIES[k]; setTimeout(() => { this.game.ui.levelUp(`Mastery: ${t}`, ''); this.game.ui.toast(`${SKILLS[k].name} mastery, ${t}: ${d}.`); }, 1500); }
      this.game.quests?.event('level', { skill: k, level: after });
      this.game.hints?.show('skills');
      const cl = this.charLevel();
      if (cl > (this.lastChar || 1)) { if (this.lastChar) { this.game.ui.toast(`Character level ${cl}!`); this.game.hints?.show('charlevel'); } }
      this.lastChar = cl;
    }
  }

  // show "+12 Woodcutting" now and then rather than on every blow
  update(dt) {
    this.flushT -= dt;
    if (this.flushT > 0) return;
    this.flushT = 1.2;
    const keys = Object.keys(this.pending);
    if (!keys.length) return;
    this.game.ui.xpPop(keys.map((k) => `+${Math.round(this.pending[k])} ${SKILLS[k].name}`).join('  '));
    this.pending = {};
  }

  // ---------- what the levels do ----------
  // reached the level-10 mastery of a skill?
  master(k) { return this.level(k) >= MASTERY_LEVEL; }
  power(k) { return 1 + (this.level(k) - 1) * 0.12; }
  chance(k, per = 0.04) { return Math.min(0.8, (this.level(k) - 1) * per); }
  cookSpeed() { return Math.max(0.45, 1 - (this.level('cooking') - 1) * 0.035); }
  buyMult() { return Math.max(0.85, 1 - (this.level('trading') - 1) * 0.012); }
  sellMult() { return (1 + (this.level('trading') - 1) * 0.025) * (this.master('trading') ? 1.1 : 1); }
  meets(recipe) { return !recipe.lvl || this.level(recipe.skill) >= recipe.lvl; }

  // your overall level grows with every skill
  charLevel() { let t = 0; for (const k in SKILLS) t += this.level(k) - 1; return 1 + Math.floor(t / 3); }

  serialize() { return { ...this.xp }; }
  load(s) { if (s) for (const k in SKILLS) this.xp[k] = s[k] || 0; }
}
