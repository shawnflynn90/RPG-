// Conversations. When the game runs as a published Claude artifact, each townsperson's replies are written
// live by Claude from who they are, what they are doing, what their town needs, and what they remember of
// you. Everywhere else a small scripted conversation answers instead.
import { esc } from '../ui/UI.js';
import { ITEMS } from '../items/Items.js';
import { ROLES } from '../systems/Economy.js';
import { HORSE_PRICE } from './Horses.js';

const JOB = { stablemaster: 'stablemaster who keeps the town\'s horses (sells them for 260 gold)', child: 'child', herbalist: 'herbalist who runs the apothecary', guard: 'town guard', shopkeeper: 'shopkeeper of the general store', smith: 'blacksmith', baker: 'baker', carpenter: 'carpenter', innkeeper: 'innkeeper of the tavern', server: 'server at the tavern', reeve: 'reeve (the town official who keeps the records and sells empty houses)', hermit: 'old hermit', hunter: 'hunter', peddler: 'travelling peddler', brewer: 'brewer who runs a brewery', netmender: 'old woman who mends nets in a cottage by the shore', merchant: 'travelling merchant pushing a handcart of goods', pilgrim: 'pilgrim walking the wayside shrines', minstrel: 'wandering minstrel', courier: 'courier carrying letters between the towns', bathkeeper: 'keeper of the hot springs bathhouse', miller: 'miller who keeps the windmill', farmer: 'farmer', woodcutter: 'woodcutter', fisher: 'fisher', labourer: 'labourer', townsfolk: 'townsperson', vendor: 'market vendor', customer: 'customer' };
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const dirTo = (fx, fz, tx, tz) => DIRS[Math.round(((Math.atan2(tx - fx, -(tz - fz)) * 180 / Math.PI + 360) % 360) / 45) % 8];

export class Talk {
  constructor(game) {
    this.game = game;
    this.ai = null;
    this.npc = null;
    this.log = [];
    this.busy = false;
    this.detect();
  }

  async detect() {
    try {
      if (!window.claude?.use) return;
      this.ai = (await window.claude.use('sample')) || null;
    } catch { this.ai = null; }
  }

  town(n) { return this.game.world.towns.find((t) => t.id === n.town) || this.game.world.nearestTown(n.x, n.z).town; }

  facts(n) {
    const g = this.game, t = this.town(n), info = g.towns.byTown.get(t.id);
    const near = g.world.towns.filter((o) => o !== t).map((o) => ({ o, d: Math.hypot(o.x - t.x, o.z - t.z) })).sort((a, b) => a.d - b.d).slice(0, 4)
      .map(({ o, d }) => `${o.name} (${o.label.toLowerCase()}, ${(d / 1000).toFixed(1)} km ${dirTo(t.x, t.z, o.x, o.z)})`);
    const shops = info ? info.houses.filter((h) => h.kind !== 'home').map((h) => h.title) : [];
    const sale = info ? info.houses.filter((h) => h.forSale && h.owner !== 'player').map((h) => `${h.w * 3}x6 m house for ${h.price} gold`) : [];
    const jobs = (g.economy.contracts.get(t.id) || []).map((c) => `${c.from} wants ${c.n} ${ITEMS[c.item].name.toLowerCase()} for ${c.reward} gold`);
    const mine = g.business.shops().map((s) => `"${s.info.name}" (${s.info.open ? 'open' : 'closed'}, ${g.world.nearestTown(s.counter.x, s.counter.z).town?.name || 'the wilds'})`);
    const owned = [...g.building.houses.values()].filter((h) => h.owner === 'player').length;
    return { t, near, shops, sale, jobs, mine, owned };
  }

