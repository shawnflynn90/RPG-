// Little tutorial cards that pop up the first time something matters: how to sneak, where the skills are,
// what to do with an ingredient. Each one shows once (remembered across games) and can be switched off
// in the pause menu.
// Systems call hints.show(id); a few are noticed here by watching the game.
import { ITEMS } from '../items/Items.js';
const TIPS = {
  welcome: ['Welcome to Hearthvale', 'Walk with <b>W A S D</b> and look with the mouse. <b>E</b> uses things, <b>F</b> picks anything up, <b>left click</b> swings your tool. <b>H</b> shows a list of ideas for what to do.'],
  story: ['A story, if you want one', 'The reeve in the town hall of Hearthvale has troubles of his own. Talk to him when you\'re ready (marked on your map with a gold <b>★</b>). Or ignore it and live your own life.'],
  skills: ['You got better at something', 'Everything you do trains a skill. Press <b>K</b> to see your skills, what each level gives you and how close you are to the next.'],
  charlevel: ['Character level up', 'Your character level rises with all your skills together. Press <b>P</b> to see your character and gear.'],
  inventory: ['Your backpack', 'Press <b>Tab</b> to open your pack: eat, drink, wear and craft simple things by hand. It holds so much weight; bulky things you carry in your arms.'],
  quests: ['Somebody needs a hand', 'People with a <b>!</b> over their heads have a favour to ask. Talk to them with <b>E</b>. Press <b>J</b> to see your quests; quest spots show on the map (<b>M</b>).'],
  sneak: ['Sneaking', 'You\'re crouched and sneaking. The eye at the top of the screen shows whether anyone has noticed you. Stay behind people, keep to the dark, move slowly. Press <b>C</b> again to stand.'],
  ctrl: ['Sneak is C', 'Crouch and sneak with <b>C</b> (press again to stand). Ctrl isn\'t used: Ctrl+W would close your browser tab.'],
  night: ['Night falls', 'It gets dark. Take out your torch (<b>4</b>, or scroll), sleep in a bed with <b>E</b> to skip to morning, or use the dark to sneak about.'],
  hurt: ['You\'re hurt', 'Eat food to heal slowly (right click with food in hand, or from your pack), drink a healing draught, or sleep in a bed. Hold <b>right click</b> with a sword or a shield to block.'],
  gear: ['Something to wear', 'Armour and clothes go on from your pack (<b>Wear</b>) or the character screen (<b>P</b>). Heavy iron protects more but clanks when you sneak.'],
  reagent: ['An alchemy ingredient', 'Eat an ingredient to learn its first property. Mix two or three at an alchemy table (the apothecary has one; or craft your own) and any property they share becomes a potion.'],
  potion: ['A potion', 'Drink it from your pack. Each effect lasts a while; the timer shows top left. Alchemy skill makes them stronger.'],
  crime: ['That was noticed', 'Taking, breaking or hurting what belongs to others is a crime if someone sees. Guards will want a fine or you in a cell. Do it unseen and nobody knows.'],
  suspect: ['Suspected', 'Nobody saw you do it, but someone saw you nearby. The guard in that town will want a word: talk your way out, let them search you (stolen goods are evidence), pay them off, or run. Peddlers on the road buy stolen goods without asking.'],
  weather: ['Rain', 'Rain waters every crop in the valley overnight, so they come on faster. Fish bite better in it, and rain and mist make you harder to spot. Townsfolk hurry indoors. Storms bring thunder; the weather is shown by the clock.'],
  crit: ['A critical blow', 'Now and then a blow lands just right and does half again its damage: more often when you strike from hiding, or with a power attack.'],
  crier: ['The town crier', 'Each morning a crier calls out the news in the square: the weather, prices at the market, trouble on the roads. Prices change from day to day, so it pays to listen.'],
  bandits: ['A bandit camp', 'Bandits attack on sight and chase you a long way. Sneak up (<b>C</b>) and strike first for big damage, or come back better armed. Their chest is full of stolen goods.'],
  dungeon: ['Into the dark', 'Caves and old ruins go deep underground: enemies, ore, rare ingredients and treasure. Bring a torch (<b>4</b>), food and a healing draught. <b>E</b> at the entrance to go in or out.'],
  horse: ['Horses', 'Buy a horse at a town\'s stables, or calm a wild one with an apple. <b>E</b> to ride, <b>Shift</b> to gallop, <b>V</b> whistles your horse to you.'],
  carry: ['Carrying things', 'You\'re holding something. <b>E</b> on a spot puts it down, <b>R</b> turns it, <b>G</b> throws it, <b>Q</b> puts it in your pack if it fits.'],
  hammer: ['Building', 'With a hammer, press <b>B</b> to choose a building piece: foundations, walls, doors, roofs, stairs. Left click places it; <b>X</b> takes one down.'],
  stamina: ['Out of breath', 'Running and fighting tire you. Stop to get your breath back; athletics training (running and jumping) helps it last.'],
  town: ['A new town', 'Every town you\'ve visited can be travelled to from the map (<b>M</b>, click its name). Each has its own people, shops, notice board and favours.'],
  shack: ['Somebody lives out here', 'Not everyone lives in a town. Hermits, hunters and peddlers along the roads trade, teach and sometimes need help.'],
  treasure: ['A treasure map', 'Open your pack to read it: the X shows on your map. Dig there with a hoe or a shovel.'],
  fight: ['Fighting', 'Click to swing; click again as each blow lands to chain a <b>3-hit combo</b>. <b>Hold</b> the button after a swing to wind up a <b>power attack</b>. Raise your block (<b>right click</b>) just as a blow comes in to <b>parry</b>. <b>Double-tap A, D or S</b> to dodge.'],
  combo: ['Combo', 'Keep the rhythm: the third blow in a row is a heavy finisher that knocks your foe off balance.'],
  power: ['Power attack', 'Keep holding to wind up, then let go. Power attacks cost stamina but smash through shields and stagger anyone.'],
  dodge: ['Dodge', 'A double-tap hops you clear, and for a moment nothing can touch you. It costs a little stamina.'],
  craft: ['Crafting', 'Work at a station with <b>E</b>: a workbench for wood, an anvil for iron, a stove for food, an alchemy table for potions. Recipes unlock as your skills grow.'],
};

