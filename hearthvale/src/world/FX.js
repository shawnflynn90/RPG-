// Little effects that make a blow land: a spray of sparks or blood where it hits, and the damage floating up off
// the target (gold for a critical).
import * as THREE from 'three';

export class FX {
  constructor(game) {
    this.game = game;
    const S = game.scene;
    // sparks: tiny instanced boxes with their own velocities
    this.N = 90;
    this.sp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.N);
    this.sp.frustumCulled = false;
    this.sp.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3);
    S.add(this.sp);
    this.parts = Array.from({ length: this.N }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
    this.next = 0;
    // numbers: a few sprites with their own little canvases
    this.nums = Array.from({ length: 10 }, () => {
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
      const tex = new THREE.CanvasTexture(cv);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
      s.scale.set(0.9, 0.45, 1); s.visible = false; s.renderOrder = 10; S.add(s);
      return { s, cv, tex, life: 0, y: 0 };
    });
    this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    this.hide();
  }

  hide() { for (let i = 0; i < this.N; i++) { this.m.makeScale(0, 0, 0); this.sp.setMatrixAt(i, this.m); } this.sp.instanceMatrix.needsUpdate = true; }

  burst(x, y, z, color = 0xffd27a, n = 10, speed = 3) {
    this.c.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % this.N;
      const p = this.parts[i];
      p.life = 0.35 + Math.random() * 0.35; p.x = x; p.y = y; p.z = z;
      const a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u);
      p.vx = Math.cos(a) * r * speed; p.vy = Math.abs(u) * speed + 1; p.vz = Math.sin(a) * r * speed;
      this.sp.setColorAt(i, this.c);
    }
    this.sp.instanceColor.needsUpdate = true;
  }

  number(x, y, z, text, color = '#ffffff') {
    const N = this.nums.reduce((a, b) => (a.life < b.life ? a : b));
    const g = N.cv.getContext('2d');
    g.clearRect(0, 0, 128, 64);
    g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = 'rgba(30,18,8,0.85)'; g.strokeText(text, 64, 34);
    g.fillStyle = color; g.fillText(text, 64, 34);
    N.tex.needsUpdate = true;
    N.life = 1; N.y = y; N.x = x + (Math.random() - 0.5) * 0.3; N.z = z;
    N.s.visible = true;
  }

  // a blow landing on something (or someone)
  hit(target, dmg, crit) {
    if (!target || !(dmg > 0)) return;
    const y = (target.y ?? 0) + (target.def ? 0.7 : 1.3);
    const blood = !target.undead && target.job !== 'skeleton' && target.bodyKind !== 'bone';
    this.burst(target.x, y, target.z, crit ? 0xffe066 : blood ? 0x9a1a14 : 0xd8d2c0, crit ? 16 : 9, crit ? 4 : 3);
    this.number(target.x, y + 0.5, target.z, `${Math.round(dmg)}${crit ? '!' : ''}`, crit ? '#ffd23a' : '#ffffff');
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.N; i++) {
      const p = this.parts[i];
      if (p.life <= 0) continue;
      any = true;
      p.life -= dt; p.vy -= 12 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.life > 0 ? Math.min(1, p.life * 4) : 0;
      this.m.makeScale(s, s, s).setPosition(p.x, p.y, p.z);
      this.sp.setMatrixAt(i, this.m);
    }
    if (any || this.was) this.sp.instanceMatrix.needsUpdate = true;
    this.was = any;
    for (const N of this.nums) {
      if (N.life <= 0) { if (N.s.visible) N.s.visible = false; continue; }
      N.life -= dt * 0.9;
      N.y += dt * 0.9;
      N.s.position.set(N.x, N.y, N.z);
      N.s.material.opacity = Math.min(1, N.life * 2.5);
    }
  }
}
