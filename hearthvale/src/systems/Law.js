// Property, manners and the law. Townsfolk own their houses, front yards and fields; the streets belong to
// everyone. Dig up someone's yard, walk off with their things, barge into their home at night or hit
// them, and people react the way people would: they complain, warn you, call the guard, or fight back.
// Guards collect fines or take you to the cells. Every town remembers how you behaved there.
import { ITEMS } from '../items/Items.js';

const LINES = {
  yard1: ['Hey! That\'s my front yard!', 'Oi! What do you think you\'re doing to my yard?', 'Excuse me, that\'s my garden!'],
  yard2: ['I said get off my land! Put it back the way it was!', 'Last warning, stranger. Fix my yard!', 'Are you deaf? Clear off my yard!'],
  yard3: ['Right, that\'s it!', 'You asked for this!', 'I\'ll teach you some manners!'],
  field: ['Those are the town\'s fields! Leave them be!', 'Hey! We planted those!'],
  street: ['You can\'t do that in the middle of the street!', 'Clear that out of the road!'],
  theft: ['Thief! Thief!', 'Hey, that\'s not yours!', 'Put that back! Guards!', 'Stop, thief!'],
  assault: ['Help! Guards!', 'Murder! Help!', 'Leave them alone!', 'Have you gone mad?'],
  hurtBrave: ['You\'ll regret that!', 'Right! Come here!', 'Want a fight, do you?'],
  hurtMeek: ['Ow! Please, stop!', 'Help! Somebody help!', 'Don\'t hurt me!'],
  trespass1: ['What are you doing in my house? Get out!', 'This is a private home! Out!', 'Who let you in? Out, now!'],
  trespass2: ['Get out or I\'ll call the guard!', 'I mean it, out!'],
  woken: ['Wha— who\'s there?!', 'Thief! There\'s someone in the house!'],
  fixed: ['That\'s more like it.', 'Thank you. Don\'t do it again.'],
  guardHalt: ['Halt! You have a fine to settle.', 'Stop right there, criminal scum!', 'You there! Stop in the name of the reeve!'],
  guardSeen: ['Oi! Stop!', 'There they are!'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Law {
  constructor(game) {
    this.game = game;
    this.bounty = {};   // town id -> gold owed
    this.rep = {};      // town id -> reputation
    this.warns = new Map(); // house/town key -> { n, t, first }
    this.checkT = 0;
    this.trespass = null;
  }

  // ---------- who owns the ground ----------
  landAt(x, z) {
    const w = this.game.world;
    const { town: t, d } = w.nearestTown(x, z);
    if (!t || d > t.R + 140) return null;
    const info = this.game.towns.byTown.get(t.id);
    for (const f of info.fields) if (this.inField(f, x, z)) return { kind: 'field', town: t, field: f };
    if (!w.townAt(x, z, 2)) return null;
    for (const h of info.houses) {
      const p = h.plot;
      if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) return { kind: h.inYard(x, z) ? 'yard' : 'house', house: h, town: t };
    }
    const st = w.streetAt(t, x, z);
    if (st) return { kind: st, town: t };
    return { kind: 'common', town: t };
  }

  inField(f, x, z) {
    const dx = x - f.x, dz = z - f.z;
    const a = Math.abs(dx * f.u[0] + dz * f.u[1]), b = Math.abs(dx * f.v[0] + dz * f.v[1]);
    return a < f.w * 1.1 + 1.5 && b < f.d * 1.1 + 1.5;
  }

  // ---------- witnesses ----------
  witnesses(x, z, r = 20) {
    const out = [];
    for (const n of this.game.people.active) {
      if (n.hidden || n.down || n.visitor) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (n.pose === 'sleep') { if (d < 4) { this.wake(n); out.push(n); } continue; }
      // only people who actually notice you
      if (d < (n.job === 'guard' ? r * 1.6 : r) && (this.game.stealth.canSee(n) || (n.aware || 0) > 0.7)) out.push(n);
    }
    return out;
  }

  wake(n) {
    n.pose = 'stand';
    n.planKey = 'woken';
    n.wokenT = 30;
    this.game.people.say(n, pick(LINES.woken));
  }

  townOf(n) { return this.game.world.towns.find((t) => t.id === n.town); }

  // ---------- the player does something to the land ----------
  // returns false if the action should not happen at all
  landUse(x, z, what) {
    const land = this.landAt(x, z);
    if (!land) return true;
    if (land.kind === 'yard' || land.kind === 'house') {
      const h = land.house;
      if (h.owner === 'player' || this.game.building.houses.get(h.id)?.owner === 'player') return true;
      this.offend(h, land.town, x, z);
      return true;
    }
    if (land.kind === 'field' && (what === 'till' || what === 'build' || what === 'place')) {
      const farmers = this.witnesses(x, z, 40).filter((n) => n.town === land.town.id);
      if (farmers.length) this.scold(farmers, 'field', `f:${land.town.id}`, land.town, 'field');
      return true;
    }
    if ((land.kind === 'street' || land.kind === 'plaza') && what !== 'place-small') {
      const ws = this.witnesses(x, z, 25);
      if (ws.length) this.scold(ws, 'street', `s:${land.town.id}`, land.town, 'street');
    }
    return true;
  }

  offend(h, t, x, z) {
    const present = (h.residents || []).filter((n) => n.body && !n.hidden && !n.down && (n.pose !== 'sleep' || Math.hypot(n.x - x, n.z - z) < 6) && Math.hypot(n.x - x, n.z - z) < 45);
    const neighbours = this.witnesses(x, z, 18).filter((n) => !present.includes(n));
    if (!present.length) {
      // they'll find out when they get home
      h.grievance = true;
      if (neighbours.length) this.game.people.say(neighbours[0], `That's ${h.residents?.[0]?.name.split(' ')[0] || 'someone'}'s yard! They won't like that.`);
      return;
    }
    this.scold(present, 'yard', `h:${h.id}`, t, 'yard', h);
  }

  // warnings escalate: complain, warn, then fight
  scold(people, kind, key, t, lines, h) {
    const now = this.game.time;
    const w = this.warns.get(key) || { n: 0, t: -99, first: now };
    if (now - w.t < 2.5) return; // already shouting
    w.n++; w.t = now;
    this.warns.set(key, w);
    const who = people[0];
    if (kind === 'yard') {
      const stage = w.n >= 3 ? 'yard3' : w.n === 2 ? 'yard2' : 'yard1';
      this.game.people.say(who, pick(LINES[stage]));
      for (const n of people) { this.game.minds.feel(n, { anger: 2, trust: -1 }, 'The newcomer dug up or built on our yard.'); this.game.people.lookAt(n); }
      if (w.n >= 3) {
        for (const n of people) if (this.brave(n) || n === who) this.game.people.attack(n, 'yard');
        this.addRep(t.id, -4);
      }
    } else {
      this.game.people.say(who, pick(LINES[lines]));
      this.addRep(t.id, -1);
      if (w.n >= 3) this.crime('vandalism', { x: who.x, z: who.z, town: t });
    }
  }

  // ---------- crimes ----------
  crime(type, ctx) {
    const g = this.game;
    const t = ctx.town || g.world.nearestTown(ctx.x, ctx.z).town;
    if (!t) return;
    let seen = this.witnesses(ctx.x, ctx.z, ctx.r || 20).filter((n) => n !== ctx.victim);
    // the victim knows who did it only if they saw you coming
    const v = ctx.victim;
    if (v && !v.dead && (v.hostile || (v.aware || 0) > 0.5 || (type !== 'murder' && !v.down) || g.stealth.canSee(v))) seen = [v, ...seen];
    if (ctx.accused && !seen.includes(ctx.accused)) seen.push(ctx.accused);
    if (!seen.length) {
      g.crime?.note(type, ctx);
      if (type === 'theft') { g.skills.add('stealth', 6 + Math.min(20, (ctx.value || 2) / 3)); if (!this.unseenT || g.time - this.unseenT > 20) { g.ui.toast('Nobody saw that.'); this.unseenT = g.time; } }
      return false;
    }
    g.hints?.show('crime');
    const fine = { theft: Math.ceil((ctx.value || 2) * 2 + 5), assault: 25, knockout: 60, vandalism: 15, trespass: 10, killing: 40, murder: 400 }[type] || 10;
    this.bounty[t.id] = (this.bounty[t.id] || 0) + fine;
    this.addRep(t.id, -Math.ceil(fine / 6));
    const line = type === 'theft' ? LINES.theft : LINES.assault;
    let shouted = false;
    const note = { theft: 'Saw the newcomer steal.', assault: 'Saw the newcomer attack someone.', knockout: 'Saw the newcomer beat someone senseless.', murder: 'The newcomer is a murderer.', vandalism: 'Saw the newcomer vandalise the town.', trespass: 'Caught the newcomer in someone\'s home.', killing: 'Saw the newcomer kill a town hen.' }[type] || 'Saw the newcomer break the law.';
    const sev = { murder: 6, knockout: 3, assault: 2, theft: 1, killing: 1, vandalism: 1, trespass: 1 }[type] || 1;
    for (const n of seen) {
      if (n !== ctx.victim) g.minds.feel(n, { anger: sev, fear: type === 'assault' || type === 'knockout' ? sev : 0, trust: -sev }, note);
      if (n.job === 'guard') { n.pursue = true; continue; }
      if (!shouted && n !== ctx.victim) { g.people.say(n, pick(line)); shouted = true; }
      if (type === 'assault' || type === 'knockout' || type === 'murder') {
        if (n !== ctx.victim && this.brave(n) && Math.random() < 0.35) g.people.attack(n, 'defend');
        else if (n !== ctx.victim) g.people.flee(n, 10);
      }
    }
    g.minds.rumor(t.id, type, false, { theft: 'the thieving', assault: 'the fight', knockout: 'the beating', murder: 'the murder', vandalism: 'the vandalism', trespass: 'the break-in', killing: 'the dead hen' }[type] || 'the trouble');
    g.ui.toast(`Crime seen in ${t.name}: ${type}. Fine: ${this.bounty[t.id]} gold.`);
    return true;
  }

  brave(n) {
    if (n.job === 'guard') return true;
    if (n.age === 'old' || n.age === 'child') return false;
    return ['smith', 'woodcutter', 'labourer', 'farmer', 'carpenter', 'innkeeper'].includes(n.job) || n.traits.includes('gruff') || n.traits.includes('proud') || n.traits.includes('stern');
  }

  addRep(tid, n) { this.rep[tid] = Math.max(-50, Math.min(50, (this.rep[tid] || 0) + n)); }
  repOf(tid) { return this.rep[tid] || 0; }
  repWord(tid) {
    const r = this.repOf(tid);
    return r >= 20 ? 'beloved' : r >= 8 ? 'well liked' : r > -5 ? 'a stranger' : r > -15 ? 'distrusted' : 'despised';
  }
  // merchants' prices follow your reputation
  priceMult(tid) { const r = this.repOf(tid); return r >= 20 ? 0.92 : r >= 8 ? 0.96 : r <= -15 ? 1.25 : r <= -5 ? 1.1 : 1; }

  // something of the town's was taken
  stolen(p, value) {
    const g = this.game;
    if (!p.town || p.town === 'player') return;
    const t = g.world.towns.find((tt) => tt.id === p.town);
    this.crime('theft', { x: p.x, z: p.z, town: t, value: value ?? ITEMS[p.type]?.value ?? 2, item: p.type });
  }

  // ---------- each moment: grudges, trespassing, guards ----------
  update(dt) {
    const g = this.game, P = g.player.pos;
    this.checkT -= dt;
    if (this.checkT > 0) return;
    this.checkT = 1;
    // owners who come home to a ruined yard
    for (const info of g.towns.byTown.values()) {
      if (!info.active) continue;
      for (const h of info.houses) {
        const dmg = this.yardDamage(h);
        const key = `h:${h.id}`;
        if (!dmg) {
          const w = this.warns.get(key);
          if (w && w.n > 0 && g.time - w.t > 3) {
            const n = (h.residents || []).find((r) => r.body && !r.hidden);
            if (n && Math.hypot(n.x - P.x, n.z - P.z) < 30) g.people.say(n, pick(LINES.fixed));
            this.warns.delete(key);
            h.grievance = false;
          }
          continue;
        }
        const owner = (h.residents || []).find((r) => r.body && !r.hidden && !r.down && r.pose !== 'sleep' && Math.hypot(r.x - h.center.x, r.z - h.center.z) < 25);
        if (!owner || Math.hypot(P.x - h.center.x, P.z - h.center.z) > 35) continue;
        const w = this.warns.get(key);
        if (!w || g.time - w.t > (w.n >= 2 ? 25 : 12)) this.scold([owner], 'yard', key, info.town, 'yard', h);
      }
    }
    this.checkTrespass();
    this.checkGuards();
  }

  // what the player has done to a house's yard: tilled soil, buildings, big things left there
  yardDamage(h) {
    const g = this.game, p = h.plot;
    if (h.owner === 'player') return 0;
    let n = 0;
    for (const pl of g.farming.plots.values()) if (pl.owner === 'player' && pl.x >= p.x0 && pl.x <= p.x1 && pl.z >= p.z0 && pl.z <= p.z1) n++;
    g.building.near(h.center.x, h.center.z, 12, (q, c) => { if (q.owner === 'player' && c.x >= p.x0 && c.x <= p.x1 && c.z >= p.z0 && c.z <= p.z1) n++; });
    g.props.near(h.center.x, h.center.z, 12, (q) => { if (q.owner === 'player' && q.def.bulky && q.def.station && q.x >= p.x0 && q.x <= p.x1 && q.z >= p.z0 && q.z <= p.z1) n++; });
    return n;
  }

  // inside someone's house uninvited
  checkTrespass() {
    const g = this.game, P = g.player.pos;
    const land = this.landAt(P.x, P.z);
    const h = land?.kind === 'house' ? land.house : null;
    const hour = g.sky.hour;
    const open = h && h.kind !== 'home' && (h.kind === 'tavern' ? hour >= 7 || hour < 1 : hour >= 7 && hour < 19);
    if (!h || h.owner === 'player' || open || h.forSale || P.y < h.y - 0.5) { this.trespass = null; return; }
    const people = (h.residents || []).filter((n) => n.body && !n.hidden && !n.down && Math.hypot(n.x - P.x, n.z - P.z) < 9 && Math.abs(n.y - P.y) < 2.5);
    if (!people.length) { this.trespass = null; return; }
    const awake = people.filter((n) => n.pose !== 'sleep' || (Math.hypot(n.x - P.x, n.z - P.z) < 3 && (this.wake(n), true)));
    if (!awake.length) return;
    if (!this.trespass || this.trespass.h !== h) {
      this.trespass = { h, t: 0, n: 0 };
      g.people.say(awake[0], pick(LINES.trespass1));
      g.people.lookAt(awake[0]);
      return;
    }
    this.trespass.t += 1;
    if (this.trespass.t === 10) g.people.say(awake[0], pick(LINES.trespass2));
    if (this.trespass.t === 20) {
      this.crime('trespass', { x: P.x, z: P.z, town: land.town, victim: awake[0] });
      for (const n of awake) if (this.brave(n)) g.people.attack(n, 'trespass');
    }
  }

  // guards come for anyone with an unpaid fine in their town
  checkGuards() {
    const g = this.game, P = g.player.pos;
    for (const n of g.people.active) {
      if (n.job !== 'guard' || n.down || n.hidden || n.hostile) continue;
      const owed = this.bounty[n.town] || 0;
      const d = Math.hypot(n.x - P.x, n.z - P.z);
      if (!owed) { n.pursue = false; continue; }
      if (!n.pursue && d < 28) { n.pursue = true; g.people.say(n, pick(LINES.guardSeen)); }
      if (n.pursue && d > 80) n.pursue = false;
    }
  }

  // a guard has caught up: pay, go to the cells, or fight
  confront(n) {
    const g = this.game, t = this.townOf(n), owed = this.bounty[t.id] || 0;
    if (!owed || g.ui.panelOpen || this.confrontT > g.time) return;
    this.confrontT = g.time + 15;
    if (g.held) g.dropHeld();
    g.ui.open({
      id: 'guard', title: n.name, sub: `Town guard of ${t.name}`,
      body: () => `<p class="note" style="font-size:16px">"${pick(LINES.guardHalt)} You owe ${owed} gold for your crimes in ${t.name}."</p>
        <div class="row"><span class="name">Pay the fine<small>You have ${g.gold} gold</small></span><span class="btns"><button class="btn primary" data-act="pay" ${g.gold >= owed ? '' : 'disabled'}>Pay ${owed}g</button></span></div>
        <div class="row"><span class="name">Go quietly<small>A night in the cells, and the fine is wiped</small></span><span class="btns"><button class="btn" data-act="jail">Go to jail</button></span></div>
        <div class="row"><span class="name">Resist arrest<small>Every guard in town will come after you</small></span><span class="btns"><button class="btn" data-act="fight">Fight</button></span></div>`,
      actions: {
        pay: () => { g.gold -= owed; this.bounty[t.id] = 0; this.addRep(t.id, 3); g.audio.coins(); g.ui.closePanel(); g.people.say(n, 'Keep your nose clean.'); this.calm(t.id); },
        jail: () => { g.ui.closePanel(); this.jail(t); },
        fight: () => { g.ui.closePanel(); this.bounty[t.id] += 25; for (const q of g.people.active) if (q.job === 'guard' && q.town === t.id) g.people.attack(q, 'arrest'); },
      },
    });
  }

  calm(tid) {
    for (const q of this.game.people.active) if (q.town === tid && (q.pursue || q.hostile)) { q.pursue = false; this.game.people.calm(q); }
  }

  jail(t) {
    const g = this.game;
    this.bounty[t.id] = 0;
    this.calm(t.id);
    const fade = document.querySelector('#fade');
    fade.classList.add('on');
    setTimeout(() => {
      g.passTime(12);
      const info = g.towns.byTown.get(t.id);
      const hall = info.houses.find((h) => h.kind === 'hall') || info.houses[0];
      g.player.place(hall.door.street.x, hall.door.street.z, g.player.yaw);
      g.player.health = Math.max(g.player.health, 60);
      fade.classList.remove('on');
      g.ui.toast(`You spent the night in the ${t.name} cells. Your fine is paid in full.`);
    }, 700);
  }

  serialize() { return { bounty: this.bounty, rep: this.rep }; }
  load(s) { if (!s) return; this.bounty = s.bounty || {}; this.rep = s.rep || {}; }
}
