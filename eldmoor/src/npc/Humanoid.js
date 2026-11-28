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

function lathe(profile, seg = 18) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}
function capsule(r, len, radial = 10) { return new THREE.CapsuleGeometry(r, len, 4, radial); }

function headGeometry() {
  const g = new THREE.SphereGeometry(0.112, 22, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.max(0, -y / 0.112);          // 0 at the middle, 1 at the chin
    x *= 0.9 * (1 - 0.28 * t * t);               // jaw narrows towards the chin
    z *= 1 - 0.12 * t;
    if (z > 0 && y < 0) z += 0.012 * t;          // chin forward
    if (z < 0) z *= 1.05;                        // back of the skull
    y *= 1.1;
    if (z > 0.05 && Math.abs(y + 0.005) < 0.03 && Math.abs(x) < 0.07) z -= 0.006; // eye sockets
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function bodyGeometry(dress) {
  const sph = (r, ws = 12, hs = 9) => new THREE.SphereGeometry(r, ws, hs);
  const P = [];
  // torso shaped on a lathe: hips, waist, chest, shoulders
  const torso = dress
    ? [[0.001, 0.84], [0.175, 0.86], [0.17, 0.95], [0.135, 1.04], [0.15, 1.16], [0.172, 1.27], [0.165, 1.37], [0.15, 1.44], [0.07, 1.5], [0.001, 1.505]]
    : [[0.001, 0.84], [0.165, 0.86], [0.158, 0.95], [0.152, 1.04], [0.165, 1.15], [0.185, 1.27], [0.19, 1.37], [0.16, 1.45], [0.07, 1.5], [0.001, 1.505]];
  P.push(piece(lathe(torso, 20), PART.torso, SLOT.tunic, 0, 0, 0, 1, 1, 0.64));
  P.push(piece(sph(0.058, 12, 8), PART.torso, SLOT.tunic, -0.18, 1.42, 0, 1.0, 0.75, 0.95));
  P.push(piece(sph(0.058, 12, 8), PART.torso, SLOT.tunic, 0.18, 1.42, 0, 1.0, 0.75, 0.95));
  const beltY = dress ? 1.02 : 0.91, beltR = dress ? 0.138 : 0.156;
  P.push(piece(new THREE.TorusGeometry(beltR, 0.014, 6, 20), PART.torso, SLOT.accent, 0, beltY, 0, 1, 1, 0.66, Math.PI / 2)); // belt
  P.push(piece(new THREE.BoxGeometry(0.045, 0.04, 0.02), PART.torso, SLOT.item, 0, beltY, beltR * 0.66 + 0.004)); // buckle
  P.push(piece(new THREE.TorusGeometry(0.07, 0.014, 6, 16), PART.torso, SLOT.tunic, 0, 1.49, 0, 1, 1, 0.8, Math.PI / 2)); // collar
  if (dress) P.push(piece(lathe([[0.31, 0.05], [0.285, 0.25], [0.235, 0.5], [0.19, 0.72], [0.17, 0.88], [0.001, 0.9]], 22), PART.torso, SLOT.tunic, 0, 0, 0, 1, 1, 0.82));
  else P.push(piece(lathe([[0.235, 0.56], [0.215, 0.66], [0.185, 0.78], [0.168, 0.88], [0.001, 0.89]], 22), PART.torso, SLOT.tunic, 0, 0, 0, 1, 1, 0.8));
  // neck and head
  P.push(piece(new THREE.CylinderGeometry(0.048, 0.058, 0.12, 12), PART.head, SLOT.skin, 0, 1.52, 0.005));
  P.push(piece(headGeometry(), PART.head, SLOT.skin, 0, 1.64, 0.012));
  P.push(piece(new THREE.SphereGeometry(0.124, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), PART.head, SLOT.hair, 0, 1.662, -0.008, 0.93, 1.02, 1.03, -0.3));
  if (dress) P.push(piece(sph(0.1, 14, 10), PART.head, SLOT.hair, 0, 1.53, -0.075, 1.05, 1.7, 0.55));
  for (const sx of [-1, 1]) P.push(piece(sph(0.03, 8, 6), PART.head, SLOT.skin, sx * 0.1, 1.64, -0.005, 0.4, 0.9, 0.7)); // ears
  const nose = new THREE.ConeGeometry(0.016, 0.05, 8);
  nose.rotateX(-1.2);
  P.push(piece(nose, PART.head, SLOT.skin, 0, 1.628, 0.118));
  P.push(piece(sph(0.075, 12, 8), PART.beard, SLOT.hair, 0, 1.57, 0.06, 1.05, 1.05, 0.7)); // beard
  // arms: rounded upper arm, forearm, sleeve cuff, hand with thumb
  for (const [s, up, fo] of [[-1, PART.upperL, PART.foreL], [1, PART.upperR, PART.foreR]]) {
    P.push(piece(capsule(0.054, 0.22), up, SLOT.tunic, s * 0.215, 1.28, 0));
    P.push(piece(capsule(0.043, 0.21), fo, SLOT.skin, s * 0.225, 1.0, 0));
    P.push(piece(new THREE.CylinderGeometry(0.054, 0.05, 0.1, 12), fo, SLOT.tunic, s * 0.225, 1.1, 0));
    P.push(piece(sph(0.045, 10, 8), fo, SLOT.skin, s * 0.225, 0.835, 0.008, 0.62, 1.25, 1.0));
    P.push(piece(capsule(0.013, 0.03, 6), fo, SLOT.skin, s * 0.2, 0.86, 0.035, 1, 1, 1, 0.5));
  }
  // legs: thigh, knee, shin, boot with a shaped foot
  for (const [s, th, sh] of [[-1, PART.thighL, PART.shinL], [1, PART.thighR, PART.shinR]]) {
    P.push(piece(capsule(0.078, 0.34), th, SLOT.pants, s * 0.1, 0.7, 0));
    P.push(piece(capsule(0.058, 0.3), sh, SLOT.pants, s * 0.1, 0.29, 0));
    P.push(piece(new THREE.CylinderGeometry(0.064, 0.062, 0.2, 12), sh, SLOT.boots, s * 0.1, 0.13, 0));
    P.push(piece(sph(0.06, 12, 8), sh, SLOT.boots, s * 0.1, 0.045, 0.045, 0.95, 0.65, 2.0));
  }
  // held item: a blade or tool in the right hand, pointing forward
  P.push(piece(new THREE.BoxGeometry(0.045, 0.012, 0.72), PART.item, SLOT.item, 0.225, 0.82, 0.42));
  P.push(piece(new THREE.BoxGeometry(0.16, 0.03, 0.03), PART.item, SLOT.accent, 0.225, 0.82, 0.06));
  P.push(piece(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6), PART.item, SLOT.accent, 0.225, 0.82, -0.02, 1, 1, 1, Math.PI / 2));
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
varying vec3 vLocal;
varying float vPartV, vSlotV;
varying vec3 vHair;
vec3 rotX(vec3 v, vec3 piv, float a) { v -= piv; float c = cos(a), s = sin(a); return piv + vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 rotZ(vec3 v, vec3 piv, float a) { v -= piv; float c = cos(a), s = sin(a); return piv + vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }
vec3 rotY(vec3 v, vec3 piv, float a) { v -= piv; float c = cos(a), s = sin(a); return piv + vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
vec3 nX(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c); }
vec3 nZ(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); }
vec3 nY(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); }
void poseBody(inout vec3 p, inout vec3 n) {
  vLocal = p; vPartV = aPart; vSlotV = aSlot; vHair = iHair;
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

const DETAIL_GLSL = /* glsl */`
varying vec3 vSlotColor; varying float vFlash; varying vec3 vLocal; varying float vPartV, vSlotV; varying vec3 vHair;
float bodyRough = 0.85, bodyMetal = 0.0;
float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vn3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
vec3 bodyDetail() {
  vec3 c = vSlotColor, L = vLocal;
  int sl = int(vSlotV + 0.5), pt = int(vPartV + 0.5);
  if (sl == 0) {                      // skin: pores, blush, and the face painted on
    bodyRough = 0.55;
    c *= 0.94 + 0.08 * vn3(L * 90.0);
    if (pt == 1) {
      vec3 f = L - vec3(0.0, 1.64, 0.012);
      if (f.z > 0.055) {
        for (int k = 0; k < 2; k++) {
          float sx = k == 0 ? -1.0 : 1.0;
          vec2 e = vec2(f.x - sx * 0.037, (f.y - 0.012) * 1.9);
          float ed = length(e);
          c = mix(c, vec3(0.93, 0.91, 0.88), 1.0 - smoothstep(0.013, 0.016, ed));
          c = mix(c, vec3(0.22, 0.15, 0.09), 1.0 - smoothstep(0.0075, 0.009, ed));
          c = mix(c, vec3(0.02), 1.0 - smoothstep(0.0035, 0.0045, ed));
          float brow = (1.0 - smoothstep(0.004, 0.007, abs(f.y - 0.04 + 0.12 * (f.x * sx - 0.037) * (f.x * sx - 0.037) * 20.0))) * (1.0 - smoothstep(0.018, 0.026, abs(f.x - sx * 0.04)));
          c = mix(c, vHair * 0.6, brow * 0.9);
          c *= mix(1.0, 1.0 - 0.05, 0.0);
          float cheek = 1.0 - smoothstep(0.0, 0.035, length(vec2(f.x - sx * 0.055, f.y + 0.02)));
          c = mix(c, c * vec3(1.08, 0.88, 0.86), cheek * 0.6);
        }
        float lip = (1.0 - smoothstep(0.0035, 0.0065, abs(f.y + 0.052 + 0.9 * f.x * f.x))) * (1.0 - smoothstep(0.022, 0.03, abs(f.x)));
        c = mix(c, c * vec3(0.72, 0.42, 0.42), lip);
      }
    }
  } else if (sl == 1 || sl == 2) {    // cloth: weave, folds, a darker trim at hems and cuffs
    float weave = 0.94 + 0.06 * sin(L.x * 1100.0 + L.z * 700.0) * sin(L.y * 1100.0);
    float folds = 0.82 + 0.32 * vn3(vec3(L.x * 16.0, L.y * 3.5, L.z * 16.0));
    c *= weave * folds;
    float hem = sl == 1 ? (1.0 - smoothstep(0.02, 0.035, abs(L.y - (pt == 0 && L.y < 0.86 ? (L.y < 0.4 ? 0.09 : 0.6) : -9.0)))) : 0.0;
    float cuff = (pt == 8 || pt == 9) && sl == 1 ? 1.0 - smoothstep(0.012, 0.02, abs(L.y - 1.06)) : 0.0;
    c = mix(c, c * 0.45 + vec3(0.07, 0.05, 0.02), max(hem, cuff));
    bodyRough = 0.92;
  } else if (sl == 3) {               // leather boots
    c *= 0.85 + 0.25 * vn3(L * 40.0);
    bodyRough = 0.5;
  } else if (sl == 4) {               // hair: fine strands
    c *= 0.72 + 0.45 * vn3(vec3(L.x * 140.0, L.y * 18.0, L.z * 140.0));
    bodyRough = 0.62;
  } else if (sl == 6) { bodyRough = 0.28; bodyMetal = 0.85; }
  else if (sl == 5) { bodyRough = 0.55; bodyMetal = 0.3; }
  // a little ambient occlusion towards the feet and under the arms
  c *= 0.78 + 0.22 * smoothstep(0.0, 1.2, L.y);
  return c;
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
        .replace('#include <common>', '#include <common>\n' + DETAIL_GLSL)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(bodyDetail(), vec3(1.0, 0.15, 0.1), vFlash);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = bodyRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = bodyMetal;');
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
