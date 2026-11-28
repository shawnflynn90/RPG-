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
    const cells = 14;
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
    let t = 0.45 + id * 0.35 + n * 0.2;
    if (edge < 0.08) t *= 0.35 + edge * 6;
    c[0] = mix(50, 168, t); c[1] = mix(48, 160, t); c[2] = mix(44, 150, t);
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
    c[0] = mix(205, 248, t); c[1] = mix(214, 250, t); c[2] = mix(228, 255, t);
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
  return { grass, rock, dirt, road, cobble, sand, snow, forest };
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
    if (mortar) { t = 0.35 + n * 0.15; }
    c[0] = mix(52, 176, t); c[1] = mix(50, 168, t); c[2] = mix(46, 152, t);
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
  return { timber, stone, planks, thatch, shingles, slate, cloth, bark };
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
