// First-person character: walking, running, sprinting, crouching, jumping, swimming, sliding on
// steep slopes, climbing stairs, fall damage, head-bob, footsteps, and a sword + torch view model.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { HALF } from '../world/worldData.js';
import { makeGlowTexture } from '../world/Textures.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const RADIUS = 0.35;
const EYE = 1.65, EYE_CROUCH = 1.05;
const GRAVITY = 21;
const STEP = 0.55;

export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.onGround = false;
    this.crouch = false; this.eye = EYE;
    this.health = 100; this.stamina = 100; this.maxHealth = 100; this.maxStamina = 100;
    this.swimming = false;
    this.bobPhase = 0; this.bobAmt = 0; this.lastStepPhase = 0;
    this.roll = 0;
    this.sens = 0.0022;
    this.invertY = false;
    this.torchOn = false;
    this.walkToggle = false;
    this.exhausted = false;
    this.fallStartY = 0;
    this.surface = 'grass';
    this.swing = 0;
    this.gold = 0;
    this.blocking = false;
    this.shake = 0;
    this.camera = game.camera;
    this.buildViewModel();
  }

  place(x, z, yaw = 0, y) {
    const base = this.game.cave ? this.game.cave.floorAt(x, z) : this.game.world.height(x, z);
    const g = this.groundAt(x, z, y ?? base + 0.5);
    this.pos.set(x, y ?? g.h, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw; this.pitch = 0;
    this.fallStartY = this.pos.y;
  }

  // ground under a point: terrain or the top of a structure (stairs, bridges, platforms)
  groundAt(x, z, feetY) {
    const g = this.game;
    if (g.cave) return { h: g.cave.floorAt(x, z), structure: false, cave: true };
    const t = g.world.height(x, z);
    const s = g.collision.groundAt(x, z, RADIUS, feetY + STEP);
    return s > t ? { h: s, structure: true } : { h: t, structure: false };
  }

  update(dt, input, locked) {
    const g = this.game;
    // ---- look ----
    const [mx, my] = input.consumeLook();
    this.yaw -= mx * this.sens;
    this.pitch -= my * this.sens * (this.invertY ? -1 : 1);
    this.pitch = clamp(this.pitch, -1.5, 1.5);

    // ---- intent ----
    const ax = input.axis();
    const wantCrouch = input.down('KeyC') || input.down('ControlLeft');
    if (input.hit('CapsLock') || input.hit('AltLeft')) this.walkToggle = !this.walkToggle;
    if (input.hit('KeyT')) { this.torchOn = !this.torchOn; g.audio.tone(this.torchOn ? 300 : 200, 0.15, 0.06, 'triangle'); }
    // stand up only if there is headroom
    if (!wantCrouch && this.crouch) {
      const ceil = g.cave ? g.cave.ceilAt(this.pos.x, this.pos.z) : g.collision.ceilingAt(this.pos.x, this.pos.z, RADIUS, this.pos.y);
      if (ceil - this.pos.y > EYE + 0.2) this.crouch = false;
    } else if (wantCrouch) this.crouch = true;

    let sprinting = (input.down('ShiftLeft') || input.down('ShiftRight') || input.down('Sprint')) && ax.y > 0.2 && !this.crouch && !this.exhausted;
    let speed = this.crouch ? 1.9 : this.walkToggle ? 2.3 : 4.6;
    if (sprinting) speed = 8.2;

    // ---- water ----
    const waterY = g.cave ? -1e9 : g.world.waterLevel(this.pos.x, this.pos.z);
    const depth = waterY - this.pos.y;
    const wasSwimming = this.swimming;
    this.swimming = depth > 1.25;
    if (this.swimming && !wasSwimming && this.vel.y < -3) g.audio.splash();
    if (this.swimming) { speed = sprinting ? 3.6 : 2.4; }
    if (sprinting && (ax.x || ax.y)) {
      this.stamina -= dt * (this.swimming ? 12 : 16);
      if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; }
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * (this.onGround ? 11 : 6));
      if (this.stamina > 30) this.exhausted = false;
    }
    if (depth > 0.6 && !this.swimming) speed *= 0.65; // wading
    this.health = Math.min(this.maxHealth, this.health + dt * (g.time.value - (g.lastHitTime || -99) > 8 ? 2.5 : 0.3));

    // ---- horizontal velocity ----
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    // forward = -z rotated by yaw
    const fx = -sin, fz = -cos, rx = cos, rz = -sin;
    let wx = fx * ax.y + rx * ax.x, wz = fz * ax.y + rz * ax.x;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    const accel = this.onGround || this.swimming ? 14 : 2.5;
    const tx = wx * speed, tz = wz * speed;
    const k = 1 - Math.exp(-accel * dt);
    this.vel.x = lerp(this.vel.x, tx, k);
    this.vel.z = lerp(this.vel.z, tz, k);

    // ---- steep slopes: slide ----
    let steep = false;
    if (!g.cave && this.onGround && !this.groundIsStructure) {
      const n = g.world.normal(this.pos.x, this.pos.z);
      if (n.y < 0.66) {
        steep = true;
        const dn = Math.hypot(n.x, n.z) || 1;
        const dx = n.x / dn, dz = n.z / dn; // downhill direction
        const into = this.vel.x * -dx + this.vel.z * -dz; // uphill component
        if (into > 0) { this.vel.x += dx * into; this.vel.z += dz * into; }
        const slide = (0.66 - n.y) * 40;
        this.vel.x += dx * slide * dt; this.vel.z += dz * slide * dt;
      }
    }

    // ---- vertical ----
    if (this.swimming) {
      const target = waterY - 1.35;
      this.vel.y = lerp(this.vel.y, (target - this.pos.y) * 3 + (input.down('Space') ? 2.2 : 0), 1 - Math.exp(-4 * dt));
      this.onGround = false;
    } else {
      if ((input.hit('Space') || input.hit('Jump')) && this.onGround && !steep && this.stamina > 5) {
        this.vel.y = this.crouch ? 4.5 : 6.4;
        this.onGround = false;
        this.stamina -= 6;
        this.fallStartY = this.pos.y;
      }
      this.vel.y -= GRAVITY * dt;
      if (this.vel.y < -55) this.vel.y = -55;
    }

    // ---- integrate & collide ----
    const prevY = this.pos.y;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    const head = this.pos.y + (this.crouch ? 1.2 : 1.8);
    if (g.cave) g.cave.resolve(this.pos, RADIUS);
    else g.collision.resolve(this.pos, RADIUS, this.pos.y, head, this.pos.y + STEP);
    const B = HALF - 40;
    if (!g.cave) { this.pos.x = clamp(this.pos.x, -B, B); this.pos.z = clamp(this.pos.z, -B, B); }
    this.pos.y += this.vel.y * dt;

    const gr = this.groundAt(this.pos.x, this.pos.z, prevY);
    this.groundIsStructure = gr.structure;
    const wasGround = this.onGround;
    if (this.pos.y <= gr.h + 0.02 || (wasGround && this.vel.y <= 0 && this.pos.y - gr.h < 0.6 && !this.swimming)) {
      // landing
      if (!wasGround && this.vel.y < -14 && !this.swimming) {
        const dmg = (-this.vel.y - 14) * 7;
        this.hurt(dmg);
        g.audio.footstep(this.surface, 2);
      } else if (!wasGround && this.vel.y < -4) g.audio.footstep(this.surface, 1.4);
      this.pos.y = gr.h;
      if (this.vel.y < 0) this.vel.y = 0;
      this.onGround = true;
    } else this.onGround = false;
    if (this.swimming) this.onGround = false;
    // ceiling (caves, under structures)
    if (g.cave) {
      const c = g.cave.ceilAt(this.pos.x, this.pos.z);
      const hh = this.crouch ? 1.2 : 1.8;
      if (this.pos.y + hh > c) { this.pos.y = Math.max(gr.h, c - hh); if (this.vel.y > 0) this.vel.y = 0; }
    }

    // ---- camera & feel ----
    const targetEye = this.crouch ? EYE_CROUCH : this.swimming ? 1.45 : EYE;
    this.eye = lerp(this.eye, targetEye, 1 - Math.exp(-10 * dt));
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const moving = this.onGround && hs > 0.5;
    this.bobAmt = lerp(this.bobAmt, moving ? Math.min(1, hs / 5) : 0, 1 - Math.exp(-8 * dt));
    if (moving || this.swimming) this.bobPhase += dt * (sprinting ? 2.6 : this.crouch ? 1.2 : hs > 3 ? 1.95 : 1.5) * Math.PI;
    const bobY = Math.sin(this.bobPhase * 2) * 0.045 * this.bobAmt * (sprinting ? 1.6 : 1);
    const bobX = Math.cos(this.bobPhase) * 0.03 * this.bobAmt;
    // footsteps at the bottom of each bob
    const stepPhase = Math.floor(this.bobPhase / Math.PI);
    if (moving && stepPhase !== this.lastStepPhase) { this.surface = this.detectSurface(depth); g.audio.footstep(this.surface, this.crouch ? 0.5 : sprinting ? 1.3 : 1); }
    if (this.swimming && stepPhase !== this.lastStepPhase && hs > 0.5) g.audio.footstep('water', 0.6);
    this.lastStepPhase = stepPhase;
    const strafe = (this.vel.x * rx + this.vel.z * rz) / 8;
    this.roll = lerp(this.roll, -strafe * 0.035, 1 - Math.exp(-6 * dt));
    const cam = this.camera;
    cam.position.set(this.pos.x + rx * bobX, this.pos.y + this.eye + bobY, this.pos.z + rz * bobX);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch, this.yaw, this.roll);
    // FOV kick when sprinting
    const fov = this.baseFov + (sprinting && hs > 6 ? 6 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-6 * dt)); cam.updateProjectionMatrix(); }

    // ---- combat: swing (left click) and block (right click / Q) ----
    this.blocking = (input.rightDown || input.down('KeyQ') || input.down('Block')) && this.stamina > 1 && this.swing <= 0;
    if ((input.clicked || input.hit('Attack')) && this.swing <= 0 && !this.blocking && (locked || input.isTouch) && this.stamina > 3) {
      this.swing = 1; this.swingPower = sprinting ? 1.5 : 1; g.audio.swoosh(); this.stamina = Math.max(0, this.stamina - (sprinting ? 12 : 6));
    }
    const prevSwing = this.swing;
    this.swing = Math.max(0, this.swing - dt * 2.6);
    if (prevSwing > 0.5 && this.swing <= 0.5) g.combat?.playerStrike(this.swingPower || 1);
    if (this.blocking) this.stamina = Math.max(0, this.stamina - dt * 2);
    this.shake = Math.max(0, this.shake - dt * 3);
    if (this.shake > 0) { this.camera.rotation.x += (Math.random() - 0.5) * this.shake * 0.04; this.camera.rotation.y += (Math.random() - 0.5) * this.shake * 0.04; }
    this.updateViewModel(dt, hs, sprinting);
  }

  detectSurface(depth) {
    const g = this.game;
    if (g.cave) return 'stone';
    if (depth > 0.05) return 'water';
    if (this.groundIsStructure) {
      return g.collision.groundAt(this.pos.x, this.pos.z, RADIUS, this.pos.y + 0.1) > -Infinity ? 'wood' : 'stone';
    }
    const w = g.world;
    const x = this.pos.x, z = this.pos.z, y = this.pos.y;
    if (y > w.snowLine(x, z)) return 'snow';
    if (w.splatAt(x, z, 0) > 0.5) return w.splatAt(x, z, 1) > 0.6 ? 'stone' : 'gravel';
    if (y < 3 || w.splatAt(x, z, 1) > 0.5) return y < 3 ? 'sand' : 'dirt';
    if (w.slope(x, z) > 0.5) return 'stone';
    return 'grass';
  }

  // struck by an enemy: a raised guard facing the attacker soaks most of it
  takeHit(dmg, from) {
    const g = this.game;
    if (g.dying) return;
    const ax = from.x - this.pos.x, az = from.z - this.pos.z, l = Math.hypot(ax, az) || 1;
    const facing = ((-Math.sin(this.yaw)) * ax + (-Math.cos(this.yaw)) * az) / l > 0.4;
    if (this.blocking && facing) {
      this.stamina -= dmg * 1.2;
      g.audio.clang?.();
      if (this.stamina > 0) { dmg *= 0.2; } else { this.stamina = 0; this.blocking = false; }
    }
    this.shake = Math.min(1, 0.4 + dmg / 30);
    // knockback
    this.vel.x -= (ax / l) * 3; this.vel.z -= (az / l) * 3;
    this.hurt(dmg);
    g.lastHitTime = g.time.value;
  }

  hurt(dmg) {
    this.health -= dmg;
    this.game.ui.flashDamage(dmg);
    if (this.health <= 0) { this.health = 0; this.game.onDeath(); }
  }

  // ---------------- view model ----------------
  buildViewModel() {
    const vs = this.vmScene = new THREE.Scene();
    vs.environment = new THREE.PMREMGenerator(this.game.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    vs.environmentIntensity = 0.6;
    this.vmCamera = new THREE.PerspectiveCamera(62, 1, 0.01, 10);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
    vs.add(hemi);
    this.vmSun = new THREE.DirectionalLight(0xffffff, 1.5);
    this.vmSun.position.set(1, 2, 1);
    vs.add(this.vmSun);
    this.vmHemi = hemi;
    const steel = new THREE.MeshStandardMaterial({ color: 0xd8dce4, metalness: 1.0, roughness: 0.22 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.8 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08a40, metalness: 0.8, roughness: 0.35 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x4a3424, roughness: 0.75 });
    // sword: beveled, tapering blade with a fuller, curved quillons, wire-wrapped grip, scent-stopper pommel
    const sword = new THREE.Group();
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.024, 0); bladeShape.lineTo(-0.021, 0.62); bladeShape.quadraticCurveTo(-0.016, 0.76, 0, 0.84);
    bladeShape.quadraticCurveTo(0.016, 0.76, 0.021, 0.62); bladeShape.lineTo(0.024, 0); bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.0015, bevelEnabled: true, bevelThickness: 0.0045, bevelSize: 0.012, bevelSegments: 1, curveSegments: 8 });
    bladeGeo.translate(0, 0.1, -0.00075);
    const blade = new THREE.Mesh(bladeGeo, steel);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.5, 0.0075), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.35 }));
    fuller.position.y = 0.37;
    const guardCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.13, 0.035, 0), new THREE.Vector3(-0.06, 0.0, 0), new THREE.Vector3(0.06, 0.0, 0), new THREE.Vector3(0.13, 0.035, 0)]);
    const guard = new THREE.Mesh(new THREE.TubeGeometry(guardCurve, 16, 0.011, 8, false), brass);
    guard.position.y = 0.09;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.03), brass);
    block.position.y = 0.09;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.17, 10, 6), leather);
    const wire = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0025, 4, 12), brass);
    wire.rotation.x = Math.PI / 2; wire.position.y = 0.075;
    const wire2 = wire.clone(); wire2.position.y = -0.075;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), brass);
    pommel.scale.set(1, 1.25, 0.75);
    pommel.position.y = -0.11;
    // gauntleted hand around the grip
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), glove);
    palm.scale.set(1.15, 1.25, 1.05); palm.position.set(0.012, 0, 0.012);
    hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.03, 4, 8), glove);
      f.rotation.z = Math.PI / 2; f.position.set(-0.022, 0.038 - i * 0.024, 0.03);
      hand.add(f);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), glove);
    thumb.rotation.set(0.4, 0, 0.9); thumb.position.set(-0.03, 0.05, -0.01);
    hand.add(thumb);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.12, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.85, side: THREE.DoubleSide }));
    cuff.rotation.x = Math.PI / 2.4; cuff.position.set(0.03, -0.03, 0.09);
    hand.add(cuff);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.45, 8), glove);
    sword.add(blade, fuller, guard, block, grip, wire, wire2, pommel, hand);
    void arm;
    this.sword = sword;
    vs.add(sword);
    // torch
    const torch = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.9 }));
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 1 }));
    wrap.position.y = 0.27;
    const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7a20, opacity: 0.7, ...add }));
    flame.scale.set(1, 1.9, 1);
    flame.position.y = 0.35;
    const flame2 = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a0, opacity: 0.9, ...add }));
    flame2.scale.set(1, 1.7, 1);
    flame2.position.y = 0.33;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: 0xffa050, opacity: 0.55, ...add }));
    halo.scale.set(0.22, 0.22, 1);
    halo.position.y = 0.4;
    const lhand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.09), glove);
    lhand.position.y = -0.05;
    torch.add(stick, wrap, flame, flame2, halo, lhand);
    this.flame = flame; this.flame2 = flame2;
    this.torch = torch;
    vs.add(torch);
    this.vmTorchLight = new THREE.PointLight(0xff9a40, 0, 3, 2);
    vs.add(this.vmTorchLight);
    // world light carried by the player
    this.torchLight = new THREE.PointLight(0xff9440, 0, 22, 1.6);
    this.game.scene.add(this.torchLight);
    this.torchY = -1;
  }

  updateViewModel(dt, speed, sprinting) {
    const t = performance.now() / 1000;
    const bob = this.bobAmt;
    const bx = Math.cos(this.bobPhase) * 0.012 * bob * (sprinting ? 2 : 1);
    const by = Math.abs(Math.sin(this.bobPhase)) * 0.014 * bob * (sprinting ? 2 : 1);
    const idle = Math.sin(t * 1.3) * 0.004;
    // sword: resting at the right, swing arcs across
    const s = this.swing;
    const sw = s > 0 ? Math.sin((1 - s) * Math.PI) : 0;
    const swingPhase = 1 - s;
    void swingPhase;
    this.sword.position.set(0.27 + bx - sw * 0.32, -0.3 + by + idle + sw * 0.12, -0.55 - sw * 0.05);
    this.sword.rotation.set(-0.62 - sw * 0.6, 0.2 + sw * 0.7, -0.32 + sw * 1.7, 'YXZ');
    if (sprinting) { this.sword.rotation.x += 0.5; this.sword.position.y -= 0.05; }
    this.blockT = (this.blockT || 0) + ((this.blocking ? 1 : 0) - (this.blockT || 0)) * Math.min(1, dt * 12);
    if (this.blockT > 0.01) { const k = this.blockT; this.sword.position.x -= 0.2 * k; this.sword.position.y += 0.12 * k; this.sword.rotation.z += 1.35 * k; this.sword.rotation.x += 0.4 * k; }
    // torch raise/lower
    this.torchY = lerp(this.torchY, this.torchOn ? 0 : -0.7, 1 - Math.exp(-8 * dt));
    this.torch.visible = this.torchY > -0.6;
    this.torch.position.set(-0.3 - bx, -0.42 + this.torchY + by + idle, -0.68);
    this.torch.rotation.set(0.15, 0, 0.12);
    const fl = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 11.3);
    this.flame.scale.set(1, 1.9 * fl, 1); this.flame2.scale.set(1, 1.7 * fl, 1);
    this.vmTorchLight.position.set(-0.3, 0.0 + this.torchY, -0.6);
    const on = this.torchOn ? 1 : 0;
    this.vmTorchLight.intensity = on * 0.4 * fl;
    this.torchLight.intensity = on * 22 * fl;
    const cam = this.camera;
    this.torchLight.position.set(cam.position.x, cam.position.y + 0.1, cam.position.z);
    // view model lighting follows the world
    const sky = this.game.sky;
    this.vmSun.color.copy(sky.sun.color);
    this.vmSun.intensity = this.game.cave ? 0.05 : sky.sun.intensity * 0.6;
    this.vmHemi.color.copy(sky.hemi.color);
    this.vmHemi.groundColor.copy(sky.hemi.groundColor);
    this.vmScene.environmentIntensity = this.game.cave ? 0.05 : 0.15 + 0.5 * (1 - sky.uniforms.uNight.value);
    this.vmHemi.intensity = this.game.cave ? 0.08 + (this.torchOn ? 0.5 : 0) : Math.max(0.7, sky.hemi.intensity * 1.3);
    // sun direction in camera space
    const d = sky.lightDir.clone().applyQuaternion(cam.quaternion.clone().invert());
    this.vmSun.position.copy(d);
  }
}