  persona(n) {
    const g = this.game, f = this.facts(n);
    const mem = n.memory.length ? n.memory.slice(-8).map((m) => `- ${m}`).join('\n') : '- You have never met this newcomer before.';
    const disp = `Right now you feel ${g.minds.moodWords(n)}. Let this colour everything you say: an angry person is curt or hostile, a frightened one nervous, a friend warm. Do not suddenly become friendly unless the newcomer earns it in this conversation.`;
    const doing = n.plan?.pose === 'sleep' ? 'you were asleep and have just been woken' : n.plan?.key === 'work' || n.plan?.key === 'stall' ? 'working' : n.plan?.key === 'tavern' ? 'relaxing in the tavern' : n.plan?.key === 'home' ? 'at home' : 'going about your day';
    return `You are role-playing ${n.name}, ${n.age === 'child' ? (n.female ? 'a little girl of about eight' : 'a little boy of about eight') : n.female ? 'a woman' : 'a man'}${n.age === 'old' ? ' getting on in years' : ''}, the ${JOB[n.job] || n.job} ${n.traveller ? 'passing by on the road near' : n.wild ? 'living out on the road near' : 'in'} ${f.t.name}, a ${f.t.label.toLowerCase()} in the medieval valley of Hearthvale.
Personality: ${n.traits.join(', ') || 'ordinary'}.
It is ${g.sky.timeString()} on day ${g.sky.day + 1}; you are ${doing}.
${f.t.name} has: ${f.shops.join(', ') || 'no shops'}; a market square with a well and stalls; a notice board where people post paid jobs.
Jobs posted today: ${f.jobs.join('; ') || 'none'}.
Empty houses the reeve is selling: ${f.sale.join('; ') || 'none'}.
Nearby places: ${f.near.join('; ')}.
How life works here (only mention if relevant): anyone may fell trees, mine rocks, farm, build a house anywhere, cook, and open a shop by setting up a counter and stocking it; merchants buy and sell goods.
${g.story.persona(n)}${n.traveller ? `\nYou are on the road, travelling between towns; you are not from here. You met the newcomer on the road.` : ''}${n.wild ? `\nYou don't live in a town: you live at ${g.places.list.find((p) => p.id === n.place)?.name || 'a place by the road'}, out on the road near ${f.t.name}. ${n.lore || ''}` : ''}
${this.questLine(n)}The newcomer is ${g.law.repWord(n.town)} in ${f.t.name}${(g.law.bounty[n.town] || 0) > 0 ? ' and is wanted by the guard for crimes here' : ''}.
The newcomer ${f.owned ? `owns ${f.owned} house(s) in the valley` : 'owns no house yet'}${f.mine.length ? ` and runs these shops: ${f.mine.join(', ')}` : ''}. They have ${g.gold} gold.
What you remember of the newcomer:
${mem}
${disp}
Rules: stay fully in character; speak plainly with a light old-fashioned flavour; 1-3 sentences per reply; only know what someone in your position would; never mention being an AI or anything modern. You can gossip, give advice and directions, haggle, ask questions, or ask the newcomer for a favour.
Reply ONLY with JSON: {"say": "your reply", "mood": "friendly"|"neutral"|"annoyed", "remember": "short note worth remembering, or empty", "options": ["three short things", "the newcomer", "might say next"]}`;
  }

  questLine(n) {
    const g = this.game;
    const qs = g.quests.forNpc(n);
    if (qs.length) g.hints?.show('quests');
    const out = [];
    for (const q of qs) {
      if (q.state === 'offered') out.push(`You have a favour to ask (mention it if they ask about work or help): "${q.text}"`);
      if (q.state === 'active') out.push(`The newcomer agreed to help you with "${q.title}"${g.quests.ready(q) ? ' and seems to have done it' : ', not done yet'}.`);
    }
    const letter = g.quests.deliverTo(n);
    if (letter) out.push(`The newcomer is carrying a letter for you from ${letter.giverName}.`);
    return out.length ? out.join('\n') + '\n' : '';
  }

  greeting(n) {
    const g = this.game;
    if (n.visitor) return ['Smells good in here!', 'What have you got today?', 'I heard about this place from a friend.'][Math.floor(Math.random() * 3)];
    if (n.plan?.pose === 'sleep') return '*yawns* Wha— it\'s the middle of the night!';
    if (n.job === 'guard') return (g.law.bounty[n.town] || 0) > 0 ? 'You\'ve a fine to pay, citizen.' : 'Keep the peace and we\'ll get along.';
    if (n.disposition < -2) return 'You again. What do you want?';
    const qready = g.quests.forNpc(n).find((q) => g.quests.ready(q));
    if (qready) return `Oh! Have you finished "${qready.title}"?`;
    if (g.quests.forNpc(n).some((q) => q.state === 'offered')) return 'Oh, hello. I could really use a hand with something, if you have a moment.';
    const h = g.sky.hour;
    const tod = h < 12 ? 'Good morning' : h < 18 ? 'Good day' : 'Good evening';
    if (n.memory.length) return `${tod} again! What can I do for you?`;
    const intro = { smith: 'Need something forged?', baker: 'Fresh bread, still warm.', innkeeper: 'Welcome! Food, drink, or a bed?', shopkeeper: 'Have a look around, I stock a bit of everything.', carpenter: 'Planks, furniture, you name it.', reeve: 'Looking to settle here? I have houses for sale.', vendor: 'Best produce in the valley!', farmer: 'Hard work, the fields, but honest.' }[n.job] || 'Haven\'t seen you about before.';
    return `${tod}, stranger. ${intro}`;
  }

  open(n) {
    const g = this.game;
    this.busy = false;
    this.npc = n;
    g.people.talking = n;
    n.face = Math.atan2(g.player.pos.x - n.x, g.player.pos.z - n.z);
    g.minds.init(n);
    // someone squaring up to you, or cowering, isn't up for small talk
    if (!n.visitor && (n.hostile || n.fear >= 6 || n.fleeT > 0)) { this.confront(n); return; }
    this.log = [{ who: n.name, text: n.visitor ? this.greeting(n) : g.minds.greeting(n) }];
    this.pendingOffer = null;
    this.options = ['Any work going?', 'Tell me about this place.', 'Any advice for a newcomer?'];
    const trader = g.economy.isTrader(n);
    this.faceNpc(n);
    g.ui.open({
      side: true, id: 'talk',
      title: n.name,
      sub: `${(JOB[n.job] || n.job).replace(/ \(.*/, '')}${n.visitor ? '' : ' · ' + (this.town(n)?.name || '')}${this.ai ? ' · replies written by Claude' : ''}`,
      body: () => `
        <div class="dlg-log" id="dlg-log">${this.log.map((l) => (l.me ? `<p class="me">“${esc(l.text)}”</p>` : `<p><b>${esc(l.who)}:</b> ${esc(l.text)}</p>`)).join('')}${this.busy ? '<p class="me">…</p>' : ''}</div>
        <div class="dlg-opts">${this.options.map((o, i) => `<button class="btn" data-act="opt" data-arg="${i}" ${this.busy ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
        <div class="field"><input id="dlg-input" type="text" maxlength="200" placeholder="Say anything…" autocomplete="off" /><button class="btn primary" data-act="say">Say</button></div>
        <div class="dlg-opts">${g.story.buttons(n)}${this.questButtons(n)}${trader ? '<button class="btn" data-act="trade">Trade</button>' : ''}${n.job === 'reeve' ? '<button class="btn" data-act="houses">Houses for sale</button>' : ''}${n.job === 'innkeeper' ? '<button class="btn" data-act="room">Rent a bed (10g)</button>' : ''}${n.job === 'stablemaster' ? `<button class="btn primary" data-act="horse">Buy a horse (${HORSE_PRICE}g)</button>` : ''}${g.business.canHire(n) && g.business.shops().length ? '<button class="btn" data-act="hire">Would you work for me?</button>' : ''}${n.workplace ? '<button class="btn" data-act="fire">You\'re let go</button>' : ''}${n.visitor ? '' : '<button class="btn" data-act="gift">Give a gift</button>'}<button class="btn" data-act="board">Jobs board</button><button class="btn" data-act="bye">Goodbye</button></div>`,
      after: (body) => {
        const inp = body.querySelector('#dlg-input');
        if (this.draft) inp.value = this.draft;
        inp.oninput = () => (this.draft = inp.value);
        inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { this.say(inp.value); } if (e.key === 'Escape') g.ui.closePanel(); };
        if (!g.input.isTouch) setTimeout(() => inp.focus(), 0);
        const lg = body.querySelector('#dlg-log'); lg.scrollTop = lg.scrollHeight;
      },
      actions: {
        opt: (i) => { this.say(this.options[+i]); },
        say: () => { this.say(document.getElementById('dlg-input').value); },
        trade: () => { g.ui.closePanel(); g.openTrade(n); },
        houses: () => { g.ui.closePanel(); g.openHouses(this.town(n)); },
        room: () => {
          if (g.gold < 10) return 'Not enough gold';
          g.ui.closePanel(); if (g.sleep(true)) { g.gold -= 10; g.audio.coins(); } return null;
        },
        board: () => { g.ui.closePanel(); g.openBoard(this.town(n)); },
        bye: () => g.ui.closePanel(),
        gift: () => { g.ui.closePanel(); this.giftPanel(n); },
        horse: () => {
          const st = n.stables || this.game.towns.byTown.get(n.town)?.stables;
          const e = st ? g.horses.buy(st) : 'No horses here';
          if (!e) this.log.push({ who: n.name, text: 'She\'s a fine animal. Treat her well, feed her an apple now and then.' });
          return e;
        },
        hire: () => { g.ui.closePanel(); this.hirePanel(n); },
        fire: () => { g.business.dismiss(n); this.log.push({ me: true, text: 'I won\'t need you at the shop any more.' }, { who: n.name, text: ['Oh. Right. Well, thanks for the work.', 'Hmph. Fine. Your loss.'][Math.floor(Math.random() * 2)] }); },
        story: (k) => { const lines = g.story.act(n, k); if (lines) this.log.push(...lines); },
        qhear: (id) => { const q = g.quests.list.find((x) => x.id === id); if (!q) return; this.log.push({ who: n.name, text: q.text }); this.pendingOffer = q; },
        qaccept: (id) => { const q = g.quests.list.find((x) => x.id === id); if (!q || q.state !== 'offered') { this.pendingOffer = null; return; } const kit = g.quests.accept(q) || []; this.log.push({ me: true, text: 'I\'ll do it.' }, { who: n.name, text: 'Thank you! Come back when it\'s done.' }, ...kit.map((t) => ({ who: n.name, text: t }))); n.disposition = (n.disposition || 0) + 0.5; this.pendingOffer = null; },
        qdecline: () => { this.log.push({ me: true, text: 'Sorry, not right now.' }, { who: n.name, text: 'Ah well. If you change your mind, you know where to find me.' }); this.pendingOffer = null; },
        qturn: (id) => { const q = g.quests.list.find((x) => x.id === id); if (!q || !g.quests.ready(q)) return; this.log.push({ me: true, text: 'It\'s done.' }, { who: n.name, text: ['Wonderful! Here, take this, you\'ve earned it.', 'Bless you! As promised.', 'You\'re a marvel. Thank you!'][Math.floor(Math.random() * 3)] }); g.quests.complete(q); },
        qletter: () => { const q = g.quests.deliverTo(n); if (!q) return; this.log.push({ me: true, text: `A letter for you, from ${q.giverName}.` }, { who: n.name, text: 'For me? How kind of you to bring it all this way. Here, for your trouble.' }); g.quests.complete(q); },
      },
      onClose: () => { if (g.people.talking === n) g.people.talking = null; this.npc = null; this.draft = ''; },
    });
  }

