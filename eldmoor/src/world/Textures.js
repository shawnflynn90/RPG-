// Procedurally painted, tileable textures (no image files needed).
import * as THREE from 'three';
import { hash2, clamp, mulberry32 } from '../core/math.js';

// periodic value noise: lattice wraps every `period` cells -> tileable
function vnoise(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const w = (v) => ((v % period) + period) % period;
  const a = hash2(w(xi), w(yi), seed), b = hash2(w(xi + 1), w(yi), seed);
  const c = hash2(w(xi), w(yi + 1), seed), d = hash2(w(xi + 1), w(yi + 1), seed);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}
// tileable fbm in [0,1]; u,v in [0,1)
export function tfbm(u, v, base = 4, oct = 5, seed = 0, gain = 0.5) {
  let s = 0, a = 1, n = 0, p = base;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(u * p, v * p, p, seed + o * 17);
    n += a; a *= gain; p *= 2;
  }
  return s / n;
}

function canvasTex(size, paint, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const col = [0, 0, 0];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      paint(x / size, y / size, col, x, y);
      const o = (y * size + x) * 4;
      d[o] = clamp(col[0], 0, 255); d[o + 1] = clamp(col[1], 0, 255); d[o + 2] = clamp(col[2], 0, 255); d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  t.userData.canvas = c;
  return t;
}

const mix = (a, b, t) => a + (b - a) * t;

// Tangent-space normal map from a texture's luminance (treated as height). Tileable.
export function normalFromTexture(tex, strength = 2) {
  const src = tex.userData.canvas;
  const S = src.width;
  const sd = src.getContext('2d').getImageData(0, 0, S, S).data;
  const L = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) L[i] = (sd[i * 4] * 0.3 + sd[i * 4 + 1] * 0.59 + sd[i * 4 + 2] * 0.11) / 255;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const at = (x, y) => L[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) * strength;
    const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    const o = (y * S + x) * 4;
    img.data[o] = (-dx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function makeTerrainTextures() {
  const S = 512;
  const grass = canvasTex(S, (u, v, c) => {
    const n = tfbm(u, v, 8, 5, 1);
    const fine = tfbm(u, v, 64, 2, 2);
    const blades = tfbm(u * 1, v * 1, 128, 1, 3);
    const t = n * 0.6 + fine * 0.25 + blades * 0.15;
    c[0] = mix(52, 104, t); c[1] = mix(78, 128, t); c[2] = mix(30, 52, t);
    const dry = tfbm(u, v, 4, 3, 4);
    if (dry > 0.6) { const k = (dry - 0.6) * 1.6; c[0] += 40 * k; c[1] += 18 * k; }
  });
  const rock = canvasTex(S, (u, v, c) => {
    const n = tfbm(u, v, 4, 6, 10, 0.55);
    const cracks = Math.abs(tfbm(u, v, 8, 3, 11) - 0.5) * 2;
    const strata = Math.sin((v + tfbm(u, v, 4, 3, 12) * 0.3) * Math.PI * 24) * 0.5 + 0.5;
    let t = n * 0.75 + strata * 0.12 + 0.13;
    if (cracks < 0.06) t *= 0.55 + cracks * 6;
    c[0] = mix(70, 150, t); c[1] = mix(66, 142, t); c[2] = mix(62, 132, t);
    const lich = tfbm(u, v, 16, 3, 13);
    if (lich > 0.68) { c[0] -= 10; c[1] += 6; c[2] -= 14; }
  });
  const dirt = canvasTex(S, (u, v, c) => {
    const n = tfbm(u, v, 8, 5, 20);
    const peb = tfbm(u, v, 64, 2, 21);
    let t = n * 0.7 + peb * 0.3;
    c[0] = mix(78, 140, t); c[1] = mix(60, 108, t); c[2] = mix(40, 72, t);
    if (peb > 0.72) { c[0] += 30; c[1] += 28; c[2] += 24; }
  });
  const road = canvasTex(S, (u, v, c) => {
    // packed earth with pebbles and wheel-worn tones
    const n = tfbm(u, v, 8, 5, 30);
    const peb = tfbm(u, v, 96, 2, 31);
    const t = n * 0.65 + peb * 0.35;
    c[0] = mix(96, 160, t); c[1] = mix(80, 136, t); c[2] = mix(58, 100, t);
    if (peb > 0.7) { c[0] = 150 + peb * 30; c[1] = 140 + peb * 30; c[2] = 125 + peb * 30; }
  });
  const cobble = canvasTex(S, (u, v, c) => {
    // voronoi-ish cobbles
    const cells = 18;
    const x = u * cells, y = v * cells;
    const xi = Math.floor(x), yi = Math.floor(y);
    let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j;
      const wx = ((cx % cells) + cells) % cells, wy = ((cy % cells) + cells) % cells;
      const px = cx + 0.2 + 0.6 * hash2(wx, wy, 40), py = cy + 0.2 + 0.6 * hash2(wx, wy, 41);
      const d = Math.hypot(px - x, py - y);
      if (d < d1) { d2 = d1; d1 = d; id = hash2(wx, wy, 42); } else if (d < d2) d2 = d;
    }
    const edge = d2 - d1;
    const n = tfbm(u, v, 32, 3, 43);
    let t = 0.5 + id * 0.3 + n * 0.2 - d1 * 0.35;
    if (edge < 0.1) t *= 0.3 + edge * 5;
    const warm = hash2(Math.floor(x), Math.floor(y), 44);
    c[0] = mix(58, 184, t) + warm * 10; c[1] = mix(54, 174, t) + warm * 4; c[2] = mix(48, 160, t);
  });
  const sand = canvasTex(S, (u, v, c) => {
    const n = tfbm(u, v, 16, 4, 50);
    const r = Math.sin((u + tfbm(u, v, 4, 2, 51) * 0.4) * Math.PI * 40) * 0.5 + 0.5;
    const t = n * 0.8 + r * 0.2;
    c[0] = mix(170, 214, t); c[1] = mix(152, 196, t); c[2] = mix(112, 150, t);
  });
  const snow = canvasTex(S, (u, v, c) => {
    const n = tfbm(u, v, 8, 5, 60);
    const t = n;
    c[0] = mix(172, 232, t); c[1] = mix(182, 236, t); c[2] = mix(198, 246, t);
  });
  const forest = canvasTex(S, (u, v, c) => {
    // needles, leaf litter and moss
    const n = tfbm(u, v, 8, 5, 70);
    const leaf = tfbm(u, v, 48, 2, 71);
    const moss = tfbm(u, v, 6, 3, 72);
    let t = n * 0.6 + leaf * 0.4;
    c[0] = mix(48, 112, t); c[1] = mix(40, 92, t); c[2] = mix(24, 52, t);
    if (moss > 0.55) { const k = (moss - 0.55) * 2; c[0] = mix(c[0], 60, k); c[1] = mix(c[1], 92, k); c[2] = mix(c[2], 34, k); }
  });
  const out = { grass, rock, dirt, road, cobble, sand, snow, forest };
  const str = { grass: 1.2, rock: 4, dirt: 2, road: 2.5, cobble: 5, sand: 1.5, snow: 1.2, forest: 2 };
  for (const k of Object.keys(str)) out[k + 'N'] = normalFromTexture(out[k], str[k]);
  return out;
}

