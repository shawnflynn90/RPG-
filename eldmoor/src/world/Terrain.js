// Chunked, level-of-detail terrain mesh with a splat-mapped shader
// (grass, forest floor, farmland, dirt, roads, cobbles, sand, rock and snow).
import * as THREE from 'three';
import { HALF, CELL, WORLD_SIZE, LAKE } from './worldData.js';

const LAYERS = ['grass', 'rock', 'dirt', 'road', 'cobble', 'sand', 'snow', 'forest'];

// Pack the terrain layers into one texture array (one sampler instead of eight): many GPUs,
// including phones and tablets, allow only 16 textures per shader.
function makeArray(tx, names, suffix, srgb) {
  const first = tx[names[0] + suffix].userData.canvas || tx[names[0] + suffix].image;
  const S = first.width;
  const data = new Uint8Array(S * S * 4 * names.length);
  names.forEach((n, i) => {
    const c = tx[n + suffix].userData.canvas || tx[n + suffix].image;
    data.set(c.getContext('2d').getImageData(0, 0, S, S).data, i * S * S * 4);
  });
  const t = new THREE.DataArrayTexture(data, S, S, names.length);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const CHUNK = 512;
const CHUNKS = WORLD_SIZE / CHUNK; // 12
const LOD_SEGS = [128, 64, 32, 16, 8];
const LOD_DIST = [260, 950, 2100, 3700];

export class Terrain {
  constructor(world, textures, scene) {
    this.world = world;
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    scene.add(this.group);
    this.material = this.makeMaterial(textures);
    this.chunks = [];
    this.queue = [];
    this.lodBias = 1;
    for (let cz = 0; cz < CHUNKS; cz++) for (let cx = 0; cx < CHUNKS; cx++) {
      this.chunks.push({ cx, cz, x0: -HALF + cx * CHUNK, z0: -HALF + cz * CHUNK, lod: -1, want: -1, mesh: null, cache: new Map() });
    }
  }

  makeSplatTexture() {
    const w = this.world;
    const tex = new THREE.DataTexture(w.splat, w.N, w.N, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  }

  makeMaterial(tx) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.0, color: 0xffffff });
    this.splatTex = this.makeSplatTexture();
    const uniforms = {
      tSplat: { value: this.splatTex },
      tAlb: { value: makeArray(tx, LAYERS, '', true) }, tNrm: { value: makeArray(tx, LAYERS, 'N', false) },
      uHalf: { value: HALF }, uSize: { value: WORLD_SIZE + CELL },
      uLake: { value: new THREE.Vector4(LAKE.x, LAKE.z, LAKE.r, LAKE.level) },
      uSnowWet: { value: 0 },
    };
    this.uniforms = uniforms;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vWPos;
varying vec3 vWNrm;
uniform sampler2D tSplat;
uniform sampler2DArray tAlb, tNrm;
vec3 terrNOff = vec3(0.0);
vec3 sampleN(float t, vec2 p, float s) {
  vec2 a = texture(tNrm, vec3(p * s, t)).xy * 2.0 - 1.0;
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p * s * 0.37 + 0.31;
  vec2 b = mat2(0.8, 0.6, -0.6, 0.8) * (texture(tNrm, vec3(q, t)).xy * 2.0 - 1.0);
  vec2 n = mix(a, b, 0.42);
  return vec3(n.x, 0.0, -n.y);
}
vec3 triNOff(float t, vec3 p, vec3 n, float s) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
  vec2 a = texture(tNrm, vec3(p.zy * s, t)).xy * 2.0 - 1.0;
  vec2 b = texture(tNrm, vec3(p.xz * s, t)).xy * 2.0 - 1.0;
  vec2 c = texture(tNrm, vec3(p.xy * s, t)).xy * 2.0 - 1.0;
  return vec3(0.0, -a.y, a.x) * w.x + vec3(b.x, 0.0, -b.y) * w.y + vec3(c.x, -c.y, 0.0) * w.z;
}
uniform float uHalf, uSize;
uniform vec4 uLake;
float terrRough = 0.95;
vec3 tri(float t, vec3 p, vec3 n, float s) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
  return texture(tAlb, vec3(p.zy * s, t)).rgb * w.x + texture(tAlb, vec3(p.xz * s, t)).rgb * w.y + texture(tAlb, vec3(p.xy * s, t)).rgb * w.z;
}
vec3 sampleAT(float t, vec2 p, float s) {
  // two scales, rotated, to hide tiling
  vec3 a = texture(tAlb, vec3(p * s, t)).rgb;
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p * s * 0.37 + 0.31;
  vec3 b = texture(tAlb, vec3(q, t)).rgb;
  return mix(a, b, 0.42);
}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`)
        .replace('#include <map_fragment>', `
{
  vec3 P = vWPos;
  vec3 Nw = normalize(vWNrm);
  vec2 suv = (P.xz + uHalf) / uSize;
  vec4 sp = texture2D(tSplat, suv);
  float macro = texture(tAlb, vec3(P.xz * 0.0021, 6.0)).r;   // large-scale variation
  float macro2 = texture(tAlb, vec3(P.xz * 0.0009 + 0.5, 2.0)).r;
  float slope = 1.0 - Nw.y;

  vec3 grass = sampleAT(0.0, P.xz, 0.21);
  // lush / dry meadow tint
  grass *= mix(vec3(0.92, 1.06, 0.86), vec3(1.18, 1.05, 0.72), smoothstep(0.35, 0.75, macro2));
  grass *= 0.88 + 0.24 * macro;
  vec3 col = grass;
  terrNOff = sampleN(0.0, P.xz, 0.21);

  // forest floor
  float fm = smoothstep(0.3, 0.85, sp.a + (macro - 0.5) * 0.35);
  col = mix(col, sampleAT(7.0, P.xz, 0.27), fm);
  terrNOff = mix(terrNOff, sampleN(7.0, P.xz, 0.27), fm);

  // farmland: furrows with crops
  if (sp.b > 0.01) {
    float dirSel = step(0.5, fract(floor(P.x / 70.0) * 0.37 + floor(P.z / 70.0) * 0.61));
    float coord = mix(P.x, P.z, dirSel);
    float furrow = smoothstep(0.2, 0.8, abs(fract(coord / 1.4) - 0.5) * 2.0);
    vec3 soil = sampleAT(2.0, P.xz, 0.3) * vec3(0.42, 0.35, 0.28);
    float cropType = fract(sin(dot(floor(P.xz / 60.0), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 crop = cropType < 0.4 ? vec3(0.62, 0.52, 0.24) : (cropType < 0.75 ? vec3(0.3, 0.42, 0.14) : vec3(0.48, 0.46, 0.22));
    crop *= 0.8 + 0.4 * texture(tAlb, vec3(P.xz * 0.5, 0.0)).g;
    vec3 field = mix(soil, crop, furrow * 0.85);
    col = mix(col, field, smoothstep(0.2, 0.7, sp.b));
    terrNOff = mix(terrNOff, sampleN(2.0, P.xz, 0.3) * (1.0 - furrow * 0.6), smoothstep(0.2, 0.7, sp.b));
  }

  // dirt: river banks, verges, settlements
  float dm = smoothstep(0.15, 0.75, sp.g + (texture(tAlb, vec3(P.xz * 0.05, 2.0)).r - 0.5) * 0.5);
  col = mix(col, sampleAT(2.0, P.xz, 0.25), dm);
  terrNOff = mix(terrNOff, sampleN(2.0, P.xz, 0.25), dm);

  // road (cobbled in towns)
  float rn = texture(tAlb, vec3(P.xz * 0.11, 0.0)).r;
  float rm = smoothstep(0.35, 0.6, sp.r + (rn - 0.5) * 0.35);
  vec3 roadCol = mix(sampleAT(3.0, P.xz, 0.22), texture(tAlb, vec3(P.xz * 0.42, 4.0)).rgb, smoothstep(0.55, 0.8, sp.g));
  col = mix(col, roadCol, rm);
  terrNOff = mix(terrNOff, mix(sampleN(3.0, P.xz, 0.22), vec3(1.0, 0.0, -1.0) * (texture(tNrm, vec3(P.xz * 0.42, 4.0)).xyy * 2.0 - 1.0), smoothstep(0.55, 0.8, sp.g)), rm);
  terrRough = mix(terrRough, 0.85, rm);

  // sand: sea beaches and lake shore
  float shoreH = 2.0 + macro * 2.5;
  float sandM = 1.0 - smoothstep(shoreH - 0.6, shoreH + 0.6, P.y);
  float dl = length(P.xz - uLake.xy);
  if (dl < uLake.z + 300.0) sandM = max(sandM, (1.0 - smoothstep(uLake.w + 0.6, uLake.w + 1.8, P.y)) * 0.85);
  sandM *= 1.0 - rm;
  col = mix(col, sampleAT(5.0, P.xz, 0.2), sandM);
  terrNOff = mix(terrNOff, sampleN(5.0, P.xz, 0.2), sandM);

  // rock on steep slopes and high ground
  float hiRock = smoothstep(260.0, 520.0, P.y) * 0.35;
  float rockM = smoothstep(0.30, 0.52, slope + (macro - 0.5) * 0.25 + hiRock);
  vec3 rock = tri(1.0, P, Nw, 0.07) * mix(vec3(0.82, 0.76, 0.68), vec3(0.74, 0.74, 0.76), macro);
  rock = mix(rock, tri(1.0, P, Nw, 0.013), 0.35);
  col = mix(col, rock, rockM * (1.0 - rm));
  terrNOff = mix(terrNOff, triNOff(1.0, P, Nw, 0.07) * 1.6, rockM * (1.0 - rm));

  // snow above the snow line (lower in the far north)
  float snowLine = mix(440.0, 265.0, smoothstep(-1300.0, -2500.0, P.z)) - 40.0 * smoothstep(-1900.0, -2700.0, P.x) + (macro - 0.5) * 70.0;
  float snowM = smoothstep(snowLine - 25.0, snowLine + 25.0, P.y) * (1.0 - smoothstep(0.55, 0.9, slope));
  snowM = max(snowM, smoothstep(snowLine + 80.0, snowLine + 220.0, P.y) * 0.55 * (1.0 - smoothstep(0.75, 1.0, slope)));
  col = mix(col, sampleAT(6.0, P.xz, 0.08), snowM);
  terrNOff = mix(terrNOff, sampleN(6.0, P.xz, 0.08) * 0.6, snowM);
  terrRough = mix(terrRough, 0.55, snowM);

  // wet darkening at the waterline
  col *= mix(1.0, 0.72, 1.0 - smoothstep(-0.4, 0.4, P.y - 0.2));

  diffuseColor.rgb *= col;
}
`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = terrRough;')
        .replace('#include <normal_fragment_maps>', `{
  float fadeN = 1.0 - smoothstep(60.0, 400.0, length(vWPos - cameraPosition));
  vec3 nw = normalize(normalize(vWNrm) + terrNOff * 0.9 * fadeN);
  normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
}`);
    };
    return mat;
  }

  lodFor(ch, px, pz) {
    const dx = Math.max(ch.x0 - px, 0, px - (ch.x0 + CHUNK));
    const dz = Math.max(ch.z0 - pz, 0, pz - (ch.z0 + CHUNK));
    const d = Math.hypot(dx, dz) / this.lodBias;
    for (let l = 0; l < LOD_DIST.length; l++) if (d < LOD_DIST[l]) return l;
    return LOD_DIST.length;
  }

  buildGeometry(ch, lod) {
    const w = this.world, N = w.N, H = w.h;
    const segs = LOD_SEGS[lod];
    const stepCells = (CHUNK / CELL) / segs;
    const step = stepCells * CELL;
    const gi0 = ch.cx * (CHUNK / CELL), gj0 = ch.cz * (CHUNK / CELL);
    const vRow = segs + 1;
    const gridVerts = vRow * vRow;
    const skirtVerts = vRow * 4;
    const pos = new Float32Array((gridVerts + skirtVerts) * 3);
    const nrm = new Float32Array((gridVerts + skirtVerts) * 3);
    const hAt = (gi, gj) => H[Math.min(N - 1, Math.max(0, gj)) * N + Math.min(N - 1, Math.max(0, gi))];
    let o = 0;
    for (let j = 0; j <= segs; j++) {
      for (let i = 0; i <= segs; i++) {
        const gi = gi0 + i * stepCells, gj = gj0 + j * stepCells;
        const y = H[gj * N + gi];
        pos[o] = i * step; pos[o + 1] = y; pos[o + 2] = j * step;
        // normal from full-res neighbours (consistent across LODs)
        const s = Math.max(1, stepCells >> 1);
        const dx = (hAt(gi + s, gj) - hAt(gi - s, gj)) / (2 * s * CELL);
        const dz = (hAt(gi, gj + s) - hAt(gi, gj - s)) / (2 * s * CELL);
        const l = Math.hypot(dx, 1, dz);
        nrm[o] = -dx / l; nrm[o + 1] = 1 / l; nrm[o + 2] = -dz / l;
        o += 3;
      }
    }
    // skirts: duplicate edge verts, pushed down
    const drop = 4 + step * 0.9;
    const edges = [];
    for (let i = 0; i <= segs; i++) edges.push(i);                       // top (j=0)
    for (let i = 0; i <= segs; i++) edges.push(segs * vRow + i);           // bottom
    for (let j = 0; j <= segs; j++) edges.push(j * vRow);                  // left
    for (let j = 0; j <= segs; j++) edges.push(j * vRow + segs);           // right
    for (let e = 0; e < edges.length; e++) {
      const src = edges[e] * 3;
      pos[o] = pos[src]; pos[o + 1] = pos[src + 1] - drop; pos[o + 2] = pos[src + 2];
      nrm[o] = nrm[src]; nrm[o + 1] = nrm[src + 1]; nrm[o + 2] = nrm[src + 2];
      o += 3;
    }
    const idx = [];
    for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
      const a = j * vRow + i, b = a + 1, c = a + vRow, d = c + 1;
      // alternate diagonal for nicer shape
      if ((i + j) & 1) idx.push(a, c, b, b, c, d);
      else idx.push(a, c, d, a, d, b);
    }
    const sBase = gridVerts;
    const addSkirt = (eOff, flip) => {
      for (let k = 0; k < segs; k++) {
        const t0 = edges[eOff + k], t1 = edges[eOff + k + 1];
        const b0 = sBase + eOff + k, b1 = sBase + eOff + k + 1;
        if (flip) idx.push(t0, b0, t1, t1, b0, b1);
        else idx.push(t0, t1, b0, t1, b1, b0);
      }
    };
    addSkirt(0, false);        // north edge faces -z
    addSkirt(vRow, true);      // south edge faces +z
    addSkirt(vRow * 2, true);  // west edge faces -x
    addSkirt(vRow * 3, false); // east edge faces +x
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  setChunkLod(ch, lod) {
    let geo = ch.cache.get(lod);
    if (!geo) { geo = this.buildGeometry(ch, lod); ch.cache.set(lod, geo); }
    if (!ch.mesh) {
      ch.mesh = new THREE.Mesh(geo, this.material);
      ch.mesh.position.set(ch.x0, 0, ch.z0);
      ch.mesh.receiveShadow = true;
      ch.mesh.castShadow = true;
      ch.mesh.matrixAutoUpdate = false;
      ch.mesh.updateMatrix();
      this.group.add(ch.mesh);
    } else ch.mesh.geometry = geo;
    ch.lod = lod;
    // free detailed geometry we are no longer using
    for (const [l, g] of ch.cache) if (l !== lod && l < 2) { g.dispose(); ch.cache.delete(l); }
  }

  // Build every chunk for the starting position (blocking)
  buildAll(px, pz) {
    for (const ch of this.chunks) this.setChunkLod(ch, this.lodFor(ch, px, pz));
  }

  update(px, pz, budget = 2) {
    for (const ch of this.chunks) {
      const want = this.lodFor(ch, px, pz);
      if (want !== ch.lod && !ch.queued) { ch.queued = true; this.queue.push(ch); }
    }
    // closest first
    this.queue.sort((a, b) => this.lodFor(a, px, pz) - this.lodFor(b, px, pz));
    let n = 0;
    while (this.queue.length && n < budget) {
      const ch = this.queue.shift();
      ch.queued = false;
      const want = this.lodFor(ch, px, pz);
      if (want !== ch.lod) { this.setChunkLod(ch, want); n++; }
    }
  }
}
