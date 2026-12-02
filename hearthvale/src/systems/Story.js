// The Cold Hearth: the valley's main story, there for anyone who wants it. The Hearth in Hearthvale's hall
// has gone out and the Ember that lit it has been stolen. The reeve sends you to an old hermit; the hermit
// to the Red Hand; the Red Hand's letter to the Deepholt Mine; the mine to the Barrow of Kings, where a
// traitor means to wake the Hollow King with it. Each step is marked with a gold star on the map and over
// the head of whoever you need to talk to. None of it is required: the rest of the valley works without it.
import { esc } from '../ui/UI.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

const CH = {
  start: { title: 'The Cold Hearth', goal: 'Speak to the reeve in the town hall of Hearthvale.' },
  hermit: { title: 'The Hermit at the Crossroads', goal: 'Find Old Brannoc at his shack by the road and ask about the Ember.' },
  proof: { title: 'The Hermit\'s Price', goal: 'Bring Old Brannoc 2 glowcaps (deep forest, they glow at night) and a wolf fang.' },
  camp: { title: 'The Red Hand', goal: 'Clear {camp} and search its chief for whatever the Red Hand was paid with.' },
  mine: { title: 'Into the Deepholt', goal: 'Go down into the Deepholt Mine and find the Warden\'s man.' },
  barrow: { title: 'The Barrow of Kings', goal: 'Take the key up to the Barrow of Kings in the high mountains, stop the Warden, and take back the Ember.' },
  ret: { title: 'Rekindling', goal: 'Bring the Ember home to the reeve of Hearthvale.' },
  done: { title: 'Kindler', goal: 'The Hearth burns again. When you\'re ready, the reeve has one more thing to ask of you.' },
  // after the Hearth: the rest of the valley is cold too, and someone paid the Warden
  kindle: { title: 'Carry the Flame', goal: 'Carry the Hearth-brand to the halls of {towns} and relight their hearths ({n}/3).' },
  captain: { title: 'The Man Who Paid in Old Coin', goal: 'Vane\'s paymaster was Captain Redcap of the Red Hand. Go into Redcap Hold and end it.' },
  tale: { title: 'The Hermit\'s Last Story', goal: 'Tell Old Brannoc it is over.' },
  legend: { title: 'Legend of the Valley', goal: 'They sing about you in every tavern now. The valley is yours to wander.' },
};
const ORDER = ['start', 'hermit', 'proof', 'camp', 'mine', 'barrow', 'ret', 'done', 'kindle', 'captain', 'tale', 'legend'];
export const STORY_CHAPTERS = ORDER.length - 1;

export class Story {
  constructor(game) {
    this.game = game;
    this.ch = 'start';
    this.camp = null;
    this.pro = null; // the prologue: 'beach' -> 'met' -> 'done' (older saves never had one)
    this.kindle = null; // the towns to carry the flame to, and which are lit: { towns: [ids], lit: [ids] }
  }

  // ---------- washed ashore ----------
  prologue() {
    if (this.pro !== 'beach' && this.pro !== 'met') return null;
    return {
      title: 'Washed Ashore',
      text: 'You woke on a beach with sand in your mouth and the sea in your ears, and no memory of how you got there. Smoke rises over rooftops inland.',
      steps: [
        { text: 'Find someone who can tell you where you are', done: this.pro === 'met', how: 'There\'s a cottage by the water on the way up from the beach. Someone lives there.' },
        { text: 'Make your way to the town', done: false, how: 'Head inland, toward the rooftops and the smoke. The town is marked on your map with a gold star.' },
      ],
    };
  }

