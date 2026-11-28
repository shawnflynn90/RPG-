// Enemies and melee combat: bandits at the outposts, ghouls in the caves (each cave has a stronger leader),
// and town guards who turn on you if you attack the townsfolk.
import { RNG } from '../core/math.js';
import { ANIM } from './Humanoid.js';

const BANDIT_NAMES = ['Bandit', 'Bandit', 'Bandit Thug', 'Bandit Archer', 'Bandit Outlaw', 'Brigand', 'Cutthroat'];
const CHIEF_TITLES = ['Bandit Chief', 'Bandit Captain', 'Outlaw Warlord'];
const BOSS_NAMES = ['Ghoul Matriarch', 'Cave Troll', 'The Pale Hunger', 'Gravemaw', 'Old Bonechewer', 'The Hollow King'];

export class Combat {
  constructor(game) {
    this.game = game;
    this.enemies = [];
    this.rng = new RNG(99);
    this.dead = new Set(game.savedDead || []);
    for (const site of game.world.sites.filter((s) => s.type === 'camp')) this.spawnCamp(site);
    this.cleared = new Set();
  }

  add(e) {
    e.alive = !this.dead.has(e.id);
    if (!e.alive) { e.health = 0; e.anim = ANIM.dead; }
    e.phase = this.rng.float(0, 10); e.prog = 0; e.flash = 0; e.state = 'idle'; e.cool = 0; e.yaw = this.rng.float(0, 6.28);
    e.home = { x: e.x, z: e.z };
    this.enemies.push(e);
    return e;
  }

  spawnCamp(site) {
    const r = this.rng;
    const n = r.int(5, 8);
    for (let i = 0; i < n; i++) {
      const chief = i === 0;
      const a = r.float(0, Math.PI * 2), d = chief ? 2.5 : r.float(3.5, 11);
      const female = r.chance(0.3);
      this.add({
        id: `${site.id}_b${i}`, group: site.id, groupName: site.name, kind: chief ? 'chief' : 'bandit', name: chief ? r.pick(CHIEF_TITLES) : r.pick(BANDIT_NAMES),
        x: site.x + Math.cos(a) * d, z: site.z + Math.sin(a) * d, space: 'out', female,
        look: { skin: r.pick([0xe8b894, 0xc98f6a, 0xf1c8a8, 0x9a6444]), tunic: r.pick([0x3a2a1a, 0x4a3a2a, 0x2a2a2a, 0x5a1a1a]), pants: r.pick([0x2a2218, 0x3a3020, 0x1a1a1a]), hair: r.pick([0x2a1a10, 0x5a3a20, 0x6a6a6a, 0x1a1410]) },
        h: chief ? 1.1 : r.float(0.95, 1.05), w: chief ? 1.15 : r.float(0.95, 1.1), beard: !female && r.chance(0.6), item: true, itemKind: 0,
        health: chief ? 170 : 70, maxHealth: chief ? 170 : 70, dmg: chief ? 16 : 9, speed: 3.8, range: 1.8, windup: 1.0,
        aggro: 24, gold: chief ? r.int(40, 90) : r.int(5, 25), idleAnim: r.chance(0.4) ? ANIM.sit : ANIM.idle,
      });
    }
  }

  // ghouls are spawned when a cave is first built (its layout is generated then)
  spawnCave(cave, caveIndex) {
    if (cave.enemiesSpawned) return;
    cave.enemiesSpawned = true;
    const r = new RNG(5000 + caveIndex * 17);
    const spots = cave.enemySpots(40);
    const n = Math.min(spots.length, r.int(15, 20));
    for (let i = 0; i < n; i++) {
      const boss = i === 0;
      const p = boss ? cave.deepSpot() : spots[i];
      this.add({
        id: `${cave.site.id}_g${i}`, group: cave.site.id, groupName: cave.name, kind: boss ? 'boss' : 'ghoul', name: boss ? BOSS_NAMES[caveIndex % BOSS_NAMES.length] : r.pick(['Ghoul', 'Ghoul', 'Feral Ghoul', 'Cave Ghoul', 'Ghoul Stalker']),
        x: p.x, z: p.z, space: 'cave:' + caveIndex, female: false,
        look: boss ? { skin: 0x6a7a6a, tunic: 0x3a3a34, pants: 0x2a2a26, hair: 0x1a1a18 } : { skin: r.pick([0xb8c0b0, 0xa8b0a4, 0xc8ccc0, 0x98a094]), tunic: r.pick([0x4a4438, 0x3a362e, 0x5a5044]), pants: 0x2e2a24, hair: r.pick([0x2a2a26, 0x4a4a44, 0xd0d0c8]) },
        h: boss ? 1.9 : r.float(0.9, 1.05), w: boss ? 1.6 : r.float(0.85, 1.0), hunch: boss ? 0.2 : 0.5, beard: false, item: boss, itemKind: 1,
        health: boss ? 520 : 45, maxHealth: boss ? 520 : 45, dmg: boss ? 28 : 7, speed: boss ? 3.0 : 3.4, range: boss ? 2.9 : 1.6, windup: boss ? 1.5 : 0.8,
        aggro: boss ? 22 : 15, gold: boss ? r.int(150, 300) : r.int(1, 8), idleAnim: boss ? ANIM.idle : (r.chance(0.5) ? ANIM.cower : ANIM.idle),
      });
    }
  }

