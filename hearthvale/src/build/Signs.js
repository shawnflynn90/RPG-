// Trade signs. Every shop in the valley hangs a painted board by its door, on an iron bracket out from the wall, so
// you can tell the smithy from a cottage from halfway down the street: the trade's emblem (a mug for the tavern, an
// anvil for the smithy, a loaf for the bakery...) above its name. Places out on the road without a proper shopfront
// (the mill, the lumber camp, a peddler's wagon, the stables) put theirs on a post. Pure scenery: built the same
// every time, never saved, nothing to bump into.
import * as THREE from 'three';

const EMBLEM = {
  store: 'sack', smithy: 'anvil', bakery: 'loaf', tavern: 'mug', carpenter: 'saw', hall: 'flame', apothecary: 'flask',
  stables: 'horseshoe', hermit: 'flask', hunter: 'antlers', fisher: 'fish', waystation: 'mug', farm: 'wheat',
  brewery: 'barrel', spa: 'steam', apiary: 'hive', windmill: 'wheat', lumber: 'axe', peddler: 'sack',
  college: 'book', chapel: 'bell',
};
const TAVERNS = ['The Gilded Goose', 'The Plough and Star', 'The Drowned Rat', 'The Old Oak', 'The Hearthstone', 'The Merry Miller', 'The Black Ewe', 'The Lantern', 'The Salt and Barrel', 'The Three Crows', 'The Fiddler\'s Rest', 'The Copper Kettle', 'The Sleeping Fox'];