  // Maud spots you coming up from the beach
  maudWatch() {
    const g = this.game, n = g.places.maud, P = g.player.pos;
    if (!n || this.pro !== 'beach' || !g.people.active.has(n) || n.hidden || g.ui.panelOpen || n.dead || n.down || n.hostile || (n.fear || 0) >= 5 || g.dying) { if (n) n.intercept = null; return; }
    const d = Math.hypot(n.x - P.x, n.z - P.z);
    if (this.maudGaveUp) return;
    if (d < 22 && !n.intercept) {
      n.intercept = P;
      g.people.say(n, 'You there! Goodness, look at the state of you! Come here, come here.');
      g.chatter.flash(n, 'You there! Come here!');
    }
    if (n.intercept && d < 3.2 && !(g.player.lyingT > 0)) { n.intercept = null; this.maudTalk(n); }
    else if (n.intercept && d > 45) { n.intercept = null; this.maudGaveUp = true; g.people.say(n, 'Suit yourself, then! Come back if you need anything, dear.'); }
  }

  maudTalk(n) {
    const g = this.game;
    g.people.talking = n;
    g.talk.faceNpc?.(n);
    n.face = Math.atan2(g.player.pos.x - n.x, g.player.pos.z - n.z);
    const log = [{ who: 'Maud', text: 'Goodness me. Soaked to the bone and sand in your hair. Did the sea spit you out? Let me look at you... no bones broken, at least. Who are you, love?' }];
    const asked = new Set();
    let gave = false;
    const say = (t) => log.push({ who: 'Maud', text: t });
    const answers = {
      where: ['Where am I?', 'The coast below Hearthvale, dear. That\'s the town up there, see the smoke? Biggest town in the valley. The reeve\'s hall is in the middle, by the square.'],
      how: ['I don\'t remember how I got here.', 'Washed up, like as not. The currents bring all sorts in: barrels, timber, once a goat. Never a person, mind. You\'re not from around here, that much is plain as day.'],
      who: ['Who are you?', 'Maud. I mend nets and keep this old cottage. My Alfred fished these waters forty years, rest him. Now it\'s just me and the gulls.'],
      town: ['What are the people like up there?', 'Wary of strangers, I won\'t lie to you. They\'ll look at you sideways for a day or two. But do right by them and they\'ll do right by you. There\'s a notice board in the square: folk pay for odd jobs.'],
    };
    const gifts = () => {
      gave = true;
      say('Well, you can\'t walk into town like that, you\'ll frighten the children. Here: Alfred\'s old clothes, they\'ll fit near enough, and his boots. A loaf and a few apples for the road. And here, twenty coins. It isn\'t much, but it\'ll buy a meal or a bed while you find your feet.');
      say('Go on up to Hearthvale. And if you ever need a bowl of soup, you know where I am.');
      g.give('traveller_clothes'); g.give('worn_boots'); g.give('bread', 2); g.give('apple', 3);
      g.equip('traveller_clothes'); g.equip('worn_boots'); g.inv.take('rags', 1);
      g.gold += 20; g.audio.coins();
      g.minds.feel(n, { trust: 3 }, 'I found the poor soul washed up on the beach and gave them Alfred\'s clothes and a little money.');
      this.pro = 'met';
      g.quests.refresh();
      g.ui.toast('Maud gave you clothes, boots, food and 20 gold.');
    };
    g.ui.open({
      id: 'maud', side: true, title: 'Old Maud', sub: 'A cottage by the shore',
      body: () => `<div class="dlg-log">${log.map((l) => (l.me ? `<p class="me">“${esc(l.text)}”</p>` : `<p><b>${esc(l.who)}:</b> ${esc(l.text)}</p>`)).join('')}</div>
        <div class="dlg-opts">${gave ? '<button class="btn primary" data-act="bye">Thank you, Maud.</button>' : Object.entries(answers).filter(([k]) => !asked.has(k)).map(([k, [q]]) => `<button class="btn" data-act="ask" data-arg="${k}">${esc(q)}</button>`).join('') + (asked.size ? '<button class="btn primary" data-act="go">I should be going.</button>' : '')}</div>`,
      after: (body) => { const lg = body.querySelector('.dlg-log'); lg.scrollTop = lg.scrollHeight; },
      actions: {
        ask: (k) => { asked.add(k); log.push({ me: true, text: answers[k][0] }); say(answers[k][1]); if (asked.size >= 3) gifts(); },
        go: () => { log.push({ me: true, text: 'I should be going.' }); gifts(); },
        bye: () => g.ui.closePanel(),
      },
      onClose: () => { if (g.people.talking === n) g.people.talking = null; if (!gave) this.maudGaveUp = false; },
    });
  }

