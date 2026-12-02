// What townsfolk feel about you, and how it shows. Each person carries anger, fear and trust (their
// disposition) that rise with what happens to them or what they see, and fade with time. Their mood
// decides how they greet you, what they say in passing, whether they'll trade, and how a confrontation
// goes. News travels: what you did spreads through a town as gossip within the hour.
import { ITEMS, toolKind } from '../items/Items.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const KIND = ['kind', 'gentle', 'cheerful'];
const HARD = ['proud', 'stern', 'gruff'];

export class Minds {
  constructor(game) {
    this.game = game;
    this.rumors = {}; // town id -> [{ kind, good, text, at }]
    this.decayT = 0;
  }

  init(n) {
    if (n.anger === undefined) n.anger = 0;
    if (n.fear === undefined) n.fear = 0;
    if (n.disposition === undefined) n.disposition = 0;
    if (!n.heard) n.heard = [];
  }

  now() { return this.game.now(); }

  // something happened to (or in front of) this person
  feel(n, { anger = 0, fear = 0, trust = 0 } = {}, note) {
    this.init(n);
    // the timid get frightened where the bold get angry
    const timid = n.age === 'old' || n.traits.includes('shy') || n.traits.includes('gentle');
    if (timid && anger > 0) { fear += anger * 0.6; anger *= 0.5; }
    n.anger = Math.max(0, Math.min(10, n.anger + anger));
    n.fear = Math.max(0, Math.min(10, n.fear + fear));
    n.disposition = Math.max(-10, Math.min(10, (n.disposition || 0) + trust));
    if (note) { n.memory.push(`Day ${this.game.sky.day + 1}: ${note}`); if (n.memory.length > 14) n.memory.shift(); }
  }

  rumor(townId, kind, good, text) {
    const list = (this.rumors[townId] = this.rumors[townId] || []);
    list.push({ id: `${kind}${Math.round(this.now() * 1000)}`, kind, good, text, at: this.now() });
    if (list.length > 8) list.shift();
  }

  // ---------- moods ----------
  mood(n) {
    this.init(n);
    if (n.hostile) return 'hostile';
    if (n.fear >= 6) return 'afraid';
    if (n.anger >= 6) return 'furious';
    if (n.anger >= 3) return 'annoyed';
    if (n.fear >= 3) return 'nervous';
    const d = n.disposition || 0;
    if (d <= -4) return 'cold';
    if (d <= -1.5) return 'wary';
    if (d >= 4) return 'friend';
    if (d >= 1.5) return 'warm';
    return 'neutral';
  }

  moodWords(n) {
    return { hostile: 'furious and ready to fight', afraid: 'frightened of the newcomer', furious: 'very angry with the newcomer', annoyed: 'annoyed with the newcomer', nervous: 'nervous around the newcomer', cold: 'cold and distrustful', wary: 'wary', neutral: 'neutral', warm: 'warm and friendly', friend: 'fond of the newcomer, like an old friend' }[this.mood(n)];
  }

  // ---------- passing time: tempers cool, fears fade, news spreads ----------
  update(dt) {
    const g = this.game;
    this.decayT += dt;
    if (this.decayT < 2) return;
    const hours = this.decayT * 24 / (g.sky.minutesPerDay * 60);
    this.decayT = 0;
    const now = this.now();
    for (const n of g.people.active) {
      this.init(n);
      if (!n.hostile) { n.anger = Math.max(0, n.anger - hours * 0.6); n.fear = Math.max(0, n.fear - hours * 0.9); }
      // gossip reaches people about an hour after the fact
      for (const r of this.rumors[n.town] || []) {
        if (now - r.at < 0.04 || n.heard.includes(r.id)) continue;
        n.heard.push(r.id);
        if (n.heard.length > 20) n.heard.shift();
        n.disposition = Math.max(-10, Math.min(10, n.disposition + (r.good ? 0.6 : -0.6)));
        n.lastRumor = r;
      }
    }
  }

