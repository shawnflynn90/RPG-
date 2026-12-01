// Your character: how you look (chosen when you start a new life, changeable any time) and what you
// wear. Opens with P. A small 3D figure shows you in your gear.
import * as THREE from 'three';
import { bodyParts, SKIN, SHIRT, HAIR } from '../npc/People.js';
import { ITEMS } from '../items/Items.js';
import { esc } from './UI.js';

export const SLOTS = [['head', 'Head'], ['body', 'Body'], ['feet', 'Feet'], ['back', 'Cloak'], ['shield', 'Shield'], ['neck', 'Amulet'], ['pack', 'Pack']];
const PANTS = [[0.3, 0.27, 0.24], [0.22, 0.25, 0.35], [0.4, 0.32, 0.2], [0.25, 0.3, 0.22], [0.5, 0.45, 0.38]];
const STYLES = ['Short', 'Long', 'Shaved', 'Tied back'];
const rgb = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

export const DEFAULT_LOOK = { name: 'Traveller', female: false, skin: 1, hair: 1, hairStyle: 0, beard: false, shirt: 3, pants: 0 };

export class Character {
  constructor(game) {
    this.game = game;
    this.spin = Math.PI + 0.5;
  }

  // ---------- the little 3D figure ----------
  view() {
    if (!this.r) {
      this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      this.r.setSize(240, 320);
      this.r.outputColorSpace = THREE.SRGBColorSpace;
      this.scene = new THREE.Scene();
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.5));
      const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(1, 2, 2); this.scene.add(d);
      this.cam = new THREE.PerspectiveCamera(30, 240 / 320, 0.1, 20);
      this.cam.position.set(0, 1.15, 4.6); this.cam.lookAt(0, 0.95, 0);
      const ground = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 24), new THREE.MeshLambertMaterial({ color: 0x5a4a38 }));
      ground.position.y = -0.02; this.scene.add(ground);
      const tick = () => {
        if (!this.live) return;
        this.spin += 0.012;
        if (this.fig) this.fig.rotation.y = this.spin;
        this.r.render(this.scene, this.cam);
        requestAnimationFrame(tick);
      };
      this.tick = tick;
      this.r.domElement.addEventListener('pointermove', (e) => { if (e.buttons) this.spin += e.movementX * 0.02; });
    }
    this.rebuild();
    return this.r.domElement;
  }

  rebuild() {
    const g = this.game, look = g.look, gear = g.gear || {};
    if (this.fig) { this.scene.remove(this.fig); this.fig.traverse((o) => o.geometry?.dispose()); }
    const body = gear.body ? ITEMS[gear.body].gear.tint : null;
    const n = { ...look, age: 'adult', job: 'player', look: { shirt: body || SHIRT[look.shirt], pants: PANTS[look.pants] } };
    if (gear.head) n.hairStyle = 2;
    const P = bodyParts(n, 0);
    const mat = g.mat;
    const fig = new THREE.Group();
    const hips = new THREE.Group(); hips.position.y = 0.86; fig.add(hips);
    hips.add(new THREE.Mesh(P.torso, mat));
    for (const x of [-0.1, 0.1]) { const l = new THREE.Mesh(P.leg, mat); l.position.x = x; hips.add(l); }
    const armL = new THREE.Mesh(P.armL, mat); armL.position.set(-0.28, 0.52, 0); armL.rotation.z = 0.08; hips.add(armL);
    const armR = new THREE.Mesh(P.armR, mat); armR.position.set(0.28, 0.52, 0); armR.rotation.z = -0.08; hips.add(armR);
    const add = (id, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(g.itemModels[id], mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); hips.add(m); return m; };
    if (gear.head) add(gear.head, 0, 0.82, 0, 0, Math.PI, 0);
    if (gear.back) add(gear.back, 0, 0.14, 0.17, Math.PI / 2 - 0.08, 0, 0).scale.set(0.8, 1, 0.95);
    if (gear.shield) add(gear.shield, -0.42, 0.1, -0.02, 0, Math.PI / 2, Math.PI / 2);
    if (g.tool && ITEMS[g.tool]?.tool) add(g.tool, 0.33, -0.15, -0.12, 0, Math.PI, Math.PI / 2 + 0.3).scale.setScalar(0.9);
    fig.rotation.y = this.spin;
    if (look.female) fig.scale.setScalar(0.96);
    this.fig = fig;
    this.scene.add(fig);
  }

  start() { if (!this.live) { this.live = true; requestAnimationFrame(this.tick); } }
  stop() { this.live = false; }

  // ---------- appearance ----------
  openCreator(onDone) {
    const g = this.game, L = g.look;
    const sw = (act, list, cur, label) => `<div class="field"><span style="min-width:90px">${label}</span><span class="swatches">${list.map((c, i) => `<button class="sw ${i === cur ? 'on' : ''}" style="background:${rgb(c)}" data-act="${act}" data-arg="${i}" aria-label="${label} ${i + 1}"></button>`).join('')}</span></div>`;
    g.ui.open({
      id: 'creator', title: onDone ? 'Who are you?' : 'Appearance', sub: onDone ? 'You remember your name, and your face. Little else.' : 'Change how you look',
      body: () => `<div class="charwrap"><div id="char-view" class="charview"></div><div class="charside">
        <div class="field"><span style="min-width:90px">Name</span><input id="char-name" type="text" maxlength="24" value="${esc(L.name)}" /></div>
        <div class="field"><span style="min-width:90px">Body</span><span class="btns"><button class="btn ${!L.female ? 'primary' : ''}" data-act="sex" data-arg="0">Masculine</button><button class="btn ${L.female ? 'primary' : ''}" data-act="sex" data-arg="1">Feminine</button></span></div>
        ${sw('skin', SKIN, L.skin, 'Skin')}${sw('hair', HAIR, L.hair, 'Hair')}
        <div class="field"><span style="min-width:90px">Hairstyle</span><span class="btns">${STYLES.map((s, i) => `<button class="btn ${L.hairStyle === i ? 'primary' : ''}" data-act="style" data-arg="${i}">${s}</button>`).join('')}</span></div>
        <div class="field"><span style="min-width:90px">Beard</span><span class="btns"><button class="btn ${L.beard ? 'primary' : ''}" data-act="beard">${L.beard ? 'Yes' : 'No'}</button></span></div>
        ${sw('shirt', SHIRT, L.shirt, 'Shirt')}${sw('pants', PANTS, L.pants, 'Trousers')}
        <div class="dlg-opts"><button class="btn primary" data-act="done">${onDone ? 'Begin' : 'Done'}</button></div></div></div>`,
      after: (body) => {
        body.querySelector('#char-view').appendChild(this.view());
        this.start();
        const inp = body.querySelector('#char-name');
        inp.oninput = () => { L.name = inp.value.slice(0, 24) || 'Traveller'; };
        inp.onkeydown = (e) => e.stopPropagation();
      },
      actions: {
        sex: (v) => { L.female = v === '1'; if (L.female) L.beard = false; },
        skin: (v) => { L.skin = +v; }, hair: (v) => { L.hair = +v; }, style: (v) => { L.hairStyle = +v; },
        beard: () => { L.beard = !L.beard; }, shirt: (v) => { L.shirt = +v; }, pants: (v) => { L.pants = +v; },
        done: () => { g.applyLook(); g.ui.closePanel(); onDone?.(); },
      },
      onClose: () => { this.stop(); g.applyLook(); },
    });
  }

  // ---------- gear and stats ----------
  openSheet() {
    const g = this.game, S = g.skills;
    g.ui.open({
      id: 'character', tabs: g.journal?.tabs('character'), title: () => `${g.look.name}`, sub: () => `Level ${S.charLevel()} · ${g.gold} gold`,
      body: () => {
        const gear = g.gear || {};
        const wearable = g.inv.list().filter((id) => ITEMS[id].gear || id === 'leather_pack');
        const vis = g.stealth.visibility();
        return `<div class="charwrap"><div id="char-view" class="charview"></div><div class="charside">
          <div><span class="stat">Health <b>${Math.round(g.player.health)}/${g.player.maxHealth}</b></span><span class="stat">Armour <b>${g.gearStat('armor')}</b></span><span class="stat">Block <b>${Math.round((gear.shield ? ITEMS[gear.shield].gear.block : 0.75) * 100)}%</b>${gear.shield ? '' : ' (sword)'}</span><span class="stat">Noticed at <b>${Math.round(vis * 100)}%</b></span><span class="stat">Carry <b>${g.inv.capacity} kg</b></span></div>
          <h3>Worn</h3>${SLOTS.map(([k, label]) => `<div class="row"><span class="name">${label}<small>${k === 'pack' ? (gear.pack ? 'Leather pack (+30 kg)' : 'Plain bag') : gear[k] ? `${esc(ITEMS[gear[k]].name)} · armour ${ITEMS[gear[k]].gear.armor}${ITEMS[gear[k]].gear.stealth ? ' · quieter' : ''}${ITEMS[gear[k]].gear.noise ? ' · noisy' : ''}` : 'Nothing'}</small></span><span class="btns">${gear[k] && k !== 'pack' ? `<button class="btn" data-act="off" data-arg="${k}">Take off</button>` : ''}</span></div>`).join('')}
          <h3>In your pack</h3>${wearable.length ? wearable.map((id) => `<div class="row"><span class="name">${esc(ITEMS[id].name)}<small>${ITEMS[id].gear ? `${SLOTS.find((s) => s[0] === ITEMS[id].gear.slot)[1]} · armour ${ITEMS[id].gear.armor}${ITEMS[id].gear.block ? ` · blocks ${Math.round(ITEMS[id].gear.block * 100)}%` : ''}` : 'Pack'}</small></span><span class="btns"><button class="btn primary" data-act="on" data-arg="${id}">Wear</button></span></div>`).join('') : '<p class="note">Nothing to wear. Armour and clothes come from bandits, the smith, or your own workbench and anvil.</p>'}
          <div class="dlg-opts"><button class="btn" data-act="look">Change appearance</button><button class="btn" data-act="skills">Skills</button></div></div></div>`;
      },
      after: (body) => { body.querySelector('#char-view').appendChild(this.view()); this.start(); },
      actions: {
        on: (id) => { const e = g.equip(id); this.rebuild(); return e; },
        off: (k) => { g.unequip(k); this.rebuild(); },
        look: () => { g.ui.closePanel(); this.openCreator(); },
        skills: () => { g.ui.closePanel(); g.openSkills(); },
      },
      onClose: () => this.stop(),
    });
  }
}