  reeve() { const info = this.game.towns.byTown.get(this.game.world.towns[0].id); return info?.people.find((n) => n.job === 'reeve'); }
  brannoc() { return this.game.places.residents.find((n) => n.place?.startsWith('hermit')); }
  dungeon(id) { return this.game.dungeons.list.find((d) => d.id === id); }
  campDef() { return this.game.bandits.camps.find((c) => c.id === this.camp); }

  chapter() {
    const c = CH[this.ch], K = this.kindle;
    const names = K ? K.towns.map((id) => this.game.world.towns.find((t) => t.id === id)?.name).filter(Boolean) : [];
    return { ...c, goal: c.goal.replace('{camp}', this.campDef()?.name || 'the Red Hand camp').replace('{towns}', names.join(', ').replace(/, ([^,]*)$/, ' and $1') || 'three towns').replace('{n}', K ? K.lit.length : 0) };
  }
  // the Hearth is lit (the original tale is told), and the whole story is done
  lit() { return this.step() >= ORDER.indexOf('done'); }
  finished() { return this.ch === 'legend'; }
  // 'Chapter 3 of 10', or 'Between chapters' once the Hearth is lit and before the reeve's next favour
  chapterLabel() {
    const i = this.step(), d = ORDER.indexOf('done');
    if (this.finished()) return 'The story is complete.';
    if (i === d) return `Chapter ${d} of ${ORDER.length - 2} complete. There's more, when you're ready.`;
    return `Chapter ${i < d ? i + 1 : i} of ${ORDER.length - 2}.`;
  }
  reeveOf(townId) { return this.game.towns.byTown.get(townId)?.people.find((n) => n.job === 'reeve' && !n.dead); }
  // the three towns nearest Hearthvale that have a hall and a reeve
  kindleTowns() {
    const g = this.game, cap = g.world.towns[0];
    return g.world.towns.filter((t) => t !== cap && this.reeveOf(t.id) && g.towns.byTown.get(t.id)?.houses.some((h) => h.kind === 'hall'))
      .sort((a, b) => Math.hypot(a.x - cap.x, a.z - cap.z) - Math.hypot(b.x - cap.x, b.z - cap.z)).slice(0, 3).map((t) => t.id);
  }
  step() { return ORDER.indexOf(this.ch); }

  // where to go next (for the map and the compass)
  marker() {
    const g = this.game;
    if (this.prologue()) { const t = g.world.towns[0]; return { x: t.x, z: t.z, label: t.name }; }
    switch (this.ch) {
      case 'start': case 'ret': case 'done': { const r = this.reeve(); const h = r?.home || r?.work; return h ? { x: h.center.x, z: h.center.z, label: 'The reeve' } : null; }
      case 'hermit': case 'proof': { const b = this.brannoc(); const pl = g.places.list.find((p) => p.id === b?.place); return pl ? { x: pl.x, z: pl.z, label: 'Old Brannoc' } : null; }
      case 'camp': { const c = this.campDef(); return c ? { x: c.x, z: c.z, label: c.name } : null; }
      case 'mine': { const d = this.dungeon('deepholt'); return d ? { x: d.x, z: d.z, label: d.name } : null; }
      case 'barrow': { const d = this.dungeon('barrow'); return d ? { x: d.x, z: d.z, label: d.name } : null; }
      case 'kindle': {
        const P = g.player.pos, left = (this.kindle?.towns || []).filter((id) => !this.kindle.lit.includes(id)).map((id) => g.world.towns.find((t) => t.id === id)).filter(Boolean);
        const t = left.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
        const h = t && g.towns.byTown.get(t.id)?.houses.find((x) => x.kind === 'hall');
        return h ? { x: h.center.x, z: h.center.z, label: `${t.name}'s hall` } : null;
      }
      case 'captain': { const d = this.dungeon('redcap'); return d ? { x: d.x, z: d.z, label: d.name } : null; }
      case 'tale': { const b = this.brannoc(); const pl = g.places.list.find((p) => p.id === b?.place); return pl ? { x: pl.x, z: pl.z, label: 'Old Brannoc' } : null; }
      default: return null;
    }
  }

