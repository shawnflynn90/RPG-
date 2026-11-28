import './style.css';
import * as THREE from 'three';
import { World } from './world/WorldGen.js';
import { SETTLEMENTS, LOCATION_STYLE, HALF, RANGES } from './world/worldData.js';
import { makeTerrainTextures, makeBuildingTextures, makeFoliageTextures } from './world/Textures.js';
import { loadPhotos, applyTerrainPhotos, applyBuildingPhotos } from './world/PhotoTextures.js';
import { Terrain } from './world/Terrain.js';
import { Sky } from './world/Sky.js';
import { Water, makeHeightTexture } from './world/Water.js';
import { Vegetation } from './world/Vegetation.js';
import { Grass } from './world/Grass.js';
import { Collision } from './world/Collision.js';
import { LightPool } from './world/Lights.js';
import { Structures, makeStructureMaterials } from './structures/Structures.js';
import { Cave } from './structures/Cave.js';
import { Player } from './player/Player.js';
import { Input } from './core/Input.js';
import { Audio } from './audio/Audio.js';
import { UI } from './ui/UI.js';
import { MapScreen, paintMap } from './ui/MapScreen.js';
import { sleep0, clamp, distToSegment } from './core/math.js';
import { HumanoidRenderer } from './npc/Humanoid.js';
import { Population } from './npc/Population.js';
import { Combat } from './npc/Combat.js';
import { Dialogue } from './npc/Dialogue.js';
import { Interiors } from './structures/Interiors.js';
import { Post } from './world/Post.js';

const SAVE_KEY = 'eldmoor-save-v1';
const SETTINGS_KEY = 'eldmoor-settings-v1';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const $ = (s) => document.querySelector(s);

