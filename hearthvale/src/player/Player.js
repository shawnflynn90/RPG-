// First-person body: walking, running, sprinting, crouching, jumping, swimming, stairs, a hunger meter,
// and the hands you see (holding a tool, or nothing).
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { HALF, WATER, DEEP } from '../world/World.js';
import { Geo, C } from '../core/Geo.js';
import { ITEMS, toolKind } from '../items/Items.js';

const ITEM_VIEW = {};
for (const [k, d] of Object.entries(ITEMS)) if (d.view) ITEM_VIEW[k] = d.view.ry || 0;

// First-person motions, as offsets from the resting pose of the hand at moments through the swing (0..1).
// The blow lands at 0.55. Each tool moves its own way; swords vary from swing to swing.
const Z = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
const MOTIONS = {
  slashRL: [[0, Z], [0.35, { x: 0.1, y: 0.1, z: 0.02, rx: 0.2, ry: -0.3, rz: -0.6 }], [0.55, { x: -0.22, y: -0.04, z: -0.08, rx: -0.7, ry: 0.5, rz: 1.0 }], [0.75, { x: -0.26, y: -0.08, z: -0.04, rx: -0.6, ry: 0.55, rz: 1.05 }], [1, Z]],
  slashLR: [[0, Z], [0.35, { x: -0.2, y: 0.08, z: 0.02, rx: 0.1, ry: 0.3, rz: 0.8 }], [0.55, { x: 0.1, y: -0.04, z: -0.08, rx: -0.6, ry: -0.4, rz: -1.0 }], [0.75, { x: 0.12, y: -0.08, z: -0.04, rx: -0.5, ry: -0.45, rz: -1.05 }], [1, Z]],
  overhead: [[0, Z], [0.4, { y: 0.14, rx: 0.55, rz: -0.15 }], [0.55, { y: -0.1, z: -0.14, rx: -1.2 }], [0.7, { y: -0.13, z: -0.1, rx: -1.25 }], [1, Z]],
  power: [[0, Z], [0.4, { x: 0.04, y: 0.18, z: 0.04, rx: 0.8, rz: -0.3 }], [0.55, { x: -0.04, y: -0.14, z: -0.24, rx: -1.4, rz: 0.15 }], [0.72, { x: -0.05, y: -0.16, z: -0.2, rx: -1.4, rz: 0.15 }], [1, Z]],
  thrust: [[0, Z], [0.35, { y: -0.04, z: 0.12, rx: -1.3 }], [0.55, { y: -0.02, z: -0.3, rx: -1.5 }], [0.7, { z: -0.28, rx: -1.45 }], [1, Z]],
  chop: [[0, Z], [0.4, { x: 0.06, y: 0.12, rx: 0.45, rz: -0.3 }], [0.55, { x: -0.08, y: -0.1, z: -0.12, rx: -1.1, rz: 0.25 }], [0.72, { x: -0.1, y: -0.12, z: -0.08, rx: -1.15, rz: 0.3 }], [1, Z]],
  tap: [[0, Z], [0.3, { y: 0.08, z: 0.02, rx: 0.6 }], [0.55, { y: -0.06, z: -0.06, rx: -0.8 }], [0.7, { y: -0.05, z: -0.04, rx: -0.7 }], [1, Z]],
  dig: [[0, Z], [0.35, { y: 0.15, z: 0.05, rx: 0.6 }], [0.55, { y: -0.2, z: -0.2, rx: -1.5 }], [0.78, { y: -0.12, z: -0.02, rx: -1.1 }], [1, Z]],
  jab: [[0, Z], [0.3, { z: 0.08, rx: 0.3 }], [0.55, { z: -0.22, rx: -0.9, rz: 0.3 }], [1, Z]],
  punch: [[0, Z], [0.3, { z: 0.1, y: -0.02 }], [0.55, { x: -0.12, y: 0.05, z: -0.32, rx: -0.2 }], [0.7, { x: -0.1, y: 0.04, z: -0.28 }], [1, Z]],
  cast: [[0, Z], [0.4, { y: 0.1, z: 0.05, rx: 1.1 }], [0.6, { z: -0.12, rx: -0.9 }], [1, Z]],
};
function sampleMotion(m, p) {
  let i = 0;
  while (i < m.length - 2 && p > m[i + 1][0]) i++;
  const [p0, a] = m[i], [p1, b] = m[i + 1];
  let t = Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));
  t = t * t * (3 - 2 * t);
  const o = {};
  for (const k of ['x', 'y', 'z', 'rx', 'ry', 'rz']) o[k] = (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * t;
  return o;
}
// where along each tool the right fist holds it (0 = handle end, 1 = working end), and a second hand if any
const GRIP = { sword: 0.13, silver_sword: 0.13, emberblade: 0.13, knife: 0.25, axe: 0.3, mace: 0.2, pickaxe: 0.28, hammer: 0.22, hoe: 0.42, fishing_rod: 0.12, torch: 0.3 };
const TWO_HANDS = { axe: 0.08, pickaxe: 0.08, hoe: 0.15 };
const RATE = { sword: 2.9, silver_sword: 2.9, emberblade: 2.8, knife: 3.6, axe: 2.4, mace: 2.3, pickaxe: 2.3, hammer: 3.6, hoe: 2.4, torch: 3.2 };