  reveals(id) { return (id === 'deepholt' && this.step() >= 4) || (id === 'barrow' && this.step() >= 5) || (id === 'redcap' && this.step() >= ORDER.indexOf('captain')); }

  // the person who has something to say to you next
  wants(n) {
    if (this.ch === 'start' || this.ch === 'ret') return n === this.reeve();
    if (this.ch === 'hermit' || this.ch === 'proof' || this.ch === 'tale') return n === this.brannoc();
    if (this.ch === 'done') return n === this.reeve();
    if (this.ch === 'kindle') return !!this.kindle && this.kindle.towns.includes(n.town) && !this.kindle.lit.includes(n.town) && n === this.reeveOf(n.town);
    return false;
  }

  advance(to) {
    const g = this.game;
    this.ch = to;
    const c = this.chapter();
    g.audio.chime();
    g.ui.toast(to === 'legend' ? 'The story is complete.' : `Story: ${c.title}. ${c.goal}`);
    g.quests.refresh();
  }

  // ---------- in conversation ----------
  buttons(n) {
    const g = this.game;
    if (n.maud && this.pro === 'beach') return '<button class="btn primary" data-act="story" data-arg="maud">★ I washed up on the beach...</button>';
    if (this.ch === 'start' && n === this.reeve()) return '<button class="btn primary" data-act="story" data-arg="ask">★ You look troubled, reeve.</button>';
    if (this.ch === 'hermit' && n === this.brannoc()) return '<button class="btn primary" data-act="story" data-arg="ask">★ The reeve sent me. The Hearth has gone cold.</button>';
    if (this.ch === 'proof' && n === this.brannoc()) return g.inv.count('glowcap') >= 2 && g.inv.count('wolf_fang') >= 1 ? '<button class="btn primary" data-act="story" data-arg="give">★ I\'ve brought what you asked for.</button>' : '<button class="btn" data-act="story" data-arg="remind">★ What did you need again?</button>';
    if (this.ch === 'ret' && n === this.reeve() && g.inv.count('ember')) return '<button class="btn primary" data-act="story" data-arg="ember">★ I\'ve brought the Ember home.</button>';
    if (this.ch === 'done' && n === this.reeve()) return '<button class="btn primary" data-act="story" data-arg="more">★ Is there anything more I can do?</button>';
    if (this.ch === 'kindle' && this.wants(n)) return g.inv.count('hearth_brand') ? '<button class="btn primary" data-act="story" data-arg="kindle">★ I\'ve brought fire from the Hearth.</button>' : '<button class="btn" data-act="story" data-arg="nobrand">★ The reeve of Hearthvale sent me with fire, but I\'ve lost the brand.</button>';
    if (this.ch === 'tale' && n === this.brannoc()) return '<button class="btn primary" data-act="story" data-arg="tale">★ It\'s done. Redcap is dead.</button>';
    if (this.step() >= 2 && n === this.brannoc() && !this.lit()) return '<button class="btn" data-act="story" data-arg="advice">★ Any advice, old man?</button>';
    return '';
  }

