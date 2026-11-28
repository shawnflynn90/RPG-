// Sky dome (gradient atmosphere, sun, moon, stars, drifting clouds), sun/moon lights,
// fog, and the day-night cycle.
import * as THREE from 'three';
import { tfbm } from './Textures.js';
import { clamp, lerp, smoothstep } from '../core/math.js';

const C = (h) => new THREE.Color(h);
// palette keyed by sun elevation (sin of altitude)
const KEYS = [
  { e: -1.0, zen: C(0x02040c), hor: C(0x0a1222), sun: C(0x000000), hemiSky: C(0x1a2848), hemiGnd: C(0x05070a) },
  { e: -0.2, zen: C(0x050a1c), hor: C(0x14203a), sun: C(0x000000), hemiSky: C(0x22325a), hemiGnd: C(0x080a10) },
  { e: -0.04, zen: C(0x1d2a52), hor: C(0x7a4a50), sun: C(0xff5a2a), hemiSky: C(0x4a4a70), hemiGnd: C(0x1a1410) },
  { e: 0.06, zen: C(0x3a5a96), hor: C(0xf0a060), sun: C(0xffa050), hemiSky: C(0x8aa0c8), hemiGnd: C(0x3a2e20) },
  { e: 0.25, zen: C(0x3f78c4), hor: C(0xbfd4e6), sun: C(0xfff0d8), hemiSky: C(0xb8d0f0), hemiGnd: C(0x4a4030) },
  { e: 1.0, zen: C(0x2f6ac0), hor: C(0xb6d0ea), sun: C(0xfffaf0), hemiSky: C(0xc4dcff), hemiGnd: C(0x4f4634) },
];

function samplePalette(e) {
  let i = 0;
  while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = clamp((e - a.e) / (b.e - a.e), 0, 1);
  const out = {};
  for (const k of ['zen', 'hor', 'sun', 'hemiSky', 'hemiGnd']) out[k] = a[k].clone().lerp(b[k], t);
  return out;
}

function makeCloudTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = tfbm(x / S, y / S, 4, 6, 900, 0.55);
    const v2 = tfbm(x / S, y / S, 16, 3, 901);
    const o = (y * S + x) * 4;
    img.data[o] = v * 255; img.data[o + 1] = v2 * 255; img.data[o + 2] = 0; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.hour = 8.0;
    this.dayLengthMinutes = 48; // real minutes for a full day
    this.time = 0;
    this.sunDir = new THREE.Vector3();
    this.lightDir = new THREE.Vector3();
    this.weather = 0.35; // cloud cover
    this.inside = false;

    this.uniforms = {
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uNight: { value: 0 },
      uTime: { value: 0 },
      uCloudTex: { value: makeCloudTexture() },
      uCover: { value: this.weather },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = wp.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * wp;
          gl_Position.z = gl_Position.w; // at far plane
        }`,
      fragmentShader: `
        uniform vec3 uSunDir, uMoonDir, uZenith, uHorizon, uSunColor;
        uniform float uNight, uTime, uCover;
        uniform sampler2D uCloudTex;
        varying vec3 vDir;
        float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          float t = pow(clamp(1.0 - max(h, 0.0), 0.0, 1.0), 4.0);
          vec3 col = mix(uZenith, uHorizon, t);
          if (h < 0.0) col = mix(uHorizon, uHorizon * 0.55, smoothstep(0.0, -0.25, h));
          float sd = max(dot(d, uSunDir), 0.0);
          // horizon glow around the sun
          col += uSunColor * pow(sd, 8.0) * 0.35 * (1.0 - uNight);
          col += uSunColor * pow(sd, 64.0) * 0.6;
          // sun disk
          col += uSunColor * smoothstep(0.9993, 0.9997, sd) * 6.0;
          // stars
          if (uNight > 0.01 && h > 0.0) {
            vec3 sp = d * 380.0;
            vec3 cell = floor(sp);
            float r = hash(cell);
            if (r > 0.985) {
              vec3 c = cell + 0.5 + (vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1)) - 0.5) * 0.6;
              float dd = length(sp - c);
              float tw = 0.6 + 0.4 * sin(uTime * (2.0 + r * 30.0) + r * 100.0);
              col += vec3(0.9, 0.95, 1.0) * smoothstep(0.35, 0.0, dd) * uNight * tw * (r - 0.985) * 90.0 * smoothstep(0.0, 0.2, h);
            }
            // faint milky band
            float band = exp(-pow(dot(d, normalize(vec3(0.3, 0.2, 1.0))) * 3.5, 2.0));
            col += vec3(0.12, 0.13, 0.2) * band * uNight * 0.5 * smoothstep(0.0, 0.3, h);
          }
          // moon
          float md = dot(d, uMoonDir);
          float moon = smoothstep(0.99955, 0.9998, md);
          col = mix(col, vec3(0.85, 0.88, 0.95), moon * uNight);
          col += vec3(0.25, 0.3, 0.45) * pow(max(md, 0.0), 200.0) * uNight * 0.6;
          // clouds on a virtual plane
          if (h > 0.0) {
            vec2 uv = d.xz / (h + 0.08) * 0.22 + vec2(uTime * 0.0035, uTime * 0.0012);
            float n = texture2D(uCloudTex, uv).r * 0.7 + texture2D(uCloudTex, uv * 3.1 + 0.37).g * 0.3;
            float cov = smoothstep(1.0 - uCover - 0.18, 1.0 - uCover + 0.22, n);
            float dens = smoothstep(0.0, 0.25, h);
            vec3 lit = mix(uHorizon * 1.05 + vec3(0.06), uSunColor * 0.9 + uHorizon * 0.35, 0.5 * (1.0 - uNight));
            lit = mix(lit, vec3(0.06, 0.07, 0.1), uNight * 0.85);
            float shade = 0.75 + 0.25 * (texture2D(uCloudTex, uv + uSunDir.xz * 0.02).r - n + 0.5);
            lit *= shade;
            lit += uSunColor * pow(sd, 12.0) * 0.5 * (1.0 - uNight);
            col = mix(col, lit, cov * dens * 0.92);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -1;
    scene.add(this.dome);

    // lights
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.shadowRange = 85;
    const sc = this.sun.shadow.camera;
    sc.left = -this.shadowRange; sc.right = this.shadowRange; sc.top = this.shadowRange; sc.bottom = -this.shadowRange;
    sc.near = 1; sc.far = 900;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd0ff, 0x4a4030, 0.9);
    scene.add(this.hemi);
    // image-based lighting: a small sky-only scene rendered into a PMREM environment map
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uZenith: this.uniforms.uZenith, uHorizon: this.uniforms.uHorizon, uSunColor: this.uniforms.uSunColor, uSunDir: this.uniforms.uSunDir, uGround: { value: new THREE.Color(0x3a3428) } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uZenith, uHorizon, uSunColor, uSunDir, uGround; varying vec3 vD;
        void main() { vec3 d = normalize(vD); float h = d.y;
          vec3 c = h > 0.0 ? mix(uHorizon, uZenith, pow(h, 0.6)) : mix(uHorizon * 0.6, uGround, smoothstep(0.0, -0.3, h));
          c += uSunColor * pow(max(dot(d, uSunDir), 0.0), 12.0) * 0.6;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.envMat));
    this.envTimer = 0;
    this.envRT = null;
    this.fog = new THREE.Fog(0xb0c8e0, 250, 4200);
    scene.fog = this.fog;
    this.fogFar = 4200;
  }

  setShadowQuality(q) {
    this.sun.castShadow = q > 0;
    const size = q >= 2 ? 4096 : 2048;
    if (this.sun.shadow.map && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    this.sun.shadow.mapSize.set(size, size);
  }

  get isNight() { return this.uniforms.uNight.value > 0.6; }

  clockString() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60);
    const ampm = h < 12 ? 'AM' : 'PM';
    const hh = ((h + 11) % 12) + 1;
    return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  timeOfDayName() {
    const h = this.hour;
    if (h < 5) return 'Night';
    if (h < 7) return 'Dawn';
    if (h < 11) return 'Morning';
    if (h < 14) return 'Midday';
    if (h < 17.5) return 'Afternoon';
    if (h < 19.5) return 'Dusk';
    if (h < 22) return 'Evening';
    return 'Night';
  }

  update(dt, playerPos, camera) {
    this.time += dt;
    this.hour = (this.hour + dt * (24 / (this.dayLengthMinutes * 60))) % 24;
    const th = ((this.hour - 6) / 12) * Math.PI; // 0 at 6am, PI at 6pm
    const tilt = 0.55;
    this.sunDir.set(Math.cos(th), Math.sin(th) * Math.cos(tilt), Math.sin(th) * Math.sin(tilt)).normalize();
    const elev = this.sunDir.y;
    const pal = samplePalette(elev);
    const night = 1 - smoothstep(-0.18, 0.02, elev);
    const u = this.uniforms;
    u.uSunDir.value.copy(this.sunDir);
    const moonDir = u.uMoonDir.value.set(-this.sunDir.x, -this.sunDir.y * 0.9 + 0.15, -this.sunDir.z + 0.2).normalize();
    u.uZenith.value.copy(pal.zen);
    u.uHorizon.value.copy(pal.hor);
    u.uSunColor.value.copy(pal.sun);
    u.uNight.value = night;
    u.uTime.value = this.time;
    u.uCover.value = this.weather;

    // the sun casts by day; the moon by night
    const useMoon = elev < -0.03;
    this.lightDir.copy(useMoon ? moonDir : this.sunDir);
    if (this.lightDir.y < 0.08) this.lightDir.y = 0.08;
    this.lightDir.normalize();
    const sunI = smoothstep(-0.03, 0.12, elev) * 3.1;
    const moonI = night * 0.38;
    if (useMoon) {
      this.sun.color.setRGB(0.55, 0.65, 0.95);
      this.sun.intensity = moonI;
    } else {
      this.sun.color.copy(pal.sun);
      this.sun.intensity = sunI;
    }
    this.hemi.color.copy(pal.hemiSky);
    this.hemi.groundColor.copy(pal.hemiGnd);
    this.hemi.intensity = lerp(0.45, 0.25, night);
    // refresh the environment lighting now and then
    this.envTimer -= dt;
    if (this.envTimer <= 0 && !this.inside) {
      this.envTimer = 3;
      this.envMat.uniforms.uGround.value.copy(pal.hemiGnd);
      const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 50);
      if (this.envRT) this.envRT.dispose();
      this.envRT = rt;
      this.scene.environment = rt.texture;
      this.scene.environmentIntensity = lerp(0.75, 0.35, night);
    }
    if (this.inside) this.scene.environmentIntensity = 0.03;

    // fog matches the horizon
    const fogCol = pal.hor.clone().lerp(pal.zen, 0.15);
    if (this.inside) {
      this.fog.color.setRGB(0.0, 0.0, 0.0);
    } else {
      this.fog.color.copy(fogCol);
    }
    this.fogColor = fogCol;

    // follow the player with the shadow camera, snapped to texels to avoid shimmer
    const R = this.shadowRange;
    const texel = (2 * R) / this.sun.shadow.mapSize.x;
    const sx = Math.round(playerPos.x / texel) * texel, sz = Math.round(playerPos.z / texel) * texel;
    this.sun.target.position.set(sx, playerPos.y, sz);
    this.sun.position.set(sx + this.lightDir.x * 400, playerPos.y + this.lightDir.y * 400, sz + this.lightDir.z * 400);
    this.sun.target.updateMatrixWorld();
    this.dome.position.copy(camera.position);
  }
}
