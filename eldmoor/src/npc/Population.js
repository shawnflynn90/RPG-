// The people of Eldmoor: every settlement gets families living in its houses, with jobs, personalities and a
// daily routine driven by the clock. Nearby people walk the streets along a navigation graph; distant ones are
// simulated abstractly (they simply are wherever their routine says).
import { RNG, distToSegment } from '../core/math.js';
import { SETTLEMENTS } from '../world/worldData.js';
import { ANIM } from './Humanoid.js';

const FIRST_M = ['Aldric', 'Bram', 'Cedric', 'Doran', 'Edric', 'Finn', 'Gareth', 'Hamon', 'Ivor', 'Jory', 'Kester', 'Leofric', 'Merek', 'Niall', 'Osric', 'Piers', 'Quinlan', 'Roderick', 'Sigurd', 'Tobin', 'Ulric', 'Wystan', 'Alaric', 'Berold', 'Conrad', 'Dunstan', 'Eamon', 'Godfrey', 'Harald', 'Jasper', 'Lambert', 'Mathis', 'Odo', 'Rowan', 'Selwyn', 'Thorold', 'Walter', 'Hugh', 'Giles', 'Ranulf', 'Anselm', 'Bertram', 'Cuthbert', 'Everard', 'Gilbert', 'Ingram', 'Oswin', 'Torvald'];
const FIRST_F = ['Ada', 'Beatrix', 'Cecily', 'Edith', 'Elowen', 'Freya', 'Gwen', 'Hilda', 'Isolde', 'Joan', 'Katherine', 'Leofa', 'Matilda', 'Nell', 'Odette', 'Rosamund', 'Sabine', 'Tilda', 'Wynne', 'Alys', 'Brigid', 'Clemence', 'Dagny', 'Emma', 'Godiva', 'Helga', 'Ingrid', 'Juliana', 'Lettice', 'Maud', 'Petronella', 'Agnes', 'Avice', 'Elfrida', 'Ermengarde', 'Mabel', 'Sigrid', 'Thora', 'Ysolde', 'Annora'];
const SURNAMES = ['Fletcher', 'Thatcher', 'Miller', 'Cooper', 'Smith', 'Baker', 'Tanner', 'Carter', 'Fisher', 'Mason', 'Weaver', 'Brewer', 'Chandler', 'Fuller', 'Shepherd', 'Ward', 'Marsh', 'Hill', 'Ashdown', 'Blackwood', 'Greenleaf', 'Holloway', 'Oakes', 'Redfern', 'Stone', 'Thorne', 'Underhill', 'Wren', 'Crowe', 'Hart', 'Barrow', 'Dunmore', 'Fairweather', 'Hale', 'Kettle', 'Lark', 'Penhallow', 'Rook', 'Sallow', 'Tull'];
const TRAITS = ['cheerful', 'gruff', 'pious', 'greedy', 'curious', 'suspicious of strangers', 'gossipy', 'kind-hearted', 'proud', 'superstitious', 'tired and overworked', 'witty', 'nervous', 'boastful', 'honest to a fault', 'melancholy', 'shrewd', 'romantic', 'stubborn', 'generous', 'bitter about taxes', 'loyal to the Jarl', 'dreams of adventure', 'fond of ale'];
const SKIN = [0xf1c8a8, 0xe8b894, 0xdba582, 0xc98f6a, 0xb87c58, 0x9a6444, 0x7a4e34, 0xf5d2b8];
const HAIR = [0x2a1a10, 0x3a2414, 0x5a3a20, 0x7a5030, 0xa06a3a, 0xc8a060, 0xe0c890, 0x8a3a1a, 0x1a1410];
const DRAB = [0x6a5a44, 0x5a6a4a, 0x7a6a50, 0x4a5a6a, 0x8a7a60, 0x6a4a3a, 0x5a5040, 0x7a7068, 0x4a4a3a];
const RICH = [0x7a1a2a, 0x2a3a7a, 0x2a5a3a, 0x6a2a6a, 0x8a5a1a, 0x1a4a5a, 0xa03a20];
const TOWN_COLOURS = { aldenford: 0x8a1a1a, gullhaven: 0x1a3a7a, brackenridge: 0x3a5a2a, thornwick: 0x5a4a1a, frostholm: 0x4a5a6a };