  act(n, k) {
    const g = this.game, me = (t) => ({ me: true, text: t }), say = (t) => ({ who: n.name, text: t });
    if (k === 'maud') { g.ui.closePanel(); this.maudTalk(n); return null; }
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
        say('I\'ll tell you what I know, but I\'ll not waste it on someone who won\'t last a night in the woods. Bring me two glowcaps, from the deep forest where they glow after dark, and a wolf\'s fang. Then we\'ll talk.'),
        ...g.quests.supply({ tools: ['weapon', 'torch'] }).map(say)];
    }
    if (this.ch === 'proof' && k === 'remind') return [me('What did you need again?'), say('Two glowcaps and a wolf fang. Glowcaps grow where the forest is darkest; you\'ll see them shine at night. Wolves you\'ll find without looking, after dark.')];
    if (this.ch === 'proof' && k === 'give') {
      g.inv.take('glowcap', 2); g.inv.take('wolf_fang', 1);
      const cap = g.world.towns[0];
      const camps = g.bandits.camps.filter((c) => !g.bandits.cleared(c)).sort((a, b) => Math.hypot(a.x - cap.x, a.z - cap.z) - Math.hypot(b.x - cap.x, b.z - cap.z));
      this.camp = (camps[0] || g.bandits.camps[0]).id;
      g.give('book_kindling'); g.give('potion_nightsight');
      g.skills.add('alchemy', 30);
      const kit = g.quests.supply({ tools: ['weapon'], mats: { potion_heal: 1 }, gold: 30 });
      this.advance('camp');
      const c = this.campDef();
      return [me('I\'ve brought what you asked for.'),
        say('Hm. Good glowcaps. Fresh. Sit down, then.'),
        say('The Ember fell from the sky before there were towns here. Aldra found it and lit the Hearth with it. The old hill-kings wanted it for themselves; their last, Morvane, the Hollow King, came down for it and lost, and they sealed him in the Barrow of Kings with all his dead. The coal and the cold, see. They\'ve always pulled against each other.'),
        say(`Now: who\'d steal the Ember? Not a thief who knew what it was. The Red Hand have been spending old coin lately, barrow-crowns, faces nobody\'s seen for three hundred years. Someone\'s paying them out of a grave. Start with ${c?.name || 'their nearest camp'}. Take the chief\'s purse and see what else is in it.`),
        say('Take this book; it\'s the story as the reeve\'s grandfather wrote it. And a nightsight elixir. You\'ll want it, where this is going.'),
        ...kit.map(say)];
    }
    if (k === 'advice') {
      const tips = {
        camp: 'Go at night, crouched, and take the first one from behind. A camp that wakes all at once will kill you. A raised guard at the right moment turns a blow aside and leaves them wide open.',
        mine: 'The Deepholt goes deep. Take a torch, food, and healing draughts. The Red Hand down there will have a chief worth searching.',
        barrow: 'The dead don\'t feel iron much. Silver bites them; so does fire. A bane oil on your blade helps. And whatever he says to you down there, don\'t listen.',
        ret: 'You\'ve got it? Then get it home before it cools. Go!',
      }[this.ch] || 'Keep your fire lit and your boots dry.';
      const need = { camp: { tools: ['weapon'], mats: { potion_heal: 1 } }, mine: { tools: ['weapon', 'torch'], mats: { potion_heal: 1 } }, barrow: { tools: ['weapon', 'torch'], mats: { potion_heal: 2 } } }[this.ch];
      return [me('Any advice, old man?'), say(tips), ...(need ? g.quests.supply(need).map(say) : [])];
    }
    if (this.ch === 'done' && k === 'more') {
      this.kindle = { towns: this.kindleTowns(), lit: [] };
      g.give('hearth_brand');
      this.advance('kindle');
      const names = this.chapter().goal.match(/halls of (.*) and relight/)?.[1] || 'the nearest towns';
      return [me('Is there anything more I can do?'),
        say('Since you ask. Every town fire in the valley was lit from the Hearth, and when it went out, so did theirs. Not all at once. One by one, over these weeks, every hall hearth from here to the coast has gone cold.'),
        say(`Take this brand. It was lit from the Hearth this morning and it will not go out while the Ember burns. Carry it to the halls of ${names}. Their reeves will know what it means.`)];
    }
    if (this.ch === 'kindle' && k === 'nobrand') { g.give('hearth_brand'); return [me('I\'ve lost the brand from the Hearth.'), say('Lost it? Fire from the Hearth finds its way home. Look: it\'s here, by my own fire. Take it, and mind it this time.')]; }
    if (this.ch === 'kindle' && k === 'kindle') {
      const t = g.world.towns.find((x) => x.id === n.town);
      this.kindle.lit.push(n.town);
      this.light(n);
      g.law.addRep(n.town, 12); g.minds.rumor(n.town, 'help', true, 'the hall fire relit');
      g.gold += 60; g.audio.coins(); g.skills.add('speech', 40);
      const left = this.kindle.towns.length - this.kindle.lit.length;
      const lines = [me('I\'ve brought fire from the Hearth.'),
        say(`From the Hearth? ...Light it. Here, light it here. ${pick(['Gods, I\'d forgotten what a warm hall feels like.', 'Look at them, every one of them crowding in to see it catch.', 'My grandmother lit this fire from Hearthvale\'s, when she was a girl.'])}`),
        say(`${t?.name || 'The town'} won't forget this. Sixty crowns from the hall chest, and the town's thanks.`)];
      if (left > 0) { g.ui.toast(`The hall fire of ${t?.name} burns again. ${left} to go.`); g.quests.refresh(); return lines; }
      g.give('book_wardenjournal');
      this.advance('captain');
      lines.push(say('One more thing. A rider came from Hearthvale: the reeve has been reading Steward Vane\'s journal. Vane didn\'t do it alone. He was paid, in barrow-crowns, by the captain of the Red Hand: Redcap, who holds the old quarry. The reeve says you\'ll know what to do. He\'s sent the journal for you.'));
      return lines;
    }
    if (this.ch === 'tale' && k === 'tale') {
      g.gold += 300; g.audio.coins();
      for (const t of g.world.towns) g.law.addRep(t.id, 10);
      g.skills.add('speech', 100);
      const horse = g.horses.gift({ name: 'Ember', coat: 6, bond: 6 });
      this.advance('legend');
      g.ui.levelUp('Legend of the Valley', '');
      return [me('It\'s done. Redcap is dead, and the Hold is empty.'),
        say('Is it now. Sit down. I\'ll put the kettle on.'),
        say('Three hundred years the Ember burned and nobody thought on it. Then a stranger washes up on the beach with nothing, and puts the whole valley right. The old stories have a shape like that. I never thought I\'d live to see one.'),
        say('Here\'s the last of it, then. When Aldra came down from the hills with the Ember, she rode a red mare, a horse the colour of a coal. They say there\'s always one, somewhere in the valley. I\'ve kept her these ten years, waiting for whoever needed her. Her name is Ember. She\'s yours.'),
        say(horse ? 'Go on. She\'s waiting outside. And come and see an old man now and then.' : 'Go on. And come and see an old man now and then.')];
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
  light(who) {
    const g = this.game, r = who || this.reeve();
    const h = r?.work || r?.home;
    if (!h) return;
    const p = h.center;
    const f = g.props.spawn('campfire', p.x, h.y + 0.02, p.z, 0, { rest: true, data: { fuel: 999, lit: 9e9 } });
    if (f) f.owner = 'hearth';
  }

  persona(n) {
    const g = this.game;
    const known = 'Valley lore everyone knows: long ago Aldra the Kindler lit the Hearth in Hearthvale\'s hall with the Ember, a star-fallen coal; every town fire was lit from it. The Barrow Folk\'s last king, Morvane the Hollow King, was sealed in the Barrow of Kings. The Red Hand are bandits on the roads. Old mines, caves and barrows in the hills are dangerous.';
    const now = this.finished()
      ? 'The newcomer relit the Hearth, carried its fire to the other towns, and brought down Captain Redcap of the Red Hand: they are a living legend in the valley; call them Kindler, with awe.'
      : this.lit()
      ? `The newcomer recovered the stolen Ember and relit the Hearth: everyone in the valley knows and is grateful; call them Kindler.${this.kindle?.towns.includes(n.town) ? (this.kindle.lit.includes(n.town) ? ' They brought fire from the Hearth to relight your own town\'s hall hearth, too.' : ' Your own town\'s hall hearth is still cold; folk hope the Kindler will bring fire from the Hearth.') : ''}`
      : this.step() >= 1 ? 'The Hearth in Hearthvale\'s hall has gone cold; the Ember was stolen. Folk are uneasy: colder nights, bolder wolves, lights at the old barrows. The reeve has asked the newcomer to help.' : 'The Hearth in Hearthvale\'s hall has gone cold, the Ember stolen; folk are uneasy.';
    let mine = '';
    const stranger = g.law.repOf(n.town) < 8 && !(n.memory || []).length;
    const castaway = this.pro ? 'The newcomer washed up on the beach below Hearthvale with nothing and no memory of how they got there; ' : 'The newcomer is ';
    if (stranger) mine += `${castaway}nobody here knows them. You've never met them: treat them as an outsider, a little curious and a little wary, and let it show (things like "You're not from around here, are you?"). Warm up only if they're decent to you.\n`;
    if (n === this.reeve()) mine = this.ch === 'start' ? 'You are worried sick about the Hearth and want to ask the newcomer for help (they can ask what troubles you).' : this.lit() ? '' : 'You sent the newcomer to find the Ember. Your steward, Edric Vane, has not been seen for days.';
    if (n === this.brannoc()) mine = 'You are Old Brannoc, a hermit who lives at the crossroads shack, very old, knows the old stories of the Ember and the Barrow Kings, gruff but kind, likes herbs and tea.';
    return `${known}\n${now}\n${mine}`;
  }

  // ---------- watching for progress ----------
  update() {
    const g = this.game;
    if (this.pro === 'beach' || this.pro === 'met') {
      this.maudWatch();
      const cap = g.world.towns[0], P = g.player.pos;
      if (g.world.townAt(P.x, P.z, 4) === cap) {
        this.pro = 'done';
        g.ui.toast(`${cap.name}. Whatever brought you here, this is where you start again.`);
        g.audio.chime();
        setTimeout(() => g.hints.show('story'), 25000);
      }
    }
    if (this.ch === 'camp' && g.inv.count('book_wardenletter')) { g.ui.toast('A sealed letter from the chief\'s purse, signed only "W". Read it in your pack.'); this.advance('mine'); this.mineKit(); }
    if (this.ch === 'mine' && g.inv.count('barrow_key')) this.advance('barrow');
    if (this.ch === 'barrow' && g.inv.count('ember')) { g.ui.toast('The Ember. Warm in your hand, like something alive.'); this.advance('ret'); }
    if (this.ch === 'captain') {
      const st = g.dungeons.state.redcap;
      if ((st?.dead || []).some((id) => String(id).endsWith('B')) || g.inv.count('book_redcap')) { g.ui.toast('Captain Redcap is dead. Old Brannoc will want to hear it.'); this.advance('tale'); }
    }
  }

  // the chief of the marked camp carries the Warden's letter
  onChiefKilled(campId, b) {
    if (this.ch === 'camp' && campId === this.camp) this.game.props.pop('book_wardenletter', b.x, b.y + 0.8, b.z, 1);
  }

  // the Deepholt is dark: the chief had a torch and a draught on him, if you've none of your own
  mineKit() {
    const g = this.game;
    if (!g.quests.hasTool('torch') && !g.stats.kit?.torch) { (g.stats.kit = g.stats.kit || {}).torch = true; g.give('torch'); g.ui.toast('Among the chief\'s things: a torch. You\'ll want it underground.'); }
    if (!g.inv.count('potion_heal')) g.give('potion_heal');
  }

  onRead(key) {
    if (key === 'wardenletter' && this.ch === 'camp') { this.advance('mine'); this.mineKit(); }
  }

  serialize() { return { ch: this.ch, camp: this.camp, pro: this.pro, kindle: this.kindle }; }
  load(s) { if (s) { this.ch = CH[s.ch] ? s.ch : 'start'; this.camp = s.camp || null; this.pro = s.pro || null; this.kindle = s.kindle || null; } }
}
