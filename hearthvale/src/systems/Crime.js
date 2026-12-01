// What happens after a crime nobody saw. Nothing, at first: no witness, no punishment. But people are not
// fools. A body in the road gets found; someone comes home to an empty shelf; a farmer counts his sheep. Then
// they put two and two together: who was seen about the place around then? If it was you, word gets round,
// and the next guard who sees you will want a word. Talk your way out, let them search you, slip them a few
// coins, or run. Stolen goods stay "hot" for a few days: a merchant in the same town may know whose they are.
// Peddlers on the road buy anything and ask nothing.
import { ITEMS } from '../items/Items.js';
import { esc } from '../ui/UI.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const WHAT = { theft: 'robbed', knockout: 'attacked', assault: 'attacked', murder: 'killed', killing: 'had an animal killed' };

export class Crime {
  constructor(game) {
    this.game = game;
    this.open = [];      // crimes nobody saw, waiting to be found out
    this.suspect = {};   // town id -> { level, what, t }
    this.hot = {};       // item id -> [{ town, t, owner }]
    this.t = 0; this.qT = 0;
    this.nextId = 1;
  }

  hours() { const s = this.game.sky; return s.day * 24 + s.hour; }

  // ---------- an unseen crime ----------
  note(type, ctx) {
    const g = this.game;
    const town = ctx.town?.id || ctx.town || g.world.nearestTown(ctx.x, ctx.z).town?.id;
    const v = ctx.victim;
    const house = g.law.landAt(ctx.x, ctx.z)?.house || null;
    const c = { id: this.nextId++, type, x: ctx.x, z: ctx.z, town, t: this.hours(), victim: v?.id || null, victimName: v?.name || null, item: ctx.item || null, house: house?.id || null, owner: house?.residents?.[0]?.name || null, found: false };
    // killing someone you'd already knocked down is one crime, not two
    if (type === 'murder' && v) this.open = this.open.filter((o) => !(o.victim === v.id && !o.found));
    this.open.push(c);
    if (type === 'theft' && ctx.item) (this.hot[ctx.item] = this.hot[ctx.item] || []).push({ town, t: c.t, owner: c.owner });
  }

  // ---------- every moment: who sees you, who finds what ----------
  update(dt) {
    const g = this.game, P = g.player.pos;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    const now = this.hours();
    // people remember seeing you about
    for (const n of g.people.active) {
      if (n.hidden || n.down || Math.abs(n.x - P.x) > 30 || Math.abs(n.z - P.z) > 30) continue;
      if (g.stealth.canSee(n)) n.sawPlayer = { t: now, x: P.x, z: P.z };
    }
    // things get found
    for (const c of this.open) {
      if (c.found) continue;
      const by = this.discoverer(c, now);
      if (by !== undefined) this.found(c, by);
    }
    this.open = this.open.filter((c) => !c.found && now - c.t < 72);
    // old loot cools off
    for (const k in this.hot) { this.hot[k] = this.hot[k].filter((e) => now - e.t < 72); if (!this.hot[k].length) delete this.hot[k]; }
    // a guard who's heard about you wants a word
    this.qT -= 0.5;
    if (this.qT <= 0 && !g.ui.panelOpen && !g.dying) {
      for (const n of g.people.active) {
        if (n.job !== 'guard' || n.hidden || n.down || n.hostile || n.pursue || n.chatting) continue;
        const s = this.suspect[n.town];
        if (!s || Math.hypot(n.x - P.x, n.z - P.z) > 9 || !g.stealth.canSee(n)) continue;
        this.question(n, n.town);
        break;
      }
    }
  }

  // who stumbles on it (undefined: nobody yet; null: found out some other way)
  discoverer(c, now) {
    const g = this.game;
    const victim = c.victim ? [...g.people.active].find((n) => n.id === c.victim) : null;
    if ((c.type === 'knockout' || c.type === 'assault') && victim && !victim.down) return victim; // they came round
    const near = (r) => {
      for (const n of g.people.active) {
        if (n === victim || n.hidden || n.down || n.pose === 'sleep' || n.dead) continue;
        if (Math.hypot(n.x - c.x, n.z - c.z) > r) continue;
        if (g.stealth.houseAt(n.x, n.z) !== g.stealth.houseAt(c.x, c.z)) continue;
        return n;
      }
      return undefined;
    };
    if (c.type === 'murder' || c.type === 'knockout') return near(14);
    if (c.type === 'theft') { const n = near(c.house ? 9 : 6); if (n !== undefined && (!c.house || n.home?.id === c.house || n.work?.id === c.house)) return n; return now - c.t > 3 ? null : undefined; }
    if (c.type === 'killing') { const n = near(22); return n !== undefined ? n : now - c.t > 4 ? null : undefined; }
    return now - c.t > 2 ? null : undefined;
  }