  // ---------- greetings ----------
  greeting(n) {
    const g = this.game, P = g.player;
    this.init(n);
    const m = this.mood(n);
    const h = g.sky.hour;
    const tod = h < 5 ? 'Evening' : h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening';
    const daysSince = n.lastMet !== undefined ? this.now() - n.lastMet : null;
    n.lastMet = this.now();
    if (n.plan?.pose === 'sleep' || n.wokenT > 0) return pick(['*yawns* Wha— do you know what hour it is?', 'Mmph... can\'t it wait till morning?', 'You woke me. This had better be good.']);
    if (n.age === 'child') {
      if (m === 'afraid' || m === 'nervous' || m === 'furious') return pick(['Waaah! Mum! MUM!', 'G-go away! I\'ll tell the guard!', 'Leave me alone!']);
      return pick(['Hiya!', 'Are you an adventurer?', 'Wanna see a frog I caught?', 'Hello, mister!', 'Can I ride your horse?', 'You talk funny.']);
    }
    if (n.job === 'guard') {
      if ((g.law.bounty[n.town] || 0) > 0) return pick(['You\'ve a fine to settle, and I\'ve a mind to collect it.', 'Criminal. Pay what you owe.']);
      if (m === 'friend' || m === 'warm') return pick(['Citizen. Good to see an honest face.', 'All quiet, thanks to folk like you.']);
      if (daysSince === null && g.law.repOf(n.town) < 8) return pick(['Haven\'t seen your face before. Keep your nose clean while you\'re here.', 'A stranger. Where have you come from, then?', 'New in town? Mind yourself. We keep a close eye on strangers.']);
      return pick(['Move along, citizen.', 'Keep the peace and we\'ll get along.', 'Anything to report?', 'Mind yourself in town.']);
    }
    const parts = [];
    const pools = {
      afraid: ['P-please, I don\'t want any trouble.', 'Stay back! What do you want from me?', 'Don\'t hurt me... what is it?'],
      furious: ['You\'ve got some nerve, showing your face here.', 'Get away from me before I do something I regret.', 'After what you did? Say your piece and go.'],
      annoyed: ['What now?', 'Make it quick.', 'I\'m still sore about earlier, you know.', 'Oh. It\'s you.'],
      nervous: ['Oh! You startled me.', 'Is... is everything alright?', 'Y-yes? Can I help?'],
      cold: ['Hmph. You.', 'I\'ve nothing much to say to you.', 'Folk talk about you, you know. None of it good.'],
      wary: ['Can I help you?', 'Hm. Yes?', 'What is it you want?'],
      neutral: [`${tod}.`, `${tod} to you.`, 'Hello there.', 'Afternoon, stranger.'.replace('Afternoon', tod)],
      warm: ['Ah, good to see you!', `${tod}! Nice to see a familiar face.`, 'Hello again! How are you keeping?'],
      friend: ['Well met, friend! What can I do for you?', 'There you are! Always a pleasure.', 'My favourite newcomer! Come, talk a while.'],
    };
    // a face nobody knows
    const stranger = daysSince === null && g.law.repOf(n.town) < 8 && (m === 'neutral' || m === 'wary' || m === 'warm');
    if (stranger) pools[m] = ['You\'re not from around here, are you?', 'Don\'t think I know your face.', 'A stranger! We don\'t get many of those.', 'New in town? You\'ve the look of someone who\'s had a hard road.', 'Hm. Not from these parts, are you?', 'Well now. And who might you be?'];
    let line = pick(pools[m] || pools.neutral);
    if (line === n.lastGreeting) line = pick(pools[m] || pools.neutral);
    n.lastGreeting = line;
    parts.push(line);
    // context, at most one or two extra remarks
    const extras = [];
    // the weather is always worth a word
    const W = g.weather;
    if (W && !g.underground && Math.random() < 0.45) {
      if (W.kind === 'storm') extras.push(pick(['Some storm, eh? Best get indoors.', 'Hear that thunder? My dog\'s under the bed.', 'Wild night coming. Keep off the hills.']));
      else if (W.kind === 'rain') extras.push(pick(['Wet enough for you?', 'Good for the crops, this rain, if not for my boots.', 'Rain again. My roof\'s not going to like it.']));
      else if (W.kind === 'mist') extras.push(pick(['Can\'t see your hand in front of you this morning.', 'Thick mist. Mind you don\'t walk into the well.']));
      else if (W.kind === 'clear' && g.sky.night < 0.3) extras.push(pick(['Lovely day for it.', 'Sun\'s out. Makes a change.', 'Fine weather. Shame to be working.']));
    }
    const q = g.quests.forNpc(n);
    if (q.some((x) => g.quests.ready(x))) extras.push('Is that our business finished?');
    else if (q.some((x) => x.state === 'offered') && (m === 'neutral' || m === 'warm' || m === 'friend')) extras.push('Actually, I could use a hand with something, if you\'ve a moment.');
    else if (q.some((x) => x.state === 'active')) extras.push('How are you getting on with that favour?');
    const done = g.quests.list.find((x) => x.giver === n.id && x.state === 'done');
    if (done && m !== 'furious' && m !== 'cold' && Math.random() < 0.5) extras.push(`Thanks again for helping with ${done.title.toLowerCase()}.`);
    if (daysSince !== null && daysSince < 0.08 && m !== 'afraid') extras.push(pick(['Back again?', 'Forget something?']));
    else if (daysSince !== null && daysSince > 3) extras.push('Haven\'t seen you in a while.');
    if (g.tool === 'sword' && !g.held && m !== 'friend') extras.push(pick(['And put that sword away, would you?', 'Must you wave that blade about?']));
    if (g.gear?.body === 'rags') extras.push(pick(['Those clothes have seen better days.', 'Did you swim here?', 'You\'re dripping on my doorstep.']));
    else if (stranger && Math.random() < 0.4 && g.story?.pro) extras.push(pick(['They say something washed up on the beach. Was that you?', 'Folk are already talking about the stranger from the shore.']));
    if (P.health < 40) extras.push(pick(['You\'re hurt! What happened to you?', 'You look terrible. Get some rest.']));
    if (n.lastRumor && !n.lastRumor.told) {
      extras.push(n.lastRumor.good ? pick(['Word is you\'ve been helping folk around here.', 'I hear good things about you.']) : pick([`I heard about ${n.lastRumor.text}.`, `Folk are saying you were mixed up in ${n.lastRumor.text}.`]));
      n.lastRumor.told = true;
    }
    if (n.plan?.key === 'tavern' && m !== 'afraid' && m !== 'furious') extras.push(pick(['Pull up a stool.', 'Buy you a drink?', 'Good ale tonight.']));
    else if (n.plan?.key === 'work' || n.plan?.key === 'stall') extras.push(({ smith: 'Busy day at the forge.', baker: 'Bread\'s fresh this morning.', innkeeper: 'Food, drink, or a bed?', shopkeeper: 'Have a look around.', herbalist: 'Mind the jars.', carpenter: 'Sawdust everywhere, sorry.', vendor: 'Best in the valley, this.', reeve: 'More papers, always more papers.' })[n.job] || '');
    else if (n.plan?.key?.startsWith('farm')) extras.push('Hard work, the fields.');
    if (n.workplace) extras.push(pick([`Work's going well at ${n.workplace.data?.shop?.name || 'the shop'}.`, 'Thanks again for the job.', 'Busy day at the shop.']));
    const shop = g.business.shops().find((s) => s.info.sold > 8);
    if (shop && (m === 'warm' || m === 'friend') && Math.random() < 0.3) extras.push(`I had a lovely meal at ${shop.info.name}.`);
    const ex = extras.filter(Boolean);
    if (ex.length) parts.push(ex[0]);
    if (ex.length > 1 && Math.random() < 0.4) parts.push(ex[1]);
    return parts.join(' ');
  }

