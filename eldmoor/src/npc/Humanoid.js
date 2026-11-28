// Instanced, GPU-animated humanoids. One procedural body (two variants: tunic & trousers, or a long dress),
// posed in the vertex shader from per-instance animation data, coloured per instance (skin, clothes, hair...).
// Hundreds of people render in two draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// body parts (pivot hierarchy is in the shader)
export const PART = { torso: 0, head: 1, upperL: 2, upperR: 3, thighL: 4, thighR: 5, shinL: 6, shinR: 7, foreL: 8, foreR: 9, item: 10, beard: 11 };
// colour slots
const SLOT = { skin: 0, tunic: 1, pants: 2, boots: 3, hair: 4, accent: 5, item: 6, eye: 7 };

export const ANIM = { idle: 0, walk: 1, run: 2, attack: 3, sit: 4, sleep: 5, dead: 6, work: 7, talk: 8, cower: 9 };

function piece(geo, part, slot, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count;
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('aSlot', new THREE.BufferAttribute(new Float32Array(n).fill(slot), 1));
  return g;
}

function bodyGeometry(dress) {
  const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
  const sph = (r, ws = 12, hs = 9) => new THREE.SphereGeometry(r, ws, hs);
  const P = [];
  // torso: chest and belly
  P.push(piece(cyl(0.175, 0.15, 0.36, 12), PART.torso, SLOT.tunic, 0, 1.27, 0, 1, 1, 0.68));
  P.push(piece(cyl(0.15, 0.16, 0.22, 12), PART.torso, SLOT.tunic, 0, 1.0, 0, 1, 1, 0.7));
  P.push(piece(sph(0.17, 12, 6), PART.torso, SLOT.tunic, 0, 1.43, 0, 1.05, 0.45, 0.7)); // shoulders
  P.push(piece(cyl(0.162, 0.162, 0.06, 12), PART.torso, SLOT.accent, 0, 0.9, 0, 1, 1, 0.72)); // belt
  if (dress) P.push(piece(cyl(0.165, 0.31, 0.82, 14), PART.torso, SLOT.tunic, 0, 0.47, 0, 1, 1, 0.85)); // long dress
  else P.push(piece(cyl(0.165, 0.235, 0.32, 14), PART.torso, SLOT.tunic, 0, 0.72, 0, 1, 1, 0.82)); // tunic skirt
  // neck and head
  P.push(piece(cyl(0.05, 0.06, 0.1, 8), PART.head, SLOT.skin, 0, 1.52, 0));
  P.push(piece(sph(0.112, 14, 11), PART.head, SLOT.skin, 0, 1.64, 0.01, 0.9, 1.08, 1));
  P.push(piece(new THREE.SphereGeometry(0.122, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), PART.head, SLOT.hair, 0, 1.655, -0.012, 0.95, 1.05, 1.03, -0.25));
  if (dress) P.push(piece(sph(0.1, 10, 8), PART.head, SLOT.hair, 0, 1.55, -0.07, 1.0, 1.5, 0.6)); // long hair at the back
  P.push(piece(new THREE.BoxGeometry(0.03, 0.045, 0.04), PART.head, SLOT.skin, 0, 1.635, 0.112)); // nose
  for (const s of [-1, 1]) P.push(piece(sph(0.014, 6, 5), PART.head, SLOT.eye, s * 0.04, 1.665, 0.098));
  P.push(piece(sph(0.07, 8, 6), PART.beard, SLOT.hair, 0, 1.565, 0.075, 1.1, 1.0, 0.65)); // beard
  // arms: upper arm, forearm, hand
  for (const [s, up, fo] of [[-1, PART.upperL, PART.foreL], [1, PART.upperR, PART.foreR]]) {
    P.push(piece(cyl(0.055, 0.048, 0.3, 8), up, SLOT.tunic, s * 0.215, 1.29, 0));
    P.push(piece(cyl(0.046, 0.038, 0.28, 8), fo, SLOT.skin, s * 0.225, 1.0, 0));
    P.push(piece(cyl(0.05, 0.05, 0.08, 8), fo, SLOT.tunic, s * 0.225, 1.1, 0)); // cuff
    P.push(piece(sph(0.048, 8, 6), fo, SLOT.skin, s * 0.225, 0.83, 0.01, 0.8, 1.15, 1));
  }
  // legs: thigh, shin, boot
  for (const [s, th, sh] of [[-1, PART.thighL, PART.shinL], [1, PART.thighR, PART.shinR]]) {
    P.push(piece(cyl(0.085, 0.068, 0.45, 9), th, SLOT.pants, s * 0.1, 0.7, 0));
    P.push(piece(cyl(0.066, 0.05, 0.42, 9), sh, SLOT.pants, s * 0.1, 0.27, 0));
    P.push(piece(cyl(0.06, 0.062, 0.14, 9), sh, SLOT.boots, s * 0.1, 0.1, 0));
    P.push(piece(new THREE.BoxGeometry(0.1, 0.07, 0.22), sh, SLOT.boots, s * 0.1, 0.035, 0.045));
  }
  // held item: a blade or tool in the right hand, pointing forward
  P.push(piece(new THREE.BoxGeometry(0.045, 0.012, 0.72), PART.item, SLOT.item, 0.225, 0.82, 0.42));
  P.push(piece(new THREE.BoxGeometry(0.16, 0.03, 0.03), PART.item, SLOT.accent, 0.225, 0.82, 0.06));
  P.push(piece(cyl(0.018, 0.018, 0.14, 6), PART.item, SLOT.accent, 0.225, 0.82, -0.02, 1, 1, 1, Math.PI / 2));
  const g = mergeGeometries(P, false);
  g.computeBoundingSphere();
  g.boundingSphere.radius = 2.5;
  return g;
}

