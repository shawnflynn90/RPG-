// GPU grass: a fixed grid of instanced grass clumps that follows the camera. Each clump finds its own
// ground height, density and colour in the vertex shader from the heightmap and splat textures.
import * as THREE from 'three';
import { HALF, WORLD_SIZE, CELL, LAKE } from './worldData.js';
import { HEIGHT_GLSL } from './Water.js';

function clumpGeometry() {
  const pos = [], tip = [], idx = [];
  const blades = 7;
  let v = 0;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI + Math.random() * 0.4;
    const ox = (Math.random() - 0.5) * 0.45, oz = (Math.random() - 0.5) * 0.45;
    const h = 0.32 + Math.random() * 0.42, w = 0.045;
    const lean = (Math.random() - 0.5) * 0.5;
    const ca = Math.cos(a), sa = Math.sin(a);
    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const ww = w * (1 - t * 0.85);
      const bend = lean * t * t;
      const y = h * t;
      for (const side of [-1, 1]) {
        const lx = side * ww;
        pos.push(ox + lx * ca + bend * -sa, y, oz + lx * sa + bend * ca);
        tip.push(t);
      }
      if (s > 0) {
        const k = v + s * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
    v += (segs + 1) * 2;
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(idx);
  return g;
}

export class Grass {
  constructor(world, scene, heightTex, splatTex, timeUniform) {
    this.world = world;
    this.scene = scene;
    this.heightTex = heightTex;
    this.splatTex = splatTex;
    this.time = timeUniform;
    this.uCenter = { value: new THREE.Vector2() };
    this.uSpacing = { value: 0.8 };
    this.uRadius = { value: 50 };
    this.mesh = null;
    this.setQuality(1);
  }

  setQuality(q) {
    const spacing = [1.05, 0.8, 0.62][q];
    const radius = [36, 50, 64][q];
    this.build(spacing, radius);
  }

  build(spacing, radius) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.uSpacing.value = spacing;
    this.uRadius.value = radius;
    const n = Math.ceil((radius * 2) / spacing);
    const offs = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const oi = i - Math.floor(n / 2), oj = j - Math.floor(n / 2);
      const x = oi * spacing, z = oj * spacing;
      if (x * x + z * z < radius * radius) offs.push(oi, oj); // integer cell offsets
    }
    const geo = clumpGeometry();
    geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(offs), 2));
    geo.instanceCount = offs.length / 2;
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff });
    const uniforms = {
      tHeight: { value: this.heightTex }, tSplat: { value: this.splatTex },
      uHalf: { value: HALF }, uCell: { value: CELL }, uN: { value: this.world.N }, uSize: { value: WORLD_SIZE + CELL },
      uCenter: this.uCenter, uSpacing: this.uSpacing, uRadius: this.uRadius, uWindTime: this.time,
      uLake: { value: new THREE.Vector4(LAKE.x, LAKE.z, LAKE.r * 1.18 + 70, LAKE.level) },
    };
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
${HEIGHT_GLSL}
uniform sampler2D tSplat;
uniform float uSize, uSpacing, uRadius, uWindTime;
uniform vec2 uCenter;
uniform vec4 uLake;
attribute vec2 aOffset;
attribute float aTip;
varying vec3 vGrassCol;
float gh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `
vec2 cellI = floor(uCenter / uSpacing) + aOffset;      // exact integer cell index
vec2 cellP = cellI * uSpacing;
vec2 hk = mod(cellI, 4096.0);
float r1 = gh(hk), r2 = gh(hk + 17.31), r3 = gh(hk - 9.13);
vec2 wp = cellP + (vec2(r1, r2) - 0.5) * uSpacing * 1.3;
float H = terrainH(wp);
vec4 sp = texture2D(tSplat, (wp + uHalf) / uSize);
float e = 2.0;
float sl = length(vec2(terrainH(wp + vec2(e, 0.0)) - terrainH(wp - vec2(e, 0.0)), terrainH(wp + vec2(0.0, e)) - terrainH(wp - vec2(0.0, e)))) / (2.0 * e);
float snowLine = mix(440.0, 265.0, smoothstep(-1300.0, -2500.0, wp.y)) - 40.0;
float dens = 1.0;
dens *= 1.0 - smoothstep(0.25, 0.5, sp.r);
dens *= 1.0 - smoothstep(0.35, 0.7, sp.g) * 0.85;
dens *= 1.0 - smoothstep(0.88, 0.95, sp.g);
dens *= 1.0 - sp.b * 0.15;
dens *= 1.0 - smoothstep(0.32, 0.5, sl);
dens *= smoothstep(2.4, 4.0, H);
dens *= 1.0 - smoothstep(snowLine - 60.0, snowLine - 10.0, H);
if (length(wp - uLake.xy) < uLake.z + 40.0) dens *= smoothstep(uLake.w + 1.0, uLake.w + 2.2, H);
dens *= 0.55 + 0.45 * (1.0 - sp.a);
float dist = length(wp - cameraPosition.xz);
float fade = 1.0 - smoothstep(uRadius * 0.6, uRadius, dist);
float scl = step(r3, dens) * fade * (0.6 + r1 * 0.8);
scl *= mix(1.0, 1.6, sp.b);
float ang = r2 * 6.2831;
float ca = cos(ang), sa = sin(ang);
vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * scl;
// wind
float wv = sin(uWindTime * 1.7 + wp.x * 0.15 + wp.y * 0.11) * 0.5 + sin(uWindTime * 2.9 + wp.x * 0.4) * 0.25;
transformed.x += wv * aTip * aTip * 0.22 * scl;
transformed.z += wv * aTip * aTip * 0.12 * scl;
transformed += vec3(wp.x, H - 0.03, wp.y);
// colour: dark roots, sunlit tips, dry patches and the odd wildflower
float dry = smoothstep(0.35, 0.75, gh(floor(wp / 40.0)) * 0.6 + sp.b * 0.4);
vec3 root = vec3(0.09, 0.15, 0.04);
vec3 tipC = mix(vec3(0.25, 0.39, 0.09), vec3(0.46, 0.43, 0.17), dry * 0.6);
tipC = mix(tipC, vec3(0.2, 0.28, 0.1), sp.a * 0.6);
vGrassCol = mix(root, tipC, smoothstep(0.0, 1.0, aTip));
// crops in ploughed fields: ripe wheat, green barley or straw stubble (same cells as the terrain shader)
if (sp.b > 0.3) {
  float cropType = fract(sin(dot(floor(wp / 60.0), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 crop = cropType < 0.4 ? vec3(0.72, 0.58, 0.24) : (cropType < 0.75 ? vec3(0.32, 0.46, 0.14) : vec3(0.58, 0.52, 0.28));
  vGrassCol = mix(vGrassCol, mix(crop * 0.45, crop, aTip), smoothstep(0.3, 0.7, sp.b));
}
float flower = gh(hk * 1.7 + 3.1);
if (flower > 0.975 && aTip > 0.9 && sp.a < 0.4 && sp.b < 0.1) vGrassCol = flower > 0.99 ? vec3(0.9, 0.85, 0.95) : (flower > 0.983 ? vec3(0.95, 0.8, 0.15) : vec3(0.55, 0.3, 0.75));
`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGrassCol;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vGrassCol;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    };
    mat.customProgramCacheKey = () => 'grass';
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.scene.add(this.mesh);
  }

  update(camPos) {
    this.uCenter.value.set(camPos.x, camPos.z);
  }
}
