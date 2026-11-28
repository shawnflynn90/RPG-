// Conversations with the people of Eldmoor. When the game runs as a published Claude artifact, each reply is
// written live by Claude playing the NPC (their name, job, family, personality, routine, what they know about
// the realm, and what they remember of you). Everywhere else a scripted conversation system answers.
import { LOCATION_STYLE } from '../world/worldData.js';

const $ = (s) => document.querySelector(s);
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
function direction(fx, fz, tx, tz) {
  const a = Math.atan2(tx - fx, -(tz - fz));
  return DIRS[Math.round(((a * 180) / Math.PI + 360) % 360 / 45) % 8];
}

export class Dialogue {
  constructor(game) {
    this.game = game;
    this.el = $('#dialogue');
    this.log = $('#dlg-log');
    this.opts = $('#dlg-options');
    this.input = $('#dlg-input');
    this.nameEl = $('#dlg-name');
    this.subEl = $('#dlg-sub');
    this.status = $('#dlg-status');
    this.open = false;
    this.npc = null;
    this.turns = [];
    this.ai = null;     // the Claude `sample` function when available
    this.aiState = 'unknown';
    this.busy = false;
    $('#dlg-send').onclick = () => this.send(this.input.value);
    this.input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') this.send(this.input.value); if (e.key === 'Escape') this.close(); });
    this.input.addEventListener('keyup', (e) => e.stopPropagation());
    $('#dlg-close').onclick = () => this.close();
    this.detectAI();
  }

  async detectAI() {
    try {
      if (!window.claude?.use) { this.aiState = 'off'; return; }
      const s = await window.claude.use('sample');
      this.ai = s || null;
      this.aiState = s ? 'ready' : 'off';
    } catch { this.aiState = 'off'; }
  }

  // ---------- context about the speaker ----------
  facts(n) {
    const g = this.game, w = g.world, s = n.town;
    const fam = (n.home?.residents || []).filter((m) => m !== n).map((m) => `${m.first} (${m.age === 'child' ? 'child' : m.job})`);
    const near = w.locations.filter((l) => l.type !== 'lake' && l.ref !== s).map((l) => ({ l, d: Math.hypot(l.x - s.x, l.z - s.z) })).sort((a, b) => a.d - b.d).slice(0, 10);
    const places = near.map(({ l, d }) => `${l.name} (${LOCATION_STYLE[l.type].label.toLowerCase()}, about ${(d / 1000).toFixed(1)} km ${direction(s.x, s.z, l.x, l.z)})`);
    const camps = near.filter(({ l }) => l.type === 'camp').map(({ l }) => l.name);
    const caves = near.filter(({ l }) => l.type === 'cave').map(({ l }) => l.name);
    const cleared = [...g.combat.cleared].map((id) => w.locations.find((l) => l.id === id)?.name).filter(Boolean);
    const lord = g.population.byTown.get(s.id)?.find((m) => m.job === 'lord');
    const act = g.population.activity(n, g.sky.hour);
    const doing = n.space !== 'out' ? (n.indoorRole === 'sleep' ? 'woken from sleep in your bed' : `inside ${n.inside?.kind === 'tavern' ? 'the tavern' : 'a building'}`) : act.where === 'patrol' ? 'patrolling the streets' : n.job === 'smith' ? 'working the forge' : n.job === 'farmer' ? 'working in the fields' : n.job === 'vendor' ? 'minding your market stall' : 'out in the town';
    return { fam, places, camps, caves, cleared, lord, doing };
  }