  // turn to look at them, leaving them on the left of the screen beside the conversation
  faceNpc(n) {
    const P = this.game.player;
    const dx = n.x - P.pos.x, dz = n.z - P.pos.z, d = Math.hypot(dx, dz) || 1;
    P.yaw = Math.atan2(-dx, -dz) - Math.min(0.35, 0.9 / d);
    const head = n.y + (n.age === 'child' ? 1.0 : n.pose === 'sit' ? 1.15 : 1.6);
    P.pitch = Math.max(-0.5, Math.min(0.4, Math.atan2(head - (P.pos.y + P.eye), d)));
  }

  // when someone is squaring up to you (or cowering), you get a few things you can say
  confront(n) {
    const g = this.game, M = g.minds;
    const guard = n.job === 'guard';
    const scared = !n.hostile;
    this.npc = n;
    g.people.talking = n;
    n.windup = 0;
    this.faceNpc(n);
    this.log = [{ who: n.name, text: scared ? ['Stay back! Please!', 'D-don\'t hurt me!', 'What do you want? Leave me alone!'][Math.floor(Math.random() * 3)] : guard ? 'Drop your weapon! You\'re coming with me!' : ['You\'ve got some nerve! Come on then!', 'I\'ll make you pay for that!', 'You want trouble? You\'ve found it!'][Math.floor(Math.random() * 3)] }];
    const price = M.price(n);
    const opts = scared
      ? [['reassure', 'It\'s alright. I won\'t hurt you.'], ['pay', `Here, ${price} gold for your trouble. I\'m sorry.`], ['rob', 'Hand over your coin. Now.']]
      : guard
        ? [['pay', `I\'ll pay what I owe (${price} gold).`], ['surrender', 'I surrender. Take me in.'], ['threaten', 'Back off, or you\'ll regret it.'], ['taunt', 'Come and get me, then!']]
        : [['apologize', 'I\'m sorry. I didn\'t mean any harm.'], ['pay', `Here, ${price} gold. Let\'s call it square.`], ['threaten', 'Back off, or you\'ll regret it.'], ['taunt', 'Is that all you\'ve got?']];
    let done = false;
    g.ui.open({
      id: 'confront', side: true, title: n.name, sub: scared ? 'Frightened of you' : guard ? 'Town guard, coming for you' : 'Angry and ready to fight',
      body: () => `<div class="dlg-log">${this.log.map((l) => (l.me ? `<p class="me">“${esc(l.text)}”</p>` : `<p><b>${esc(l.who)}:</b> ${esc(l.text)}</p>`)).join('')}</div>
        <div class="dlg-opts">${done ? '<button class="btn primary" data-act="close">Leave</button>' : opts.map(([k, t]) => `<button class="btn${k === 'pay' && g.gold < price ? '" disabled' : '"'} data-act="opt" data-arg="${k}">${esc(t)}</button>`).join('') + '<button class="btn" data-act="close">Say nothing</button>'}</div>`,
      actions: {
        opt: (k) => {
          const line = opts.find((o) => o[0] === k)[1];
          this.log.push({ me: true, text: line });
          const r = M.standoff(n, k);
          if (r.say) this.log.push({ who: n.name, text: r.say });
          done = true;
          if (!r.ok && !scared) { n.atkT = 0; }
          if (k === 'surrender' && guard) g.ui.closePanel();
        },
        close: () => g.ui.closePanel(),
      },
      onClose: () => { if (g.people.talking === n) g.people.talking = null; this.npc = null; },
    });
  }

