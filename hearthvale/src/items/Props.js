// Loose objects in the world. Every item lying around is one of these: it can be picked up, carried,
// dropped, thrown, stacked and placed. Resting objects become solid so you can stack things on them and
// stand on the big ones.
import * as THREE from 'three';
import { ITEMS } from './Items.js';
import { WATER, DEEP } from '../world/World.js';

const FLOATS = new Set(['log', 'plank', 'stick', 'firewood', 'crate', 'barrel', 'apple', 'chair', 'stool', 'bench', 'table']);
let NEXT = 1;

export class Props {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.awake = new Set();
    this.visT = 0;
    this.raycaster = new THREE.Raycaster();
    this.tmp = new THREE.Vector3();
  }

  spawn(type, x, y, z, rot = 0, extra = {}) {
    const def = ITEMS[type];
    if (!def) return null;
    const mesh = new THREE.Mesh(this.game.itemModels[type], this.game.mat);
    mesh.castShadow = def.solid;
    mesh.receiveShadow = def.bulky;
    mesh.matrixAutoUpdate = false;
    const p = { id: extra.id || NEXT++, type, def, x, y, z, rot, vx: 0, vy: 0, vz: 0, spin: 0, mesh, col: null, data: extra.data || null, owner: extra.owner || null, town: extra.town || null };
    if (typeof p.id === 'number' && p.id >= NEXT) NEXT = p.id + 1;
    mesh.userData.prop = p;
    this.list.push(p);
    this.game.scene.add(mesh);
    this.sync(p);
    if (extra.rest) this.settle(p); else this.awake.add(p);
    return p;
  }

  // throw something into the world with a little pop (harvest drops)
  pop(type, x, y, z, spread = 1.5) {
    const a = Math.random() * Math.PI * 2;
    const p = this.spawn(type, x, y, z, Math.random() * 6.28);
    if (!p) return null;
    p.vx = Math.cos(a) * spread * (0.4 + Math.random() * 0.6);
    p.vz = Math.sin(a) * spread * (0.4 + Math.random() * 0.6);
    p.vy = 3 + Math.random() * 2;
    p.spin = (Math.random() - 0.5) * 6;
    return p;
  }

  remove(p) {
    this.unsettle(p);
    this.awake.delete(p);
    this.game.scene.remove(p.mesh);
    const i = this.list.indexOf(p);
    if (i >= 0) this.list.splice(i, 1);
    if (p.def.boards) this.wakeAround(p.x, p.y, p.z, Math.max(p.def.hx, p.def.hz) + 0.1, 0.05, p.def.hy + 0.1);
    else this.wakeAround(p.x, p.y + p.def.hy, p.z, Math.max(p.def.hx, p.def.hz) + 0.05);
  }

  sync(p) {
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.set(0, p.rot, 0);
    p.mesh.updateMatrix();
  }

  settle(p) {
    this.awake.delete(p);
    p.vx = p.vy = p.vz = p.spin = 0;
    p.resting = true;
    this.unsettle(p, true);
    if (p.def.solid) {
      const c = this.game.collision.addBox(p.x, p.z, p.def.hx, p.def.hz, p.rot, p.y, p.y + p.def.hy, 'prop');
      c.prop = p;
      // only furniture-sized things stop you walking; small ones you just step over
      if (p.def.hy < 0.45 && !p.def.bulky) c.noBlock = true;
      p.col = c;
      // shelves: things can sit on every board, not just on top
      if (p.def.boards) {
        c.noStand = true;
        c.noProps = true; // things sit inside the shelf's frame
        p.cols = p.def.boards.map((by) => {
          const b = this.game.collision.addBox(p.x, p.z, p.def.hx - 0.03, p.def.hz - 0.01, p.rot, p.y + by - 0.04, p.y + by, 'prop');
          b.noBlock = true; b.noCeil = true; b.prop = p;
          return b;
        });
      }
    }
    this.sync(p);
  }

  unsettle(p, keepFlag) {
    if (p.col) { this.game.collision.remove(p.col); p.col = null; }
    if (p.cols) { for (const c of p.cols) this.game.collision.remove(c); p.cols = null; }
    if (!keepFlag) p.resting = false;
  }

  wake(p) {
    if (p.held) return;
    this.unsettle(p);
    this.awake.add(p);
  }

  // wake only what was resting on the thing that moved (its base near height y), not its neighbours
  wakeAround(x, y, z, r, below = 0.15, above = 0.12) {
    for (const q of this.list) {
      if (!q.resting || q.held) continue;
      if (Math.abs(q.x - x) < r && Math.abs(q.z - z) < r && q.y >= y - below && q.y <= y + above) this.wake(q);
    }
  }

  // highest surface below a point that something can rest on
  surfaceAt(x, z, r, maxY) {
    const g = this.game;
    let h = maxY < DEEP ? -Infinity : g.world.height(x, z);
    const s = g.collision.groundAt(x, z, r, maxY);
    if (s > h) h = s;
    const n = g.nature.standTop(x, z, maxY);
    if (n > h) h = n;
    return h;
  }

  update(dt, cam) {
    const g = this.game;
    for (const p of this.awake) {
      if (p.held) continue;
      p.vy -= 22 * dt;
      p.x += p.vx * dt; p.z += p.vz * dt;
      const ny = p.y + p.vy * dt;
      p.rot += p.spin * dt;
      // walls stop sideways motion
      const r = Math.min(p.def.hx, p.def.hz, 0.25);
      this.tmp.set(p.x, 0, p.z);
      if (g.collision.resolve(this.tmp, r, p.y + 0.1, p.y + p.def.hy, p.y + 0.12, 'noProps')) {
        p.x = this.tmp.x; p.z = this.tmp.z; p.vx *= -0.2; p.vz *= -0.2;
      }
      let ground = this.surfaceAt(p.x, p.z, Math.min(p.def.hx, p.def.hz) * 0.6, p.y + 0.2);
      if (FLOATS.has(p.type) && ground < WATER - p.def.hy * 0.5) ground = WATER - p.def.hy * 0.5 + Math.sin(g.time * 2 + p.x) * 0.03;
      if (ny <= ground) {
        p.y = ground;
        if (p.vy < -5) {
          p.vy = -p.vy * 0.22; p.vx *= 0.55; p.vz *= 0.55; p.spin *= 0.5;
          if (p.def.w > 5) g.audio.thud(Math.min(1, p.def.w / 30));
        } else {
          p.vy = 0;
          const k = Math.exp(-10 * dt);
          p.vx *= k; p.vz *= k; p.spin *= k;
          if (Math.hypot(p.vx, p.vz) < 0.15 && !FLOATS.has(p.type) || (FLOATS.has(p.type) && ground >= WATER - p.def.hy && Math.hypot(p.vx, p.vz) < 0.15)) this.settle(p);
        }
      } else p.y = ny;
      if (p.y < -60) p.y = -60;
      // thrown things hit whoever is in the way
      if (p.thrown) {
        const sp = Math.hypot(p.vx, p.vy, p.vz);
        if (sp < 3) p.thrown = false;
        else {
          for (const n of g.people.active) {
            if (n.hidden || n.down || Math.abs(n.x - p.x) > 0.6 || Math.abs(n.z - p.z) > 0.6 || p.y < n.y || p.y > n.y + 1.9) continue;
            g.people.hitBy(n, p, sp); p.vx *= -0.3; p.vz *= -0.3; p.thrown = false; break;
          }
          for (const a of g.animals.list) {
            if (!p.thrown || Math.abs(a.x - p.x) > a.P.r || Math.abs(a.z - p.z) > a.P.r || p.y > a.y + a.P.cy * 2) continue;
            g.animals.hit(a, p.def.w * sp * 0.3); p.vx *= -0.3; p.vz *= -0.3; p.thrown = false;
          }
        }
      }
      this.sync(p);
    }
    // hide what is far away
    this.visT -= dt;
    if (this.visT <= 0) {
      this.visT = 0.4;
      for (const p of this.list) {
        const d = Math.abs(p.x - cam.x) + Math.abs(p.z - cam.z);
        p.mesh.visible = p.held || d < (p.def.bulky ? 130 : p.def.solid ? 80 : 40);
      }
    }
  }

  // nearest prop the ray touches
  raycast(origin, dir, maxDist, skip) {
    const cands = [];
    for (const p of this.list) {
      if (p === skip || p.held || !p.mesh.visible) continue;
      const dx = p.x - origin.x, dz = p.z - origin.z;
      const rr = maxDist + 2.5;
      if (dx * dx + dz * dz < rr * rr && Math.abs(p.y - origin.y) < maxDist + 3) cands.push(p.mesh);
    }
    if (!cands.length) return null;
    this.raycaster.set(origin, dir);
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(cands, false);
    if (!hits.length) return null;
    // small things are easy to miss: prefer an exact hit, otherwise nothing
    const h = hits[0];
    return { prop: h.object.userData.prop, t: h.distance, point: h.point, normal: h.face ? h.face.normal : null };
  }

  // things lying near a point (for "take everything" or customers browsing)
  near(x, z, r, fn) {
    for (const p of this.list) if (!p.held && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) fn(p);
  }

  // what's carried is saved as set down at your feet, but stays in your arms in the game
  serialize(feet) {
    return this.list.filter((p) => (!p.held || feet) && !p.temp).map((p) => {
      const at = p.held ? feet : p;
      const o = [p.type, +at.x.toFixed(2), +(p.held ? feet.y + 0.05 : p.y).toFixed(2), +at.z.toFixed(2), +p.rot.toFixed(2)];
      if (p.data || p.owner || p.town) o.push({ d: p.data, o: p.owner, t: p.town });
      return o;
    });
  }

  clear() {
    for (const p of [...this.list]) { this.unsettle(p); this.game.scene.remove(p.mesh); }
    this.list = []; this.awake.clear();
  }

  load(arr) {
    this.clear();
    for (const o of arr) {
      if (!Array.isArray(o) || !ITEMS[o[0]] || ![o[1], o[2], o[3]].every(Number.isFinite)) continue;
      const ex = o[5] || {};
      this.spawn(o[0], o[1], o[2], o[3], o[4], { data: ex.d || null, owner: ex.o || null, town: ex.t || null, rest: true });
    }
  }
}
