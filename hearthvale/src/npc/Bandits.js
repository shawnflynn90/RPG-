// Bandit camps out in the wilds: a ring of tents round a fire, a chest of stolen goods, and a band of
// cutthroats with a chief. They lounge about until they notice you, then the whole camp comes at you.
// Sneak in, strike from the shadows, or fight it out. Cleared camps are taken over by a new band after a week.
import { RNG } from '../core/math.js';
import { ITEMS } from '../items/Items.js';
import { G, HALF, SCALE } from '../world/World.js';

const NAMES = ['Grim', 'Scab', 'Rook', 'Mags', 'Crow', 'Tamsin', 'Vex', 'Hobb', 'Nettle', 'Grub', 'Ash', 'Slate', 'Moll', 'Gutter'];
const CHIEFS = ['Black Ned', 'Red Moll', 'Ulf the Grey', 'One-Eyed Jory', 'Mad Gilda', 'Hask the Knife', 'Old Wolf Bram', 'Sly Winnifred'];
const LOOT = [['bread', 0.3], ['sausage', 0.2], ['potion_heal', 0.15]];
// what a bandit carries: a weapon, something on their head, and sometimes armour, boots or a shield. You see it on
// them, it changes how hard they hit and how well they block, and some of it comes off when they fall.
const WEAPONS = [['rusty_dagger', 35, 8], ['knife', 15, 9], ['old_axe', 20, 10], ['axe', 10, 11], ['sword', 20, 12]];
const CHIEF_WEAPONS = [['sword', 60, 15], ['mace', 40, 17]];
const roll = (table) => { const t = table.reduce((a, e) => a + e[1], 0); let r = Math.random() * t; for (const e of table) { r -= e[1]; if (r <= 0) return e; } return table[0]; };
function loadout(chief) {
  const [weapon, , dmg] = roll(chief ? CHIEF_WEAPONS : WEAPONS);
  const r = Math.random;
  return {
    weapon, dmg,
    head: chief ? (r() < 0.5 ? 'iron_helm' : 'leather_cap') : r() < 0.6 ? 'bandit_hood' : r() < 0.65 ? 'leather_cap' : null,
    body: r() < (chief ? 0.8 : 0.3) ? 'leather_armor' : null,
    feet: r() < (chief ? 0.6 : 0.35) ? 'leather_boots' : null,
    shield: r() < (chief ? 0.4 : 0.15) ? 'wooden_shield' : null,
  };
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Bandits {
  constructor(game) {
    this.game = game;
    this.camps = [];
    this.list = [];
    this.state = {}; // camp id -> { cleared: day, looted }
    this.placeCamps();
  }

  // camps sit well away from towns and roads, on fairly flat ground
  placeCamps() {
    const w = this.game.world, rng = new RNG(w.seed * 13 + 5);
    for (let k = 0; k < 400 && this.camps.length < 14; k++) {
      const x = rng.float(-(SCALE === 1 ? 3600 : HALF * 0.88), (SCALE === 1 ? 3600 : HALF * 0.88)), z = rng.float(-(SCALE === 1 ? 3600 : HALF * 0.88), (SCALE === 1 ? 3600 : HALF * 0.88));
      const h = w.height(x, z);
      if (h < 6 || h > 160 || w.slope(x, z) > 0.3) continue;
      if (w.nearestTown(x, z).d < 650 * SCALE) continue;
      const rd = w.roadInfo(x, z);
      if (rd && rd.d < 90) continue;
      if (this.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 900 * SCALE)) continue;
      const id = `camp${this.camps.length}`;
      const c = { id, x: Math.round(x / G) * G, z: Math.round(z / G) * G, y: h, name: `${CHIEFS[this.camps.length % CHIEFS.length]}'s camp`, chief: CHIEFS[this.camps.length % CHIEFS.length], size: 4 + Math.floor(rng.float(0, 4)) };
      this.camps.push(c);
      // tents and a stockade, rebuilt every session (they're scenery)
      const B = this.game.building;
      for (let t = 0; t < 3; t++) {
        const a = t * 2.1 + 0.4, r = 7;
        const tx = c.x + Math.cos(a) * r, tz = c.z + Math.sin(a) * r;
        B.add({ type: 'tent', decor: true, x: tx, z: tz, y: w.height(tx, tz), rot: -a + Math.PI / 2, i: Math.floor(tx / G), j: Math.floor(tz / G) }, { owner: 'bandits', town: 'bandits', quiet: true });
      }
      for (let t = 0; t < 7; t++) {
        const a = t * 0.9 + 3.6, r = 12;
        const tx = c.x + Math.cos(a) * r, tz = c.z + Math.sin(a) * r;
        B.add({ type: 'stakes', decor: true, x: tx, z: tz, y: w.height(tx, tz), rot: -a, i: Math.floor(tx / G), j: Math.floor(tz / G) }, { owner: 'bandits', town: 'bandits', quiet: true });
      }
    }
  }

  // a second wave of camps, placed once the caves and roadside places exist so they keep clear of them
  placeExtra(n) {
    const g = this.game, w = g.world, rng = new RNG(w.seed * 29 + 9);
    const CH2 = ['Gutter Sal', 'Crookback Alf', 'Widow Thorn', 'Big Edda', 'Fingers Mallory', 'Ratcatcher Will', 'Scarred Hanne', 'The Twins', 'Long Peg', 'Blackwater Joss', 'Mother Crow', 'Iron Tam'];
    const start = this.camps.length;
    for (let k = 0; k < 1500 && this.camps.length < start + n; k++) {
      const x = rng.float(-(SCALE === 1 ? 3600 : HALF * 0.88), (SCALE === 1 ? 3600 : HALF * 0.88)), z = rng.float(-(SCALE === 1 ? 3600 : HALF * 0.88), (SCALE === 1 ? 3600 : HALF * 0.88));
      const h = w.height(x, z);
      if (h < 6 || h > 170 || w.slope(x, z) > 0.32) continue;
      if (w.nearestTown(x, z).d < 550 * SCALE) continue;
      const rd = w.roadInfo(x, z);
      if (rd && (rd.d < 70 || rd.d > 600)) continue;
      if (this.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 600 * SCALE)) continue;
      if (g.dungeons.list.some((d) => Math.hypot(d.x - x, d.z - z) < 250) || g.places.list.some((p) => Math.hypot(p.x - x, p.z - z) < 300 * SCALE)) continue;
      const i = this.camps.length - start, chief = CH2[i % CH2.length];
      const c = { id: `camp${this.camps.length}`, x: Math.round(x / G) * G, z: Math.round(z / G) * G, y: h, name: `${chief}'s camp`, chief, size: 3 + Math.floor(rng.float(0, 4)) };
      this.camps.push(c);
      this.decorate(c);
    }
    for (const c of this.camps) if (this.state[c.id]?.found) c.found = true;
  }

  decorate(c) {
    const B = this.game.building, w = this.game.world;
    for (let t = 0; t < 3; t++) {
      const a = t * 2.1 + 0.4, r = 7, tx = c.x + Math.cos(a) * r, tz = c.z + Math.sin(a) * r;
      B.add({ type: 'tent', decor: true, x: tx, z: tz, y: w.height(tx, tz), rot: -a + Math.PI / 2, i: Math.floor(tx / G), j: Math.floor(tz / G) }, { owner: 'bandits', town: 'bandits', quiet: true });
    }
    for (let t = 0; t < 7; t++) {
      const a = t * 0.9 + 3.6, r = 12, tx = c.x + Math.cos(a) * r, tz = c.z + Math.sin(a) * r;
      B.add({ type: 'stakes', decor: true, x: tx, z: tz, y: w.height(tx, tz), rot: -a, i: Math.floor(tx / G), j: Math.floor(tz / G) }, { owner: 'bandits', town: 'bandits', quiet: true });
    }
    (w.clearings = w.clearings || []).push({ x: c.x, z: c.z, r: 13 });
  }

  campOf(b) { return this.camps.find((c) => c.id === b.camp); }

  cleared(c) {
    const s = this.state[c.id];
    return s && s.cleared !== undefined && this.game.sky.day - s.cleared < 7;
  }

  spawn(c) {
    const g = this.game;
    c.live = [];
    const n = c.size;
    for (let k = 0; k < n; k++) {
      const chief = k === 0;
      const kit = loadout(chief);
      const a = k / n * 6.28, r = chief ? 2.5 : 4 + (k % 2);
      const b = {
        id: `${c.id}b${k}`, bandit: true, camp: c.id, name: chief ? c.chief : `${pick(NAMES)} the bandit`, job: chief ? 'chief' : 'bandit',
        female: Math.random() < 0.3, skin: k % 5, shirt: 6, hair: k % 6, age: 'adult', traits: ['gruff'], memory: [],
        x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, face: a + Math.PI, hp: chief ? 140 : 55, maxHp: chief ? 140 : 55,
        kit, dmg: kit.dmg, guard: (chief ? 0.3 : 0.08) + (kit.shield ? 0.2 : 0), state: 'idle', pose: k % 3 ? 'sitGround' : 'stand', t: Math.random() * 5, home: { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r }, atkT: 0, windup: 0, aware: 0,
      };
      b.y = g.world.height(b.x, b.z);
      g.people.makeBody(b);
      b.hp = b.maxHp;
      if (chief) b.body.grp.scale.multiplyScalar(1.12);
      this.list.push(b);
      c.live.push(b);
    }
    // the camp's stash and fire (only once: they're saved with everything else)
    const st = this.state[c.id] || (this.state[c.id] = {});
    if (!st.stocked) {
      st.stocked = true;
      const P = g.props;
      const fire = P.spawn('campfire', c.x, g.world.height(c.x, c.z), c.z, 0, { rest: true, town: 'bandits', data: { fuel: 999, lit: 9e9 } });
      fire.owner = 'bandits';
      const cx = c.x + 3.5, cz = c.z - 3.5;
      const chest = P.spawn('chest', cx, g.world.height(cx, cz), cz, 0.6, { rest: true, town: 'bandits' });
      chest.data = { items: { coin_pouch: 2 + Math.floor(Math.random() * 3), bread: 2, sausage: 2, iron_ingot: 1 + Math.floor(Math.random() * 2), [pick(['necklace', 'wine', 'potion_heal', 'leather_armor', 'iron_helm'])]: 1 } };
      for (let k = 0; k < 2; k++) P.spawn(pick(['barrel', 'crate']), c.x - 4 + k * 1.2, g.world.height(c.x - 4, c.z + 4), c.z + 4, k, { rest: true, town: 'bandits' });
    } else {
      // a fresh band restocks the chest
      const chest = g.props.list.find((p) => p.type === 'chest' && p.town === 'bandits' && Math.hypot(p.x - c.x, p.z - c.z) < 8);
      if (chest && st.cleared !== undefined && !st.restocked) { chest.data = chest.data || {}; chest.data.items = { ...(chest.data.items || {}), coin_pouch: 2, bread: 1 }; st.restocked = true; }
    }
  }

  despawn(c) {
    for (const b of c.live || []) { this.game.people.dropBody(b); this.list.splice(this.list.indexOf(b), 1); }
    c.live = null;
  }

  update(dt) {
    const g = this.game, pp = g.player.pos;
    for (const c of this.camps) {
      const d = Math.hypot(c.x - pp.x, c.z - pp.z);
      if (d < 260 && !c.live && !this.cleared(c)) { this.spawn(c); }
      if (d > 360 && c.live) this.despawn(c);
      if (d < 90 && !c.found) { c.found = true; this.state[c.id] = this.state[c.id] || {}; this.state[c.id].found = true; g.ui.toast(`You've stumbled on ${c.name}. Bandits!`); g.hints?.show('bandits'); }
    }
    for (const b of this.list) this.think(b, dt);
  }

  think(b, dt) {
    const g = this.game, P = g.player;
    if (b.dead) { b.down = 999; b.moving = false; b.run = false; b.windup = 0; g.people.pose(b, dt); return; }
    const c = this.campOf(b);
    const dx = P.pos.x - b.x, dz = P.pos.z - b.z, d = Math.abs(P.pos.y - b.y) > 8 ? 999 : Math.hypot(dx, dz);
    // spotting the player alerts the whole camp
    if (b.state !== 'attack' && (b.aware >= 1 || b.hurt) && !g.dying) this.alarm(c);
    if (b.state === 'attack') {
      const fromCamp = Math.hypot(b.x - c.x, b.z - c.z);
      if (fromCamp > 75 || g.dying || d > 60) { b.state = 'return'; b.aware = 0; b.hurt = false; }
      else if (g.combat.staggered(b, dt)) b.pose = 'fight';
      else if (b.hold) { b.pose = 'fight'; b.windup = 0; }
      else if (d > 1.6) { g.people.moveToward(b, P.pos.x, P.pos.z, 4.8, dt); b.run = true; b.pose = 'fight'; b.windup = 0; }
      else {
        b.moving = false; b.pose = 'fight';
        b.face = Math.atan2(dx, dz);
        b.atkT -= dt;
        if (b.windup > 0) { b.windup -= dt; if (b.windup <= 0) { if (d < 2.1) P.hurt(b.dmg, b.job === 'chief' ? b.name : 'bandits', b); b.atkT = b.job === 'chief' ? 1.0 : 1.3 + Math.random() * 0.5; } }
        else if (b.atkT <= 0) b.windup = 0.5;
      }
    } else if (b.state === 'return') {
      const r = g.people.moveToward(b, b.home.x, b.home.z, 2.2, dt);
      b.pose = 'walk'; b.run = false;
      b.hp = Math.min(b.maxHp, b.hp + dt * 3);
      if (r < 0.5) { b.state = 'idle'; b.moving = false; b.pose = 'stand'; }
    } else {
      // loafing about the fire, now and then wandering a few steps
      b.t -= dt;
      if (b.t <= 0) {
        b.t = 4 + Math.random() * 8;
        if (b.pose === 'sitGround' || Math.random() < 0.4) { b.pose = b.pose === 'sitGround' ? 'stand' : 'sitGround'; b.face = Math.atan2(c.x - b.x, c.z - b.z); }
        else b.face += (Math.random() - 0.5) * 2;
      }
      b.moving = false;
    }
    g.people.pose(b, dt);
  }

  alarm(c) {
    const g = this.game;
    let shouted = false;
    for (const b of c.live || []) {
      if (b.dead || b.state === 'attack') continue;
      b.state = 'attack'; b.atkT = 0.6; b.windup = 0;
      if (!shouted) { shouted = true; g.people.say(b, pick(['Intruder! Get them!', 'We\'ve got company, lads!', 'Your coin or your life!', 'Kill them!'])); g.audio.growl(false); }
    }
  }

  // the player hits a bandit
  hit(b, dmg) {
    const g = this.game;
    if (b.dead) return;
    const mult = g.stealth.sneakMult(b);
    if (mult > 1) g.ui.toast(`Sneak attack! ×${mult.toFixed(1)}`);
    b.hp -= dmg * mult;
    b.hurt = true;
    g.audio.hit();
    const a = Math.atan2(b.x - g.player.pos.x, b.z - g.player.pos.z);
    g.collision.shove(b, Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0.35);
    g.skills.add('combat', 3);
    if (mult > 1) g.skills.add('stealth', 10);
    if (b.hp > 0) return;
    b.dead = true; b.state = 'dead'; b.hostile = false;
    g.people.say(b, pick(['Argh...', 'Curse you...', 'Ugh!']));
    // what they were carrying
    g.props.pop('coin_pouch', b.x, b.y + 0.8, b.z, 1);
    b.moving = false; b.run = false; b.windup = 0;
    // what they were carrying: the weapon more often than not, and now and then a bit of their gear
    const chief = b.job === 'chief', kit = b.kit || {}, dropped = [];
    if (kit.weapon && Math.random() < (chief ? 1 : 0.6)) dropped.push(kit.weapon);
    for (const slot of ['head', 'body', 'feet', 'shield']) if (kit[slot] && Math.random() < (chief ? 0.6 : slot === 'head' ? 0.45 : 0.35)) dropped.push(kit[slot]);
    for (const it of dropped) g.props.pop(it, b.x, b.y + 0.8, b.z, 1.2);
    if (dropped.length) g.ui.toast(`${b.name.replace(' the bandit', '')} dropped: ${dropped.map((id) => ITEMS[id]?.name || id).join(', ')}.`);
    for (const [it, p] of LOOT) if (Math.random() < p * (chief ? 2.5 : 1)) g.props.pop(it, b.x, b.y + 0.8, b.z, 1.2);
    if (b.job === 'chief') { g.story?.onChiefKilled(b.camp, b); g.props.pop('coin_pouch', b.x, b.y + 0.8, b.z, 1); }
    g.skills.add('combat', b.job === 'chief' ? 60 : 25);
    g.stats.bandits = (g.stats.bandits || 0) + 1;
    const c = this.campOf(b);
    if (c.live.every((x) => x.dead)) {
      const st = this.state[c.id] || (this.state[c.id] = {});
      st.cleared = g.sky.day; st.restocked = false;
      g.ui.toast(`${c.name} is cleared! The roads are a little safer.`);
      g.audio.chime();
      g.quests.event('clear', { camp: c.id });
      const { town } = g.world.nearestTown(c.x, c.z);
      if (town) { g.law.addRep(town.id, 6); g.minds.rumor(town.id, 'bandits', true, 'the bandits'); }
    }
  }

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    for (const b of this.list) {
      if (!b.body) continue;
      const cy = b.y + (b.dead ? 0.25 : b.pose === 'sitGround' ? 0.7 : 1.2);
      const ox = origin.x - b.x, oy = origin.y - cy, oz = origin.z - b.z;
      const bb = ox * dir.x + oy * dir.y + oz * dir.z, cc = ox * ox + oy * oy + oz * oz - 0.2025;
      const disc = bb * bb - cc;
      if (disc < 0) continue;
      const t = -bb - Math.sqrt(disc);
      if (t > 0 && t < bt) { bt = t; best = b; }
    }
    return best ? { bandit: best, t: bt } : null;
  }

  serialize() { return this.state; }
  load(s) { this.state = s || {}; for (const c of this.camps) if (this.state[c.id]?.found) c.found = true; }
}