const COUNTS = { town: 150, port: 150, village: 75, hamlet: 14 };

// ---------------- navigation graph per settlement ----------------
class NavGraph {
  constructor() { this.nodes = []; this.hash = new Map(); }
  key(x, z) { return `${Math.floor(x / 6)},${Math.floor(z / 6)}`; }
  add(x, z, merge = 1.6) {
    const near = this.nearest(x, z, merge);
    if (near) return near;
    const n = { id: this.nodes.length, x, z, adj: [] };
    this.nodes.push(n);
    const k = this.key(x, z);
    if (!this.hash.has(k)) this.hash.set(k, []);
    this.hash.get(k).push(n);
    return n;
  }
  link(a, b) { if (a !== b && !a.adj.includes(b)) { a.adj.push(b); b.adj.push(a); } }
  nearest(x, z, maxD = 1e9) {
    let best = null, bd = maxD;
    const cx = Math.floor(x / 6), cz = Math.floor(z / 6);
    const R = maxD < 50 ? Math.ceil(maxD / 6) : 0;
    if (R) {
      for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const n of this.hash.get(`${cx + i},${cz + j}`) || []) {
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < bd) { bd = d; best = n; }
      }
    } else for (const n of this.nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  path(a, b) {
    if (a === b) return [a];
    const open = new Map([[a.id, 0]]), g = new Map([[a.id, 0]]), came = new Map();
    const h = (n) => Math.hypot(n.x - b.x, n.z - b.z);
    const f = new Map([[a.id, h(a)]]);
    let guard = 0;
    while (open.size && guard++ < 5000) {
      let cur = null, cf = Infinity;
      for (const [id] of open) { const v = f.get(id); if (v < cf) { cf = v; cur = id; } }
      if (cur === b.id) break;
      open.delete(cur);
      const cn = this.nodes[cur];
      for (const nb of cn.adj) {
        const ng = g.get(cur) + Math.hypot(nb.x - cn.x, nb.z - cn.z);
        if (ng < (g.get(nb.id) ?? Infinity)) { g.set(nb.id, ng); came.set(nb.id, cur); f.set(nb.id, ng + h(nb)); open.set(nb.id, 1); }
      }
    }
    if (!came.has(b.id)) return null;
    const out = [b];
    for (let c = b.id; came.has(c); c = came.get(c)) out.push(this.nodes[came.get(c)]);
    return out.reverse();
  }
}

function buildNav(s) {
  const nav = new NavGraph();
  const plan = s.plan;
  for (const st of plan.streets) {
    let prev = null;
    for (const p of st.points) { const n = nav.add(p.x, p.z); if (prev) nav.link(prev, n); prev = n; }
  }
  // junctions: link nodes of different streets that lie close together
  for (const n of nav.nodes) for (const m of nav.nodes) if (n.id < m.id && Math.hypot(n.x - m.x, n.z - m.z) < 5.5) nav.link(n, m);
  // the plaza: streets that end at it are linked across it (around the fountain, not through it)
  const edge = nav.nodes.filter((n) => Math.hypot(n.x - plan.plaza.x, n.z - plan.plaza.z) < plan.plaza.r + 3);
  for (const a of edge) for (const b of edge) if (a.id < b.id) nav.link(a, b);
  const hub = edge.sort((a, b) => Math.hypot(a.x - plan.plaza.x, a.z - plan.plaza.z) - Math.hypot(b.x - plan.plaza.x, b.z - plan.plaza.z))[0] || nav.nodes[0];
  plan.hub = hub;
  const attach = (x, z) => {
    const near = nav.nearest(x, z, 60) || nav.nearest(x, z);
    const n = nav.add(x, z, 0.3);
    nav.link(n, near);
    return n;
  };
  for (const p of plan.plots) if (p.door) p.doorNode = attach(p.door.out.x, p.door.out.z);
  if (plan.keep && plan.keep.door) plan.keep.doorNode = attach(plan.keep.door.out.x, plan.keep.door.out.z);
  for (const st of plan.stalls || []) st.node = attach(st.x + Math.sin(st.rot) * -1.6, st.z + Math.cos(st.rot) * -1.6);
  if (plan.forge) plan.forge.node = attach(plan.forge.x, plan.forge.z);
  // gate exits: the outer end of each gate street
  plan.exits = plan.streets.filter((st) => st.kind === 'gate').map((st) => nav.nearest(st.points[0].x, st.points[0].z, 8)).filter(Boolean);
  return nav;
}

