// Parchment world map: painted once from the heightmap, with roads, rivers, forests, fields and
// location markers. Pan with drag, zoom with the wheel, click a discovered place to fast travel.
import { HALF, WORLD_SIZE, LOCATION_STYLE } from '../world/worldData.js';
import { clamp } from '../core/math.js';

export function paintMap(world, size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const m = WORLD_SIZE / size;
  const n = world.n4;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = -HALF + (i + 0.5) * m, z = -HALF + (j + 0.5) * m;
    const h = world.height(x, z);
    const nx = world.height(x + m, z) - world.height(x - m, z);
    const nz = world.height(x, z + m) - world.height(x, z - m);
    const shade = clamp(1 - (nx * 0.6 + nz * 0.8) / (m * 1.6), 0.45, 1.35);
    const paper = 0.92 + n.noise(i * 0.05, j * 0.05) * 0.04 + n.noise(i * 0.5, j * 0.5) * 0.02;
    let r = 222, g = 204, b = 160;
    const water = world.waterLevel(x, z);
    if (h < water - 0.2) {
      const deep = clamp((water - h) / 25, 0, 1);
      r = 150 - deep * 40; g = 170 - deep * 30; b = 160 - deep * 10;
      // hatching lines
      if (((i + j * 0.3) | 0) % 7 === 0 && deep > 0.3) { r -= 10; g -= 10; b -= 6; }
    } else {
      const f = world.splatAt(x, z, 3);
      if (f > 0.45 && h < world.snowLine(x, z)) { r -= 34 * f; g -= 18 * f; b -= 40 * f; }
      if (world.splatAt(x, z, 2) > 0.5) { r += 6; g += 6; b -= 14; }
      if (h > world.snowLine(x, z)) { r = 238; g = 236; b = 228; }
      // contour bands
      const band = Math.abs(((h / 40) % 1) - 0.5);
      if (band > 0.47 && h > 20) { r -= 22; g -= 22; b -= 22; }
      r *= shade; g *= shade; b *= shade;
    }
    const o = (j * size + i) * 4;
    d[o] = r * paper; d[o + 1] = g * paper; d[o + 2] = b * paper; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // rivers & roads
  const toPx = (x) => ((x + HALF) / WORLD_SIZE) * size;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(70,100,120,0.85)';
  ctx.beginPath();
  world.river.points.forEach((p, k) => { const X = toPx(p.x), Y = toPx(p.z); if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
  ctx.lineWidth = 2.4; ctx.stroke();
  ctx.setLineDash([5, 3]);
  ctx.strokeStyle = 'rgba(110,70,40,0.9)';
  ctx.lineWidth = 1.6;
  const line = (pts) => { ctx.beginPath(); pts.forEach((p, k) => { const X = toPx(p.x), Y = toPx(p.z); if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.stroke(); };
  for (const r of world.roads) if (!r.street) line(r.points);
  // mountain trails
  ctx.setLineDash([1.5, 3]);
  ctx.strokeStyle = 'rgba(90,55,30,0.85)';
  ctx.lineWidth = 1.1;
  for (const t of world.trails) line(t.points);
  ctx.setLineDash([]);
  // town streets and walls
  ctx.strokeStyle = 'rgba(100,70,45,0.8)';
  ctx.lineWidth = 0.9;
  for (const r of world.roads) if (r.street) line(r.points);
  for (const l of world.locations) {
    const s = l.ref;
    if (!s || !s.plan) continue;
    if (s.plan.walled) {
      ctx.strokeStyle = 'rgba(60,40,25,0.9)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(toPx(s.x), toPx(s.z), (s.plan.wallR / WORLD_SIZE) * size, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(120,60,40,0.55)';
    for (const p of s.plan.plots) ctx.fillRect(toPx(p.x) - 0.8, toPx(p.z) - 0.8, 1.6, 1.6);
  }
  // mountain glyphs on high ground
  ctx.strokeStyle = 'rgba(80,60,40,0.45)'; ctx.lineWidth = 1;
  for (let j = 10; j < size; j += 22) for (let i = 10; i < size; i += 22) {
    const x = -HALF + i * m, z = -HALF + j * m;
    if (world.height(x, z) > 230 && world.slope(x, z) > 0.35) {
      ctx.beginPath(); ctx.moveTo(i - 6, j + 4); ctx.lineTo(i, j - 5); ctx.lineTo(i + 6, j + 4); ctx.stroke();
    }
  }
  // vignette
  const vg = ctx.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(70,40,10,0.45)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, size, size);
  // regional names
  ctx.fillStyle = 'rgba(60,40,20,0.55)';
  ctx.textAlign = 'center';
  ctx.font = `italic ${size / 40}px Cinzel, Georgia, serif`;
  const region = (t, x, z) => ctx.fillText(t, toPx(x), toPx(z));
  region('T H E   F R O S T F A N G S', 0, -2550);
  ctx.save(); ctx.translate(toPx(-2650), toPx(0)); ctx.rotate(-Math.PI / 2); ctx.fillText('T H E   W E S T W A L L', 0, 0); ctx.restore();
  region('The Southern Sea', 300, 2800);
  ctx.save(); ctx.translate(toPx(2850), toPx(-200)); ctx.rotate(Math.PI / 2); ctx.fillText('The Grey Sea', 0, 0); ctx.restore();
  ctx.font = `italic ${size / 60}px Cinzel, Georgia, serif`;
  region('The Greyspine', -1300, -1250);
  region('The Greyspine', 1000, -1250);
  ctx.save(); ctx.translate(toPx(1000), toPx(500)); ctx.rotate(-1.4); ctx.fillText('The Dragonback', 0, 0); ctx.restore();
  region('The Brackenfells', -1800, 1850);
  region('The Old Wood', 1950, 620);
  region('The Aldwater', 230, 1150);
  return c;
}

export class MapScreen {
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.zoom = 1; this.cx = 0; this.cz = 0;
    this.open = false;
    this.hover = null;
    let drag = null;
    this.canvas.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: this.cx, cz: this.cz, moved: false }; });
    addEventListener('mouseup', (e) => {
      if (drag && !drag.moved && this.open) this.click(e);
      drag = null;
    });
    addEventListener('mousemove', (e) => {
      if (!this.open) return;
      if (drag) {
        const s = this.scale();
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 4) drag.moved = true;
        this.cx = drag.cx - dx / s; this.cz = drag.cz - dy / s;
        this.draw();
      } else this.updateHover(e);
    });
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const before = this.screenToWorld(e.clientX, e.clientY);
      this.zoom = clamp(this.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), 0.8, 8);
      const after = this.screenToWorld(e.clientX, e.clientY);
      this.cx += before[0] - after[0]; this.cz += before[1] - after[1];
      this.draw();
    }, { passive: false });
    // touch: tap to select, two-finger not supported; drag to pan
    this.canvas.addEventListener('touchstart', (e) => { const t = e.touches[0]; drag = { x: t.clientX, y: t.clientY, cx: this.cx, cz: this.cz, moved: false }; }, { passive: true });
    this.canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0]; if (!drag) return;
      const s = this.scale(); const dx = t.clientX - drag.x, dy = t.clientY - drag.y;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      this.cx = drag.cx - dx / s; this.cz = drag.cz - dy / s; this.draw();
    }, { passive: true });
    this.canvas.addEventListener('touchend', (e) => { if (drag && !drag.moved) { const t = e.changedTouches[0]; this.updateHover(t); this.click(t); } drag = null; });
    root.querySelector('[data-act=zoomin]').onclick = () => { this.zoom = clamp(this.zoom * 1.4, 0.8, 8); this.draw(); };
    root.querySelector('[data-act=zoomout]').onclick = () => { this.zoom = clamp(this.zoom / 1.4, 0.8, 8); this.draw(); };
    root.querySelector('[data-act=center]').onclick = () => { this.cx = game.player.pos.x; this.cz = game.player.pos.z; this.draw(); };
    root.querySelector('[data-act=close]').onclick = () => game.closeMap();
  }

  setImage(img) { this.img = img; }

  scale() { return (Math.min(this.canvas.width, this.canvas.height) / WORLD_SIZE) * this.zoom; }

  screenToWorld(sx, sy) {
    const r = this.canvas.getBoundingClientRect();
    const s = this.scale();
    const px = (sx - r.left) * (this.canvas.width / r.width), py = (sy - r.top) * (this.canvas.height / r.height);
    return [this.cx + (px - this.canvas.width / 2) / s, this.cz + (py - this.canvas.height / 2) / s];
  }
  worldToScreen(x, z) {
    const s = this.scale();
    return [this.canvas.width / 2 + (x - this.cx) * s, this.canvas.height / 2 + (z - this.cz) * s];
  }

  show() {
    this.open = true;
    this.root.classList.add('open');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = r.width * dpr; this.canvas.height = r.height * dpr;
    const p = this.game.player.pos;
    if (!this.game.cave) { this.cx = p.x; this.cz = p.z; }
    if (this.zoom < 1.5) this.zoom = 1.6;
    this.draw();
  }
  hide() { this.open = false; this.root.classList.remove('open'); }

  visibleLocations() {
    return this.game.world.locations.filter((l) => l.discovered || ['town', 'castle', 'port', 'village', 'lake'].includes(l.type));
  }

  updateHover(e) {
    let best = null, bd = 18 * (devicePixelRatio || 1);
    const r = this.canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (this.canvas.width / r.width), py = (e.clientY - r.top) * (this.canvas.height / r.height);
    for (const l of this.visibleLocations()) {
      const [sx, sy] = this.worldToScreen(l.x, l.z);
      const d = Math.hypot(sx - px, sy - py);
      if (d < bd) { bd = d; best = l; }
    }
    if (best !== this.hover) { this.hover = best; this.draw(); }
  }

  click() {
    if (!this.hover) return;
    const l = this.hover;
    if (!l.discovered) { this.game.ui.toast(`You have not yet been to ${l.name}.`); return; }
    this.game.ui.confirm(`Travel to ${l.name}?`, () => this.game.fastTravel(l));
  }

  draw() {
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    ctx.fillStyle = '#2b2116';
    ctx.fillRect(0, 0, W, H);
    const s = this.scale();
    const [x0, y0] = this.worldToScreen(-HALF, -HALF);
    if (this.img) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.img, x0, y0, WORLD_SIZE * s, WORLD_SIZE * s);
    }
    const dpr = devicePixelRatio || 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const l of this.visibleLocations()) {
      if (l.type === 'lake') continue;
      const [sx, sy] = this.worldToScreen(l.x, l.z);
      if (sx < -50 || sy < -50 || sx > W + 50 || sy > H + 50) continue;
      const st = LOCATION_STYLE[l.type];
      const big = ['town', 'castle', 'port'].includes(l.type);
      const fs = (big ? 22 : 16) * dpr;
      ctx.font = `${fs}px "Segoe UI Symbol", "Noto Sans Symbols 2", serif`;
      ctx.fillStyle = l.discovered ? 'rgba(40,24,10,0.95)' : 'rgba(40,24,10,0.4)';
      ctx.fillText(st.icon, sx, sy);
      const showName = big || this.zoom > 2.2 || l === this.hover;
      if (showName) {
        ctx.font = `${(big ? 15 : 12) * dpr}px Cinzel, Georgia, serif`;
        ctx.fillStyle = l.discovered ? 'rgba(50,30,12,0.95)' : 'rgba(50,30,12,0.5)';
        ctx.fillText(l.name, sx, sy + fs * 0.95);
      }
    }
    // player arrow
    const p = this.game.cave ? this.game.caveReturn : this.game.player.pos;
    const yaw = this.game.player.yaw;
    const [px, py] = this.worldToScreen(p.x, p.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#b01818'; ctx.strokeStyle = '#fff8e0'; ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.moveTo(0, -11 * dpr); ctx.lineTo(7 * dpr, 8 * dpr); ctx.lineTo(0, 4 * dpr); ctx.lineTo(-7 * dpr, 8 * dpr); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // hover card
    if (this.hover) {
      const l = this.hover;
      const [sx, sy] = this.worldToScreen(l.x, l.z);
      const lines = [l.name, LOCATION_STYLE[l.type].label + (l.discovered ? '' : ' — undiscovered'), l.discovered ? 'Click to fast travel' : (l.desc || '')].filter(Boolean);
      ctx.font = `${13 * dpr}px Georgia, serif`;
      const wdt = Math.max(...lines.map((t) => ctx.measureText(t).width)) + 20 * dpr;
      const bx = clamp(sx + 16 * dpr, 4, W - wdt - 4), by = clamp(sy - 30 * dpr, 4, H - 70 * dpr);
      ctx.fillStyle = 'rgba(30,20,10,0.86)';
      ctx.fillRect(bx, by, wdt, (lines.length * 18 + 10) * dpr);
      ctx.textAlign = 'left';
      lines.forEach((t, i) => { ctx.fillStyle = i === 0 ? '#f3dfa6' : '#d8ccb0'; ctx.fillText(t, bx + 10 * dpr, by + (14 + i * 18) * dpr); });
    }
    // compass rose
    ctx.save();
    ctx.translate(W - 60 * dpr, H - 70 * dpr);
    ctx.strokeStyle = 'rgba(60,40,20,0.8)'; ctx.fillStyle = 'rgba(60,40,20,0.8)'; ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath(); ctx.arc(0, 0, 26 * dpr, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -36 * dpr); ctx.lineTo(6 * dpr, 0); ctx.lineTo(0, 36 * dpr); ctx.lineTo(-6 * dpr, 0); ctx.closePath(); ctx.fill();
    ctx.font = `bold ${13 * dpr}px Cinzel, Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText('N', 0, -46 * dpr);
    ctx.restore();
  }
}
