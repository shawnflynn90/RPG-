// The Cold Hearth: the valley's main story, there for anyone who wants it. The Hearth in Hearthvale's hall
// has gone out and the Ember that lit it has been stolen. The reeve sends you to an old hermit; the hermit
// to the Red Hand; the Red Hand's letter to the Deepholt Mine; the mine to the Barrow of Kings, where a
// traitor means to wake the Hollow King with it. Each step is marked with a gold star on the map and over
// the head of whoever you need to talk to. None of it is required: the rest of the valley works without it.
const CH = {
  start: { title: 'The Cold Hearth', goal: 'Speak to the reeve in the town hall of Hearthvale.' },
  hermit: { title: 'The Hermit at the Crossroads', goal: 'Find Old Brannoc at his shack by the road and ask about the Ember.' },
  proof: { title: 'The Hermit\'s Price', goal: 'Bring Old Brannoc 2 glowcaps (deep forest, they glow at night) and a wolf fang.' },
  camp: { title: 'The Red Hand', goal: 'Clear {camp} and search its chief for whatever the Red Hand was paid with.' },
  mine: { title: 'Into the Deepholt', goal: 'Go down into the Deepholt Mine and find the Warden\'s man.' },
  barrow: { title: 'The Barrow of Kings', goal: 'Take the key up to the Barrow of Kings in the high mountains, stop the Warden, and take back the Ember.' },
  ret: { title: 'Rekindling', goal: 'Bring the Ember home to the reeve of Hearthvale.' },
  done: { title: 'Kindler', goal: 'The Hearth burns again. The valley is yours to wander.' },
};
const ORDER = ['start', 'hermit', 'proof', 'camp', 'mine', 'barrow', 'ret', 'done'];

export class Story {
  constructor(game) {
    this.game = game;
    this.ch = 'start';
    this.camp = null;
  }

  reeve() { const info = this.game.towns.byTown.get(this.game.world.towns[0].id); return info?.people.find((n) => n.job === 'reeve'); }
  brannoc() { return this.game.places.residents.find((n) => n.place?.startsWith('hermit')); }
  dungeon(id) { return this.game.dungeons.list.find((d) => d.id === id); }
  campDef() { return this.game.bandits.camps.find((c) => c.id === this.camp); }

  chapter() { const c = CH[this.ch]; return { ...c, goal: c.goal.replace('{camp}', this.campDef()?.name || 'the Red Hand camp') }; }
  step() { return ORDER.indexOf(this.ch); }

  // where to go next (for the map and the compass)
  marker() {
    const g = this.game;
    switch (this.ch) {
      case 'start': case 'ret': { const r = this.reeve(); const h = r?.home || r?.work; return h ? { x: h.center.x, z: h.center.z, label: 'The reeve' } : null; }
      case 'hermit': case 'proof': { const b = this.brannoc(); const pl = g.places.list.find((p) => p.id === b?.place); return pl ? { x: pl.x, z: pl.z, label: 'Old Brannoc' } : null; }
      case 'camp': { const c = this.campDef(); return c ? { x: c.x, z: c.z, label: c.name } : null; }
      case 'mine': { const d = this.dungeon('deepholt'); return d ? { x: d.x, z: d.z, label: d.name } : null; }
      case 'barrow': { const d = this.dungeon('barrow'); return d ? { x: d.x, z: d.z, label: d.name } : null; }
      default: return null;
    }
  }

  reveals(id) { return (id === 'deepholt' && this.step() >= 4) || (id === 'barrow' && this.step() >= 5); }

  // the person who has something to say to you next
  wants(n) {
    if (this.ch === 'start' || this.ch === 'ret') return n === this.reeve();
    if (this.ch === 'hermit' || this.ch === 'proof') return n === this.brannoc();
    return false;
  }

  advance(to) {
    const g = this.game;
    this.ch = to;
    const c = this.chapter();
    g.audio.chime();
    g.ui.toast(to === 'done' ? 'The story is complete.' : `Story: ${c.title}. ${c.goal}`);
    g.quests.refresh();
  }