// ---------------- people ----------------
export class Population {
  constructor(world, seedSaveData) {
    this.world = world;
    this.npcs = [];
    this.byTown = new Map();
    this.cursor = 0;
    this.rng = new RNG(2024);
    this.dead = new Set(seedSaveData?.dead || []);
    for (const s of SETTLEMENTS) this.populate(s);
    for (const n of this.npcs) if (this.dead.has(n.id)) { n.alive = false; n.health = 0; }
    console.log('[npc] population', this.npcs.length);
  }

  pickName(female) {
    const r = this.rng;
    return { first: r.pick(female ? FIRST_F : FIRST_M), last: r.pick(SURNAMES) };
  }

  look(job, female, age, s) {
    const r = this.rng;
    const skin = r.pick(SKIN);
    let hair = age === 'old' ? r.pick([0x9a9a98, 0xc8c8c4, 0x7a7a78]) : r.pick(HAIR);
    let tunic = r.pick(DRAB), pants = r.pick(DRAB);
    const town = TOWN_COLOURS[s.id] ?? 0x6a5a3a;
    if (job === 'guard') { tunic = town; pants = 0x4a4a50; hair = 0x8a8c92; }
    else if (job === 'merchant' || job === 'vendor' || job === 'innkeeper') tunic = r.pick(RICH);
    else if (job === 'lord') { tunic = 0x4a1a5a; pants = 0x2a2a3a; }
    else if (job === 'steward') { tunic = 0x2a2a4a; }
    else if (job === 'priest') { tunic = 0xd8d4c8; pants = 0xd8d4c8; }
    else if (job === 'smith') { tunic = 0x4a3a2a; pants = 0x3a3028; }
    if (female && job !== 'guard' && r.chance(0.5)) tunic = r.pick([...RICH, ...DRAB, 0x8a6a8a, 0x5a7a8a]);
    return { skin, hair, tunic, pants, accent: 0x2a1a10 };
  }

  makeNpc(s, job, home, opts = {}) {
    const r = this.rng;
    const female = opts.female ?? (job === 'guard' ? r.chance(0.15) : job === 'priest' ? r.chance(0.3) : r.chance(0.5));
    const age = opts.age ?? (job === 'child' ? 'child' : r.chance(0.18) ? 'old' : r.chance(0.3) ? 'young' : 'adult');
    const nm = this.pickName(female);
    if (opts.last) nm.last = opts.last;
    const traits = [r.pick(TRAITS), r.pick(TRAITS)].filter((t, i, a) => a.indexOf(t) === i);
    const npc = {
      id: `${s.id}_${this.npcs.length}`, name: `${nm.first} ${nm.last}`, first: nm.first, last: nm.last,
      female, age, job, town: s, home, traits,
      look: this.look(job, female, age, s),
      h: age === 'child' ? 0.6 + r.float(0, 0.12) : (female ? 0.94 : 1.0) * r.float(0.95, 1.06),
      w: age === 'child' ? 0.72 : r.float(0.92, 1.1),
      beard: !female && age !== 'child' && age !== 'young' && r.chance(0.55),
      hunch: age === 'old' ? 0.25 : 0,
      item: job === 'guard', itemKind: 0,
      offset: r.float(-0.8, 0.8), // shifts the routine so not everyone moves at once
      speed: age === 'old' ? 1.0 : age === 'child' ? 1.6 : r.float(1.25, 1.5),
      x: 0, z: 0, y: 0, yaw: r.float(0, 6.28), phase: r.float(0, 10),
      anim: ANIM.idle, space: 'out', path: null, pathI: 0, goal: null, goalKey: '',
      health: job === 'guard' ? 140 : 50, maxHealth: job === 'guard' ? 140 : 50, alive: true,
      hostile: false, fleeing: 0, flash: 0, bark: 0, kind: 'citizen',
      memory: [], disposition: 0,
    };
    npc.role = opts.role || null;
    this.npcs.push(npc);
    return npc;
  }