  // offer someone a job at one of your shops
  hirePanel(n) {
    const g = this.game, B = g.business;
    const mood = g.minds.mood(n);
    let said = '';
    const shops = B.shops();
    g.people.talking = n;
    g.ui.open({
      id: 'hire', side: true, title: `Hire ${n.name}`, sub: `${(JOB[n.job] || n.job)} · paid each morning, from the shop's till first`,
      body: () => `${said ? `<p class="note" style="font-size:16px"><b>${esc(n.name)}:</b> ${esc(said)}</p>` : ''}${n.workplace ? '' : shops.map((sh, si) => Object.entries(ROLES).map(([k, r]) => `<div class="row"><span class="name">${esc(r.name)} at ${esc(sh.info.name)}<small>${esc(r.desc)}</small></span><span class="btns"><button class="btn primary" data-act="hire" data-arg="${si}:${k}">${r.wage}g a day</button></span></div>`).join('')).join('')}`,
      actions: {
        hire: (arg) => {
          const [si, role] = arg.split(':');
          if (['cold', 'furious', 'afraid', 'annoyed', 'hostile'].includes(mood) || (n.disposition || 0) < -1) { said = ['Work for you? Not likely.', 'I\'d sooner starve.', 'No. I don\'t trust you.'][Math.floor(Math.random() * 3)]; return null; }
          B.hire(n, shops[+si].counter, role);
          said = [`A ${ROLES[role].name.toLowerCase()}? I\'ll do it. I\'ll be there in working hours, eight till seven.`, 'Steady work and a wage? Deal!', 'I could use the coin. You\'ve got yourself a worker.'][Math.floor(Math.random() * 3)];
          return null;
        },
      },
      onClose: () => { if (g.people.talking === n) g.people.talking = null; },
    });
  }

