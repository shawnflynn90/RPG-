// HUD and panels. Panels are plain HTML rebuilt from a render function; buttons carry data-act and
// data-arg attributes that are dispatched to the panel's action handlers.
import { ITEMS } from '../items/Items.js';
import { GROUND_COLORS, HALF, WORLD } from '../world/World.js';

const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(game) {
    this.game = game;
    this.panelOpen = false;
    this.panelDef = null;
    $('#panel-close').onclick = () => this.closePanel();
    $('#panel').addEventListener('click', (e) => {
      if (e.target.id === 'panel') { this.closePanel(); return; }
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled || !this.panelDef) return;
      const fn = this.panelDef.actions?.[b.dataset.act];
      if (fn) { const r = fn(b.dataset.arg, b); if (r) this.toast(r); if (this.panelOpen) this.refresh(); }
    });
    $('#panel').addEventListener('keydown', (e) => e.stopPropagation());
    $('#panel').addEventListener('keyup', (e) => e.stopPropagation());
    this.lastHud = {};
  }

  // ---------- panels ----------
  open(def) {
    this.panelDef = def;
    this.panelOpen = true;
    $('#panel').classList.remove('hidden');
    this.game.input.enabled = false;
    this.game.input.exitLock();
    this.game.input.keys.clear();
    this.refresh();
    def.onOpen?.();
  }

  refresh() {
    const d = this.panelDef;
    if (!d) return;
    const body = $('#panel-body');
    const scroll = body.scrollTop;
    const focusId = document.activeElement?.id;
    $('#panel-title').textContent = typeof d.title === 'function' ? d.title() : d.title;
    $('#panel-sub').innerHTML = d.sub ? (typeof d.sub === 'function' ? d.sub() : d.sub) : '';
    body.innerHTML = d.body();
    body.scrollTop = scroll;
    if (focusId) document.getElementById(focusId)?.focus();
    d.after?.(body);
  }

  closePanel() {
    if (!this.panelOpen) return;
    const d = this.panelDef;
    this.panelOpen = false;
    this.panelDef = null;
    $('#panel').classList.add('hidden');
    d?.onClose?.();
    this.game.resumePlay();
  }

  // ---------- HUD bits ----------
  prompt(html) { if (this.lastPrompt !== html) { $('#prompt').innerHTML = html || ''; this.lastPrompt = html; } }
  crosshair(active) { $('#crosshair').classList.toggle('active', !!active); }

  toast(text) {
    const el = document.createElement('div');
    el.textContent = text;
    $('#toasts').appendChild(el);
    while ($('#toasts').children.length > 5) $('#toasts').firstChild.remove();
    setTimeout(() => el.remove(), 4000);
  }

  subtitle(name, text, secs = 5) {
    $('#subtitle').innerHTML = `<b>${esc(name)}:</b> ${esc(text)}`;
    clearTimeout(this.subT);
    this.subT = setTimeout(() => ($('#subtitle').innerHTML = ''), secs * 1000);
  }

  levelUp(name, lvl) {
    const el = document.getElementById('levelup');
    el.innerHTML = `<small>Level up</small>${esc(name)} ${lvl}`;
    el.classList.add('on');
    clearTimeout(this.lvT);
    this.lvT = setTimeout(() => el.classList.remove('on'), 2600);
  }

  xpPop(text) {
    const el = document.getElementById('xp');
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(this.xpT);
    this.xpT = setTimeout(() => el.classList.remove('on'), 1400);
  }

  // the quest you're following, top right
  tracker() {
    const g = this.game, Q = g.quests;
    let q = Q.list.find((x) => x.id === g.tracked && x.state === 'active') || Q.active()[0];
    let html = '';
    if (q) {
      html = `<b>${esc(q.title)}</b>` + q.steps.map((st) => `<div class="${Q.stepDone(q, st) ? 'ok' : ''}">${Q.stepDone(q, st) ? '✓' : '•'} ${esc(Q.progressText(q, st))}</div>`).join('') + (Q.ready(q) ? `<div class="ok">Return to ${esc(q.giverName)}</div>` : '');
    }
    const owed = Object.entries(g.law.bounty).filter(([, v]) => v > 0);
    if (owed.length) html += `<div style="color:var(--bad)">Wanted: ${owed.map(([t, v]) => `${esc(g.world.towns.find((tt) => tt.id === t)?.name)} (${v}g)`).join(', ')}</div>`;
    this.set('tracker', html, 'innerHTML');
  }

  flash() {
    const f = $('#flash');
    f.classList.add('on');
    setTimeout(() => f.classList.remove('on'), 80);
  }

  set(id, v, prop = 'textContent') {
    if (this.lastHud[id] === v) return;
    this.lastHud[id] = v;
    document.getElementById(id)[prop] = v;
  }

  hud() {
    const g = this.game, p = g.player;
    this.set('clock', `Day ${g.sky.day + 1} · ${g.sky.timeString()}`);
    this.set('gold', `${g.gold} gold`);
    const t = g.world.townAt(p.pos.x, p.pos.z, 30);
    this.set('place', t ? t.name : '');
    document.getElementById('bar-health').style.width = `${Math.max(0, p.health)}%`;
    document.getElementById('bar-stamina').style.width = `${p.stamina}%`;
    document.getElementById('bar-hunger').style.width = `${p.hunger}%`;
    const held = g.held ? `Carrying: <b>${esc(g.held.def.name)}</b>` : '';
    const fx = g.alchemy.hud();
    this.set('held', `${fx.length ? `<small style="color:#c9a8ff">${fx.map(esc).join('<br>')}</small><br>` : ''}${held}<br><small>Pack ${g.inv.weight().toFixed(0)}/${g.inv.capacity} kg</small>`, 'innerHTML');
    // hotbar
    const slots = g.hotbar();
    const sig = slots.map((s) => s.id).join() + g.tool + (g.held ? 1 : 0);
    if (sig !== this.lastHud.hot) {
      this.lastHud.hot = sig;
      $('#hotbar').innerHTML = slots.map((s, i) => `<div data-slot="${i}" class="${s.id === g.tool && !g.held ? 'on' : ''}"><small>${i + 1}</small>${esc(s.name)}</div>`).join('');
      $('#hotbar').querySelectorAll('div').forEach((el) => (el.onclick = () => g.selectSlot(+el.dataset.slot)));
    }
    // build palette
    const bb = $('#buildbar');
    if (g.tool === 'hammer' && !g.held) {
      bb.classList.remove('hidden');
      const sig2 = g.buildType + JSON.stringify(g.inv.items);
      if (sig2 !== this.lastHud.build) {
        this.lastHud.build = sig2;
        bb.innerHTML = g.buildList().map(({ id, def, ok }) => `<div data-b="${id}" class="${id === g.buildType ? 'on' : ''} ${ok ? '' : 'no'}">${esc(def.name)}<br><small>${Object.entries(def.cost).map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`).join(', ')}</small></div>`).join('');
        bb.querySelectorAll('div').forEach((el) => (el.onclick = () => { g.buildType = el.dataset.b; this.lastHud.build = null; }));
      }
    } else bb.classList.add('hidden');
    // goals
    const gl = g.goalList();
    const gs = JSON.stringify(gl) + g.settings.goals;
    if (gs !== this.lastHud.goals) {
      this.lastHud.goals = gs;
      $('#goals').innerHTML = g.settings.goals && gl.length ? `<h4>Ideas</h4>${gl.map((x) => `<div class="${x.done ? 'done' : ''}">${esc(x.text)}</div>`).join('')}` : '';
    }
  }

  // ---------- map ----------
  openMap() {
    const g = this.game;
    $('#map').classList.remove('hidden');
    g.input.enabled = false; g.input.exitLock();
    this.mapOpen = true;
    const cv = $('#map-canvas');
    const S = 768;
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d');
    if (!this.mapImg) {
      const img = ctx.createImageData(S, S);
      const w = g.world;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const x = -HALF + (i + 0.5) * WORLD / S, z = -HALF + (j + 0.5) * WORLD / S;
        const h = w.base(x, z);
        let c;
        if (h < 0) { const d = Math.min(1, -h / 30); c = [70 - d * 30, 110 - d * 35, 140 - d * 30]; }
        else {
          const fm = w.forestMask(x, z);
          const base = h > 210 ? GROUND_COLORS.snow : h > 150 ? GROUND_COLORS.rock : fm > 0.55 ? GROUND_COLORS.forest : h < 2.2 ? GROUND_COLORS.sand : GROUND_COLORS.grass;
          const shade = 0.85 + Math.min(0.3, h / 600);
          c = base.map((v) => v * 255 * shade);
          // hill shading
          const hx = w.base(x + 12, z) - h, hz = w.base(x, z + 12) - h;
          const lit = 1 - (hx + hz) * 0.02;
          c = c.map((v) => Math.max(0, Math.min(255, v * lit)));
        }
        const o = (j * S + i) * 4;
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
      this.mapImg = img;
    }
    this.drawMap();
    cv.onclick = (e) => {
      const r = cv.getBoundingClientRect();
      const x = -HALF + (e.clientX - r.left) / r.width * WORLD, z = -HALF + (e.clientY - r.top) / r.height * WORLD;
      const t = g.world.towns.find((tt) => Math.hypot(tt.x - x, tt.z - z) < 160);
      if (!t) return;
      if (!g.visited.has(t.id)) { $('#map-info').textContent = `${t.name}: you have not been there yet.`; return; }
      const d = Math.hypot(t.x - g.player.pos.x, t.z - g.player.pos.z);
      const hours = Math.max(1, Math.round(d / 900));
      this.closeMap(); g.travelTo(t, hours);
    };
    $('#map-close').onclick = () => this.closeMap();
  }

  drawMap() {
    const g = this.game, cv = $('#map-canvas'), ctx = cv.getContext('2d'), S = cv.width;
    const P = (x, z) => [(x + HALF) / WORLD * S, (z + HALF) / WORLD * S];
    ctx.putImageData(this.mapImg, 0, 0);
    ctx.strokeStyle = 'rgba(120, 85, 50, 0.9)'; ctx.lineWidth = 2;
    for (const r of g.world.roads) {
      ctx.beginPath();
      r.pts.forEach((p, k) => { const [a, b] = P(p.x, p.z); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
      ctx.stroke();
    }
    ctx.font = '600 13px Georgia, serif';
    ctx.textAlign = 'center';
    for (const t of g.world.towns) {
      const [a, b] = P(t.x, t.z);
      ctx.fillStyle = g.visited.has(t.id) ? '#3a2412' : 'rgba(58,36,18,0.55)';
      const s = t.kind === 'city' ? 7 : t.kind === 'town' ? 6 : 4.5;
      ctx.fillRect(a - s, b - s, s * 2, s * 2);
      ctx.fillStyle = '#1d140b';
      ctx.strokeStyle = 'rgba(255,245,220,0.8)'; ctx.lineWidth = 3;
      ctx.strokeText(t.name, a, b - 11); ctx.fillText(t.name, a, b - 11);
    }
    // your buildings and shops
    ctx.fillStyle = '#e8b65a';
    for (const p of g.building.pieces.values()) if (!p.town && p.type === 'foundation') { const [a, b] = P((p.i + 0.5) * 3, (p.j + 0.5) * 3); ctx.fillRect(a - 2, b - 2, 4, 4); }
    for (const s of g.business.shops()) { const [a, b] = P(s.counter.x, s.counter.z); ctx.beginPath(); ctx.arc(a, b, 5, 0, 6.3); ctx.fill(); }
    // quests
    ctx.font = '700 18px Georgia, serif';
    for (const q of g.quests.active()) {
      let tx = null, tz = null;
      if (q.key === 'locket' && !g.inv.count('locket')) { tx = q.spot.x; tz = q.spot.z; }
      else if (q.key === 'letter') { const n = g.towns.people.find((p) => p.id === q.to); const t = g.world.towns.find((tt) => tt.id === n?.town); if (t) { tx = t.x; tz = t.z; } }
      else if (g.quests.ready(q)) { const t = g.world.towns.find((tt) => tt.id === q.town); tx = t.x; tz = t.z; }
      if (tx === null) continue;
      const [a, b] = P(tx, tz);
      ctx.fillStyle = '#ffd45a'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 3;
      ctx.strokeText(q.key === 'locket' ? '✕' : '!', a + 10, b + 6); ctx.fillText(q.key === 'locket' ? '✕' : '!', a + 10, b + 6);
    }
    // you
    const [px, pz] = P(g.player.pos.x, g.player.pos.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-g.player.yaw);
    ctx.fillStyle = '#d43a2a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    $('#map-info').textContent = 'Click a town you have visited to travel there. Gold squares are your buildings, gold dots your shops, ! and ✕ mark quests.';
  }

  closeMap() {
    $('#map').classList.add('hidden');
    this.mapOpen = false;
    this.game.resumePlay();
  }
}