class Game {
  constructor() {
    this.canvas = $('#game');
    this.settings = Object.assign({ quality: 1, fov: 72, sens: 1, invert: false, shadows: true, master: 0.8, music: 0.5, day: 48 }, store.get(SETTINGS_KEY) || {});
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, 1, 0.1, 9000);
    this.clock = new THREE.Clock();
    this.time = { value: 0 };
    this.state = 'loading';
    this.input = new Input(this.canvas);
    this.audio = new Audio();
    this.ui = new UI(this);
    this.cave = null;
    this.autosave = 0;
    this.discoverTimer = 0;
    this.fps = { frames: 0, t: 0, value: 0 };
    addEventListener('resize', () => this.resize());
    this.resize();
    this.input.onLockChange = (locked, failed) => this.onLockChange(locked, failed);
    this.input.showStick = (x, y, dx, dy) => {
      const s = $('#stick');
      if (x === null) { s.style.display = 'none'; return; }
      s.style.display = 'block'; s.style.left = `${x}px`; s.style.top = `${y}px`;
      $('#stick-knob').style.transform = `translate(${dx}px, ${dy}px)`;
    };
    this.bindMenus();
    this.load();
  }

  resize() {
    const q = this.settings.quality;
    const pr = Math.min(devicePixelRatio || 1, [1, 1.25, 2][q]);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    if (this.player) { this.player.vmCamera.aspect = this.camera.aspect; this.player.vmCamera.updateProjectionMatrix(); }
    if (this.post) { this.post.composer?.setPixelRatio(this.renderer.getPixelRatio()); this.post.setSize(innerWidth, innerHeight); }
  }

  async load() {
    const bar = $('#load-bar i'), txt = $('#load-text');
    const progress = (p, t) => { bar.style.width = `${Math.round(p * 100)}%`; if (t) txt.textContent = `${t}…`; };
    try {
      const world = this.world = new World();
      await world.generate((p, t) => progress(p * 0.62, t));
      progress(0.64, 'Painting the land'); await sleep0();
      const photos = await loadPhotos();
      this.tex = applyTerrainPhotos(makeTerrainTextures(), photos);
      this.btex = applyBuildingPhotos(makeBuildingTextures(), photos);
      this.collision = new Collision();
      this.sky = new Sky(this.scene, this.renderer);
      this.sky.dayLengthMinutes = +this.settings.day;
      this.terrain = new Terrain(world, this.tex, this.scene);
      progress(0.7, 'Pouring the waters'); await sleep0();
      this.heightTex = makeHeightTexture(world);
      this.water = new Water(world, this.scene, this.sky, this.heightTex);
      progress(0.73, 'Planting the forests'); await sleep0();
      this.veg = new Vegetation(world, this.scene, this.collision, this.time, { foliage: makeFoliageTextures(), bark: this.btex.bark, barkN: this.btex.barkN, rock: this.tex.rock, rockN: this.tex.rockN });
      this.veg.generate();
      this.grass = new Grass(world, this.scene, this.heightTex, this.terrain.splatTex, this.time);
      progress(0.84, 'Raising towns and towers'); await sleep0();
      this.mats = makeStructureMaterials(this.btex);
      this.structures = new Structures(world, this.collision, this.mats);
      this.structures.buildAll();
      this.scene.add(this.structures.group);
      this.lights = new LightPool(this.scene, 8);
      this.lights.addSources(this.structures.lights);
      this.outdoorGlows = this.lights.addGlows(this.structures.glows, 'glows');
      this.caves = this.structures.caves.map((c, i) => { const cv = new Cave(c.site, i, this.mats, this.tex.rock); cv.index = i; return cv; });
      progress(0.88, 'Waking the townsfolk'); await sleep0();
      const saved = store.get(SAVE_KEY);
      this.population = new Population(world, saved);
      this.population.collision = this.collision;
      this.interiors = new Interiors(world, this.mats);
      this.savedDead = saved?.deadEnemies || [];
      this.combat = new Combat(this);
      this.humans = new HumanoidRenderer(this.scene, 450);
      this.dialogue = new Dialogue(this);
      progress(0.92, 'Drawing the map'); await sleep0();
      this.mapImage = paintMap(world, 1024);
      this.map = new MapScreen(this, $('#map'));
      this.map.setImage(this.mapImage);
      this.player = new Player(this);
      this.post = new Post(this.renderer, this.scene, this.camera);
      this.applySettings();
      const save = store.get(SAVE_KEY);
      this.startPos = this.computeStart();
      this.player.place(this.startPos.x, this.startPos.z, this.startPos.yaw);
      progress(0.96, 'Lighting the lanterns'); await sleep0();
      this.terrain.buildAll(this.player.pos.x, this.player.pos.z);
      this.veg.update(this.player.pos.x, this.player.pos.z, true);
      this.sky.update(0, this.player.pos, this.camera);
      this.player.update(0, this.input, false);
      // warm up shaders
      this.renderer.compile(this.scene, this.camera);
      this.renderer.render(this.scene, this.camera);
      progress(1, 'The realm awaits');
      txt.textContent = 'The realm awaits.';
      $('#loading').classList.add('hidden');
      $('#title-buttons').classList.remove('hidden');
      if (save) $('#btn-continue').classList.remove('hidden');
      this.state = 'title';
      window.__eldmoor = this;
      this.loop();
    } catch (err) {
      console.error(err);
      txt.textContent = `Something went wrong while building the world: ${err.message}`;
    }
  }

  computeStart() {
    const ald = SETTLEMENTS.find((s) => s.id === 'aldenford');
    const road = this.world.roads.find((r) => r.a === 'aldenford' && r.b === 'millbrook');
    const p = road.points.find((q) => Math.hypot(q.x - ald.x, q.z - ald.z) > ald.r + 90) || road.points[20];
    const yaw = Math.atan2(-(ald.x - p.x), -(ald.z - p.z));
    return { x: p.x, z: p.z, yaw };
  }

  // ---------------- menus ----------------
  bindMenus() {
    $('#btn-new').onclick = () => this.startGame(false);
    $('#btn-continue').onclick = () => this.startGame(true);
    $('#btn-title-controls').onclick = () => this.openPanel('controls', 'title');
    document.querySelectorAll('#pause [data-act]').forEach((b) => {
      b.onclick = () => {
        const a = b.dataset.act;
        if (a === 'resume') this.resume();
        if (a === 'map') { $('#pause').classList.add('hidden'); this.openMap(); }
        if (a === 'settings') this.openPanel('settings', 'pause');
        if (a === 'controls') this.openPanel('controls', 'pause');
        if (a === 'save') { this.save(); this.ui.toast('Game saved.'); }
        if (a === 'wait') { this.sky.hour = (this.sky.hour + 1) % 24; this.updatePauseStats(); this.ui.toast(`You wait an hour. It is now ${this.sky.clockString()}.`); }
      };
    });
    document.querySelectorAll('#settings [data-act=back], #controls [data-act=back]').forEach((b) => {
      b.onclick = () => this.closePanel();
    });
    const s = this.settings;
    const bindRange = (id, key, fmt) => {
      const el = $(id); el.value = s[key];
      const lab = fmt ? $(fmt[0]) : null;
      const upd = () => { s[key] = +el.value; if (lab) lab.textContent = fmt[1](s[key]); this.applySettings(); };
      el.oninput = upd; if (lab) lab.textContent = fmt[1](s[key]);
    };
    bindRange('#set-fov', 'fov', ['#fov-val', (v) => `(${v}°)`]);
    bindRange('#set-sens', 'sens', ['#sens-val', (v) => `(${v.toFixed(2)})`]);
    bindRange('#set-master', 'master');
    bindRange('#set-music', 'music');
    const q = $('#set-quality'); q.value = s.quality; q.onchange = () => { s.quality = +q.value; this.applySettings(true); };
    const inv = $('#set-invert'); inv.checked = s.invert; inv.onchange = () => { s.invert = inv.checked; this.applySettings(); };
    const sh = $('#set-shadows'); sh.checked = s.shadows; sh.onchange = () => { s.shadows = sh.checked; this.applySettings(); };
    const dl = $('#set-day'); dl.value = String(s.day); dl.onchange = () => { s.day = +dl.value; this.applySettings(); };
    // touch buttons
    document.querySelectorAll('#touch .tbtn').forEach((b) => {
      const code = b.dataset.key;
      const down = (e) => { e.preventDefault(); b.classList.add('active'); this.input.virtualPress(code, true); if (code === 'KeyM') this.toggleMap(); if (code === 'Escape') this.pause(); };
      const up = (e) => { e.preventDefault(); b.classList.remove('active'); this.input.virtualPress(code, false); };
      b.addEventListener('touchstart', down, { passive: false });
      b.addEventListener('touchend', up, { passive: false });
      b.addEventListener('mousedown', down); b.addEventListener('mouseup', up);
    });
    addEventListener('keydown', (e) => {
      if (this.dialogue?.open) { if (e.code === 'Escape') this.dialogue.close(); return; }
      if (this.state === 'map' && (e.code === 'KeyM' || e.code === 'Escape')) { e.preventDefault(); this.closeMap(); return; }
      if (this.state === 'playing' && e.code === 'KeyM') { this.openMap(); return; }
      if (this.state === 'playing' && e.code === 'Escape' && !this.input.locked) { this.pause(); return; }
      if (this.state === 'paused' && e.code === 'Escape' && !this.panel) { this.resume(); }
    });
  }

  applySettings(qualityChanged = false) {
    const s = this.settings;
    store.set(SETTINGS_KEY, s);
    if (!this.player) return;
    this.player.baseFov = s.fov;
    this.camera.fov = s.fov; this.camera.updateProjectionMatrix();
    this.player.sens = 0.0022 * s.sens;
    this.player.invertY = s.invert;
    this.audio.setVolumes({ master: s.master, music: s.music });
    this.sky.dayLengthMinutes = s.day;
    this.sky.setShadowQuality(s.shadows ? (s.quality === 2 ? 2 : 1) : 0);
    this.renderer.shadowMap.enabled = true;
    const q = s.quality;
    this.terrain.lodBias = [0.7, 1, 1.4][q];
    this.sky.fogFar = [3000, 4200, 5600][q];
    this.sky.fog.far = this.sky.fogFar;
    if (qualityChanged || this._lastQ !== q) {
      this._lastQ = q;
      this.veg.setQuality(q);
      this.grass.setQuality(q);
      this.resize();
      this.post.setQuality(q, innerWidth, innerHeight);
    }
  }

  openPanel(id, from) {
    this.panel = { id, from };
    if (from === 'pause') $('#pause').classList.add('hidden');
    $(`#${id}`).classList.remove('hidden');
  }
  closePanel() {
    if (!this.panel) return;
    $(`#${this.panel.id}`).classList.add('hidden');
    if (this.panel.from === 'pause') $('#pause').classList.remove('hidden');
    this.panel = null;
  }

  startGame(cont) {
    this.audio.start();
    this.audio.setVolumes({ master: this.settings.master, music: this.settings.music });
    const save = cont ? store.get(SAVE_KEY) : null;
    if (save) this.loadSave(save);
    else {
      for (const l of this.world.locations) l.discovered = false;
      this.player.place(this.startPos.x, this.startPos.z, this.startPos.yaw);
      this.sky.hour = 8.5;
      this.player.health = 100; this.player.stamina = 100; this.player.gold = 0; this.bounty = 0;
      for (const n of this.population.npcs) { n.memory = []; n.disposition = 0; }
    }
    $('#title').classList.add('fading');
    setTimeout(() => $('#title').classList.add('hidden'), 1000);
    $('#hud').classList.remove('hidden');
    if (this.input.isTouch) $('#touch').classList.remove('hidden');
    this.state = 'playing';
    this.input.enabled = true;
    this.input.requestLock();
    this.updateLockHint();
    if (!save) {
      setTimeout(() => this.ui.message('Welcome to Eldmoor, traveller.\nThe road ahead leads to Aldenford, the river town — but the realm is yours to wander. Talk to the townsfolk, climb a watchtower, find a cave, or leave the road behind.\nWASD to move · Mouse to look · Shift to sprint · E to talk or interact · Right click to block · M for the map', 12), 1200);
    }
    this.terrain.update(this.player.pos.x, this.player.pos.z, 200);
    this.veg.update(this.player.pos.x, this.player.pos.z, true);
  }

  onLockChange(locked, failed) {
    if (this.state === 'playing' && !locked && !failed && !this.input.dragLook && !this.input.isTouch) this.pause();
    this.updateLockHint();
  }

  updateLockHint() {
    const show = this.state === 'playing' && !this.input.locked && !this.input.isTouch;
    $('#lockhint').classList.toggle('hidden', !show);
    $('#lockhint').textContent = this.input.dragLook ? 'Hold the left mouse button and drag to look around' : 'Click to look around';
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.exitLock();
    this.updatePauseStats();
    $('#pause').classList.remove('hidden');
    this.save();
  }
  resume() {
    $('#pause').classList.add('hidden');
    this.closePanel();
    $('#pause').classList.add('hidden');
    this.state = 'playing';
    this.input.requestLock();
    this.clock.getDelta();
    this.updateLockHint();
  }
  updatePauseStats() {
    const disc = this.world.locations.filter((l) => l.discovered).length;
    $('#pause-stats').innerHTML = `${this.sky.clockString()} · ${this.sky.timeOfDayName()}<br>Places discovered: ${disc} / ${this.world.locations.length}`;
  }

  toggleMap() { if (this.state === 'map') this.closeMap(); else if (this.state === 'playing') this.openMap(); }
  openMap() {
    this.prevState = this.state === 'paused' ? 'paused' : 'playing';
    this.state = 'map';
    this.input.exitLock();
    this.map.show();
  }
  closeMap() {
    this.map.hide();
    if (this.prevState === 'paused') { this.state = 'paused'; $('#pause').classList.remove('hidden'); }
    else { this.state = 'playing'; this.input.requestLock(); this.clock.getDelta(); this.updateLockHint(); }
  }

  // ---------------- save / load ----------------
  save() {
    if (!this.player || this.state === 'title' || this.state === 'loading') return;
    const p = this.cave ? this.caveReturn : this.player.pos;
    store.set(SAVE_KEY, {
      x: p.x, z: p.z, y: this.cave ? undefined : this.player.pos.y, yaw: this.player.yaw, hour: this.sky.hour,
      health: this.player.health, torch: this.player.torchOn, gold: this.player.gold, bounty: this.bounty || 0,
      discovered: this.world.locations.filter((l) => l.discovered).map((l) => l.id),
      dead: [...this.population.dead], deadEnemies: [...this.combat.dead],
      npcs: Object.fromEntries(this.population.npcs.filter((n) => n.memory.length || n.disposition).map((n) => [n.id, { m: n.memory.slice(-10), d: n.disposition }])),
    });
  }
  loadSave(s) {
    const set = new Set(s.discovered || []);
    for (const l of this.world.locations) l.discovered = set.has(l.id);
    this.player.place(s.x, s.z, s.yaw || 0);
    this.sky.hour = s.hour ?? 9;
    this.player.health = s.health ?? 100;
    this.player.torchOn = !!s.torch;
    this.player.gold = s.gold || 0;
    this.bounty = s.bounty || 0;
    for (const n of this.population.npcs) { const m = s.npcs?.[n.id]; if (m) { n.memory = m.m || []; n.disposition = m.d || 0; } }
  }

  spaceKey() {
    if (!this.cave) return 'out';
    return this.cave.isInterior ? 'in:' + this.cave.plot.id : 'cave:' + this.cave.index;
  }

  async yieldToGuards(guard) {
    const s = guard.town;
    if (this.player.gold >= this.bounty) {
      this.player.gold -= this.bounty;
      this.combat.calmGuards();
      this.ui.subtitle(`${guard.name}: Your fine is paid. Keep the peace in ${s.name}, or next time it's the cells.`, 5);
      this.bounty = 0;
      this.save();
      return;
    }
    // jail: a night in the cells, then released in the square
    this.state = 'dead';
    await this.ui.fadeOut(800);
    this.combat.calmGuards();
    this.bounty = 0;
    this.sky.hour = 7.5;
    const spot = this.safeSpot(s.plan.plaza.x + s.plan.plaza.r + 4, s.plan.plaza.z, 2);
    this.player.place(spot.x, spot.z, 0);
    this.player.health = this.player.maxHealth;
    this.state = 'playing';
    await this.ui.fadeIn(900);
    this.ui.message(`You spend the night in the cells beneath ${s.name}. At dawn the guards turn you out into the square.\nYour bounty is cleared.`, 7);
    this.save();
  }

  crime(victim) {
    this.bounty = (this.bounty || 0) + (victim.alive === false ? 400 : 40);
    if (!this.crimeShown || this.time.value - this.crimeShown > 20) { this.ui.toast('Crime witnessed! The guards are coming for you.', 4); this.crimeShown = this.time.value; }
  }

  // ---------------- travel, caves, death ----------------
  safeSpot(x, z, r0 = 0) {
    for (let r = r0; r < 60; r += 3) for (let a = 0; a < Math.PI * 2; a += 0.5) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const p = { x: px, z: pz };
      const y = this.world.height(px, pz);
      if (y < this.world.waterLevel(px, pz) + 0.3) continue;
      this.collision.resolve(p, 0.6, y, y + 1.8, y + 0.5);
      if (Math.hypot(p.x - px, p.z - pz) < 0.01 && this.world.slope(px, pz) < 0.5) return { x: px, z: pz };
      if (r === 0) break;
    }
    return { x, z };
  }

  async fastTravel(loc) {
    if (this.cave) { this.ui.toast('You cannot fast travel from underground.'); return; }
    this.map.hide();
    await this.ui.fadeOut(400);
    const from = this.player.pos;
    const dist = Math.hypot(loc.x - from.x, loc.z - from.z);
    let tx = loc.x, tz = loc.z;
    if (loc.type === 'cave') { const c = this.structures.caves.find((c2) => c2.site.id === loc.id); if (c) { tx = c.mouth.x - Math.sin(c.mouth.rot) * 4; tz = c.mouth.z - Math.cos(c.mouth.rot) * 4; } }
    const spot = this.safeSpot(tx, tz, loc.r > 40 ? 8 : 5);
    const yaw = Math.atan2(-(loc.x - spot.x), -(loc.z - spot.z));
    this.player.place(spot.x, spot.z, Number.isFinite(yaw) ? yaw : 0);
    const hours = dist / 1400;
    this.sky.hour = (this.sky.hour + hours) % 24;
    this.terrain.update(spot.x, spot.z, 200);
    this.veg.update(spot.x, spot.z, true);
    this.state = 'playing';
    this.input.requestLock();
    this.clock.getDelta();
    await this.ui.fadeIn(700);
    this.ui.toast(`You travel for ${Math.max(1, Math.round(hours))} hour${Math.round(hours) > 1 ? 's' : ''} and arrive at ${loc.name}.`, 4);
    this.save();
  }

  setOutdoorVisible(v) {
    for (const o of [this.terrain.group, this.veg.group, this.grass.mesh, this.water.group, this.structures.group, this.sky.dome, this.outdoorGlows?.pts]) if (o) o.visible = v;
  }

  async enterCave(caveSite) {
    const cave = this.caves.find((c) => c.site === caveSite);
    if (!cave) return;
    await this.ui.fadeOut(450);
    if (!cave.built) {
      cave.build();
      this.scene.add(cave.group);
      this.lights.addSources(cave.lights);
      cave.glowSet = this.lights.addGlows(cave.glows, 'caveglow', true);
    }
    this.combat.spawnCave(cave, cave.index);
    this.caveReturn = { x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.yaw + Math.PI };
    this.cave = cave;
    cave.group.visible = true;
    if (cave.glowSet) cave.glowSet.pts.visible = true;
    this.setOutdoorVisible(false);
    this.sky.inside = true;
    const sp = cave.spawn;
    this.player.place(sp.x, sp.z, 0, sp.y);
    this.player.torchOn = true;
    this.audio.env.cave = 1;
    await this.ui.fadeIn(600);
    this.ui.discover({ type: 'cave', name: cave.name });
  }

  doorLocked(plot, kind) {
    const h = this.sky.hour;
    if (kind === 'tavern' || kind === 'chapel' || kind === 'castle' || kind === 'hall') return kind === 'castle' && (h >= 23 || h < 6);
    if (['shop', 'store', 'bakery', 'guild'].includes(kind)) return h >= 21 || h < 7;
    return h >= 22 || h < 6;
  }

  async enterInterior(it) {
    const plot = it.plot;
    if (this.doorLocked(plot, it.roomKind)) { this.ui.toast('The door is locked for the night.', 2.5); this.audio.tone(140, 0.12, 0.08, 'square'); return; }
    const room = this.interiors.room(plot, it.roomKind);
    await this.ui.fadeOut(300);
    if (!room.built) {
      room.build();
      this.scene.add(room.group);
      this.lights.addSources(room.lights);
      room.glowSet = this.lights.addGlows(room.glows, 'roomglow', true);
    }
    this.caveReturn = { x: plot.door.out.x, z: plot.door.out.z, yaw: (plot.rot ?? 0) + Math.PI };
    this.cave = room;
    room.group.visible = true;
    if (room.glowSet) room.glowSet.pts.visible = true;
    this.setOutdoorVisible(false);
    this.sky.inside = true;
    const sp = room.spawn;
    this.player.place(sp.x, sp.z, 0, sp.y);
    this.audio.env.cave = 0.4;
    this.audio.tone(90, 0.25, 0.1, 'triangle');
    await this.ui.fadeIn(400);
    this.ui.enterRegion(room.name);
  }

  async exitCave() {
    const cave = this.cave;
    if (!cave) return;
    await this.ui.fadeOut(450);
    cave.group.visible = false;
    if (cave.glowSet) cave.glowSet.pts.visible = false;
    this.cave = null;
    this.setOutdoorVisible(true);
    this.sky.inside = false;
    const r = this.caveReturn;
    this.player.place(r.x, r.z, r.yaw);
    this.audio.env.cave = 0;
    await this.ui.fadeIn(600);
  }

  async onDeath() {
    if (this.dying) return;
    this.dying = true;
    this.state = 'dead';
    this.ui.message('You have fallen…\nYou wake by the roadside, bruised but alive.', 5);
    await this.ui.fadeOut(1500);
    if (this.cave) { this.cave.group.visible = false; if (this.cave.glowSet) this.cave.glowSet.pts.visible = false; this.cave = null; this.setOutdoorVisible(true); this.sky.inside = false; this.audio.env.cave = 0; }
    this.combat.calmGuards();
    this.bounty = 0;
    this.player.gold = Math.floor(this.player.gold * 0.8);
    const known = this.world.locations.filter((l) => l.discovered && ['town', 'village', 'hamlet', 'port', 'castle'].includes(l.type));
    let target = null, bd = Infinity;
    for (const l of known) { const d = Math.hypot(l.x - this.player.pos.x, l.z - this.player.pos.z); if (d < bd) { bd = d; target = l; } }
    const spot = target ? this.safeSpot(target.x, target.z, 8) : this.startPos;
    this.player.place(spot.x, spot.z, this.player.yaw);
    this.player.health = this.player.maxHealth; this.player.stamina = this.player.maxStamina;
    this.sky.hour = (this.sky.hour + 6) % 24;
    this.state = 'playing';
    await this.ui.fadeIn(1200);
    this.dying = false;
  }

  // ---------------- interaction ----------------
  findInteract() {
    const p = this.player.pos;
    const list = this.cave ? [...this.cave.interact] : [...this.structures.interact];
    if (!this.cave) for (const d of this.interiors.doors) if (Math.abs(d.x - p.x) < 4 && Math.abs(d.z - p.z) < 4) list.push(d);
    // people you can talk to
    const space = this.spaceKey();
    const people = space === 'out' ? this.population.nearbyOutdoor(p.x, p.z, 3) : space.startsWith('in:') ? this.population.inside(space.slice(3)) : [];
    for (const n of people) {
      if (n.alive && n.hostile && n.job === 'guard' && this.bounty > 0) {
        const can = this.player.gold >= this.bounty;
        list.push({ x: n.x, z: n.z, y: p.y + 1, r: 3.2, kind: 'yield', npc: n, prompt: can ? `Yield: pay your ${this.bounty} gold bounty` : `Yield: go to jail (bounty ${this.bounty})`, priority: 2 });
        continue;
      }
      if (!n.alive || n.hostile || n.fleeing > 0) continue;
      const x = space === 'out' ? n.x : n.ix, z = space === 'out' ? n.z : n.iz;
      if (x === undefined) continue;
      list.push({ x, z, y: p.y + 1, r: 2.8, kind: 'talk', npc: n, prompt: `Talk to ${n.name}`, priority: 1 });
    }
    let best = null, bd = Infinity;
    const cam = this.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    for (const it of list) {
      const dx = it.x - p.x, dz = it.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > it.r || Math.abs(it.y - p.y) > 4) continue;
      const facing = d < 1.2 ? 1 : (dx * fwd.x + dz * fwd.z) / (d * Math.hypot(fwd.x, fwd.z) + 1e-6);
      if (facing < 0.2) continue;
      const score = d - (it.priority || 0) * 0.8;
      if (score < bd) { bd = score; best = it; }
    }
    return best;
  }

  interact(it) {
    switch (it.kind) {
      case 'read': this.ui.message(it.text); break;
      case 'rest':
        this.player.health = this.player.maxHealth; this.player.stamina = this.player.maxStamina;
        this.ui.message(it.text, 5); this.audio.chime(); break;
      case 'cave': this.enterCave(it.cave); break;
      case 'exitcave': this.exitCave(); break;
      case 'enter': this.enterInterior(it); break;
      case 'talk': this.dialogue.start(it.npc); break;
      case 'yield': this.yieldToGuards(it.npc); break;
    }
  }

  // ---------------- per-frame ----------------
  regionName(x, z) {
    const s = this.world.settlementAt(x, z);
    if (s) return s.name;
    const near = this.world.locations.find((l) => l.discovered && l.type !== 'lake' && Math.hypot(l.x - x, l.z - z) < 60);
    if (near) return near.name;
    if (Math.hypot(x - this.world.lake.x, z - this.world.lake.z) < this.world.lake.r + 150) return 'Shores of Mirrormere';
    if (this.world.riverDist(x, z) < 40) return 'Banks of the Aldwater';
    let best = null, bv = 0;
    for (const r of RANGES) {
      let m = 0;
      if (r.kind === 'band') m = r.axis === 'z' ? clamp((r.from - z) / (r.from - r.to), 0, 1) : clamp((r.from - x) / (r.from - r.to), 0, 1);
      else if (r.kind === 'blob') m = 1 - clamp(Math.hypot(x - r.x, z - r.z) / r.r, 0, 1);
      else if (r.kind === 'chain') { for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b2 = r.pts[i + 1]; m = Math.max(m, 1 - clamp(distToSegment(x, z, a.x, a.z, b2.x, b2.z)[0] / ((a.r + b2.r) / 2), 0, 1)); } }
      else m = 1 - clamp(distToSegment(x, z, r.ax, r.az, r.bx, r.bz)[0] / r.r, 0, 1);
      if (m > bv) { bv = m; best = r.name; }
    }
    if (bv > 0.35) return best;
    if (this.world.height(x, z) < 4) return 'The Southern Shore';
    if (this.world.splatAt(x, z, 3) > 0.6) return x > 1000 ? 'The Old Wood' : 'The Wildwood';
    return 'The Heartlands';
  }

  // gather everyone visible in the player's current space and hand them to the instanced renderer
  drawPeople(dt) {
    const h = this.humans, p = this.player.pos, space = this.spaceKey();
    h.begin();
    const R = [90, 130, 170][this.settings.quality];
    const push = (n, x, y, z, yaw, anim) => h.push({
      x, y, z, yaw, female: n.female, look: n.look, anim, phase: n.phase, prog: n.prog, flash: n.flash,
      h: n.h, w: n.w, item: n.item, itemKind: n.itemKind, beard: n.beard, hunch: n.hunch, side: n.side,
    });
    if (space === 'out') {
      for (const n of this.population.npcs) {
        if (n.space !== 'out' || Math.abs(n.x - p.x) > R || Math.abs(n.z - p.z) > R) continue;
        if (Math.hypot(n.x - p.x, n.z - p.z) > R) continue;
        const anim = n.talking ? 8 : n.combat && n.alive ? n.anim : n.anim;
        if (n.talking) { n.phase += dt; n.yaw += Math.atan2(Math.sin(Math.atan2(p.x - n.x, p.z - n.z) - n.yaw), Math.cos(Math.atan2(p.x - n.x, p.z - n.z) - n.yaw)) * Math.min(1, dt * 4); }
        push(n, n.x, this.world.height(n.x, n.z), n.z, n.yaw, anim);
      }
    }
    if (space.startsWith('in:')) {
      const room = this.cave;
      const inside = this.population.inside(room.plot.id);
      this.occTimer = (this.occTimer || 0) - dt;
      if (this.occTimer <= 0 || inside.length !== this.lastOcc) { room.placeOccupants(inside); this.occTimer = 1; this.lastOcc = inside.length; }
      for (const n of inside) {
        if (n.ix === undefined) continue;
        n.phase += dt;
        let yaw = n.iyaw, anim = n.ianim;
        if (n.talking) { anim = 8; yaw = Math.atan2(p.x - n.ix, p.z - n.iz); }
        push(n, n.ix, n.iy, n.iz, yaw, anim);
      }
    }
    for (const e of this.combat.enemies) {
      if (e.space !== space || Math.abs(e.x - p.x) > R || Math.abs(e.z - p.z) > R) continue;
      push(e, e.x, this.combat.groundY(e), e.z, e.yaw, e.anim);
    }
    h.end();
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    let dt = Math.min(this.clock.getDelta(), 0.05);
    const g = this;
    this.time.value += dt;
    const playing = this.state === 'playing';
    const p = this.player;
    if (playing || this.state === 'dead') {
      if (this.state === 'dead') this.input.consumeLook();
      else {
        if (this.dialogue.open) { /* conversation in progress */ }
        else if (this.ui.messageOpen && this.input.hit('KeyE')) this.ui.closeMessage();
        else if (this.input.hit('KeyE')) { const it = this.findInteract(); if (it) this.interact(it); }
        if (this.input.hit('Escape') && this.input.isTouch) this.pause();
      }
      if (!this.dialogue.open) p.update(dt, this.input, this.input.locked || this.input.dragLook || this.input.isTouch);
      else this.input.consumeLook();
    } else if (this.state === 'title') {
      // slow cinematic pan on the title screen
      p.yaw += dt * 0.03;
      p.pitch = 0.05;
      this.camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
      this.camera.position.set(p.pos.x, p.pos.y + 1.7, p.pos.z);
    }
    if (this.state !== 'paused' && this.state !== 'map') {
      this.sky.update(this.state === 'title' ? dt * 0.3 : dt, p.pos, this.camera);
    }
    if (this.sky.inside && this.cave?.isInterior) {
      const day = 1 - this.sky.uniforms.uNight.value;
      this.sky.sun.intensity = 0; this.sky.hemi.intensity = 0.18 + day * 0.5;
      this.sky.hemi.color.setRGB(1.0, 0.92, 0.8); this.sky.hemi.groundColor.setRGB(0.3, 0.22, 0.15);
      this.scene.fog.color.setRGB(0.05, 0.04, 0.03); this.scene.fog.near = 30; this.scene.fog.far = 120;
      this.mats.pane.color.copy(this.sky.uniforms.uHorizon.value).multiplyScalar(0.4 + day * 1.2);
      this.scene.environmentIntensity = 0.1 + day * 0.25;
    } else if (this.sky.inside) {
      this.sky.sun.intensity = 0; this.sky.hemi.intensity = 0.22;
      this.sky.hemi.color.setRGB(0.5, 0.55, 0.7); this.sky.hemi.groundColor.setRGB(0.1, 0.08, 0.06);
      this.scene.fog.color.setRGB(0, 0, 0); this.scene.fog.near = 4; this.scene.fog.far = 70;
    } else { this.scene.fog.near = 260; this.scene.fog.far = this.sky.fogFar; }
    const cam = this.camera.position;
    if (!this.cave) {
      this.terrain.update(cam.x, cam.z, 2);
      this.veg.update(cam.x, cam.z);
      this.grass.update(cam);
      this.water.update(dt);
    }
    const night = this.sky.uniforms.uNight.value;
    this.structures.update(dt, this.time.value, cam.x, cam.z, night);
    if (playing || this.state === 'dead') {
      this.population.update(dt, this.sky.hour, p.pos, this.spaceKey());
      if (!this.dialogue.open) this.combat.update(dt, this.spaceKey());
    }
    this.drawPeople(dt);
    this.lights.update(dt, cam, night, this.time.value, !!this.cave);
    if (playing) {
      // discoveries & HUD
      this.discoverTimer -= dt;
      if (this.discoverTimer <= 0 && !this.cave) {
        this.discoverTimer = 0.4;
        for (const l of this.world.locations) {
          if (l.discovered) continue;
          const R = LOCATION_STYLE[l.type].discoverR;
          if (Math.hypot(l.x - p.pos.x, l.z - p.pos.z) < R) {
            l.discovered = true;
            this.ui.discover(l);
            this.audio.chime();
            this.save();
            break;
          }
        }
        const region = this.regionName(p.pos.x, p.pos.z);
        if (region !== this.lastRegion) { this.lastRegion = region; }
        this.ui.setPlace(region);
        // audio environment
        const w = this.world;
        const rd = w.riverDist(p.pos.x, p.pos.z);
        const seaNear = w.height(p.pos.x, p.pos.z + 60) < 0 || w.height(p.pos.x + 60, p.pos.z) < 0 || p.pos.y < 6;
        this.audio.env.water = Math.max(rd < 80 ? 1 - rd / 80 : 0, seaNear ? 0.8 : 0);
        this.audio.env.forest = w.splatAt(p.pos.x, p.pos.z, 3);
        this.audio.env.altitude = clamp((p.pos.y - 120) / 500, 0, 1);
        this.audio.env.day = 1 - night;
      }
      if (this.cave) this.ui.setPlace(this.cave.name);
      const foe = this.combat.target();
      this.ui.setEnemy(foe);
      this.ui.setGold(p.gold, this.bounty);
      // with a price on your head, guards who see you attack
      if (this.bounty > 0 && this.spaceKey() === 'out' && (this.bountyCheck = (this.bountyCheck || 0) - dt) <= 0) {
        this.bountyCheck = 0.5;
        for (const n of this.population.nearbyOutdoor(p.pos.x, p.pos.z, 35)) if (n.job === 'guard' && n.alive && !n.hostile) { n.hostile = true; this.ui.subtitle(`${n.name}: You! Stop right there, criminal!`, 3); }
      }
      // passers-by say a word now and then
      this.barkTimer = (this.barkTimer || 0) - dt;
      if (this.barkTimer <= 0 && !this.dialogue.open) {
        this.barkTimer = 1.5;
        const near = this.spaceKey() === 'out' ? this.population.nearbyOutdoor(p.pos.x, p.pos.z, 4.5) : [];
        const n = near.find((q) => q.alive && !q.hostile && q.fleeing <= 0 && this.time.value - (q.bark || -99) > 90);
        if (n && Math.random() < 0.5) { n.bark = this.time.value; this.ui.subtitle(`${n.name}: ${this.dialogue.bark(n)}`, 3); }
      }
      const it = this.ui.messageOpen || this.dialogue.open ? null : this.findInteract();
      this.ui.setPrompt(it ? (typeof it.prompt === 'function' ? it.prompt() : it.prompt) : null);
      this.ui.updateCompass(-p.yaw, p.pos.x, p.pos.z, this.cave ? [] : this.world.locations);
      this.ui.setBars(p.health, p.maxHealth, p.stamina, p.maxStamina);
      this.autosave += dt;
      if (this.autosave > 30) { this.autosave = 0; this.save(); }
    }
    this.ui.update(dt, this.sky);
    this.audio.update(dt);
    this.input.endFrame();

    // render world then the view model on top
    const r = this.renderer;
    r.clear();
    this.post.update(!!this.cave, this.sky.uniforms.uNight.value);
    this.post.render(dt);
    if (playing && p) {
      r.clearDepth();
      p.vmCamera.aspect = this.camera.aspect;
      p.vmCamera.updateProjectionMatrix();
      r.render(p.vmScene, p.vmCamera);
    }
    this.fps.frames++; this.fps.t += dt;
    if (this.fps.t > 1) { this.fps.value = this.fps.frames / this.fps.t; this.fps.frames = 0; this.fps.t = 0; }
    void g; void HALF;
  }
}

new Game();