  populate(s) {
    const r = this.rng;
    const plan = s.plan;
    plan.plots.forEach((p, i) => { p.id = `${s.id}_${i}`; p.town = s; });
    if (plan.keep) { plan.keep.id = `${s.id}_keep`; plan.keep.town = s; }
    const nav = buildNav(s);
    plan.nav = nav;
    const list = [];
    const target = COUNTS[s.type] ?? 20;
    const plots = plan.plots.filter((p) => p.door);
    const homes = plots.filter((p) => p.kind === 'house' || p.kind === 'shop' || p.kind === 'tavern' || p.kind === 'smithy' || p.kind === 'store' || p.kind === 'bakery' || p.kind === 'guild');
    const byKind = (k) => plots.filter((p) => p.kind === k);
    r.next();
    const add = (job, home, opts) => { const n = this.makeNpc(s, job, home, opts); list.push(n); return n; };
    // households: each house gets a family until the town is full
    const shuffled = [...homes].sort(() => r.next() - 0.5);
    const workers = [];
    for (const h of shuffled) {
      if (list.length >= target) break;
      const last = r.pick(SURNAMES);
      const size = Math.min(target - list.length, r.pick([1, 2, 2, 3, 3, 4]));
      for (let k = 0; k < size; k++) {
        const isChild = k >= 2 && r.chance(0.7);
        const n = add(isChild ? 'child' : 'citizen', h, { last, female: k === 1 ? !list[list.length - 1].female : undefined });
        if (!isChild) workers.push(n);
      }
      h.residents = list.filter((n) => n.home === h);
    }
    // jobs
    const take = (job, count, setup) => {
      for (let i = 0; i < count && workers.length; i++) {
        const n = workers.splice(Math.floor(r.next() * workers.length), 1)[0];
        n.job = job; n.look = this.look(job, n.female, n.age, s); n.item = job === 'guard';
        if (job === 'guard') { n.health = n.maxHealth = 140; }
        setup?.(n, i);
      }
    };
    const shops = plots.filter((p) => ['shop', 'store', 'bakery', 'guild'].includes(p.kind));
    take('innkeeper', byKind('tavern').length ? 1 : 0, (n) => { n.work = byKind('tavern')[0]; });
    take('barmaid', byKind('tavern').length ? (s.type === 'town' || s.type === 'port' ? 2 : 1) : 0, (n) => { n.work = byKind('tavern')[0]; });
    take('smith', plan.forge ? 1 : 0, (n) => { n.work = plan.forge; n.item = true; n.itemKind = 1; });
    take('priest', byKind('chapel').length ? 1 : 0, (n) => { n.work = byKind('chapel')[0]; });
    take('merchant', shops.length, (n, i) => { n.work = shops[i]; });
    take('vendor', (plan.stalls || []).length, (n, i) => { n.work = plan.stalls[i]; });
    if (plan.keep) {
      take('lord', 1, (n) => { n.work = plan.keep; n.title = plan.keep.kind === 'castle' ? 'Jarl' : 'Thane'; n.name = `${n.title} ${n.first} ${n.last}`; });
      take('steward', 1, (n) => { n.work = plan.keep; });
    }
    const guards = s.type === 'hamlet' ? 0 : s.type === 'village' ? 10 : 24;
    take('guard', guards, (n, i) => { n.nightShift = i % 3 === 0; });
    if (s.type === 'port') take('fisher', 8);
    take('farmer', Math.round(workers.length * 0.35));
    take('laborer', Math.round(workers.length * 0.3));
    // everyone left is a townsperson who works from home and goes to market
    for (const n of list) if (n.job === 'citizen') n.job = 'townsfolk';
    // farmers work fields near the settlement
    const fields = this.world.fields.filter((f) => Math.hypot(f.x - s.x, f.z - s.z) < s.r + 600);
    for (const n of list) if (n.job === 'farmer') n.field = fields.length ? r.pick(fields) : null;
    // start everyone where their routine puts them right now
    this.byTown.set(s.id, list);
    for (const n of list) {
      const p = n.home?.door?.out || plan.plaza;
      n.x = p.x + r.float(-1, 1); n.z = p.z + r.float(-1, 1);
    }
  }