  // ---------- in conversation ----------
  buttons(n) {
    const g = this.game;
    if (this.ch === 'start' && n === this.reeve()) return '<button class="btn primary" data-act="story" data-arg="ask">★ You look troubled, reeve.</button>';
    if (this.ch === 'hermit' && n === this.brannoc()) return '<button class="btn primary" data-act="story" data-arg="ask">★ The reeve sent me. The Hearth has gone cold.</button>';
    if (this.ch === 'proof' && n === this.brannoc()) return g.inv.count('glowcap') >= 2 && g.inv.count('wolf_fang') >= 1 ? '<button class="btn primary" data-act="story" data-arg="give">★ I\'ve brought what you asked for.</button>' : '<button class="btn" data-act="story" data-arg="remind">★ What did you need again?</button>';
    if (this.ch === 'ret' && n === this.reeve() && g.inv.count('ember')) return '<button class="btn primary" data-act="story" data-arg="ember">★ I\'ve brought the Ember home.</button>';
    if (this.step() >= 2 && n === this.brannoc() && this.ch !== 'done') return '<button class="btn" data-act="story" data-arg="advice">★ Any advice, old man?</button>';
    return '';
  }

  act(n, k) {
    const g = this.game, me = (t) => ({ me: true, text: t }), say = (t) => ({ who: n.name, text: t });
    if (this.ch === 'start' && k === 'ask') {
      this.advance('hermit');
      return [me('You look troubled, reeve.'),
        say('Troubled? The Hearth is out. Three hundred years that fire has burned in this hall, lit from the Ember that Aldra the Kindler carried down from the hills, and four nights ago someone walked in and took the Ember out of the coals.'),
        say('The town fires are lit from the Hearth. Without it they say the winters will come back hard, and look: the wolves are bolder already, and there\'s talk of lights up at the old barrows.'),
        say('I need someone who isn\'t known here. Go and see Old Brannoc, the hermit at the crossroads shack. He knew my grandfather. If anyone knows the old stories, he does. It\'s marked on your map.')];
    }
    if (this.ch === 'hermit' && k === 'ask') {
      this.advance('proof');
      return [me('The reeve sent me. The Hearth has gone cold.'),
        say('Gone cold, has it. I felt it, a few nights back. Like a door left open somewhere.'),
        say('I\'ll tell you what I know, but I\'ll not waste it on someone who won\'t last a night in the woods. Bring me two glowcaps, from the deep forest where they glow after dark, and a wolf\'s fang. Then we\'ll talk.')];
    }
    if (this.ch === 'proof' && k === 'remind') return [me('What did you need again?'), say('Two glowcaps and a wolf fang. Glowcaps grow where the forest is darkest; you\'ll see them shine at night. Wolves you\'ll find without looking, after dark.')];
    if (this.ch === 'proof' && k === 'give') {
      g.inv.take('glowcap', 2); g.inv.take('wolf_fang', 1);
      const cap = g.world.towns[0];
      const camps = g.bandits.camps.filter((c) => !g.bandits.cleared(c)).sort((a, b) => Math.hypot(a.x - cap.x, a.z - cap.z) - Math.hypot(b.x - cap.x, b.z - cap.z));
      this.camp = (camps[0] || g.bandits.camps[0]).id;
      g.give('book_kindling'); g.give('potion_nightsight');
      g.skills.add('alchemy', 30);
      this.advance('camp');
      const c = this.campDef();
      return [me('I\'ve brought what you asked for.'),
        say('Hm. Good glowcaps. Fresh. Sit down, then.'),
        say('The Ember fell from the sky before there were towns here. Aldra found it and lit the Hearth with it. The old hill-kings wanted it for themselves; their last, Morvane, the Hollow King, came down for it and lost, and they sealed him in the Barrow of Kings with all his dead. The coal and the cold, see. They\'ve always pulled against each other.'),
        say(`Now: who\'d steal the Ember? Not a thief who knew what it was. The Red Hand have been spending old coin lately, barrow-crowns, faces nobody\'s seen for three hundred years. Someone\'s paying them out of a grave. Start with ${c?.name || 'their nearest camp'}. Take the chief\'s purse and see what else is in it.`),
        say('Take this book; it\'s the story as the reeve\'s grandfather wrote it. And a nightsight elixir. You\'ll want it, where this is going.')];
    }
    if (k === 'advice') {
      const tips = {
        camp: 'Go at night, crouched, and take the first one from behind. A camp that wakes all at once will kill you. A raised guard at the right moment turns a blow aside and leaves them wide open.',
        mine: 'The Deepholt goes deep. Take a torch, food, and healing draughts. The Red Hand down there will have a chief worth searching.',
        barrow: 'The dead don\'t feel iron much. Silver bites them; so does fire. A bane oil on your blade helps. And whatever he says to you down there, don\'t listen.',
        ret: 'You\'ve got it? Then get it home before it cools. Go!',
      }[this.ch] || 'Keep your fire lit and your boots dry.';
      return [me('Any advice, old man?'), say(tips)];
    }
    if (this.ch === 'ret' && k === 'ember') {
      g.inv.take('ember', 1);
      g.gold += 500;
      g.give('emberblade'); g.give('aldra_amulet');
      for (const t of g.world.towns) g.law.addRep(t.id, 15);
      for (const t of g.world.towns) g.minds.rumor(t.id, 'help', true, 'the Hearth relit');
      g.skills.add('speech', 120);
      this.light();
      this.advance('done');
      g.ui.levelUp('Kindler', '');
      return [me('I\'ve brought the Ember home.'),
        say('Is that... it is. It\'s still warm. Give it here, carefully now.'),
        say('There. Look at it take. The whole hall is warm again. They\'ll ring the bells in every town in the valley tonight.'),
        say('Steward Vane. Twenty years at my right hand. I never saw it. You did, and you went down into the dark to put it right.'),
        say('Five hundred crowns from the town chest, and this: the Emberblade, forged by Aldra\'s own smith and kept in this hall since, and the Kindler\'s amulet. They belong with whoever carries the fire now. You\'re welcome at every hearth in the valley, Kindler.')];
    }
    return null;
  }

