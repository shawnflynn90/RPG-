// Conversations. When the game runs as a published Claude artifact, each townsperson's replies are written
// live by Claude from who they are, what they are doing, what their town needs, and what they remember of
// you. Everywhere else a scripted conversation answers instead, from the same life story (see Lives.js): ask
// anyone about their family, their work, what worries them, their neighbours, and they answer as themselves.
import { esc } from '../ui/UI.js';
import { ITEMS } from '../items/Items.js';
import { ROLES } from '../systems/Economy.js';
import { HORSE_PRICE } from './Horses.js';
import { beatsOf, OPENERS, THANKS, pick } from '../systems/Scenes.js';

const JOB = { stablemaster: 'stablemaster who keeps the town\'s horses (sells them for 260 gold)', child: 'child', herbalist: 'herbalist who runs the apothecary', guard: 'town guard', shopkeeper: 'shopkeeper of the general store', smith: 'blacksmith', baker: 'baker', carpenter: 'carpenter', innkeeper: 'innkeeper of the tavern', server: 'server at the tavern', reeve: 'reeve (the town official who keeps the records and sells empty houses)', hermit: 'old hermit', hunter: 'hunter', peddler: 'travelling peddler', brewer: 'brewer who runs a brewery', beekeeper: 'beekeeper who keeps hives by the road and sells honey and mead', netmender: 'old woman who mends nets in a cottage by the shore', merchant: 'travelling merchant pushing a handcart of goods', pilgrim: 'pilgrim walking the wayside shrines', minstrel: 'wandering minstrel', courier: 'courier carrying letters between the towns', bathkeeper: 'keeper of the hot springs bathhouse', miller: 'miller who keeps the windmill', master: 'master at the College of the Trades', priest: 'priest who keeps the chapel', farmer: 'farmer', woodcutter: 'woodcutter', fisher: 'fisher', labourer: 'labourer', townsfolk: 'townsperson', vendor: 'market vendor', customer: 'customer' };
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
It is ${g.sky.timeString()} on day ${g.sky.day + 1}; you are ${doing}. The weather: ${g.weather ? g.weather.word.toLowerCase() : 'fair'}.${(() => { const m = g.economy.market(n.town); return m ? ` At the market today ${m.short.name} is dear and ${m.glut.name} is cheap.` : ''; })()}
${f.t.name} has: ${f.shops.join(', ') || 'no shops'}; a market square with a well and stalls; a notice board where people post paid jobs.
Jobs posted today: ${f.jobs.join('; ') || 'none'}.
Empty houses the reeve is selling: ${f.sale.join('; ') || 'none'}.
Nearby places (only mention if asked for directions): ${f.near.join('; ')}.
How life works here (only mention if relevant): anyone may fell trees, mine rocks, farm, build a house anywhere, cook, and open a shop by setting up a counter and stocking it; merchants buy and sell goods.
${g.lives.sheet(n)}
${g.story.persona(n)}${g.civic && !n.traveller && !n.wild ? '\n' + g.civic.persona(n) : ''}${n.traveller ? `\nYou are on the road, travelling between towns; you are not from here. You met the newcomer on the road.` : ''}${n.wild ? `\nYou don't live in a town: you live at ${g.places.list.find((p) => p.id === n.place)?.name || 'a place by the road'}, out on the road near ${f.t.name}. ${n.lore || ''}` : ''}
${this.questLine(n)}The newcomer is ${g.law.repWord(n.town)} in ${f.t.name}${(g.law.bounty[n.town] || 0) > 0 ? ' and is wanted by the guard for crimes here' : ''}.
The newcomer ${f.owned ? `owns ${f.owned} house(s) in the valley` : 'owns no house yet'}${f.mine.length ? ` and runs these shops: ${f.mine.join(', ')}` : ''}. They have ${g.gold} gold.
What you remember of the newcomer:
${mem}
${g.voice.brief(n)}
${disp}
Rules: you are a real person with your own life, not a guide. Answer what was actually asked, as yourself: your family, your work, your worries, your opinions of people, the town's stories. Don't steer the talk to directions, other towns or how to play unless asked. Have opinions and moods; ask the newcomer things back now and then. Stay fully in character; speak plainly with a light old-fashioned flavour; 1-3 sentences per reply; only know what someone in your position would; never mention being an AI or anything modern. You can gossip, give advice, haggle, or ask the newcomer for a favour.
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
    const civic = n.visitor ? null : g.civic?.greeting(n);
    const hello = n.visitor ? this.greeting(n) : civic || g.minds.greeting(n);
    const recall = n.visitor || civic || n.plan?.pose === 'sleep' ? '' : g.voice.begin(n);
    this.log = [{ who: n.name, text: recall ? `${recall}` : hello }];
    this.pendingOffer = null;
    this.options = n.age === 'child' ? this.followUps(n) : ['Tell me about yourself.', ...this.followUps(n).filter((o) => o !== 'Tell me about yourself.').slice(0, 1), 'Any work going?'];
    const trader = g.economy.isTrader(n);
    this.faceNpc(n);
    g.ui.open({
      side: true, id: 'talk',
      title: n.name,
      sub: `${n.warden ? 'gate warden' : n.title || (JOB[n.job] || n.job).replace(/ \(.*/, '')}${n.visitor ? '' : ' · ' + (this.town(n)?.name || '')}${this.ai ? ' · replies written by Claude' : ''}`,
      body: () => `
        <div class="dlg-log" id="dlg-log">${this.log.map((l) => (l.me ? `<p class="me">“${esc(l.text)}”</p>` : `<p><b>${esc(l.who)}:</b> ${esc(l.text)}</p>`)).join('')}${this.busy ? '<p class="me">…</p>' : ''}</div>
        <div class="dlg-opts">${this.options.map((o, i) => `<button class="btn" data-act="opt" data-arg="${i}" ${this.busy ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
        <div class="field"><input id="dlg-input" type="text" maxlength="200" placeholder="Say anything…" autocomplete="off" /><button class="btn primary" data-act="say">Say</button></div>
        <div class="dlg-opts">${g.story.buttons(n)}${g.civic?.buttons(n) || ''}${this.questButtons(n)}${trader ? '<button class="btn" data-act="trade">Trade</button>' : ''}${n.job === 'reeve' ? '<button class="btn" data-act="houses">Houses for sale</button>' : ''}${n.job === 'innkeeper' ? '<button class="btn" data-act="room">Rent a bed (10g)</button>' : ''}${n.job === 'stablemaster' ? `<button class="btn primary" data-act="horse">Buy a horse (${HORSE_PRICE}g)</button>` : ''}${g.business.canHire(n) && g.business.shops().length ? '<button class="btn" data-act="hire">Would you work for me?</button>' : ''}${n.workplace ? '<button class="btn" data-act="fire">You\'re let go</button>' : ''}${n.visitor ? '' : '<button class="btn" data-act="gift">Give a gift</button>'}<button class="btn" data-act="board">Jobs board</button><button class="btn" data-act="bye">Goodbye</button></div>`,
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
        story: (k) => { const lines = g.story.act(n, k); if (!lines) return; this.log.push(...lines); if (this.scenic()) this.storyScene(n, lines); },
        civic: (k) => { const lines = g.civic.act(n, k); if (lines) this.log.push(...lines); },
        qhear: (id) => { const q = g.quests.list.find((x) => x.id === id); if (!q) return; this.log.push({ who: n.name, text: q.text }); if (this.scenic()) { this.offerScene(n, q); return; } this.pendingOffer = q; },
        qaccept: (id) => { const q = g.quests.list.find((x) => x.id === id); if (!q || q.state !== 'offered') { this.pendingOffer = null; return; } const kit = g.quests.accept(q) || []; this.log.push({ me: true, text: 'I\'ll do it.' }, { who: n.name, text: 'Thank you! Come back when it\'s done.' }, ...kit.map((t) => ({ who: n.name, text: t }))); n.disposition = (n.disposition || 0) + 0.5; this.pendingOffer = null; },
        qdecline: () => { this.log.push({ me: true, text: 'Sorry, not right now.' }, { who: n.name, text: 'Ah well. If you change your mind, you know where to find me.' }); this.pendingOffer = null; },
        qturn: (id) => { const q = g.quests.list.find((x) => x.id === id); if (!q || !g.quests.ready(q)) return; if (this.scenic()) { this.turnInScene(n, q); return; } this.log.push({ me: true, text: 'It\'s done.' }, { who: n.name, text: ['Wonderful! Here, take this, you\'ve earned it.', 'Bless you! As promised.', 'You\'re a marvel. Thank you!'][Math.floor(Math.random() * 3)] }); const more = g.quests.complete(q); if (more) this.log.push({ who: n.name, text: more }); },
        qletter: () => { const q = g.quests.deliverTo(n); if (!q) return; if (this.scenic()) { this.letterScene(n, q); return; } this.log.push({ me: true, text: `A letter for you, from ${q.giverName}.` }, { who: n.name, text: 'For me? How kind of you to bring it all this way. Here, for your trouble.' }); g.quests.complete(q); },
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

  // ---------- the scenes: favours asked, handed in, and the story ----------
  scenic() { return this.game.scenes && this.game.settings.scenes !== false; }

  offerScene(n, q) {
    const g = this.game, Q = g.quests;
    const beats = [];
    if ((q.stage || 0) > 0) beats.push({ text: pick(OPENERS) });
    else beats.push({ me: true, text: pick(['You look like you could use a hand.', 'Is something the matter?', 'Can I help with anything?']) });
    const spot = q.spot ? { x: q.spot.x, z: q.spot.z } : null;
    for (const t of beatsOf(q.text)) beats.push({ text: t, point: spot && q.where && t.includes(q.where) ? spot : null });
    if (spot && !beats.some((b) => b.point)) beats.push({ text: 'It\'s out that way. I\'ll mark it on your map for you.', point: spot });
    const r = q.reward || {};
    const items = Object.entries(r.items || {}).map(([k, v]) => `${v > 1 ? v + ' ' : 'a '}${(ITEMS[k]?.name || k).toLowerCase()}`);
    beats.push({ text: `${q.chain ? `It's work, mind, proper work. ` : ''}There's ${r.gold || 0} gold in it for you${items.length ? `, and ${items.join(' and ')}` : ''}. What do you say?` });
    const label = Q.partLabel(q);
    g.scenes.play({
      npc: n, beats, title: label,
      choices: [
        ['I\'ll do it.', () => {
          const kit = Q.accept(q) || [];
          n.disposition = (n.disposition || 0) + 0.5;
          this.log.push({ me: true, text: 'I\'ll do it.' }, ...kit.map((t) => ({ who: n.name, text: t })));
          const out = [{ text: pick(['Thank you! Come back when it\'s done.', 'Good. I knew I could count on you.', 'You\'re a godsend. Come and find me when it\'s done.']) }];
          for (const t of kit) for (const part of beatsOf(t)) out.push({ text: part, gesture: /\b(take|have|here|give)\b/i.test(part) ? 'give' : null, point: q.cache && q.cache.where && part.includes(q.cache.where) ? { x: q.cache.x, z: q.cache.z } : null });
          return out;
        }],
        ['Not right now.', () => { this.log.push({ me: true, text: 'Not right now.' }); return [{ text: pick(['Ah well. If you change your mind, you know where to find me.', 'No matter. The offer stands.', 'Another time, then.']) }]; }],
      ],
    });
  }

  turnInScene(n, q) {
    const g = this.game;
    const label = g.quests.partLabel(q);
    const more = g.quests.complete(q);
    const r = q.reward || {};
    const beats = [{ me: true, text: pick(['It\'s done.', 'All done, just as you asked.', 'Here you are. Everything you wanted.']) }, { text: pick(THANKS), gesture: 'give', sound: 'coins' }];
    if (r.items && Object.keys(r.items).length) beats.push({ text: `And take ${Object.entries(r.items).map(([k, v]) => `${v > 1 ? v + ' ' : 'this '}${(ITEMS[k]?.name || k).toLowerCase()}`).join(' and ')}. I want you to have it.`, gesture: 'give' });
    if (more) beats.push(...beatsOf(more).map((t) => ({ text: t })));
    this.log.push(...beats.map((b) => (b.me ? { me: true, text: b.text } : { who: n.name, text: b.text })));
    g.scenes.play({ npc: n, beats, title: label });
  }

  letterScene(n, q) {
    const g = this.game;
    g.quests.complete(q);
    const beats = [{ me: true, text: `A letter for you, from ${q.giverName}.`, gesture: null }, { text: 'For me? From ' + q.giverName.split(' ')[0] + '! How kind of you to bring it all this way.' }, { text: 'Here, for your trouble. And if you\'re going back that way, tell them I\'ll write soon.', gesture: 'give', sound: 'coins' }];
    g.scenes.play({ npc: n, beats });
  }

  storyScene(n, lines) {
    const g = this.game, beats = [];
    for (const l of lines) for (const t of beatsOf(l.text)) beats.push({ me: !!l.me, text: t, who: !l.me && l.who && l.who !== n.name ? l.who : undefined });
    g.scenes.play({ npc: n, beats });
  }

  questButtons(n) {
    const g = this.game, Q = g.quests;
    let h = '';
    for (const q of Q.forNpc(n)) {
      if (q.state === 'offered') h += this.pendingOffer === q ? `<button class="btn primary" data-act="qaccept" data-arg="${q.id}">Accept: ${esc(q.title)}</button><button class="btn" data-act="qdecline">Not now</button>` : `<button class="btn primary" data-act="qhear" data-arg="${q.id}">Can I help?</button>`;
      if (q.state === 'active' && Q.ready(q)) h += `<button class="btn primary" data-act="qturn" data-arg="${q.id}">Hand in: ${esc(q.title)}</button>`;
    }
    if (Q.deliverTo(n)) h += '<button class="btn primary" data-act="qletter">Give the letter</button>';
    // a questline's next job, not ready yet
    const wait = !h && Q.waitingFor(n);
    if (wait) h += `<button class="btn" disabled>${esc(wait)}</button>`;
    return h;
  }

  async say(text) {
    text = (text || '').trim();
    if (!text || this.busy || !this.npc) return;
    const n = this.npc, g = this.game;
    this.draft = '';
    this.log.push({ me: true, text });
    g.voice.note(n, true, text);
    const learned = g.voice.learn(n, text);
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
    if (!reply) reply = learned && !this.pendingOffer ? { say: this.style(n, learned), options: this.followUps(n) } : this.scripted(n, text);
    // (walked off mid-sentence: the next conversation mustn't be left waiting on this one)
    this.busy = false;
    if (this.npc !== n) return;
    this.log.push({ who: n.name, text: String(reply.say).slice(0, 600) });
    g.voice.note(n, false, reply.say);
    if (Array.isArray(reply.options) && reply.options.length) this.options = reply.options.slice(0, 3).map((o) => String(o).slice(0, 80));
    if (reply.remember) { n.memory = n.memory || []; n.memory.push(String(reply.remember).slice(0, 160)); if (n.memory.length > 12) n.memory.shift(); }
    if (reply.mood === 'friendly') n.disposition = Math.min(5, (n.disposition || 0) + 0.5);
    if (reply.mood === 'annoyed') n.disposition = Math.max(-5, (n.disposition || 0) - 0.5);
    if (typeof reply.action === 'function') reply.action();
    g.ui.refresh();
  }

  scripted(n, text) {
    const g = this.game, f = this.facts(n), t = ' ' + text.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ') + ' ';
    const has = (re) => re.test(t);
    const say = (s, options) => ({ say: s, options });
    const mood = g.minds.mood(n);
    const L = g.lives.of(n);
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const fn = (p) => p.name.split(' ')[0];
    let again = false;
    const topic = (k, note) => { const first = !g.voice.mem(n).asked.includes(k); again = g.voice.topic(n, k) || again; if (first && note) { n.memory = n.memory || []; n.memory.push(note); if (n.memory.length > 12) n.memory.shift(); } return first; };
    const told = (s) => (again && typeof s === 'string' ? `${pick(['Like I told you before: ', 'As I said last time, ', 'I told you this, didn\'t I? '])}${/^(I\b|[A-Z][a-z]+\?|[A-Z][a-z]+ )/.test(s) && !/^(The|A|An|My|Not|Honestly|Well|Since|Born|When|Me|What|Someday|Like)\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1)}` : s);
    const friend = mood === 'friend' || (n.disposition || 0) >= 2 || g.law.repOf(n.town) >= 15;
    const stranger = !(n.memory || []).length && g.law.repOf(n.town) < 8;
    if (/sorry|apolog|forgive/.test(t) && (mood === 'furious' || mood === 'annoyed' || mood === 'cold')) {
      if (Math.random() < 0.5) { g.minds.feel(n, { anger: -2, trust: 0.5 }); return say('...Hmph. Alright. Just don\'t let it happen again.', ['Thank you.', 'It won\'t.']); }
      return say('Words are cheap.', ['What can I do to make it right?', 'Fine. Goodbye.']);
    }
    if (mood === 'furious' || mood === 'cold') return say(pick(['I\'ve nothing to say to you.', 'Leave me be.', 'Go away.']), ['I\'m sorry.', 'Goodbye.']);
    if (mood === 'afraid' || mood === 'nervous') return say(pick(['P-please, just... what do you want?', 'I don\'t want trouble...']), ['I won\'t hurt you.', 'Goodbye.']);
    const offer = g.quests.forNpc(n).find((q) => q.state === 'offered');
    if (/^ i'?ll do it/.test(t) && this.pendingOffer) { const q = this.pendingOffer; this.pendingOffer = null; return { say: 'Thank you! Come back when it\'s done.', action: () => { if (q.state !== 'offered') return; for (const tx of g.quests.accept(q) || []) this.log.push({ who: n.name, text: tx }); } }; }
    if (/not right now|^ no /.test(t) && this.pendingOffer) { this.pendingOffer = null; return say('Ah well. If you change your mind, you know where to find me.', this.followUps(n)); }
    if (n.age === 'child') return this.childTalk(n, t, L);

    // someone they know, by name
    const town = g.towns.byTown.get(n.town);
    const known = [...(town?.people || []), ...L.kin.map((k) => k.p)].filter((p) => p !== n && p.name);
    const ROLE = { reeve: 'reeve', smith: 'smith', blacksmith: 'smith', baker: 'baker', innkeeper: 'innkeeper', herbalist: 'herbalist', apothecary: 'herbalist', carpenter: 'carpenter', shopkeeper: 'shopkeeper', stablemaster: 'stablemaster' };
    const role = Object.keys(ROLE).find((r) => t.includes(` the ${r} `) || t.includes(` the ${r}'s `) || t.includes(` your ${r} `));
    const named = known.find((p) => new RegExp(`\\b${fn(p).toLowerCase()}\\b`).test(t)) || (role && known.find((p) => p.job === ROLE[role] && !/\b(where|how do i|find)\b/.test(t)));
    const R = [];
    const add = (re, fnc) => R.push([re, fnc]);
    const PRACTICAL = new Set();
    const practical = (re, fnc) => { PRACTICAL.add(re); R.push([re, fnc]); };
    add(/\b(your name|who are you|who might you be|introduce)\b/, () => `${n.name}. ${n.job === 'townsfolk' ? 'I live here, that\'s about the size of it.' : `I'm the ${(JOB[n.job] || n.job).replace(/ \(.*/, '').replace(/^old /, '')} here.`}${stranger ? ' And you\'re the one they found on the beach, I\'d wager.' : ''}`);
    add(/\b(how are you|how s it going|how is it going|how are things|how s life|how is life|how have you been|how was your day|how s your day|you well|you alright|how do you do)\b/, () => {
      const m = { friend: 'All the better for seeing you.', happy: 'Can\'t complain. Well, I could, but who\'d listen?', warm: 'Well enough, thank you for asking.', neutral: 'Middling.', wary: 'Fine.', annoyed: 'I\'ve had better days.' }[mood] || 'Well enough.';
      const doing = n.plan?.key === 'work' || n.plan?.key === 'stall' ? 'Busy, as you see.' : n.plan?.key === 'tavern' ? 'Enjoying a drink, until now.' : '';
      return `${m} ${doing} ${pick([`Though I've had ${L.worry.split('.')[0]} on my mind.`, '', `Truth be told, I'm tired.`])}`.replace(/\s+/g, ' ').trim();
    });
    add(/\b(how old|your age)\b/, () => L.age > 60 ? `${L.age} this winter. Don't say I don't look it.` : `${L.age}. ${L.age > 40 ? 'Older than I feel, most days.' : 'Old enough to know better.'}`);
    add(/\b(family|married|wife|husband|children|kids|son|daughter|brother|sister|parents|mother|father|mum|dad|alone|live with|anyone at home|sweetheart)\b/, () => {
      topic('family', 'The newcomer asked about my family.');
      const at = L.kin.filter((k) => !['employer', 'help'].includes(k.rel));
      let s = at.length ? `I live with ${at.map((k) => `my ${k.rel} ${fn(k.p)}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : pick(['I live alone. Suits me, mostly.', 'Just me and the mice.']);
      if (L.absent.length) s += ` ${L.absent[0]}.`;
      if (/mother|father|parents|mum|dad/.test(t) || Math.random() < 0.5) s += ` ${L.parents}`;
      const kid = at.find((k) => k.rel === 'son' || k.rel === 'daughter');
      if (kid && Math.random() < 0.6) s += ` ${fn(kid.p)}'s ${pick(['a handful', 'the light of my life', 'cleverer than me already', 'always off up some tree'])}.`;
      return s;
    });
    add(/\b(where are you from|where were you born|where you from|grow up|grew up|born here|born|how long have you (lived|been)|from around here|from here)\b/, () => {
      topic('from');
      return L.born === 'here' ? `Born and raised here. ${L.age} years and I've never lived anywhere else.${L.age > 30 ? ' Been to the coast twice.' : ''}` : `I was born in ${L.born}. Came here ${L.yearsHere} years ago${L.spouse ? ` and met my ${L.kin.find((k) => k.p === L.spouse)?.rel}` : ''}${pick([', and never left.', '; it grows on you.', '. Still feel like the newcomer some days, so I know how you feel.'])}`;
    });
    add(/\b(any|got any|need|looking for|find) (work|job|jobs)\b|\bwork for (you|me)\b|\bjobs? (board|going)\b|\bearn\b|\bmake (some )?money\b/, () => {
      if (offer) { this.pendingOffer = offer; return { quest: true, say: offer.text }; }
      return f.jobs.length ? `Folk post jobs on the board by the well. Today: ${f.jobs[0]}${f.jobs[1] ? `, and ${f.jobs[1]}` : ''}.` : 'Nothing on the board today. Fell some timber and sell it to the carpenter, that always pays.';
    });
    add(/\b(favou?rite|for fun|free time|hobby|hobbies|pastime|rest day|spare time|like to (eat|drink|do)|what do you (like|enjoy|love))\b/, () => {
      topic('likes', 'The newcomer asked what I enjoy.');
      if (/\b(eat|food|dish|meal)\b/.test(t)) return `${L.food[0].toUpperCase() + L.food.slice(1)}. ${pick(['Nothing better.', 'My mother made the best in the valley.', 'I\'d walk a mile for it.'])}`;
      if (/\b(drink|ale|wine|mead|cider)\b/.test(t)) return `${L.drink[0].toUpperCase() + L.drink.slice(1)}. ${pick(['In moderation. Mostly.', 'Ask the innkeeper, she knows.'])}`;
      if (/\b(place|spot)\b/.test(t)) return `${L.spot[0].toUpperCase() + L.spot.slice(1)}. ${pick(['It\'s quiet there.', 'You can think there.'])}`;
      return `When I get a moment? ${L.pastime[0].toUpperCase() + L.pastime.slice(1)}. And ${L.food}, if anyone's cooking. My favourite place is ${L.spot}.`;
    });
    add(/\b(what do you do|your (job|work|trade|craft)|how did you (become|start|get into|end up|come to be|come to)|do you like (your|being|the work|it here)|why did you become|enjoy (your|the) work|been doing this)\b/, () => {
      topic('job', 'The newcomer asked about my work.');
      return `${L.jobStory} ${pick([`I love ${L.jobLike}.`, `Best part's ${L.jobLike}.`])} ${pick([`Worst part? ${L.jobGripe[0].toUpperCase() + L.jobGripe.slice(1)}.`, `I could do without ${L.jobGripe}.`])}`.trim();
    });
    add(/\b(hate|can't stand|cannot stand|dislike|annoys you|bothers you)\b/, () => `${L.dislike[0].toUpperCase() + L.dislike.slice(1)}. ${pick(['Don\'t get me started.', 'There, I\'ve said it.', 'Can\'t abide it.'])}`);
    add(/\b(worr\w*|trouble|troubling|problem|what's wrong|whats wrong|upset|on your mind|the matter|bothering you)\b/, () => {
      topic('worry', 'The newcomer asked what was troubling me.');
      if (offer) { this.pendingOffer = offer; return { quest: true, say: `Since you ask... ${offer.text}` }; }
      return `${pick(['Honestly?', 'Since you ask...', 'Well...'])} ${L.worry[0].toUpperCase() + L.worry.slice(1)}.${friend ? ' Thank you for asking. Not many do.' : ''}`;
    });
    add(/\b(hope|dream|wish|future|someday|one day|plans|want out of life|if you could)\b/, () => { topic('hope', 'The newcomer asked about my hopes.'); return `${pick(['Me? I\'d like', 'What I want is', 'Someday I\'d like'])} ${L.hope}. ${pick(['Daft, maybe.', 'We\'ll see.', 'A body can dream.'])}`; });
    add(/\b(secret|confess|tell me something|something nobody knows)\b/, () => friend ? (topic('secret', 'I told the newcomer a secret of mine.'), `${pick(['Between us?', 'Don\'t tell a soul.'])} ${L.secret[0].toUpperCase() + L.secret.slice(1)}.`) : pick(['Secrets? I hardly know you.', 'Buy me a drink and ask me again in a year.', 'Ha. Nice try, stranger.']));
    practical(/\b(remember|history|stories|story|old days|long ago|happened|used to|back then)\b/, () => pick([`I'll never forget ${L.event}.`, `They still talk about ${L.town.event}. My grandmother swore it was true.`]));
    add(/\b(my name|remember me|who am i|know my name|forgotten me|forget me)\b/, () => {
      const T = g.voice.mem(n).told;
      return T.name ? pick([`${T.name}. Of course I remember.`, `You're ${T.name}. I don't forget a face, or a name.`]) : pick(['You never told me your name, did you?', 'I don\'t believe you ever said. What is it?']);
    });
    add(/\b(know about me|think of me|about me|like me|trust me|what do they say about me|opinion of me)\b/, () => {
      const T = g.voice.mem(n).told, facts = [];
      if (T.name) facts.push(`You're ${T.name}`);
      if ((T.other || []).some((x) => /beach/.test(x)) || stranger) facts.push('you washed up on the beach with no memory');
      if (T.from && !/beach|sea|know/.test(T.from)) facts.push(`you say you're from ${T.from}`);
      if (T.job) facts.push(`you're a ${T.job} now`);
      if (T.likes?.length) facts.push(`you're fond of ${T.likes[T.likes.length - 1]}`);
      if (facts.length > 1) return `${facts.join(', ').replace(/, ([^,]*)$/, ' and $1')}. ${friend ? 'And you\'re alright, in my book.' : 'The rest I\'m still finding out.'}`;
      const m = n.memory || [];
      if (stranger) return pick(['I don\'t know you yet. You washed up from somewhere, that\'s all anyone knows.', 'Ask me when I know you better.']);
      return friend ? pick(['You\'re alright. Better than alright.', 'I\'m glad you turned up in this town, if you want the truth.']) : (n.disposition || 0) < 0 ? 'I\'m still making up my mind, and you\'re not helping.' : `You've ${m.length > 2 ? 'been about a fair bit' : 'kept yourself to yourself'}. ${pick(['Can\'t say fairer than that.', 'Time will tell.'])}`;
    });
    add(/\b(news|gossip|rumou?rs?|heard anything|heard any|what's new|whats new|going on|happening)\b/, () => {
      const rs = (g.minds.rumors[n.town] || []).slice(-3);
      const v = L.views[Math.floor(Math.random() * L.views.length)];
      const bits = [];
      if (rs.length) bits.push(`Folk are talking about ${rs[rs.length - 1].text || 'the newcomer'}.`);
      if (v) bits.push(g.lives.viewOf(n, v.p).replace(/^(\w+)\?/, (m, nm) => `${bits.length ? 'And have' : 'Have'} you met ${nm}?`));
      bits.push(pick(['The wolves have been howling closer every night.', 'Prices are up again at the store.', 'They say there were lights at the barrows last week.', 'The Hearth\'s still cold. People don\'t like it.']));
      return bits.join(' ');
    });
    add(/\b(hearth|ember|aldra|kindler)\b/, () => L.believer
      ? pick(['Someone walked into the hall and took the Ember out of the coals. Who does that? Someone who knows what it is, that\'s who.', 'Three hundred years it burned. My grandmother said the winters came back hard the last time it guttered. Feel the evenings; she was right.'])
      : pick(['The Hearth\'s a fire. Someone stole a coal. It\'s a crime, not a curse, whatever the old folk say.', 'Cold because a thief took the Ember, that\'s why. Find the thief, not a ghost.']));
    add(/\b(barrows?|hollow king|morvane|ghosts?|undead|the dead|lights in the hills)\b/, () => L.believer
      ? pick(['Don\'t joke about the barrows. My grandfather saw the dead walk, once, the year the Hearth guttered.', 'The Ember kept the cold away for three hundred years. Now it\'s gone, and you feel it, don\'t you? In the evenings.'])
      : pick(['Barrow kings and walking dead. Stories to keep children in bed.', 'The Hearth\'s a fire. Someone stole a coal. It\'s a crime, not a curse, whatever the old folk say.']));
    add(/\b(neighbou?rs?|friends?|who (else|lives|should i (talk|speak))|anyone (else|interesting)|know anyone|get on with|enemies)\b/, () => {
      topic('people');
      const vs = L.views.slice(0, 2);
      return vs.length ? vs.map((v) => g.lives.viewOf(n, v.p)).join(' ') : 'I keep myself to myself.';
    });
    add(/\b(tell me about (yourself|you)|about yourself|your life|who you are|your story)\b/, () => {
      topic('self', 'The newcomer asked about my life.');
      const fam = L.kin.find((k) => ['wife', 'husband'].includes(k.rel));
      const kids = L.kin.filter((k) => ['son', 'daughter'].includes(k.rel));
      const job = L.jobStory.includes(L.born) ? `These days I'm the ${(JOB[n.job] || n.job).replace(/ \(.*/, '')} here, and glad of it.` : L.jobStory;
      return `Not much to tell. ${L.born === 'here' ? 'Born here' : `Came here from ${L.born} ${L.yearsHere} years back`}, ${L.age} years old${fam ? `, married to ${fn(fam.p)}` : ''}${kids.length ? `${fam ? ',' : ','} with ${kids.length > 1 ? `${kids.length} children` : `a ${kids[0].rel}`}` : ''}. ${job}`;
    });
    add(/\b(this (place|town|village|hamlet)|tell me about (the|your|this) (town|village|place)|what's it like here|whats it like here|like living here|about the town|about here)\b/, () => {
      topic('town');
      return `${f.t.name}? ${L.born === 'here' ? 'Home. Always has been.' : `I've been here ${L.yearsHere} years and it still surprises me.`} We're known for ${L.town.known}. ${pick([`Ask anyone about ${L.town.event}.`, `My favourite spot is ${L.spot}.`, `We've ${f.shops.slice(0, 3).join(', ').toLowerCase() || 'not much'}, and a market by the well.`])}`;
    });
    add(/\b(how do i get to|how (do|can) i get|which way|nearest (town|village)|next (town|village)|other (towns|villages)|nearby (towns?|villages?)|directions?|far is it)\b/, () => `Closest are ${f.near.slice(0, 3).join(', ')}. Follow the roads, and don't leave them after dark.`);
    practical(/\b(sell|buy|trade|price|prices|shop)\b/, () => {
      if (g.economy.isTrader(n)) return { say: 'Let\'s see what you need.', action: () => { g.ui.closePanel(); g.openTrade(n); } };
      return `Try ${f.shops.slice(0, 2).join(' or ').toLowerCase() || 'the market stalls'}. Cooked food fetches a fair price, and fine furniture more.`;
    });
    practical(/\b(house|houses|home for sale|settle|build a house|somewhere to live|place to live)\b/, () => f.sale.length ? `The reeve is selling: ${f.sale.join('; ')}. Or take a hammer and build your own, anywhere you like.` : 'No houses empty here just now. Plenty of land, though. A hammer, planks and stone, and you can build your own.');
    practical(/\b(plank|planks|timber|logs?|chop|axe)\b/, () => 'Fell a tree with an axe and the logs fall where it lands. Saw them into planks at a workbench, or split them into firewood.');
    practical(/\b(stone|rock|iron|ore|mine|mining|pickaxe)\b/, () => 'Take a pickaxe to the rocks. Iron ore shows rusty in the hills; smelt two ore to a bar in a furnace with some firewood.');
    practical(/\b(cook|cooking|recipe|hungry|starving|meal)\b/, () => `A campfire roasts fish and meat, a stove makes stews, an oven bakes bread and pies. Me, I'd kill for ${L.food} right now.`);
    practical(/\b(flour|wheat|seeds?|crops?|plant|farming|grow)\b/, () => 'Till the ground with a hoe and plant seeds. Wheat and carrots take two days, potatoes three. Grind wheat at a millstone for flour.');
    add(/\b(advice|tips?|what should i do|where (do|should) i start|newcomer)\b/, () => pick(['Get yourself an axe, a workbench and a roof. After that the valley\'s yours.', 'Help folk. Word gets round, and doors open.', `Stay on the roads after dark. And try ${L.food} at the tavern.`]));
    practical(/\b(weather|rain|raining|cold|warm|sunny|winter|summer)\b/, () => pick([`${g.sky.hour < 10 ? 'Chill this morning' : g.sky.hour > 19 ? 'Getting cold out' : 'Fair enough today'}. ${L.believer ? 'It\'s been colder since the Hearth went out. You can\'t tell me it hasn\'t.' : 'My knees say rain by tomorrow.'}`]));
    add(/\b(stupid|idiot|ugly|fool|shut up|hate you|smell)\b/, () => { g.minds.feel(n, { anger: 2, trust: -1 }); n.disposition = (n.disposition || 0) - 0.5; return pick(['Charming. Is that how they talk where you washed up?', 'Mind your tongue.', 'And a good day to you too.']); });
    add(/\b(beautiful|handsome|kind of you|lovely|wonderful|you're great|you are great|like you|nice)\b/, () => { n.disposition = (n.disposition || 0) + 0.3; return pick(['Oh, go on with you.', 'Well! That\'s nice to hear.', 'Flattery\'s free, I suppose. Thank you.']); });
    add(/^ (hi|hello|hey|hail|good (morning|day|evening|afternoon)|greetings|well met) /, () => `${pick([this.log.length > 2 ? 'Hello again.' : 'Hello yourself.', `${g.sky.hour < 12 ? 'Morning' : g.sky.hour < 18 ? 'Afternoon' : 'Evening'}.`])} ${pick(['What can I do for you?', `I was just thinking about ${L.worry.split('.')[0]}.`, ''])}`.trim());
    add(/\b(bye|goodbye|farewell|see you|thanks|thank you)\b/, () => pick(['Fare you well.', 'Mind how you go.', 'Come by again.']));

    // a person they know, mentioned by name
    if (named && !/\b(your name)\b/.test(t)) {
      topic('people');
      return say(this.style(n, told(g.lives.viewOf(n, named))), this.followUps(n));
    }
    const aboutThem = /^ (can|could|do|did|are|were|have|has|would|will|is) you /.test(t);
    for (const [re, fnc] of R) {
      if (!re.test(t)) continue;
      if (aboutThem && PRACTICAL.has(re)) continue;
      const out = fnc();
      if (out && typeof out === 'object') return out.quest ? say(out.say, ['I\'ll do it.', 'Not right now.']) : { ...out, options: this.followUps(n) };
      return say(this.style(n, told(out)), this.followUps(n));
    }
    // anything else: they still answer, as themselves
    return say(this.style(n, g.voice.answer(n, text)), this.followUps(n));
  }

  // children talk like children
  childTalk(n, t, L) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const ma = L.kin.find((k) => k.rel === 'mother'), pa = L.kin.find((k) => k.rel === 'father');
    const sib = L.kin.find((k) => k.rel === 'brother' || k.rel === 'sister');
    const say = (s) => ({ say: s, options: ['How old are you?', 'Where\'s your mum?', 'What do you want to be?', 'Goodbye.'] });
    if (/\b(how old|age)\b/.test(t)) return say(`${L.age}! ${pick(['And a half.', 'Nearly ' + (L.age + 1) + '.'])}`);
    if (/\b(mum|mother|dad|father|parents|family|brother|sister)\b/.test(t)) return say(`${ma ? `Mum's ${ma.p.name.split(' ')[0]}` : pa ? `Dad's ${pa.p.name.split(' ')[0]}` : 'I live with my gran'}${sib ? `, and my ${sib.rel} ${sib.p.name.split(' ')[0]} is ${pick(['annoying', 'all right I suppose', 'my best friend'])}` : ''}. ${pick(['They say I\'m not to talk to strangers.', 'Are you going to tell on me?'])}`);
    if (/\b(want to be|grow up|dream|wish)\b/.test(t)) return say(`I'm going to be ${L.hope.replace(/^to (be )?/, '')}! ${pick(['You\'ll see.', 'Pip says I can\'t but I can.'])}`);
    if (/\b(name|who are you)\b/.test(t)) return say(`${n.name.split(' ')[0]}. Who are YOU? Did you really come out of the sea?`);
    return say(pick(['Wanna play tag? You\'re it!', 'Mum says I shouldn\'t talk to strangers.', 'Have you got any sweets?', 'I saw a wolf once! It was THIS big.', 'Did you really wash up on the beach? Were there mermaids?', `My favourite thing is ${L.food}.`]));
  }

  // the same words in their own voice
  style(n, s) {
    const tr = n.traits || [];
    const r = (Math.abs(Math.sin((n.id.length * 7 + s.length) * 12.9898)) * 1e4) % 1;
    if (/\?\s*$/.test(s) || /wash(ed)? up|beach/.test(s)) return s;
    if (tr.includes('gruff') && r < 0.5) return `${['Hmph.', 'Aye.', 'Hm.'][Math.floor(r * 6) % 3]} ${s}`;
    if (tr.includes('shy') && r < 0.5) return `Oh, um. ${s}`;
    if (tr.includes('nosy') && r < 0.3) return `${s} ${['And you? What brings you to these parts?', 'Now tell me, where did you wash up from?', 'Who are your people, then?'][Math.floor(r * 6) % 3]}`;
    if (tr.includes('kind') && r < 0.4) return `${s} ${['You take care, now.', 'Bless you for asking.'][Math.floor(r * 4) % 2]}`;
    if (tr.includes('superstitious') && r < 0.35) return `${s} Touch wood.`;
    if (tr.includes('witty') && r < 0.35) return `${s} Or so I tell people.`;
    return s;
  }

  // what you might ask next: the things about them you haven't asked yet
  followUps(n) {
    const L = this.game.lives.of(n), asked = new Set(this.game.voice.mem(n).asked);
    if (n.age === 'child') return ['How old are you?', 'Where\'s your mum?', 'What do you want to be?'];
    const job = (JOB[n.job] || n.job).replace(/ \(.*/, '').replace(/^.* of /, '');
    const opts = [];
    if (this.game.quests.forNpc(n).some((q) => q.state === 'offered')) opts.push('Is something troubling you?');
    if (!asked.has('family')) opts.push(L.kin.length ? 'Tell me about your family.' : 'Do you have family?');
    if (!asked.has('job') && n.job !== 'townsfolk') opts.push(`How did you come to be a ${job}?`);
    if (!asked.has('from')) opts.push('Where are you from?');
    if (!asked.has('worry')) opts.push('What\'s on your mind lately?');
    if (!asked.has('likes')) opts.push('What do you do for fun?');
    if (!asked.has('hope')) opts.push('What do you hope for?');
    if (!asked.has('people') && L.views[0]) opts.push(`What do you make of ${L.views[0].p.name.split(' ')[0]}?`);
    if (!asked.has('town')) opts.push('Tell me about this town.');
    opts.push('Heard any news?', 'Any work going?');
    return opts.slice(0, 3);
  }
}
