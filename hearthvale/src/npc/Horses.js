// Horses. Buy one from a stablemaster, or win over a wild one out on the open meadows by feeding it apples
// or carrots. Ride with E; your horse waits where you leave it, and comes when you whistle (V).
import * as THREE from 'three';
import { Geo, C } from '../core/Geo.js';
import { WATER } from '../world/World.js';
import { ITEMS } from '../items/Items.js';
import { esc } from '../ui/UI.js';

export const COATS = [
  { name: 'bay', body: [0.45, 0.28, 0.15], mane: [0.12, 0.08, 0.06] },
  { name: 'chestnut', body: [0.62, 0.33, 0.15], mane: [0.5, 0.26, 0.12] },
  { name: 'black', body: [0.14, 0.12, 0.11], mane: [0.08, 0.07, 0.07] },
  { name: 'grey', body: [0.62, 0.62, 0.64], mane: [0.35, 0.35, 0.37] },
  { name: 'palomino', body: [0.82, 0.66, 0.36], mane: [0.95, 0.92, 0.82] },
  { name: 'white', body: [0.88, 0.86, 0.82], mane: [0.78, 0.76, 0.72] },
  { name: 'red roan', body: [0.62, 0.24, 0.14], mane: [0.95, 0.55, 0.2] },
];
// what each kind of horse is like
export const TRAITS = {
  bay: ['steady', 'Sure-footed: climbs steep ground other horses balk at'],
  chestnut: ['swift', 'Swift: gallops faster'],
  black: ['swift', 'Swift: gallops faster'],
  grey: ['steady', 'Sure-footed: climbs steep ground other horses balk at'],
  palomino: ['gentle', 'Gentle: wild ones of this coat trust you sooner'],
  white: ['gentle', 'Gentle: wild ones of this coat trust you sooner'],
  'red roan': ['fiery', 'Fiery: the fastest thing on four legs, and sure-footed with it'],
};
const BAG_CAP = 60;
const NAMES = ['Bramble', 'Clover', 'Duke', 'Ember', 'Fable', 'Hazel', 'Juniper', 'Maple', 'Nutmeg', 'Oberon', 'Pippin', 'Rowan', 'Sorrel', 'Thistle', 'Willow', 'Biscuit'];
export const HORSE_PRICE = 260;

function parts(coat, saddled) {
  const mk = (seed, f) => { const g = new Geo(seed); f(g); return g.build(); };
  const B = coat.body, M = coat.mane;
  return {
    body: mk(1, (g) => {
      g.box(0.62, 0.68, 1.55, { color: B });
      g.box(0.56, 0.6, 0.4, { z: 0.72, y: -0.02, color: B.map((c) => c * 0.95) }); // rump
      g.box(0.32, 0.75, 0.42, { y: 0.45, z: -0.78, rx: 0.55, color: B }); // neck
      g.box(0.26, 0.3, 0.6, { y: 0.88, z: -1.12, rx: 0.25, color: B }); // head
      g.box(0.2, 0.2, 0.18, { y: 0.78, z: -1.42, rx: 0.25, color: B.map((c) => c * 0.75) }); // muzzle
      for (const s of [-1, 1]) { g.cone(0.05, 0.16, 4, { x: s * 0.09, y: 1.1, z: -0.98, color: B }); g.box(0.03, 0.04, 0.04, { x: s * 0.135, y: 0.95, z: -1.18, color: C.black }); }
      g.box(0.08, 0.7, 0.5, { y: 0.62, z: -0.72, rx: 0.55, color: M }); // mane
      g.box(0.07, 0.12, 0.25, { y: 1.04, z: -1.0, rx: 0.2, color: M }); // forelock
      g.box(0.12, 0.6, 0.12, { y: -0.12, z: 0.95, rx: -0.35, color: M }); // tail
      if (saddled) {
        g.box(0.66, 0.06, 0.62, { y: 0.35, z: -0.12, color: [0.55, 0.15, 0.15] }); // blanket
        g.box(0.5, 0.14, 0.5, { y: 0.42, z: -0.12, color: [0.4, 0.24, 0.12] }); // saddle
        g.box(0.4, 0.14, 0.08, { y: 0.52, z: 0.12, color: [0.36, 0.2, 0.1] }); // cantle
        g.box(0.12, 0.12, 0.08, { y: 0.53, z: -0.36, color: [0.36, 0.2, 0.1] }); // pommel
        for (const s of [-1, 1]) { g.box(0.02, 0.4, 0.03, { x: s * 0.34, y: 0.15, z: -0.12, color: [0.25, 0.15, 0.08] }); g.box(0.08, 0.03, 0.1, { x: s * 0.36, y: -0.06, z: -0.12, color: [0.5, 0.5, 0.52] }); }
        g.box(0.3, 0.03, 0.03, { y: 0.78, z: -1.36, rx: 0.25, color: [0.25, 0.15, 0.08] }); // bridle
      }
    }),
    leg: mk(2, (g) => { g.box(0.14, 0.95, 0.15, { y: -0.47, color: B }); g.box(0.16, 0.1, 0.18, { y: -0.97, z: -0.01, color: [0.18, 0.15, 0.12] }); }),
  };
}

