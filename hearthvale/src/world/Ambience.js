// The small life of the valley: flocks of birds wheeling over the land by day, butterflies over the meadows in the
// sun, fireflies at dusk by the woods and water, smoke from the chimneys when the fires are lit (mornings,
// evenings, and any cold or wet day), and a tune drifting out of the tavern of an evening. All of it lives in a
// small bubble round you and costs next to nothing.
import * as THREE from 'three';

const TUNES = [
  [62, 66, 69, 66, 64, 62, 61, 62, 64, 66, 64, 62, 59, 61, 62, -1],
  [69, 67, 66, 64, 66, 67, 69, 71, 69, 66, 62, 64, 66, 64, 62, -1],
  [57, 62, 62, 64, 66, 64, 62, 61, 59, 61, 62, 66, 64, 62, 62, -1],
];

export class Ambience {
  constructor(game) {
    this.game = game;
    const S = game.scene;
    // birds: a little V of two flapping wings
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, -0.45, 0.05, -0.05, 0, 0, -0.12, 0, 0, 0.12, 0.45, 0.05, -0.05, 0, 0, -0.12], 3));
    wing.computeVertexNormals();
    this.birdMat = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide, fog: true });
    this.flocks = [];
    for (let f = 0; f < 3; f++) {
      const n = 5 + f * 2;
      const mesh = new THREE.InstancedMesh(wing, this.birdMat, n);
      mesh.frustumCulled = false;
      S.add(mesh);
      this.flocks.push({ mesh, n, cx: 0, cz: 0, r: 30 + f * 18, h: 28 + f * 9, sp: 0.18 + f * 0.05, ph: f * 2.1, off: Array.from({ length: n }, (_, i) => [(i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.6, -Math.ceil(i / 2) * 1.4, Math.random() * 6]) });
    }
    // butterflies: tiny bright quads
    const bq = new THREE.PlaneGeometry(0.16, 0.12);
    this.butterflies = new THREE.InstancedMesh(bq, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: true }), 24);
    this.butterflies.frustumCulled = false;
    const cols = [0xf2d24a, 0xf0f0f0, 0xe89a3a, 0x9ac8f0, 0xe8a0c8];
    for (let i = 0; i < 24; i++) this.butterflies.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    this.bf = Array.from({ length: 24 }, () => ({ x: 0, y: 0, z: 0, ph: Math.random() * 9, home: null }));
    S.add(this.butterflies);
    // fireflies
    const fq = new THREE.SphereGeometry(0.045, 5, 4);
    this.flies = new THREE.InstancedMesh(fq, new THREE.MeshBasicMaterial({ color: 0xd8ff7a, transparent: true, opacity: 0.9, fog: false, depthWrite: false }), 50);
    this.flies.frustumCulled = false;
    this.ff = Array.from({ length: 50 }, () => ({ x: 0, y: 0, z: 0, ph: Math.random() * 20, home: null }));
    S.add(this.flies);
    // chimney smoke: soft grey puffs
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.smokeMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: 0xb8b8b8, transparent: true, depthWrite: false, opacity: 0.5 });
    this.puffs = Array.from({ length: 70 }, () => { const s = new THREE.Sprite(this.smokeMat.clone()); s.visible = false; S.add(s); return { s, t: 0, life: 0, vx: 0, vz: 0, x: 0, y: 0, z: 0 }; });
    this.chimneys = [];
    this.scanT = 0; this.puffT = 0; this.noteT = 0; this.noteI = 0; this.tune = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.sc = new THREE.Vector3(1, 1, 1);
  }

  update(dt) {
    const g = this.game, c = g.camera.position, t = g.time, sky = g.sky, W = g.weather;
    const out = !g.underground;
    const day = 1 - sky.night, wet = W ? W.rain : 0, fog = W ? W.fog : 0;
    // ----- birds, by day in fair weather
    const birds = out && day > 0.5 && wet < 0.4;
    for (const F of this.flocks) {
      F.mesh.visible = birds;
      if (!birds) continue;
      if (Math.hypot(F.cx - c.x, F.cz - c.z) > 260) { F.cx = c.x + (Math.random() - 0.5) * 200; F.cz = c.z + (Math.random() - 0.5) * 200; }
      F.cx += Math.sin(t * 0.05 + F.ph) * dt * 4; F.cz += Math.cos(t * 0.04 + F.ph) * dt * 4;
      const a = t * F.sp + F.ph, hx = Math.cos(a), hz = Math.sin(a);
      const gy = g.world.height(F.cx, F.cz);
      for (let i = 0; i < F.n; i++) {
        const o = F.off[i];
        const bx = F.cx + hx * F.r + (-hz * o[0] + hx * o[1]), bz = F.cz + hz * F.r + (hx * o[0] + hz * o[1]);
        const flap = 0.4 + Math.abs(Math.sin(t * 9 + o[2])) * 1.1;
        this.q.setFromEuler(new THREE.Euler(0, Math.atan2(-hz, hx), 0)); // facing the way the flock wheels
        this.sc.set(1.4, flap, 1.4);
        this.m.compose(this.v.set(bx, Math.max(gy, 0) + F.h + Math.sin(t * 0.7 + o[2]) * 1.2, bz), this.q, this.sc);
        F.mesh.setMatrixAt(i, this.m);
      }
      F.mesh.instanceMatrix.needsUpdate = true;
    }
    // ----- butterflies over open grass in the sun
    const sunny = out && day > 0.7 && wet < 0.1 && fog < 0.3 && (!W || W.cloud < 0.7) && sky.inside < 0.3;
    this.butterflies.visible = sunny;
    if (sunny) {
      for (let i = 0; i < this.bf.length; i++) {
        const b = this.bf[i];
        if (!b.home || Math.hypot(b.home.x - c.x, b.home.z - c.z) > 40) {
          const a = Math.random() * 6.28, r = 6 + Math.random() * 26;
          const hx = c.x + Math.cos(a) * r, hz = c.z + Math.sin(a) * r, hy = g.world.height(hx, hz);
          b.home = { x: hx, z: hz, y: hy, ok: hy > 1 && g.world.forestMask(hx, hz) < 0.45 && !g.world.townAt(hx, hz, 0) };
        }
        b.ph += dt;
        const s = b.home.ok ? 1 : 0.0001;
        b.x = b.home.x + Math.sin(b.ph * 0.7 + i) * 1.8; b.z = b.home.z + Math.cos(b.ph * 0.53 + i * 2) * 1.8;
        b.y = b.home.y + 0.5 + Math.abs(Math.sin(b.ph * 1.3 + i)) * 0.9;
        const flap = Math.abs(Math.sin(b.ph * 18)) * 0.9 + 0.1;
        this.q.setFromEuler(new THREE.Euler(Math.PI / 2 - 0.2, 0, b.ph * 0.6 + i));
        this.sc.set(s * flap, s, s);
        this.m.compose(this.v.set(b.x, b.y, b.z), this.q, this.sc);
        this.butterflies.setMatrixAt(i, this.m);
      }
      this.butterflies.instanceMatrix.needsUpdate = true;
    }
    // ----- fireflies at dusk and night, near the woods and water, when it's dry
    const night = out && sky.night > 0.45 && wet < 0.15 && sky.inside < 0.3;
    this.flies.visible = night;
    if (night) {
      for (let i = 0; i < this.ff.length; i++) {
        const f = this.ff[i];
        if (!f.home || Math.hypot(f.home.x - c.x, f.home.z - c.z) > 35) {
          const a = Math.random() * 6.28, r = 4 + Math.random() * 25;
          const hx = c.x + Math.cos(a) * r, hz = c.z + Math.sin(a) * r, hy = g.world.height(hx, hz);
          f.home = { x: hx, z: hz, y: hy, ok: hy > 0.5 && (g.world.forestMask(hx, hz) > 0.25 || hy < 6) };
        }
        f.ph += dt;
        const glow = Math.max(0, Math.sin(f.ph * 1.7 + i * 3)) ** 3;
        const s = f.home.ok ? 0.4 + glow : 0.0001;
        this.sc.set(s, s, s);
        this.m.compose(this.v.set(f.home.x + Math.sin(f.ph * 0.31 + i) * 2.5, f.home.y + 0.6 + Math.sin(f.ph * 0.5 + i) * 0.5, f.home.z + Math.cos(f.ph * 0.27 + i * 2) * 2.5), this.q.identity(), this.sc);
        this.flies.setMatrixAt(i, this.m);
      }
      this.flies.instanceMatrix.needsUpdate = true;
    }
    // ----- chimney smoke
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 2;
      this.chimneys = [];
      if (out) for (const info of g.towns.byTown.values()) {
        if (Math.hypot(info.town.x - c.x, info.town.z - c.z) > 400) continue;
        for (const h of info.houses) {
          if (!h.H || h.forSale) continue;
          const d = Math.hypot(h.center.x - c.x, h.center.z - c.z);
          if (d > 180) continue;
          const top = h.H(h.w * 3 * 0.25, 4.4);
          this.chimneys.push({ x: top.x, z: top.z, y: h.y + h.floors * 3 + 2.6, d, smithy: h.kind === 'smithy' || h.kind === 'bakery' || h.kind === 'tavern' });
        }
      }
      this.chimneys.sort((a, b) => a.d - b.d);
      this.chimneys = this.chimneys.slice(0, 14);
    }
    const hr = sky.hour, cold = (W && (W.rain > 0.3 || W.fog > 0.4)) || sky.night > 0.6;
    const lit = (ch) => ch.smithy ? hr > 5 && hr < 21 : (hr > 5.5 && hr < 9.5) || (hr > 17 && hr < 22.5) || cold;
    this.puffT -= dt;
    if (this.puffT <= 0 && this.chimneys.length) {
      this.puffT = 0.12;
      for (const ch of this.chimneys) {
        if (!lit(ch) || Math.random() > 0.35) continue;
        const p = this.puffs.find((q) => q.life <= 0);
        if (!p) break;
        p.life = p.t = 5 + Math.random() * 3;
        p.x = ch.x + (Math.random() - 0.5) * 0.3; p.y = ch.y; p.z = ch.z + (Math.random() - 0.5) * 0.3;
        const wv = (W ? W.wind : 0.3) * 0.8;
        p.vx = wv + (Math.random() - 0.5) * 0.15; p.vz = wv * 0.4 + (Math.random() - 0.5) * 0.15;
        p.s.visible = true;
      }
    }
    const shade = 0.45 + day * 0.3;
    for (const p of this.puffs) {
      if (p.life <= 0) { if (p.s.visible) p.s.visible = false; continue; }
      p.life -= dt;
      const k = 1 - p.life / p.t;
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += (0.9 - k * 0.4) * dt;
      p.s.position.set(p.x, p.y, p.z);
      p.s.scale.setScalar(0.5 + k * 2.6);
      p.s.material.opacity = 0.62 * (1 - k) * Math.min(1, k * 5);
      p.s.material.color.setScalar(shade);
    }
    // ----- a tune from the tavern of an evening
    if (out && (hr > 18 || hr < 1) && g.audio.ctx && g.audio.volumes.music > 0) {
      let best = null, bd = 30;
      for (const info of g.towns.byTown.values()) for (const h of info.houses) {
        if (h.kind !== 'tavern' && h.kind !== 'waystation') continue;
        const d = Math.hypot(h.center.x - c.x, h.center.z - c.z);
        if (d < bd) { bd = d; best = h; }
      }
      if (best) {
        this.noteT -= dt;
        if (this.noteT <= 0) {
          const tune = TUNES[this.tune % TUNES.length], n = tune[this.noteI % tune.length];
          this.noteI++;
          if (this.noteI % tune.length === 0) this.tune++;
          const vol = 0.2 * (1 - bd / 30) * (sky.inside > 0.5 ? 1.3 : 0.6);
          if (n > 0) { g.audio.pluck(n, vol); if (this.noteI % 4 === 1) g.audio.pluck(n - 12, vol * 0.5); }
          this.noteT = n > 0 ? 0.26 : 1.2;
        }
      }
    }
  }
}
