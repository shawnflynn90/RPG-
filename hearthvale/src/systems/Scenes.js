// Conversations as little scenes. When someone has a job for you (or you bring it back, or the story moves on),
// the HUD steps aside, black bars close in, and the camera cuts between you and them while they explain it in
// their own words, a line at a time. When they talk about where to go, they turn and point, and the camera looks
// off that way past their shoulder. You answer at the end (take it on, or not now), and if they're handing you
// things to get started, you see them do it.
// On claude.ai they can say their lines aloud, too, in one of four voices (Settings: Spoken dialogue).
import * as THREE from 'three';

const TYPE_SPEED = 55; // characters a second
const VOICES_F = ['airy', 'glassy'], VOICES_M = ['buttery', 'rounded'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// break a speech into lines a person would say in one breath
export function beatsOf(text, max = 170) {
  // (a full stop ends a sentence only before a space or the end: "0.7 km" stays whole)
  const sentences = String(text).split(/(?<=[.!?]["'’”)]*)\s+(?=\S)/);
  const out = [];
  let cur = '';
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    if (cur && (cur + ' ' + s).length > max) { out.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s;
  }
  if (cur) out.push(cur);
  return out;
}

export class Scenes {
  constructor(game) {
    this.game = game;
    this.cur = null;
    this.tmp = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.m = new THREE.Matrix4();
    const el = document.createElement('div');
    el.id = 'cine';
    el.innerHTML = '<div class="bar top"><div class="title"></div></div><div class="bar bottom"></div><div class="sub"><div class="who"></div><div class="line"></div><div class="choices"></div><div class="more">Click or Space to continue · Esc to skip</div></div>';
    document.body.appendChild(el);
    this.el = el;
    el.addEventListener('click', (e) => { if (!this.cur || e.target.closest('button')) return; this.next(); });
    el.querySelector('.choices').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.choose(+b.dataset.i); });
    this.initVoice();
  }

  get active() { return !!this.cur; }

  async initVoice() {
    try { this.tts = window.claude?.use ? await window.claude.use('tts') : null; } catch { this.tts = null; }
  }

  // play a scene: { npc, beats: [{ me?, text, point?: {x,z}, gesture? }], choices?: [[label, fn]], after?: fn }
  play(sc) {
    const g = this.game, n = sc.npc;
    if (!n || !sc.beats?.length) { sc.after?.(); return; }
    if (g.ui.panelOpen) g.ui.closePanel();
    g.people.talking = n;
    n.face = Math.atan2(g.player.pos.x - n.x, g.player.pos.z - n.z);
    g.input.enabled = false;
    g.input.exitLock();
    this.cur = { ...sc, i: -1, shown: 0, t: 0, alt: false };
    this.el.querySelector('.title').textContent = sc.title || '';
    this.camPos = g.camera.position.clone();
    this.camQ = g.camera.quaternion.clone();
    document.body.classList.add('cine');
    this.el.classList.add('on');
    this.next();
  }

  // the next line (or, mid-line, the rest of this one)
  next() {
    const c = this.cur;
    if (!c) return;
    const b = c.beats[c.i];
    if (b && c.shown < b.text.length) { c.shown = b.text.length; this.el.querySelector('.line').textContent = b.text; return; }
    if (c.i >= c.beats.length - 1) { if (!c.choices?.length) this.end(); return; }
    c.i++;
    c.shown = 0;
    c.alt = !c.alt;
    this.show();
  }

  show() {
    const g = this.game, c = this.cur, b = c.beats[c.i], n = c.npc;
    const who = b.me ? (g.look?.name || 'You') : (b.who || n.name);
    this.el.querySelector('.who').textContent = who;
    this.el.querySelector('.who').classList.toggle('me', !!b.me);
    this.el.querySelector('.line').textContent = '';
    this.el.querySelector('.line').classList.toggle('me', !!b.me);
    const last = c.i === c.beats.length - 1;
    const ch = this.el.querySelector('.choices');
    ch.innerHTML = '';
    ch.style.display = 'none';
    this.el.querySelector('.more').style.display = last && c.choices?.length ? 'none' : '';
    n.gesture = b.point ? 'point' : b.gesture || null;
    n.face = b.point ? Math.atan2(b.point.x - n.x, b.point.z - n.z) : Math.atan2(g.player.pos.x - n.x, g.player.pos.z - n.z);
    if (b.sound) g.audio[b.sound]?.();
    this.say(b);
  }

  showChoices() {
    const c = this.cur, ch = this.el.querySelector('.choices');
    if (ch.style.display !== 'none') return;
    ch.innerHTML = c.choices.map(([label], i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-i="${i}">${i + 1}. ${label.replace(/[<>&]/g, '')}</button>`).join('');
    ch.style.display = '';
  }

  choose(i) {
    const c = this.cur;
    if (!c?.choices?.[i]) return;
    const [label, fn] = c.choices[i];
    const more = fn?.() || [];
    // carry on with what follows (your answer, theirs, and anything they hand you), then end
    c.beats = [...c.beats.slice(0, c.i + 1), { me: true, text: label }, ...more];
    c.choices = null;
    c.shown = c.beats[c.i].text.length;
    this.next();
  }

  // Esc: straight to the end (or to the question, if there is one)
  skip() {
    const c = this.cur;
    if (!c) return;
    this.hush();
    if (c.choices?.length) { c.i = c.beats.length - 1; c.shown = 0; this.show(); c.shown = c.beats[c.i].text.length; return; }
    this.end();
  }

  key(e) {
    if (!this.cur) return false;
    if (e.code === 'Escape') this.skip();
    else if (/^Digit[1-9]$/.test(e.code) && this.cur.choices && this.el.querySelector('.choices').style.display !== 'none') this.choose(+e.code.slice(5) - 1);
    else if (['Space', 'Enter', 'KeyE', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); this.next(); }
    return true;
  }

  end() {
    const g = this.game, c = this.cur;
    if (!c) return;
    this.hush();
    this.cur = null;
    if (c.npc) { c.npc.gesture = null; if (c.npc.mark) c.npc.mark.visible = true; if (g.people.talking === c.npc) g.people.talking = null; }
    document.body.classList.remove('cine');
    this.el.classList.remove('on');
    // back to your own eyes, looking at them
    const P = g.player, n = c.npc;
    if (n) { const dx = n.x - P.pos.x, dz = n.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = -0.05; }
    g.resumePlay?.();
    c.after?.();
  }

  // ---------- voices ----------
  voiceOf(n) {
    let h = 0;
    for (const ch of n.id || n.name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return (n.female ? VOICES_F : VOICES_M)[h % 2];
  }

  say(b) {
    if (!this.tts || this.game.settings.voices === false || b.me) { this.hush(); return; }
    const n = this.cur.npc;
    this.tts.speak(b.text, { voice: this.voiceOf(n), rate: n.age === 'old' ? 0.92 : n.age === 'child' ? 1.1 : 1 }).catch((e) => { if (e?.code === 'not_granted' || e?.code === 'unavailable') this.tts = null; });
  }

  hush() { try { if (this.tts?.active?.()) this.tts.stop().catch(() => {}); } catch { /* nothing playing */ } }

  // ---------- each frame: type the line out, move the camera ----------
  update(dt) {
    const g = this.game, c = this.cur;
    if (!c) return;
    const b = c.beats[c.i];
    if (b && c.shown < b.text.length) {
      c.shown = Math.min(b.text.length, c.shown + dt * TYPE_SPEED);
      this.el.querySelector('.line').textContent = b.text.slice(0, Math.ceil(c.shown));
    } else if (b && c.i === c.beats.length - 1 && c.choices?.length) this.showChoices();
    const n = c.npc, P = g.player;
    if (!n || !b) return;
    if (n.mark) n.mark.visible = false; // no "!" over their head in the middle of the scene
    // the shot: on them as they speak, over your shoulder as you answer, past them toward where they point
    const head = this.look.set(n.x, n.y + (n.age === 'child' ? 1.05 : n.pose === 'sit' ? 1.15 : 1.58), n.z);
    let dx = P.pos.x - n.x, dz = P.pos.z - n.z;
    const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const sx = -dz, sz = dx; // to one side
    const cam = this.tmp;
    const t = (c.tShot = (c.i === c.lastI ? (c.tShot || 0) + dt : 0));
    c.lastI = c.i;
    if (b.point) {
      let vx = b.point.x - n.x, vz = b.point.z - n.z;
      const v = Math.hypot(vx, vz) || 1; vx /= v; vz /= v;
      cam.set(n.x - vx * 2.4 - vz * 0.9, n.y + 2.3 + t * 0.15, n.z - vz * 2.4 + vx * 0.9);
      head.set(n.x + vx * 40, n.y + 2.2, n.z + vz * 40);
    } else if (b.me) {
      cam.set(P.pos.x + dx * 0.9 + sx * 0.55, P.pos.y + 1.72, P.pos.z + dz * 0.9 + sz * 0.55);
      head.y -= 0.12;
    } else {
      const side = c.alt ? 0.45 : -0.35, near = 1.55 - Math.min(0.25, t * 0.03);
      cam.set(head.x + dx * near + sx * side, head.y - 0.02, head.z + dz * near + sz * side);
    }
    // ease toward the shot (a cut when the shot changes a lot, a drift when it doesn't)
    const far = this.camPos.distanceTo(cam) > 6;
    const k = far ? 1 : 1 - Math.exp(-5 * dt);
    this.camPos.lerp(cam, k);
    this.m.lookAt(this.camPos, head, THREE.Object3D.DEFAULT_UP);
    this.q.setFromRotationMatrix(this.m);
    if (far) this.camQ.copy(this.q); else this.camQ.slerp(this.q, 1 - Math.exp(-6 * dt));
    g.camera.position.copy(this.camPos);
    g.camera.quaternion.copy(this.camQ);
  }
}

// a few ways of saying hello again, for the next job in a line of work
export const OPENERS = [
  'Ah, there you are. I\'ve been hoping you\'d come by.',
  'Good, you\'re back. I\'ve something new for you.',
  'There\'s the one I wanted to see. Listen.',
  'You\'ve earned a harder one, I think. Here it is.',
];
export const THANKS = ['Wonderful! Here, take this, you\'ve earned it.', 'Bless you! As promised.', 'You\'re a marvel. Thank you!', 'That\'s it exactly. Here\'s your pay, and well earned.'];
export { pick };
