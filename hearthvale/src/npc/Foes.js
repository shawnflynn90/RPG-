// The things that live below: Red Hand cutthroats in the old mines, the restless dead in the barrows, giant
// spiders in the caves, a wolf pack in its den, and the worse things at the bottom. Each waits in its room
// until it notices you (or hears a fight), then comes after you through the halls, following the dungeon's
// map of rooms and passages. Bosses have tricks of their own.
import * as THREE from 'three';
import { Geo } from '../core/Geo.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const FOE = {
  bandit: { body: 'human', job: 'bandit', name: () => `${pick(['Grim', 'Scab', 'Rook', 'Mags', 'Crow', 'Vex', 'Hobb', 'Nettle'])} of the Red Hand`, hp: 60, dmg: 10, speed: 4.4, guard: 0.15, sight: 16, windup: 0.5, loot: [['coin_pouch', 0.6], ['bread', 0.2], ['potion_heal', 0.12], ['leather_cap', 0.1], ['old_coins', 0.25]] },
  skeleton: { body: 'human', job: 'skeleton', name: () => 'Restless dead', hp: 48, dmg: 11, speed: 3.4, undead: true, sight: 14, windup: 0.55, loot: [['bones', 0.7], ['old_coins', 0.3]] },
  wight: { body: 'human', job: 'wight', name: () => 'Barrow-wight', hp: 85, dmg: 14, speed: 3.8, undead: true, guard: 0.3, sight: 16, windup: 0.6, loot: [['bones', 0.6], ['old_coins', 0.5], ['amethyst', 0.05], ['gem', 0.05], ['bone_dust', 0.3]] },
  spider: { body: 'spider', name: () => 'Giant spider', hp: 38, dmg: 9, speed: 5.4, sight: 12, windup: 0.35, scale: 1, loot: [['spider_silk', 0.8]] },
  wolf: { body: 'wolf', name: () => 'Den wolf', hp: 45, dmg: 10, speed: 6, sight: 18, windup: 0.35, scale: 1, loot: [['wolf_pelt', 0.6], ['wolf_fang', 0.5]] },
};
// which foes live in which kind of place
export const FOE_SETS = { bandit: ['bandit'], undead: ['skeleton', 'skeleton', 'wight'], spider: ['spider'], wolfpack: ['wolf'] };
const BOSS_BODY = { chief: 'human', warden: 'human', barrow_king: 'human', wight_lord: 'human', troll: 'human', spider_queen: 'spider', white_wolf: 'wolf' };

function spiderParts() {
  const body = new Geo(77);
  body.sphere(0.42, { y: 0.55, z: 0.45, sx: 1, sy: 0.8, sz: 1.2, color: [0.18, 0.15, 0.13] });
  body.sphere(0.26, { y: 0.5, z: -0.15, color: [0.22, 0.18, 0.15] });
  for (let k = 0; k < 4; k++) body.sphere(0.04, { x: (k % 2 ? 1 : -1) * (0.06 + (k > 1 ? 0.06 : 0)), y: 0.58 - (k > 1 ? 0.05 : 0), z: -0.38, color: [0.9, 0.15, 0.1] });
  for (let k = 0; k < 5; k++) body.box(0.5 - k * 0.06, 0.02, 0.05, { y: 0.88 - k * 0.05, z: 0.4 + k * 0.1, color: [0.5, 0.35, 0.2] });
  const leg = new Geo(78);
  leg.box(0.6, 0.05, 0.05, { x: 0.3, y: 0.1, rz: 0.4, color: [0.15, 0.12, 0.1] });
  leg.box(0.55, 0.045, 0.045, { x: 0.78, y: -0.12, rz: -0.9, color: [0.15, 0.12, 0.1] });
  return { body: body.build(), leg: leg.build() };
}