const POSE_GLSL = /* glsl */`
attribute float aPart, aSlot;
attribute vec3 iSkin, iTunic, iPants, iHair;
attribute vec4 iAnim;   // type, phase, progress, flash
attribute vec4 iMisc;   // height scale, width scale, item (0/1), beard (0/1)
attribute vec4 iExtra;  // hunch, item colour (0 iron, 1 wood, 2 gold), lie side, 0
varying vec3 vSlotColor;
varying float vFlash;
vec3 rotX(vec3 v, vec3 piv, float a) { v -= piv; float c = cos(a), s = sin(a); return piv + vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 rotZ(vec3 v, vec3 piv, float a) { v -= piv; float c = cos(a), s = sin(a); return piv + vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }
vec3 rotY(vec3 v, vec3 piv, float a) { v -= piv; float c = cos(a), s = sin(a); return piv + vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
vec3 nX(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c); }
vec3 nZ(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); }
vec3 nY(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); }
void poseBody(inout vec3 p, inout vec3 n) {
  float type = iAnim.x, ph = iAnim.y, pr = iAnim.z;
  // joint angles: positive = forward swing
  float thL = 0.0, thR = 0.0, shL = 0.0, shR = 0.0, upL = 0.0, upR = 0.0, foL = 0.15, foR = 0.15, abL = 0.06, abR = 0.06;
  float lean = 0.0, twist = 0.0, nod = 0.0, drop = 0.0, lie = 0.0;
  if (type < 0.5) { // idle: breathing and a little sway
    float b = sin(ph * 1.3);
    upL = 0.04 * b; upR = -0.04 * b; nod = 0.03 * sin(ph * 0.7); lean = 0.02 * b;
  } else if (type < 1.5 || (type > 1.5 && type < 2.5)) { // walk / run
    bool run = type > 1.5;
    float s = sin(ph), c = cos(ph);
    float amp = run ? 0.75 : 0.45;
    thL = s * amp; thR = -s * amp;
    shL = -max(0.0, -c) * (run ? 1.3 : 0.7) - 0.05; shR = -max(0.0, c) * (run ? 1.3 : 0.7) - 0.05;
    upL = -s * (run ? 0.7 : 0.38); upR = s * (run ? 0.7 : 0.38);
    foL = run ? 1.3 : 0.25; foR = run ? 1.3 : 0.25;
    lean = run ? 0.22 : 0.04;
    drop = -abs(sin(ph)) * (run ? 0.05 : 0.025) + (run ? 0.03 : 0.0);
  } else if (type < 3.5) { // attack: wind up, then strike
    float w = smoothstep(0.0, 0.45, pr), st = smoothstep(0.45, 0.65, pr), back = smoothstep(0.75, 1.0, pr);
    upR = mix(mix(0.0, 2.6, w), 0.9, st); upR = mix(upR, 0.3, back);
    foR = mix(0.4, 0.1, st);
    abR = mix(0.4, 0.0, st);
    twist = mix(mix(0.0, -0.5, w), 0.45, st) * (1.0 - back);
    lean = 0.1 + st * 0.15 * (1.0 - back);
    thL = 0.25; thR = -0.15; shR = -0.2;
    upL = 0.4; foL = 0.9;
  } else if (type < 4.5) { // sitting
    thL = 1.5; thR = 1.5; shL = -1.45; shR = -1.45; drop = -0.43; upL = 0.5; upR = 0.5; foL = 0.9; foR = 0.9;
    nod = 0.05 * sin(ph * 0.5);
  } else if (type < 6.5) { // sleeping (5) or dead (6): lying down
    lie = 1.0;
    if (type > 5.5) { abL = 0.9; abR = 0.5; thL = 0.25; thR = -0.15; }
    else { thL = 0.12; thR = 0.15; shL = -0.25; shR = -0.2; upL = 0.2; foL = 0.6; }
  } else if (type < 7.5) { // working: hammering / chopping
    float h = 0.5 + 0.5 * sin(ph * 4.0);
    upR = 0.6 + h * 1.6; foR = 0.4 + (1.0 - h) * 0.6; upL = 0.6; foL = 0.8; lean = 0.2 + 0.1 * h; nod = 0.2;
  } else if (type < 8.5) { // talking: gestures
    upR = 0.5 + 0.25 * sin(ph * 2.1); foR = 1.0 + 0.3 * sin(ph * 3.0); upL = 0.15 + 0.1 * sin(ph * 1.7 + 1.0); foL = 0.5;
    abR = 0.15; nod = 0.06 * sin(ph * 2.3);
  } else { // cowering
    upL = 1.9; upR = 1.9; foL = 1.8; foR = 1.8; lean = 0.45; drop = -0.25; thL = 0.6; thR = 0.6; shL = -0.9; shR = -0.9; nod = 0.4;
  }
  lean += iExtra.x * 0.55; nod -= iExtra.x * 0.4;
  int part = int(aPart + 0.5);
  vec3 hipL = vec3(-0.1, 0.92, 0.0), hipR = vec3(0.1, 0.92, 0.0), kneeL = vec3(-0.1, 0.48, 0.0), kneeR = vec3(0.1, 0.48, 0.0);
  vec3 shoL = vec3(-0.215, 1.43, 0.0), shoR = vec3(0.215, 1.43, 0.0), elbL = vec3(-0.225, 1.14, 0.0), elbR = vec3(0.225, 1.14, 0.0);
  vec3 neck = vec3(0.0, 1.5, 0.0), spine = vec3(0.0, 0.92, 0.0);
  // legs
  if (part == 6) { p = rotX(p, kneeL, -shL); n = nX(n, -shL); }
  if (part == 7) { p = rotX(p, kneeR, -shR); n = nX(n, -shR); }
  if (part == 4 || part == 6) { p = rotX(p, hipL, -thL); n = nX(n, -thL); }
  if (part == 5 || part == 7) { p = rotX(p, hipR, -thR); n = nX(n, -thR); }
  // arms (forearm bends at the elbow, then the whole arm swings and lifts sideways)
  if (part == 8) { p = rotX(p, elbL, -foL); n = nX(n, -foL); }
  if (part == 9 || part == 10) { p = rotX(p, elbR, -foR); n = nX(n, -foR); }
  if (part == 2 || part == 8) { p = rotX(p, shoL, -upL); n = nX(n, -upL); p = rotZ(p, shoL, -abL); n = nZ(n, -abL); }
  if (part == 3 || part == 9 || part == 10) { p = rotX(p, shoR, -upR); n = nX(n, -upR); p = rotZ(p, shoR, abR); n = nZ(n, abR); }
  if (part == 1 || part == 11) { p = rotX(p, neck, nod); n = nX(n, nod); }
  // upper body leans and twists at the hips
  if (part == 0 || part == 1 || part == 2 || part == 3 || part == 8 || part == 9 || part == 10 || part == 11) {
    if (part != 0 || p.y > 0.85) { p = rotY(p, spine, twist); n = nY(n, twist); p = rotX(p, spine, lean); n = nX(n, lean); }
  }
  if (part == 10 && iMisc.z < 0.5) p = vec3(0.0, 1.0, 0.0);
  if (part == 11 && iMisc.w < 0.5) p = vec3(0.0, 1.6, 0.0);
  p.y += drop;
  if (lie > 0.5) { // lie on the back (or side) along +z
    float side = iExtra.z;
    p = rotX(p, vec3(0.0), -1.5708); n = nX(n, -1.5708);
    p = rotZ(p, vec3(0.0), side * 1.4); n = nZ(n, side * 1.4);
    p.y += 0.16;
  }
  p *= vec3(iMisc.y, iMisc.x, iMisc.y);
  // colour by slot
  int slot = int(aSlot + 0.5);
  vec3 itemCol = iExtra.y < 0.5 ? vec3(0.62, 0.64, 0.68) : (iExtra.y < 1.5 ? vec3(0.35, 0.24, 0.14) : vec3(0.85, 0.65, 0.25));
  vSlotColor = slot == 0 ? iSkin : slot == 1 ? iTunic : slot == 2 ? iPants : slot == 3 ? vec3(0.16, 0.1, 0.06) : slot == 4 ? iHair : slot == 5 ? vec3(0.22, 0.14, 0.08) : slot == 6 ? itemCol : vec3(0.04);
  vFlash = iAnim.w;
}
`;

