// A fixed pool of point lights assigned to the nearest light sources (lanterns, fires, crystals),
// plus additive glow sprites for every source in the world.
import * as THREE from 'three';
import { makeGlowTexture } from './Textures.js';

export class LightPool {
  constructor(scene, size = 8) {
    this.scene = scene;
    this.sources = [];
    this.pool = [];
    for (let i = 0; i < size; i++) {
      const l = new THREE.PointLight(0xffa040, 0, 16, 2);
      l.castShadow = false;
      scene.add(l);
      this.pool.push({ light: l, src: null });
    }
    this.timer = 0;
    this.glowTex = makeGlowTexture();
    this.glowSets = [];
  }

  addSources(list) { this.sources.push(...list); }

  addGlows(list, name, alwaysOn = false) {
    if (!list.length) return null;
    const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3), size = new Float32Array(list.length);
    const c = new THREE.Color();
    list.forEach((g, i) => {
      pos[i * 3] = g.x; pos[i * 3 + 1] = g.y; pos[i * 3 + 2] = g.z;
      c.set(g.color ?? 0xffb060);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      size[i] = g.s ?? 1;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { tGlow: { value: this.glowTex }, uIntensity: { value: 1 }, uTime: { value: 0 }, uScale: { value: innerHeight } },
      vertexShader: `
        attribute float aSize; attribute vec3 color; varying vec3 vC; uniform float uTime, uScale;
        void main() {
          vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float fl = 0.85 + 0.15 * sin(uTime * 9.0 + position.x * 3.0) * sin(uTime * 5.3 + position.z);
          gl_PointSize = aSize * fl * uScale * 0.9 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D tGlow; uniform float uIntensity; varying vec3 vC;
        void main() { vec4 t = texture2D(tGlow, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb * uIntensity, t.a * uIntensity); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.name = name;
    this.scene.add(pts);
    const set = { pts, alwaysOn };
    this.glowSets.push(set);
    return set;
  }

  update(dt, playerPos, night, time, inCave) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.4;
      const px = playerPos.x, py = playerPos.y, pz = playerPos.z;
      const cand = [];
      for (const s of this.sources) {
        const d2 = (s.x - px) ** 2 + (s.y - py) ** 2 + (s.z - pz) ** 2;
        if (d2 < 75 * 75) cand.push([d2, s]);
      }
      cand.sort((a, b) => a[0] - b[0]);
      this.pool.forEach((p, i) => {
        p.src = cand[i] ? cand[i][1] : null;
        if (p.src) { p.light.position.set(p.src.x, p.src.y, p.src.z); p.light.color.set(p.src.color); p.light.distance = p.src.range; }
      });
    }
    for (const p of this.pool) {
      if (!p.src) { p.light.intensity = 0; continue; }
      const outdoorFactor = inCave ? 1 : 0.15 + night * 0.85;
      const fl = p.src.flicker ? 0.82 + 0.18 * Math.sin(time * 13 + p.src.x) * Math.sin(time * 7.3 + p.src.z) : 1;
      p.light.intensity = p.src.intensity * 22 * fl * outdoorFactor;
    }
    for (const g of this.glowSets) {
      g.pts.material.uniforms.uTime.value = time;
      g.pts.material.uniforms.uScale.value = innerHeight;
      g.pts.material.uniforms.uIntensity.value = g.alwaysOn ? 1 : 0.25 + night * 0.75;
    }
  }
}
