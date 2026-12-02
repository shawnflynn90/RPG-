// Workstations at work: fires that burn firewood, food that cooks while you wait, and the lights
// (lanterns, street lamps, hearths) that glow at night.
import * as THREE from 'three';
import { ITEMS, RECIPES, FIRE_STATIONS, recipesAt } from '../items/Items.js';
import { DECOR } from '../build/Building.js';

export class Stations {
  constructor(game) {
    this.game = game;
    // flames
    const fg = new THREE.ConeGeometry(0.16, 0.45, 6);
    fg.translate(0, 0.22, 0);
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flames = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(fg, this.flameMat);
      m.visible = false;
      game.scene.add(m);
      this.flames.push(m);
    }
    this.lights = [];
    for (let i = 0; i < 8; i++) {
      const l = new THREE.PointLight(0xffb060, 0, 14, 1.6);
      l.visible = false;
      game.scene.add(l);
      this.lights.push(l);
    }
    this.lightT = 0;
  }

  data(p) { if (!p.data) p.data = {}; return p.data; }
  burning(p) { const d = p.data; return !!(d && d.fuel > 0 && (d.queue?.length || d.lit > 0)); }

  addFuel(p, n) {
    const d = this.data(p);
    d.fuel = (d.fuel || 0) + n * 2;
    d.lit = 30;
  }

  // start cooking or smelting; returns an error string or null
  start(p, recipe) {
    const g = this.game, d = this.data(p);
    const station = ITEMS[p.type].station;
    if (!g.skills.meets(recipe)) return `You need ${recipe.skill} level ${recipe.lvl}`;
    if (!g.inv.has(recipe.in)) return 'Missing ingredients';
    if (FIRE_STATIONS.has(station) && !(d.fuel > 0)) return 'Add firewood first';
    g.inv.takeAll(recipe.in);
    d.queue = d.queue || [];
    const speed = recipe.skill === 'cooking' ? g.skills.cookSpeed() : 1;
    d.queue.push({ out: recipe.out, n: recipe.n, t: 0, time: (recipe.time || 6) * speed, skill: recipe.skill, xp: 4 + Object.values(recipe.in).reduce((a, b) => a + b, 0) * 2 + (recipe.lvl || 1) * 2 });
    g.audio.tone(320, 0.2, 0.05, 'triangle');
    return null;
  }

  // instant crafting at a workbench or by hand
  craft(recipe, at) {
    const g = this.game;
    if (!g.skills.meets(recipe)) return `You need ${recipe.skill} level ${recipe.lvl}`;
    if (!g.inv.has(recipe.in)) return 'Missing materials';
    g.inv.takeAll(recipe.in);
    // a master's bench now and then turns out two
    const twice = recipe.skill === 'crafting' && g.skills.master('crafting') && Math.random() < 0.2;
    for (let k = 0; k < recipe.n * (twice ? 2 : 1); k++) g.give(recipe.out, 1, at, true);
    if (twice) g.ui.toast('Fine work: you made two.');
    if (recipe.at === 'anvil' && g.skills.master('smithing') && recipe.in.iron_ingot && Math.random() < 0.2) { g.give('iron_ingot', 1); g.ui.toast('A master\'s hand: you saved an iron bar.'); }
    g.audio.craft();
    const cost = Object.values(recipe.in).reduce((a, b) => a + b, 0);
    g.skills.add(recipe.skill || 'crafting', recipe.skill === 'smithing' ? 15 + cost * 3 : 3 + cost * 2);
    // practised hands waste less
    if (recipe.skill === 'crafting' && g.skills.level('crafting') >= 6 && Math.random() < 0.2) g.give(Math.random() < 0.5 ? 'plank' : 'stick', 1);
    g.quests.event('make', { item: recipe.out, n: recipe.n });
    if (recipe.at === 'anvil') g.quests.event('craft', { station: 'anvil' });
    g.stats.crafted = (g.stats.crafted || 0) + recipe.n;
    g.goal('craft:' + recipe.out);
    return null;
  }

  update(dt) {
    const g = this.game;
    const gameMin = dt * 24 * 60 / (g.sky.minutesPerDay * 60);
    let fi = 0;
    const pp = g.player.pos;
    for (const p of g.props.list) {
      const d = p.data;
      if (!d || p.held) continue;
      const def = p.def;
      if (d.queue && d.queue.length) {
        const job = d.queue[0];
        const fire = FIRE_STATIONS.has(def.station);
        if (!fire || d.fuel > 0) {
          job.t += dt;
          if (fire) d.fuel = Math.max(0, d.fuel - dt / 20);
          if (job.t >= job.time) {
            d.queue.shift();
            for (let k = 0; k < job.n; k++) {
              // food appears on top of the station, ready to pick up
              const q = g.props.spawn(job.out, p.x + (Math.random() - 0.5) * 0.3, p.y + def.hy + 0.05 + k * 0.1, p.z + (Math.random() - 0.5) * 0.3, Math.random() * 6, { owner: 'player' });
              if (q) q.vy = 1.5;
            }
            if (job.skill === 'cooking') { g.stats.cooked = (g.stats.cooked || 0) + job.n; g.goal('cook:' + job.out); }
            if (job.skill) g.skills.add(job.skill, job.xp || 6);
            g.quests.event('make', { item: job.out, n: job.n });
            if (Math.hypot(p.x - pp.x, p.z - pp.z) < 30) { g.ui.toast(`${ITEMS[job.out].name}${job.n > 1 ? ' ×' + job.n : ''} is ready`); g.audio.ding(); }
          }
        }
      }
      if (d.lit > 0) { d.lit -= dt; if (d.fuel > 0) d.fuel = Math.max(0, d.fuel - dt / 60); }
      // flames on burning hearths near you
      if (def.fire && d.fuel > 0 && (d.lit > 0 || d.queue?.length) && fi < this.flames.length && Math.abs(p.x - pp.x) + Math.abs(p.z - pp.z) < 60) {
        const f = this.flames[fi++];
        f.visible = true;
        const off = def.station === 'stove' ? [0.15, 0.2, 0.3] : def.station === 'oven' ? [0, 0.62, 0.0] : def.station === 'furnace' ? [0, 0.15, 0.55] : [0, 0.1, 0];
        const c = Math.cos(p.rot), s = Math.sin(p.rot);
        f.position.set(p.x + off[0] * c + off[2] * s, p.y + off[1], p.z - off[0] * s + off[2] * c);
        const fl = 1 + Math.sin(g.time * 17 + p.x) * 0.15 + Math.sin(g.time * 29) * 0.1;
        f.scale.set(def.station === 'campfire' ? 1.6 : 0.8, fl * (def.station === 'campfire' ? 1.7 : 0.8), def.station === 'campfire' ? 1.6 : 0.8);
        f.rotation.y = g.time * 3;
      }
    }
    for (; fi < this.flames.length; fi++) this.flames[fi].visible = false;
    this.lightT -= dt;
    if (this.lightT <= 0) { this.lightT = 0.5; this.assignLights(); }
    for (const l of this.lights) if (l.visible && l.userData.flicker) l.intensity = l.userData.base * (0.85 + Math.sin(g.time * 13 + l.position.x) * 0.1 + Math.random() * 0.05);
  }

  // the nearest light sources get the few real lights
  assignLights() {
    const g = this.game, pp = g.player.pos, night = g.sky.night;
    const src = [];
    const R = 70;
    for (const p of g.props.list) {
      if (p.held || Math.abs(p.x - pp.x) > R || Math.abs(p.z - pp.z) > R) continue;
      if (p.type === 'lantern' && night > 0.2 && !(p.data && p.data.off)) src.push({ x: p.x, y: p.y + 0.2, z: p.z, i: 1.6 * night, r: 9, flicker: true });
      else if (p.def.fire && this.burning(p)) src.push({ x: p.x, y: p.y + (p.def.fire || 0.4) + 0.3, z: p.z, i: 3.0, r: 13, flicker: true });
    }
    if (night > 0.2) g.building.near(pp.x, pp.z, R, (p, c) => {
      const L = DECOR[p.type]?.light;
      if (!L) return;
      const cs = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0);
      src.push({ x: c.x + L[0] * cs, y: p.y + L[1], z: c.z - L[0] * sn, i: 2.2 * night, r: 16 });
    });
    src.sort((a, b) => (Math.abs(a.x - pp.x) + Math.abs(a.z - pp.z)) - (Math.abs(b.x - pp.x) + Math.abs(b.z - pp.z)));
    this.lights.forEach((l, i) => {
      const s = src[i];
      if (!s) { l.visible = false; return; }
      l.visible = true;
      l.position.set(s.x, s.y, s.z);
      l.distance = s.r;
      l.userData.base = s.i; l.userData.flicker = !!s.flicker;
      l.intensity = s.i;
    });
  }
}

export { RECIPES, recipesAt };