  persona(n) {
    const g = this.game, s = n.town, f = this.facts(n);
    const jobText = { townsfolk: 'townsperson', laborer: 'labourer', vendor: 'market vendor', merchant: 'shopkeeper', smith: 'blacksmith', innkeeper: 'innkeeper', barmaid: 'tavern server', priest: 'priest of the chapel', lord: `${n.title} and ruler of ${s.name}`, steward: `steward to the lord of ${s.name}`, guard: `town guard of ${s.name}`, farmer: 'farmer', fisher: 'fisherman', child: 'child' }[n.job] || n.job;
    const mem = n.memory.length ? n.memory.map((m) => `- ${m}`).join('\n') : '- You have never met this traveller before.';
    const disp = n.disposition > 2 ? 'You like and trust the traveller.' : n.disposition < -2 ? 'You dislike and distrust the traveller.' : 'You are neutral towards the traveller.';
    return `You are role-playing ${n.name}, a ${n.age === 'child' ? 'child' : n.age} ${n.female ? 'woman' : 'man'}${n.age === 'child' ? (n.female ? ' (a girl)' : ' (a boy)') : ''}, the ${jobText} in ${s.name}, a ${s.type} in the medieval realm of Eldmoor. ${s.desc}
Personality: ${n.traits.join(', ')}.
Household: ${f.fam.length ? f.fam.join(', ') : 'you live alone'}. You live in ${s.name}.
Right now it is ${g.sky.clockString()} (${g.sky.timeOfDayName().toLowerCase()}) and you are ${f.doing}.
${f.lord && f.lord !== n ? `${s.name} is ruled by ${f.lord.name}.` : ''}
Places you know of: ${f.places.join('; ')}.
Rumours: ${f.camps.length ? `bandits lurk at ${f.camps.join(' and ')}` : 'the roads are mostly safe'}; ${f.caves.length ? `folk say ghouls nest in ${f.caves.join(' and ')}, each led by something worse` : 'the caves are quiet'}.${f.cleared.length ? ` Word is that someone cleared out ${f.cleared.join(', ')}.` : ''}
What you remember of this traveller:
${mem}
${disp}
Rules: stay fully in character; speak plainly with a light old-fashioned flavour; keep each reply to 1-3 sentences; only know things a person of your station in this realm would know; never mention being an AI, games, or modern things. You may refuse, bargain, gossip, joke, give directions, or ask the traveller things. If the traveller threatens or insults you, react as you would.
Reply ONLY with JSON: {"say": "your spoken reply", "mood": "friendly" | "neutral" | "annoyed" | "afraid" | "hostile", "remember": "one short note worth remembering about this exchange, or empty", "end": false, "options": ["three", "short things the traveller", "might say next"]}`;
  }

  // ---------- UI ----------
  start(n) {
    if (this.open) return;
    this.npc = n;
    this.open = true;
    this.turns = [];
    this.game.input.enabled = false;
    this.game.input.exitLock();
    this.el.classList.add('open');
    this.nameEl.textContent = n.name;
    const job = { townsfolk: 'Townsfolk', laborer: 'Labourer', vendor: 'Market vendor', merchant: 'Shopkeeper', smith: 'Blacksmith', innkeeper: 'Innkeeper', barmaid: 'Tavern server', priest: 'Priest', lord: 'Lord of ' + n.town.name, steward: 'Steward', guard: 'Guard', farmer: 'Farmer', fisher: 'Fisher', child: 'Child' }[n.job] || n.job;
    this.subEl.textContent = `${job} · ${n.town.name}`;
    this.log.innerHTML = '';
    n.talking = true;
    const greet = this.greeting(n);
    this.add(n.first, greet, 'npc');
    this.turns.push({ role: 'assistant', content: JSON.stringify({ say: greet }) });
    this.setOptions(this.defaultOptions(n));
    this.status.textContent = this.aiState === 'ready' ? 'Speak freely: type anything, or pick a line.' : 'Pick a line or type a question.';
    setTimeout(() => this.input.focus(), 50);
  }

  close() {
    if (!this.open) return;
    const n = this.npc;
    this.open = false;
    this.el.classList.remove('open');
    if (n) {
      n.talking = false;
      if (n.memory.length > 10) n.memory.splice(0, n.memory.length - 10);
      n.lastMet = this.game.sky.clockString();
    }
    this.abort?.abort();
    this.game.input.enabled = true;
    this.game.input.requestLock();
    this.game.save();
  }

  add(who, text, cls) {
    const p = document.createElement('p');
    p.className = cls;
    const b = document.createElement('b');
    b.textContent = who + ': ';
    const span = document.createElement('span');
    span.textContent = text;
    p.append(b, span);
    this.log.append(p);
    this.log.scrollTop = this.log.scrollHeight;
    return span;
  }

  setOptions(list) {
    this.opts.innerHTML = '';
    for (const t of list.slice(0, 4)) {
      const btn = document.createElement('button');
      btn.textContent = t;
      btn.onclick = () => this.send(t);
      this.opts.append(btn);
    }
    const bye = document.createElement('button');
    bye.textContent = 'Farewell.';
    bye.className = 'ghost';
    bye.onclick = () => { this.add('You', 'Farewell.', 'me'); this.add(this.npc.first, this.farewell(this.npc), 'npc'); setTimeout(() => this.close(), 900); };
    this.opts.append(bye);
  }