  // ---------- routines ----------
  activity(n, hour) {
    const h = (hour - n.offset + 24) % 24;
    const s = n.town, plan = s.plan;
    const home = n.home ? { where: 'in', plot: n.home } : this.wanderSpot(n);
    const asleep = { ...home, role: 'sleep' };
    if (!n.alive) return { where: 'stay' };
    if (n.job === 'guard') {
      const onDuty = n.nightShift ? (h >= 20 || h < 6) : (h >= 6 && h < 20);
      if (!onDuty) return h >= 22 || h < 6 || (n.nightShift && h >= 6 && h < 14) ? asleep : { ...home, role: 'sit' };
      return { where: 'patrol', key: 'patrol' };
    }
    if (h >= 22 || h < 6) {
      if (n.job === 'innkeeper' && h >= 22 && h < 24) return { where: 'in', plot: n.work, role: 'serve' };
      return asleep;
    }
    if (h < 7) return { ...home, role: 'sit' };
    const evening = h >= 18;
    const lunch = h >= 12 && h < 13;
    switch (n.job) {
      case 'innkeeper': case 'barmaid': return h >= 9 ? { where: 'in', plot: n.work, role: 'serve' } : { ...home, role: 'sit' };
      case 'lord': return { where: 'in', plot: plan.keep, role: 'throne', keep: true };
      case 'steward': return { where: 'in', plot: plan.keep, role: 'stand', keep: true };
      case 'priest': return evening ? { ...home, role: 'sit' } : { where: 'in', plot: n.work, role: 'pray' };
      default: break;
    }
    if (evening) {
      if (n.age === 'child') return { ...home, role: 'sit' };
      const tavern = plan.plots.find((p) => p.kind === 'tavern');
      if (tavern && ((parseInt(n.id.split('_').pop(), 10) % 6 === 0) || n.traits.includes('fond of ale'))) return { where: 'in', plot: tavern, role: 'sit' };
      if (h < 20) return this.wanderSpot(n, 'plaza');
      return { ...home, role: 'sit' };
    }
    if (lunch && n.age !== 'child') return this.wanderSpot(n, 'plaza');
    switch (n.job) {
      case 'smith': return { where: 'out', x: n.work.x, z: n.work.z, yaw: n.work.yaw, anim: ANIM.work, node: n.work.node, key: 'forge' };
      case 'merchant': {
        const d = n.work.door?.out;
        return d ? { where: 'out', x: d.x, z: d.z, yaw: n.work.rot, anim: ANIM.idle, node: n.work.doorNode, key: 'shop' + n.work.x } : this.wanderSpot(n);
      }
      case 'vendor': {
        const st = n.work;
        return { where: 'out', x: st.x - Math.sin(st.rot) * 1.6, z: st.z - Math.cos(st.rot) * 1.6, yaw: st.rot, anim: ANIM.idle, node: st.node, key: 'stall' + st.x };
      }
      case 'farmer':
        if (n.field) {
          const f = n.field, u = ((n.id.length * 13) % 10) / 10 - 0.5, v = ((n.first.length * 7) % 10) / 10 - 0.5;
          const ca = Math.cos(f.rot), sa = Math.sin(f.rot);
          return { where: 'field', x: f.x + (u * f.w * 0.8) * ca - (v * f.l * 0.8) * sa, z: f.z + (u * f.w * 0.8) * sa + (v * f.l * 0.8) * ca, yaw: n.yaw, anim: ANIM.work, key: 'field' };
        }
        return this.wanderSpot(n);
      case 'fisher': return { where: 'field', x: s.x + Math.cos(plan.gates.find((g) => g.sea)?.angle ?? 1.57) * (plan.wallR + 40), z: s.z + Math.sin(plan.gates.find((g) => g.sea)?.angle ?? 1.57) * (plan.wallR + 40), yaw: 0, anim: ANIM.idle, key: 'docks' };
      case 'child': return this.wanderSpot(n, 'plaza');
      case 'laborer': return h < 12 || h >= 15 ? this.wanderSpot(n, 'anywhere', ANIM.work) : this.wanderSpot(n, 'plaza');
      default: return h % 3 < 1.5 ? this.wanderSpot(n, 'plaza') : { ...home, role: 'sit' };
    }
  }