  found(c, by) {
    const g = this.game, P = g.player.pos, now = this.hours();
    c.found = true;
    const town = g.world.towns.find((t) => t.id === c.town);
    const item = c.item ? ITEMS[c.item]?.name.toLowerCase() : 'things';
    const shout = {
      murder: [`Murder! ${c.victimName} is dead!`, `Help! Someone's killed ${c.victimName}!`],
      knockout: by && by.id === c.victim ? ['Ugh... someone hit me. I never saw who.', 'My head... who did this?'] : [`${c.victimName}! Wake up! Who did this to you?`, `Guards! ${c.victimName}'s been beaten senseless!`],
      theft: [`Someone's been at my things! My ${item} is gone!`, `Thief! Where's my ${item}?`],
      killing: ['Who killed my animal?!', 'Something\'s happened to my beasts!'],
    }[c.type] || ['Something\'s not right here.'];
    if (by) { g.people.say(by, pick(shout)); g.chatter.bubble(by, pick(shout)); setTimeout(() => g.chatter.bubble(by, null), 4000); g.minds.feel(by, { fear: c.type === 'murder' ? 4 : 1 }, `I found out someone ${WHAT[c.type] || 'wronged'} ${c.victimName || 'us'}.`); }
    if (town) g.minds.rumor(town.id, c.type === 'murder' ? 'murder' : c.type, false, { murder: 'the murder', knockout: 'the beating', theft: 'the robbery', killing: 'the dead animal' }[c.type] || 'the trouble');
    // caught standing over it
    const dHere = Math.hypot(P.x - c.x, P.z - c.z);
    if (by && dHere < 18 && g.stealth.canSee(by)) {
      g.people.say(by, pick(['You! You did this!', 'It was you! Guards! Guards!', c.type === 'murder' ? 'Murderer! Murderer!' : 'Thief! Stop, thief!']));
      g.law.crime(c.type === 'killing' ? 'killing' : c.type, { x: P.x, z: P.z, town, value: c.item ? ITEMS[c.item]?.value : 10, accused: by });
      return;
    }
    // who was seen about the place around then?
    const seenBy = [];
    for (const n of [...g.towns.people, ...g.places.residents, ...g.travellers.list]) {
      const s = n.sawPlayer;
      if (!s || n.dead || n.id === c.victim) continue;
      if (Math.abs(s.t - c.t) < 1.5 && Math.hypot(s.x - c.x, s.z - c.z) < 40) seenBy.push(n);
    }
    // a victim who saw you before you struck counts too
    const v = c.victim ? g.towns.people.find((n) => n.id === c.victim) : null;
    if (v && !v.dead && v.sawPlayer && c.t - v.sawPlayer.t < 0.6) seenBy.push(v);
    if (!seenBy.length || !town) {
      if (dHere < 80) g.ui.toast(c.type === 'theft' ? 'The theft has been noticed. Nobody knows who did it.' : 'It\'s been found. Nobody knows who did it.');
      return;
    }
    const s = this.suspect[town.id] || (this.suspect[town.id] = { level: 0 });
    s.level = Math.min(1, s.level + 0.3 + seenBy.length * 0.15 + (c.type === 'murder' ? 0.3 : 0));
    s.what = `${c.type === 'theft' ? `the ${item} taken from ${c.owner || 'a house'}` : `what happened to ${c.victimName || 'the animals'}`}`;
    s.type = c.type; s.t = now; s.seenBy = seenBy[0].name;
    g.law.addRep(town.id, -3 - (c.type === 'murder' ? 5 : 0));
    for (const n of seenBy) g.minds.feel(n, { trust: -2, fear: c.type === 'murder' ? 2 : 0 }, `I saw the newcomer near where ${c.victimName || 'it'} was ${WHAT[c.type] || 'wronged'}. I wonder...`);
    g.ui.toast(`Word is going round ${town.name}: ${seenBy[0].name.split(' ')[0]} saw you near there. The guard may want a word.`);
    g.hints?.show('suspect');
  }