function makeMaterial(depth) {
  const mat = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.0 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + POSE_GLSL);
    if (!depth) {
      sh.vertexShader = sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal);\nvec3 posedPos = position;\nposeBody(posedPos, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = posedPos;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSlotColor;\nvarying float vFlash;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vSlotColor, vec3(1.0, 0.15, 0.1), vFlash);');
    } else {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 posedPos = position; vec3 dn = vec3(0.0, 1.0, 0.0); poseBody(posedPos, dn);\nvec3 transformed = posedPos;');
    }
  };
  mat.customProgramCacheKey = () => (depth ? 'humanoid-depth' : 'humanoid');
  return mat;
}

const C = new THREE.Color();
function writeColor(arr, i, hex) { C.set(hex); arr[i * 3] = C.r; arr[i * 3 + 1] = C.g; arr[i * 3 + 2] = C.b; }

export class HumanoidRenderer {
  constructor(scene, capacity = 500) {
    this.scene = scene;
    this.mat = makeMaterial(false);
    this.depthMat = makeMaterial(true);
    this.sets = [this.makeSet(bodyGeometry(false), capacity), this.makeSet(bodyGeometry(true), capacity)];
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3(1, 1, 1);
    this.up = new THREE.Vector3(0, 1, 0);
  }

  makeSet(geo, cap) {
    const attrs = { iSkin: 3, iTunic: 3, iPants: 3, iHair: 3, iAnim: 4, iMisc: 4, iExtra: 4 }; // 15 vertex attributes in all (16 is the common limit)
    const buf = {};
    for (const [k, n] of Object.entries(attrs)) {
      buf[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n);
      buf[k].setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(k, buf[k]);
    }
    const mesh = new THREE.InstancedMesh(geo, this.mat, cap);
    mesh.customDepthMaterial = this.depthMat;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.scene.add(mesh);
    return { mesh, buf, cap, n: 0 };
  }