  wanderSpot(n, kind = 'plaza', anim = ANIM.idle) {
    const plan = n.town.plan;
    const slot = Math.floor((this.world.clockMinutes || 0) / 25) + n.id.length; // changes every 25 game minutes
    const seed = (slot * 9301 + n.first.charCodeAt(0) * 49297) % 233280 / 233280;
    if (kind === 'plaza') {
      const a = seed * Math.PI * 2, r = plan.plaza.r * (0.3 + 0.6 * ((seed * 7) % 1));
      return { where: 'out', x: plan.plaza.x + Math.cos(a) * r, z: plan.plaza.z + Math.sin(a) * r, yaw: a + Math.PI, anim: seed > 0.6 ? ANIM.talk : anim, node: plan.hub, key: 'plaza' + slot };
    }
    const nodes = plan.nav.nodes;
    const nd = nodes[Math.floor(seed * nodes.length)];
    return { where: 'out', x: nd.x + 2, z: nd.z, yaw: seed * 6.28, anim, node: nd, key: 'any' + slot };
  }

  // ---------- simulation ----------
  update(dt, hour, player, playerSpace) {
    this.world.clockMinutes = Math.floor(hour * 60);
    const px = player.x, pz = player.z;
    // re-evaluate routines a few at a time
    const N = this.npcs.length;
    for (let k = 0; k < 40 && N; k++) {
      const n = this.npcs[this.cursor++ % N];
      if (!n.hostile && n.fleeing <= 0 && !(n.hideUntil > (this.world.clockMinutes || 0))) this.refresh(n, hour, px, pz);
    }
    for (const n of this.npcs) {
      if (n.flash > 0) n.flash = Math.max(0, n.flash - dt * 4);
      const near = Math.abs(n.x - px) < 220 && Math.abs(n.z - pz) < 220;
      if (!near) continue;
      n.near = true;
      if (!n.alive) { n.anim = ANIM.dead; continue; }
      if (n.hostile || n.talking) continue;
      this.step(n, dt, player, playerSpace);
    }
  }

  refresh(n, hour, px, pz) {
    const act = this.activity(n, hour);
    if (act.where === 'stay') return;
    const key = act.where === 'in' ? 'in' + (act.plot?.x ?? 0) + act.role : act.where === 'patrol' ? 'patrol' : act.key || act.where;
    if (key === n.goalKey) return;
    n.goalKey = key;
    n.goal = act;
    n.atGoal = false;
    const far = Math.hypot(n.x - px, n.z - pz) > 230;
    if (far) { this.arrive(n, true); return; }
    if (n.space !== 'out') this.leaveBuilding(n);
    this.planPath(n);
  }

  leaveBuilding(n) {
    const plot = n.inside;
    n.space = 'out';
    n.inside = null;
    const d = plot?.door?.out || plot?.doorNode;
    if (d) { n.x = d.x; n.z = d.z; }
  }

  targetOf(n) {
    const g = n.goal;
    if (!g) return null;
    if (g.where === 'in') { const d = g.plot?.door; return d ? { x: d.x, z: d.z, node: g.plot.doorNode } : null; }
    if (g.where === 'patrol') {
      const plan = n.town.plan;
      const pts = [...plan.exits, plan.hub];
      if (plan.keep?.doorNode) pts.push(plan.keep.doorNode);
      const nd = pts[Math.floor(Math.random() * pts.length)] || plan.hub;
      return { x: nd.x + (Math.random() - 0.5) * 3, z: nd.z + (Math.random() - 0.5) * 3, node: nd };
    }
    return { x: g.x, z: g.z, node: g.node };
  }