const RADIUS = 0.32;
const EYE = 1.65, EYE_CROUCH = 1.05;
const GRAVITY = 21;
const STEP = 0.55;

export class Player {
  constructor(game) {
    this.game = game;
    this.camera = game.camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.onGround = false;
    this.crouch = false; this.eye = EYE;
    this.health = 100; this.maxHealth = 100; this.stamina = 100; this.hunger = 80;
    this.blocking = false;
    this.swimming = false;
    this.bobPhase = 0; this.bobAmt = 0; this.lastStepPhase = 0;
    this.sens = 0.0022;
    this.invertY = false;
    this.exhausted = false;
    this.swing = 0;
    this.baseFov = 72;
    this.sitting = null;
    this.buildViewModel();
  }

  get head() { return this.pos.y + this.eye; }

  place(x, z, yaw = this.yaw, y) {
    const t = this.game.world.height(x, z);
    const s = this.game.collision.groundAt(x, z, RADIUS, (y ?? t) + 0.6);
    this.pos.set(x, y ?? Math.max(t, s), z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw; this.pitch = 0;
    this.sitting = null;
  }

  groundAt(x, z, feetY) {
    const g = this.game;
    const t = feetY < DEEP ? -Infinity : g.world.height(x, z);
    const s = g.collision.groundAt(x, z, RADIUS, feetY + STEP);
    const n = g.nature.standTop(x, z, feetY + STEP);
    const m = Math.max(s, n);
    return m > t ? { h: m, structure: true } : { h: t, structure: false };
  }

  update(dt, input) {
    const g = this.game;
    const [mx, my] = input.consumeLook();
    this.yaw -= mx * this.sens;
    this.pitch -= my * this.sens * (this.invertY ? -1 : 1);
    this.pitch = clamp(this.pitch, -1.5, 1.5);
    const ax = input.axis();
    if (this.riding) { this.ride(dt, input, ax); return; }
    // coming to on the sand: flat on your back, then slowly up
    if (this.lyingT > 0) {
      this.lyingT -= dt;
      this.vel.set(0, 0, 0);
      const k = Math.min(1, Math.max(0, 1 - this.lyingT / 3));
      this.eye = 0.3 + (EYE - 0.3) * k * k;
      this.pitch = 1.15 * (1 - k) - 0.05 * k;
      this.applyCamera(0, false, dt, false);
      this.vitals(dt, false);
      this.updateViewModel(dt, 0, false);
      this.hand.visible = false; this.shieldMesh.visible = false;
      return;
    }

    // sitting on a chair: any movement stands you up
    if (this.sitting) {
      if (Math.abs(ax.x) + Math.abs(ax.y) > 0.3 || input.hit('Space')) { this.pos.copy(this.sitting.stand); this.sitting = null; }
      else {
        this.vel.set(0, 0, 0);
        this.pos.copy(this.sitting.at);
        this.eye = lerp(this.eye, 1.15, 1 - Math.exp(-8 * dt));
        this.applyCamera(0, 0, dt, false);
        this.vitals(dt, false);
        this.updateViewModel(dt, 0, false);
        return;
      }
    }

    // C (or the touch button) toggles sneaking; Ctrl is left alone, since Ctrl+W closes the browser tab
    if (input.hit('KeyC') || input.hit('Crouch')) this.wantCrouch = !this.wantCrouch;
    if (input.hit('ControlLeft') || input.hit('ControlRight')) g.hints?.show('ctrl');
    if (input.hit('Space') && this.wantCrouch && this.onGround) this.wantCrouch = false;
    if (!this.wantCrouch && this.crouch) {
      const ceil = g.collision.ceilingAt(this.pos.x, this.pos.z, RADIUS, this.pos.y);
      if (ceil - this.pos.y > EYE + 0.2) this.crouch = false;
    } else if (this.wantCrouch) this.crouch = true;

    const load = g.carryLoad();
    let sprinting = (input.down('ShiftLeft') || input.down('ShiftRight') || input.down('Sprint')) && ax.y > 0.2 && !this.crouch && !this.exhausted && load < 1;
    // game pace, not real life: a brisk walk and a long, fast run
    let speed = this.crouch ? 2.3 : 5.2;
    if (sprinting) speed = 10.5;
    speed *= g.alchemy.speedMult() * (1 + (g.skills.level('athletics') - 1) * 0.012 + g.perk('speed'));
    if (load >= 1) speed *= 0.55; // over-burdened
    else if (g.held && g.held.def.w > 20) speed *= 0.8;

    const depth = this.pos.y < DEEP ? -1 : WATER - this.pos.y;
    const wasSwimming = this.swimming;
    this.swimming = depth > 1.25;
    if (this.swimming && !wasSwimming && this.vel.y < -3) g.audio.splash();
    if (this.swimming) speed = sprinting ? 3.6 : 2.4;
    if (depth > 0.6 && !this.swimming) speed *= 0.65;
    if (sprinting && (ax.x || ax.y)) {
      this.stamina -= dt * (this.swimming ? 10 : 6.5) * Math.max(0.5, 1 - (g.skills.level('athletics') - 1) * 0.025) * (g.skills.master('athletics') ? 0.67 : 1);
      this.runXp = (this.runXp || 0) + dt * Math.hypot(this.vel.x, this.vel.z);
      if (this.runXp > 40) { this.runXp = 0; g.skills.add('athletics', 2); }
      if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; }
    }
    this.vitals(dt, sprinting);

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const fx = -sin, fz = -cos, rx = cos, rz = -sin;
    let wx = fx * ax.y + rx * ax.x, wz = fz * ax.y + rz * ax.x;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    const accel = this.onGround || this.swimming ? 14 : 2.5;
    const k = 1 - Math.exp(-accel * dt);
    this.vel.x = lerp(this.vel.x, wx * speed, k);
    this.vel.z = lerp(this.vel.z, wz * speed, k);
    // a dodge: a quick hop sideways or back
    const C = g.combat;
    if (C && C.dodgeT > 0 && C.dodgeDir) {
      const [ddx, ddy] = C.dodgeDir;
      this.vel.x = (fx * ddy + rx * ddx) * 9; this.vel.z = (fz * ddy + rz * ddx) * 9;
    }

    // steep mountainsides make you slide
    let steep = false;
    if (this.onGround && !this.groundIsStructure) {
      const sl = g.world.slope(this.pos.x, this.pos.z);
      if (sl > 1.25) {
        steep = true;
        const e = 1;
        const dx = g.world.height(this.pos.x + e, this.pos.z) - g.world.height(this.pos.x - e, this.pos.z);
        const dz = g.world.height(this.pos.x, this.pos.z + e) - g.world.height(this.pos.x, this.pos.z - e);
        const dl = Math.hypot(dx, dz) || 1;
        const ux = -dx / dl, uz = -dz / dl; // downhill
        const into = -(this.vel.x * ux + this.vel.z * uz);
        if (into > 0) { this.vel.x += ux * into; this.vel.z += uz * into; }
        this.vel.x += ux * (sl - 1.25) * 30 * dt; this.vel.z += uz * (sl - 1.25) * 30 * dt;
      }
    }

    if (this.swimming) {
      const target = WATER - 1.35;
      this.vel.y = lerp(this.vel.y, (target - this.pos.y) * 3 + (input.down('Space') || input.down('Jump') ? 2.2 : 0), 1 - Math.exp(-4 * dt));
      this.onGround = false;
    } else {
      if ((input.hit('Space') || input.hit('Jump')) && this.onGround && !steep && this.stamina > 5) {
        this.vel.y = (this.crouch ? 4.5 : 6.6) * (1 + (g.skills.level('athletics') - 1) * 0.008);
        if (Math.random() < 0.3) g.skills.add('athletics', 1);
        this.onGround = false;
        this.stamina -= 5;
      }
      this.vel.y = Math.max(-55, this.vel.y - GRAVITY * dt);
    }

    const prevY = this.pos.y;
    const head = this.pos.y + (this.crouch ? 1.2 : 1.8);
    g.collision.slide(this.pos, this.vel.x * dt, this.vel.z * dt, RADIUS, this.pos.y, head, this.pos.y + STEP);
    g.nature.resolve(this.pos, RADIUS, this.pos.y);
    const B = HALF - 30;
    this.pos.x = clamp(this.pos.x, -B, B); this.pos.z = clamp(this.pos.z, -B, B);
    this.pos.y += this.vel.y * dt;
    // ceilings
    const ceil = g.collision.ceilingAt(this.pos.x, this.pos.z, RADIUS * 0.8, prevY);
    const hh = this.crouch ? 1.25 : 1.85;
    if (this.pos.y + hh > ceil && ceil < Infinity) { this.pos.y = Math.min(this.pos.y, ceil - hh); if (this.vel.y > 0) this.vel.y = 0; }

    const gr = this.groundAt(this.pos.x, this.pos.z, prevY);
    this.groundIsStructure = gr.structure;
    const wasGround = this.onGround;
    if (this.pos.y <= gr.h + 0.02 || (wasGround && this.vel.y <= 0 && this.pos.y - gr.h < 0.6 && !this.swimming)) {
      if (!wasGround && this.vel.y < -15 && !this.swimming) this.hurt((-this.vel.y - 15) * 6, 'a fall');
      else if (!wasGround && this.vel.y < -4) g.audio.footstep(this.surface, 1.3);
      this.pos.y = gr.h;
      if (this.vel.y < 0) this.vel.y = 0;
      this.onGround = true;
    } else this.onGround = false;
    if (this.swimming) this.onGround = false;

    const hs = Math.hypot(this.vel.x, this.vel.z);
    const moving = this.onGround && hs > 0.5;
    this.bobAmt = lerp(this.bobAmt, moving ? Math.min(1, hs / 5) : 0, 1 - Math.exp(-8 * dt));
    if (moving || this.swimming) this.bobPhase += dt * (sprinting ? 2.6 : this.crouch ? 1.2 : 1.85) * Math.PI;
    const stepPhase = Math.floor(this.bobPhase / Math.PI);
    if (moving && stepPhase !== this.lastStepPhase) {
      this.surface = this.pos.y < DEEP ? 'stone' : depth > 0.05 ? 'water' : gr.structure ? 'wood' : ({ road: 'dirt', street: 'stone', plaza: 'stone', sand: 'sand', snow: 'snow', rock: 'stone' }[g.world.groundAt(this.pos.x, this.pos.z)] || 'grass');
      g.audio.footstep(this.surface, this.crouch ? 0.5 : sprinting ? 1.3 : 1);
    }
    this.lastStepPhase = stepPhase;
    this.eye = lerp(this.eye, this.crouch ? EYE_CROUCH : this.swimming ? 1.45 : EYE, 1 - Math.exp(-10 * dt));
    this.applyCamera(hs, sprinting, dt, true);
    this.updateViewModel(dt, hs, sprinting);
  }