export class Horses {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.spawnT = 3;
    this.cache = new Map();
  }

  make(o) {
    const coat = COATS[o.coat ?? Math.floor(Math.random() * (COATS.length - 1))]; // (the red roan is one of a kind)
    const saddled = !o.wild;
    const key = `${coat.name}${saddled}`;
    let P = this.cache.get(key);
    if (!P) { P = parts(coat, saddled); this.cache.set(key, P); }
    const grp = new THREE.Group();
    const body = new THREE.Mesh(P.body, this.game.mat);
    body.position.y = 1.35; body.castShadow = true;
    grp.add(body);
    const legs = [[-0.2, -0.55], [0.2, -0.55], [-0.2, 0.6], [0.2, 0.6]].map(([x, z]) => { const l = new THREE.Mesh(P.leg, this.game.mat); l.position.set(x, 1.05, z); l.castShadow = true; grp.add(l); return l; });
    const h = {
      id: o.id || `h${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, name: o.name || NAMES[Math.floor(Math.random() * NAMES.length)],
      coat: COATS.indexOf(coat), x: o.x, z: o.z, y: this.game.world.height(o.x, o.z), heading: o.heading ?? Math.random() * 6.28,
      speed: 0, vy: 0, owned: !!o.owned, wild: !!o.wild, forSale: o.forSale || null, trust: 0, state: 'idle', t: Math.random() * 4,
      bond: o.bond || 0, bags: o.bags || {}, brushed: o.brushed ?? -1,
      grp, body, legs, phase: 0, saddled,
    };
    grp.userData.horse = h;
    this.game.scene.add(grp);
    this.list.push(h);
    return h;
  }

  remove(h) { this.game.scene.remove(h.grp); this.list.splice(this.list.indexOf(h), 1); }

  // a wild horse that trusts you becomes yours (it gets a saddle)
  tame(h) {
    const o = { x: h.x, z: h.z, heading: h.heading, coat: h.coat, name: h.name, owned: true, bond: 2 };
    this.remove(h);
    return this.make(o);
  }

  trait(h) { return TRAITS[COATS[h.coat]?.name] || ['steady', '']; }
  sure(h) { const t = this.trait(h)[0]; return t === 'steady' || t === 'fiery'; }
  // how fast it gallops for you: its kind, how close you are, and how well you ride
  speedMult(h) {
    const t = this.trait(h)[0];
    return (t === 'swift' ? 1.08 : t === 'fiery' ? 1.14 : 1) * (1 + (h.bond || 0) * 0.008) * (this.game.skills.master('riding') ? 1.05 : 1);
  }

  // looking after your horse: brush it, see what it carries, rename it
  tend(h) {
    const g = this.game;
    const [trait, desc] = this.trait(h);
    const bagW = () => Object.entries(h.bags).reduce((a, [id, n]) => a + (ITEMS[id]?.w || 0) * n, 0);
    g.ui.open({
      id: 'horse', side: true, title: () => h.name, sub: () => `${COATS[h.coat].name} horse · ${trait} · bond ${Math.floor(h.bond || 0)}/10`,
      body: () => `<p class="note">${esc(desc)}. The closer you are, the faster ${h.name} gallops and the further off ${h.name} hears your whistle.</p>
        <div class="row"><span class="name">Brush ${esc(h.name)} down<small>${h.brushed === g.sky.day ? 'Already brushed today' : 'Once a day: a little closer each time'}</small></span><span class="btns"><button class="btn primary" data-act="brush" ${h.brushed === g.sky.day ? 'disabled' : ''}>Brush</button></span></div>
        <h3>Saddlebags <small>${bagW().toFixed(0)}/${BAG_CAP} kg</small></h3>
        ${Object.keys(h.bags).length ? Object.entries(h.bags).map(([id, n]) => `<div class="row"><span class="name">${esc(ITEMS[id]?.name || id)} ×${n}</span><span class="btns"><button class="btn" data-act="take" data-arg="${id}">Take</button><button class="btn" data-act="takeall" data-arg="${id}">All</button></span></div>`).join('') : '<p class="note">Empty.</p>'}
        <h3>From your pack</h3>
        ${g.inv.list().filter((id) => !ITEMS[id].bulky && ITEMS[id].cat !== 'quest').map((id) => `<div class="row"><span class="name">${esc(ITEMS[id].name)} ×${g.inv.count(id)}</span><span class="btns"><button class="btn" data-act="put" data-arg="${id}">Put</button><button class="btn" data-act="putall" data-arg="${id}">All</button></span></div>`).join('') || '<p class="note">Nothing to stow.</p>'}
        <div class="field"><input id="horse-name" type="text" maxlength="16" value="${esc(h.name)}" /><button class="btn" data-act="rename">Rename</button></div>
        <div class="dlg-opts"><button class="btn primary" data-act="ride">Ride</button></div>`,
      after: (body) => { const i = body.querySelector('#horse-name'); if (i) i.onkeydown = (e) => e.stopPropagation(); },
      actions: {
        brush: () => { h.brushed = g.sky.day; h.bond = Math.min(10, (h.bond || 0) + 1); g.audio.tone(200, 0.2, 0.06, 'triangle'); g.skills.add('riding', 6); g.ui.toast(`${h.name} leans into the brush and sighs. Bond ${Math.floor(h.bond)}/10.`); },
        take: (id) => this.bagOut(h, id, 1), takeall: (id) => this.bagOut(h, id, h.bags[id]),
        put: (id) => this.bagIn(h, id, 1, bagW), putall: (id) => this.bagIn(h, id, g.inv.count(id), bagW),
        rename: () => { const v = (document.getElementById('horse-name')?.value || '').trim().slice(0, 16); if (v) { h.name = v; g.ui.toast(`Your horse is ${v} now.`); } },
        ride: () => { g.ui.closePanel(); g.player.mount(h); },
      },
    });
  }

  bagIn(h, id, n, bagW) {
    const g = this.game;
    for (let k = 0; k < n; k++) {
      if (bagW() + (ITEMS[id]?.w || 0) > BAG_CAP + 1e-6) return 'The saddlebags are full';
      if (!g.inv.take(id, 1)) break;
      h.bags[id] = (h.bags[id] || 0) + 1;
    }
    if (g.tool && !g.inv.count(g.tool)) { g.tool = null; g.player.setTool(null); }
    return null;
  }

  bagOut(h, id, n) {
    const g = this.game;
    for (let k = 0; k < n; k++) {
      if (!h.bags[id]) break;
      if (!g.inv.fits(id)) return 'Your pack is full';
      g.inv.add(id); h.bags[id]--;
      if (!h.bags[id]) delete h.bags[id];
    }
    return null;
  }

  // a horse given to you (the story's last gift)
  gift(o) {
    const g = this.game, P = g.player.pos;
    const a = g.player.yaw + Math.PI;
    return this.make({ x: P.x + Math.sin(a) * 3, z: P.z + Math.cos(a) * 3, heading: g.player.yaw, owned: true, ...o });
  }

  // horses for sale in each paddock, and a few wild herds out on the meadows
  update(dt, pp) {
    const g = this.game, w = g.world;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 3;
      for (const info of g.towns.byTown.values()) {
        const st = info.stables;
        if (!st) continue;
        const d = Math.hypot(st.center.x - pp.x, st.center.z - pp.z);
        if (d < 14) g.hints?.show('horse');
        if (d < 260 && !st.horses) {
          st.horses = [];
          const n = 2 + (info.town.idx % 2);
          for (let k = 0; k < n; k++) st.horses.push(this.make({ x: st.center.x + (k - 1) * 2, z: st.center.z + (k % 2) * 1.5, coat: (info.town.idx * 3 + k) % (COATS.length - 1), forSale: st }));
        }
        if (d > 340 && st.horses) { for (const h of st.horses) if (this.list.includes(h) && !h.owned) this.remove(h); st.horses = null; }
      }
      const wild = this.list.filter((h) => h.wild);
      for (const h of wild) if (Math.hypot(h.x - pp.x, h.z - pp.z) > 320) this.remove(h);
      if (wild.length < 3 && Math.random() < 0.25) {
        const a = Math.random() * 6.28, r = 150 + Math.random() * 100;
        const x = pp.x + Math.cos(a) * r, z = pp.z + Math.sin(a) * r;
        const hh = w.height(x, z);
        if (hh > 3 && hh < 120 && w.forestMask(x, z) < 0.25 && w.slope(x, z) < 0.35 && w.nearestTown(x, z).d > 250) {
          const n = 2 + Math.floor(Math.random() * 3);
          for (let k = 0; k < n; k++) this.make({ x: x + k * 3, z: z + (k % 2) * 3, wild: true });
        }
      }
    }
    const rider = g.player.riding;
    for (const h of this.list) {
      if (h === rider) { this.pose(h, dt); continue; }
      const dx = h.x - pp.x, dz = h.z - pp.z, d = Math.hypot(dx, dz);
      h.t -= dt;
      let target = 0;
      if (h.state === 'come') {
        if (d < 3.5) { h.state = 'idle'; h.t = 5; }
        else { h.heading = Math.atan2(-dx, -dz); target = d > 20 ? 11 : 4; }
      } else if (h.wild) {
        // wary of people, unless they're holding something tasty
        const treat = g.held && ['apple', 'carrot'].includes(g.held.type);
        if (d < 14 && !treat && !(h.trust > 1)) { h.state = 'flee'; h.t = 4; }
        if (h.state === 'flee') { h.heading = Math.atan2(dx, dz); target = 10; if (h.t <= 0 && d > 18) h.state = 'idle'; }
        else if (treat && d < 20 && d > 2.5) { h.heading = Math.atan2(-dx, -dz); target = 1.2; }
      }
      if (h.state === 'idle' || h.state === 'walk') {
        if (h.t <= 0) { h.state = h.state === 'idle' ? 'walk' : 'idle'; h.t = 3 + Math.random() * 6; h.heading += (Math.random() - 0.5) * 2; }
        if (h.state === 'walk' && !target) target = 1.1;
        // paddock horses stay inside the fence
        if (h.forSale) {
          const st = h.forSale, ox = h.x - st.center.x, oz = h.z - st.center.z;
          const a = ox * st.u[0] + oz * st.u[1], b = ox * st.v[0] + oz * st.v[1];
          if (Math.abs(a) > st.half[0] || Math.abs(b) > st.half[1]) h.heading = Math.atan2(st.center.x - h.x, st.center.z - h.z);
        }
      }
      h.speed += (target - h.speed) * Math.min(1, dt * 3);
      this.move(h, dt);
      this.pose(h, dt);
      h.grp.visible = d < 220;
    }
  }

  move(h, dt) {
    const g = this.game;
    const nx = h.x + Math.sin(h.heading) * h.speed * dt, nz = h.z + Math.cos(h.heading) * h.speed * dt;
    const nh = g.world.height(nx, nz);
    if (nh < WATER - 1.0 || nh - h.y > (this.sure(h) ? 2.4 : 1.6)) { h.speed *= 0.3; if (h !== g.player.riding) h.heading += 1.2; return false; }
    const tmp = { x: h.x, z: h.z };
    const hit = g.collision.slide(tmp, nx - h.x, nz - h.z, 0.65, h.y + 0.3, h.y + 2.4, h.y + 0.6);
    g.nature.resolve(tmp, 0.65, h.y);
    h.x = tmp.x; h.z = tmp.z;
    const ground = Math.max(g.world.height(h.x, h.z), g.collision.groundAt(h.x, h.z, 0.4, h.y + 0.6));
    h.vy -= 22 * dt;
    h.y += h.vy * dt;
    if (h.y <= ground) { h.y = ground; h.vy = 0; h.onGround = true; } else h.onGround = h.y - ground < 0.05;
    return hit;
  }

  pose(h, dt) {
    const sp = Math.abs(h.speed);
    h.phase += dt * (sp > 6 ? 9 : sp > 2 ? 7 : 5) * Math.min(1, sp);
    const gallop = sp > 6;
    const sw = sp > 0.2 ? Math.sin(h.phase) * (gallop ? 0.75 : 0.4) : 0;
    h.legs.forEach((l, i) => { l.rotation.x = gallop ? (i < 2 ? sw : -Math.sin(h.phase + 1.2) * 0.75) : (i === 0 || i === 3 ? sw : -sw); });
    h.body.rotation.x = gallop ? Math.sin(h.phase) * 0.06 : 0;
    h.body.position.y = 1.35 + (gallop ? Math.abs(Math.sin(h.phase)) * 0.1 : 0);
    h.grp.position.set(h.x, h.y, h.z);
    h.grp.rotation.y = h.heading + Math.PI;
  }

  raycast(origin, dir, maxDist) {
    let best = null, bt = maxDist;
    for (const h of this.list) {
      if (h === this.game.player.riding) continue;
      const cy = h.y + 1.35;
      const ox = origin.x - h.x, oy = origin.y - cy, oz = origin.z - h.z;
      const r = 0.9;
      const b = ox * dir.x + oy * dir.y + oz * dir.z, c = ox * ox + oy * oy + oz * oz - r * r;
      const disc = b * b - c;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < bt) { bt = t; best = h; }
    }
    return best ? { horse: best, t: bt } : null;
  }

  // feeding a wild horse wins it over
  feed(h) {
    const g = this.game;
    const it = g.held;
    g.held = null; g.props.remove(it); g.player.setTool(g.tool);
    g.audio.eat();
    if (!h.wild) { h.bond = Math.min(10, (h.bond || 0) + 0.5); g.ui.toast(`${h.name} munches happily. Bond ${Math.floor(h.bond)}/10.`); return; }
    h.trust = (h.trust || 0) + 1; h.state = 'idle'; h.t = 6;
    g.skills.add('hunting', 8);
    const need = this.trait(h)[0] === 'gentle' || g.skills.master('riding') ? 2 : 3;
    if (h.trust >= need) {
      const t = this.tame(h);
      g.ui.toast(`The ${COATS[t.coat].name} horse trusts you now. You name it ${t.name}. Press E to ride.`);
      g.audio.chime();
    } else g.ui.toast(h.trust === 1 ? 'The horse sniffs the treat, then eats it. It watches you warily.' : 'The horse nuzzles your hand. Almost there.');
  }

  buy(st) {
    const g = this.game;
    if (g.gold < HORSE_PRICE) return 'Not enough gold';
    const h = (st.horses || []).find((x) => !x.owned && this.list.includes(x));
    if (!h) return 'No horses left today';
    g.gold -= HORSE_PRICE;
    g.audio.coins();
    st.horses = st.horses.filter((x) => x !== h);
    const o = { x: st.gate.x, z: st.gate.z, heading: h.heading, coat: h.coat, name: h.name, owned: true };
    this.remove(h);
    const mine = this.make(o);
    g.ui.toast(`${mine.name} the ${COATS[mine.coat].name} is yours (${this.trait(mine)[0]}). Waiting at the paddock gate. F to tend to ${mine.name}.`);
    return null;
  }

  // whistle: your nearest horse trots over
  call() {
    const g = this.game, pp = g.player.pos;
    const mine = this.list.filter((h) => h.owned && h !== g.player.riding).sort((a, b) => Math.hypot(a.x - pp.x, a.z - pp.z) - Math.hypot(b.x - pp.x, b.z - pp.z))[0];
    g.audio.tone(1500, 0.15, 0.08, 'sine'); setTimeout(() => g.audio.tone(1900, 0.25, 0.08, 'sine'), 160);
    if (!mine) { g.ui.toast('You whistle, but you have no horse.'); return; }
    if (Math.hypot(mine.x - pp.x, mine.z - pp.z) > 500 + (mine.bond || 0) * 60) {
      // too far to hear: it finds its way to you
      const a = Math.random() * 6.28;
      mine.x = pp.x + Math.cos(a) * 60; mine.z = pp.z + Math.sin(a) * 60; mine.y = g.world.height(mine.x, mine.z);
    }
    mine.state = 'come';
    g.ui.toast(`${mine.name} heard you.`);
  }

  serialize() { return this.list.filter((h) => h.owned).map((h) => [h.name, h.coat, +h.x.toFixed(1), +h.z.toFixed(1), +h.heading.toFixed(2), +(h.bond || 0).toFixed(1), h.bags || {}, h.brushed ?? -1]); }
  load(arr) { for (const [name, coat, x, z, heading, bond, bags, brushed] of arr || []) this.make({ name, coat, x, z, heading, owned: true, bond: bond || 0, bags: bags || {}, brushed: brushed ?? -1 }); }
}