  planPath(n) {
    const t = this.targetOf(n);
    if (!t) return;
    const plan = n.town.plan, nav = plan.nav;
    const inside = (x, z) => !plan.walled || Math.hypot(x - n.town.x, z - n.town.z) < plan.wallR;
    let pts = [];
    const startNode = nav.nearest(n.x, n.z, 40) || nav.nearest(n.x, n.z);
    if (n.goal.where === 'field' || !inside(t.x, t.z)) {
      // leave through the nearest gate, then cross open ground
      let exit = null, bd = Infinity;
      for (const e of plan.exits) { const d = Math.hypot(e.x - t.x, e.z - t.z); if (d < bd) { bd = d; exit = e; } }
      if (inside(n.x, n.z) && exit) pts = (nav.path(startNode, exit) || []).map((q) => ({ x: q.x, z: q.z }));
      pts.push({ x: t.x, z: t.z });
    } else {
      let from = startNode;
      if (!inside(n.x, n.z) && plan.exits.length) {
        let bd = Infinity;
        for (const e of plan.exits) { const d = Math.hypot(e.x - n.x, e.z - n.z); if (d < bd) { bd = d; from = e; } }
        pts.push({ x: from.x, z: from.z });
      }
      const goalNode = t.node || nav.nearest(t.x, t.z, 40) || nav.nearest(t.x, t.z);
      const p = nav.path(from, goalNode);
      if (p) pts.push(...p.map((q) => ({ x: q.x, z: q.z })));
      pts.push({ x: t.x, z: t.z });
    }
    n.path = pts;
    n.pathI = 0;
  }

  arrive(n, teleport) {
    const g = n.goal;
    if (!g) return;
    if (g.where === 'in' && g.plot) {
      n.space = 'in:' + g.plot.id;
      n.inside = g.plot;
      n.indoorRole = g.role;
      const d = g.plot.door;
      if (d) { n.x = d.x; n.z = d.z; }
    } else if (g.where === 'patrol') {
      if (teleport) { const t = this.targetOf(n); if (t) { n.x = t.x; n.z = t.z; } }
      n.space = 'out';
    } else {
      if (teleport) { n.x = g.x; n.z = g.z; }
      n.space = 'out';
      n.yaw = g.yaw ?? n.yaw;
      n.anim = g.anim ?? ANIM.idle;
    }
    n.path = null;
    n.atGoal = true;
  }

