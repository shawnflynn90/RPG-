// Fighting. A click swings; swing again as the last one lands and you chain up to three blows, the third a
// heavy finisher that staggers. Keep the button held after a swing to wind up a power attack (costly, but it
// breaks guards and knocks foes off balance). Raise your block just before a blow lands and you parry it:
// no damage, and the attacker reels open for a counter. Double-tap a direction to dodge out of the way.
// Every enemy uses the same two fields: staggerT (reeling, can't attack, takes extra damage) and windup.
import { ITEMS } from '../items/Items.js';

export const WEAPONS = { sword: 1, knife: 1, axe: 1, pickaxe: 1, emberblade: 1, mace: 1, spear: 1, hunting_bow: 0 };

export class Combat {
  constructor(game) {
    this.game = game;
    this.blockStart = -9;
    this.wasBlocking = false;
    this.iframes = 0;
    this.taps = {};
    this.dodgeT = 0;
    this.dodgeDir = null;
    this.charge = 0;
  }

  // the blow about to land: how hard, and does it stagger?
  swingMult() {
    const a = this.game.player.attack || {};
    if (a.power) return { mult: 2.2, stagger: 1.4, knock: 1.6, label: 'Power attack!' };
    if (a.combo === 3) return { mult: 1.6, stagger: 0.9, knock: 1.2, label: 'Finisher!' };
    if (a.combo === 2) return { mult: 1.15, stagger: 0, knock: 0.5 };
    return { mult: 1, stagger: 0, knock: 0.4 };
  }

  // apply the extras to whatever was hit: stagger, knockback, bonus damage on a reeling foe
  onHit(target, dmg) {
    const g = this.game, s = this.swingMult();
    let d = dmg * s.mult;
    if (target.staggerT > 0) d *= 1.4; // a counter on someone off balance
    if (s.stagger) { target.staggerT = Math.max(target.staggerT || 0, s.stagger); target.windup = 0; }
    if (s.knock) {
      const a = Math.atan2(target.x - g.player.pos.x, target.z - g.player.pos.z);
      g.collision.shove(target, Math.sin(a) * s.knock * 0.6, Math.cos(a) * s.knock * 0.6, target.P?.r ? target.P.r * 0.6 : 0.35);
    }
    // now and then a blow lands just right
    const crit = Math.random() < 0.07 + (g.skills.master('combat') ? 0.06 : 0) + (s.power ? 0.13 : 0) + (s.stagger ? 0.05 : 0) + (target.staggerT > 0 ? 0.05 : 0);
    if (crit) { d *= 1.5; g.ui.xpPop('Critical!'); g.player.kick = 0.07; g.hints?.show('crit'); g.stats.crits = (g.stats.crits || 0) + 1; }
    else if (s.label) { g.ui.xpPop(s.label); g.player.kick = 0.06; }
    g.fx?.hit(target, d, crit);
    return d;
  }

  // an enemy with a shield up turns aside ordinary blows from the front
  guarded(target) {
    const a = this.game.player.attack || {};
    if (!target.guard || target.staggerT > 0 || a.power || a.combo === 3) return false;
    if (Math.random() > target.guard) return false;
    const P = this.game.player.pos;
    const fx = Math.sin(target.face ?? target.heading ?? 0), fz = Math.cos(target.face ?? target.heading ?? 0);
    const dx = P.x - target.x, dz = P.z - target.z, d = Math.hypot(dx, dz) || 1;
    if ((dx * fx + dz * fz) / d < 0.2) return false;
    this.game.audio.clang();
    this.game.ui.xpPop('Blocked: try a power attack');
    return true;
  }

  // a blow coming at the player; returns the damage that gets through
  incoming(n, from) {
    const g = this.game, P = g.player;
    if (from) g.hints?.show('fight');
    if (this.iframes > 0) { g.ui.xpPop('Dodged!'); g.skills.add('athletics', 2); return 0; }
    if (P.blocking && from) {
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      const dx = from.x - P.pos.x, dz = from.z - P.pos.z, d = Math.hypot(dx, dz) || 1;
      if ((dx * fx + dz * fz) / d > 0.3) {
        const window = 0.28 + (g.skills.level('combat') - 1) * 0.012;
        if (g.time - this.blockStart < window) {
          // parry: the attacker reels, wide open
          from.staggerT = 1.5; from.windup = 0;
          g.audio.clang(); g.audio.tone?.(1320, 0.12, 0.08, 'triangle');
          g.ui.xpPop('Parry! Strike now');
          g.skills.add('combat', 6);
          P.stamina = Math.min(100, P.stamina + 8);
          return 0;
        }
        const block = g.gear?.shield ? ITEMS[g.gear.shield].gear.block : 0.75;
        n *= 1 - block;
        P.stamina = Math.max(0, P.stamina - 10);
        g.audio.clang(); g.skills.add('combat', 1);
      }
    }
    return n;
  }

  // an enemy reeling: true means it does nothing else this frame
  staggered(x, dt) {
    if (!(x.staggerT > 0)) return false;
    x.staggerT -= dt; x.windup = 0; x.moving = false;
    return true;
  }

  update(dt, input) {
    const g = this.game, P = g.player;
    if (P.blocking && !this.wasBlocking) this.blockStart = g.time;
    this.wasBlocking = P.blocking;
    if (this.iframes > 0) this.iframes -= dt;
    if (this.dodgeT > 0) this.dodgeT -= dt;
    // dodge: double-tap left, right or back
    for (const [code, dir] of [['KeyA', [-1, 0]], ['KeyD', [1, 0]], ['KeyS', [0, -1]], ['Dodge', [0, -1]]]) {
      if (!input.hit(code)) continue;
      const last = this.taps[code] || -9;
      this.taps[code] = g.time;
      if ((code === 'Dodge' || g.time - last < 0.28) && P.onGround && !P.riding && P.stamina > 10 && this.dodgeT <= 0) {
        this.dodgeT = 0.24; this.iframes = 0.32; this.dodgeDir = dir;
        P.stamina -= 12;
        g.audio.swoosh();
        g.hints?.show('dodge');
      }
    }
  }
}