  giftPanel(n) {
    const g = this.game;
    const items = g.inv.list().filter((id) => !['tool', 'quest'].includes(ITEMS[id].cat));
    let said = '';
    g.ui.open({
      id: 'gift', side: true, title: `A gift for ${n.name}`, sub: 'People appreciate thoughtful gifts. Some have favourites.',
      body: () => `${said ? `<p class="note" style="font-size:16px"><b>${esc(n.name)}:</b> ${esc(said)}</p>` : ''}${items.filter((id) => g.inv.count(id)).map((id) => `<div class="row"><span class="name">${esc(ITEMS[id].name)} ×${g.inv.count(id)}</span><span class="btns"><button class="btn" data-act="give" data-arg="${id}">Give</button></span></div>`).join('') || '<p class="note">You have nothing to give.</p>'}`,
      actions: { give: (id) => { said = g.minds.give(n, id) || ''; g.audio.pop(); } },
      onClose: () => { if (g.people.talking === n) g.people.talking = null; },
    });
    g.people.talking = n;
  }

  questButtons(n) {
    const g = this.game, Q = g.quests;
    let h = '';
    for (const q of Q.forNpc(n)) {
      if (q.state === 'offered') h += this.pendingOffer === q ? `<button class="btn primary" data-act="qaccept" data-arg="${q.id}">Accept: ${esc(q.title)}</button><button class="btn" data-act="qdecline">Not now</button>` : `<button class="btn primary" data-act="qhear" data-arg="${q.id}">Can I help?</button>`;
      if (q.state === 'active' && Q.ready(q)) h += `<button class="btn primary" data-act="qturn" data-arg="${q.id}">Hand in: ${esc(q.title)}</button>`;
    }
    if (Q.deliverTo(n)) h += '<button class="btn primary" data-act="qletter">Give the letter</button>';
    return h;
  }

