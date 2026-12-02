// Sneaking. Crouch (C) to move quietly. People and bandits notice you by sight (what's in front of them,
// in daylight, out to a distance) and by sound (close by, or when you run or clank about in armour).
// Crimes only count if someone notices; getting away with things, sneaking past people and striking the
// unaware all train the stealth skill, and a better sneak is harder to spot.
import { toolKind } from '../items/Items.js';
import * as THREE from 'three';

export class Stealth {
  constructor(game) {
    this.game = game;
    this.state = 'hidden';
    this.aware = 0;
    this.xpT = 0;
  }

  // how easy you are to notice right now (1 = normal, standing in daylight)
  visibility() {
    const g = this.game, P = g.player;
    let v = 1;
    if (P.riding) return 1.6;
    if (P.crouch) v *= 0.42;
    const sp = Math.hypot(P.vel.x, P.vel.z);
    v *= sp > 6 ? 1.45 : sp > 2.5 ? 1.0 : sp > 0.5 ? 0.85 : 0.7;
    v *= 1 - g.sky.night * 0.5 * (1 - g.sky.inside * 0.6);
    if (toolKind(g.tool) === 'torch' && !g.held) v *= 1.5;
    if (g.skills.master('stealth')) v *= 0.85;
    if (!g.underground && g.weather) v *= 1 - (1 - g.weather.hide) * (1 - g.sky.inside); // rain and mist hide you
    v *= 1 + g.gearStat('noise') - g.gearStat('stealth');
    v *= Math.max(0.4, 1 - (g.skills.level('stealth') - 1) * 0.035);
    v *= g.alchemy.stealthMult() * (1 - g.perk('stealth'));
    if (g.underground && !(toolKind(g.tool) === 'torch' && !g.held)) v *= 0.75; // the dark down there
    return Math.max(0.08, v);
  }

  // can this person (or bandit) see or hear the player?
  canSee(n, v = this.visibility()) {
    const g = this.game, P = g.player.pos;
    if (n.hidden || n.down || n.dead) return false;
    const dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz);
    if (Math.abs(P.y - n.y) > 4) return false;
    if (n.pose === 'sleep') return d < 1.6 && v > 0.6;
    // walls: someone indoors can't see out, and vice versa
    const inA = this.houseAt(P.x, P.z), inB = n.inside || this.houseAt(n.x, n.z);
    if ((inA || inB) && inA !== inB) return d < 2 && v > 0.9;
    if (d < 3.2 * v) return true; // heard you
    const range = (n.job === 'guard' || n.bandit ? 26 : 20) * v;
    if (d > range) return false;
    // in front of them?
    const fx = Math.sin(n.face), fz = Math.cos(n.face);
    return (dx * fx + dz * fz) / (d || 1) > 0.42;
  }

  houseAt(x, z) {
    const land = this.game.law.landAt(x, z);
    return land?.kind === 'house' ? land.house : null;
  }

  update(dt) {
    const g = this.game;
    const v = this.visibility();
    let best = 0, near = 0;
    const watchers = [...g.people.active, ...g.bandits.list];
    const P = g.player.pos;
    for (const n of watchers) {
      if (n.hidden || n.down || n.dead) continue;
      const d = Math.hypot(n.x - P.x, n.z - P.z);
      if (d > 30) { n.aware = 0; continue; }
      if (d < 12) near++;
      const sees = n.hostile || n.state === 'attack' ? true : this.canSee(n, v);
      n.aware = Math.max(0, Math.min(1.2, (n.aware || 0) + (sees ? dt * (1.6 - d / 25) * 1.4 : -dt * 0.5)));
      best = Math.max(best, n.aware);
    }
    this.aware = best;
    this.state = best >= 1 ? 'seen' : best > 0.3 ? 'noticed' : 'hidden';
    // practice: creeping about near people without being seen
    if (g.player.crouch && near && this.state !== 'seen' && Math.hypot(g.player.vel.x, g.player.vel.z) > 0.4) {
      this.xpT += dt;
      if (this.xpT > 2) { this.xpT = 0; g.skills.add('stealth', 1); }
    }
  }

  // strike someone who doesn't know you're there: big damage
  sneakMult(target) {
    const g = this.game;
    if (!g.player.crouch || (target.aware || 0) >= 0.6 || target.hostile || target.state === 'attack') return 1;
    return 2.5 + g.skills.level('stealth') * 0.12 + (g.skills.master('stealth') ? 0.75 : 0);
  }

  // lift a purse or a trinket off someone who isn't looking
  pickpocket(n) {
    const g = this.game, P = g.player.pos;
    const dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz) || 1;
    const behind = (dx * Math.sin(n.face) + dz * Math.cos(n.face)) / d < 0;
    const L = g.skills.level('stealth');
    const chance = Math.min(0.92, 0.3 + L * 0.045 + (behind ? 0.2 : 0) - (n.aware || 0) * 0.5 - (n.job === 'guard' ? 0.2 : 0));
    if (Math.random() < chance) {
      const roll = Math.random();
      if (roll < 0.55) { const gold = 3 + Math.floor(Math.random() * (n.job === 'guard' ? 25 : 15)); g.gold += gold; g.ui.toast(`You lift ${gold} gold from ${n.name}'s purse.`); }
      else { const it = ['necklace', 'apple', 'bread', 'candle', 'cheese', 'sausage', 'potion_heal', 'book'][Math.floor(Math.random() * 8)]; g.give(it, 1); }
      g.skills.add('stealth', 14);
      g.audio.coins();
      return true;
    }
    n.aware = 1.2;
    g.minds.feel(n, { anger: 4, trust: -3 }, 'Caught the newcomer with a hand in my pocket!');
    g.people.say(n, ['Hey! Get your hand out of my pocket!', 'Thief! Pickpocket!', 'I felt that!'][Math.floor(Math.random() * 3)]);
    g.law.crime('theft', { x: n.x, z: n.z, victim: n, value: 10, town: g.world.towns.find((t) => t.id === n.town) });
    if (g.law.brave(n)) g.people.attack(n, 'pickpocket'); else g.people.flee(n, 8);
    g.skills.add('stealth', 2);
    return false;
  }
}

export const STEALTH_LABEL = { hidden: 'Hidden', noticed: 'Noticed', seen: 'Seen' };
void THREE;
