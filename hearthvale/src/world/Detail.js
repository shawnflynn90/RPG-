// Small ground detail near the player: tufts of grass and wildflowers, so the meadows don't look bare.
// Purely decorative and rebuilt as you walk.
import * as THREE from 'three';
import { Geo } from '../core/Geo.js';
import { hash2 } from '../core/math.js';

const R = 55, S = 1.7;

export class Detail {
  constructor(game) {
    this.game = game;
    let g = new Geo(901);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26;
      g.tris([-0.04, 0, 0, 0.04, 0, 0, 0.01, 0.32 + (k % 2) * 0.12, 0.05], { ry: a, rx: 0, color: [0.42, 0.6, 0.24], vary: 0.18 });
      g.tris([0.04, 0, 0, -0.04, 0, 0, 0.01, 0.32 + (k % 2) * 0.12, 0.05], { ry: a, color: [0.38, 0.55, 0.22], vary: 0.18 });
    }
    this.tuft = new THREE.InstancedMesh(g.build(), game.mat, 6000);
    g = new Geo(902);
    g.cyl(0.006, 0.008, 0.3, 3, { y: 0.15, color: [0.35, 0.55, 0.2] });
    g.ico(0.05, { y: 0.31, sy: 0.6, color: [1, 1, 1], vary: 0.05 });
    this.flower = new THREE.InstancedMesh(g.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 1600);
    for (const m of [this.tuft, this.flower]) { m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); game.scene.add(m); }
    this.colors = [new THREE.Color(0.95, 0.85, 0.25), new THREE.Color(0.95, 0.95, 0.95), new THREE.Color(0.75, 0.45, 0.9), new THREE.Color(0.95, 0.35, 0.35), new THREE.Color(0.45, 0.6, 0.95)];
    this.center = null;
    this.m = new THREE.Matrix4();
  }

  update(cam) {
    if (this.game.settings.quality === 0) { this.tuft.count = this.flower.count = 0; return; }
    if (this.center && Math.hypot(cam.x - this.center.x, cam.z - this.center.z) < 10) return;
    this.center = { x: cam.x, z: cam.z };
    const w = this.game.world;
    let nt = 0, nf = 0;
    const i0 = Math.floor((cam.x - R) / S), i1 = Math.floor((cam.x + R) / S), j0 = Math.floor((cam.z - R) / S), j1 = Math.floor((cam.z + R) / S);
    const e = this.m.elements;
    const town = w.townAt(cam.x, cam.z, R + 10);
    const dense = this.game.settings.quality >= 2 ? 1 : 0.65;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const r1 = hash2(i, j, 31), r2 = hash2(i, j, 32), r3 = hash2(i, j, 33);
      if (r3 > dense) continue;
      const x = (i + r1) * S, z = (j + r2) * S;
      const dx = x - cam.x, dz = z - cam.z;
      if (dx * dx + dz * dz > R * R) continue;
      const h = w.height(x, z);
      if (h < 1.5 || h > 160) continue;
      if (town && (w.streetAt(town, x, z) || this.game.law.landAt(x, z)?.kind === 'house')) continue;
      const rd = w.roadInfo(x, z);
      if (rd && rd.d < 3.8) continue;
      if (this.game.farming.plotAt(x, z)) continue;
      const s = 0.7 + r3 * 0.8, rot = r1 * 6.28;
      const c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
      e[0] = c; e[1] = 0; e[2] = -sn; e[4] = 0; e[5] = s * (0.8 + r2 * 0.5); e[6] = 0; e[8] = sn; e[9] = 0; e[10] = c;
      e[12] = x; e[13] = h - 0.03; e[14] = z;
      const fl = hash2(i, j, 34);
      if (fl < 0.12 && nf < this.flower.instanceMatrix.count) {
        this.flower.setMatrixAt(nf, this.m);
        this.flower.setColorAt(nf, this.colors[Math.floor(hash2(i >> 3, j >> 3, 35) * 5)]);
        nf++;
      } else if (nt < this.tuft.instanceMatrix.count) this.tuft.setMatrixAt(nt++, this.m);
    }
    this.tuft.count = nt; this.flower.count = nf;
    this.tuft.instanceMatrix.needsUpdate = true; this.flower.instanceMatrix.needsUpdate = true;
    if (this.flower.instanceColor) this.flower.instanceColor.needsUpdate = true;
  }

  // grass flattens where you build or dig
  invalidate() { this.center = null; }
}