  // ---------- on horseback ----------
  mount(h) {
    this.riding = h;
    this.crouch = false; this.wantCrouch = false;
    this.sitting = null;
    h.state = 'idle'; h.speed = 0;
    this.yaw = h.heading + Math.PI;
    this.game.audio.tone(220, 0.2, 0.08, 'triangle');
  }

  dismount() {
    const h = this.riding;
    if (!h) return;
    this.riding = null;
    h.speed = 0; h.state = 'idle'; h.t = 6;
    const rx = Math.cos(h.heading), rz = -Math.sin(h.heading);
    for (const side of [1, -1]) {
      const x = h.x + rx * side * 1.3, z = h.z + rz * side * 1.3;
      const tmp = new THREE.Vector3(x, 0, z);
      if (!this.game.collision.resolve(tmp, 0.3, h.y + 0.2, h.y + 1.8, h.y + 0.5)) { this.place(x, z, this.yaw); return; }
    }
    this.place(h.x - Math.sin(h.heading) * 2, h.z - Math.cos(h.heading) * 2, this.yaw);
  }

  ride(dt, input, ax) {
    const g = this.game, h = this.riding;
    const gallop = input.down('ShiftLeft') || input.down('ShiftRight') || input.down('Sprint');
    const target = ax.y > 0.2 ? (gallop ? 19 * g.alchemy.speedMult() * (1 + (g.skills.level('riding') - 1) * 0.015) * g.horses.speedMult(h) : 8) : ax.y < -0.2 ? -2 : 0;
    this.rideXp = (this.rideXp || 0) + dt * Math.abs(h.speed);
    if (this.rideXp > 60) { this.rideXp = 0; g.skills.add('riding', 2); }
    h.speed += (target - h.speed) * Math.min(1, dt * (Math.abs(target) > Math.abs(h.speed) ? 1.4 : 3));
    // the horse turns toward where you look; A and D rein it round
    this.yaw -= ax.x * 1.7 * dt;
    const want = this.yaw + Math.PI;
    const diff = ((want - h.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const rate = (Math.abs(h.speed) > 7 ? 1.7 : 2.6) * dt;
    h.heading += Math.max(-rate, Math.min(rate, diff));
    if ((input.hit('Space') || input.hit('Jump')) && h.onGround) { h.vy = 6.8; h.onGround = false; }
    if (g.horses.move(h, dt)) h.speed *= 0.6;
    this.pos.set(h.x - Math.sin(h.heading) * 0.2, h.y + 1.05, h.z - Math.cos(h.heading) * 0.2);
    this.vel.set(Math.sin(h.heading) * h.speed, h.vy, Math.cos(h.heading) * h.speed);
    this.onGround = h.onGround;
    this.eye = lerp(this.eye, 1.8, 1 - Math.exp(-6 * dt));
    // hoofbeats
    const sp = Math.abs(h.speed);
    this.bobPhase += dt * (sp > 7 ? 2.6 : 1.8) * Math.PI * Math.min(1, sp / 2);
    this.bobAmt = lerp(this.bobAmt, Math.min(1, sp / 6), 1 - Math.exp(-6 * dt));
    const step = Math.floor(this.bobPhase / Math.PI);
    if (sp > 0.6 && step !== this.lastStepPhase) g.audio.footstep('dirt', 0.9 + Math.min(0.6, sp / 15));
    this.lastStepPhase = step;
    this.vitals(dt, false);
    this.applyCamera(sp, false, dt, true);
    this.updateViewModel(dt, 0, false);
  }

  vitals(dt, sprinting) {
    const g = this.game;
    // an in-game day empties a full belly
    const gameHours = dt * 24 / (g.sky.minutesPerDay * 60);
    this.hunger = Math.max(0, this.hunger - gameHours * (100 / 22) * (sprinting ? 1.6 : 1));
    if (!sprinting) {
      // soaked through with no hat or cloak, you tire; something hot inside you and you don't
      const W = g.weather, soaked = W && W.rain > 0.3 && !g.underground && g.sky.inside < 0.5 && !g.gear?.head && !g.gear?.back;
      const weather = g.warmT > 0 ? 1.2 : soaked ? 0.8 : 1;
      const regen = (this.hunger > 0 ? 12 : 4) * (g.alchemy.on('stamina') ? 2.5 : 1) * (1 + g.perk('stamina')) * weather;
      this.stamina = Math.min(100, this.stamina + dt * (this.onGround || this.sitting ? regen : regen / 2));
      if (this.stamina > 30) this.exhausted = false;
    }
    if (this.hunger <= 0) this.health = Math.max(1, this.health - dt * 0.4);
    else if (this.hunger > 30) this.health = Math.min(this.maxHealth, this.health + dt * (this.game.time - (this.lastHurt || -99) > 8 ? 0.8 : 0.15));
  }

  applyCamera(hs, sprinting, dt, bob) {
    const bobY = bob ? Math.sin(this.bobPhase * 2) * 0.04 * this.bobAmt : 0;
    const bobX = bob ? Math.cos(this.bobPhase) * 0.03 * this.bobAmt : 0;
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const cam = this.camera;
    cam.position.set(this.pos.x + rx * bobX, this.pos.y + this.eye + bobY, this.pos.z + rz * bobX);
    cam.rotation.order = 'YXZ';
    // a jolt when a heavy blow lands
    if (this.kick > 0) { this.kick = Math.max(0, this.kick - dt); cam.position.y += (Math.random() - 0.5) * this.kick * 1.2; }
    cam.rotation.set(this.pitch, this.yaw, 0);
    const fov = this.baseFov + (sprinting && hs > 6 ? 6 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-6 * dt)); cam.updateProjectionMatrix(); }
  }