  async send(text) {
    text = (text || '').trim();
    if (!text || this.busy || !this.npc) return;
    this.input.value = '';
    const n = this.npc;
    this.add('You', text, 'me');
    this.turns.push({ role: 'user', content: text });
    if (this.aiState === 'ready') {
      this.busy = true;
      const span = this.add(n.first, '…', 'npc');
      this.status.textContent = `${n.first} is thinking…`;
      this.abort = new AbortController();
      try {
        const turns = [{ role: 'user', content: this.persona(n) + '\n\nThe traveller approaches you.' }, ...this.turns.slice(-12)];
        const r = await this.ai.json(turns, { modelTier: 'quick', cache: false, signal: this.abort.signal });
        const say = String(r?.say || '…');
        span.textContent = say;
        this.turns.push({ role: 'assistant', content: JSON.stringify({ say }) });
        if (r?.remember) n.memory.push(String(r.remember).slice(0, 160));
        const mood = String(r?.mood || 'neutral');
        n.disposition += mood === 'friendly' ? 0.5 : mood === 'annoyed' ? -0.5 : mood === 'hostile' ? -1.5 : 0;
        n.mood = mood;
        if (Array.isArray(r?.options) && r.options.length) this.setOptions(r.options.map(String));
        this.status.textContent = 'Speak freely: type anything, or pick a line.';
        if (r?.end) setTimeout(() => this.close(), 2200);
      } catch (e) {
        if (e?.code === 'not_granted' || e?.code === 'sampling_disabled' || e?.code === 'not_declared' || e?.code === 'capability_disabled') this.aiState = 'off';
        const reply = this.scripted(n, text);
        span.textContent = reply;
        this.turns.push({ role: 'assistant', content: JSON.stringify({ say: reply }) });
        this.status.textContent = e?.code === 'rate_limited' ? 'Claude is busy for a moment; scripted replies for now.' : e?.code === 'cancelled' ? '' : 'Scripted replies (Claude is not available here).';
      }
      this.busy = false;
    } else {
      const reply = this.scripted(n, text);
      this.add(n.first, reply, 'npc');
      this.turns.push({ role: 'assistant', content: JSON.stringify({ say: reply }) });
      this.setOptions(this.defaultOptions(n));
    }
  }

  // ---------- scripted fallback ----------
  greeting(n) {
    const t = this.game.sky.hour;
    const tod = t < 12 ? 'morning' : t < 18 ? 'afternoon' : 'evening';
    if (n.indoorRole === 'cower' && n.space !== 'out') return pick(['Please! Don\'t hurt me, I\'ve done nothing to you!', 'Stay back! The guards are coming!', 'Take whatever you want, just leave us be!']);
    if (n.indoorRole === 'sleep' && n.space !== 'out') return pick(['Wha—? Who let you in? It\'s the middle of the night!', 'Get out of my house before I call the guard!']);
    if (n.disposition < -2) return pick(['You again. What do you want?', 'Say your piece and be gone.']);
    if (n.memory.length) return pick([`Ah, you're back. Good ${tod}.`, `Well met again, traveller.`, `Back in ${n.town.name}, are you?`]);
    const by = {
      guard: [`Keep your weapon sheathed in ${n.town.name}, stranger.`, 'Move along, citizen.', `Trouble on the roads? Report it to the watch.`],
      merchant: [`Good ${tod}! Come in, have a look at my wares.`, 'Finest goods this side of the Greyspine!'],
      vendor: ['Fresh from the fields this morning!', `Good ${tod}, traveller. Buying?`],
      innkeeper: [`Welcome to the ${n.work?.kind === 'tavern' ? 'inn' : 'house'}! Ale's cold and the stew's hot.`],
      smith: ['Mind the sparks. Need something mended?'],
      priest: ['Peace be with you, child.'],
      lord: [`You stand before the ${n.title} of ${n.town.name}. Speak.`],
      child: ['Are you an adventurer? Have you seen a dragon?', 'My mum says I shouldn\'t talk to strangers.'],
      farmer: [`Good ${tod}. Long day in the fields.`],
    }[n.job] || [`Good ${tod}.`, `Fair ${tod} to you, traveller.`, 'Can I help you?', 'Hm? Oh, hello.'];
    return pick(by);
  }

  farewell(n) { return pick(['Safe travels.', 'Gods keep you.', 'Mind the roads.', `Come back to ${n.town.name} soon.`, 'Farewell then.']); }