  step(n, dt, player, playerSpace) {
    if (n.space !== 'out') return;
    n.phase += dt * 1.3;
    const dp = Math.hypot(player.x - n.x, player.z - n.z);
    // fleeing from danger: run home along the streets and bolt the door
    if (n.fleeing > 0) {
      n.fleeing -= dt;
      if (n.path && n.pathI < n.path.length) {
        const t = n.path[n.pathI];
        if (Math.hypot(t.x - n.x, t.z - n.z) < 0.7) n.pathI++;
        else this.move(n, t.x, t.z, 4.6, dt, ANIM.run);
      } else if (n.home?.door) {
        n.goal = { where: 'in', plot: n.home, role: 'cower' };
        this.arrive(n, false);
        n.fleeing = 0;
        n.hideUntil = (this.world.clockMinutes || 0) + 90;
        n.goalKey = 'hiding';
      } else {
        const ax = n.x - player.x, az = n.z - player.z, l = Math.hypot(ax, az) || 1;
        this.move(n, n.x + (ax / l) * 5, n.z + (az / l) * 5, 4.6, dt, ANIM.run);
        if (n.fleeing <= 0) n.goalKey = '';
      }
      return;
    }
    if (n.path && n.pathI < n.path.length) {
      // pause politely when the player stands in the way
      if (dp < 1.2 && playerSpace === 'out') { n.anim = ANIM.idle; n.yaw = Math.atan2(player.x - n.x, player.z - n.z); return; }
      const t = n.path[n.pathI];
      if (Math.hypot(t.x - n.x, t.z - n.z) < 0.6) { n.pathI++; return; }
      this.move(n, t.x, t.z, n.speed, dt, ANIM.walk);
      return;
    }
    if (n.goal && !n.atGoal) this.arrive(n, false);
    if (n.goal?.where === 'patrol') {
      n.anim = ANIM.idle;
      n.patrolWait = (n.patrolWait ?? 8) - dt;
      if (n.patrolWait <= 0) { n.patrolWait = 8 + Math.random() * 12; this.planPath(n); }
    }
    // turn towards a nearby player who lingers
    if (dp < 3 && playerSpace === 'out' && n.anim !== ANIM.work) {
      const want = Math.atan2(player.x - n.x, player.z - n.z);
      n.yaw += Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw)) * Math.min(1, dt * 3);
    }
  }

  move(n, tx, tz, speed, dt, anim) {
    const dx = tx - n.x, dz = tz - n.z, l = Math.hypot(dx, dz);
    if (l < 1e-3) return;
    const s = Math.min(l, speed * dt);
    n.x += (dx / l) * s; n.z += (dz / l) * s;
    // walls, houses and stalls are solid for people too
    if (this.collision) {
      const pos = { x: n.x, z: n.z }, y = this.world.height(n.x, n.z);
      this.collision.resolve(pos, 0.3, y, y + 1.7, y + 0.5);
      n.x = pos.x; n.z = pos.z;
    }
    const want = Math.atan2(dx, dz);
    n.yaw += Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw)) * Math.min(1, dt * 8);
    n.anim = anim;
    n.phase += dt * speed * (anim === ANIM.run ? 2.6 : 3.4);
  }

  // people standing outdoors near a point (for rendering, talking, combat)
  nearbyOutdoor(x, z, r) {
    const out = [];
    for (const n of this.npcs) if (n.space === 'out' && Math.abs(n.x - x) < r && Math.abs(n.z - z) < r && Math.hypot(n.x - x, n.z - z) < r) out.push(n);
    return out;
  }

  inside(plotId) { return this.npcs.filter((n) => n.space === 'in:' + plotId); }

  // a path between two points through a settlement's streets (used by fleeing people and pursuing guards)
  pathBetween(s, fx, fz, tx, tz) {
    const plan = s.plan, nav = plan.nav;
    const inside = (x, z) => !plan.walled || Math.hypot(x - s.x, z - s.z) < plan.wallR;
    const a = nav.nearest(fx, fz, 40) || nav.nearest(fx, fz);
    let goal = nav.nearest(tx, tz, 40) || nav.nearest(tx, tz);
    let tail = [{ x: tx, z: tz }];
    if (!inside(tx, tz)) {
      let bd = Infinity;
      for (const e of plan.exits) { const d = Math.hypot(e.x - tx, e.z - tz); if (d < bd) { bd = d; goal = e; } }
    }
    const p = nav.path(a, goal);
    return [...(p || []).map((q) => ({ x: q.x, z: q.z })), ...tail];
  }

  townAt(x, z) {
    for (const s of SETTLEMENTS) if (Math.hypot(s.x - x, s.z - z) < s.r * 1.6) return s;
    return null;
  }

  // townsfolk witnessing an attack: civilians run home, every guard in the settlement turns out
  alarm(x, z) {
    const s = this.townAt(x, z);
    for (const n of this.npcs) {
      if (!n.alive) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (n.job === 'guard' && (n.town === s || d < 80)) {
        if (!n.hostile) {
          n.hostile = true; n.kind = 'guard';
          if (n.space !== 'out') this.leaveBuilding(n);
          // off-duty guards far away come running in from the nearest gate
          if (Math.hypot(n.x - x, n.z - z) > 160 && n.town.plan.exits.length) { const e = n.town.plan.exits[Math.floor(Math.random() * n.town.plan.exits.length)]; n.x = e.x; n.z = e.z; }
        }
      } else if (n.space === 'out' && d < 45 && n.job !== 'guard') {
        n.fleeing = 40;
        n.path = n.home?.doorNode ? this.pathBetween(n.town, n.x, n.z, n.home.door.out.x, n.home.door.out.z) : null;
        n.pathI = 0;
      }
    }
  }
}

export { distToSegment };