  // struck by something; a raised sword facing the attacker turns most of the blow
  hurt(n, cause, from) {
    if (this.game.dying) return;
    const g = this.game;
    if (g.combat) { n = g.combat.incoming(n, from); if (n <= 0) return; }
    // armour soaks part of every blow
    const armor = (g.gearStat ? g.gearStat('armor') : 0) + g.alchemy.armorBonus();
    n *= 40 / (40 + armor);
    if (from?.undead) n *= 1 - Math.min(0.5, g.gearStat('ward'));
    if (g.skills.master('combat')) n *= 0.92;
    this.health -= n;
    this.lastHurt = this.game.time;
    this.game.audio.hit();
    this.game.ui.flash();
    if (from) { const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z); this.vel.x += Math.sin(a) * 3; this.vel.z += Math.cos(a) * 3; }
    if (this.health <= 0) this.game.onDeath(cause);
  }

  eat(food) {
    this.hunger = Math.min(100, this.hunger + food);
    this.health = Math.min(this.maxHealth, this.health + food * 0.3);
  }

  sit(at, stand, yaw) {
    this.sitting = { at: at.clone(), stand: stand.clone() };
    this.pos.copy(at);
    if (yaw !== undefined) this.yaw = yaw;
  }

  // ---------- swinging the tool in hand ----------
  // power: a charged, heavy blow. Otherwise swings that follow quickly on each other chain into a combo.
  startSwing(power = false) {
    if (this.swing > 0) return false;
    const g = this.game;
    const chained = g.time - (this.lastSwingEnd ?? -9) < 0.55;
    const combo = power ? 0 : chained ? (this.attack?.combo || 1) % 3 + 1 : 1;
    const t = toolKind(g.tool);
    const blade = t === 'sword' || t === 'silver_sword' || t === 'emberblade';
    const fighting = this.game.combat?.fighting;
    let motion = 'punch';
    if (blade) motion = power ? 'power' : combo === 3 ? 'overhead' : combo === 2 ? 'slashLR' : Math.random() < 0.65 ? 'slashRL' : 'thrust';
    else if (t === 'knife') motion = power ? 'power' : combo === 2 ? 'slashLR' : combo === 3 ? 'slashRL' : 'thrust';
    else if (t === 'axe' || t === 'mace') motion = power ? 'power' : fighting && combo === 1 ? 'slashRL' : fighting && combo === 2 ? 'slashLR' : 'chop';
    else if (t === 'pickaxe') motion = power ? 'power' : 'overhead';
    else if (t === 'hammer') motion = 'tap';
    else if (t === 'hoe') motion = 'dig';
    else if (t === 'torch') motion = 'jab';
    else if (t === 'fishing_rod') motion = 'cast';
    this.attack = { power, combo, motion };
    this.swing = 1;
    this.swingRate = (RATE[t] || 3) * (power ? 0.75 : combo === 3 ? 0.88 : combo === 2 ? 1.12 : 1);
    this.hitDone = false;
    g.audio.swoosh();
    this.stamina = Math.max(0, this.stamina - (power ? 14 : combo === 3 ? 6 : 3));
    if (combo >= 2) g.hints?.show('combo');
    return true;
  }

  // ---------- view model ----------
  buildViewModel() {
    this.viewScene = new THREE.Scene();
    this.viewCam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x554433, 1.4);
    this.viewScene.add(hemi);
    this.viewSun = new THREE.DirectionalLight(0xffffff, 1.4);
    this.viewSun.position.set(0.5, 1, 0.6);
    this.viewScene.add(this.viewSun);
    this.viewHemi = hemi;
    this.hand = new THREE.Group();
    this.viewScene.add(this.hand);
    this.arm = new THREE.Mesh(this.armGeo([0.86, 0.66, 0.52], [0.42, 0.33, 0.24]), this.game.mat);
    this.arm.scale.setScalar(0.85);
    this.hand.add(this.arm);
    this.torchLight = new THREE.PointLight(0xffa860, 0, 16, 1.4);
    this.game.scene.add(this.torchLight);
    const fg = new THREE.ConeGeometry(0.02, 0.06, 6); fg.translate(0, 0.03, 0);
    this.flame = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, opacity: 0.9, depthWrite: false }));
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.035, 6).translate(0, 0.017, 0), new THREE.MeshBasicMaterial({ color: 0xffe080 }));
    this.flame.add(core);
    this.flame.visible = false;
    this.hand.add(this.flame);
    this.shieldMesh = new THREE.Mesh(undefined, this.game.mat);
    this.shieldMesh.visible = false;
    this.viewScene.add(this.shieldMesh);
    this.toolMesh = new THREE.Mesh(undefined, this.game.mat);
    this.toolMesh.visible = false;
    this.hand.add(this.toolMesh);
    this.left = new THREE.Mesh(this.leftGeo([0.86, 0.66, 0.52], [0.42, 0.33, 0.24]), this.game.mat);
    this.left.visible = false;
    this.left.scale.setScalar(0.85);
    this.hand.add(this.left);
    this.foreR = new THREE.Mesh(this.foreGeo([0.42, 0.33, 0.24]), this.game.mat);
    this.foreL = new THREE.Mesh(this.foreGeo([0.42, 0.33, 0.24]), this.game.mat);
    this.foreL.visible = false;
    this.viewScene.add(this.foreR, this.foreL);
    this.toolId = null;
  }

  placeArms() {
    const V = THREE.Vector3;
    this.hand.updateMatrixWorld(true);
    this.foreR.visible = this.hand.visible;
    // the wrist is just behind the fist
    this.reach(this.foreR, this._sR || (this._sR = new V(0.4, -0.78, 0.15)), this.hand.localToWorld((this._w || (this._w = new V())).set(0.005, -0.015, 0.08)));
    this.foreL.visible = this.hand.visible && this.left.visible;
    if (this.foreL.visible) this.reach(this.foreL, this._sL || (this._sL = new V(-0.3, -0.8, 0.15)), this.left.localToWorld(this._w.set(-0.01, -0.015, 0.08)));
  }

  // stretch a forearm from a shoulder (off the bottom of the screen) to a wrist
  reach(fore, shoulder, wrist) {
    fore.position.copy(shoulder);
    fore.lookAt(wrist);
    fore.scale.set(1, 1, shoulder.distanceTo(wrist));
  }

  armGeo(skin, sleeve) {
    const g = new Geo(500);
    g.box(0.1, 0.09, 0.05, { y: -0.015, z: 0.06, color: sleeve.map((c) => c * 0.8) }); // cuff
    g.box(0.085, 0.1, 0.07, { x: 0.012, y: -0.01, z: 0.005, color: skin }); // back of the hand and palm
    // four curled fingers wrapped round the front of the handle
    for (let k = 0; k < 4; k++) {
      const y = 0.035 - k * 0.024, c = skin.map((v) => v * (k % 2 ? 0.94 : 1));
      g.box(0.07, 0.021, 0.026, { x: -0.006, y, z: -0.075, color: c });
      g.box(0.024, 0.021, 0.05, { x: -0.045, y, z: -0.05, color: c });
    }
    g.box(0.026, 0.024, 0.07, { x: 0.035, y: 0.045, z: -0.045, ry: -0.5, color: skin }); // thumb over the top
    return g.build();
  }

  // the other hand, for tools you swing with both
  leftGeo(skin, sleeve) {
    const g = new Geo(501);
    for (let k = 0; k < 4; k++) g.box(0.07, 0.021, 0.026, { x: 0.006, y: 0.035 - k * 0.024, z: -0.075, color: skin });
    g.box(0.085, 0.1, 0.07, { x: -0.012, y: -0.01, z: 0.005, color: skin });
    g.box(0.1, 0.09, 0.05, { x: -0.01, y: -0.015, z: 0.06, color: sleeve.map((c) => c * 0.8) });
    return g.build();
  }

  // a forearm: a sleeve one unit long along +z, stretched from the shoulder to the wrist each frame
  foreGeo(sleeve) {
    const g = new Geo(502);
    g.box(0.1, 0.1, 1, { z: 0.5, color: sleeve });
    g.box(0.11, 0.11, 0.05, { z: 0.97, color: sleeve.map((c) => c * 0.85) });
    return g.build();
  }

  // the arm you see matches your skin and what you wear
  setLook(skin, sleeve) {
    this.arm.geometry.dispose();
    this.arm.geometry = this.armGeo(skin, sleeve);
    this.left.geometry.dispose();
    this.left.geometry = this.leftGeo(skin, sleeve);
    for (const f of [this.foreR, this.foreL]) { f.geometry.dispose(); f.geometry = this.foreGeo(sleeve); }
  }

  setTool(id) {
    if (id === this.toolId) return;
    this.toolId = id;
    if (!id) { this.toolMesh.visible = false; this.left.visible = false; return; }
    this.toolMesh.geometry = this.game.itemModels[id];
    this.toolMesh.visible = true;
    // item models lie along +x with the handle at -x: stand the tool up so the handle runs through the fist,
    // with the head above it pointing forward
    const sc = 0.72;
    const kind = toolKind(id);
    this.toolMesh.rotation.set(0, Math.PI + (ITEM_VIEW[id] ?? ITEM_VIEW[kind] ?? 0), Math.PI / 2);
    this.toolMesh.scale.setScalar(sc);
    const bb = this.toolMesh.geometry.boundingBox;
    const len = bb.max.x - bb.min.x;
    const gx = bb.min.x + len * (GRIP[id] ?? GRIP[kind] ?? 0.25);
    // the handle's own height off the ground in the model is where its axis is
    const hy = Math.min(0.03, (bb.max.y - bb.min.y) / 2);
    this.toolMesh.position.set(-hy * sc, -gx * sc, -0.045);
    this.toolTop = (bb.max.x - gx) * sc;
    const two = TWO_HANDS[id] ?? TWO_HANDS[kind];
    this.left.visible = two !== undefined;
    if (two !== undefined) this.left.position.set(0, -(gx - (bb.min.x + len * two)) * sc, 0);
  }

  updateViewModel(dt, hs, sprinting) {
    const vc = this.viewCam;
    vc.aspect = this.camera.aspect; vc.updateProjectionMatrix();
    const prev = this.swing;
    this.swing = Math.max(0, this.swing - dt * (this.swingRate || 2.8));
    if (prev > 0.45 && this.swing <= 0.45 && !this.hitDone) { this.hitDone = true; this.game.onSwingHit(); }
    if (prev > 0 && this.swing === 0) this.lastSwingEnd = this.game.time;
    const s = this.swing;
    const at = this.attack || {};
    const bob = Math.sin(this.bobPhase * 2) * 0.012 * this.bobAmt;
    const sway = Math.cos(this.bobPhase) * 0.012 * this.bobAmt;
    const show = !this.game.held;
    this.hand.visible = show && !this.sitting;
    // rest: the fist low on the right, tool upright and leaning a little away
    let px = 0.34 + sway, py = -0.36 + bob - (sprinting ? 0.03 : 0), pz = -0.55, rx = -0.15, ry = 0.1, rz = 0;
    if (s > 0) {
      const o = sampleMotion(MOTIONS[at.motion] || MOTIONS.overhead, 1 - s);
      px += o.x; py += o.y; pz += o.z; rx += o.rx; ry += o.ry; rz += o.rz;
    }
    // winding up a power attack: drawn back over the shoulder, trembling a little
    const ch = this.game.combat?.charge || 0;
    if (s === 0 && ch > 0.12) {
      const c = Math.min(1, ch / 0.45), w = MOTIONS.power[1][1];
      px += w.x * c; py += w.y * c; pz += w.z * c; rx += w.rx * c + Math.sin(this.game.time * 40) * 0.02 * c; rz += w.rz * c;
    }
    this.hand.position.set(px, py, pz);
    this.hand.rotation.set(rx, ry, rz);
    this.placeArms();
    // a lit torch
    const torch = toolKind(this.toolId) === 'torch' && this.hand.visible;
    this.flame.visible = torch;
    if (torch) {
      this.flame.position.set(this.toolMesh.position.x, this.toolMesh.position.y + this.toolTop - 0.02, this.toolMesh.position.z);
      this.flame.scale.set(1 + Math.sin(this.game.time * 23) * 0.1, 1 + Math.sin(this.game.time * 19) * 0.25, 1);
    }
    this.torchLight.intensity = torch ? 2.2 + Math.sin(this.game.time * 13) * 0.25 : 0;
    this.torchLight.position.set(this.pos.x, this.pos.y + 1.9, this.pos.z);
    // a shield on the left arm
    const sh = this.game.gear?.shield;
    this.shieldMesh.visible = !!sh && !this.game.held && !this.sitting;
    if (sh) {
      if (this.shieldId !== sh) { this.shieldId = sh; this.shieldMesh.geometry = this.game.itemModels[sh]; }
      if (this.blocking) { this.shieldMesh.position.set(-0.05, -0.2, -0.45); this.shieldMesh.rotation.set(Math.PI / 2, 0, 0); }
      else { this.shieldMesh.position.set(-0.42, -0.42 + bob, -0.55); this.shieldMesh.rotation.set(Math.PI / 2 - 0.2, 0.5, 0); }
    }
    // raising a sword to block
    else if (this.blocking) { this.hand.position.set(0.12, -0.2, -0.5); this.hand.rotation.set(0.1, 0.2, 1.2); this.placeArms(); }
    const night = this.game.sky.night;
    this.viewHemi.intensity = 1.4 - night * 0.9;
    this.viewSun.intensity = 1.4 - night * 1.1;
  }
}