  // ---------- gifts ----------
  giftValue(n, id) {
    const d = ITEMS[id];
    let v = d.value / 10;
    if (d.cat === 'dish' || d.cat === 'potion') v += 1;
    if (id === 'flowers' || id === 'chamomile') v += 1.5;
    const likes = { smith: ['iron_ingot', 'iron_ore', 'ale'], baker: ['flour', 'wheat', 'berries'], innkeeper: ['ale', 'cider', 'berry_wine'], herbalist: ['glowcap', 'snowbell', 'quartz'], farmer: ['wheat_seeds', 'carrot_seeds', 'ale'], woodcutter: ['ale', 'stew'], fisher: ['fishing_rod', 'ale'], carpenter: ['plank', 'log'], reeve: ['book', 'candle'], guard: ['ale', 'roast_meat'] }[n.job] || [];
    if (likes.includes(id)) v += 2;
    return Math.min(4, v);
  }

  give(n, id) {
    const g = this.game;
    if (!g.inv.take(id)) return null;
    const v = this.giftValue(n, id);
    this.feel(n, { anger: -v * 1.5, fear: -v, trust: v }, `The newcomer gave me a gift: ${ITEMS[id].name.toLowerCase()}.`);
    g.skills.add('speech', 3);
    if (v >= 2.5) return pick([`For me? Oh, how thoughtful. Thank you!`, `My favourite! You shouldn't have.`, `Well! That's very kind of you.`]);
    if (v >= 1) return pick(['Thank you, that\'s kind.', 'Oh, thank you.', 'How nice. Thanks.']);
    return pick(['Er... thanks, I suppose.', 'What am I meant to do with this?', 'Hm. Well. Thank you.']);
  }