  begin() { for (const s of this.sets) s.n = 0; }

  // a: { x, y, z, yaw, female, look: {skin, tunic, pants, hair, accent}, anim, phase, prog, flash, h, w, item, itemKind, beard, hunch, side }
  push(a) {
    const set = this.sets[a.female ? 1 : 0];
    if (set.n >= set.cap) return;
    const i = set.n++;
    this.q.setFromAxisAngle(this.up, a.yaw);
    this.m4.compose(this.v.set(a.x, a.y, a.z), this.q, this.s);
    set.mesh.setMatrixAt(i, this.m4);
    const b = set.buf, L = a.look;
    writeColor(b.iSkin.array, i, L.skin); writeColor(b.iTunic.array, i, L.tunic); writeColor(b.iPants.array, i, L.pants);
    writeColor(b.iHair.array, i, L.hair);
    b.iAnim.array.set([a.anim, a.phase, a.prog || 0, a.flash || 0], i * 4);
    b.iMisc.array.set([a.h || 1, a.w || 1, a.item ? 1 : 0, a.beard ? 1 : 0], i * 4);
    b.iExtra.array.set([a.hunch || 0, a.itemKind || 0, a.side || 0, 0], i * 4);
  }

  end() {
    for (const s of this.sets) {
      s.mesh.count = s.n;
      s.mesh.instanceMatrix.needsUpdate = true;
      for (const k of Object.keys(s.buf)) s.buf[k].needsUpdate = true;
    }
  }

  setVisible(v) { for (const s of this.sets) s.mesh.visible = v; }
}
