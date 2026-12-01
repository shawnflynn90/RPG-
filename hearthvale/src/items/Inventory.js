// The backpack: counts of each kind of item, limited by weight. Bulky things (furniture, workstations)
// do not fit and must be carried in your arms.
import { ITEMS } from './Items.js';

export class Inventory {
  constructor(capacity = 50) {
    this.items = {};
    this.capacity = capacity;
  }
  count(id) { return this.items[id] || 0; }
  weight() { let w = 0; for (const k in this.items) w += (ITEMS[k]?.w || 0) * this.items[k]; return w; }
  fits(id, n = 1) { if (!ITEMS[id]) return false; return !ITEMS[id].bulky && this.weight() + ITEMS[id].w * n <= this.capacity + 1e-6; }
  add(id, n = 1) { if (!ITEMS[id] || !(n > 0)) { console.warn('[hearthvale] unknown item', id); return; } this.items[id] = (this.items[id] || 0) + n; }
  take(id, n = 1) {
    if (this.count(id) < n) return false;
    this.items[id] -= n;
    if (this.items[id] <= 0) delete this.items[id];
    return true;
  }
  has(req) { for (const k in req) if (this.count(k) < req[k]) return false; return true; }
  takeAll(req) { if (!this.has(req)) return false; for (const k in req) this.take(k, req[k]); return true; }
  list() {
    const order = ['quest', 'tool', 'gear', 'potion', 'dish', 'food', 'crop', 'seed', 'reagent', 'material', 'goods', 'furniture', 'station', 'coins'];
    return Object.keys(this.items).filter((k) => ITEMS[k]).sort((a, b) => order.indexOf(ITEMS[a].cat) - order.indexOf(ITEMS[b].cat) || ITEMS[a].name.localeCompare(ITEMS[b].name));
  }
}