  // the Hearth burns again: a real fire in the hall
  light() {
    const g = this.game, r = this.reeve();
    const h = r?.work || r?.home;
    if (!h) return;
    const p = h.center;
    const f = g.props.spawn('campfire', p.x, h.y + 0.02, p.z, 0, { rest: true, data: { fuel: 999, lit: 9e9 } });
    if (f) f.owner = 'hearth';
  }

  persona(n) {
    const known = 'Valley lore everyone knows: long ago Aldra the Kindler lit the Hearth in Hearthvale\'s hall with the Ember, a star-fallen coal; every town fire was lit from it. The Barrow Folk\'s last king, Morvane the Hollow King, was sealed in the Barrow of Kings. The Red Hand are bandits on the roads. Old mines, caves and barrows in the hills are dangerous.';
    const now = this.ch === 'done'
      ? 'The newcomer recovered the stolen Ember and relit the Hearth: everyone in the valley knows and is grateful; call them Kindler.'
      : this.step() >= 1 ? 'The Hearth in Hearthvale\'s hall has gone cold; the Ember was stolen. Folk are uneasy: colder nights, bolder wolves, lights at the old barrows. The reeve has asked the newcomer to help.' : 'The Hearth in Hearthvale\'s hall has gone cold, the Ember stolen; folk are uneasy.';
    let mine = '';
    if (n === this.reeve()) mine = this.ch === 'start' ? 'You are worried sick about the Hearth and want to ask the newcomer for help (they can ask what troubles you).' : this.ch === 'done' ? '' : 'You sent the newcomer to find the Ember. Your steward, Edric Vane, has not been seen for days.';
    if (n === this.brannoc()) mine = 'You are Old Brannoc, a hermit who lives at the crossroads shack, very old, knows the old stories of the Ember and the Barrow Kings, gruff but kind, likes herbs and tea.';
    return `${known}\n${now}\n${mine}`;
  }

  // ---------- watching for progress ----------
  update() {
    const g = this.game;
    if (this.ch === 'camp' && g.inv.count('book_wardenletter')) { g.ui.toast('A sealed letter from the chief\'s purse, signed only "W". Read it in your pack.'); this.advance('mine'); }
    if (this.ch === 'mine' && g.inv.count('barrow_key')) this.advance('barrow');
    if (this.ch === 'barrow' && g.inv.count('ember')) { g.ui.toast('The Ember. Warm in your hand, like something alive.'); this.advance('ret'); }
  }

  // the chief of the marked camp carries the Warden's letter
  onChiefKilled(campId, b) {
    if (this.ch === 'camp' && campId === this.camp) this.game.props.pop('book_wardenletter', b.x, b.y + 0.8, b.z, 1);
  }

  onRead(key) {
    if (key === 'wardenletter' && this.ch === 'camp') this.advance('mine');
  }

  serialize() { return { ch: this.ch, camp: this.camp }; }
  load(s) { if (s) { this.ch = s.ch || 'start'; this.camp = s.camp || null; } }
}
