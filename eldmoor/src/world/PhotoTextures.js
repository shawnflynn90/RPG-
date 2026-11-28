// Photographic CC0 textures from Poly Haven (polyhaven.com), downscaled to 512 px and bundled with the game.
// They replace the procedurally painted textures; if any fail to load, the painted ones are used instead.
import * as THREE from 'three';

const URLS = import.meta.glob('../assets/tex/*.jpg', { eager: true, query: '?url', import: 'default' });

function loadImage(url) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = url;
  });
}

export async function loadPhotos() {
  const out = {};
  await Promise.all(Object.entries(URLS).map(async ([path, url]) => {
    const name = path.split('/').pop().replace('.jpg', '');
    out[name] = await loadImage(url);
  }));
  return out;
}

// draw a photo into a 512 canvas, optionally colour-graded: f(r,g,b) -> [r,g,b]
function photoCanvas(img, grade) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, S, S);
  if (grade) {
    const id = ctx.getImageData(0, 0, S, S), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const o = grade(d[i], d[i + 1], d[i + 2]); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
    ctx.putImageData(id, 0, 0);
  }
  return c;
}

function toTex(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  t.userData.canvas = canvas;
  return t;
}

const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
const mixc = (a, b, t) => a + (b - a) * t;
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// apply photos over a texture set, mapping game texture name -> [photo name, grade]
function applySet(set, photos, map) {
  for (const [key, [name, grade]] of Object.entries(map)) {
    const d = photos[name + '_d'], n = photos[name + '_n'];
    if (!d) continue;
    set[key] = toTex(photoCanvas(d, grade), true);
    if (n) set[key + 'N'] = toTex(photoCanvas(n), false);
  }
  return set;
}

export function applyTerrainPhotos(set, photos) {
  // lush, slightly cooler grass; the source scans are late-summer brown-green
  const lush = (r, g, b) => { const l = lum(r, g, b); return [clamp255(mixc(r, l, 0.2) * 0.8), clamp255(mixc(g, l, 0.1) * 0.9), clamp255(b * 0.72)]; };
  return applySet(set, photos, {
    grass: ['grass', lush],
    rock: ['rock', (r, g, b) => { const l = lum(r, g, b); return [mixc(r, l, 0.8) * 0.95, mixc(g, l, 0.78) * 0.95, mixc(b, l, 0.7) * 0.97]; }],
    dirt: ['dirt'], road: ['road'], cobble: ['cobble'], sand: ['sand'], snow: ['snow', (r, g, b) => { const l = Math.max(lum(r, g, b), 200); return [l, l + 2, l + 6].map(clamp255); }],
    forest: ['forest'],
  });
}

export function applyBuildingPhotos(set, photos) {
  // whitewashed plaster with dark oak framing drawn over it (one panel = 4 m x 3 m, as the walls expect)
  if (photos.plaster_d && photos.beams_d) {
    const S = 512;
    const c = photoCanvas(photos.plaster_d, (r, g, b) => { const l = lum(r, g, b); return [clamp255(l * 1.35 + 70), clamp255(l * 1.3 + 64), clamp255(l * 1.2 + 52)]; });
    const ctx = c.getContext('2d');
    const beam = photoCanvas(photos.beams_d, (r, g, b) => [r * 0.42, g * 0.32, b * 0.24]);
    const bw = 0.05 * S;
    const strip = (x, y, w, h, rot = 0) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.drawImage(beam, (x * 7) % 300, (y * 3) % 300, 160, 160, -w / 2, -h / 2, w, h);
      ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    };
    for (const y of [bw * 0.65, S - bw * 0.65, S * 0.5]) strip(S / 2, y, S, bw * (y === S * 0.5 ? 0.75 : 1.3));
    for (const x of [bw / 2, S - bw / 2, S * 0.5]) strip(x, S / 2, bw * (x === S * 0.5 ? 0.8 : 1), S);
    strip(S * 0.75, S * 0.25, Math.hypot(S * 0.5, S * 0.5) * 0.98, bw * 0.75, -Math.atan2(S * 0.5, S * 0.5));
    strip(S * 0.25, S * 0.75, Math.hypot(S * 0.5, S * 0.5) * 0.98, bw * 0.75, Math.atan2(S * 0.5, S * 0.5));
    set.timber = toTex(c, true);
    if (photos.plaster_n) set.timberN = toTex(photoCanvas(photos.plaster_n), false);
    set.plaster = set.timber;
  }
  return applySet(set, photos, {
    stone: ['stone', (r, g, b) => { const l = lum(r, g, b); return [mixc(r, l, 0.35) * 1.08, mixc(g, l, 0.35) * 1.08, mixc(b, l, 0.3) * 1.06].map(clamp255); }],
    planks: ['planks', (r, g, b) => { const l = lum(r, g, b); return [clamp255(l * 0.82), clamp255(l * 0.6), clamp255(l * 0.4)]; }],
    thatch: ['thatch', (r, g, b) => { const l = lum(r, g, b); return [clamp255(l * 1.25 + 20), clamp255(l * 1.0 + 8), clamp255(l * 0.55)]; }],
    shingles: ['tiles'],
    slate: ['slate'],
    bark: ['bark'],
  });
}
