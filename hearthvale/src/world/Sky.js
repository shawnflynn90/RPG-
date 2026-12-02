// Sky dome, sun and moon light, fog and the clock. One in-game hour lasts one real minute by default.
import * as THREE from 'three';
import { clamp } from '../core/math.js';

const C = (h) => new THREE.Color(h);
const KEYS = [
  { e: -1.0, zen: C(0x03050d), hor: C(0x0b1424), hemi: C(0x263a66), gnd: C(0x07080b), sun: C(0x000000), amb: 0.35 },
  { e: -0.12, zen: C(0x0a1430), hor: C(0x1d2a48), hemi: C(0x34487a), gnd: C(0x0a0b10), sun: C(0x000000), amb: 0.45 },
  { e: 0.0, zen: C(0x2a3f78), hor: C(0xe0905a), hemi: C(0x8a8ab0), gnd: C(0x2a2018), sun: C(0xff8040), amb: 0.6 },
  { e: 0.18, zen: C(0x4a82cc), hor: C(0xcfe0ee), hemi: C(0xc0d4f0), gnd: C(0x51462f), sun: C(0xfff0d8), amb: 0.75 },
  { e: 1.0, zen: C(0x3a78cc), hor: C(0xc4dcf0), hemi: C(0xcfe2ff), gnd: C(0x5a4f36), sun: C(0xfffbf2), amb: 0.8 },
];
function pal(e) {
  let i = 0;
  while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp((e - a.e) / (b.e - a.e), 0, 1);
  const o = {};
  for (const k of ['zen', 'hor', 'hemi', 'gnd', 'sun']) o[k] = a[k].clone().lerp(b[k], t);
  o.amb = a.amb + (b.amb - a.amb) * t;
  return o;
}

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.hour = 7.5;
    this.day = 0;
    this.minutesPerDay = 24;
    this.inside = 0;
    this.sunDir = new THREE.Vector3();
    this.uniforms = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uNight: { value: 0 }, uCloud: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uZen, uHor, uSun; uniform float uNight, uCloud; varying vec3 vDir;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
        void main(){
          vec3 d = normalize(vDir);
          float t = pow(clamp(d.y, 0.0, 1.0), 0.45);
          vec3 c = mix(uHor, uZen, t);
          if (d.y < 0.0) c = mix(uHor, uHor*0.7, clamp(-d.y*4.0,0.0,1.0));
          float sd = max(dot(d, uSun), 0.0);
          c += vec3(1.0,0.85,0.6) * pow(sd, 400.0) * 3.0 * step(-0.05, uSun.y) * (1.0 - uCloud);
          c += vec3(1.0,0.7,0.4) * pow(sd, 8.0) * 0.25 * clamp(1.0 - uSun.y*2.0, 0.0, 1.0) * step(-0.1, uSun.y);
          // moon opposite the sun
          float md = max(dot(d, -uSun), 0.0);
          c += vec3(0.8,0.85,1.0) * smoothstep(0.9993, 0.9996, md) * uNight * (1.0 - uCloud);
          // cloud cover: soft drifting banks across the upper sky
          float cl = uCloud * smoothstep(-0.05, 0.25, d.y) * (0.75 + 0.25 * sin(d.x * 9.0 + d.z * 7.0) * sin(d.z * 5.0 - d.x * 3.0));
          c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * 0.92 + 0.04, clamp(cl, 0.0, 0.85));
          // stars
          vec3 q = floor(d * 300.0);
          float s = step(0.9975, h(q)) * uNight * clamp(d.y*3.0,0.0,1.0) * (1.0 - uCloud);
          c += vec3(s);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 12), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -1;
    scene.add(this.dome);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    scene.add(this.hemi);
    // warm fill light indoors and at night so rooms are never pitch black
    this.fill = new THREE.AmbientLight(0xffc890, 0);
    scene.add(this.fill);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.shadow.mapSize.set(1024, 1024);
    const cam = this.sun.shadow.camera;
    cam.left = -45; cam.right = 45; cam.top = 45; cam.bottom = -45; cam.near = 1; cam.far = 400;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun); scene.add(this.sun.target);
    scene.fog = new THREE.Fog(0xcfe0ee, 250, 1500);
  }

  get night() { return clamp(-this.sunDir.y * 5 + 0.3, 0, 1); }

  timeString() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  // advance the clock; returns true when a new day begins
  tick(dt) {
    this.hour += dt * 24 / (this.minutesPerDay * 60);
    if (this.hour >= 24) { this.hour -= 24; this.day++; return true; }
    return false;
  }

  update(camPos, fogFar) {
    const a = (this.hour - 6) / 24 * Math.PI * 2;
    this.sunDir.set(Math.cos(a) * 0.8, Math.sin(a), 0.45).normalize();
    const p = pal(this.sunDir.y);
    // weather: a grey sky, dimmer sun, lightning
    const W = this.weather, cl = W ? W.cloud : 0, fl = W ? W.flash : 0, fg = W ? W.fog : 0;
    if (cl > 0.01) {
      const grey = (c, k) => { const l = c.r * 0.3 + c.g * 0.5 + c.b * 0.2; return new THREE.Color(l * k, l * k, l * k * 1.05); };
      p.zen.lerp(grey(p.zen, 0.78), cl * 0.85);
      p.hor.lerp(grey(p.hor, 0.88), cl * 0.75);
      p.hemi.lerp(grey(p.hemi, 0.9), cl * 0.6);
      p.sun.lerp(grey(p.sun, 0.8), cl * 0.7);
    }
    if (fl > 0) { p.zen.lerp(new THREE.Color(0xdfe6ff), fl * 0.6); p.hor.lerp(new THREE.Color(0xeef2ff), fl * 0.5); }
    this.uniforms.uCloud.value = cl;
    this.uniforms.uZen.value.copy(p.zen);
    this.uniforms.uHor.value.copy(p.hor);
    this.uniforms.uSun.value.copy(this.sunDir);
    this.uniforms.uNight.value = this.night;
    this.dome.position.copy(camPos);
    this.hemi.color.copy(p.hemi);
    this.hemi.groundColor.copy(p.gnd);
    const day = clamp(this.sunDir.y * 4 + 0.15, 0, 1);
    this.hemi.intensity = (0.55 + p.amb * 0.9) * (1 - this.inside * 0.25) * (1 - cl * 0.18) + fl * 1.6;
    this.fill.intensity = this.inside * (0.35 + this.night * 0.45) + this.night * 0.12;
    const lit = this.sunDir.y > -0.05;
    const dir = lit ? this.sunDir : this.sunDir.clone().negate();
    this.sun.color.copy(lit ? p.sun : new THREE.Color(0x7088c0));
    this.sun.intensity = (lit ? 2.6 * day * (1 - this.inside * 0.85) : 0.35 * (1 - this.inside * 0.85)) * (1 - cl * 0.72);
    // shadow box follows the player, snapped to texels to avoid shimmer
    const snap = 90 / 1024;
    const tx = Math.round(camPos.x / snap) * snap, tz = Math.round(camPos.z / snap) * snap;
    this.sun.target.position.set(tx, camPos.y, tz);
    this.sun.position.set(tx + dir.x * 200, camPos.y + dir.y * 200, tz + dir.z * 200);
    this.scene.fog.color.copy(p.hor).lerp(new THREE.Color(0x101418), this.inside * 0.7);
    this.scene.fog.far = fogFar * (1 - fg * 0.82) * (1 - cl * 0.15);
    this.scene.fog.near = this.scene.fog.far * (0.18 - fg * 0.15);
    if (this.under) {
      // underground: no sun, no sky, dark air; the light comes from torches
      this.hemi.color.setRGB(0.55, 0.5, 0.45); this.hemi.groundColor.setRGB(0.12, 0.1, 0.08);
      this.hemi.intensity = 0.32;
      this.sun.intensity = 0; this.fill.intensity = 0.05;
      this.scene.fog.color.setRGB(0.02, 0.02, 0.025);
      this.scene.fog.near = 6; this.scene.fog.far = 46;
      this.dome.visible = false;
    } else this.dome.visible = true;
  }
}