  // ---------- confrontations ----------
  // the player tries to talk someone down (or up)
  standoff(n, choice) {
    const r0 = this.standoffInner(n, choice);
    this.game.skills.add('speech', r0.ok ? 10 : 3);
    return r0;
  }

  standoffInner(n, choice) {
    const g = this.game, P = g.player, people = g.people;
    this.init(n);
    const kind = n.traits.some((t) => KIND.includes(t)) ? 0.15 : 0, hard = n.traits.some((t) => HARD.includes(t)) ? 0.15 : 0;
    const armed = !g.held && ['sword', 'axe', 'pickaxe', 'knife', 'mace', 'silver_sword', 'emberblade'].includes(toolKind(g.tool));
    const combat = g.skills.level('combat'), trade = g.skills.level('trading') * 0.5 + g.skills.level('speech') * 1.5;
    const guard = n.job === 'guard';
    const r = Math.random();
    switch (choice) {
      case 'apologize': {
        const p = 0.35 + kind - hard - n.anger * 0.035 + (n.disposition || 0) * 0.03 + trade * 0.015 - (guard ? 0.3 : 0);
        if (r < p) { this.calm(n, 3, 0.5); return { ok: true, say: pick(['...Fine. But don\'t you ever do that again.', 'Hmph. Alright. Apology accepted, I suppose.', 'You\'re lucky I\'m in a forgiving mood.']) }; }
        n.anger = Math.min(10, n.anger + 0.5);
        return { ok: false, say: pick(['Sorry won\'t mend this!', 'Too late for sorry!', 'You think words fix this?']) };
      }
      case 'pay': {
        const amt = this.price(n);
        if (g.gold < amt) return { ok: false, say: 'You haven\'t even got the coin. Pathetic!' };
        if (guard) {
          g.gold -= amt; g.law.bounty[n.town] = 0; g.law.calm(n.town); g.audio.coins();
          return { ok: true, say: 'That settles it. Now behave yourself.' };
        }
        const p = 0.75 - hard * 1.5 + kind - (n.anger > 8 ? 0.2 : 0);
        if (r < p) { g.gold -= amt; g.audio.coins(); this.calm(n, 4, 1); return { ok: true, say: pick(['...That\'ll do. Now get out of my sight.', 'Right. We\'re square. For now.', 'Hm. Fair enough.']) }; }
        return { ok: false, say: pick(['I don\'t want your filthy money!', 'You can\'t buy your way out of this!']) };
      }
      case 'threaten': {
        if (guard) { g.law.bounty[n.town] = (g.law.bounty[n.town] || 0) + 10; return { ok: false, say: 'Threatening the guard? That\'s another ten on your fine.' }; }
        const p = 0.15 + (armed ? 0.25 : 0) + combat * 0.04 + (n.fear * 0.05) - (g.law.brave(n) ? 0.25 : 0) - hard;
        if (r < p) {
          n.hostile = false; n.pursue = false; n.fear = Math.min(10, n.fear + 5);
          people.flee(n, 10);
          this.feel(n, { trust: -1 }, 'The newcomer threatened me and I ran.');
          return { ok: true, say: pick(['Alright, alright! I\'m going!', 'Y-you\'re mad! Leave me be!', 'Fine! Keep your distance!']) };
        }
        n.anger = Math.min(10, n.anger + 2); n.rage = 1.4;
        return { ok: false, say: pick(['You don\'t scare me!', 'Big words. Let\'s see you back them up!', 'Ha! Try it!']) };
      }
      case 'taunt': {
        n.anger = Math.min(10, n.anger + 3);
        if (!g.law.brave(n) && !guard && Math.random() < 0.4) {
          n.hostile = false; people.flee(n, 8); n.fear = Math.min(10, n.fear + 3);
          return { ok: true, say: pick(['I... I\'m going to tell the guard about you!', 'You\'re a monster!']) };
        }
        n.rage = 1.6;
        if (!n.hostile) people.attack(n, 'taunt');
        return { ok: false, say: pick(['That\'s it, I\'ll knock your teeth in!', 'You\'ll regret that!', 'Come here and say that!']) };
      }
      case 'surrender': {
        if (guard) { g.law.jail(g.world.towns.find((t) => t.id === n.town)); return { ok: true, say: 'Smart choice. Come along.' }; }
        this.calm(n, 2, 0); n.fear = Math.max(0, n.fear - 1);
        return { ok: true, say: pick(['Hmph. Get out of here, then.', 'Coward. Go on, clear off.']) };
      }
      case 'reassure': {
        const p = 0.45 + kind + (n.disposition || 0) * 0.05 - n.fear * 0.04;
        if (r < p) { n.fear = Math.max(0, n.fear - 4); n.fleeT = 0; this.feel(n, { trust: 0.3 }); return { ok: true, say: pick(['...Alright. Alright. I believe you.', 'You promise? ...Fine.']) }; }
        return { ok: false, say: pick(['Keep away from me!', 'I don\'t believe you!']) };
      }
      case 'rob': {
        const amt = 5 + Math.floor(Math.random() * 20);
        n.fear = Math.min(10, n.fear + 3); n.fleeT = 0;
        g.gold += amt;
        this.feel(n, { trust: -4, anger: 2 }, `The newcomer robbed me of ${amt} gold.`);
        g.law.crime('theft', { x: n.x, z: n.z, victim: n, value: amt, town: g.world.towns.find((t) => t.id === n.town) });
        people.flee(n, 12);
        return { ok: true, say: `H-here! ${amt} gold, it's all I have! Now leave me alone!` };
      }
      default: return { ok: false, say: '' };
    }
  }

  price(n) {
    if (n.job === 'guard') return Math.ceil((this.game.law.bounty[n.town] || 0) * 1.25) || 20;
    return Math.round(10 + n.anger * 4);
  }

  calm(n, anger, trust) {
    const g = this.game;
    g.people.calm(n);
    this.feel(n, { anger: -anger, trust });
    n.fleeT = 0;
  }
}