function draw(kind, title) {
  const W = 256, H = 192, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  // the board: dark-stained planks, a painted border
  x.fillStyle = '#7d5530'; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2;
  for (let y = 48; y < H; y += 48) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
  x.strokeStyle = '#d9b867'; x.lineWidth = 6; x.strokeRect(9, 9, W - 18, H - 18);
  const ink = '#fff1c9', gold = '#f0c860';
  x.fillStyle = ink; x.strokeStyle = ink; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round';
  const cx = W / 2, cy = 74;
  const P = (pts) => { x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fill(); };
  switch (EMBLEM[kind]) {
    case 'book': x.fillStyle = '#7a2a22'; P([cx - 54, cy - 26, cx, cy - 16, cx, cy + 34, cx - 54, cy + 24]); x.fillStyle = '#8a3428'; P([cx + 54, cy - 26, cx, cy - 16, cx, cy + 34, cx + 54, cy + 24]); x.fillStyle = '#fff8e8'; P([cx - 46, cy - 22, cx - 4, cy - 13, cx - 4, cy + 26, cx - 46, cy + 18]); P([cx + 46, cy - 22, cx + 4, cy - 13, cx + 4, cy + 26, cx + 46, cy + 18]); x.fillStyle = gold; x.fillRect(cx - 3, cy - 44, 6, 22); x.beginPath(); x.arc(cx, cy - 46, 7, 0, 7); x.fill(); break;
    case 'bell': x.beginPath(); x.moveTo(cx - 40, cy + 26); x.quadraticCurveTo(cx - 30, cy + 18, cx - 26, cy - 10); x.quadraticCurveTo(cx - 22, cy - 38, cx, cy - 38); x.quadraticCurveTo(cx + 22, cy - 38, cx + 26, cy - 10); x.quadraticCurveTo(cx + 30, cy + 18, cx + 40, cy + 26); x.closePath(); x.fill(); x.beginPath(); x.arc(cx, cy + 32, 8, 0, 7); x.fill(); x.fillStyle = '#5a3a22'; x.fillRect(cx - 4, cy - 50, 8, 14); break;
    case 'mug': x.fillRect(cx - 26, cy - 26, 44, 56); x.beginPath(); x.arc(cx + 24, cy + 2, 15, -1.3, 1.3); x.stroke(); x.fillStyle = '#fff8e8'; x.beginPath(); x.arc(cx - 16, cy - 28, 11, 0, 7); x.arc(cx, cy - 31, 12, 0, 7); x.arc(cx + 13, cy - 27, 9, 0, 7); x.fill(); break;
    case 'anvil': P([cx - 50, cy - 18, cx + 44, cy - 18, cx + 34, cy - 4, cx + 14, cy - 2, cx + 18, cy + 18, cx + 32, cy + 30, cx - 34, cy + 30, cx - 20, cy + 18, cx - 16, cy - 2, cx - 34, cy - 6]); x.fillStyle = gold; x.fillRect(cx - 8, cy - 50, 44, 12); x.fillRect(cx + 10, cy - 48, 6, 30); break;
    case 'loaf': x.beginPath(); x.ellipse(cx, cy + 4, 52, 28, 0, 0, 7); x.fill(); x.strokeStyle = '#5a3a22'; x.lineWidth = 5; for (const o of [-24, 0, 24]) { x.beginPath(); x.moveTo(cx + o - 8, cy - 12); x.lineTo(cx + o + 8, cy + 18); x.stroke(); } break;
    case 'sack': x.beginPath(); x.ellipse(cx, cy + 10, 36, 30, 0, 0, 7); x.fill(); P([cx - 14, cy - 18, cx + 14, cy - 18, cx + 22, cy - 34, cx - 22, cy - 34]); x.strokeStyle = gold; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - 16, cy - 18); x.lineTo(cx + 16, cy - 18); x.stroke(); break;
    case 'saw': P([cx - 52, cy - 8, cx + 40, cy - 16, cx + 40, cy + 8, cx - 52, cy + 14]); x.fillStyle = '#5a3a22'; for (let i = -48; i < 38; i += 10) P([cx + i, cy + 14 - (i + 48) * 0.07, cx + i + 5, cy + 22, cx + i + 10, cy + 13 - (i + 48) * 0.07]); x.fillStyle = gold; x.fillRect(cx + 38, cy - 22, 22, 36); break;
    case 'flame': x.fillStyle = gold; P([cx - 36, cy - 34, cx + 36, cy - 34, cx + 36, cy + 4, cx, cy + 36, cx - 36, cy + 4]); x.fillStyle = '#c4532a'; x.beginPath(); x.moveTo(cx, cy - 26); x.quadraticCurveTo(cx + 22, cy, cx, cy + 22); x.quadraticCurveTo(cx - 22, cy, cx, cy - 26); x.fill(); break;
    case 'flask': x.beginPath(); x.arc(cx, cy + 12, 28, 0, 7); x.fill(); x.fillRect(cx - 9, cy - 36, 18, 30); x.fillStyle = '#7fbf6a'; x.beginPath(); x.arc(cx, cy + 16, 20, 0, Math.PI); x.fill(); break;
    case 'horseshoe': x.lineWidth = 14; x.beginPath(); x.arc(cx, cy - 2, 32, Math.PI * 0.15, Math.PI * 0.85, true); x.stroke(); x.fillStyle = '#5a3a22'; for (const a of [0.35, 0.65, 1.0, 1.35, 1.65]) { x.beginPath(); x.arc(cx + Math.cos(a * Math.PI + Math.PI) * 32, cy - 2 + Math.sin(a * Math.PI + Math.PI) * 32, 2.5, 0, 7); x.fill(); } break;
    case 'antlers': for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 6, cy + 26); x.quadraticCurveTo(cx + s * 40, cy + 6, cx + s * 30, cy - 36); x.moveTo(cx + s * 22, cy + 6); x.lineTo(cx + s * 46, cy - 6); x.moveTo(cx + s * 30, cy - 14); x.lineTo(cx + s * 50, cy - 30); x.stroke(); } x.beginPath(); x.ellipse(cx, cy + 26, 14, 10, 0, 0, 7); x.fill(); break;
    case 'fish': x.beginPath(); x.ellipse(cx - 6, cy, 42, 20, 0, 0, 7); x.fill(); P([cx + 30, cy, cx + 54, cy - 18, cx + 54, cy + 18]); x.fillStyle = '#5a3a22'; x.beginPath(); x.arc(cx - 32, cy - 5, 4, 0, 7); x.fill(); break;
    case 'wheat': x.lineWidth = 4; for (const o of [-16, 0, 16]) { x.beginPath(); x.moveTo(cx + o * 0.4, cy + 36); x.lineTo(cx + o, cy - 20); x.stroke(); for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(cx + o + (k % 2 ? 5 : -5), cy - 30 + k * 10, 5, 9, k % 2 ? 0.5 : -0.5, 0, 7); x.fill(); } } break;
    case 'barrel': x.beginPath(); x.ellipse(cx, cy, 34, 40, 0, 0, 7); x.fill(); x.strokeStyle = '#5a3a22'; x.lineWidth = 5; for (const o of [-22, 0, 22]) { x.beginPath(); x.moveTo(cx - 33 + Math.abs(o) * 0.15, cy + o); x.lineTo(cx + 33 - Math.abs(o) * 0.15, cy + o); x.stroke(); } break;
    case 'steam': x.lineWidth = 6; for (const o of [-24, 0, 24]) { x.beginPath(); x.moveTo(cx + o, cy + 26); x.bezierCurveTo(cx + o - 14, cy + 8, cx + o + 14, cy - 8, cx + o, cy - 32); x.stroke(); } x.fillStyle = gold; x.fillRect(cx - 44, cy + 28, 88, 8); break;
    case 'hive': x.beginPath(); x.ellipse(cx, cy + 6, 36, 34, 0, Math.PI, 0); x.lineTo(cx + 36, cy + 34); x.lineTo(cx - 36, cy + 34); x.closePath(); x.fill(); x.strokeStyle = '#5a3a22'; x.lineWidth = 4; for (const o of [-12, 4, 20]) { x.beginPath(); x.moveTo(cx - 34, cy + o); x.lineTo(cx + 34, cy + o); x.stroke(); } x.fillStyle = '#5a3a22'; x.fillRect(cx - 7, cy + 22, 14, 12); x.fillStyle = gold; for (const [bx, by] of [[cx + 46, cy - 30], [cx - 44, cy - 22], [cx + 30, cy - 44]]) { x.beginPath(); x.ellipse(bx, by, 6, 4, 0.4, 0, 7); x.fill(); } break;
    case 'axe': x.fillStyle = gold; x.save(); x.translate(cx, cy); x.rotate(-0.6); x.fillRect(-4, -40, 8, 80); x.restore(); x.fillStyle = ink; P([cx + 4, cy - 26, cx + 38, cy - 40, cx + 42, cy - 6, cx + 10, cy - 12]); break;
    default: x.beginPath(); x.arc(cx, cy, 30, 0, 7); x.fill();
  }
  // the name
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = 30;
  do { x.font = `bold ${size}px Georgia, 'Times New Roman', serif`; size -= 2; } while (x.measureText(title).width > W - 34 && size > 14);
  x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowOffsetY = 2;
  x.fillText(title, cx, 150);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Signs {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.mats = new Map();
    this.wood = new THREE.MeshLambertMaterial({ color: 0x3e2a18 });
    this.iron = new THREE.MeshLambertMaterial({ color: 0x2b2b2e });
    this.boardGeo = new THREE.BoxGeometry(0.06, 0.8, 1.1);
    this.armGeo = new THREE.BoxGeometry(0.06, 0.06, 1.45);
    this.braceGeo = new THREE.BoxGeometry(0.05, 0.05, 0.75);
    this.chainGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4);
    this.postGeo = new THREE.CylinderGeometry(0.06, 0.07, 2.7, 7);
    this.t = 0;
  }

  material(kind, title) {
    const key = kind + '|' + title;
    if (!this.mats.has(key)) {
      const map = draw(kind, title);
      // a little glow of its own, so it reads in the shade of the eaves and at dusk
      const face = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3 });
      // painted on both broad faces, plain wood round the edges
      this.mats.set(key, [face, face, this.wood, this.wood, this.wood, this.wood]);
    }
    return this.mats.get(key);
  }

  // a board on a bracket out from a wall. (x, z, y): the wall at the bracket; along: the wall's direction; out: away
  // from the wall into the street
  hang(x, z, y, along, out, kind, title) {
    const g = new THREE.Group();
    // turned so its arm points straight out from the wall (both faces are painted, so which way along doesn't matter)
    g.rotation.y = Math.atan2(out[0], out[1]);
    g.position.set(x, y, z);
    const arm = new THREE.Mesh(this.armGeo, this.iron); arm.position.set(0, 0.32, 0.72); g.add(arm);
    const brace = new THREE.Mesh(this.braceGeo, this.iron); brace.position.set(0, 0.05, 0.27); brace.rotation.x = 0.75; g.add(brace);
    for (const z of [0.3, 1.14]) { const c = new THREE.Mesh(this.chainGeo, this.iron); c.position.set(0, 0.25, z); g.add(c); }
    const board = new THREE.Mesh(this.boardGeo, this.material(kind, title)); board.position.set(0, -0.2, 0.72); g.add(board);
    g.userData.board = board;
    return this.add(g);
  }

  // a board hung from a post, for places without a shopfront
  post(x, z, y, rot, kind, title) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rot;
    const p = new THREE.Mesh(this.postGeo, this.wood); p.position.y = 1.35; g.add(p);
    const arm = new THREE.Mesh(this.armGeo, this.wood); arm.position.set(0, 2.6, 0.66); g.add(arm);
    for (const zz of [0.25, 1.09]) { const c = new THREE.Mesh(this.chainGeo, this.iron); c.position.set(0, 2.53, zz); g.add(c); }
    const board = new THREE.Mesh(this.boardGeo, this.material(kind, title)); board.position.set(0, 2.05, 0.67); g.add(board);
    g.userData.board = board;
    return this.add(g);
  }

  add(g) {
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    g.userData.phase = Math.random() * 6;
    this.game.scene.add(g);
    this.list.push(g);
    return g;
  }

  // by a house's door, on the side away from the stairs
  forHouse(h, kind, title) {
    const G = 3;
    const doorCell = h.kind === 'home' ? 0 : h.kind && h.kind !== 'home' ? Math.floor(h.w / 2) : 0;
    const dc = h.doorCell ?? doorCell;
    const side = dc > 0 ? -1 : 1; // keep within the front wall
    const hu = (dc + 0.5) * G + side * 0.95;
    const w = h.H(hu, 0);
    return this.hang(w.x, w.z, h.y + 2.5, h.u, [-h.inward[0], -h.inward[1]], kind, title);
  }

  // every shop in every town, the stables, and the trading places out on the roads
  build() {
    const g = this.game;
    for (const info of g.towns.byTown.values()) {
      const t = info.town;
      for (const h of info.houses) {
        if (h.kind === 'home' || !h.H) continue;
        const title = h.kind === 'tavern' ? TAVERNS[t.idx % TAVERNS.length] : h.title;
        h.signTitle = title;
        this.forHouse(h, h.kind, title);
      }
      const st = info.stables;
      if (st?.gate && st.u && st.v) this.post(st.gate.x - st.u[0] * 1.6 - st.v[0] * 0.6, st.gate.z - st.u[1] * 1.6 - st.v[1] * 0.6, g.world.height(st.gate.x, st.gate.z), Math.atan2(st.u[0], st.u[1]) + Math.PI / 2, 'stables', 'Stables');
    }
    for (const pl of g.places?.list || []) {
      const kind = pl.type;
      if (!EMBLEM[kind] || !pl.name) continue;
      if (pl.house?.H && pl.house.door) this.forHouse(pl.house, kind, pl.name);
      else if (['windmill', 'lumber', 'peddler'].includes(kind)) {
        const a = pl.toRoad !== undefined ? pl.toRoad : 0;
        const x = pl.x + Math.cos(a) * 7, z = pl.z + Math.sin(a) * 7;
        this.post(x, z, g.world.height(x, z), -a + Math.PI / 2, kind, pl.name);
      }
    }
  }

  // only the near ones are drawn, and they sway a touch in the wind
  update(dt) {
    const g = this.game, c = g.camera.position;
    this.t -= dt;
    const check = this.t <= 0;
    if (check) this.t = 0.5;
    const time = g.time;
    for (const s of this.list) {
      if (check) s.visible = !g.underground && Math.abs(s.position.x - c.x) + Math.abs(s.position.z - c.z) < 260;
      if (s.visible && s.userData.board) s.userData.board.rotation.z = Math.sin(time * 1.3 + s.userData.phase) * 0.05;
    }
  }
}
