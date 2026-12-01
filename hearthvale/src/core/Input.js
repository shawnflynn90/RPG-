// Keyboard, mouse (pointer lock with drag fallback) and touch input.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0;
    this.mouseDown = false;
    this.clicked = false;
    this.locked = false;
    this.enabled = false;
    this.dragLook = false;
    this.touch = { active: false, mx: 0, my: 0, lookId: null, moveId: null, ox: 0, oy: 0, lx: 0, ly: 0 };
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.onLockChange = () => {};

    addEventListener('keydown', (e) => {
      if (e.repeat) { if (this.enabled) e.preventDefault(); return; }
      this.keys.add(e.code); this.pressed.add(e.code);
      if (this.enabled && ['Space', 'Tab', 'AltLeft', 'AltRight', 'ControlLeft', 'KeyF', 'KeyQ'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // The click that grabs the mouse is only that: it never swings whatever is in your hand. And for a
    // moment after a menu or dialogue closes, clicks are ignored, so a stray click can't land an axe on someone.
    this.quietUntil = 0;
    this.drag = null;
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked && !this.dragLook) { this.requestLock(); return; }
      if (performance.now() < this.quietUntil) return;
      if (this.dragLook) {
        // no pointer lock (some embedded pages forbid it): dragging looks around, a plain click swings
        if (e.button === 0) this.drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
        if (e.button === 2) { this.rightDown = true; this.rightClicked = true; }
        return;
      }
      if (e.button === 0) { this.mouseDown = true; this.clicked = true; }
      if (e.button === 2) { this.rightDown = true; this.rightClicked = true; }
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.mouseDown = false;
        const d = this.drag; this.drag = null;
        if (d && this.enabled && d.moved < 6 && performance.now() - d.t < 450 && performance.now() >= this.quietUntil) this.clicked = true;
      }
      if (e.button === 2) this.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.wheel = 0;
    canvas.addEventListener('wheel', (e) => { if (this.enabled) { this.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked || (this.dragLook && this.drag)) {
        this.mouseDX += e.movementX || 0; this.mouseDY += e.movementY || 0;
        if (this.drag) this.drag.moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
      }
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => {
      // sandboxed frames may forbid pointer lock: fall back to click-and-drag look.
      // (A failed automatic re-grab after closing a menu is not that: the browser just wants a click first.)
      if (this.autoReq) { this.autoReq = false; return; }
      this.dragLook = true;
      this.onLockChange(false, true);
    });
    this.setupTouch();
  }

  requestLock(auto = false) {
    if (this.isTouch || (auto && (this.dragLook || this.locked))) return;
    this.autoReq = auto;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && p.catch) p.catch(() => { if (auto) { this.autoReq = false; return; } this.dragLook = true; this.onLockChange(false, true); });
    } catch { if (!auto) this.dragLook = true; }
  }

  // back from a menu: grab the mouse again without needing a click, and swallow clicks for a moment
  resume() {
    this.quietUntil = performance.now() + 350;
    this.mouseDown = false; this.rightDown = false; this.drag = null;
    this.clicked = false; this.rightClicked = false;
    this.requestLock(true);
  }

  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }

  axis() {
    let x = 0, y = 0;
    if (this.down('KeyW') || this.down('ArrowUp')) y += 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y -= 1;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.touch.active) { x += this.touch.mx; y += this.touch.my; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  consumeLook() { const d = [this.mouseDX, this.mouseDY]; this.mouseDX = 0; this.mouseDY = 0; return d; }

  endFrame() { this.pressed.clear(); this.clicked = false; this.rightClicked = false; this.wheel = 0; }

  // ---- touch: left half = move stick, right half = look; buttons from the DOM ----
  setupTouch() {
    const t = this.touch;
    const el = this.canvas;
    el.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      for (const tc of e.changedTouches) {
        if (tc.clientX < innerWidth * 0.45 && t.moveId === null) {
          t.moveId = tc.identifier; t.ox = tc.clientX; t.oy = tc.clientY; t.active = true; this.showStick?.(tc.clientX, tc.clientY, 0, 0);
        } else if (t.lookId === null) { t.lookId = tc.identifier; t.lx = tc.clientX; t.ly = tc.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const tc of e.changedTouches) {
        if (tc.identifier === t.moveId) {
          const dx = tc.clientX - t.ox, dy = tc.clientY - t.oy;
          const R = 55;
          t.mx = Math.max(-1, Math.min(1, dx / R)); t.my = Math.max(-1, Math.min(1, -dy / R));
          this.showStick?.(t.ox, t.oy, t.mx * R, -t.my * R);
        } else if (tc.identifier === t.lookId) {
          this.mouseDX += (tc.clientX - t.lx) * 2.2; this.mouseDY += (tc.clientY - t.ly) * 2.2;
          t.lx = tc.clientX; t.ly = tc.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const tc of e.changedTouches) {
        if (tc.identifier === t.moveId) { t.moveId = null; t.mx = t.my = 0; t.active = false; this.showStick?.(null); }
        if (tc.identifier === t.lookId) t.lookId = null;
      }
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
  }

  // virtual buttons (touch UI) map to key codes
  virtualPress(code, down) {
    if (down) { this.keys.add(code); this.pressed.add(code); } else this.keys.delete(code);
  }
}