  // ---------- a word with the guard ----------
  question(n, townId) {
    const g = this.game, s = this.suspect[townId];
    const town = g.world.towns.find((t) => t.id === townId);
    this.qT = 40;
    g.people.talking = n;
    n.face = Math.atan2(g.player.pos.x - n.x, g.player.pos.z - n.z);
    g.talk.faceNpc?.(n);
    const log = [{ who: n.name, text: `A word, stranger. ${s.seenBy?.split(' ')[0] || 'Someone'} saw you about the place around the time of ${s.what}. What do you know about it?` }];
    const speech = g.skills.level('speech');
    const hotHere = () => Object.entries(this.hot).filter(([, a]) => a.some((e) => e.town === townId)).map(([id]) => id).filter((id) => g.inv.count(id));
    const bribe = Math.round(30 + s.level * 70);
    let done = false;
    const end = (text, cleared) => { log.push({ who: n.name, text }); done = true; if (cleared) delete this.suspect[townId]; };
    const search = () => {
      const found = hotHere();
      if (found.length) {
        let value = 0;
        for (const id of found) { const k = g.inv.count(id); value += k * (ITEMS[id].value || 2); g.inv.take(id, k); delete this.hot[id]; }
        g.law.bounty[townId] = (g.law.bounty[townId] || 0) + Math.ceil(value * 2 + 20);
        g.law.addRep(townId, -6);
        delete this.suspect[townId];
        end(`Well, well. ${found.map((id) => ITEMS[id].name).join(', ')}. I know whose ${found.length > 1 ? 'those are' : 'that is'}. That's a fine of ${g.law.bounty[townId]} gold, thief, and you're lucky it's not the cells.`, false);
        g.ui.toast(`Stolen goods found and taken. Fine in ${town?.name}: ${g.law.bounty[townId]} gold.`);
      } else { g.law.addRep(townId, 2); end('Nothing. Hm. Sorry for the trouble, then. On your way.', true); }
    };
    const opts = [
      ['deny', 'I don\'t know anything about it.'],
      ['search', 'Search me if you like. I\'ve nothing to hide.'],
      ['bribe', `Here's ${bribe} gold for your trouble. Let's forget it.`],
      ['run', 'I\'ve nowhere to be but away from here. (run)'],
    ];
    g.ui.open({
      id: 'question', side: true, title: n.name, sub: `Town guard${town ? ` of ${town.name}` : ''}, with questions`,
      body: () => `<div class="dlg-log">${log.map((l) => (l.me ? `<p class="me">“${esc(l.text)}”</p>` : `<p><b>${esc(l.who)}:</b> ${esc(l.text)}</p>`)).join('')}</div>
        <div class="dlg-opts">${done ? '<button class="btn primary" data-act="close">Leave</button>' : opts.map(([k, t]) => `<button class="btn" ${k === 'bribe' && g.gold < bribe ? 'disabled' : ''} data-act="opt" data-arg="${k}">${esc(t)}</button>`).join('')}</div>`,
      actions: {
        opt: (k) => {
          log.push({ me: true, text: opts.find((o) => o[0] === k)[1] });
          if (k === 'deny') {
            const chance = 0.4 + speech * 0.03 + (g.law.repOf(townId) > 8 ? 0.15 : 0) - s.level * 0.3;
            g.skills.add('speech', 8);
            if (Math.random() < chance) end(pick(['Hm. Maybe. But I\'ve got my eye on you.', 'Fair enough. Keep your nose clean.', 'Alright. But if I hear your name again...']), true);
            else { log.push({ who: n.name, text: 'Then you won\'t mind if I take a look in that pack of yours.' }); search(); }
          } else if (k === 'search') search();
          else if (k === 'bribe') {
            g.gold -= bribe; g.audio.coins();
            if (Math.random() < 0.55 + (n.traits.includes('gruff') ? 0.2 : 0) - (n.traits.includes('stern') ? 0.4 : 0)) end('I never saw you. And you never saw me.', true);
            else { g.law.bounty[townId] = (g.law.bounty[townId] || 0) + bribe + 20; end(`Trying to buy the guard? That's going on your fine, along with the coin. ${g.law.bounty[townId]} gold, thief.`, false); }
          } else { g.ui.closePanel(); }
        },
        close: () => g.ui.closePanel(),
      },
      onClose: () => {
        if (g.people.talking === n) g.people.talking = null;
        if (!done) {
          // walking away from the guard looks like guilt
          g.law.bounty[townId] = (g.law.bounty[townId] || 0) + 25;
          n.pursue = true;
          g.people.say(n, 'Running, are we? Stop in the name of the reeve!');
          delete this.suspect[townId];
        }
      },
    });
  }

  // ---------- selling stolen goods ----------
  // returns a refusal message if the merchant recognises it, or null
  onSell(n, id) {
    const g = this.game, list = this.hot[id];
    if (!list?.length) return null;
    const fence = n.wildShop === 'peddler' || n.traveller;
    const e = list[0];
    if (fence) { list.shift(); if (Math.random() < 0.3) g.people.say(n, pick(['No questions asked.', 'Where it came from is your business.', 'Hm. Fell off a cart, did it?'])); return null; }
    const same = e.town === n.town;
    if (Math.random() < (same ? 0.45 + (ITEMS[id].value || 0) / 200 : 0.08)) {
      list.shift();
      const owner = e.owner ? `${e.owner.split(' ')[0]}'s` : 'stolen';
      g.people.say(n, `Wait... that's ${owner}! Where did you get this? Thief!`);
      g.law.crime('theft', { x: n.x, z: n.z, town: g.world.towns.find((t) => t.id === n.town), value: ITEMS[id].value || 2, accused: n });
      return `${n.name.split(' ')[0]} recognised it as stolen.`;
    }
    list.shift();
    return null;
  }

  serialize() { return { open: this.open, suspect: this.suspect, hot: this.hot, nextId: this.nextId }; }
  load(s) { if (!s) return; this.open = s.open || []; this.suspect = s.suspect || {}; this.hot = s.hot || {}; this.nextId = s.nextId || 1; }
}