  // ---------- per frame ----------
  update(dt, space) {
    const g = this.game, p = g.player.pos;
    const list = this.activeList(space);
    for (const e of list) {
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 4);
      if (!e.alive) { e.anim = ANIM.dead; continue; }
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
      const aggro = e.aggro * (g.player.crouch ? 0.5 : 1) * (g.sky.isNight && space === 'out' ? 0.7 : 1);
      const fromHome = Math.hypot(e.x - e.home.x, e.z - e.home.z);
      if (e.state === 'idle') {
        e.anim = e.idleAnim; e.phase += dt;
        if (d < aggro && !g.dying) { e.state = 'chase'; this.shout(e); }
      } else if (e.state === 'return') {
        this.moveTo(e, e.home.x, e.home.z, e.job ? 1.4 : e.speed * 0.6, dt);
        e.health = Math.min(e.maxHealth, e.health + dt * 10);
        if (Math.hypot(e.x - e.home.x, e.z - e.home.z) < 1) e.state = 'idle';
        if (d < aggro * 0.6) e.state = 'chase';
      } else if (e.state === 'chase') {
        const leash = e.leash || 70;
        if ((fromHome > leash && space === 'out' && !e.job) || d > (e.job ? 250 : 60) || g.dying) { e.state = 'return'; continue; }
        if (d < e.range) { e.state = 'attack'; e.prog = 0; e.hitDone = false; }
        else if (e.job && d > 18) this.pursue(e, p, dt);
        else this.moveTo(e, p.x, p.z, e.chaseSpeed || e.speed, dt, ANIM.run);
      } else if (e.state === 'attack') {
        e.anim = ANIM.attack;
        e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 6);
        e.prog += dt / e.windup;
        if (!e.hitDone && e.prog > 0.55) {
          e.hitDone = true;
          const facing = Math.cos(Math.atan2(dx, dz) - e.yaw) > 0.5;
          if (d < e.range + 0.6 && facing) g.player.takeHit(e.dmg, e);
        }
        if (e.prog >= 1) { e.state = d < e.range * 1.2 ? 'cool' : 'chase'; e.cool = (e.job ? 0.25 : 0.4) + Math.random() * 0.5; e.prog = 0; }
      } else if (e.state === 'cool') {
        e.anim = ANIM.idle; e.cool -= dt;
        e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 5);
        if (e.cool <= 0) e.state = d < e.range ? 'attack' : 'chase';
        if (e.state === 'attack') { e.prog = 0; e.hitDone = false; }
      }
    }
    // keep the player from walking through anyone
    for (const e of list) {
      if (!e.alive) continue;
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), m = 0.4 * e.w + 0.35;
      if (d < m && d > 1e-4) { p.x = e.x + (dx / d) * m; p.z = e.z + (dz / d) * m; }
    }
  }

  activeList(space) {
    const out = [];
    const p = this.game.player.pos;
    for (const e of this.enemies) if (e.space === space && Math.abs(e.x - p.x) < 150 && Math.abs(e.z - p.z) < 150) out.push(e);
    // hostile guards join the fight outdoors
    if (space === 'out') for (const n of this.game.population.npcs) if (n.hostile && n.alive && n.space === 'out' && Math.abs(n.x - p.x) < 320 && Math.abs(n.z - p.z) < 320) {
      if (!n.combat) Object.assign(n, { state: 'chase', range: 1.9, windup: 0.75, dmg: 14, aggro: 70, cool: 0, prog: 0, home: { x: n.x, z: n.z }, idleAnim: ANIM.idle, combat: true, chaseSpeed: 5.6, leash: 450 });
      out.push(n);
    }
    return out;
  }

  // guards follow the streets towards you instead of running into walls
  pursue(e, p, dt) {
    const pop = this.game.population;
    const t = this.game.time.value;
    if (!e.cpath || t > (e.repath || 0)) { e.cpath = pop.pathBetween(e.town, e.x, e.z, p.x, p.z); e.cpi = 0; e.repath = t + 1.0; }
    while (e.cpi < e.cpath.length - 1 && Math.hypot(e.cpath[e.cpi].x - e.x, e.cpath[e.cpi].z - e.z) < 1.2) e.cpi++;
    const q = e.cpath[e.cpi] || p;
    this.moveTo(e, q.x, q.z, e.chaseSpeed || 5.5, dt, ANIM.run);
  }

  moveTo(e, tx, tz, speed, dt, anim = ANIM.walk) {
    const g = this.game;
    const dx = tx - e.x, dz = tz - e.z, l = Math.hypot(dx, dz);
    if (l < 0.05) return;
    const s = Math.min(l, speed * dt);
    const pos = { x: e.x + (dx / l) * s, z: e.z + (dz / l) * s };
    const y = this.groundY(e);
    if (g.cave && e.space !== 'out') g.cave.resolve(pos, 0.4);
    else g.collision.resolve(pos, 0.4, y, y + 1.8, y + 0.5);
    // stuck against something? sidestep around it
    const moved = Math.hypot(pos.x - e.x, pos.z - e.z);
    e.stuck = moved < s * 0.3 ? (e.stuck || 0) + dt : Math.max(0, (e.stuck || 0) - dt);
    if (e.stuck > 0.25) {
      const side = (e.sideSign ||= Math.random() < 0.5 ? 1 : -1);
      pos.x += (-dz / l) * side * speed * dt; pos.z += (dx / l) * side * speed * dt;
      if (e.stuck > 1.5) { e.sideSign = -side; e.stuck = 0.3; }
    }
    e.x = pos.x; e.z = pos.z;
    e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 8);
    e.anim = anim;
    e.phase += dt * speed * (anim === ANIM.run ? 2.4 : 3.4);
  }

  groundY(e) {
    const g = this.game;
    if (e.space !== 'out' && g.cave && g.cave.floorAt) return g.cave.floorAt(e.x, e.z);
    return g.world.height(e.x, e.z);
  }

  shout(e) {
    const lines = e.kind === 'ghoul' || e.kind === 'boss' ? null : ['You picked the wrong camp!', 'Fresh meat!', 'Get them!', 'Never should have come here!', 'Your coin, now!'];
    if (lines && Math.random() < 0.6) this.game.ui.subtitle(`${e.name}: ${lines[Math.floor(Math.random() * lines.length)]}`, 2.5);
    if (!lines) this.game.audio.growl?.(e.kind === 'boss');
  }

  // the player's sword reaches the strike point of a swing
  playerStrike(power = 1) {
    const g = this.game, p = g.player.pos;
    const fx = -Math.sin(g.player.yaw), fz = -Math.cos(g.player.yaw);
    const space = g.spaceKey();
    const cands = [...this.activeList(space)];
    if (space === 'out') cands.push(...g.population.nearbyOutdoor(p.x, p.z, 4).filter((n) => !n.hostile));
    if (space.startsWith('in:')) cands.push(...g.population.inside(space.slice(3)).map((n) => n));
    let hits = 0;
    const sorted = cands.filter((c) => c.alive).map((c) => {
      const cx = space.startsWith('in:') && c.ix !== undefined ? c.ix : c.x, cz = space.startsWith('in:') && c.iz !== undefined ? c.iz : c.z;
      return { c, d: Math.hypot(cx - p.x, cz - p.z), dot: ((cx - p.x) * fx + (cz - p.z) * fz) / (Math.hypot(cx - p.x, cz - p.z) || 1) };
    }).filter((o) => o.d < 2.7 * (o.c.w || 1) && o.dot > 0.45).sort((a, b) => a.d - b.d);
    for (const { c } of sorted) {
      if (hits >= 2) break;
      hits++;
      const dmg = (16 + Math.random() * 10) * power;
      this.damage(c, dmg);
    }
    if (hits) g.audio.hit?.();
    return hits;
  }

  damage(c, dmg) {
    const g = this.game;
    c.health -= dmg;
    c.flash = 1;
    if (c.kind === 'citizen' || c.job) {
      // attacking townsfolk: they flee, the guards come for you
      g.population.alarm(c.x, c.z, g.player);
      if (!c.hostile && !(c.fleeing > 0)) c.fleeing = 40;
      g.crime(c);
    } else if (c.state === 'idle' || c.state === 'return') c.state = 'chase';
    if (c.health <= 0) this.kill(c);
  }

  kill(c) {
    const g = this.game;
    c.alive = false; c.health = 0; c.state = 'dead'; c.anim = ANIM.dead; c.side = Math.random() < 0.5 ? 1 : -1;
    if (c.job) { g.population.dead.add(c.id); g.ui.subtitle(`${c.name} has been killed.`, 3); return; }
    this.dead.add(c.id);
    if (c.gold) { g.player.gold += c.gold; g.ui.toast(`+${c.gold} gold`, 2); g.audio.coins?.(); }
    // whole group defeated?
    const group = this.enemies.filter((e) => e.group === c.group);
    if (group.every((e) => !e.alive) && !this.cleared.has(c.group)) {
      this.cleared.add(c.group);
      g.ui.discover({ type: c.kind === 'ghoul' || c.kind === 'boss' ? 'cave' : 'camp', name: `${c.groupName} Cleared` });
      g.audio.chime();
    }
    g.save();
  }

  // the enemy (or hostile guard) under the crosshair, for the health bar
  target() {
    const g = this.game, p = g.player.pos;
    const fx = -Math.sin(g.player.yaw), fz = -Math.cos(g.player.yaw);
    let best = null, bd = 30;
    for (const e of this.activeList(g.spaceKey())) {
      if (!e.alive) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.9) { bd = d; best = e; }
    }
    return best;
  }

  calmGuards() {
    for (const n of this.game.population.npcs) if (n.hostile) { n.hostile = false; n.combat = false; n.state = 'idle'; n.goalKey = ''; n.cpath = null; }
  }
}

function turn(a, b, k) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k); }
