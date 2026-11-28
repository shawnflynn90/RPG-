// HUD (compass, bars, prompts, discovery banners, messages), pause/settings menus and the title screen.
import { LOCATION_STYLE } from '../world/worldData.js';

const $ = (s, r = document) => r.querySelector(s);

export class UI {
  constructor(game) {
    this.game = game;
    this.hud = $('#hud');
    this.compass = $('#compass-strip');
    this.prompt = $('#prompt');
    this.banner = $('#banner');
    this.msg = $('#message');
    this.toastEl = $('#toast');
    this.healthBar = $('#health i');
    this.staminaBar = $('#stamina i');
    this.staminaWrap = $('#stamina');
    this.healthWrap = $('#health');
    this.clock = $('#clock');
    this.placeEl = $('#place');
    this.damage = $('#damage');
    this.fade = $('#fade');
    this.compassItems = new Map();
    this.buildCompass();
    this.msgTimer = 0;
    this.bannerTimer = 0;
    this.toastTimer = 0;
  }

  buildCompass() {
    const strip = this.compass;
    strip.innerHTML = '';
    const marks = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
    this.compassMarks = [];
    for (const [t, deg] of marks) {
      const el = document.createElement('span');
      el.className = t.length === 1 ? 'cm major' : 'cm';
      el.textContent = t;
      strip.appendChild(el);
      this.compassMarks.push({ el, deg });
    }
    for (let deg = 0; deg < 360; deg += 15) {
      if (deg % 45 === 0) continue;
      const el = document.createElement('span');
      el.className = 'tick';
      strip.appendChild(el);
      this.compassMarks.push({ el, deg });
    }
  }

  // heading: radians, 0 = north, increasing clockwise
  updateCompass(heading, px, pz, locations) {
    const W = this.compass.clientWidth;
    const span = 200; // degrees visible
    const hd = (heading * 180) / Math.PI;
    const place = (el, deg, extra = '') => {
      let d = ((deg - hd + 540) % 360) - 180;
      if (Math.abs(d) > span / 2) { el.style.display = 'none'; return; }
      el.style.display = '';
      const x = (d / span + 0.5) * W;
      el.style.transform = `translateX(${x}px) translateX(-50%)${extra}`;
      el.style.opacity = String(1 - Math.pow(Math.abs(d) / (span / 2), 3));
    };
    for (const m of this.compassMarks) place(m.el, m.deg);
    const seen = new Set();
    for (const l of locations) {
      const dist = Math.hypot(l.x - px, l.z - pz);
      const show = l.type !== 'lake' && (l.discovered ? dist < 1400 : dist < 650) && dist > 15;
      if (!show) continue;
      seen.add(l);
      let el = this.compassItems.get(l);
      if (!el) {
        el = document.createElement('span');
        el.className = 'cloc';
        el.textContent = LOCATION_STYLE[l.type].icon;
        el.title = l.name;
        this.compass.appendChild(el);
        this.compassItems.set(l, el);
      }
      el.classList.toggle('undiscovered', !l.discovered);
      const deg = (Math.atan2(l.x - px, -(l.z - pz)) * 180) / Math.PI;
      place(el, deg);
    }
    for (const [l, el] of this.compassItems) if (!seen.has(l)) el.style.display = 'none';
  }

  setBars(h, hMax, s, sMax) {
    this.healthBar.style.width = `${(h / hMax) * 100}%`;
    this.staminaBar.style.width = `${(s / sMax) * 100}%`;
    this.staminaWrap.classList.toggle('hidden', s >= sMax - 0.5);
    this.healthWrap.classList.toggle('hidden', h >= hMax - 0.5);
  }

  setPrompt(text) {
    if (!text) { this.prompt.classList.remove('show'); return; }
    const key = this.game.input.isTouch ? '<b class="key">USE</b>' : '<b class="key">E</b>';
    this.prompt.innerHTML = `${key} ${text}`;
    this.prompt.classList.add('show');
  }

  discover(loc) {
    const st = LOCATION_STYLE[loc.type];
    this.banner.innerHTML = `<div class="b-icon">${st.icon}</div><div class="b-kind">${st.label} Discovered</div><div class="b-name">${loc.name}</div>`;
    this.banner.classList.add('show');
    this.bannerTimer = 5;
  }

  enterRegion(name) {
    if (this.bannerTimer > 0) return;
    this.banner.innerHTML = `<div class="b-name small">${name}</div>`;
    this.banner.classList.add('show');
    this.bannerTimer = 3;
  }

  message(text, secs = 7) {
    this.msg.innerHTML = text.split('\n').map((t) => `<p>${t}</p>`).join('') + '<small>(E to close)</small>';
    this.msg.classList.add('show');
    this.msgTimer = secs;
  }
  closeMessage() { this.msg.classList.remove('show'); this.msgTimer = 0; }
  get messageOpen() { return this.msg.classList.contains('show'); }

  toast(text, secs = 3) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    this.toastTimer = secs;
  }

  flashDamage(amount) {
    this.damage.style.transition = 'none';
    this.damage.style.opacity = String(Math.min(0.8, 0.2 + amount / 60));
    requestAnimationFrame(() => { this.damage.style.transition = 'opacity 1.2s'; this.damage.style.opacity = '0'; });
  }

  async fadeOut(ms = 500) { this.fade.style.transition = `opacity ${ms}ms`; this.fade.style.opacity = '1'; await new Promise((r) => setTimeout(r, ms)); }
  async fadeIn(ms = 700) { this.fade.style.transition = `opacity ${ms}ms`; this.fade.style.opacity = '0'; await new Promise((r) => setTimeout(r, ms)); }

  confirm(text, onYes) {
    const el = $('#confirm');
    $('#confirm-text').textContent = text;
    el.classList.add('show');
    $('#confirm-yes').onclick = () => { el.classList.remove('show'); onYes(); };
    $('#confirm-no').onclick = () => el.classList.remove('show');
  }

  update(dt, sky) {
    if (this.bannerTimer > 0) { this.bannerTimer -= dt; if (this.bannerTimer <= 0) this.banner.classList.remove('show'); }
    if (this.msgTimer > 0) { this.msgTimer -= dt; if (this.msgTimer <= 0) this.closeMessage(); }
    if (this.toastTimer > 0) { this.toastTimer -= dt; if (this.toastTimer <= 0) this.toastEl.classList.remove('show'); }
    this.clock.textContent = `${sky.clockString()} · ${sky.timeOfDayName()}`;
  }

  subtitle(text, secs = 3) {
    const el = document.querySelector('#subtitle');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.subT);
    this.subT = setTimeout(() => el.classList.remove('show'), secs * 1000);
  }

  setEnemy(e) {
    const el = document.querySelector('#enemy');
    if (!e) { el.classList.remove('show'); return; }
    el.classList.add('show');
    document.querySelector('#enemy-name').textContent = e.name;
    document.querySelector('#enemy-bar i').style.width = `${Math.max(0, e.health / e.maxHealth) * 100}%`;
  }

  setGold(gold, bounty) {
    const t = `${gold} gold${bounty ? ` · Bounty ${bounty}` : ''}`;
    if (this.goldText !== t) { this.goldText = t; document.querySelector('#gold').textContent = t; }
  }

  setPlace(text) { if (this.placeEl.textContent !== text) this.placeEl.textContent = text; }
}
