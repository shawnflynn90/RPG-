// Hearthvale: a light first-person sandbox life. This file wires the world together and handles what
// you can do with your hands: pick things up, carry, place, throw, stash, chop, mine, dig, build,
// cook, trade and run a business.
import * as THREE from 'three';
import { Input } from './core/Input.js';
import { World, WATER, HALF, SCALE, COMPACT, setScale } from './world/World.js';
import { Terrain } from './world/Terrain.js';
import { Sky } from './world/Sky.js';
import { Nature, NATURE } from './world/Nature.js';
import { Collision } from './world/Collision.js';
import { ITEMS, RECIPES, toolKind, recipesAt, buildItemModels, FIRE_STATIONS, TIMED_STATIONS } from './items/Items.js';
import { Props } from './items/Props.js';
import { Inventory } from './items/Inventory.js';
import { Building, PIECES, BUILD_ORDER } from './build/Building.js';
import { Towns } from './build/Towns.js';
import { Farming, CROPS, SEED_TO_CROP } from './systems/Farming.js';
import { Economy, Business, buyPrice, sellPrice } from './systems/Economy.js';
import { Stations } from './systems/Stations.js';
import { Skills, SKILLS, xpToNext, MAX_LEVEL, MASTERIES, MASTERY_LEVEL } from './systems/Skills.js';
import { Law } from './systems/Law.js';
import { Quests } from './systems/Quests.js';
import { Detail } from './world/Detail.js';
import { Alchemy, REAGENTS, EFFECTS } from './systems/Alchemy.js';
import { Minds } from './npc/Minds.js';
import { Horses, HORSE_PRICE, COATS } from './npc/Horses.js';
import { ROLES } from './systems/Economy.js';
import { Stealth } from './systems/Stealth.js';
import { Bandits } from './npc/Bandits.js';
import { Character, DEFAULT_LOOK } from './ui/Character.js';
import { SKIN, SHIRT } from './npc/People.js';
import { People } from './npc/People.js';
import { Animals } from './npc/Animals.js';
import { Talk } from './npc/Talk.js';
import { Lives } from './npc/Lives.js';
import { Voice } from './npc/Voice.js';
import { Signs } from './build/Signs.js';
import { Weather } from './world/Weather.js';
import { Ambience } from './world/Ambience.js';
import { FX } from './world/FX.js';
import { Crier } from './systems/Crier.js';
import { Civic } from './systems/Civic.js';
import { Cloud } from './core/Cloud.js';
import { Scenes } from './systems/Scenes.js';
import { identityOf } from './build/Identity.js';
import { Player } from './player/Player.js';
import { Audio } from './audio/Audio.js';
import { UI, esc } from './ui/UI.js';
import { Hints } from './ui/Hints.js';
import { Journal } from './ui/Journal.js';
import { Combat, WEAPONS } from './systems/Combat.js';
import { Dungeons } from './world/Dungeons.js';
import { Foes } from './npc/Foes.js';
import { BOOKS, STONES } from './world/Lore.js';
import { Places } from './world/Places.js';
import { Story } from './systems/Story.js';
import { Chatter } from './npc/Chatter.js';
import { Travellers } from './npc/Travellers.js';
import { Crime } from './systems/Crime.js';
import { Crowd } from './systems/Crowd.js';

const SAVE_KEY = 'hearthvale-save-v1';
const SET_KEY = 'hearthvale-settings-v1';
const $ = (s) => document.querySelector(s);
const TOOLS = ['axe', 'pickaxe', 'hammer', 'hoe', 'fishing_rod', 'sword', 'silver_sword', 'mace', 'emberblade', 'knife', 'torch', 'old_axe', 'old_pickaxe', 'rusty_dagger', 'hearth_brand'];
// how hard each tool hits a person or an animal
// how much you can carry: logs are 12 kg apiece, so enough for a proper load of timber
const BASE_CARRY = 120, PACK_CARRY = 200;
// hot things to eat and drink
const WARM = new Set(['herbal_tea', 'mulled_wine', 'spiced_cider', 'stew', 'cabbage_soup', 'onion_soup', 'eel_stew', 'mushroom_soup', 'fish_chowder', 'hunters_stew', 'porridge']);
const DAMAGE = { sword: 18, silver_sword: 20, mace: 17, emberblade: 27, axe: 12, pickaxe: 11, knife: 10, hearth_brand: 9, rusty_dagger: 7, old_axe: 9, old_pickaxe: 8, hammer: 8, hoe: 7, fishing_rod: 3, torch: 6 };
// some blades bite the restless dead
const VS_UNDEAD = { silver_sword: 2, emberblade: 1.8, mace: 1.3, torch: 1.5, hearth_brand: 2.2 };
const GOALS = [
  ['fell', 'Fell a tree with your axe (left click)'],
  ['quest', 'Help someone with a "!" over their head (talk to them)'],
  ['craft:workbench', 'Make a workbench (Tab, then craft by hand)'],
  ['craft:plank', 'Saw planks at the workbench (E on it)'],
  ['build:foundation', 'Lay a foundation (B for building)'],
  ['build:roof', 'Raise walls, a door and a roof'],
  ['cook', 'Cook a meal (campfire, stove or oven)'],
  ['plant', 'Till soil with a hoe and plant seeds'],
  ['sell', 'Sell something to a merchant'],
  ['job', 'Finish a job from a town notice board'],
  ['shop', 'Open your own shop or restaurant (craft a counter)'],
];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