  async say(text) {
    text = (text || '').trim();
    if (!text || this.busy || !this.npc) return;
    const n = this.npc, g = this.game;
    this.draft = '';
    this.log.push({ me: true, text });
    this.busy = true;
    g.skills.add('speech', 1);
    g.ui.refresh();
    let reply = null;
    if (this.ai) {
      try {
        const messages = [{ role: 'user', content: this.persona(n) + '\n\n(The newcomer walks up to you.)' }];
        for (const l of this.log.slice(-12)) {
          const m = { role: l.me ? 'user' : 'assistant', content: l.me ? l.text : JSON.stringify({ say: l.text }) };
          if (messages[messages.length - 1].role === m.role) messages[messages.length - 1].content += '\n' + m.content;
          else messages.push(m);
        }
        if (messages[messages.length - 1].role !== 'user') messages.push({ role: 'user', content: text });
        const r = await this.ai.json(messages, { modelTier: 'quick', cache: false });
        if (r && r.say) reply = r;
      } catch (e) {
        if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled'].includes(e?.code)) this.ai = null;
      }
    }
    if (!reply) reply = this.scripted(n, text);
    // (walked off mid-sentence: the next conversation mustn't be left waiting on this one)
    this.busy = false;
    if (this.npc !== n) return;
    this.log.push({ who: n.name, text: String(reply.say).slice(0, 600) });
    if (Array.isArray(reply.options) && reply.options.length) this.options = reply.options.slice(0, 3).map((o) => String(o).slice(0, 80));
    if (reply.remember) { n.memory = n.memory || []; n.memory.push(String(reply.remember).slice(0, 160)); if (n.memory.length > 12) n.memory.shift(); }
    if (reply.mood === 'friendly') n.disposition = Math.min(5, (n.disposition || 0) + 0.5);
    if (reply.mood === 'annoyed') n.disposition = Math.max(-5, (n.disposition || 0) - 0.5);
    if (typeof reply.action === 'function') reply.action();
    g.ui.refresh();
  }