  defaultOptions(n) {
    const o = ['Who are you?', 'What news, any rumours?', `Tell me about ${n.town.name}.`];
    if (n.job === 'guard') o.push('Any trouble lately?');
    else if (n.job === 'lord') o.push('Is there work for a sellsword?');
    else o.push('Where should a traveller go?');
    return o;
  }

  scripted(n, text) {
    const t = text.toLowerCase();
    const f = this.facts(n);
    n.memory.push(`Spoke with the traveller about: ${text.slice(0, 60)}`);
    if (/who are you|your name|name\?/.test(t)) {
      const jobLine = { guard: `I keep the peace in ${n.town.name}.`, merchant: 'I keep the shop on the street.', vendor: 'I sell at the market stalls.', smith: 'I work the forge.', innkeeper: 'I run the inn.', barmaid: 'I serve at the tavern.', priest: 'I tend the chapel.', lord: `I rule ${n.town.name} in the name of the realm.`, farmer: 'I farm the fields outside the walls.', child: 'I live here with my family!' }[n.job] || 'I live and work here.';
      return `${n.name}. ${jobLine}${f.fam.length ? ` I live with ${f.fam.slice(0, 2).join(' and ')}.` : ''}`;
    }
    if (/rumou?r|news|gossip|heard/.test(t)) {
      const opts = [];
      if (f.camps.length) opts.push(`They say bandits have made camp at ${f.camps[0]}. Wouldn't go there alone.`);
      if (f.caves.length) opts.push(`My cousin swears something foul lives in ${f.caves[0]}. Ghouls, and a big one leading them.`);
      if (f.cleared.length) opts.push(`Heard someone cleared out ${f.cleared[0]}. Was that you?`);
      opts.push(`Prices keep rising, and the ${f.lord ? f.lord.title : 'lord'} wants more taxes.`);
      return pick(opts);
    }
    if (/about|town|village|here/.test(t)) return `${n.town.name}? ${n.town.desc} ${f.lord && f.lord !== n ? `${f.lord.name} rules from the hall at the back of town.` : ''}`;
    if (/where|go|travel|direction|find/.test(t)) {
      const named = this.game.world.locations.find((l) => t.includes(l.name.toLowerCase()));
      if (named) { const d = Math.hypot(named.x - n.town.x, named.z - n.town.z); return `${named.name}? That's about ${(d / 1000).toFixed(1)} leagues... well, kilometres, ${direction(n.town.x, n.town.z, named.x, named.z)} of here.`; }
      return `Try ${f.places[0] || 'the road south'}. Or ${f.places[1] || 'the old ruins'}, if you've a brave heart.`;
    }
    if (/work|job|coin|gold|sellsword|quest/.test(t)) return f.camps.length ? `Bandits at ${f.camps[0]} have been robbing travellers. Clear them out and you'll be thanked in every tavern.` : 'Not much work going, I\'m afraid.';
    if (/trouble|danger|bandit/.test(t)) return f.camps.length ? `${f.camps[0]} is the worst of it. Their chief is a brute.` : 'Quiet lately, gods be thanked.';
    if (/kill|die|threat|stupid|idiot/.test(t)) { n.disposition -= 2; return pick(['I don\'t care for your tone.', 'Guards! ...No? Then leave me be.']); }
    if (/thank/.test(t)) { n.disposition += 0.5; return pick(['Think nothing of it.', 'Any time, friend.']); }
    return pick(['Hm. Can\'t say I know much about that.', 'You ask strange questions, traveller.', 'I\'m not sure what you mean.', 'Couldn\'t tell you, sorry.']);
  }

  // short ambient lines when you pass by
  bark(n) {
    const h = this.game.sky.hour;
    const l = {
      guard: ['Watch yourself.', 'Stay out of trouble.', h > 20 || h < 5 ? 'Late to be wandering, isn\'t it?' : 'Keep moving.', 'No lollygagging.'],
      vendor: ['Fresh bread! Apples!', 'Cloth from Gullhaven, finest weave!', 'Come, come, have a look!'],
      merchant: ['Open for trade!', 'Best prices in town!'],
      child: ['Tag, you\'re it!', 'Are you a knight?', 'Mum! There\'s a stranger!'],
      smith: ['*clang* *clang*'],
    }[n.job] || ['Morning.', 'Good day.', 'Busy day...', 'Hm.', 'Have you heard about the bandits?', 'Lovely weather.', 'Evening.'];
    return pick(l);
  }
}

function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