// ---------- building / prop textures ----------
export function makeBuildingTextures() {
  const S = 512;
  const timber = canvasTex(S, (u, v, c) => {
    // whitewashed plaster with dark oak beams, one panel = 4m x 3m
    const n = tfbm(u, v, 8, 5, 100);
    let pr = 214 + (n - 0.5) * 50, pg = 202 + (n - 0.5) * 48, pb = 178 + (n - 0.5) * 40;
    const stain = tfbm(u, v, 4, 3, 101);
    if (v > 0.75) { const k = (v - 0.75) * 2.2 * stain; pr -= 60 * k; pg -= 60 * k; pb -= 55 * k; }
    const bw = 0.045;
    const wood = tfbm(u * 4, v * 0.5, 8, 3, 102);
    const isBeam = u < bw || u > 1 - bw || v < bw * 1.3 || v > 1 - bw * 1.3 || Math.abs(v - 0.5) < bw * 0.6 ||
      Math.abs(u - 0.5) < bw * 0.7 || (Math.abs((u - 0.5) - (v - 0.5) * 0.66) < bw * 0.75 && u > 0.5 && v < 0.5) ||
      (Math.abs((u - 0.5) + (v - 1) * 0.66) < bw * 0.75 && u < 0.5 && v > 0.5);
    if (isBeam) { c[0] = 58 + wood * 40; c[1] = 40 + wood * 28; c[2] = 26 + wood * 18; }
    else { c[0] = pr; c[1] = pg; c[2] = pb; }
  });
  const stone = canvasTex(S, (u, v, c) => {
    const rows = 8;
    const y = v * rows;
    const row = Math.floor(y);
    const off = hash2(row, 0, 110) * 0.5;
    const cols = 4;
    const x = u * cols + off * (row % 2 ? 1 : 0.5);
    const col = Math.floor(x);
    const fx = x - col, fy = y - row;
    const id = hash2(((col % cols) + cols) % cols, row, 111);
    const n = tfbm(u, v, 16, 4, 112);
    let t = 0.45 + id * 0.3 + (n - 0.5) * 0.5;
    const mortar = fx < 0.04 || fx > 0.96 || fy < 0.07 || fy > 0.93;
    if (mortar) { t = 0.28 + n * 0.15; }
    c[0] = mix(78, 214, t); c[1] = mix(74, 204, t); c[2] = mix(66, 188, t);
    const moss = tfbm(u, v, 8, 3, 113);
    if (moss > 0.62 && v > 0.5) { c[0] -= 18; c[1] += 4; c[2] -= 22; }
  });
  const planks = canvasTex(S, (u, v, c) => {
    const boards = 6;
    const b = Math.floor(u * boards);
    const id = hash2(b, 0, 120);
    const grain = tfbm(u * 0.25, v * 3, 16, 4, 121 + b);
    let t = 0.4 + id * 0.25 + (grain - 0.5) * 0.6;
    const fx = u * boards - b;
    if (fx < 0.05 || fx > 0.95) t *= 0.4;
    const knot = Math.hypot((fx - 0.5) * 3, (v * 6 - Math.floor(v * 6) - 0.5)) < 0.18 && id > 0.7;
    if (knot) t *= 0.6;
    c[0] = mix(52, 150, t); c[1] = mix(36, 104, t); c[2] = mix(22, 64, t);
  });
  const thatch = canvasTex(S, (u, v, c) => {
    const n = tfbm(u * 0.2, v, 64, 3, 130);
    const rows = Math.sin(v * Math.PI * 2 * 10) * 0.5 + 0.5;
    const streak = tfbm(u, v * 0.05, 128, 2, 131);
    const t = n * 0.45 + streak * 0.35 + rows * 0.2;
    c[0] = mix(92, 196, t); c[1] = mix(70, 160, t); c[2] = mix(34, 84, t);
  });
  const shingles = canvasTex(S, (u, v, c) => {
    const rows = 10;
    const y = v * rows;
    const row = Math.floor(y);
    const x = u * 8 + (row % 2) * 0.5;
    const col = Math.floor(x);
    const fy = y - row, fx = x - col;
    const id = hash2(col & 7, row, 140);
    const n = tfbm(u, v, 16, 3, 141);
    let t = 0.35 + id * 0.35 + n * 0.2;
    if (fy > 0.85 || fx < 0.04) t *= 0.45;
    t *= 0.75 + 0.25 * fy;
    c[0] = mix(40, 150, t); c[1] = mix(34, 82, t); c[2] = mix(32, 62, t);
  });
  const slate = canvasTex(S, (u, v, c) => {
    const rows = 12;
    const y = v * rows;
    const row = Math.floor(y);
    const x = u * 10 + (row % 2) * 0.5;
    const col = Math.floor(x);
    const fy = y - row, fx = x - col;
    const id = hash2(col % 10, row, 150);
    let t = 0.35 + id * 0.3 + tfbm(u, v, 16, 3, 151) * 0.2;
    if (fy > 0.88 || fx < 0.03) t *= 0.4;
    c[0] = mix(30, 120, t); c[1] = mix(34, 126, t); c[2] = mix(40, 140, t);
  });
  const cloth = canvasTex(256, (u, v, c) => {
    const weave = (Math.sin(u * Math.PI * 256) * Math.sin(v * Math.PI * 256)) * 0.5 + 0.5;
    const n = tfbm(u, v, 8, 3, 160);
    const t = 0.7 + weave * 0.15 + n * 0.15;
    c[0] = 235 * t; c[1] = 225 * t; c[2] = 205 * t;
  });
  const bark = canvasTex(256, (u, v, c) => {
    const n = tfbm(u * 0.5, v * 2, 16, 4, 170);
    const ridge = Math.abs(tfbm(u, v * 0.3, 16, 3, 171) - 0.5) * 2;
    const t = n * 0.6 + ridge * 0.4;
    c[0] = mix(50, 130, t); c[1] = mix(40, 108, t); c[2] = mix(30, 84, t);
  });
  const out = { timber, stone, planks, thatch, shingles, slate, cloth, bark };
  const str = { timber: 2.5, stone: 5, planks: 3, thatch: 3, shingles: 4, slate: 4, cloth: 1, bark: 5 };
  for (const k of Object.keys(str)) out[k + 'N'] = normalFromTexture(out[k], str[k]);
  return out;
}