  scripted(n, text) {
    const g = this.game, f = this.facts(n), t = text.toLowerCase();
    const say = (s, options) => ({ say: s, options });
    const mood = g.minds.mood(n);
    if (/sorry|apolog|forgive/.test(t) && (mood === 'furious' || mood === 'annoyed' || mood === 'cold')) {
      if (Math.random() < 0.5) { g.minds.feel(n, { anger: -2, trust: 0.5 }); return say('...Hmph. Alright. Just don\'t let it happen again.', ['Thank you.', 'It won\'t.']); }
      return say('Words are cheap.', ['What can I do to make it right?', 'Fine. Goodbye.']);
    }
    if (n.age === 'child') return say(['Wanna play tag? You\'re it!', 'Mum says I shouldn\'t talk to strangers.', 'Have you got any sweets?', 'I saw a wolf once! It was THIS big.', 'When I grow up I\'m going to be a knight!'][Math.floor(Math.random() * 5)], ['Run along now.', 'A knight, eh?', 'Goodbye.']);
    if (mood === 'furious' || mood === 'cold') return say(['I\'ve nothing to say to you.', 'Leave me be.', 'Go away.'][Math.floor(Math.random() * 3)], ['I\'m sorry.', 'Goodbye.']);
    if (mood === 'afraid' || mood === 'nervous') return say(['P-please, just... what do you want?', 'I don\'t want trouble...'][Math.floor(Math.random() * 2)], ['I won\'t hurt you.', 'Goodbye.']);
    const offer = this.game.quests.forNpc(n).find((q) => q.state === 'offered');
    if (offer && /work|job|help|favou?r|need/.test(t)) { this.pendingOffer = offer; return say(offer.text, ['I\'ll do it.', 'Not right now.']); }
    if (/^i'?ll do it/.test(t) && this.pendingOffer) { const q = this.pendingOffer; this.pendingOffer = null; return { say: 'Thank you! Come back when it\'s done.', action: () => { if (q.state !== 'offered') return; for (const t of this.game.quests.accept(q) || []) this.log.push({ who: n.name, text: t }); } }; }
    if (/work|job|money|earn|help/.test(t)) {
      return say(f.jobs.length ? `Folk post jobs on the board by the well. Today: ${f.jobs[0]}${f.jobs[1] ? `, and ${f.jobs[1]}` : ''}.` : 'Nothing on the board today. Fell some timber and sell it to the carpenter, that always pays.', ['Where is the board?', 'What sells well?', 'Thanks.']);
    }
    if (/sell|buy|trade|price|pay/.test(t)) {
      if (g.economy.isTrader(n)) return { say: 'Let\'s see what you need.', action: () => { g.ui.closePanel(); g.openTrade(n); } };
      return say(`Try ${f.shops.slice(0, 2).join(' or ') || 'the market stalls'}. Cooked food fetches a fair price, and fine furniture more.`, ['Where can I cook?', 'Thanks.']);
    }
    if (/house|home|live|settle|land|build/.test(t)) {
      return say(f.sale.length ? `The reeve is selling: ${f.sale.join('; ')}. Or take a hammer and build your own, anywhere you like.` : 'No houses empty here just now. Plenty of land, though. A hammer, some planks and stone, and you can build your own.', ['How do I build?', 'Where do I get planks?']);
    }
    if (/plank|wood|timber|tree|log/.test(t)) return say('Fell a tree with an axe, and the logs fall where it lands. Saw them into planks at a workbench, or split them into firewood with a few axe blows.', ['And stone?', 'Thanks.']);
    if (/stone|rock|iron|ore|mine/.test(t)) return say('Take a pickaxe to the rocks. Iron ore shows rusty in the hills; smelt two ore to a bar in a furnace with some firewood.', ['Thanks.']);
    if (/cook|food|eat|hungry|restaurant|inn|meal/.test(t)) {
      if (/restaurant|shop|business/.test(t)) return say('Want to run your own place? Build a shop counter, stock it with good cooking, hang a sign and add some chairs. Open it up and people will come, more if you\'re near a town or a road.', ['What sells best?', 'Thanks.']);
      return say('A campfire roasts fish and meat. A stove makes stews and soups, an oven bakes bread and pies. Keep firewood in them.', ['Where do I get flour?', 'Thanks.']);
    }
    if (/flour|wheat|farm|seed|crop|grow/.test(t)) return say('Till the ground with a hoe and plant seeds. Wheat and carrots take two days, potatoes three. Grind wheat at a millstone for flour.', ['Thanks.']);
    if (/where|town|place|direction|travel|go/.test(t)) return say(`Closest are ${f.near.slice(0, 3).join(', ')}. Follow the roads.`, ['Tell me about this place.', 'Thanks.']);
    if (/place|about|town|here/.test(t)) return say(`${f.t.name}? Quiet, mostly. We have ${f.shops.join(', ').toLowerCase() || 'not much'}, and a market by the well.`, ['Any work going?', 'Any houses for sale?']);
    if (/advice|tip|newcomer|start/.test(t)) return say('Get yourself an axe, a workbench and a roof over your head. After that the valley\'s yours. Folk pay well for a hot meal.', ['How do I build?', 'Any work going?']);
    if (/bye|thank/.test(t)) return say('Fare you well.', ['Goodbye.']);
    return say(['Is that so?', 'Hm. Can\'t say I know much about that.', 'You\'re a curious one.', 'Well, the harvest won\'t bring itself in.'][Math.floor(Math.random() * 4)], ['Any work going?', 'Tell me about this place.', 'Goodbye.']);
  }
}