class Game {
  constructor() {
    this.canvas = $('#game');
    this.settings = Object.assign({ quality: matchMedia('(pointer: coarse)').matches ? 0 : 1, sens: 1, volume: 0.8, music: 0.5, day: 24, goals: true }, JSON.parse(store.get(SET_KEY) || '{}'));
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.settings.quality >= 1, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 6000);
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.input = new Input(this.canvas);
    this.audio = new Audio();
    this.ui = new UI(this);
    this.hints = new Hints(this);
    this.journal = new Journal(this);
    this.trackedSet = new Set();
    this.combat = new Combat(this);
    this.time = 0;
    this.gold = 0;
    this.held = null;
    this.holdRot = 0;
    this.tool = null;
    this.buildType = 'foundation';
    this.buildRot = 0;
    this.stats = {};
    this.goals = new Set();
    this.visited = new Set();
    this.playing = false;
    this.paused = false;
    window.__hv = this;
    addEventListener('resize', () => this.resize());
    this.resize();
    this.bindUI();
  }

  resize() {
    const q = this.settings.quality;
    const pr = Math.min(devicePixelRatio || 1, q >= 2 ? 1.75 : q === 1 ? 1.25 : 1) * (q === 0 && (devicePixelRatio || 1) > 1.5 ? 0.85 : 1);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  async load() {
    const step = (t) => { $('#loading').textContent = t; return new Promise((r) => setTimeout(r, 0)); };
    await step('Shaping the valley…');
    // the valley's size belongs to the save: new games are compact, older saves keep the size they were made with
    let sc = COMPACT, layout = null;
    const raw = store.get(SAVE_KEY);
    if (raw) { try { const sv = JSON.parse(raw); sc = sv.scale ?? 1; layout = sv.layout || null; } catch { sc = COMPACT; } }
    setScale(sc);
    this.scale = sc;
    this.world = new World(undefined, layout);
    this.collision = new Collision();
    this.sky = new Sky(this.scene);
    await step('Raising hills and laying roads…');
    this.terrain = new Terrain(this.world, this.scene);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshPhongMaterial({ color: 0x2c6a86, transparent: true, opacity: 0.85, shininess: 90, specular: 0x557788 }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER;
    this.water = water;
    this.scene.add(water);
    await step('Planting forests…');
    this.nature = new Nature(this.world, this.scene, this.mat);
    this.itemModels = buildItemModels();
    this.props = new Props(this);
    this.inv = new Inventory(BASE_CARRY);
    this.building = new Building(this);
    this.towns = new Towns(this);
    this.farming = new Farming(this);
    this.economy = new Economy(this);
    this.business = new Business(this);
    this.stations = new Stations(this);
    this.people = new People(this);
    this.animals = new Animals(this);
    this.horses = new Horses(this);
    this.lives = new Lives(this);
    this.voice = new Voice(this);
    this.talk = new Talk(this);
    this.scenes = new Scenes(this);
    this.skills = new Skills(this);
    this.law = new Law(this);
    this.quests = new Quests(this);
    this.minds = new Minds(this);
    this.alchemy = new Alchemy(this);
    this.stealth = new Stealth(this);
    this.character = new Character(this);
    this.look = { ...DEFAULT_LOOK };
    this.gear = {};
    this.player = new Player(this);
    this.detail = new Detail(this);
    await step('Building the towns…');
    this.towns.build();
    this.bandits = new Bandits(this);
    this.foes = new Foes(this);
    this.dungeons = new Dungeons(this);
    this.places = new Places(this);
    this.bandits.placeExtra(12);
    this.places.shore();
    this.dungeons.placeLate();
    this.places.apiaries();
    // what makes each town itself: fortress walls and gate wardens, the College, the chapel, the trade yards
    this.civic = new Civic(this);
    // painted trade signs by every shop door
    this.signs = new Signs(this);
    this.signs.build();
    this.weather = new Weather(this);
    this.sky.weather = this.weather;
    this.ambience = new Ambience(this);
    this.fx = new FX(this);
    this.crier = new Crier(this);
    this.story = new Story(this);
    this.chatter = new Chatter(this);
    this.travellers = new Travellers(this);
    this.crime = new Crime(this);
    this.crowd = new Crowd(this);
    this.perks = {}; this.read = new Set();
    this.holdGhost = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ color: 0x88ffaa, transparent: true, opacity: 0.35, depthWrite: false }));
    this.holdGhost.visible = false;
    this.scene.add(this.holdGhost);
    this.applySettings();
    $('#loading').classList.add('hidden');
    $('#title-buttons').classList.remove('hidden');
    if (store.get(SAVE_KEY)) $('#btn-continue').classList.remove('hidden');
    if (store.get(SAVE_KEY) && SCALE !== COMPACT) $('#btn-move').classList.remove('hidden');
    // a copy kept with your Claude account (when the game runs on claude.ai): offered if this browser has lost its
    // own save, or the account's copy is newer
    this.cloud = new Cloud();
    this.cloud.ready.then(async (ok) => {
      if (!ok || this.playing) return;
      const m = await this.cloud.peek();
      let localAt = 0; try { localAt = JSON.parse(store.get(SAVE_KEY) || 'null')?.at || (store.get(SAVE_KEY) ? 1 : 0); } catch { localAt = 0; }
      if (!m || !(m.at > localAt + 5000) || this.playing) return;
      this.cloudPick = m;
      const b = $('#btn-continue');
      b.innerHTML = `Continue<small style="display:block;font-size:12px;opacity:0.8">from your Claude account, saved ${esc(this.ago(m.at))}</small>`;
      b.classList.remove('hidden');
    });
    if (store.get('hearthvale-newgame') === '1') { store.del('hearthvale-newgame'); setTimeout(() => this.start(null), 50); }
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  applySettings() {
    const s = this.settings;
    this.renderer.shadowMap.enabled = s.quality >= 2;
    this.sky.sun.castShadow = s.quality >= 2;
    this.mat.needsUpdate = true;
    this.fogFar = [800, 1200, 1600][s.quality];
    this.nature.farR = [520, 750, 900][s.quality];
    this.player.sens = 0.0022 * s.sens;
    this.sky.minutesPerDay = s.day;
    this.audio.setVolumes({ master: s.volume, music: s.music });
    this.resize();
    store.set(SET_KEY, JSON.stringify(s));
  }

  // ---------------- starting & saving ----------------
  start(save) {
    $('#title').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    if (this.input.isTouch) { $('#touch').classList.remove('hidden'); $('#hud').classList.add('touch'); }
    this.audio.start();
    const fresh = !save;
    if (fresh) {
      this.towns.furnish();
      this.sky.day = 0; this.sky.hour = 7.5;
      for (const info of this.towns.byTown.values()) for (const f of info.fields) this.farming.addField(f, f.crop, this.now());
      this.places.ensureFields();
      this.economy.newDay(0);
      // you wash up on the beach below the capital with nothing but what you're wearing
      const B = this.places.beach;
      if (B) this.player.place(B.x, B.z, B.yaw);
      else { const cap = this.world.towns[0]; this.player.place(cap.x + 300, cap.z, Math.PI / 2); }
      this.sky.hour = 6.8;
      this.gold = 0;
      this.inv.add('rags'); this.equip('rags');
      this.player.health = 55; this.player.hunger = 30;
      this.story.pro = 'beach';
      this.quests.assign();
      this.tool = null; this.player.setTool(null);
      let carry = null; try { carry = JSON.parse(store.get('hearthvale-carry') || 'null'); } catch { carry = null; }
      if (carry) {
        // the same person, arriving in the new valley
        store.del('hearthvale-carry');
        this.look = { ...DEFAULT_LOOK, ...(carry.look || {}) };
        this.gold = carry.gold ?? 80; this.inv.items = carry.inv || this.inv.items; this.gear = carry.gear || {};
        this.skills.load(carry.skills); this.perks = carry.perks || {}; this.read = new Set(carry.read || []);
        this.alchemy.load(carry.alchemy); this.stats = carry.stats || {};
        if (carry.story) this.story.load(carry.story);
        this.applyLook();
        setTimeout(() => this.ui.toast(`Welcome to the valley, ${this.look.name}. Everything you carried came with you; the old valley's buildings stay behind.`), 600);
      } else {
        this.settings.goals = false; this.applySettings();
        setTimeout(() => this.character.openCreator(() => this.wakeOnBeach()), 300);
      }
    } else this.applySave(save);
    this.civic.furnish();
    // favours turn up a few at a time: the capital's first, then more each day and in each town you visit
    this.quests.release();
    this.business.syncStaff();
    this.applyLook();
    this.player.setTool(this.tool);
    this.economy.day = this.sky.day;
    this.playing = true;
    this.input.enabled = true;
    this.input.onLockChange = (locked) => $('#lockhint').classList.toggle('hidden', locked || this.input.isTouch || this.input.dragLook || !this.playing || this.ui.panelOpen || this.paused);
    this.resumePlay();
    // warm up the world around the player
    for (let k = 0; k < 40; k++) this.terrain.update(this.player.pos, 6);
  }

  now() { return this.sky.day + this.sky.hour / 24; }

  // "just now", "40 seconds ago", "3 minutes ago"
  ago(t) {
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 5) return 'just now';
    if (s < 60) return `${s} seconds ago`;
    const m = Math.round(s / 60);
    if (m < 60) return `${m} minute${m > 1 ? 's' : ''} ago`;
    const h = Math.round(m / 60);
    if (h < 48) return `${h} hour${h > 1 ? 's' : ''} ago`;
    return `${Math.round(h / 24)} days ago`;
  }

  // the little note in the corner each time the game saves, and the line in the pause menu
  saveChip(text, bad = false) {
    let el = document.getElementById('savechip');
    if (!el) { el = document.createElement('div'); el.id = 'savechip'; document.body.appendChild(el); }
    el.textContent = text;
    el.classList.toggle('bad', bad);
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  saveStatus() {
    const el = $('#save-status');
    if (!el) return;
    const L = this.lastSave, C = this.cloud;
    const lines = [];
    if (!L) lines.push('Not saved yet.');
    else if (L.ok) lines.push(`Saved in this browser ${this.ago(L.at)}. The game also saves itself every 45 seconds and when you pause or close the page.`);
    else lines.push('<b class="warn">This browser won\'t let the game save here</b> (private browsing, or storage blocked for embedded pages).');
    if (C?.on) {
      if (C.busy) lines.push('Backing up to your Claude account…');
      else if (C.last) lines.push(`Backed up to your Claude account ${this.ago(C.last)}, so it's safe even if this browser forgets.`);
      else if (C.error) lines.push('<b class="warn">Couldn\'t back up to your Claude account just now</b>; it will try again.');
    }
    el.innerHTML = lines.map((l) => `<span>${l}</span>`).join('');
  }

  save(opts = {}) {
    if (!this.playing) return;
    const p = this.player;
    const npcs = {};
    const talkOf = (n) => (n.talk ? { ...n.talk, prev: undefined } : null);
    for (const n of this.towns.people) if (n.memory.length || n.disposition || n.anger || n.fear || n.dead || n.talk) npcs[n.id] = [n.memory, n.disposition, +(n.anger || 0).toFixed(2), +(n.fear || 0).toFixed(2), n.heard || [], n.lastMet, n.dead ? 1 : 0, talkOf(n)];
    const data = {
      v: 1, scale: SCALE, layout: this.world.layout(), player: { ...(this.dungeons.current ? this.dungeons.returnPos() : { x: p.pos.x, y: p.pos.y, z: p.pos.z }), yaw: p.yaw, health: p.health, hunger: p.hunger, home: this.home || null },
      gold: this.gold, inv: this.inv.items, tool: this.tool, time: { day: this.sky.day, hour: this.sky.hour },
      props: this.props.serialize(this.held ? (this.dungeons.current ? this.dungeons.returnPos() : { x: p.pos.x, y: p.pos.y, z: p.pos.z }) : null), nature: this.nature.serialize(), farming: this.farming.serialize(), building: this.building.serialize(),
      economy: this.economy.serialize(), npcs, stats: this.stats, goals: [...this.goals], visited: [...this.visited],
      skills: this.skills.serialize(), law: this.law.serialize(), quests: this.quests.serialize(), gear: this.gear || {},
      alchemy: this.alchemy.serialize(), rumors: this.minds.rumors, horses: this.horses.serialize(),
      look: this.look, bandits: this.bandits.serialize(), tracked: [...this.trackedSet],
      crime: this.crime.serialize(), explore: { dungeons: this.dungeons.serialize(), perks: this.perks, read: [...this.read], places: this.places?.serialize(), story: this.story?.serialize(), civic: this.civic?.serialize() },
    };
    data.at = Date.now();
    const json = JSON.stringify(data);
    let ok = store.set(SAVE_KEY, json);
    // read it back: some browsers accept the write and keep nothing
    if (ok) ok = store.get(SAVE_KEY)?.length === json.length;
    const was = this.lastSave;
    this.lastSave = { at: data.at, ok };
    const C = this.cloud;
    const toCloud = C?.on && (opts.manual || opts.cloud || !C.last || Date.now() - C.last > 150000 || !ok);
    if (ok) this.saveChip(opts.manual ? 'Game saved ✓' : 'Autosaved ✓');
    else if (!toCloud && (!was || was.ok || opts.manual)) this.saveChip('Couldn\'t save: this browser is blocking storage', true);
    if (toCloud && !C.busy) {
      C.save(json, data.at).then((up) => {
        if (up) { if (opts.manual || !ok) this.saveChip(ok ? 'Game saved ✓ and backed up to your Claude account' : 'Saved to your Claude account ✓'); }
        else if (!ok) this.saveChip('Couldn\'t save the game', true);
        this.saveStatus();
      });
    }
    this.saveStatus();
    return ok;
  }

  applySave(s) {
    this.sky.day = s.time.day; this.sky.hour = s.time.hour;
    this.nature.day = s.time.day;
    this.props.load(s.props || []);
    this.building.loadPlayer(s.building);
    this.nature.load(s.nature);
    this.farming.load(s.farming);
    this.economy.load(s.economy);
    if (this.economy.contracts.size === 0) this.economy.newDay(this.sky.day);
    for (const n of this.towns.people) { const m = s.npcs?.[n.id]; if (m) { n.memory = m[0]; n.disposition = m[1]; n.anger = m[2] || 0; n.fear = m[3] || 0; n.heard = m[4] || []; n.lastMet = m[5]; n.dead = !!m[6]; if (m[7]) n.talk = m[7]; } }
    this.alchemy.load(s.alchemy);
    this.horses.load(s.horses);
    this.look = { ...DEFAULT_LOOK, ...(s.look || {}) };
    this.bandits.load(s.bandits);
    this.trackedSet = new Set(s.tracked || []);
    const ex = s.explore || {};
    this.dungeons.load(ex.dungeons); this.perks = ex.perks || {}; this.read = new Set(ex.read || []);
    this.places?.load(ex.places); this.story?.load(ex.story); this.civic?.load(ex.civic);
    this.places.furnishMissing(); this.places.ensureFields();
    this.crime.load(s.crime);
    this.towns.furnishMissing();
    this.minds.rumors = s.rumors || {};
    this.gold = s.gold; this.inv.items = s.inv || {}; this.tool = s.tool || null;
    this.stats = s.stats || {}; this.goals = new Set(s.goals || []); this.visited = new Set(s.visited || []);
    this.home = s.player.home;
    this.skills.load(s.skills);
    this.law.load(s.law);
    this.quests.load(s.quests);
    this.gear = s.gear || {};
    // anything in the save this version doesn't know (or numbers gone bad) is dropped rather than crashing the game
    for (const id of Object.keys(this.inv.items)) if (!ITEMS[id] || !(this.inv.items[id] > 0)) delete this.inv.items[id];
    for (const k of Object.keys(this.gear)) if (k !== 'pack' && !ITEMS[this.gear[k]]?.gear) delete this.gear[k];
    if (this.tool && !ITEMS[this.tool]) this.tool = null;
    if (!Number.isFinite(this.gold)) this.gold = 0;
    this.inv.capacity = this.gear.pack ? PACK_CARRY : BASE_CARRY;
    this.recalcHealth();
    const p = this.player;
    const sp = s.player || {};
    if ([sp.x, sp.y, sp.z].every(Number.isFinite)) p.place(sp.x, sp.z, sp.yaw || 0, sp.y + 0.05);
    else { const t = this.world.towns[0]; p.place(t.x + 3, t.z + 3, 0); }
    p.health = Number.isFinite(sp.health) ? Math.max(1, sp.health) : p.maxHealth ?? 100;
    p.hunger = Number.isFinite(sp.hunger) ? sp.hunger : 60;
  }

  // ---------------- menus ----------------
  bindUI() {
    $('#btn-new').onclick = () => {
      if (store.get(SAVE_KEY) && !this.confirmNew) { this.confirmNew = true; $('#btn-new').textContent = 'Start over? Click again'; return; }
      store.del(SAVE_KEY);
      // a world made at another size has to be rebuilt first
      if (SCALE !== COMPACT) { store.set('hearthvale-newgame', '1'); location.reload(); return; }
      this.start(null);
    };
    // a life from the old, larger valley, carried over to a new compact one
    $('#btn-move').onclick = () => {
      let sv = null; try { sv = JSON.parse(store.get(SAVE_KEY)); } catch { sv = null; }
      if (!sv) return;
      const ex = sv.explore || {};
      const carry = { look: sv.look, gold: sv.gold, inv: sv.inv, gear: sv.gear, skills: sv.skills, perks: ex.perks, read: ex.read, alchemy: sv.alchemy, story: ex.story || null, stats: sv.stats };
      store.set('hearthvale-carry', JSON.stringify(carry));
      store.set('hearthvale-oldsave', store.get(SAVE_KEY));
      store.del(SAVE_KEY); store.set('hearthvale-newgame', '1');
      location.reload();
    };
    $('#btn-continue').onclick = async () => {
      if (this.cloudPick) {
        const b = $('#btn-continue'); b.disabled = true; b.textContent = 'Fetching your save…';
        let got = null; try { got = await this.cloud.load(); } catch { got = null; }
        let sv = null; try { sv = got && JSON.parse(got.str); } catch { sv = null; }
        if (!sv) { b.disabled = false; b.textContent = 'Could not fetch it. Try again'; return; }
        // a save from a valley of another size needs the world rebuilt around it first
        if ((sv.scale ?? 1) !== SCALE) {
          if (store.set(SAVE_KEY, got.str)) { location.reload(); return; }
          b.disabled = false; b.textContent = 'This browser is blocking storage; can\'t load that save here'; return;
        }
        store.set(SAVE_KEY, got.str);
        this.start(sv); return;
      }
      let s = null; try { s = JSON.parse(store.get(SAVE_KEY)); } catch { s = null; } this.start(s);
    };
    $('#btn-howto').onclick = () => this.howTo();
    $('#btn-howto2').onclick = () => this.howTo();
    $('#btn-resume').onclick = () => this.unpause();
    $('#btn-journal').onclick = () => { this.unpause(); this.journal.open(); };
    $('#btn-save').onclick = () => { this.save({ manual: true }); };
    $('#btn-settings').onclick = () => this.openSettings();
    $('#btn-newgame').onclick = () => {
      if (!this.confirmReset) { this.confirmReset = true; $('#btn-newgame').textContent = 'Really? Your current life is lost'; return; }
      store.del(SAVE_KEY); location.reload();
    };
    this.canvas.addEventListener('click', () => { if (this.playing && !this.ui.panelOpen && !this.paused) { this.audio.start(); if (!this.input.locked) this.input.requestLock(); } });
    addEventListener('keydown', (e) => {
      if (!this.playing) return;
      if (this.scenes?.active) { this.scenes.key(e); return; }
      if (e.code === 'Escape') {
        if (this.ui.panelOpen) { this.ui.closePanel(); return; }
        if (this.ui.mapOpen) { this.ui.closeMap(); return; }
        if (this.paused) this.unpause(); else this.pause();
      }
      if ((e.code === 'Tab' || e.code === 'KeyI') && !this.paused) {
        e.preventDefault();
        if (this.ui.panelOpen && this.ui.panelDef?.id === 'inv') this.ui.closePanel();
        else if (!this.ui.panelOpen && !this.ui.mapOpen) this.openInventory();
      }
      if (e.code === 'KeyM' && !this.paused && !this.ui.panelOpen) { if (this.ui.mapOpen) this.ui.closeMap(); else this.ui.openMap(); }
      if ((e.code === 'KeyJ' || e.code === 'KeyK' || e.code === 'KeyP') && !this.paused && !this.ui.mapOpen) {
        const id = { KeyJ: 'quests', KeyK: 'skills', KeyP: 'character' }[e.code];
        if (this.ui.panelOpen && (this.ui.panelDef?.id === id || (id === 'quests' && this.ui.panelDef?.id === 'journal'))) this.ui.closePanel();
        else if (!this.ui.panelOpen || ['journal', 'books', 'quests', 'skills', 'character'].includes(this.ui.panelDef?.id)) id === 'quests' ? this.journal.open() : id === 'skills' ? this.openSkills() : this.character.openSheet();
      }
    });
    // touch buttons
    document.querySelectorAll('#touch button').forEach((b) => {
      const k = b.dataset.key;
      const down = (e) => {
        e.preventDefault(); e.stopPropagation();
        this.audio.start();
        if (k === 'Tab') { if (!this.ui.panelOpen) this.openInventory(); return; }
        if (k === 'KeyM') { this.ui.openMap(); return; }
        if (k === 'KeyJ') { if (!this.ui.panelOpen) this.journal.open(); return; }
        if (k === 'KeyK') { if (!this.ui.panelOpen) this.openSkills(); return; }
        if (k === 'KeyP') { if (!this.ui.panelOpen) this.character.openSheet(); return; }
        if (k === 'Escape') { this.pause(); return; }
        if (k === 'Swing') { this.input.clicked = true; this.input.mouseDown = true; return; }
        this.input.virtualPress(k, true);
      };
      const up = (e) => { e.preventDefault(); if (k === 'Swing') this.input.mouseDown = false; else this.input.virtualPress(k, false); };
      b.addEventListener('touchstart', down, { passive: false });
      b.addEventListener('touchend', up, { passive: false });
      b.addEventListener('mousedown', down);
      b.addEventListener('mouseup', up);
    });
    const stick = $('#stick');
    this.input.showStick = (x, y, dx, dy) => {
      if (x === null) { stick.style.display = 'none'; return; }
      stick.style.display = 'block';
      stick.style.left = `${x - 55}px`; stick.style.top = `${y - 55}px`;
      stick.firstElementChild.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    // closing the tab by accident (Ctrl+W, a stray click) asks first
    addEventListener('beforeunload', (e) => { this.save(); if (this.playing) { e.preventDefault(); e.returnValue = ''; } });
    // full screen: grab the keyboard too, so browser shortcuts can't fire mid-game
    document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) navigator.keyboard?.lock?.().catch(() => {}); else navigator.keyboard?.unlock?.(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save({ cloud: true }); });
  }

  pause() {
    if (!this.playing) return;
    this.paused = true;
    this.input.enabled = false;
    this.input.exitLock();
    $('#pause').classList.remove('hidden');
    $('#lockhint').classList.add('hidden');
    this.save({ cloud: true });
    clearInterval(this.pauseTick);
    this.pauseTick = setInterval(() => { if (this.paused) this.saveStatus(); else clearInterval(this.pauseTick); }, 1000);
  }

  unpause() {
    this.paused = false;
    $('#pause').classList.add('hidden');
    this.resumePlay();
  }

  resumePlay() {
    if (this.ui.panelOpen || this.paused || this.ui.mapOpen) return;
    this.input.enabled = true;
    this.input.keys.clear();
    this.input.resume();
    $('#lockhint').classList.toggle('hidden', this.input.locked || this.input.isTouch || this.input.dragLook);
  }

  howTo() {
    this.ui.open({
      id: 'help', title: 'How to play', sub: 'There is no main quest. Live however you like.',
      body: () => `<div class="keys">
        <div><b>W A S D</b> walk · <b>Shift</b> run</div><div><b>Space</b> jump · <b>C</b> crouch</div>
        <div><b>Mouse</b> look (click to capture)</div><div><b>Left click</b> use your tool</div>
        <div><b>E</b> use, open, talk, pick up, place</div><div><b>F</b> grab and carry anything</div>
        <div><b>G</b> throw what you carry</div><div><b>Q</b> put it in your pack</div>
        <div><b>R</b> rotate what you carry or build</div><div><b>Right click</b> eat / plant / remove a building piece</div>
        <div><b>1–7, wheel</b> switch tool</div><div><b>Tab</b> backpack and crafting</div>
        <div><b>B</b> build menu (needs a hammer)</div><div><b>X</b> take down a piece you built</div>
        <div><b>E on your horse</b> ride · <b>V</b> whistle for it</div>
        <div><b>P</b> character and gear</div><div><b>C</b> sneak · <b>F</b> (sneaking) pickpocket</div>
        <div><b>M</b> map and travel</div><div><b>J</b> quests · <b>K</b> skills</div>
        <div><b>Right click (sword)</b> block</div><div><b>H</b> show or hide ideas · <b>Esc</b> pause</div></div>
        <h3>Things to do</h3>
        <p class="note"><b>Wood:</b> fell a tree with the axe; the logs land where it falls. Hit a log with the axe to split it into firewood, or saw it into planks at a workbench (make one from 3 logs, Tab).</p>
        <p class="note"><b>Stone and iron:</b> mine rocks with a pickaxe (buy one from a smith). Smelt 2 iron ore into a bar in a furnace with firewood.</p>
        <p class="note"><b>Build:</b> equip the hammer and look at the ground. Foundations, then walls, a door, a floor, a roof (two slopes facing each other) and gables. R rotates, right click removes. Anything you build is yours, anywhere.</p>
        <p class="note"><b>Furnish:</b> craft furniture at the workbench and carry it in your arms (F), then place it with E. Everything can be moved, stacked and thrown.</p>
        <p class="note"><b>Farm and cook:</b> till ground with a hoe, plant seeds, harvest in a couple of days. Cook on a campfire, stove or oven fuelled with firewood. Grind wheat into flour at a millstone.</p>
        <p class="note"><b>Make a living:</b> sell to merchants, do jobs from the notice board by each town well, buy an empty house from the reeve, or open your own shop or restaurant: place a shop counter, stock it (E), open up, and customers will come. Seats, a sign and a good spot near a town or road bring more.</p>
        <p class="note"><b>Skills:</b> everything you do trains a skill (K): woodcutting, mining, farming, fishing, hunting, cooking, crafting, smithing, building, trading and combat. Higher levels work faster, yield more, pay better and unlock recipes.</p>
        <p class="note"><b>Quests:</b> people with a "!" over their head need a hand. Talk to them; J shows your quests.</p>
        <p class="note"><b>Manners:</b> townsfolk own their houses, front yards and fields. Dig up or build on their yard and they'll warn you, then fight. Theft, hitting people or barging into homes at night gets you a fine, and the guard will come to collect: pay up, spend a night in the cells, or fight. Each town remembers how you behaved and prices follow.</p>
        <p class="note"><b>People:</b> everyone has moods. Anger and fear rise with what you do (or what they see you do) and fade with time; trust grows with help, kind words and gifts ("Give a gift" when talking). News spreads through a town. If someone is angry enough to fight, or frightened of you, press E to talk them down: apologise, pay them off, threaten them or goad them.</p>
        <p class="note"><b>Alchemy:</b> plants grow in their own places: chamomile in sunny meadows, bloodroot at forest edges, glowcaps deep in dark woods (they glow at night), hearthmoss on the forest floor, river mint on shores, mountain sage on rocky slopes, snowbells up near the snow. Wolves give fangs, hens feathers, high rocks quartz. Every ingredient has two hidden properties: taste one to learn the first, then brew two or three at an alchemy table and any property they share becomes a potion. Growth tonic is poured on crops (E while carrying it).</p>
        <p class="note"><b>Sneaking:</b> crouch (C) to move quietly. People see what's in front of them, further in daylight, and hear you close by or when you run or clank about in armour. Theft only counts if someone notices. The eye at the bottom shows whether you're hidden. Strike someone unaware for a sneak attack; sneak up behind people to pick their pockets.</p>
        <p class="note"><b>Bandits:</b> camps hide out in the wilds, far from towns and roads, with loot chests. Bandits notice you like anyone else, then the whole camp attacks. A cleared camp gets a new band after a week.</p>
        <p class="note"><b>Gear:</b> wear armour, cloaks, boots and shields from the character screen (P). Armour soaks blows; a shield blocks better than a sword (hold right click); heavy metal is noisy, hoods and cloaks are quiet.</p>
        <p class="note"><b>Wild animals:</b> deer and rabbits run; boars fight back; wolves hunt in packs in the forests at night. Hold right click with a sword to block. A torch lights your way.</p>
        <p class="note"><b>Towns:</b> every town is its own place. The two walled fortresses keep their gates shut to strangers: tell the gate warden your business, pay the toll, talk your way in, bribe them, or buy a writ of passage from a reeve. The College of the Trades teaches a lesson a day in six trades, for a fee.</p>
        <p class="note"><b>Horses:</b> buy one from the stablemaster at the paddock outside town, or win over a wild horse on the open meadows by holding an apple or carrot and feeding it three times. E to ride, Shift to gallop, Space to jump, V to whistle it over.</p>
        <p class="note"><b>Staff:</b> ask townsfolk "Would you work for me?" to hire a shopkeeper (opens up, restocks your counter from nearby chests, draws more customers), a cook (cooks at your stove or oven with ingredients and firewood from nearby chests) or a farmhand (harvests and replants your crops nearby). Wages are paid each morning from the till, then your purse.</p>
        <p class="note"><b>Sleep</b> in a bed to skip the night and to make it your home.</p>`,
      actions: {},
    });
  }

  openSettings() {
    const s = this.settings;
    $('#pause').classList.add('hidden');
    this.ui.open({
      id: 'settings', title: 'Settings',
      body: () => `
        <div class="row"><span class="name">Graphics<small>Low is fastest; High adds shadows and a longer view</small></span><span class="btns">${['Low', 'Medium', 'High'].map((n, i) => `<button class="btn ${s.quality === i ? 'primary' : ''}" data-act="q" data-arg="${i}">${n}</button>`).join('')}</span></div>
        <div class="row"><span class="name">Mouse / touch sensitivity<small>${s.sens.toFixed(1)}×</small></span><span class="btns"><button class="btn" data-act="sens" data-arg="-0.1">−</button><button class="btn" data-act="sens" data-arg="0.1">+</button></span></div>
        <div class="row"><span class="name">Volume<small>${Math.round(s.volume * 100)}%</small></span><span class="btns"><button class="btn" data-act="vol" data-arg="-0.1">−</button><button class="btn" data-act="vol" data-arg="0.1">+</button></span></div>
        <div class="row"><span class="name">Music<small>${Math.round(s.music * 100)}%</small></span><span class="btns"><button class="btn" data-act="mus" data-arg="-0.1">−</button><button class="btn" data-act="mus" data-arg="0.1">+</button></span></div>
        <div class="row"><span class="name">Length of a day<small>${s.day} real minutes</small></span><span class="btns">${[12, 24, 48, 96].map((d) => `<button class="btn ${s.day === d ? 'primary' : ''}" data-act="day" data-arg="${d}">${d} min</button>`).join('')}</span></div>
        <div class="row"><span class="name">Conversation scenes<small>When someone asks a favour or the story moves on, the camera cuts to them as they talk</small></span><span class="btns"><button class="btn ${s.scenes !== false ? 'primary' : ''}" data-act="scenes">${s.scenes !== false ? 'On' : 'Off'}</button></span></div>
        <div class="row"><span class="name">Spoken dialogue<small>People in those scenes say their lines aloud (on claude.ai, where the browser allows)</small></span><span class="btns"><button class="btn ${s.voices !== false ? 'primary' : ''}" data-act="voices">${s.voices !== false ? 'On' : 'Off'}</button></span></div>
        <div class="row"><span class="name">Show ideas list</span><span class="btns"><button class="btn ${s.goals ? 'primary' : ''}" data-act="goals">${s.goals ? 'On' : 'Off'}</button></span></div>
        <div class="row"><span class="name">Tutorial tips<small>Little cards that explain things the first time they come up</small></span><span class="btns"><button class="btn ${s.tips !== false ? 'primary' : ''}" data-act="tips">${s.tips !== false ? 'On' : 'Off'}</button><button class="btn" data-act="tipsReset">Show again</button></span></div>
        <div class="row"><span class="name">Full screen<small>Also stops browser shortcuts (like Ctrl+W) closing the game</small></span><span class="btns"><button class="btn" data-act="fs">${document.fullscreenElement ? 'Exit' : 'Enter'}</button></span></div>`,
      actions: {
        q: (v) => { s.quality = +v; this.applySettings(); },
        sens: (v) => { s.sens = Math.max(0.2, Math.min(3, s.sens + +v)); this.applySettings(); },
        vol: (v) => { s.volume = Math.max(0, Math.min(1, s.volume + +v)); this.applySettings(); },
        mus: (v) => { s.music = Math.max(0, Math.min(1, s.music + +v)); this.applySettings(); },
        day: (v) => { s.day = +v; this.applySettings(); },
        goals: () => { s.goals = !s.goals; this.applySettings(); },
        scenes: () => { s.scenes = s.scenes === false; this.applySettings(); },
        voices: () => { s.voices = s.voices === false; this.applySettings(); },
        tips: () => { s.tips = s.tips === false; this.applySettings(); },
        tipsReset: () => { this.hints.reset(); this.ui.toast('Tips will show again.'); },
        fs: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); },
      },
      onClose: () => { if (this.paused) $('#pause').classList.remove('hidden'); },
    });
  }

  // ---------------- items & hands ----------------
  hotbar() {
    const out = [{ id: null, name: 'Hands' }];
    for (const t of TOOLS) if (this.inv.count(t)) out.push({ id: t, name: ITEMS[t].name });
    return out;
  }

  selectSlot(i) {
    const s = this.hotbar()[i];
    if (!s) return;
    if (this.held) { this.ui.toast('Put down what you are carrying first (E to place, Q to pack).'); return; }
    this.tool = s.id;
    this.player.setTool(s.id);
    this.audio.pop();
  }

  // ---------- what you wear ----------
  gearStat(k) {
    let t = 0;
    for (const slot of ['head', 'body', 'feet', 'back', 'shield', 'neck']) { const id = this.gear?.[slot]; if (id) t += ITEMS[id].gear[k] || 0; }
    return t;
  }

  equip(id) {
    const d = ITEMS[id];
    if (id === 'leather_pack') { this.inv.take(id); this.gear.pack = true; return null; }
    if (!d.gear || !this.inv.take(id)) return 'You can\'t wear that';
    const slot = d.gear.slot;
    if (this.gear[slot]) this.inv.add(this.gear[slot]);
    this.gear[slot] = id;
    this.audio.knock();
    this.applyLook();
    return null;
  }

  unequip(slot) {
    const id = this.gear[slot];
    if (!id) return;
    this.inv.add(id);
    delete this.gear[slot];
    this.applyLook();
  }

  // the opening: waves, sand, a town in the distance
  wakeOnBeach() {
    const P = this.player;
    $('#fade').classList.add('on');
    P.lyingT = 9;
    const lines = [[600, '...'], [2400, 'The sound of waves. Salt on your lips. Sand in your mouth.'], [5600, 'You don\'t remember how you got here.'], [8800, 'Wet rags, bare feet, empty hands.']];
    setTimeout(() => $('#fade').classList.remove('on'), 2200);
    for (const [t, l] of lines) setTimeout(() => this.ui.subtitle(this.look.name || 'You', l, 3), t);
    setTimeout(() => {
      this.ui.toast(`Smoke rises over rooftops inland. A town: ${this.world.towns[0].name}.`);
      this.hints.show('welcome');
    }, 11500);
  }

  // going through the pockets of someone who can't stop you
  searchBody(n) {
    n.searched = true;
    const gold = 3 + Math.floor(Math.random() * 18);
    this.gold += gold; this.audio.coins();
    const extra = ['bread', 'apple', 'candle', 'necklace', 'herbs', 'potion_heal'][Math.floor(Math.random() * 6)];
    if (Math.random() < 0.5) this.give(extra);
    this.ui.toast(`${gold} gold${Math.random() < 0.5 ? '' : ''} from ${n.name.split(' ')[0]}'s purse.`);
    this.law.crime('theft', { x: n.x, z: n.z, town: this.world.towns.find((t) => t.id === n.town), value: gold, item: null });
  }

  // a book from the pack: the text, and the first time, something learned
  readBook(key) {
    const b = BOOKS[key];
    if (!b) return;
    const first = !this.read.has(key);
    this.read.add(key);
    let note = '';
    if (first && b.skill) { this.skills.add(b.skill, b.xp); note = `You learn something: +${b.xp} ${b.skill}.`; }
    if (first && b.reveal) for (const [it, prop] of b.reveal) this.alchemy.learn(it, prop);
    if (b.reveal && first) note += ' Your notes on ingredients fill in.';
    this.story?.onRead(key);
    this.ui.open({
      id: 'book', title: b.title,
      body: () => `<div class="book"><p class="by">${esc(b.author)}</p>${b.text.map((t) => `<p>${esc(t)}</p>`).join('')}${note ? `<p class="note">${esc(note)}</p>` : ''}</div>`,
      actions: {},
    });
  }

  // permanent gifts from the Old Stones
  perk(k) {
    const n = this.perks?.[k] || 0;
    return { health: 10, speed: 0.04, carry: 10, stealth: 0.08, damage: 0.05, stamina: 0.3, xp: 0.05 }[k] * n || 0;
  }

  recalcHealth() {
    const P = this.player;
    P.maxHealth = 100 + (this.skills.level('combat') - 1) * 5 + this.gearStat('health') + this.perk('health');
    P.health = Math.min(P.health, P.maxHealth);
  }

  applyLook() {
    this.recalcHealth?.();
    const body = this.gear?.body ? ITEMS[this.gear.body].gear.tint : null;
    this.player.setLook(SKIN[this.look.skin % 5], body || SHIRT[this.look.shirt % 8]);
  }

  carryLoad() { return this.inv.weight() / this.inv.capacity; }

  // hand something to the player: into the pack if it fits, otherwise set down nearby
  give(id, n = 1, near = null, onTop = false) {
    for (let k = 0; k < n; k++) {
      if (this.inv.fits(id) && !onTop) { this.inv.add(id); continue; }
      const pp = this.player.pos;
      let x, y, z;
      if (near && near.def) {
        // on (or beside) the workstation
        const d = near.def;
        if (!ITEMS[id].bulky) { x = near.x + (Math.random() - 0.5) * d.hx; y = near.y + d.hy + 0.1; z = near.z + (Math.random() - 0.5) * d.hz; }
        else { const a = Math.atan2(pp.x - near.x, pp.z - near.z); x = near.x + Math.sin(a) * (d.hx + 1.2); z = near.z + Math.cos(a) * (d.hz + 1.2); y = this.props.surfaceAt(x, z, 0.3, near.y + 1) + 0.2; }
      } else if (near) {
        const a = Math.atan2(pp.x - near.x, pp.z - near.z);
        x = near.x + Math.sin(a) * 1.1; z = near.z + Math.cos(a) * 1.1; y = this.props.surfaceAt(x, z, 0.3, (near.y || pp.y) + 1.5) + 0.3;
      } else { x = pp.x + Math.sin(this.player.yaw) * -1; z = pp.z + Math.cos(this.player.yaw) * -1; y = pp.y + 1; }
      const p = this.props.spawn(id, x, y, z, this.player.yaw, { owner: 'player' });
      if (p) p.owner = 'player';
    }
    if (n && this.inv.fits(id) && !onTop) this.ui.toast(`+${n} ${ITEMS[id].name}`);
  }

  pickUp(p) {
    if (this.held) return;
    if (p.def.w > 95) { this.ui.toast('Far too heavy to lift.'); return; }
    if (p.data?.queue?.length) { this.ui.toast('Wait until it has finished cooking.'); return; }
    this.props.unsettle(p);
    this.props.awake.delete(p);
    p.held = true;
    p.mesh.castShadow = false;
    this.held = p;
    this.holdRot = 0;
    this.player.setTool(null);
    if (p.def.boards) this.props.wakeAround(p.x, p.y, p.z, Math.max(p.def.hx, p.def.hz) + 0.1, 0.05, p.def.hy + 0.1);
    else this.props.wakeAround(p.x, p.y + p.def.hy, p.z, Math.max(p.def.hx, p.def.hz) + 0.05);
    this.audio.pop();
    if (p.town && p.town !== 'player') this.noteTaking(p, 'carry');
  }

  // townsfolk notice when you handle their things. Moving furniture about is rude; walking off with
  // it, pocketing it or eating it is theft.
  noteTaking(p, how = 'take') {
    if (!p.town || p.owner === 'player') return;
    if (how === 'carry') {
      p.origin = p.origin || { x: p.x, z: p.z };
      const n = [...this.people.active].find((q) => !q.hidden && !q.down && q.pose !== 'sleep' && Math.hypot(q.x - p.x, q.z - p.z) < 10);
      if (n && !p.warned) {
        p.warned = true;
        n.disposition = (n.disposition || 0) - 0.5;
        this.people.say(n, ['Careful with that, it\'s not yours.', 'Put that back where you found it, please.', 'Hey! What are you doing with that?'][Math.floor(Math.random() * 3)]);
      }
      return;
    }
    this.law.stolen(p);
    p.town = null; p.owner = 'player'; p.stolen = true;
  }

  holdPose() {
    const p = this.held, cam = this.camera;
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    const big = p.def.bulky || p.def.w > 8;
    const dist = big ? 1.1 + Math.max(p.def.hx, p.def.hz) : 0.75;
    const flat = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
    const right = new THREE.Vector3(-flat.z, 0, flat.x);
    const pos = cam.position.clone().addScaledVector(flat, dist).addScaledVector(right, big ? 0 : 0.28);
    pos.y = cam.position.y - (big ? 0.55 + p.def.hy * 0.5 : 0.42) + fwd.y * (big ? 0.6 : 0.4);
    p.x = pos.x; p.y = pos.y; p.z = pos.z;
    p.rot = this.player.yaw + this.holdRot;
    this.props.sync(p);
  }

  // where the held thing would go if set down now
  placeSpot(aim) {
    const p = this.held;
    if (!aim || !aim.point || aim.t > 4.5) return null;
    if (aim.kind === 'water') return null;
    const pt = aim.point;
    const r = Math.min(p.def.hx, p.def.hz) * 0.8;
    let y;
    if (aim.normal && aim.normal.y < 0.5) {
      // looking at a wall: put it at the foot of the wall, a little out from it
      pt.addScaledVector(aim.normal, Math.max(p.def.hx, p.def.hz) + 0.05);
      y = this.props.surfaceAt(pt.x, pt.z, r, pt.y + 0.1);
    } else y = Math.max(pt.y, this.props.surfaceAt(pt.x, pt.z, r, pt.y + 0.05));
    if (Math.hypot(pt.x - this.player.pos.x, pt.z - this.player.pos.z) < Math.max(p.def.hx, p.def.hz) * 0.7 + 0.3 && y < this.player.pos.y + 0.6) return null;
    return { x: pt.x, y: y + 0.01, z: pt.z, rot: this.player.yaw + this.holdRot };
  }

  // building pieces get a little cheaper as you get better at it
  pieceCost(type) {
    const c = { ...PIECES[type].cost }, L = this.skills.level('building');
    if (L >= 5 && ['wall', 'window', 'doorway'].includes(type)) c.plank = Math.max(1, c.plank - 1);
    if (L >= 3 && type === 'stonewall') c.stone -= 2;
    if (this.skills.master('building')) { const k = Object.keys(c)[0]; c[k] = Math.max(1, c[k] - 1); }
    return c;
  }

  placeHeld(spot) {
    const p = this.held;
    if (p.def.bulky && (p.def.station || p.def.bed)) this.law.landUse(spot.x, spot.z, 'place');
    p.held = false;
    this.held = null;
    p.mesh.castShadow = p.def.solid;
    p.x = spot.x; p.y = spot.y; p.z = spot.z; p.rot = spot.rot;
    this.props.sync(p);
    this.props.wake(p);
    this.audio.thud(0.4);
    this.player.setTool(this.tool);
    if (p.type === 'counter' && p.owner === 'player') this.goalHint = 'counter';
  }

  dropHeld(silent) {
    const p = this.held;
    if (!p) return;
    p.held = false; this.held = null;
    p.mesh.castShadow = p.def.solid;
    const pp = this.player.pos;
    p.y = Math.max(p.y, this.props.surfaceAt(p.x, p.z, 0.2, pp.y + 1.5) + 0.05);
    this.props.wake(p);
    if (!silent) this.player.setTool(this.tool);
  }

  throwHeld() {
    const p = this.held;
    if (!p) return;
    const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd);
    const sp = Math.max(3, Math.min(15, 16 - p.def.w * 0.45));
    this.dropHeld();
    p.vx = fwd.x * sp; p.vy = fwd.y * sp + 2.5; p.vz = fwd.z * sp;
    p.spin = (Math.random() - 0.5) * 8;
    p.thrown = true;
    this.audio.swoosh();
  }

  stashHeld() {
    const p = this.held;
    if (!p) return;
    if (p.def.bulky) { this.ui.toast(`${p.def.name} is too big for your pack. Carry it instead.`); return; }
    if (!this.inv.fits(p.type)) { this.ui.toast('Your pack is too heavy for that.'); return; }
    if (p.data?.items && Object.keys(p.data.items).length) { this.ui.toast('Empty it first.'); return; }
    this.held = null;
    this.props.remove(p);
    this.inv.add(p.type);
    this.player.setTool(this.tool);
    this.audio.pop();
    if (p.town) this.noteTaking(p);
  }

  takeOut(id) {
    if (this.held) return 'Your hands are full';
    if (!this.inv.take(id)) return 'You have none';
    const cam = this.camera.position;
    const p = this.props.spawn(id, cam.x, cam.y - 0.5, cam.z, this.player.yaw, { owner: 'player' });
    this.props.awake.delete(p);
    p.held = true;
    this.held = p;
    this.holdRot = 0;
    this.player.setTool(null);
    return null;
  }

  eat(id, fromHeld) {
    const d = ITEMS[id];
    if (!d.food) return 'You can\'t eat that';
    if (fromHeld) { const p = this.held; this.held = null; this.noteTaking(p); this.props.remove(p); this.player.setTool(this.tool); }
    else if (!this.inv.take(id)) return 'You have none';
    this.eatEffects(d);
    return null;
  }

  eatEffects(d) {
    if (REAGENTS[d.id]) { const t = this.alchemy.taste(d.id); if (t) setTimeout(() => this.ui.toast(t), 400); }
    this.player.eat(d.food * (d.cat === 'dish' && this.skills.master('cooking') ? 1.25 : 1));
    // hot food and drink warm you through: the rain doesn't wear you down, and you get your breath back faster
    if (WARM.has(d.id)) { this.warmT = 300; this.ui.toast('Warm to your toes.'); }
    if (d.heal) this.player.health = Math.min(this.player.maxHealth, this.player.health + d.heal);
    if (d.drink) { this.player.stamina = 100; this.audio.splash(); } else this.audio.eat();
    this.ui.toast(d.drink ? `You drink the ${d.name.toLowerCase()}. Refreshing!` : `You eat the ${d.name.toLowerCase()}.${d.heal ? ' You feel better.' : ''}`);
  }

  // ---------------- aiming ----------------
  aim(reach = 3.4) {
    const cam = this.camera;
    const o = cam.position.clone();
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const hits = [];
    const pr = this.props.raycast(o, dir, reach, this.held);
    if (pr) hits.push({ kind: 'prop', t: pr.t, prop: pr.prop, point: pr.point, normal: pr.normal ? pr.normal.clone().applyQuaternion(pr.prop.mesh.quaternion) : new THREE.Vector3(0, 1, 0) });
    const br = this.building.raycast(o, dir, Math.max(reach, this.tool === 'hammer' ? 7 : reach));
    if (br) hits.push(br.door ? { kind: 'door', t: br.t, door: br.door, point: br.point } : { kind: 'piece', t: br.t, piece: br.piece, point: br.point, normal: br.normal });
    const nr = this.nature.raycast(o, dir, reach);
    if (nr) hits.push({ kind: 'nature', t: nr.t, obj: nr.obj, point: o.clone().addScaledVector(dir, nr.t) });
    const ar = this.animals.raycast(o, dir, reach + 0.6);
    if (ar) hits.push({ kind: 'animal', t: ar.t, animal: ar.animal });
    const bd = this.bandits.raycast(o, dir, reach + 0.4);
    if (bd) hits.push({ kind: 'bandit', t: bd.t, bandit: bd.bandit });
    const fo = this.foes.raycast(o, dir, reach + 0.8);
    if (fo) hits.push({ kind: 'foe', t: fo.t, foe: fo.foe });
    const hr = this.horses.raycast(o, dir, reach + 0.6);
    if (hr) hits.push({ kind: 'horse', t: hr.t, horse: hr.horse });
    const npc = this.people.raycast(o, dir, reach);
    if (npc) hits.push({ kind: 'npc', t: npc.t, npc: npc.npc });
    const tr = this.underground ? null : this.terrain.raycast(o, dir, Math.max(reach + 4, 7.5));
    let wt = dir.y < -0.01 && !this.underground ? (WATER - o.y) / dir.y : Infinity;
    if (tr !== null && (wt > tr || wt < 0)) {
      const pt = o.clone().addScaledVector(dir, tr);
      hits.push({ kind: 'ground', t: tr, point: pt, normal: new THREE.Vector3(0, 1, 0) });
    } else if (wt > 0 && wt < 7.5) hits.push({ kind: 'water', t: wt, point: o.clone().addScaledVector(dir, wt) });
    hits.sort((a, b) => a.t - b.t);
    const h = hits[0] || null;
    if (h && h.kind === 'ground') h.plot = this.farming.plotAt(h.point.x, h.point.z);
    return h;
  }

  // ---------------- the main per-frame interaction ----------------
  interact(dt) {
    const inp = this.input, P = this.player;
    const hit = (k, alt) => inp.hit(k) || (alt && inp.hit(alt));
    // hold right click (or the touch button) with a sword to block
    const sword = !this.held && (this.tool === 'sword' || (!!this.gear?.shield && this.tool !== 'hammer' && this.tool !== 'fishing_rod' && this.tool !== 'hoe'));
    P.blocking = sword && (inp.rightDown || inp.down('Secondary')) && P.stamina > 2;
    const right = (inp.rightClicked || inp.hit('Secondary')) && !sword;
    if (inp.hit('KeyH')) { this.settings.goals = !this.settings.goals; this.applySettings(); }
    if (inp.hit('KeyB')) {
      if (!this.inv.count('hammer')) this.ui.toast('You need a hammer to build. A smith sells them, or make one at a workbench.');
      else if (this.held) this.ui.toast('Put down what you are carrying first.');
      else { this.tool = 'hammer'; P.setTool('hammer'); this.openBuildMenu(); return; }
    }
    for (let i = 0; i < 9; i++) if (inp.hit(`Digit${i + 1}`)) this.selectSlot(i);
    if (inp.wheel && !this.held) {
      const slots = this.hotbar();
      if (this.tool === 'hammer' && inp.down('ShiftLeft')) {
        const i = BUILD_ORDER.indexOf(this.buildType);
        this.buildType = BUILD_ORDER[(i + inp.wheel + BUILD_ORDER.length) % BUILD_ORDER.length];
      } else {
        const i = slots.findIndex((s) => s.id === this.tool);
        this.selectSlot((i + inp.wheel + slots.length) % slots.length);
      }
    }
    if (hit('KeyR', 'Rotate')) { if (this.held) this.holdRot += Math.PI / 4; else this.buildRot = (this.buildRot + 1) % 4; }
    if (hit('KeyV', 'Whistle')) this.horses.call();
    if (P.riding) {
      const isT = inp.isTouch, h = P.riding;
      this.ui.prompt(`<span class="k">${isT ? 'Use' : 'E'}</span>Dismount ${esc(h.name)} · <span class="k">${isT ? 'Run' : 'Shift'}</span>Gallop · <span class="k">${isT ? 'Jump' : 'Space'}</span>Jump`);
      this.ui.crosshair(false);
      this.building.showGhost(null);
      if (hit('KeyE', 'Use') || hit('KeyF', 'Grab')) { P.dismount(); return; }
      if (inp.clicked && this.tool && this.tool !== 'fishing_rod' && this.tool !== 'hammer') P.startSwing();
      return;
    }

    const building = this.tool === 'hammer' && !this.held;
    const a = this.aim(building ? 7 : 3.4);
    this.aimed = a;
    let prompt = '';
    const K = (k, t) => `<span class="k">${k}</span>${t}`;
    const isTouch = inp.isTouch;
    const use = isTouch ? 'Use' : 'E', grab = isTouch ? 'Grab' : 'F', swing = isTouch ? 'Swing' : 'Click';

    // ----- carrying something -----
    if (this.held) {
      this.holdPose();
      const hp = this.held;
      if (hp.town && hp.origin && !hp.stolen && Math.hypot(hp.x - hp.origin.x, hp.z - hp.origin.z) > 14) this.noteTaking(hp);
      const spot = this.placeSpot(a);
      let into = a && a.kind === 'prop' && this.acceptsHeld(a.prop);
      if (a && a.kind === 'horse' && ['apple', 'carrot'].includes(this.held.type)) into = { label: `Feed ${a.horse.wild ? 'the wild horse' : a.horse.name}`, fn: () => this.horses.feed(a.horse) };
      if (into) { this.holdGhost.visible = false; prompt = K(use, into.label); }
      else if (spot) {
        if (this.holdGhost.geometry !== this.held.mesh.geometry) this.holdGhost.geometry = this.held.mesh.geometry;
        this.holdGhost.position.set(spot.x, spot.y, spot.z);
        this.holdGhost.rotation.set(0, spot.rot, 0);
        this.holdGhost.visible = true;
        prompt = K(use, 'Place');
      } else { this.holdGhost.visible = false; prompt = K(use, 'Drop'); }
      const pour = this.held.type === 'potion_growth' && a?.kind === 'ground' && a.plot?.crop && this.farming.stage(a.plot, this.now()) < 1;
      if (pour) prompt = K(use, 'Pour the growth tonic on the crop');
      else if (a?.kind === 'ground' && a.plot && !a.plot.crop && SEED_TO_CROP[this.held.type]) prompt = K(use, `Plant ${ITEMS[this.held.type].name.toLowerCase()}`);
      else if (a?.kind === 'ground' && ITEMS[this.held.type].tree && !a.plot) prompt += ' · ' + K(isTouch ? 'Eat/Plant' : 'Right click', 'Plant');
      prompt += ` · ${K(isTouch ? 'Throw' : 'G', 'Throw')} · ${K(isTouch ? 'Rotate' : 'R', 'Turn')}${ITEMS[this.held.type].bulky ? '' : ' · ' + K(isTouch ? 'Stash' : 'Q', 'Pack')}${ITEMS[this.held.type].food ? ' · ' + K(isTouch ? 'Eat/Plant' : 'Right click', 'Eat') : ''}`;
      if (ITEMS[this.held.type].cat === 'potion' && !pour) prompt += ` · ${K(isTouch ? 'Eat/Plant' : 'Right click', 'Drink')}`;
      if (hit('KeyE', 'Use') || hit('KeyF', 'Grab')) {
        if (pour) { const pl = a.plot; pl.planted -= 3; this.farming.dirty = true; const h = this.held; this.held = null; this.props.remove(h); this.player.setTool(this.tool); this.audio.splash(); this.ui.toast('The crop shoots up before your eyes.'); this.skills.add('farming', 4); }
        else if (a?.kind === 'ground' && a.plot && !a.plot.crop && SEED_TO_CROP[this.held.type]) this.plantHeld(a.plot);
        else if (into) into.fn();
        else if (spot) this.placeHeld(spot);
        else this.dropHeld();
        this.holdGhost.visible = false;
      } else if (hit('KeyG', 'Throw')) { this.throwHeld(); this.holdGhost.visible = false; }
      else if (hit('KeyQ', 'Stash')) { this.stashHeld(); this.holdGhost.visible = false; }
      else if (right) {
        if (ITEMS[this.held.type].cat === 'potion') { const h = this.held; this.held = null; this.noteTaking(h); this.props.remove(h); this.player.setTool(this.tool); this.audio.splash(); const r = this.alchemy.drink(h.type); if (r) this.ui.toast(r); }
        else if (ITEMS[this.held.type].food) { const r = this.eat(this.held.type, true); if (r) this.ui.toast(r); }
        else if (ITEMS[this.held.type].tree && a?.kind === 'ground') this.plantTree(a.point);
        this.holdGhost.visible = false;
      }
      this.ui.prompt(prompt);
      this.ui.crosshair(!!spot || into);
      return;
    }
    this.holdGhost.visible = false;

    // ----- building with the hammer -----
    if (building) {
      const spec = a && a.point && a.kind !== 'npc' && a.kind !== 'animal' ? this.building.plan(this.buildType, a, P.yaw, this.buildRot) : null;
      const cost = this.pieceCost(this.buildType);
      const afford = this.inv.has(cost);
      this.building.showGhost(spec, afford);
      prompt = `<b>${PIECES[this.buildType].name}</b> (${Object.entries(cost).map(([k, n]) => `<span class="${this.inv.count(k) >= n ? 'have' : 'need'}">${this.inv.count(k)}/${n} ${ITEMS[k].name.toLowerCase()}</span>`).join(', ')})<br>`;
      if (spec && !spec.ok) prompt += `<span class="bad">${esc(spec.why || 'Can\'t build here')}</span><br>`;
      prompt += `${K(swing, 'Build')} · ${K(isTouch ? 'Rotate' : 'R', 'Rotate')} · ${K('B', 'Pieces')}`;
      const target = a && a.kind === 'piece' ? a.piece : null;
      if (target && this.building.canEdit(target)) prompt += ` · ${K(isTouch ? 'Remove' : 'X', 'Take down ' + (PIECES[target.type]?.name || '').toLowerCase())}`;
      if ((inp.clicked) && spec) {
        if (!spec.ok) this.ui.toast(spec.why || 'Can\'t build there');
        else if (!afford) this.ui.toast('You don\'t have the materials.');
        else {
          const placed = this.building.add(spec);
          if (placed) {
            this.inv.takeAll(cost); this.audio.knock(); P.startSwing(); P.hitDone = true;
            this.goal('build:' + spec.type);
            this.skills.add('building', 3);
            const c = Building.center(placed);
            this.law.landUse(c.x, c.z, 'build');
            this.detail.invalidate();
            if (['wall', 'window', 'doorway', 'stonewall'].includes(spec.type)) this.goal('build:wall');
          }
        }
      }
      if ((hit('KeyX', 'Remove') || right) && target) {
        if (!this.building.canEdit(target)) this.ui.toast('That isn\'t yours to take down.');
        else {
          this.building.remove(target);
          for (const [k, n] of Object.entries(PIECES[target.type]?.cost || {})) this.give(k, n);
          this.audio.knock();
        }
      }
      if (hit('KeyE', 'Use') && a && a.kind === 'door') this.building.toggleDoor(a.door, P.pos.x, P.pos.z);
      this.ui.prompt(prompt);
      this.ui.crosshair(!!spec);
      return;
    }
    this.building.showGhost(null);

    // ----- hands or a tool -----
    const actions = this.describe(a);
    const dg = this.dungeons.near(P.pos);
    if (dg) actions.unshift({ key: 'E', label: `Enter ${esc(dg.name)}`, fn: () => this.dungeons.enter(dg) });
    const plc = this.places.near(P.pos);
    if (plc) actions.unshift({ key: 'E', label: plc.pool ? 'Bathe in the hot spring (6 gold)' : plc.type === 'shrine' ? `Pray at the ${esc(plc.name.toLowerCase())}` : 'Lay a hand on the carved stone', fn: () => this.places.use(plc) });
    if (this.dungeons.atExit(P.pos)) actions.unshift({ key: 'E', label: 'Climb back out', fn: () => this.dungeons.exit() });
    if (actions.length) prompt = actions.map((x) => K(x.key === 'E' ? use : x.key === 'F' ? grab : x.key === 'Click' ? swing : x.key, x.label)).join(' · ');
    if (a && a.kind === 'prop' && a.prop.def.station && !a.prop.def.container && !['counter', 'sign'].includes(a.prop.def.station)) {
      const d = a.prop.data;
      if (d?.queue?.length) prompt += `<br><small>Cooking: ${ITEMS[d.queue[0].out].name} ${Math.round(d.queue[0].t / d.queue[0].time * 100)}%</small>`;
      if (a.prop.def.fire) prompt += `<br><small>Firewood: ${Math.ceil((d?.fuel || 0) / 2)}</small>`;
    }
    this.ui.prompt(prompt);
    this.ui.crosshair(!!actions.length);
    for (const x of actions) {
      if ((x.key === 'E' && hit('KeyE', 'Use')) || (x.key === 'F' && hit('KeyF', 'Grab')) || (x.key === 'Right click' && right)) { x.fn(); break; }
    }
    // tool swing. With a weapon, keeping the button held after a swing winds up a power attack;
    // with a tool on a tree or a rock, holding just keeps on chopping.
    const C = this.combat;
    const kind = toolKind(this.tool);
    const fighting = WEAPONS[kind] && (!a || ['npc', 'bandit', 'animal', 'foe'].includes(a.kind) || kind === 'sword' || kind === 'knife');
    C.fighting = !!a && ['npc', 'bandit', 'animal', 'foe'].includes(a.kind);
    if (inp.clicked && !this.ui.panelOpen) {
      if (this.tool === 'fishing_rod') this.fish(a);
      else if (P.stamina > 2) P.startSwing();
    } else if (inp.mouseDown && P.swing === 0 && this.tool && this.tool !== 'fishing_rod' && !this.ui.panelOpen) {
      if (fighting) { C.charge += dt; if (C.charge > 0.2) this.hints.show('power'); }
      else if (P.stamina > 2) P.startSwing();
    }
    if (!inp.mouseDown && C.charge > 0) {
      if (C.charge >= 0.45 && P.stamina > 14 && P.swing === 0) P.startSwing(true);
      C.charge = 0;
    }
  }

  // what can be done to the thing in front of you
  describe(a) {
    const out = [];
    if (!a) return out;
    const tool = toolKind(this.tool);
    const add = (key, label, fn) => out.push({ key, label, fn });
    switch (a.kind) {
      case 'prop': {
        const p = a.prop, d = p.def;
        const use = this.useAction(p);
        if (use) add('E', use.label, use.fn);
        else if (!d.bulky) add('E', `Take ${d.name.toLowerCase()}`, () => this.takeProp(p));
        add('F', `Carry ${d.name.toLowerCase()}`, () => this.pickUp(p));
        if (p.type === 'log' && tool === 'axe') add('Click', 'Split into firewood', () => {});
        if (d.food && !use) add('Right click', 'Eat', () => { this.noteTaking(p); this.props.remove(p); this.eatEffects(d); });
        break;
      }
      case 'foe': {
        const f = a.foe;
        const sneak = this.stealth.sneakMult(f) > 1;
        add('Click', `${sneak ? '<b>Sneak attack</b> ' : 'Attack '}${esc(f.name)}`, () => {});
        break;
      }
      case 'bandit': {
        const b = a.bandit;
        if (b.dead) break;
        const sneak = this.stealth.sneakMult(b) > 1;
        add('Click', `${sneak ? '<b>Sneak attack</b> ' : 'Attack '}${esc(b.name)}`, () => {});
        break;
      }
      case 'horse': {
        const h = a.horse;
        if (h.owned) { add('E', `Ride ${esc(h.name)}`, () => this.player.mount(h)); add('F', `Tend to ${esc(h.name)} <small>(brush, saddlebags, rename)</small>`, () => this.horses.tend(h)); }
        else if (h.wild) add('E', `A wild ${COATS[h.coat].name} horse, ${this.horses.trait(h)[0]} <small>(hold an apple or carrot to win it over)</small>`, () => {});
        else add('E', `A ${COATS[h.coat].name} horse for sale, ${this.horses.trait(h)[0]} <small>(ask the stablemaster)</small>`, () => {});
        break;
      }
      case 'door': add('E', a.door.target ? 'Close door' : 'Open door', () => this.building.toggleDoor(a.door, this.player.pos.x, this.player.pos.z)); break;
      case 'npc': {
        const n = a.npc;
        if (n.down) {
          if (!n.searched) add('E', `Search ${esc(n.name)}${n.dead ? '\'s body' : '\'s pockets'}`, () => this.searchBody(n));
          else add('E', `${esc(n.name)} ${n.dead ? 'is dead' : 'is out cold'}`, () => {});
          if (!n.dead) add('Click', '<span class="bad">Strike again (this would kill)</span>', () => {});
          break;
        }
        if (n.hostile) { add('E', `<span class="bad">${n.name} is attacking you!</span> Talk them down`, () => this.talk.open(n)); break; }
        if (n.fleeT > 0 || (n.fear || 0) >= 6) { add('E', `${n.name} is frightened of you`, () => this.talk.open(n)); break; }
        if (n.pursue) { add('E', `Talk to the guard about your fine`, () => this.law.confront(n)); break; }
        const q = !n.visitor && (this.quests.forNpc(n).length || this.quests.deliverTo(n));
        add('E', `Talk to ${n.visitor ? 'customer' : n.name}${q ? ' <b>(quest)</b>' : ''}`, () => this.talk.open(n));
        if (this.player.crouch && !n.visitor && (n.aware || 0) < 0.6 && n.pose !== 'sleep') add('F', `<b>Pickpocket</b> ${esc(n.name)}`, () => this.stealth.pickpocket(n));
        else if (this.economy.isTrader(n) && !n.visitor) add('F', 'Trade', () => this.openTrade(n));
        break;
      }
      case 'animal': add('Click', `${a.animal.def.hunter || a.animal.angry ? 'Fight' : 'Hunt'} the ${a.animal.def.name}${tool && (DAMAGE[this.tool] ?? DAMAGE[tool]) >= 10 ? '' : ' <small>(a sword or axe works best)</small>'}`, () => {}); break;
      case 'nature': {
        const o = a.obj, def = NATURE[o.type];
        if (this.nature.canPick(o)) add('E', `Pick ${ITEMS[def.pick[0]].name.toLowerCase()}`, () => this.pickNature(o));
        if (def.tool) add('Click', def.tool === tool ? (def.tool === 'axe' ? (o.type === 'stump' ? 'Dig out stump' : `Chop ${def.name.toLowerCase()}`) : `Mine ${def.name.toLowerCase()}`) : `<span class="bad">${def.name}: needs ${def.tool === 'axe' ? 'an axe' : 'a pickaxe'}</span>`, () => {});
        break;
      }
      case 'piece': {
        const p = a.piece;
        if (p.type === 'board') add('E', 'Read the notice board', () => this.openBoard(this.world.townAt(p.x, p.z, 10)));
        else if (p.type === 'well') add('E', 'Drink from the well', () => { this.player.stamina = 100; this.audio.splash(); this.ui.toast('Cool, fresh water.'); });
        else if (p.type === 'stall') {
          const v = [...this.people.active].find((n) => n.stall && Math.hypot(n.stall.x - p.x, n.stall.z - p.z) < 1 && n.plan?.key === 'stall');
          if (v) add('E', `Buy from ${v.name}`, () => this.openTrade(v));
        }
        break;
      }
      case 'ground':
        if (a.plot) {
          const pl = a.plot, st = this.farming.stage(pl, this.now());
          if (pl.crop && st >= 1) add('E', `Harvest ${CROPS[pl.crop].name.toLowerCase()}`, () => this.harvest(pl));
          else if (pl.crop) add('E', `${CROPS[pl.crop].name}: ${Math.round(st * 100)}% grown`, () => {});
          else { const seed = this.firstSeed(); add('E', seed ? `Plant ${ITEMS[seed].name.toLowerCase()}` : 'Tilled soil (you have no seeds)', () => seed && this.plantFrom(pl, seed)); }
          if (tool === 'hoe' && pl.owner === 'player') add('Click', 'Fill the soil back in', () => {});
        } else if (tool === 'hoe' && this.farming.canTill(a.point.x, a.point.z)) add('Click', 'Till the soil', () => {});
        break;
      case 'water':
        add('E', 'Drink', () => { this.player.stamina = 100; this.audio.splash(); });
        if (tool === 'fishing_rod') add('Click', this.fishing ? 'Reel in' : 'Cast your line', () => {});
        break;
    }
    return out;
  }

  // a held item can go into some things: firewood into fires, ingredients into cooking, goods into chests/counters
  acceptsHeld(p) {
    const h = this.held, hd = h.def, d = p.def;
    if (h.type === 'firewood' && d.fire) return { label: `Add firewood to the ${d.name.toLowerCase()}`, fn: () => { this.stations.addFuel(p, 1); this.held = null; this.props.remove(h); this.player.setTool(this.tool); this.audio.thud(0.3); } };
    if (d.station && FIRE_STATIONS.has(d.station)) {
      const r = recipesAt(d.station).find((rc) => Object.keys(rc.in).length === 1 && rc.in[h.type]);
      if (r && r.in[h.type] === 1) return { label: `Cook into ${ITEMS[r.out].name.toLowerCase()}`, fn: () => { this.inv.add(h.type); const err = this.stations.start(p, r); if (err) { this.inv.take(h.type); this.ui.toast(err); return; } this.held = null; this.props.remove(h); this.player.setTool(this.tool); } };
    }
    if (d.container && !hd.bulky && (p.owner === 'player' || !p.town)) {
      return { label: `Put in the ${d.name.toLowerCase()}`, fn: () => { const items = this.stations.data(p).items = p.data.items || {}; items[h.type] = (items[h.type] || 0) + 1; this.held = null; this.props.remove(h); this.player.setTool(this.tool); this.audio.pop(); } };
    }
    return null;
  }

  // E on an object: furniture and workstations do something, the rest gets picked up
  useAction(p) {
    const d = p.def;
    if (d.station === 'workbench') return { label: 'Use workbench', fn: () => this.openStation(p) };
    if (d.station && FIRE_STATIONS.has(d.station)) return { label: `Use ${d.name.toLowerCase()}`, fn: () => this.openStation(p) };
    if (d.station === 'quern') return { label: 'Grind at the millstone', fn: () => this.openStation(p) };
    if (d.station === 'anvil') return { label: 'Forge at the anvil', fn: () => this.openStation(p) };
    if (d.station === 'tanning') return { label: 'Use the tanning rack', fn: () => this.openStation(p) };
    if (d.station === 'brewing') return { label: 'Use the brewing keg', fn: () => this.openStation(p) };
    if (d.station === 'alchemy') return { label: 'Use the alchemy table', fn: () => this.openAlchemy(p) };
    if (d.station === 'counter') {
      if (p.owner === 'player') return { label: 'Manage your shop', fn: () => this.openShop(p) };
      const keeper = [...this.people.active].find((n) => n.work && n.plan?.key === 'work' && Math.hypot(n.x - p.x, n.z - p.z) < 3);
      if (keeper && this.economy.isTrader(keeper)) return { label: `Trade with ${keeper.name}`, fn: () => this.openTrade(keeper) };
      return null;
    }
    if (d.station === 'sign') {
      if (p.data?.forSale) return { label: `House for sale: ${p.data.price} gold`, fn: () => this.openSale(p) };
      if (p.owner === 'player') return { label: 'Paint your shop sign', fn: () => this.openSign(p) };
      return null;
    }
    if (d.bed) return { label: 'Sleep', fn: () => this.openBed(p) };
    if (d.seat) return { label: 'Sit', fn: () => this.sitOn(p) };
    if (d.container) return { label: `Open ${d.name.toLowerCase()}`, fn: () => this.openContainer(p) };
    if (p.type === 'lantern') return { label: p.data?.off ? 'Light the lantern' : 'Put out the lantern', fn: () => { this.stations.data(p).off = !p.data.off; this.stations.lightT = 0; } };
    return null;
  }

  takeProp(p) {
    if (!this.inv.fits(p.type)) { this.ui.toast('Your pack is too heavy. Carry it instead (F).'); return; }
    this.noteTaking(p);
    this.props.remove(p);
    this.inv.add(p.type);
    this.audio.pop();
  }

  sitOn(p) {
    const at = new THREE.Vector3(p.x, p.y + 0.0, p.z);
    const P = this.player;
    const stand = P.pos.clone();
    P.sit(new THREE.Vector3(at.x, p.y + p.def.seat - 0.6, at.z), stand, p.rot + Math.PI);
  }

  // ----- tool impacts (called at the moment the swing lands) -----
  onSwingHit() {
    const a = this.aim(3.4), tool = toolKind(this.tool), P = this.player, S = this.skills;
    if (!a) return;
    if (a.kind === 'nature') {
      const o = a.obj, def = NATURE[o.type];
      if (!def.tool) return;
      if (def.tool !== tool) { this.ui.toast(def.tool === 'axe' ? 'You need an axe for that.' : 'You need a pickaxe for that.'); return; }
      const skill = tool === 'axe' ? 'woodcutting' : 'mining';
      if (tool === 'axe') this.audio.chop(); else this.audio.mine();
      this.nature.shake(o, P.pos.x, P.pos.z);
      o.hp -= S.power(skill) * this.alchemy.strengthMult() * (ITEMS[this.tool]?.power ?? 1);
      S.add(skill, 2);
      this.chips(a.point, tool === 'axe' ? [0.75, 0.6, 0.4] : [0.6, 0.6, 0.6]);
      if (tool === 'pickaxe' && o.hp > 0 && Math.random() < 0.3) this.props.pop(def.drops[0][0], a.point.x, a.point.y, a.point.z, 1.5);
      if (o.hp <= 0) {
        const fell = def.falls;
        const L = S.level(skill);
        this.nature.fell(o, P.pos.x, P.pos.z, (dir) => {
          if (fell && dir) {
            this.audio.crash();
            const n = def.drops.find((x) => x[0] === 'log')[1] + (L >= 8 ? 2 : L >= 4 ? 1 : 0) + (S.master('woodcutting') ? 1 : 0);
            if (S.master('woodcutting') && Math.random() < 0.15) this.props.pop('honeycomb', o.x, o.y + 1, o.z, 1.4);
            for (let k = 0; k < n; k++) {
              const dd = (1.6 + k * 1.8) * o.s;
              const x = o.x + dir.x * dd, z = o.z + dir.z * dd;
              const lg = this.props.spawn('log', x, this.props.surfaceAt(x, z, 0.2, o.y + 8) + 0.6, z, Math.atan2(-dir.z, dir.x) + (Math.random() - 0.5) * 0.3);
              lg.vy = -1;
            }
            for (const [it, m] of def.drops) if (it !== 'log') for (let k = 0; k < m; k++) this.props.pop(it, o.x + dir.x * 3 * o.s, o.y + 2, o.z + dir.z * 3 * o.s, 2);
            if (Math.random() < (def.sapling || 0)) this.props.pop(o.base === 'pine' ? 'pine_cone' : 'sapling', o.x + dir.x * 4, o.y + 2, o.z + dir.z * 4, 1.5);
            if (o.base === 'apple') for (let k = 0; k < 2; k++) this.props.pop('apple', o.x + dir.x * 4, o.y + 2, o.z + dir.z * 4, 2);
            this.goal('fell');
            S.add('woodcutting', Math.round(12 * o.s));
            this.stats.trees = (this.stats.trees || 0) + 1;
            this.law.landUse(o.x, o.z, 'fell');
          } else {
            const base = o.type === 'stump' || o.base !== o.type ? NATURE.stump.drops : def.drops;
            const mult = tool === 'pickaxe' ? (L >= 4 ? 0.9 : 0.6) : 1;
            for (const [it, m] of base) for (let k = 0; k < Math.max(1, Math.round(m * mult)); k++) this.props.pop(it, o.x, o.y + 0.8, o.z, 1.6);
            if (tool === 'pickaxe') {
              this.audio.crash();
              if (L >= 7 && o.type !== 'iron' && Math.random() < 0.35) this.props.pop('iron_ore', o.x, o.y + 0.8, o.z, 1.6);
              if (o.type === 'iron' && S.master('mining') && Math.random() < 0.3) { this.props.pop('silver_ore', o.x, o.y + 0.8, o.z, 1.6); this.ui.toast('A vein of silver!'); }
              if (o.y > 75 && Math.random() < 0.3 + L * 0.02) this.props.pop('quartz', o.x, o.y + 0.8, o.z, 1.6);
              S.add('mining', o.type === 'boulder' ? 14 : o.type === 'iron' ? 16 : 6);
            } else S.add('woodcutting', 3);
          }
        });
      }
      return;
    }
    if (a.kind === 'prop' && a.prop.type === 'log' && tool === 'axe') {
      const p = a.prop;
      this.audio.chop();
      p.chops = (p.chops || 0) + S.power('woodcutting');
      this.chips(a.point, [0.8, 0.66, 0.45]);
      S.add('woodcutting', 1);
      if (p.chops >= 2) {
        if (p.town) this.noteTaking(p);
        this.props.remove(p);
        for (let k = 0; k < 3; k++) this.props.pop('firewood', p.x, p.y + 0.4, p.z, 1.2);
        S.add('woodcutting', 3);
      }
      return;
    }
    const dmg = (DAMAGE[this.tool] ?? DAMAGE[tool] ?? 4) * (1 + (S.level('combat') - 1) * 0.08) * this.alchemy.strengthMult() * (1 + this.perk('damage')) * (a.kind === 'foe' ? 1 : this.alchemy.baneMult(false));
    if (a.kind === 'animal') {
      if (this.animals.hit(a.animal, this.combat.onHit(a.animal, dmg))) this.stats.hunted = (this.stats.hunted || 0) + 1;
      else S.add('combat', 1);
      return;
    }
    if (a.kind === 'npc') { const m = this.stealth.sneakMult(a.npc); if (m > 1) { this.ui.toast(`Sneak attack! ×${m.toFixed(1)}`); this.skills.add('stealth', 4); } this.people.strike(a.npc, this.combat.onHit(a.npc, dmg) * m); return; }
    if (a.kind === 'bandit') { if (this.combat.guarded(a.bandit)) return; this.bandits.hit(a.bandit, this.combat.onHit(a.bandit, dmg)); return; }
    if (a.kind === 'foe') {
      if (this.combat.guarded(a.foe)) return;
      const und = a.foe.undead;
      this.foes.hit(a.foe, this.combat.onHit(a.foe, dmg * (und ? VS_UNDEAD[tool] || 1 : 1) * this.alchemy.baneMult(und)));
      return;
    }
    // ore veins underground: chip away with a pickaxe
    if (a.kind === 'prop' && a.prop.def.vein) {
      const p = a.prop;
      if (tool !== 'pickaxe') { this.ui.toast('You need a pickaxe to break that.'); return; }
      this.audio.mine(); this.chips(a.point, [0.6, 0.6, 0.6]);
      p.hits = (p.hits || 0) + S.power('mining');
      S.add('mining', 3);
      if (Math.random() < 0.45) this.props.pop(p.def.vein === 'gem' ? (Math.random() < 0.5 ? 'gem' : 'amethyst') : p.def.vein, a.point.x, a.point.y, a.point.z, 1.4);
      if (p.hits >= 5) { this.audio.crash(); this.props.remove(p); this.props.pop(p.def.vein === 'gem' ? 'gem' : p.def.vein, p.x, p.y + 0.6, p.z, 1.4); S.add('mining', 12); }
      return;
    }
    if (a.kind === 'prop' && tool && tool !== 'hoe') {
      // knock it about
      const p = a.prop;
      if (p.def.w < 40) { this.props.wake(p); const f = new THREE.Vector3(); this.camera.getWorldDirection(f); p.vx = f.x * 3; p.vz = f.z * 3; p.vy = 2; this.audio.knock(); if (p.town) this.noteTaking(p, 'carry'); }
      return;
    }
    if (a.kind === 'ground' && tool === 'hoe') {
      if (this.places.dig(a.point)) return;
      if (a.plot) {
        if (a.plot.owner === 'player') { this.farming.plots.delete(`${a.plot.i},${a.plot.j}`); this.farming.dirty = true; this.detail.invalidate(); this.audio.thud(0.4); }
        else { this.law.landUse(a.point.x, a.point.z, 'till'); this.ui.toast('That\'s the town\'s field.'); }
        return;
      }
      if (!this.farming.canTill(a.point.x, a.point.z)) { this.ui.toast('You can\'t dig here.'); return; }
      this.farming.till(a.point.x, a.point.z);
      this.law.landUse(a.point.x, a.point.z, 'till');
      this.detail.invalidate();
      S.add('farming', 2);
      this.audio.thud(0.5);
      this.chips(a.point, [0.35, 0.25, 0.15]);
      return;
    }
    if (a.kind === 'piece' || a.kind === 'door') this.audio.knock();
  }

  // little flying chips when you hit something
  chips(pt, col) {
    if (!this.chipGeo) { this.chipGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06); this.chipList = []; }
    for (let k = 0; k < 6; k++) {
      const m = new THREE.Mesh(this.chipGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(...col) }));
      m.position.copy(pt);
      m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4);
      m.userData.life = 0.8;
      this.scene.add(m);
      this.chipList.push(m);
    }
  }

  updateChips(dt) {
    if (!this.chipList) return;
    for (let i = this.chipList.length - 1; i >= 0; i--) {
      const m = this.chipList[i];
      m.userData.life -= dt;
      m.userData.v.y -= 15 * dt;
      m.position.addScaledVector(m.userData.v, dt);
      m.rotation.x += dt * 8;
      if (m.userData.life <= 0) { this.scene.remove(m); m.material.dispose(); this.chipList.splice(i, 1); }
    }
  }

  pickNature(o) {
    const [it, n] = NATURE[o.type].pick;
    this.nature.pick(o);
    this.give(it, n);
    this.audio.pop();
    if (NATURE[o.type].sting) {
      // a smoky torch keeps the bees calm
      if (toolKind(this.tool) === 'torch') this.ui.toast('The smoke from your torch keeps the bees drowsy.');
      else { this.player.hurt(4, 'bees'); this.ui.toast('The bees don\'t like that! (A lit torch would calm them.)'); }
    }
  }

  // ----- farming -----
  firstSeed() { return ['wheat_seeds', 'carrot_seeds', 'potato'].find((s) => this.inv.count(s)); }
  plantFrom(pl, seed) { if (!this.inv.take(seed)) return; this.farming.plant(pl, SEED_TO_CROP[seed], this.now()); this.audio.pop(); this.goal('plant'); this.skills.add('farming', 3); }
  plantHeld(pl) {
    const h = this.held; this.held = null; this.props.remove(h); this.player.setTool(this.tool);
    this.farming.plant(pl, SEED_TO_CROP[h.type], this.now()); this.audio.pop(); this.goal('plant'); this.skills.add('farming', 3);
  }
  plantTree(pt) {
    const h = this.held;
    if (!['grass', 'forest'].includes(this.world.groundAt(pt.x, pt.z))) { this.ui.toast('It won\'t grow here.'); return; }
    this.held = null; this.props.remove(h); this.player.setTool(this.tool);
    this.nature.plant(ITEMS[h.type].tree === 'pine' ? 'pine' : Math.random() < 0.3 ? 'apple' : ['oak', 'birch'][Math.floor(Math.random() * 2)], pt.x, pt.z, this.sky.day);
    this.ui.toast('You plant it. It will be a young tree in a couple of days.');
    this.goal('plant');
  }
  harvest(pl) {
    if (pl.owner === 'town') this.law.crime('theft', { x: pl.x, z: pl.z, value: 6 });
    const out = this.farming.harvest(pl);
    const bonus = (Math.random() < this.skills.chance('farming', 0.05) ? 1 : 0) + (this.skills.master('farming') ? 1 : 0);
    for (const [it, n] of out) for (let k = 0; k < n + (it === out[0][0] ? bonus : 0); k++) this.props.pop(it, pl.x, pl.y + 0.4, pl.z, 1.2);
    this.skills.add('farming', 8);
    this.audio.pop();
    this.stats.harvested = (this.stats.harvested || 0) + 1;
  }

  // ----- fishing -----
  fish(a) {
    const f = this.fishing;
    if (f) {
      // reel in
      this.scene.remove(f.bob); this.scene.remove(f.line);
      this.fishing = null;
      if (f.bite > 0) {
        // what bites depends on the hour, the weather, the water and your skill
        const L = this.skills.level('fishing'), r = Math.random(), night = this.sky.night > 0.5, wet = this.weather?.raining;
        const sea = this.world.height(f.pt.x + 30, f.pt.z) < -3 && this.world.height(f.pt.x - 30, f.pt.z) < -3;
        let kind = 'raw_fish';
        const ang = this.skills.master('fishing') ? 2 : 1;
        if (wet && r < (0.012 + L * 0.003) * ang) kind = 'golden_carp';
        else if (r < (0.05 + L * 0.006) * ang) kind = 'pike';
        else if (night && r < 0.35) kind = 'eel';
        else if (!night && !sea && r < 0.3) kind = 'trout';
        const two = kind === 'raw_fish' && L >= 5 && Math.random() < 0.25;
        this.give(kind, two ? 2 : 1); this.audio.splash(); this.stats.fish = (this.stats.fish || 0) + 1;
        this.stats.catches = this.stats.catches || {};
        this.stats.catches[kind] = (this.stats.catches[kind] || 0) + 1;
        this.skills.add('fishing', kind === 'golden_carp' ? 80 : kind === 'pike' ? 30 : 12);
        this.ui.toast(kind === 'golden_carp' ? 'A golden carp! It shines like a coin in the rain. Folk will pay a fortune for this.' : kind === 'pike' ? 'A pike! A long green brute, and it fought all the way.' : kind === 'eel' ? 'An eel, wriggling in the dark.' : kind === 'trout' ? 'A speckled trout!' : two ? 'Two fish on one line!' : 'You caught a fish!');
      }
      else this.ui.toast(f.state === 'wait' ? 'Too soon. Wait for a bite.' : 'It got away.');
      return;
    }
    // cast toward the water you are facing (up to ~18 m away)
    const cam = this.camera, yaw = this.player.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let pt = null;
    for (let d = 3; d <= 18 && !pt; d += 0.75) {
      const x = cam.position.x + fx * d, z = cam.position.z + fz * d;
      if (this.world.height(x, z) < WATER - 0.25) pt = new THREE.Vector3(x, WATER, z);
    }
    if (!pt) { this.ui.toast('Face the water to cast your line.'); return; }
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshLambertMaterial({ color: 0xdd3322 }));
    bob.position.copy(pt);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([cam.position, pt]), new THREE.LineBasicMaterial({ color: 0xdddddd }));
    this.scene.add(bob); this.scene.add(line);
    const fl = this.skills.level('fishing');
    this.fishing = { bob, line, pt, state: 'wait', t: (3 + Math.random() * 7) * Math.max(0.4, 1 - (fl - 1) * 0.05) * (this.weather?.raining ? 0.65 : 1), bite: 0 };
    this.audio.plop();
    this.player.startSwing(); this.player.hitDone = true;
  }

  updateFishing(dt) {
    const f = this.fishing;
    if (!f) return;
    if (this.tool !== 'fishing_rod' || f.pt.distanceTo(this.player.pos) > 25) { this.scene.remove(f.bob); this.scene.remove(f.line); this.fishing = null; return; }
    f.t -= dt;
    if (f.state === 'wait' && f.t <= 0) { f.state = 'bite'; f.bite = 1.3 + (this.skills.level('fishing') - 1) * 0.1; this.audio.plop(); this.ui.toast('A bite! Click now!'); }
    else if (f.state === 'bite') { f.bite -= dt; if (f.bite <= 0) { f.state = 'wait'; f.t = 3 + Math.random() * 6; f.bite = 0; } }
    f.bob.position.y = WATER + Math.sin(this.time * 3) * 0.02 - (f.state === 'bite' ? 0.08 + Math.sin(this.time * 30) * 0.04 : 0);
    const tip = this.camera.position.clone().add(new THREE.Vector3(0.3, -0.1, -0.9).applyQuaternion(this.camera.quaternion)).add(new THREE.Vector3(0, 0.8, 0));
    f.line.geometry.setFromPoints([tip, f.bob.position]);
  }

  // ---------------- panels ----------------
  reqHtml(req) {
    return Object.entries(req).map(([k, n]) => `<span class="${this.inv.count(k) >= n ? 'have' : 'need'}">${this.inv.count(k)}/${n} ${esc(ITEMS[k].name.toLowerCase())}</span>`).join(', ');
  }

  openInventory() {
    const hand = RECIPES.filter((r) => r.at === 'hand');
    this.ui.open({
      id: 'inv', title: 'Backpack',
      sub: () => `${this.inv.weight().toFixed(1)} / ${this.inv.capacity} kg · ${this.gold} gold · Food ${Math.round(this.player.hunger)}%`,
      body: () => {
        const list = this.inv.list();
        return `<div class="cols"><div><h3>Carrying</h3>${list.length ? list.map((id) => {
          const d = ITEMS[id];
          return `<div class="row"><span class="name">${esc(d.name)} ×${this.inv.count(id)}<small>${d.w} kg each · worth ${d.value}g${d.food ? ` · food +${d.food}` : ''}</small></span><span class="btns">${d.gear ? `<button class="btn primary" data-act="wearg" data-arg="${id}">Wear</button>` : ''}${d.cat === 'potion' ? `<button class="btn primary" data-act="drink" data-arg="${id}">Drink</button>` : ''}${d.book ? `<button class="btn primary" data-act="read" data-arg="${id}">Read</button>` : ''}${d.map ? `<button class="btn primary" data-act="readmap" data-arg="${id}">Read</button>` : ''}${REAGENTS[id] && !d.food ? `<button class="btn" data-act="taste" data-arg="${id}">Taste</button>` : ''}${id === 'leather_pack' ? `<button class="btn primary" data-act="wear" data-arg="${id}">Wear</button>` : ''}${d.food ? `<button class="btn" data-act="eat" data-arg="${id}">${d.drink ? 'Drink' : 'Eat'}</button>` : ''}${d.tool ? `<button class="btn" data-act="equip" data-arg="${id}">Equip</button>` : ''}<button class="btn" data-act="hold" data-arg="${id}" ${this.held ? 'disabled' : ''}>Hold</button><button class="btn" data-act="drop" data-arg="${id}">Drop</button></span></div>`;
        }).join('') : '<p class="note">Empty.</p>'}</div>
        <div><h3>Make by hand</h3>${hand.map((r, i) => this.recipeRow(r, i, 'craft', 'Make')).join('')}
        <p class="note">A workbench makes planks, furniture and workstations; an anvil forges tools; a furnace smelts ore. Skills (K) unlock more as they grow.</p>
        <h3>Your life so far</h3><p class="note">${this.statsText()}</p></div></div>`;
      },
      actions: {
        eat: (id) => this.eat(id),
        equip: (id) => { this.tool = id; this.player.setTool(id); this.ui.closePanel(); },
        hold: (id) => { const r = this.takeOut(id); if (!r) this.ui.closePanel(); return r; },
        drop: (id) => { if (!this.inv.take(id)) return null; const p = this.player.pos; this.props.pop(id, p.x - Math.sin(this.player.yaw), p.y + 1, p.z - Math.cos(this.player.yaw), 0.5); if (TOOLS.includes(id) && this.tool === id && !this.inv.count(id)) { this.tool = null; this.player.setTool(null); } return null; },
        craft: (i) => { const r = hand[+i]; return this.stations.craft(r, null); },
        wearg: (id) => this.equip(id),
        read: (id) => { this.readBook(ITEMS[id].book); return null; },
        readmap: () => { this.places?.readMap(); return null; },
        drink: (id) => { if (!this.inv.take(id)) return null; this.audio.splash(); return this.alchemy.drink(id); },
        taste: (id) => { if (!this.inv.take(id)) return null; this.audio.eat(); return this.alchemy.taste(id); },
        wear: () => { this.inv.take('leather_pack'); this.gear = { ...(this.gear || {}), pack: true }; this.inv.capacity = PACK_CARRY; this.ui.toast('You can carry much more now.'); return null; },
      },
    });
  }

  // a recipe line, greyed out until you have the skill and the materials
  recipeRow(r, i, act, verb) {
    const okLvl = this.skills.meets(r);
    const need = okLvl ? '' : ` · <span class="need">needs ${SKILLS[r.skill].name} ${r.lvl}</span>`;
    return `<div class="row"><span class="name">${esc(ITEMS[r.out].name)}${r.n > 1 ? ' ×' + r.n : ''}<small>${this.reqHtml(r.in)}${need}${ITEMS[r.out].bulky ? ' · carry it away in your arms' : ''}${r.time ? ` · ${Math.round(r.time * (r.skill === 'cooking' ? this.skills.cookSpeed() : 1))}s` : ''}</small></span><span class="btns"><button class="btn primary" data-act="${act}" data-arg="${i}" ${this.inv.has(r.in) && okLvl ? '' : 'disabled'}>${verb}</button></span></div>`;
  }

  statsText() {
    const s = this.stats;
    const parts = [`Day ${this.sky.day + 1}`, `${s.trees || 0} trees felled`, `${s.crafted || 0} things made`, `${s.cooked || 0} meals cooked`, `${s.sales || 0} sales in your shops`, `${s.jobs || 0} jobs done`];
    return parts.join(' · ');
  }

  openStation(p) {
    const st = p.def.station;
    const list = recipesAt(st);
    const fire = FIRE_STATIONS.has(st);
    this.ui.open({
      id: 'station', title: p.def.name,
      sub: () => fire ? `Firewood: ${Math.ceil((p.data?.fuel || 0) / 2)} (you have ${this.inv.count('firewood')})` : st === 'workbench' || st === 'anvil' ? 'Things you make appear on the bench, or in your pack' : TIMED_STATIONS.has(st) ? 'Takes a little while. The result appears on top.' : '',
      body: () => {
        const q = p.data?.queue || [];
        return `${fire ? `<div class="row"><span class="name">Fuel<small>Each piece of firewood cooks a couple of dishes.</small></span><span class="btns"><button class="btn" data-act="fuel" data-arg="1" ${this.inv.count('firewood') ? '' : 'disabled'}>Add 1</button><button class="btn" data-act="fuel" data-arg="5" ${this.inv.count('firewood') >= 5 ? '' : 'disabled'}>Add 5</button></span></div>` : ''}
        ${q.length ? `<h3>${st === 'brewing' ? 'Brewing' : st === 'tanning' ? 'Curing' : st === 'furnace' ? 'Smelting' : 'Cooking'}</h3>${q.map((j) => `<div class="row"><span class="name">${esc(ITEMS[j.out].name)}${j.n > 1 ? ' ×' + j.n : ''}<div class="progress"><i style="width:${Math.min(100, j.t / j.time * 100)}%"></i></div></span></div>`).join('')}` : ''}
        <h3>${st === 'workbench' || st === 'anvil' ? 'Make' : 'Recipes'}</h3>
        ${list.map((r, i) => this.recipeRow(r, i, 'make', st === 'workbench' || st === 'anvil' ? 'Make' : st === 'brewing' ? 'Brew' : st === 'tanning' ? 'Cure' : st === 'quern' ? 'Grind' : st === 'furnace' ? 'Smelt' : 'Cook')).join('')}`;
      },
      actions: {
        fuel: (n) => { n = Math.min(+n, this.inv.count('firewood')); this.inv.take('firewood', n); this.stations.addFuel(p, n); },
        make: (i) => {
          const r = list[+i];
          if (st === 'workbench' || st === 'anvil') { const e = this.stations.craft(r, p); if (!e) this.goal('craft:' + r.out); return e; }
          return this.stations.start(p, r);
        },
      },
      onOpen: () => { if (this._liveT) clearInterval(this._liveT); this._liveT = setInterval(() => { if (this.ui.panelDef?.id === 'station') this.ui.refresh(); else clearInterval(this._liveT); }, 500); },
    });
  }

  openContainer(p) {
    const d = this.stations.data(p);
    if (!d.items) d.items = p.town && p.town !== 'bandits' && p.owner !== 'player' ? this.towns.rollContents(p) : {};
    const theirs = p.town && p.owner !== 'player' && p.town !== 'bandits';
    this.ui.open({
      id: 'box', title: p.def.name,
      sub: d.cache ? 'Left out here for you.' : theirs ? 'This belongs to someone in town.' : 'Your storage',
      body: () => `<div class="cols"><div><h3>Inside</h3>${Object.keys(d.items).length ? Object.entries(d.items).map(([id, n]) => `<div class="row"><span class="name">${esc(ITEMS[id].name)} ×${n}</span><span class="btns"><button class="btn" data-act="take" data-arg="${id}">Take</button><button class="btn" data-act="takeall" data-arg="${id}">All</button></span></div>`).join('') : '<p class="note">Empty.</p>'}</div>
        <div><h3>Your pack</h3>${this.inv.list().filter((id) => !ITEMS[id].bulky).map((id) => `<div class="row"><span class="name">${esc(ITEMS[id].name)} ×${this.inv.count(id)}</span><span class="btns"><button class="btn" data-act="put" data-arg="${id}">Put</button><button class="btn" data-act="putall" data-arg="${id}">All</button></span></div>`).join('') || '<p class="note">Nothing to store.</p>'}</div></div>`,
      actions: {
        take: (id) => this.moveOut(d.items, id, 1, p),
        takeall: (id) => this.moveOut(d.items, id, d.items[id], p),
        put: (id) => { this.inv.take(id); d.items[id] = (d.items[id] || 0) + 1; },
        putall: (id) => { const n = this.inv.count(id); this.inv.take(id, n); d.items[id] = (d.items[id] || 0) + n; },
      },
    });
  }

  moveOut(items, id, n, p) {
    for (let k = 0; k < n; k++) {
      if (!this.inv.fits(id)) return 'Your pack is full';
      this.inv.add(id); items[id]--;
      if (!items[id]) { delete items[id]; break; }
    }
    if (p?.town && p.owner !== 'player') this.law.crime('theft', { x: p.x, z: p.z, town: this.world.towns.find((t) => t.id === p.town), value: ITEMS[id].value * n });
    return null;
  }

  openShop(p) {
    const d = this.stations.data(p);
    this.business.shops();
    const s = d.shop, items = d.items;
    this.ui.open({
      id: 'shop', title: () => s.name,
      sub: () => `${s.open ? '<span class="have">Open</span>' : '<span class="need">Closed</span>'} · customers come 7:00–21:00 · reputation ${Math.round(s.rep * 100)}`,
      body: () => {
        const appeal = this.business.appeal({ counter: p, info: s, items });
        return `<div class="field"><input id="shop-name" type="text" maxlength="40" value="${esc(s.name)}" /><button class="btn" data-act="name">Rename</button><button class="btn primary" data-act="open">${s.open ? 'Close shop' : 'Open shop'}</button></div>
        <div><span class="stat">Till: <b>${s.till}g</b></span><span class="stat">Sold: <b>${s.sold}</b></span><span class="stat">Prices: <b>${Math.round(s.markup * 100)}%</b> of value</span><span class="stat">Draw: <b>${appeal.toFixed(2)}</b></span></div>
        <div class="dlg-opts"><button class="btn" data-act="collect" ${s.till ? '' : 'disabled'}>Collect ${s.till}g</button><button class="btn" data-act="price" data-arg="-0.1">Cheaper</button><button class="btn" data-act="price" data-arg="0.1">Dearer</button></div>
        <h3>Staff</h3>${(d.staff || []).length ? d.staff.map((w) => { const n = this.towns.people.find((q) => q.id === w.npc); return `<div class="row"><span class="name">${esc(n?.name || 'Worker')}<small>${esc(ROLES[w.role].name)} · ${w.wage}g a day</small></span><span class="btns"><button class="btn" data-act="letgo" data-arg="${w.npc}">Let go</button></span></div>`; }).join('') : '<p class="note">No one works here yet. Talk to townsfolk and ask "Would you work for me?" to hire a shopkeeper, a cook or a farmhand. Wages are paid each morning, from the till first.</p>'}
        <p class="note">Customers buy what is stocked here. Cooked dishes sell best. More customers come if you're in or near a town or road, keep your prices fair, have seats nearby (chairs, stools, benches), a shop sign, and a little decoration. Sales continue while you're away.</p>
        <div class="cols"><div><h3>For sale</h3>${Object.keys(items).length ? Object.entries(items).map(([id, n]) => `<div class="row"><span class="name">${esc(ITEMS[id].name)} ×${n}<small>${Math.max(1, Math.round(ITEMS[id].value * s.markup))}g each</small></span><span class="btns"><button class="btn" data-act="take" data-arg="${id}">Take back</button></span></div>`).join('') : '<p class="note">Nothing stocked.</p>'}</div>
        <div><h3>Your pack</h3>${this.inv.list().filter((id) => !ITEMS[id].bulky && ITEMS[id].cat !== 'tool').map((id) => `<div class="row"><span class="name">${esc(ITEMS[id].name)} ×${this.inv.count(id)}</span><span class="btns"><button class="btn" data-act="put" data-arg="${id}">Stock 1</button><button class="btn" data-act="putall" data-arg="${id}">All</button></span></div>`).join('') || '<p class="note">Nothing to stock.</p>'}</div></div>`;
      },
      actions: {
        name: () => { const v = document.getElementById('shop-name').value.trim(); if (v) s.name = v.slice(0, 40); },
        open: () => { s.open = !s.open; if (s.open) this.goal('shop'); },
        collect: () => { this.gold += s.till; s.till = 0; this.audio.coins(); },
        letgo: (id) => { const n = this.towns.people.find((q) => q.id === id); if (n) this.business.dismiss(n); },
        price: (v) => { s.markup = Math.max(0.6, Math.min(2.5, +(s.markup + +v).toFixed(2))); },
        take: (id) => this.moveOut(items, id, 1),
        put: (id) => { this.inv.take(id); items[id] = (items[id] || 0) + 1; },
        putall: (id) => { const n = this.inv.count(id); this.inv.take(id, n); items[id] = (items[id] || 0) + n; },
      },
      after: (body) => { const inp = body.querySelector('#shop-name'); inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { s.name = inp.value.trim().slice(0, 40) || s.name; this.ui.refresh(); } }; },
    });
  }

  openSign(p) {
    const shop = this.business.shops().filter((s) => Math.hypot(s.counter.x - p.x, s.counter.z - p.z) < 30).sort((a, b) => Math.hypot(a.counter.x - p.x, a.counter.z - p.z) - Math.hypot(b.counter.x - p.x, b.counter.z - p.z))[0];
    if (!shop) { this.ui.toast('A sign advertises a shop counter nearby. Place a counter first.'); return; }
    this.openShop(shop.counter);
  }

  openTrade(n) {
    if (n.hostile || n.down) return;
    if ((n.disposition || 0) <= -4 || this.law.repOf(n.town) <= -20) {
      this.people.say(n, ['I don\'t trade with the likes of you.', 'Your coin\'s no good here.', 'Go away. I won\'t serve you.'][Math.floor(Math.random() * 3)]);
      return;
    }
    const E = this.economy;
    const stock = this.economy.stockFor(n);
    const shop = this.economy.shopOf(n);
    this.people.talking = n;
    this.ui.open({
      id: 'trade', title: `Trading with ${n.name}`,
      sub: () => `You have ${this.gold} gold · pack ${this.inv.weight().toFixed(0)}/${this.inv.capacity} kg · you are ${this.law.repWord(n.town)} here`,
      body: () => `<div class="cols"><div><h3>Buy</h3>${Object.entries(stock).filter(([, q]) => q > 0).map(([id, q]) => `<div class="row"><span class="name">${esc(ITEMS[id].name)}<small>${q} in stock${ITEMS[id].bulky ? ' · you carry it out' : ''}</small></span><span class="btns"><button class="btn primary" data-act="buy" data-arg="${id}" ${this.gold >= E.priceBuy(n, id) ? '' : 'disabled'}>${E.priceBuy(n, id)}g</button></span></div>`).join('') || '<p class="note">Sold out today.</p>'}</div>
        <div><h3>Sell</h3>${this.inv.list().filter((id) => this.economy.willBuy(n, id)).map((id) => `<div class="row"><span class="name">${esc(ITEMS[id].name)} ×${this.inv.count(id)}</span><span class="btns"><button class="btn" data-act="sell" data-arg="${id}">${E.priceSell(n, id)}g</button><button class="btn" data-act="sellall" data-arg="${id}">All</button></span></div>`).join('') || `<p class="note">${shop === 'store' ? 'You have nothing to sell.' : 'Nothing they want. The general store buys anything.'}</p>`}</div></div>`,
      actions: {
        buy: (id) => this.economy.buy(n, id),
        sell: (id) => { const e = this.economy.sell(n, id); if (!e) this.goal('sell'); return e; },
        sellall: (id) => { let c = this.inv.count(id); while (c-- > 0) this.economy.sell(n, id); this.goal('sell'); return null; },
      },
      onClose: () => { if (this.people.talking === n) this.people.talking = null; },
    });
  }

  openBoard(t) {
    if (!t) return;
    const list = () => this.economy.contracts.get(t.id) || [];
    this.ui.open({
      id: 'board', title: `${t.name} notice board`, sub: 'Bring what is asked for and get paid on the spot. New notices each morning.',
      body: () => `${list().map((c, i) => `<div class="row"><span class="name">${esc(c.from)} wants ${c.n} × ${esc(ITEMS[c.item].name)}<small>You have ${this.inv.count(c.item)}</small></span><span class="btns"><button class="btn primary" data-act="deliver" data-arg="${i}" ${this.inv.count(c.item) >= c.n ? '' : 'disabled'}>Deliver · ${c.reward}g</button></span></div>`).join('') || '<p class="note">All done for today. Check back tomorrow.</p>'}
        ${this.towns.byTown.get(t.id)?.houses.some((h) => h.forSale && h.owner !== 'player') ? '<p class="note">There are empty houses for sale in town: look for the signs by their doors, or ask the reeve at the town hall.</p>' : ''}`,
      actions: { deliver: (i) => { const e = this.economy.deliver(list()[+i]); if (!e) this.goal('job'); return e; } },
    });
  }

  openHouses(t) {
    const info = this.towns.byTown.get(t.id);
    const houses = info.houses.filter((h) => h.forSale && h.owner !== 'player');
    this.ui.open({
      id: 'houses', title: `Houses for sale in ${t.name}`,
      body: () => houses.filter((h) => h.owner !== 'player').map((h, i) => `<div class="row"><span class="name">${h.w * 3} × 6 m house, ${h.floors} floor${h.floors > 1 ? 's' : ''}<small>Look for the sign by its door</small></span><span class="btns"><button class="btn primary" data-act="buy" data-arg="${i}" ${this.gold >= h.price ? '' : 'disabled'}>Buy · ${h.price}g</button></span></div>`).join('') || '<p class="note">Nothing for sale.</p>',
      actions: { buy: (i) => this.buyHouse(houses[+i]) },
    });
  }

  openSale(p) {
    const h = this.building.houses.get(p.data.forSale);
    if (!h || h.owner === 'player') return;
    this.ui.open({
      id: 'sale', title: 'For sale', sub: `${this.world.towns.find((t) => t.id === h.town).name}`,
      body: () => `<p class="note">A ${h.w * 3} × 6 m house with ${h.floors} floor${h.floors > 1 ? 's' : ''}. Yours to live in, furnish, remodel or turn into a shop.</p><div class="row"><span class="name">Price<small>You have ${this.gold} gold</small></span><span class="btns"><button class="btn primary" data-act="buy" ${this.gold >= h.price ? '' : 'disabled'}>Buy · ${h.price}g</button></span></div>`,
      actions: { buy: () => { const e = this.buyHouse(h); if (!e) this.ui.closePanel(); return e; } },
    });
  }

  buyHouse(h) {
    if (this.gold < h.price) return 'Not enough gold';
    this.gold -= h.price;
    h.owner = 'player';
    this.audio.coins();
    // everything inside is yours now; the sign comes down
    for (const p of [...this.props.list]) {
      if (p.data?.forSale === h.id) { this.props.remove(p); continue; }
      const c = h.center;
      if (Math.abs(p.x - c.x) < h.w * 1.5 + 0.5 && Math.abs(p.z - c.z) < 3.5 && p.town === h.town) { p.owner = 'player'; p.town = null; }
    }
    this.ui.toast('The house is yours! Sleep in its bed to make it your home.');
    return null;
  }

  openBed(p) {
    const h = this.sky.hour;
    const night = h >= 19 || h < 6;
    const theirs = p.town && p.owner !== 'player';
    this.ui.open({
      id: 'bed', title: 'Bed', sub: theirs ? 'Someone else\'s bed…' : 'Rest here',
      body: () => `<div class="row"><span class="name">${night ? 'Sleep until morning' : 'Take a nap (3 hours)'}<small>Restores health and stamina${theirs ? '' : ', and makes this bed your home'}</small></span><span class="btns"><button class="btn primary" data-act="sleep">Sleep</button></span></div>`,
      actions: { sleep: () => { if (!theirs) this.home = { x: p.x, y: p.y + 0.6, z: p.z }; this.ui.closePanel(); this.sleep(night, theirs ? null : p); } },
    });
  }

  sleep(full) {
    const fade = $('#fade');
    // not with someone coming at you
    if (this.crowd.gather().some((e) => Math.hypot(e.o.x - this.player.pos.x, e.o.z - this.player.pos.z) < 40)) { this.ui.toast('You can\'t rest with enemies nearby.'); return false; }
    if (this.sleeping) return false;
    this.sleeping = true;
    fade.classList.add('on');
    setTimeout(() => {
      const target = full ? (this.sky.hour >= 6 ? 24 - this.sky.hour + 6.5 : 6.5 - this.sky.hour) : 3;
      this.passTime(target);
      this.sleeping = false;
      this.player.health = this.player.maxHealth; this.player.stamina = 100;
      this.player.hunger = Math.max(5, this.player.hunger - target * 2);
      fade.classList.remove('on');
      this.ui.toast(full ? `Good morning! Day ${this.sky.day + 1}.` : 'You wake up refreshed.');
      this.save();
    }, 700);
    return true;
  }

  passTime(hours) {
    let left = hours;
    while (left > 0) {
      const step = Math.min(left, 0.5);
      this.sky.hour += step;
      left -= step;
      if (this.sky.hour >= 24) { this.sky.hour -= 24; this.sky.day++; this.newDay(); }
      // shops keep trading while time passes
      this.business.update(step * this.sky.minutesPerDay * 60 / 24, this.sky.hour);
    }
    for (const info of this.towns.byTown.values()) if (info.active) { this.people.deactivate(info); }
  }

  travelTo(t, hours) {
    if (this.held) this.dropHeld(true);
    $('#fade').classList.add('on');
    setTimeout(() => {
      if (this.dungeons.current) this.dungeons.exit();
      // your horse comes along with you
      const horse = this.player.riding;
      if (horse) this.player.dismount();
      this.passTime(hours);
      const arm = t.arms[0];
      const D = [[1, 0], [0, 1], [-1, 0], [0, -1]][arm];
      // a walled town that won't have you: you arrive outside the gate
      const shut = t.walled && !this.civic.admitted(t);
      const r = shut ? t.walled + 9 : 12;
      this.player.place(t.x + D[0] * r - D[1] * 1.5, t.z + D[1] * r + D[0] * 1.5, Math.atan2(D[0], D[1]) + Math.PI);
      if (horse && horse.x !== undefined) { horse.x = this.player.pos.x + 2; horse.z = this.player.pos.z + 1; horse.y = this.world.height(horse.x, horse.z); }
      for (let k = 0; k < 40; k++) this.terrain.update(this.player.pos, 6);
      this.nature.dirty = true;
      $('#fade').classList.remove('on');
      this.ui.toast(shut ? `You arrive at the gates of ${t.name}. They're shut; the warden will want your business.` : `You arrive in ${t.name}.`);
    }, 700);
  }

  newDay() {
    const rained = this.weather?.newDay() || 0;
    if (rained > 0.3 && this.farming.rainBonus(rained) && this.playing) this.ui.toast('Yesterday\'s rain has done the crops good.');
    this.business.payday();
    this.nature.newDay(this.sky.day);
    this.farming.newDay(this.now());
    this.economy.newDay(this.sky.day);
    this.quests.release();
  }

  onDeath(cause) {
    const fade = $('#fade');
    if (this.dying) return;
    this.dying = true;
    // beaten by the guard: you wake up in the cells
    const tw = this.world.nearestTown(this.player.pos.x, this.player.pos.z).town;
    if (tw && (this.law.bounty[tw.id] || 0) > 0 && /guard/.test(cause || '')) {
      if (this.held) this.dropHeld(true);
      this.player.health = 30;
      setTimeout(() => { this.dying = false; this.law.jail(tw); }, 300);
      return;
    }
    for (const n of this.people.active) if (n.hostile) this.people.calm(n);
    if (this.held) this.dropHeld(true);
    fade.classList.add('on');
    setTimeout(() => {
      const lost = Math.floor(this.gold * 0.2);
      this.gold -= lost;
      // out of any cave or barrow first, and off the horse
      if (this.dungeons.current) this.dungeons.exit();
      if (this.player.riding) this.player.dismount();
      this.player.vel.set(0, 0, 0);
      this.passTime(6);
      const h = this.home;
      const cap = this.world.towns[0];
      if (h) this.player.place(h.x + 1, h.z, this.player.yaw, h.y);
      else this.player.place(cap.x + 3, cap.z + 13, 0);
      this.player.health = 60; this.player.hunger = Math.max(this.player.hunger, 40);
      fade.classList.remove('on');
      this.dying = false;
      this.ui.toast(`You wake up some hours later, sore from ${cause || 'your injuries'}${lost ? `, and ${lost} gold lighter` : ''}.`);
    }, 900);
  }

  // ---------------- ideas ----------------
  goal(key) {
    const k = key.startsWith('cook:') ? 'cook' : key;
    if (GOALS.some(([g]) => g === k) && !this.goals.has(k)) { this.goals.add(k); this.audio.chime(); }
  }

  goalList() {
    const all = GOALS.map(([k, text]) => ({ k, text, done: this.goals.has(k) }));
    const open = all.filter((x) => !x.done);
    if (!open.length) return [];
    return [...all.filter((x) => x.done).slice(-2), ...open.slice(0, 4)];
  }

  openAlchemy(table) {
    const A = this.alchemy;
    let chosen = [];
    let result = '';
    const ingredients = () => Object.keys(REAGENTS).filter((k) => this.inv.count(k));
    const props = (k) => REAGENTS[k].props.map((p) => (A.knows(k, p) ? `<span class="have">${esc(EFFECTS[p].name)}</span>` : '?')).join(', ');
    this.ui.open({
      id: 'alchemy', title: 'Alchemy table', sub: 'Pick two or three ingredients. Any property they share becomes a potion.',
      body: () => {
        const have = ingredients();
        const known = (k) => REAGENTS[k].props.every((p) => A.knows(k, p));
        const prev = chosen.length >= 2 && chosen.every(known) ? A.preview(chosen) : null;
        return `${result ? `<p class="note" style="font-size:15px">${result}</p>` : ''}
        <div class="cols"><div><h3>Your ingredients</h3>${have.length ? have.map((k) => `<div class="row"><span class="name">${esc(ITEMS[k].name)} ×${this.inv.count(k)}<small>${props(k)}</small></span><span class="btns"><button class="btn ${chosen.includes(k) ? 'primary' : ''}" data-act="pick" data-arg="${k}">${chosen.includes(k) ? 'Chosen' : 'Choose'}</button></span></div>`).join('') : '<p class="note">You have no ingredients. Gather plants out in the wild, or buy some at an apothecary.</p>'}
          <div class="dlg-opts"><button class="btn primary" data-act="brew" ${chosen.length >= 2 ? '' : 'disabled'}>Brew ${chosen.map((k) => esc(ITEMS[k].name)).join(' + ') || ''}</button>${chosen.length ? '<button class="btn" data-act="clear">Clear</button>' : ''}</div>
          ${prev ? `<p class="note">${prev.length ? `Will make: <span class="have">${esc(EFFECTS[prev[0]].name)}</span>` : '<span class="need">These share nothing.</span>'}</p>` : chosen.length >= 2 ? '<p class="note">You don\'t know these well enough to be sure what they will make.</p>' : ''}</div>
        <div><h3>Notebook</h3>${Object.entries(REAGENTS).map(([k, r]) => `<div class="row"><span class="name">${esc(ITEMS[k].name)}<small>${props(k)}</small><small>Found: ${esc(r.where)}</small></span></div>`).join('')}
          <p class="note">Tip: eat or taste an ingredient to learn its first property. Successful brews teach you the rest.</p></div></div>`;
      },
      actions: {
        pick: (k) => { if (chosen.includes(k)) chosen = chosen.filter((x) => x !== k); else if (chosen.length < 3) chosen.push(k); },
        clear: () => { chosen = []; },
        brew: () => {
          const r = A.brew(chosen);
          if (r.err) return r.err;
          if (r.fail) result = `<span class="need">${esc(r.text)}</span>`;
          else { for (let i = 0; i < r.n; i++) this.give(r.potion, 1, table, true); result = `<span class="have">You brewed ${r.n > 1 ? r.n + ' × ' : ''}${esc(ITEMS[r.potion].name)}!</span> It's on the table.`; }
          chosen = chosen.filter((k) => this.inv.count(k));
          return null;
        },
      },
    });
  }

  openSkills() {
    const S = this.skills;
    this.ui.open({
      id: 'skills', title: 'Journal', sub: 'Everything you do makes you better at it.',
      tabs: this.journal.tabs('skills'),
      body: () => `<div class="skills">${Object.entries(SKILLS).map(([k, d]) => {
        const L = S.level(k), pr = S.progress(k);
        return `<div class="skill"><div class="skill-top"><b>${esc(d.name)}</b><span class="lvl">${L}${L >= MAX_LEVEL ? ' (max)' : ''}</span></div>
          <div class="progress"><i style="width:${Math.round(pr * 100)}%"></i></div>
          <small>${esc(d.how)}${L < MAX_LEVEL ? ` · ${Math.round(pr * xpToNext(L))}/${xpToNext(L)} to level ${L + 1}` : ''}</small>
          <small class="perk">${d.perks.map(esc).join(' · ')}</small>${MASTERIES[k] ? `<small class="perk ${L >= MASTERY_LEVEL ? 'mastered' : ''}">${L >= MASTERY_LEVEL ? '★' : '☆'} Level ${MASTERY_LEVEL} mastery, ${esc(MASTERIES[k][0])}: ${esc(MASTERIES[k][1])}</small>` : ''}</div>`;
      }).join('')}</div>`,
      actions: {},
    });
  }

  openQuests() { this.journal.open(); }
  openSkills() {
    const S = this.skills;
    this.ui.open({
      id: 'skills', title: 'Journal', sub: 'Everything you do makes you better at it.',
      tabs: this.journal.tabs('skills'),
      body: () => `<div class="skills">${Object.entries(SKILLS).map(([k, d]) => {
        const L = S.level(k), pr = S.progress(k);
        return `<div class="skill"><div class="skill-top"><b>${esc(d.name)}</b><span class="lvl">${L}${L >= MAX_LEVEL ? ' (max)' : ''}</span></div>
          <div class="progress"><i style="width:${Math.round(pr * 100)}%"></i></div>
          <small>${esc(d.how)}${L < MAX_LEVEL ? ` · ${Math.round(pr * xpToNext(L))}/${xpToNext(L)} to level ${L + 1}` : ''}</small>
          <small class="perk">${d.perks.map(esc).join(' · ')}</small>${MASTERIES[k] ? `<small class="perk ${L >= MASTERY_LEVEL ? 'mastered' : ''}">${L >= MASTERY_LEVEL ? '★' : '☆'} Level ${MASTERY_LEVEL} mastery, ${esc(MASTERIES[k][0])}: ${esc(MASTERIES[k][1])}</small>` : ''}</div>`;
      }).join('')}</div>`,
      actions: {},
    });
  }

  openQuests() {
    const Q = this.quests;
    this.ui.open({
      id: 'quests', title: 'Quests', sub: 'Favours for the people of the valley. Look for "!" over people\'s heads.',
      body: () => {
        const act = Q.active(), done = Q.list.filter((q) => q.state === 'done');
        const offered = Q.list.filter((q) => q.state === 'offered' && this.visited.has(q.town));
        const tname = (id) => this.world.towns.find((t) => t.id === id)?.name || '';
        const sc = this.story.chapter();
        const story = `<h3>The Cold Hearth</h3><div class="row"><span class="name"><b>★ ${esc(sc.title)}</b><small>${esc(sc.goal)}</small><small>${this.story.finished() ? 'Complete.' : `${this.story.chapterLabel()} Marked on your map with a gold star.`}</small></span><span class="btns">${!this.story.finished() ? `<button class="btn" data-act="track" data-arg="story">${this.tracked === 'story' ? 'Tracking' : 'Track'}</button>` : ''}</span></div>`;
        return `${story}<h3>Active</h3>${act.length ? act.map((q) => `<div class="row"><span class="name"><b>${esc(q.title)}</b>${Q.ready(q) ? ' <span class="have">ready to hand in</span>' : ''}<small>${esc(q.giverName)}, ${esc(tname(q.town))}</small>${q.steps.map((st) => `<small>${Q.stepDone(q, st) ? '✓' : '•'} ${esc(Q.progressText(q, st))}</small>`).join('')}<small>Reward: ${q.reward.gold} gold${Object.keys(q.reward.xp || {}).length ? ', ' + Object.entries(q.reward.xp).map(([k, v]) => `${v} ${SKILLS[k].name}`).join(', ') : ''}</small></span><span class="btns"><button class="btn" data-act="track" data-arg="${q.id}">${this.tracked === q.id ? 'Tracking' : 'Track'}</button></span></div>`).join('') : '<p class="note">None yet. Talk to people with a "!" over their heads.</p>'}
          ${offered.length ? `<h3>Heard about</h3>${offered.map((q) => `<div class="row"><span class="name">${esc(q.title)}<small>Ask ${esc(q.giverName)} in ${esc(tname(q.town))}</small></span></div>`).join('')}` : ''}
          ${done.length ? `<h3>Done</h3>${done.map((q) => `<div class="row"><span class="name">${esc(q.title)}<small>${esc(q.giverName)}, ${esc(tname(q.town))}</small></span></div>`).join('')}` : ''}`;
      },
      actions: { track: (id) => { this.tracked = id; } },
    });
  }

  buildList() { return BUILD_ORDER.map((id) => ({ id, def: { ...PIECES[id], cost: this.pieceCost(id) }, ok: this.inv.has(this.pieceCost(id)) })); }

  openBuildMenu() {
    this.ui.open({
      id: 'build', title: 'Build', sub: 'Pick a piece, then left click to place it. R rotates, X or right click takes down your own pieces.',
      body: () => this.buildList().map(({ id, def, ok }) => `<div class="row"><span class="name">${esc(def.name)}${id === this.buildType ? ' <span class="have">(selected)</span>' : ''}<small>${this.reqHtml(def.cost)}${def.desc ? ' · ' + esc(def.desc) : ''}</small></span><span class="btns"><button class="btn ${ok ? 'primary' : ''}" data-act="pick" data-arg="${id}">Choose</button></span></div>`).join('')
        + '<p class="note">Start with foundations (they level the ground), put walls on their edges, a door piece for the way in, then a roof. Roof pieces slope upward away from you; place a second row facing back to make a ridge, then fill the ends with gables. Floors on top of walls make an upper storey; stairs lead up. Walls and fences can also stand on bare ground.</p>',
      actions: { pick: (id) => { this.buildType = id; this.ui.closePanel(); } },
    });
  }

  // one part of the game going wrong shouldn't stop the rest: report it once and carry on
  guard(name, fn) {
    try { fn(); } catch (e) {
      const key = name + ':' + (e && e.message);
      this.errs = this.errs || new Map();
      const c = (this.errs.get(key) || 0) + 1;
      this.errs.set(key, c);
      if (c === 1) console.error(`[hearthvale] ${name} failed:`, e);
    }
  }

  // ---------------- main loop ----------------
  loop(t) {
    requestAnimationFrame((tt) => this.loop(tt));
    const dt = Math.max(0, Math.min(0.05, ((t - this.last) / 1000) || 0));
    this.last = t;
    if (!this.world) return;
    this.time += dt;
    this.frames = (this.frames || 0) + 1;
    const P = this.player;
    if (this.playing && !this.paused) {
      const active = !this.ui.panelOpen && !this.ui.mapOpen;
      if (this.sky.tick(dt)) this.guard('newDay', () => this.newDay());
      if (active && this.input.enabled) {
        this.guard('combat', () => this.combat.update(dt, this.input));
        this.guard('player', () => P.update(dt, this.input));
        this.guard('interact', () => this.interact(dt));
      } else if (this.scenes.active) this.guard('scenes', () => this.scenes.update(dt));
      else this.guard('camera', () => P.applyCamera(0, false, dt, false));
      this.input.endFrame();
      const hour = this.sky.hour;
      this.guard('props', () => this.props.update(dt, P.pos));
      this.guard('people', () => this.people.update(dt, hour));
      this.guard('chatter', () => this.chatter.update(dt));
      this.guard('travellers', () => this.travellers.update(dt));
      this.guard('crime', () => this.crime.update(dt));
      this.guard('animals', () => this.animals.update(dt, P.pos));
      this.guard('horses', () => this.horses.update(dt, P.pos));
      this.guard('bandits', () => this.bandits.update(dt));
      this.guard('dungeons', () => this.dungeons.update(dt));
      this.guard('places', () => this.places.update(dt));
      this.guard('signs', () => this.signs.update(dt));
      this.guard('weather', () => this.weather.update(dt));
      this.guard('ambience', () => this.ambience.update(dt));
      this.guard('fx', () => this.fx.update(dt));
      this.guard('crier', () => this.crier.update(dt));
      this.guard('civic', () => this.civic.update(dt));
      if (this.warmT > 0) this.warmT -= dt;
      // how far you've walked
      if (!P.riding && !this.underground) { const sp = Math.hypot(P.vel.x, P.vel.z); if (sp > 0.5 && sp < 30) this.stats.dist = (this.stats.dist || 0) + sp * dt; }
      this.storyT = (this.storyT || 0) - dt;
      if (this.storyT <= 0) { this.storyT = 1; this.guard('story', () => this.story.update()); }
      this.guard('foes', () => this.foes.update(dt));
      this.guard('crowd', () => this.crowd.update(dt));
      this.guard('stealth', () => this.stealth.update(dt));
      this.guard('hints', () => this.hints.update(dt));
      if (this.inv.count('coin_pouch')) { const n = this.inv.count('coin_pouch'); this.inv.take('coin_pouch', n); let gold = 0; for (let k = 0; k < n; k++) gold += 6 + Math.floor(Math.random() * 20); this.gold += gold; this.audio.coins(); this.ui.toast(`The pouch${n > 1 ? 'es hold' : ' holds'} ${gold} gold.`); }
      this.guard('stations', () => this.stations.update(dt));
      this.guard('business', () => this.business.update(dt, hour));
      this.guard('law', () => this.law.update(dt));
      this.guard('minds', () => this.minds.update(dt));
      this.guard('alchemy', () => this.alchemy.update(dt));
      this.inv.capacity = (this.gear?.pack ? PACK_CARRY : BASE_CARRY) + this.alchemy.carryBonus() + this.perk('carry');
      this.guard('quests', () => this.quests.update());
      this.guard('skills', () => this.skills.update(dt));
      this.guard('ui', () => this.ui.tracker());
      this.guard('updateFishing', () => this.updateFishing(dt));
      this.guard('updateChips', () => this.updateChips(dt));
      // visiting towns
      const tw = this.world.townAt(P.pos.x, P.pos.z, 0);
      if (tw && !this.visited.has(tw.id)) { this.visited.add(tw.id); this.ui.toast(`${tw.name}, ${(() => { const id = identityOf(this, tw.id); const w = id ? id.title : tw.label.toLowerCase(); return id?.id === 'capital' ? 'the old capital' : `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`; })()}.`); if (this.visited.size > 1) this.hints.show('town'); this.quests.release(); }
      // indoors: dim the sky light
      const roof = this.collision.ceilingAt(P.pos.x, P.pos.z, 0.2, P.pos.y) < P.pos.y + 6 || this.building.byKey.size && this.underRoof(P.pos);
      this.sky.inside += ((roof ? 1 : 0) - this.sky.inside) * Math.min(1, dt * 3);
      this.audio.env.forest = this.underground ? 0 : this.world.forestMask(P.pos.x, P.pos.z);
      this.audio.env.day = 1 - this.sky.night;
      this.audio.env.water = this.underground ? 0 : Math.max(0, 1 - Math.max(0, this.world.height(P.pos.x, P.pos.z) - WATER) / 6);
      this.guard('audio', () => this.audio.update(dt));
      this.autosaveT = (this.autosaveT || 0) + dt;
      if (this.autosaveT > 45) { this.autosaveT = 0; this.save(); }
      this.guard('ui', () => this.ui.hud());
    } else if (!this.playing) {
      // title screen: drift over the valley
      const a = this.time * 0.03;
      const cap = this.world.towns[0];
      this.camera.position.set(cap.x + Math.cos(a) * 220, this.world.height(cap.x, cap.z) + 70, cap.z + Math.sin(a) * 220);
      this.camera.lookAt(cap.x, this.world.height(cap.x, cap.z) + 5, cap.z);
    }
    const cam = this.camera.position;
    this.terrain.update(cam, 2);
    this.nature.update(cam, dt);
    this.farming.update(cam, this.now());
    this.building.update(dt, cam);
    if (this.playing) this.detail.update(cam);
    this.water.position.set(Math.round(cam.x / 50) * 50, WATER, Math.round(cam.z / 50) * 50);
    this.sky.under = !!this.underground;
    this.sky.update(cam, this.fogFar);
    // nightsight: the dark lifts
    if (this.playing && this.alchemy.on('nightsight')) { const nt = this.sky.night; this.sky.fill.color.setRGB(0.75, 0.85, 1); this.sky.fill.intensity += 1.4 * nt; this.sky.hemi.intensity += 0.6 * nt; this.scene.fog.far = Math.max(this.scene.fog.far, 600); }
    else this.sky.fill.color.setRGB(1, 0.784, 0.565);
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    if (this.playing && P.hand.visible) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      if (!this.scenes?.active) this.renderer.render(P.viewScene, P.viewCam);
    }
  }

  underRoof(pos) {
    let found = false;
    this.building.near(pos.x, pos.z, 2, (p, c) => {
      if (found) return;
      if ((p.type === 'roof' || p.type === 'floor' || p.type === 'stonefloor') && p.y > pos.y + 1 && Math.abs(c.x - pos.x) < 1.5 && Math.abs(c.z - pos.z) < 1.5) found = true;
    });
    return found;
  }
}

const game = new Game();
game.load().catch((e) => { console.error(e); $('#loading').textContent = 'Something went wrong while loading: ' + e.message; });
export default game;
void HALF;