export class Hints {
  constructor(game) {
    this.game = game;
    try { this.seen = new Set(JSON.parse(localStorage.getItem('hearthvale-hints') || '[]')); } catch { this.seen = new Set(); }
    this.queue = [];
    this.cur = null;
    this.t = 0;
    this.watchT = 0;
    this.el = document.getElementById('hint');
  }

  get on() { return this.game.settings.tips !== false; }

  show(id) {
    if (!this.on || this.seen.has(id) || !TIPS[id] || this.queue.includes(id) || this.cur === id) return;
    this.queue.push(id);
    this.next();
  }

  next() {
    if (this.cur || !this.queue.length) return;
    const id = this.queue.shift();
    this.cur = id; this.t = 14;
    this.seen.add(id);
    try { localStorage.setItem('hearthvale-hints', JSON.stringify([...this.seen])); } catch { /* ignore */ }
    const [title, text] = TIPS[id];
    this.el.innerHTML = `<b class="ht">${title}</b><p>${text}</p><button type="button">Got it</button>`;
    this.el.querySelector('button').onclick = () => this.dismiss();
    this.el.classList.add('on');
    this.game.audio.tone?.(660, 0.12, 0.05, 'sine');
  }

  dismiss() { this.el.classList.remove('on'); this.cur = null; setTimeout(() => this.next(), 600); }

  reset() { this.seen.clear(); try { localStorage.removeItem('hearthvale-hints'); } catch { /* ignore */ } }

  update(dt) {
    if (this.cur) { this.t -= dt; if (this.t <= 0) this.dismiss(); }
    this.watchT -= dt;
    if (this.watchT > 0 || !this.on) return;
    this.watchT = 0.5;
    const g = this.game, P = g.player;
    if (P.crouch) this.show('sneak');
    if (g.sky.hour > 19.3 || g.sky.hour < 5) this.show('night');
    if (P.health < P.maxHealth * 0.6) this.show('hurt');
    if (P.exhausted) this.show('stamina');
    if (g.held) this.show('carry');
    if (g.inv.count('hammer') && g.stats?.built === undefined && g.sky.day > 1) this.show('hammer');
    for (const k in g.inv.items) {
      const c = ITEMS[k]?.cat;
      if (c === 'gear') this.show('gear');
      if (c === 'reagent' && !['herbs', 'mushroom'].includes(k)) this.show('reagent');
      if (c === 'potion') this.show('potion');
      if (k === 'treasure_map') this.show('treasure');
    }
    if (Object.keys(g.inv.items).length > 4) this.show('inventory');
    if (g.quests.list.some((q) => q.state === 'active')) this.show('quests');
  }
}
