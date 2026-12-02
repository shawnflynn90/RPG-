// HUD and panels. Panels are plain HTML rebuilt from a render function; buttons carry data-act and
// data-arg attributes that are dispatched to the panel's action handlers.
import { identityOf } from '../build/Identity.js';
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
    $('#panel').classList.toggle('side', !!def.side);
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
    const tabs = $('#panel-tabs');
    tabs.innerHTML = (d.tabs || []).map((t, i) => `<button class="${t.on ? 'on' : ''}" data-tab="${i}">${esc(t.label)}</button>`).join('');
    tabs.style.display = d.tabs ? '' : 'none';
    tabs.querySelectorAll('button').forEach((b) => { b.onclick = () => d.tabs[+b.dataset.tab].fn(); });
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

  // a compass strip along the top: the directions, your home, your horse and the quest you follow
  compass() {
    const g = this.game, P = g.player, strip = document.getElementById('compass-strip');
    const marks = [['N', 0], ['NE', 45, 1], ['E', 90], ['SE', 135, 1], ['S', 180], ['SW', 225, 1], ['W', 270], ['NW', 315, 1]];
    const bearing = (x, z) => ((Math.atan2(x - P.pos.x, -(z - P.pos.z)) * 180 / Math.PI) + 360) % 360;
    const extra = [];
    if (g.home) extra.push(['⌂', bearing(g.home.x, g.home.z)]);
    const horse = g.horses.list.find((h) => h.owned && h !== P.riding);
    if (horse) extra.push(['♞', bearing(horse.x, horse.z)]);
    const q = g.quests.list.find((x) => x.id === g.tracked && x.state === 'active') || g.quests.active()[0];
    if (q) {
      let t = null;
      if (g.quests.fetching(q)) t = q.cache;
      else if (q.spot && !g.quests.ready(q)) t = q.spot;
      else { const tw = g.world.towns.find((tt) => tt.id === (q.key === 'letter' ? g.towns.people.find((p) => p.id === q.to)?.town : q.town)); if (tw) t = tw; }
      if (t) extra.push(['!', bearing(t.x, t.z), 'q']);
    }
    for (const c of g.bandits.camps) if (c.found && !g.bandits.cleared(c) && Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 1500) extra.push(['✕', bearing(c.x, c.z), 'red']);
    const sm = !g.underground && g.story?.marker();
    if (sm && g.story.step() >= 1) extra.push(['★', bearing(sm.x, sm.z), 'q']);
    if (g.places?.treasure && !g.underground) extra.push(['✕', bearing(g.places.treasure.x, g.places.treasure.z), 'q']);
    const head = ((-P.yaw * 180 / Math.PI) % 360 + 360) % 360;
    const W = strip.clientWidth || 300;
    const html = [];
    const place = (txt, b, cls) => { let d = ((b - head + 540) % 360) - 180; if (Math.abs(d) > 75) return; html.push(`<span class="${cls}" style="left:${(50 + d / 150 * 100).toFixed(1)}%">${txt}</span>`); };
    for (const [t, b, minor] of marks) place(t, b, minor ? 'minor' : '');
    for (const [t, b, k] of extra) place(t, b, k === 'red' ? 'mk red' : 'mk');
    const sig = html.join('');
    if (sig !== this.lastCompass) { strip.innerHTML = sig + '<i id="compass-tick"></i>'; this.lastCompass = sig; }
    void W;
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
    // twice a second is plenty (building the journal's entries isn't free)
    const now = performance.now();
    if (now - (this.trackerT || 0) < 500) return;
    this.trackerT = now;
    // the quests you're following (up to three); if none, the story and the first active favour
    const J = g.journal, ents = J.entries();
    let shown = ents.filter((e) => g.trackedSet.has(e.id) && !e.done);
    if (!shown.length) shown = ents.filter((e) => (e.story || e.group === 'Active') && !e.done).slice(0, 2);
    let html = '';
    for (const e of shown.slice(0, 3)) {
      const next = e.steps.find((s) => !s.done) || e.steps[e.steps.length - 1];
      html += `<div class="tq"><b>${e.story ? '★ ' : ''}${esc(e.title)}</b>${e.steps.filter((s) => !s.done).slice(0, 2).map((s) => `<div>• ${esc(s.text)}</div>`).join('') || (next ? `<div class="ok">✓ ${esc(next.text)}</div>` : '')}</div>`;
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
    this.set('clock', `Day ${g.sky.day + 1} · ${g.sky.timeString()}${g.weather && !g.underground ? ` · ${g.weather.icon} ${g.weather.word}` : ''} · Lv ${g.skills.charLevel()}`);
    // sneaking: are you hidden?
    const sn = document.getElementById('sneak');
    if (p.crouch && !p.riding) {
      sn.classList.remove('hidden');
      const st = g.stealth.state;
      this.set('sneak', st === 'seen' ? '👁 Seen' : st === 'noticed' ? '👁 Noticed' : '◌ Hidden');
      sn.className = st === 'seen' ? 'seen' : st === 'noticed' ? 'noticed' : 'hidden-state';
    } else sn.classList.add('hidden');
    this.compass();
    this.set('gold', `${g.gold} gold`);
    const t = g.world.townAt(p.pos.x, p.pos.z, 30);
    this.set('place', t ? t.name : '');
    document.getElementById('bar-health').style.width = `${Math.max(0, p.health)}%`;
    document.getElementById('bar-stamina').style.width = `${p.stamina}%`;
    document.getElementById('bar-hunger').style.width = `${p.hunger}%`;
    const held = g.held ? `Carrying: <b>${esc(g.held.def.name)}</b>` : '';
    const fx = [...g.alchemy.hud()];
    if (g.warmT > 0) fx.push(`Warm (${Math.ceil(g.warmT / 60)} min)`);
    else if (g.weather && g.weather.rain > 0.3 && !g.underground && g.sky.inside < 0.5 && !g.gear?.head && !g.gear?.back) fx.push('Soaked: a hat or cloak would help');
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
    // the whole valley, painted once into an offscreen image
    if (!this.mapBase) {
      const S = 1024;
      const base = document.createElement('canvas'); base.width = base.height = S;
      const bctx = base.getContext('2d');
      const img = bctx.createImageData(S, S);
      const w = g.world;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const x = -HALF + (i + 0.5) * WORLD / S, z = -HALF + (j + 0.5) * WORLD / S;
        const h = w.base(x, z);
        let c;
        if (h < 0) { const d = Math.min(1, -h / 30); c = [70 - d * 30, 110 - d * 35, 140 - d * 30]; }
        else {
          const fm = w.forestMask(x, z);
          const bc = h > 210 ? GROUND_COLORS.snow : h > 150 ? GROUND_COLORS.rock : fm > 0.55 ? GROUND_COLORS.forest : h < 2.2 ? GROUND_COLORS.sand : GROUND_COLORS.grass;
          const shade = 0.85 + Math.min(0.3, h / 600);
          const hx = w.base(x + 10, z) - h, hz = w.base(x, z + 10) - h;
          const lit = 1 - (hx + hz) * 0.025;
          c = bc.map((v) => Math.max(0, Math.min(255, v * 255 * shade * lit)));
        }
        const o = (j * S + i) * 4;
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
      bctx.putImageData(img, 0, 0);
      this.mapBase = base;
      this.mapPins = [];
    }
    if (!this.mapView) this.mapView = { x: g.player.pos.x, z: g.player.pos.z, zoom: 1 };
    this.mapView.x = g.player.pos.x; this.mapView.z = g.player.pos.z;
    const size = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * (devicePixelRatio || 1)); cv.height = Math.round(r.height * (devicePixelRatio || 1)); };
    size();
    this.drawMap();
    // drag to pan, wheel or buttons to zoom, click a visited town to travel, right click to drop a pin
    let drag = null, moved = 0;
    const toWorld = (e) => { const r = cv.getBoundingClientRect(); const V = this.mapView, ppm = this.ppm(); return { x: V.x + (e.clientX - r.left - r.width / 2) * (devicePixelRatio || 1) / ppm, z: V.z + (e.clientY - r.top - r.height / 2) * (devicePixelRatio || 1) / ppm }; };
    cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY }; moved = 0; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => {
      if (!drag) return;
      const ppm = this.ppm() / (devicePixelRatio || 1);
      this.mapView.x -= (e.clientX - drag.x) / ppm; this.mapView.z -= (e.clientY - drag.y) / ppm;
      moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
      drag = { x: e.clientX, y: e.clientY };
      this.drawMap();
    };
    cv.onpointerup = (e) => {
      drag = null;
      if (moved > 6 || e.button !== 0) return;
      const p = toWorld(e);
      const t = g.world.towns.find((tt) => Math.hypot(tt.x - p.x, tt.z - p.z) < 26 / this.ppm() * (devicePixelRatio || 1) + 60);
      if (!t) return;
      if (!g.visited.has(t.id)) { $('#map-info').textContent = `${t.name}: you have not been there yet.`; return; }
      const d = Math.hypot(t.x - g.player.pos.x, t.z - g.player.pos.z);
      const hours = Math.max(1, Math.round(d / 900));
      this.closeMap(); g.travelTo(t, hours);
    };
    cv.oncontextmenu = (e) => {
      e.preventDefault();
      const p = toWorld(e);
      const near = this.mapPins.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < 30 / this.ppm() * (devicePixelRatio || 1) + 10);
      if (near >= 0) this.mapPins.splice(near, 1); else this.mapPins.push(p);
      this.drawMap();
    };
    cv.onwheel = (e) => { e.preventDefault(); this.zoomMap(e.deltaY < 0 ? 1.25 : 0.8); };
    $('#map-in').onclick = () => this.zoomMap(1.4);
    $('#map-out').onclick = () => this.zoomMap(1 / 1.4);
    $('#map-me').onclick = () => { this.mapView.x = g.player.pos.x; this.mapView.z = g.player.pos.z; this.drawMap(); };
    $('#map-close').onclick = () => this.closeMap();
  }

  zoomMap(f) { this.mapView.zoom = Math.max(1, Math.min(16, this.mapView.zoom * f)); this.drawMap(); }

  // pixels per metre at the current zoom
  ppm() { const cv = $('#map-canvas'); return Math.min(cv.width, cv.height) / WORLD * this.mapView.zoom; }

  drawMap() {
    const g = this.game, cv = $('#map-canvas'), ctx = cv.getContext('2d');
    const V = this.mapView, ppm = this.ppm(), W = cv.width, H = cv.height, dpr = devicePixelRatio || 1;
    // keep the view on the map
    const halfW = W / 2 / ppm, halfH = H / 2 / ppm;
    V.x = Math.max(-HALF + Math.min(halfW, HALF), Math.min(HALF - Math.min(halfW, HALF), V.x));
    V.z = Math.max(-HALF + Math.min(halfH, HALF), Math.min(HALF - Math.min(halfH, HALF), V.z));
    const P = (x, z) => [W / 2 + (x - V.x) * ppm, H / 2 + (z - V.z) * ppm];
    ctx.fillStyle = '#28353d'; ctx.fillRect(0, 0, W, H);
    const [ox, oz] = P(-HALF, -HALF);
    ctx.imageSmoothingEnabled = V.zoom < 6;
    ctx.drawImage(this.mapBase, ox, oz, WORLD * ppm, WORLD * ppm);
    ctx.strokeStyle = 'rgba(120, 85, 50, 0.9)'; ctx.lineWidth = Math.max(1.5, 4 * ppm);
    for (const r of g.world.roads) {
      ctx.beginPath();
      r.pts.forEach((p, k) => { const [a, b] = P(p.x, p.z); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
      ctx.stroke();
    }
    const label = (text, a, b, size = 13, color = '#1d140b') => {
      ctx.font = `600 ${size * dpr}px Georgia, serif`; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255,245,220,0.85)'; ctx.lineWidth = 3 * dpr; ctx.strokeText(text, a, b); ctx.fillStyle = color; ctx.fillText(text, a, b);
    };
    // houses appear when you zoom in
    if (V.zoom >= 4) {
      ctx.fillStyle = 'rgba(120, 70, 50, 0.85)';
      for (const h of g.building.houses.values()) { const c1 = h.H(0, 0), c2 = h.H(h.w * 3, 6); const [a, b] = P(Math.min(c1.x, c2.x), Math.min(c1.z, c2.z)); ctx.fillRect(a, b, Math.abs(c2.x - c1.x) * ppm, Math.abs(c2.z - c1.z) * ppm); }
    }
    for (const t of g.world.towns) {
      const [a, b] = P(t.x, t.z);
      ctx.fillStyle = g.visited.has(t.id) ? '#3a2412' : 'rgba(58,36,18,0.55)';
      const s = (t.kind === 'city' ? 7 : t.kind === 'town' ? 6 : 4.5) * dpr;
      if (V.zoom < 4) ctx.fillRect(a - s, b - s, s * 2, s * 2);
      // the walls of a fortress town
      if (t.walled) { const [w0, w1] = P(t.x - t.walled, t.z - t.walled), [w2, w3] = P(t.x + t.walled, t.z + t.walled); ctx.strokeStyle = '#5b5650'; ctx.lineWidth = 2.5 * dpr; ctx.strokeRect(w0, w1, w2 - w0, w3 - w1); }
      label(t.name, a, b - 11 * dpr, t.kind === 'city' ? 15 : 13);
      const id = g.visited.has(t.id) && V.zoom >= 1.5 ? identityOf(g, t.id) : null;
      if (id) label(id.title, a, b + 16 * dpr, 10, '#5a4128');
    }
    // bandit camps you've found
    for (const c of g.bandits.camps) if (c.found) {
      const [a, b] = P(c.x, c.z);
      const cleared = g.bandits.cleared(c);
      ctx.strokeStyle = cleared ? '#777' : '#c0392b'; ctx.lineWidth = 3 * dpr;
      ctx.beginPath(); ctx.moveTo(a - 6 * dpr, b - 6 * dpr); ctx.lineTo(a + 6 * dpr, b + 6 * dpr); ctx.moveTo(a + 6 * dpr, b - 6 * dpr); ctx.lineTo(a - 6 * dpr, b + 6 * dpr); ctx.stroke();
      if (V.zoom >= 2) label(c.name + (cleared ? ' (cleared)' : ''), a, b - 10 * dpr, 11, cleared ? '#555' : '#7a1e14');
    }
    // caves, mines and barrows you've found
    for (const d of g.dungeons.list) {
      const st = g.dungeons.state[d.id];
      if (!st?.seen && !st?.found && !g.places?.marked?.(d.id)) continue;
      const [a, b] = P(d.x, d.z);
      label(d.kind === 'crypt' ? '⛫' : d.kind === 'mine' ? '⚒' : '◓', a, b + 5 * dpr, 16, st?.cleared !== undefined ? '#666' : '#3a2a4a');
      if (V.zoom >= 1.5) label(d.name, a, b - 10 * dpr, 11, '#3a2a4a');
    }
    // roadside places, shrines and standing stones you've seen
    for (const pl of g.places?.list || []) {
      if (!g.places.state[pl.id]?.seen) continue;
      const [a, b] = P(pl.x, pl.z);
      label(pl.icon, a, b + 5 * dpr, 14, '#4a3520');
      if (V.zoom >= 2.5) label(pl.name, a, b - 9 * dpr, 10, '#4a3520');
    }
    // buried treasure
    if (g.places?.treasure) { const [a, b] = P(g.places.treasure.x, g.places.treasure.z); label('✕', a, b + 6 * dpr, 22, '#c8961e'); }
    // the story
    const sm = g.story?.marker?.();
    if (sm) { const [a, b] = P(sm.x, sm.z); label('★', a, b + 6 * dpr, 22, '#d4a017'); if (V.zoom >= 1.2) label(sm.label, a, b - 12 * dpr, 12, '#8a6508'); }
    // your things
    ctx.fillStyle = '#e8b65a';
    for (const p of g.building.pieces.values()) if (!p.town && p.type === 'foundation') { const [a, b] = P((p.i + 0.5) * 3, (p.j + 0.5) * 3); ctx.fillRect(a - 2 * dpr, b - 2 * dpr, 4 * dpr, 4 * dpr); }
    for (const s of g.business.shops()) { const [a, b] = P(s.counter.x, s.counter.z); ctx.beginPath(); ctx.arc(a, b, 5 * dpr, 0, 6.3); ctx.fill(); if (V.zoom >= 3) label(s.info.name, a, b + 16 * dpr, 11, '#5a3a10'); }
    if (g.home) { const [a, b] = P(g.home.x, g.home.z); label('⌂', a, b + 5 * dpr, 18, '#7a5520'); }
    for (const h of g.horses.list) if (h.owned && h !== g.player.riding) { const [a, b] = P(h.x, h.z); label('♞', a, b + 5 * dpr, 16, '#5a3a20'); if (V.zoom >= 3) label(h.name, a, b + 18 * dpr, 10, '#5a3a20'); }
    // quests
    for (const q of g.quests.active()) {
      let tx = null, tz = null;
      const fetching = g.quests.fetching(q);
      if (fetching) { tx = q.cache.x; tz = q.cache.z; }
      else if (q.spot && !g.quests.ready(q) && !(q.key === 'locket' && g.inv.count('locket'))) { tx = q.spot.x; tz = q.spot.z; }
      else if (q.key === 'letter') { const n = g.towns.people.find((p) => p.id === q.to); const t = g.world.towns.find((tt) => tt.id === n?.town); if (t) { tx = t.x; tz = t.z; } }
      else if (g.quests.ready(q)) { const t = g.world.towns.find((tt) => tt.id === q.town); tx = t.x; tz = t.z; }
      if (tx === null) continue;
      const [a, b] = P(tx, tz);
      label(q.key === 'locket' || fetching ? '✕' : '!', a + 12 * dpr, b + 6 * dpr, 18, '#b8860b');
    }
    for (const pin of this.mapPins) { const [a, b] = P(pin.x, pin.z); label('📍', a, b, 16, '#c0392b'); }
    // you
    const [px, pz] = P(g.player.pos.x, g.player.pos.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-g.player.yaw);
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#d43a2a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // scale bar
    const km = V.zoom >= 6 ? 100 : V.zoom >= 2 ? 500 : 1000;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(14 * dpr, H - 30 * dpr, km * ppm + 12 * dpr, 20 * dpr);
    ctx.fillStyle = '#f3ead8'; ctx.fillRect(20 * dpr, H - 16 * dpr, km * ppm, 3 * dpr);
    ctx.font = `${11 * dpr}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.fillText(km >= 1000 ? '1 km' : `${km} m`, 20 * dpr, H - 20 * dpr);
    $('#map-info').textContent = 'Drag to move, scroll or +/− to zoom. Click a town you have visited to travel. Right click drops a pin. ⌂ home · ♞ your horses · ✕ bandit camps · ◓ ⚒ ⛫ caves, mines and barrows · ★ the story · gold dots your shops · ! quests';
  }

  closeMap() {
    $('#map').classList.add('hidden');
    this.mapOpen = false;
    this.game.resumePlay();
  }
}