// small radial glow sprite
export function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,240,200,1)');
  g.addColorStop(0.25, 'rgba(255,190,110,0.55)');
  g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeRng(seed) { return mulberry32(seed); }

// ---------- foliage: alpha-tested leaf and needle cards ----------
// Each texture keeps a small opaque patch in its bottom-left corner (uv 0..0.06) used to shade inner crown volumes.
function foliageCanvas(S, draw, patch) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  draw(ctx, S);
  ctx.fillStyle = patch;
  ctx.fillRect(0, S - 34, 34, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  t.userData.canvas = c;
  return t;
}

function leafCluster(ctx, S, rnd, { count, len, wid, hue, sat, light, spread, twig = '#4a3826', elong = 1 }) {
  const cx = S * 0.55, cy = S * 0.45;
  ctx.lineCap = 'round';
  // twigs
  ctx.strokeStyle = twig;
  for (let k = 0; k < 7; k++) {
    const a = rnd() * Math.PI * 2, l = S * (0.2 + rnd() * 0.25);
    ctx.lineWidth = 2 + rnd() * 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + Math.cos(a + 0.3) * l * 0.5, cy + Math.sin(a + 0.3) * l * 0.5, cx + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke();
  }
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rnd()) * S * spread;
    const a = rnd() * Math.PI * 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.95;
    const rot = a + (rnd() - 0.5) * 1.4;
    const L = len * (0.7 + rnd() * 0.6), W = wid * (0.7 + rnd() * 0.5);
    const shade = light + (rnd() - 0.5) * 16 - (r / (S * spread)) * -6;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = `hsl(${hue + (rnd() - 0.5) * 14}, ${sat + (rnd() - 0.5) * 12}%, ${shade}%)`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(L * 0.5, -W * elong, L, 0);
    ctx.quadraticCurveTo(L * 0.5, W * elong, 0, 0);
    ctx.fill();
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${shade + 12}%, 0.5)`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(L * 0.9, 0); ctx.stroke();
    ctx.restore();
  }
}

export function makeFoliageTextures() {
  const rnd = mulberry32(777);
  const S = 512;
  const oak = foliageCanvas(S, (ctx) => leafCluster(ctx, S, rnd, { count: 520, len: 34, wid: 12, hue: 92, sat: 40, light: 34, spread: 0.44 }), '#2d4a1c');
  const birch = foliageCanvas(S, (ctx) => leafCluster(ctx, S, rnd, { count: 460, len: 24, wid: 10, hue: 76, sat: 48, light: 42, spread: 0.44, twig: '#5a4a3a' }), '#4a6a28');
  const bush = foliageCanvas(S, (ctx) => leafCluster(ctx, S, rnd, { count: 520, len: 22, wid: 9, hue: 100, sat: 36, light: 31, spread: 0.45 }), '#263f1a');
  const needles = foliageCanvas(S, (ctx) => {
    // a drooping fir branch: stem along the texture's vertical axis, twigs either side, dense needles
    ctx.lineCap = 'round';
    const stem = (x0, y0, x1, y1, w) => { ctx.strokeStyle = '#3e2e20'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
    const cx = S * 0.55;
    stem(cx, S * 0.97, cx, S * 0.06, 5);
    for (let k = 0; k < 15; k++) {
      const y = S * (0.92 - k * 0.058);
      const reach = S * 0.42 * (1 - k / 18);
      for (const side of [-1, 1]) {
        const ex = cx + side * reach, ey = y - S * 0.07;
        stem(cx, y, ex, ey, 2.5);
        const n = 38;
        for (let i = 0; i < n; i++) {
          const t = i / n;
          const px = cx + (ex - cx) * t, py = y + (ey - y) * t;
          for (const s2 of [-1, 1]) {
            const a = Math.atan2(ey - y, ex - cx) + s2 * (0.8 + rnd() * 0.5);
            const l = 10 + rnd() * 9 * (1 - t * 0.4);
            ctx.strokeStyle = `hsl(${105 + rnd() * 30}, ${30 + rnd() * 15}%, ${24 + rnd() * 16}%)`;
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); ctx.stroke();
          }
        }
      }
    }
  }, '#1d3320');
  const fern = foliageCanvas(256, (ctx) => {
    ctx.strokeStyle = '#3a5a22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(128, 250); ctx.lineTo(128, 10); ctx.stroke();
    for (let k = 0; k < 22; k++) {
      const y = 240 - k * 10.5, l = 100 * Math.sin((k / 22) * Math.PI) + 10;
      for (const sd of [-1, 1]) {
        ctx.fillStyle = `hsl(${92 + rnd() * 12}, 45%, ${24 + rnd() * 10}%)`;
        ctx.beginPath(); ctx.moveTo(128, y); ctx.quadraticCurveTo(128 + sd * l * 0.5, y - 12, 128 + sd * l, y - 6); ctx.quadraticCurveTo(128 + sd * l * 0.5, y + 2, 128, y + 3); ctx.fill();
      }
    }
  }, '#2a4a1a');
  return { oak, birch, bush, needles, fern };
}
