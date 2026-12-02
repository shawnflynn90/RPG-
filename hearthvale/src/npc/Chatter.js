// Townsfolk talking amongst themselves. Now and then two people standing about near each other (in the
// square, at the market, on a porch, round a tavern table) turn to each other and trade a few lines: the
// weather and the hour, work, gossip about the neighbours, the cold Hearth, the Red Hand, the old caves, and
// what they've heard about you. Their words float over their heads when you're close enough to hear.
import * as THREE from 'three';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Chatter {
  constructor(game) {
    this.game = game;
    this.chats = [];
    this.t = 1;
  }

  // ---------- who says what ----------
  topics(a, b) {
    const g = this.game, S = g.story, hr = g.sky.hour;
    const T = [];
    const other = () => { const info = g.towns.byTown.get(a.town); const c = info?.people.filter((p) => p !== a && p !== b && p.age !== 'child'); return c?.length ? pick(c).name.split(' ')[0] : 'old Tam'; };
    const town = g.world.towns.find((t) => t.id === a.town)?.name || 'town';
    if (a.age === 'child' && b.age === 'child') {
      T.push([['Race you to the well!', 'No fair, you started early!', 'Did not!', 'Did too!']]);
      T.push([['I saw a wolf yesterday. A real one!', 'You did not.', 'Did! Its eyes were yellow!', 'I\'m telling Mum you went in the woods.']]);
      T.push([['Do you think the newcomer has killed a bear?', 'Bigger than a bear, I bet.', 'Nothing\'s bigger than a bear.', 'A troll is.']]);
      return T;
    }
    // the time of day
    if (hr < 10) T.push([[`Morning, ${b.name.split(' ')[0]}.`, 'Morning. Sleep well?', 'Not a wink. Dogs barking half the night.', 'Wolves, more like.']]);
    else if (hr > 19) T.push([['Late to be out.', 'Couldn\'t sleep. You?', 'Same. It\'s too quiet tonight.', 'Don\'t say that. Quiet\'s when things happen.']]);
    else T.push([['Busy day?', 'Never stops. You?', 'Same as ever.', 'Well. Mustn\'t grumble.', 'You always grumble.']]);
    // the Hearth
    if (S.lit()) T.push([['Did you hear? The Hearth\'s lit again!', 'I felt it. Warm right through the house last night.', 'They say the newcomer went down into the barrows for it.', 'Brave or mad. Either way, I\'ll stand them an ale.']]);
    else T.push([['Any news from the hall?', 'The reeve\'s beside themselves. The Ember\'s gone, stolen right out of the coals.', 'Stolen! Who steals a coal?', 'Someone who wants us cold, that\'s who.'], ['Colder every night since the Hearth went out.', 'My gran says the winters will come back like the old days.', 'Your gran says a lot of things.', 'She was right about the wolves.']]);
    // work
    const jobs = {
      farmer: ['How\'s the barley?', 'Slow. Too many crows this year.', 'Hang a dead one on a stick, they hate that.', 'I\'m not killing crows for a bit of barley.'],
      smith: ['Got time to mend a pot?', 'Got time, no iron. Bring me ore and I\'ll mend anything.', 'Where am I to find ore?', 'Hills are full of it. Take a pick.'],
      baker: ['Any of those honey cakes left?', 'Gone by noon. Bring me honey and I\'ll bake more.', 'Where would I get honey?', 'Old stumps at the forest edge. Mind the bees.'],
      guard: ['Quiet shift?', 'Too quiet. Red Hand were seen on the east road.', 'Will you go after them?', 'With four men? We\'d need an army. Or someone daft enough to go alone.'],
      woodcutter: ['Sore back again?', 'Felled six oaks before lunch.', 'Show-off.', 'Somebody\'s got to keep you warm this winter.'],
      herbalist: ['Got anything for a cough?', 'Herbal tea and bed. Or a mending draught if you\'re rich.', 'How rich?', 'Richer than you, by the sound of it.'],
    };
    if (jobs[a.job]) T.push([jobs[a.job]]);
    // gossip
    const o = other();
    T.push([[`Have you seen ${o} lately?`, 'Not since market day. Why?', `No reason. Only, ${o} was asking after you.`, 'Was that so...'], [`${o} owes me three coppers.`, `${o} owes everyone three coppers.`, 'Well, I want mine.']]);
    // the market
    T.push([['What are apples going for today?', 'Too much, as always.', 'In my day you got a sack for a copper.', 'In your day there were dragons, to hear you tell it.']]);
    // the wider world
    const camp = g.bandits.camps.find((c) => g.bandits.state[c.id]?.cleared !== undefined);
    if (camp) T.push([[`Someone cleared out ${camp.name}, I heard.`, 'Good riddance. They robbed my cousin\'s cart.', 'Was it the guard?', 'The guard? No. That newcomer, they say.']]);
    else T.push([['They say the Red Hand robbed a carter on the road last week.', 'Again? Someone should do something.', 'Someone. Not me.']]);
    const dg = g.dungeons.list.find((d) => d.id !== 'barrow');
    if (dg) T.push([[`My cousin swears there are lights at ${dg.name} after dark.`, 'Your cousin drinks.', 'Not that much.', 'Well, stay away from it anyway. Folk who go in don\'t always come out.']]);
    // you
    const rep = g.law.repOf(a.town), wanted = (g.law.bounty[a.town] || 0) > 0;
    if (wanted) T.push([['Mind your purse. That newcomer\'s a thief.', 'So I heard. The guard\'s after them.', 'Not looking very hard, are they.']]);
    else if (rep > 8) T.push([['That newcomer helped me out the other day. Decent sort.', 'Aye, I\'ve heard good things.', 'Not many would bother, a stranger.', `${town} could use more like that.`]]);
    else if ((g.stats.quests || 0) === 0 && g.sky.day < 3) T.push([['Who\'s that, the one who just came in?', 'The newcomer? Arrived a day or two back.', 'What do they want here?', 'Same as everyone. A roof and a bit of luck.']]);
    if (g.business.shops().length) T.push([['Have you tried that new shop?', 'The newcomer\'s place? Not bad, not cheap either.', 'Nothing\'s cheap any more.']]);
    // a tavern table
    if (a.pose === 'sit' && b.pose === 'sit') T.push([['Another round?', 'Just the one. Work tomorrow.', 'You said that last night.', 'And I was right last night.'], ['Did you hear the one about the miller and the goat?', 'Yes. Twice. Tonight.', 'Well, it\'s a good one.']]);
    return T;
  }

  // ---------- running the conversations ----------
  idle(n) {
    return n.body && !n.traveller && !n.hidden && !n.moving && !n.chatting && !n.down && !n.hostile && !n.pursue && !(n.fleeT > 0) && !n.visitor && !n.wild
      && n !== this.game.people.talking && ['stand', 'talk', 'sit', 'chore'].includes(n.pose) && (n.chatCD || 0) <= this.game.time
      && Math.hypot(n.x - this.game.player.pos.x, n.z - this.game.player.pos.z) > 2.5; // not with you right at their elbow
  }

  start(a, b) {
    const lines = pick(pick(this.topics(a, b)));
    const c = { a, b, lines, i: -1, t: 0.2 };
    a.chatting = b.chatting = c;
    this.chats.push(c);
    // step over to them if they're a few paces off
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d > 2 && !a.inside && a.pose !== 'sit') {
      const k = (d - 1.3) / d;
      a.path = [{ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }];
      c.t = 2.5;
    }
  }

  end(c) {
    const now = this.game.time;
    for (const n of [c.a, c.b]) {
      n.chatting = null;
      n.chatCD = now + 25 + Math.random() * 40;
      if (n.plan && n.pose === 'talk' && n.plan.pose !== 'talk') n.pose = n.plan.pose;
      this.bubble(n, null);
    }
    this.chats.splice(this.chats.indexOf(c), 1);
  }

  update(dt) {
    const g = this.game, P = g.player.pos;
    if (g.underground) { for (const c of [...this.chats]) this.end(c); return; }
    // the conversations under way
    for (const c of [...this.chats]) {
      const { a, b } = c;
      if (!a.body || !b.body || a.hostile || b.hostile || a === g.people.talking || b === g.people.talking || a.fleeT > 0 || b.fleeT > 0 || Math.hypot(a.x - b.x, a.z - b.z) > 4.5) { this.end(c); continue; }
      if (!a.moving) { a.face = Math.atan2(b.x - a.x, b.z - a.z); }
      b.face = Math.atan2(a.x - b.x, a.z - b.z);
      c.t -= dt;
      if (c.t > 0) continue;
      c.i++;
      if (c.i >= c.lines.length) { this.end(c); continue; }
      const sp = c.i % 2 ? b : a, ls = c.i % 2 ? a : b;
      const text = c.lines[c.i];
      if (sp.pose !== 'sit') sp.pose = 'talk';
      if (ls.pose === 'talk') ls.pose = 'stand';
      this.bubble(sp, text);
      this.bubble(ls, null);
      c.t = 1.6 + text.length * 0.055;
    }
    // new ones, near the player only (nobody hears the rest)
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 1.5;
    if (this.chats.length >= 6) return;
    const near = [...g.people.active].filter((n) => this.idle(n) && Math.hypot(n.x - P.x, n.z - P.z) < 45);
    for (let i = 0; i < near.length && this.chats.length < 6; i++) {
      const a = near[i];
      if (a.chatting || Math.random() > 0.25) continue;
      let best = null, bd = 7;
      for (const b of near) {
        if (b === a || b.chatting || (a.age === 'child') !== (b.age === 'child')) continue;
        if (!!a.inside !== !!b.inside || (a.inside && a.inside !== b.inside)) continue;
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d < bd && Math.abs(a.y - b.y) < 1) { bd = d; best = b; }
      }
      if (best && (bd < 2.6 || (!a.inside && bd < 7))) this.start(a, best);
    }
  }

  // ---------- speech bubbles ----------
  // a line over someone's head for a few seconds (a newer line isn't cleared by an older one's timer)
  flash(n, text, ms = 3500) {
    this.bubble(n, text);
    const tok = n.bubbleTok;
    setTimeout(() => { if (n.bubbleTok === tok) this.bubble(n, null); }, ms);
  }

  bubble(n, text) {
    n.bubbleTok = (n.bubbleTok || 0) + 1;
    if (n.bubble) { n.body?.grp.remove(n.bubble); n.bubble.material.map.dispose(); n.bubble.material.dispose(); n.bubble = null; }
    if (!text || !n.body) return;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 140;
    const x = cv.getContext('2d');
    x.font = '26px Georgia, serif';
    // wrap into at most three lines
    const words = text.split(' '), lines = [];
    let cur = '';
    for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (x.measureText(t).width > 470) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
    const L = lines.slice(0, 3);
    const h = 18 + L.length * 32;
    const wmax = Math.max(...L.map((l) => x.measureText(l).width)) + 30;
    const x0 = (512 - wmax) / 2;
    x.fillStyle = 'rgba(250, 244, 228, 0.93)';
    x.strokeStyle = 'rgba(60, 40, 20, 0.6)'; x.lineWidth = 3;
    x.beginPath(); x.roundRect(x0, 4, wmax, h, 14); x.fill(); x.stroke();
    x.fillStyle = '#2a1d10'; x.textAlign = 'center'; x.textBaseline = 'top';
    L.forEach((l, i) => x.fillText(l, 256, 13 + i * 32));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    const sc = 1 / (n.body.grp.scale.x || 1);
    s.scale.set(2.6 * sc, 0.71 * sc, 1);
    s.position.y = (n.pose === 'sit' ? 2.05 : 2.55) * sc;
    s.renderOrder = 10;
    n.body.grp.add(s);
    n.bubble = s;
  }
}
