// Sea, lake and river surfaces with a shared shader: depth tint, animated ripples,
// sky reflection with fresnel, sun glints and shoreline foam.
import * as THREE from 'three';
import { HALF } from './worldData.js';

export function makeHeightTexture(world) {
  const tex = new THREE.DataTexture(world.h, world.N, world.N, THREE.RedFormat, THREE.FloatType);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

// GLSL: bilinear height lookup from the R32F nearest-filtered heightmap
export const HEIGHT_GLSL = `
uniform sampler2D tHeight;
uniform float uHalf, uCell, uN;
float terrainH(vec2 p) {
  vec2 g = (p + uHalf) / uCell;
  g = clamp(g, vec2(0.0), vec2(uN - 1.001));
  vec2 i = floor(g); vec2 f = g - i;
  ivec2 ii = ivec2(i);
  float a = texelFetch(tHeight, ii, 0).r;
  float b = texelFetch(tHeight, ii + ivec2(1, 0), 0).r;
  float c = texelFetch(tHeight, ii + ivec2(0, 1), 0).r;
  float d = texelFetch(tHeight, ii + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

export class Water {
  constructor(world, scene, sky, heightTex) {
    this.world = world;
    this.sky = sky;
    this.group = new THREE.Group();
    this.group.name = 'water';
    scene.add(this.group);
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      tHeight: { value: heightTex },
      uHalf: { value: HALF }, uCell: { value: world.cell }, uN: { value: world.N },
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSunI: { value: 1 },
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uNight: { value: 0 },
    }]);
    this.uniforms.tHeight.value = heightTex;

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      fog: true,
      depthWrite: true,
      vertexShader: `
        attribute vec2 aFlow;
        varying vec3 vW;
        varying vec2 vFlow;
        #include <fog_pars_vertex>
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vFlow = aFlow;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        ${HEIGHT_GLSL}
        uniform float uTime, uSunI, uNight;
        uniform vec3 uSunDir, uSunColor, uZenith, uHorizon;
        varying vec3 vW;
        varying vec2 vFlow;
        #include <fog_pars_fragment>
        float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
        }
        float waves(vec2 p) {
          float s = 0.0;
          s += vn(p * 0.35 + uTime * vec2(0.20, 0.12)) * 0.5;
          s += vn(p * 0.9 - uTime * vec2(0.18, 0.31)) * 0.3;
          s += vn(p * 2.3 + uTime * vec2(0.45, -0.25)) * 0.15;
          s += vn(p * 5.1 - uTime * vec2(0.3, 0.6)) * 0.05;
          return s;
        }
        void main() {
          vec2 p = vW.xz + vFlow * uTime;
          float e = 0.15;
          float h0 = waves(p);
          float hx = waves(p + vec2(e, 0.0));
          float hz = waves(p + vec2(0.0, e));
          float amp = 0.55;
          vec3 n = normalize(vec3(-(hx - h0) / e * amp, 1.0, -(hz - h0) / e * amp));
          vec3 V = normalize(cameraPosition - vW);
          float dist = length(cameraPosition - vW);
          n = normalize(mix(n, vec3(0.0, 1.0, 0.0), smoothstep(80.0, 900.0, dist)));
          float depth = vW.y - terrainH(vW.xz);
          float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
          vec3 R = reflect(-V, n);
          vec3 skyR = mix(uHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.6));
          vec3 shallow = vec3(0.10, 0.34, 0.30);
          vec3 deep = vec3(0.015, 0.075, 0.12);
          vec3 body = mix(shallow, deep, smoothstep(0.0, 9.0, depth));
          body *= mix(0.35 + 0.65 * uSunI / 3.0, 0.25, uNight);
          vec3 col = mix(body, skyR, fres * 0.9);
          float spec = pow(max(dot(R, uSunDir), 0.0), 220.0) * 6.0 + pow(max(dot(R, uSunDir), 0.0), 30.0) * 0.18;
          col += uSunColor * spec * (uSunI / 3.0);
          // shoreline foam
          float foamN = vn(vW.xz * 1.3 + uTime * 0.3) * 0.6 + vn(vW.xz * 4.0 - uTime * 0.2) * 0.4;
          float foam = (1.0 - smoothstep(0.0, 0.55, depth)) * smoothstep(0.35, 0.7, foamN);
          col = mix(col, vec3(0.85, 0.9, 0.92) * mix(1.0, 0.25, uNight), foam * 0.7);
          float alpha = smoothstep(-0.05, 1.2, depth) * 0.78 + fres * 0.2;
          alpha = clamp(max(alpha, foam * 0.8), 0.0, 0.97);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    this.material = mat;
    this.build();
  }

  addMesh(geo) {
    if (!geo.attributes.aFlow) {
      geo.setAttribute('aFlow', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    }
    const m = new THREE.Mesh(geo, this.material);
    m.renderOrder = 2;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  build() {
    const w = this.world;
    // sea: a large grid so fog and depth vary smoothly
    const sea = new THREE.PlaneGeometry(26000, 26000, 64, 64);
    sea.rotateX(-Math.PI / 2);
    this.addMesh(sea);

    // lake
    const L = w.lake;
    const lake = new THREE.CircleGeometry(L.r * 1.18 + 70, 128, 0, Math.PI * 2);
    lake.rotateX(-Math.PI / 2);
    lake.translate(L.x, L.level, L.z);
    this.addMesh(lake);

    // river ribbon
    const pts = w.river.points;
    const verts = [], flows = [], idx = [];
    let n = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.level <= 0.2 && w.height(p.x, p.z) < -1) break;
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z;
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const half = p.w + 7;
      const nx = -dz, nz = dx;
      verts.push(p.x + nx * half, p.level, p.z + nz * half, p.x - nx * half, p.level, p.z - nz * half);
      const sp = 1.2 + (1 - i / pts.length) * 0.8;
      flows.push(-dx * sp, -dz * sp, -dx * sp, -dz * sp);
      if (n > 0) { const k = n * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      n++;
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rg.setAttribute('aFlow', new THREE.Float32BufferAttribute(flows, 2));
    rg.setIndex(idx);
    this.addMesh(rg);
  }

  update(dt) {
    const u = this.uniforms, s = this.sky.uniforms;
    u.uTime.value += dt;
    u.uSunDir.value.copy(this.sky.lightDir);
    u.uSunColor.value.copy(this.sky.sun.color);
    u.uSunI.value = this.sky.sun.intensity;
    u.uZenith.value.copy(s.uZenith.value);
    u.uHorizon.value.copy(s.uHorizon.value);
    u.uNight.value = s.uNight.value;
  }
}