export class Foes {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.spider = spiderParts();
  }

  spawn(o) {
    const g = this.game;
    const kind = o.kind;
    const def = FOE[kind] || {};
    const boss = o.boss || null;
    const f = {
      id: o.id, kind, def, boss: !!boss, name: boss ? boss.name : def.name(), job: boss ? boss.job : def.job,
      x: o.x, z: o.z, y: o.y, face: o.face ?? Math.random() * 6.28, home: { x: o.x, z: o.z }, room: o.room,
      hp: boss ? boss.hp : def.hp, maxHp: boss ? boss.hp : def.hp, dmg: boss ? boss.dmg : def.dmg,
      speed: boss ? (boss.job === 'troll' ? 3.6 : boss.job === 'spider_queen' ? 5 : boss.job === 'white_wolf' ? 6.5 : 4.2) : def.speed,
      undead: boss ? ['barrow_king', 'wight_lord'].includes(boss.job) : !!def.undead,
      guard: boss ? (['wight_lord', 'warden', 'chief'].includes(boss.job) ? 0.35 : 0.15) : def.guard || 0,
      windupT: boss ? (boss.job === 'troll' ? 0.85 : 0.6) : def.windup || 0.5,
      sight: def.sight || 18, state: 'idle', atkT: 0, windup: 0, staggerT: 0, aware: 0, drops: boss?.drops || [],
      female: Math.random() < 0.3, skin: Math.floor(Math.random() * 5), shirt: 6, hair: Math.floor(Math.random() * 6), age: 'adult', traits: [], memory: [],
      summons: boss?.job === 'barrow_king' ? 2 : 0, dungeon: o.dungeon,
    };
    const bodyKind = boss ? BOSS_BODY[boss.job] : def.body;
    f.bodyKind = bodyKind;
    if (bodyKind === 'human') {
      g.people.makeBody(f);
      f.hp = f.maxHp;
      const sc = boss ? (boss.job === 'troll' ? 1.75 : boss.job === 'barrow_king' ? 1.3 : 1.15) : 1;
      f.body.grp.scale.multiplyScalar(sc);
      f.scale = sc;
      f.pose = kind === 'skeleton' && !boss ? 'cower' : 'stand'; // the dead lie still until they wake
      if (kind === 'bandit') f.pose = Math.random() < 0.5 ? 'sitGround' : 'stand';
    } else {
      const grp = new THREE.Group();
      const sc = boss ? (bodyKind === 'spider' ? 2.2 : 1.6) : 1;
      if (bodyKind === 'spider') {
        const body = new THREE.Mesh(this.spider.body, g.mat); grp.add(body);
        f.legs = [];
        for (let k = 0; k < 8; k++) {
          const side = k < 4 ? 1 : -1, i = k % 4;
          const l = new THREE.Mesh(this.spider.leg, g.mat);
          l.position.set(side * 0.2, 0.5, -0.25 + i * 0.18);
          l.rotation.y = side > 0 ? -0.5 + i * 0.35 : Math.PI + 0.5 - i * 0.35;
          grp.add(l); f.legs.push(l);
        }
        f.mesh = body;
      } else {
        const P = g.animals.parts.wolf;
        const body = new THREE.Mesh(P.body, g.mat); body.position.y = P.bodyY; grp.add(body);
        f.legs = P.legs.map(([lx, lz]) => { const l = new THREE.Mesh(P.leg, g.mat); l.position.set(lx, P.bodyY + P.legY, lz); grp.add(l); return l; });
        f.mesh = body;
        if (boss) body.material = new THREE.MeshLambertMaterial({ color: 0xf2f2ee, flatShading: true });
      }
      grp.scale.setScalar(sc);
      f.scale = sc;
      g.scene.add(grp);
      f.grp = grp;
    }
    this.list.push(f);
    return f;
  }

  clear() {
    for (const f of this.list) this.removeBody(f);
    this.list = [];
  }

  removeBody(f) {
    const g = this.game;
    if (f.body) g.people.dropBody(f);
    if (f.grp) { g.scene.remove(f.grp); f.grp = null; }
  }

  // everyone in the room (and next door) hears the fight
  alarm(f) {
    const D = this.game.dungeons.current;
    for (const o of this.list) {
      if (o.dead || o.state === 'attack') continue;
      if (o === f || o.room === f.room || (D && D.adj[f.room]?.includes(o.room))) this.wake(o);
    }
  }

  wake(f) {
    if (f.state === 'attack' || f.dead) return;
    f.state = 'attack'; f.atkT = 0.5 + Math.random() * 0.5;
    if (f.pose === 'cower' || f.pose === 'sitGround') f.pose = 'stand';
    const g = this.game;
    if (f.boss) { g.ui.toast(`${f.name}!`); g.audio.growl(false); this.bossBar(f); }
    else if (f.kind === 'bandit' && Math.random() < 0.5) g.people.say(f, pick(['Who let you in here?', 'Get them!', 'You\'re a long way from home.']));
    else if (f.undead && Math.random() < 0.4) g.audio.growl(true);
  }

  bossBar(f) { this.boss = f; }

  update(dt) {
    const g = this.game, P = g.player, D = g.dungeons.current;
    if (!D) return;
    const vis = g.stealth.visibility();
    for (const f of this.list) {
      if (f.dead) { this.render(f, dt); continue; }
      const dx = P.pos.x - f.x, dz = P.pos.z - f.z, d = Math.hypot(dx, dz);
      // noticing you
      if (f.state === 'idle') {
        const fx = Math.sin(f.face), fz = Math.cos(f.face);
        const front = (dx * fx + dz * fz) / (d || 1) > 0.3 || f.undead || f.bodyKind !== 'human';
        const sees = (d < f.sight * vis && front) || d < 2.6 * vis || (f.boss && g.dungeons.roomOf(P.pos.x, P.pos.z) === f.room && d < 22);
        f.aware = Math.max(0, Math.min(1.2, f.aware + (sees ? dt * (1.6 - d / 20) * 1.5 : -dt * 0.4)));
        if (f.aware >= 1 || f.hurt) this.alarm(f);
        else if (f.bodyKind === 'human' && f.pose === 'stand' && Math.random() < dt * 0.1) f.face += (Math.random() - 0.5) * 1.5;
      }
      if (f.state === 'attack') {
        if (g.dying) { f.state = 'idle'; f.aware = 0; }
        else if (g.combat.staggered(f, dt)) { /* reeling */ }
        else if (f.hold) { f.windup = 0; f.face = Math.atan2(dx, dz); }
        else {
          const reach = f.job === 'troll' ? 2.6 : f.boss && f.bodyKind === 'spider' ? 2.4 : f.bodyKind === 'human' ? 1.7 : 1.6;
          if (d > reach - 0.1 && f.windup <= 0) this.chase(f, dt, D);
          else {
            f.moving = false;
            f.face = Math.atan2(dx, dz);
            f.atkT -= dt;
            if (f.windup > 0) {
              f.windup -= dt;
              if (f.windup <= 0) {
                if (d < reach + 0.5) P.hurt(f.dmg, f.name, f);
                f.atkT = (f.boss ? 1.0 : 1.2) + Math.random() * 0.6;
              }
            } else if (f.atkT <= 0) f.windup = f.windupT;
          }
          // the Hollow King calls his dead back up
          if (f.summons && f.hp < f.maxHp * (f.summons === 2 ? 0.66 : 0.33)) {
            f.summons--;
            g.ui.toast('The Hollow King raises his hand. The dead stand up.');
            for (let k = 0; k < 2; k++) {
              const a = Math.random() * 6.28;
              const s = this.spawn({ id: `${f.id}s${f.summons}${k}`, kind: 'skeleton', x: f.x + Math.cos(a) * 3, z: f.z + Math.sin(a) * 3, y: f.y, room: f.room, dungeon: f.dungeon });
              s.summoned = true; this.wake(s);
            }
          }
        }
      }
      this.render(f, dt);
    }
    if (this.boss && (this.boss.dead || !this.list.includes(this.boss))) this.boss = null;
  }

  // follow the halls toward the player: room to room, then straight at them
  chase(f, dt, D) {
    const g = this.game, P = g.player.pos;
    const here = D.nodeAt(f.x, f.z), there = D.nodeAt(P.x, P.z);
    let tx = P.x, tz = P.z;
    if (here >= 0 && there >= 0 && here !== there) { const nx = D.hop(here, there); if (nx >= 0) { tx = D.nodes[nx].x; tz = D.nodes[nx].z; } }
    const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz) || 1;
    const m = Math.min(d, f.speed * dt);
    f.x += dx / d * m; f.z += dz / d * m;
    const tmp = { x: f.x, z: f.z };
    g.collision.resolve(tmp, 0.35 * Math.min(1.6, f.scale || 1), f.y + 0.2, f.y + 1.6, f.y + 0.45);
    f.x = tmp.x; f.z = tmp.z;
    f.face = Math.atan2(dx, dz);
    f.moving = true; f.run = true;
  }

  render(f, dt) {
    const g = this.game;
    if (f.body) {
      if (f.dead) f.down = 999;
      else if (f.state === 'attack') f.pose = f.moving ? 'walk' : 'fight';
      g.people.pose(f, dt);
      return;
    }
    if (!f.grp) return;
    f.grp.position.set(f.x, f.y, f.z);
    f.grp.rotation.set(0, f.face + (f.bodyKind === 'spider' ? Math.PI : 0), f.dead ? Math.PI * 0.9 : 0);
    if (f.dead) { f.grp.position.y = f.y + (f.bodyKind === 'spider' ? 0.5 : 0.25) * (f.scale || 1); return; }
    f.phase = (f.phase || 0) + dt * (f.moving ? 14 : f.windup > 0 ? 8 : 1.5);
    f.legs?.forEach((l, i) => {
      if (f.bodyKind === 'spider') l.rotation.z = Math.sin(f.phase + i * 1.3) * 0.25;
      else l.rotation.x = Math.sin(f.phase + (i % 2) * Math.PI) * 0.6;
    });
    if (f.mesh) f.mesh.rotation.x = f.windup > 0 ? -0.25 : f.staggerT > 0 ? 0.3 : 0;
    f.moving = false;
  }

  hit(f, dmg) {
    const g = this.game;
    if (f.dead) return;
    const mult = g.stealth.sneakMult(f);
    if (mult > 1) { g.ui.toast(`Sneak attack! ×${mult.toFixed(1)}`); g.skills.add('stealth', 8); }
    f.hp -= dmg * mult;
    f.hurt = true;
    g.audio.hit();
    if (f.state !== 'attack') this.alarm(f);
    g.skills.add('combat', 3);
    if (f.hp > 0) return;
    f.dead = true; f.state = 'dead'; f.moving = false;
    if (f.kind === 'bandit' && f.body) g.people.say(f, pick(['Argh...', 'Curse you...']));
    const y = f.y + 0.8;
    for (const [it, p] of f.def.loot || []) if (Math.random() < p) g.props.pop(it, f.x, y, f.z, 1.2);
    for (const it of f.drops) g.props.pop(it, f.x, y, f.z, 1.0);
    if (f.boss) { g.props.pop('coin_pouch', f.x, y, f.z, 1); g.props.pop('coin_pouch', f.x, y, f.z, 1); }
    g.skills.add('combat', f.boss ? 120 : 20);
    g.stats.foes = (g.stats.foes || 0) + 1;
    g.quests.event('kill', { kind: f.kind });
    if (f.boss) g.quests.event('boss', { job: f.job, dungeon: f.dungeon });
    g.dungeons.onFoeDead(f);
  }

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    for (const f of this.list) {
      if (f.dead && !f.body) continue;
      const sc = f.scale || 1;
      const cy = f.y + (f.dead ? 0.25 : f.bodyKind === 'human' ? (f.pose === 'sitGround' || f.pose === 'cower' ? 0.75 : 1.2) * sc : 0.5 * sc);
      const r = (f.bodyKind === 'human' ? 0.45 : 0.6) * sc;
      const ox = origin.x - f.x, oy = origin.y - cy, oz = origin.z - f.z;
      const b = ox * dir.x + oy * dir.y + oz * dir.z, c = ox * ox + oy * oy + oz * oz - r * r;
      const disc = b * b - c;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < bt) { bt = t; best = f; }
    }
    return best && !best.dead ? { foe: best, t: bt } : null;
  }
}
