// Weather. The valley's sky changes through the day: clear, clouding over, misty mornings, showers, and now and then
// a proper thunderstorm. It's worked out from the day and hour (the same for a given day every time, so nothing
// needs saving) and eases from one state to the next. It shows (grey skies, rain, mist, lightning), sounds (rain,
// wind, thunder) and matters: rain waters the crops, fish bite better in it, rain and mist hide you from watchful
// eyes, and townsfolk hurry along the streets to get out of it.
import * as THREE from 'three';

const KINDS = {
  clear: { cloud: 0.05, rain: 0, fog: 0, wind: 0.2, word: 'Clear', icon: '☀' },
  fair: { cloud: 0.3, rain: 0, fog: 0, wind: 0.35, word: 'Fair', icon: '⛅' },
  overcast: { cloud: 0.75, rain: 0, fog: 0.1, wind: 0.5, word: 'Overcast', icon: '☁' },
  mist: { cloud: 0.55, rain: 0, fog: 0.85, wind: 0.05, word: 'Mist', icon: '🌫' },
  rain: { cloud: 0.85, rain: 0.6, fog: 0.25, wind: 0.6, word: 'Rain', icon: '🌧' },
  storm: { cloud: 1, rain: 1, fog: 0.35, wind: 1, word: 'Storm', icon: '⛈' },
};
const hash = (n) => { let h = n * 374761393 + 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export class Weather {
  constructor(game) {
    this.game = game;
    this.cloud = 0; this.rain = 0; this.fog = 0; this.wind = 0.2;
    this.kind = 'clear';
    this.flash = 0; this.nextBolt = 5;
    this.rainedToday = 0;
    // rain: falling streaks in a box round the camera
    const N = 2200;
    this.N = N;
    this.drops = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { this.drops[i * 3] = (Math.random() - 0.5) * 70; this.drops[i * 3 + 1] = Math.random() * 30; this.drops[i * 3 + 2] = (Math.random() - 0.5) * 70; }
    this.pos = new Float32Array(N * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaab6c8, transparent: true, opacity: 0.45, depthWrite: false, fog: true }));
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    game.scene.add(this.lines);
  }

  // what the sky is doing in a given 3-hour block (mist only in the early morning; storms rarer than showers)
  kindAt(day, hour) {
    const seed = this.game.world?.seed || 1;
    const block = Math.floor(hour / 3);
    const r = hash(day * 8 + block + seed * 131);
    const wet = hash(day * 3 + seed * 17) < 0.35; // some days are just wetter than others
    if (hour >= 4.5 && hour < 9 && hash(day * 11 + seed) < 0.3) return 'mist';
    if (r < (wet ? 0.18 : 0.05)) return 'storm';
    if (r < (wet ? 0.5 : 0.17)) return 'rain';
    if (r < (wet ? 0.75 : 0.35)) return 'overcast';
    if (r < 0.65) return 'fair';
    return 'clear';
  }

  get word() { return KINDS[this.kind].word; }
  get icon() { return KINDS[this.kind].icon; }
  get raining() { return this.rain > 0.3; }

  // how much harder it is for people to see you (1 = not at all)
  get hide() { return 1 - Math.min(0.35, this.rain * 0.25 + this.fog * 0.3); }

  update(dt) {
    const g = this.game, sky = g.sky;
    const prev = this.kind;
    this.kind = this.kindAt(sky.day, sky.hour);
    if (this.kind !== prev && g.playing && !g.underground) {
      const say = { rain: 'It\'s starting to rain.', storm: 'Thunder rolls over the hills. A storm is coming.', mist: 'A mist has come down over the valley.', clear: prev === 'rain' || prev === 'storm' ? 'The rain has passed.' : null, fair: prev === 'rain' || prev === 'storm' ? 'The rain eases off.' : null }[this.kind];
      if (say) g.ui.toast(say);
      if (this.kind === 'rain' || this.kind === 'storm') g.hints?.show('weather');
    }
    const K = KINDS[this.kind], k = Math.min(1, dt * 0.08);
    this.cloud += (K.cloud - this.cloud) * k;
    this.rain += (K.rain - this.rain) * k;
    this.fog += (K.fog - this.fog) * k;
    this.wind += (K.wind - this.wind) * k;
    if (this.rain > 0.3) this.rainedToday = Math.max(this.rainedToday, this.rain);
    // lightning in a storm
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.kind === 'storm' && this.rain > 0.6 && !g.underground) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = 6 + Math.random() * 16;
        this.flash = 1;
        const far = 0.4 + Math.random() * 2.2;
        setTimeout(() => g.audio.thunder?.(1 / (1 + far)), far * 1000);
      }
    }
    // the rain itself
    const show = this.rain > 0.04 && !g.underground && g.sky.inside < 0.6;
    this.lines.visible = show;
    if (show) {
      const c = g.camera.position, n = Math.floor(this.N * Math.min(1, this.rain * 1.1));
      const fall = 26 * dt, wx = this.wind * 3 * dt, len = 0.55 + this.rain * 0.35;
      const d = this.drops, p = this.pos;
      for (let i = 0; i < this.N; i++) {
        const j = i * 3;
        d[j + 1] -= fall; d[j] += wx;
        if (d[j + 1] < 0) { d[j + 1] += 30; d[j] = (Math.random() - 0.5) * 70; d[j + 2] = (Math.random() - 0.5) * 70; }
        if (d[j] > 35) d[j] -= 70;
        const o = i * 6;
        if (i >= n) { p[o] = p[o + 1] = p[o + 2] = p[o + 3] = p[o + 4] = p[o + 5] = 0; continue; }
        const x = c.x + d[j], y = c.y - 8 + d[j + 1], z = c.z + d[j + 2];
        p[o] = x; p[o + 1] = y; p[o + 2] = z;
        p[o + 3] = x - this.wind * 0.12; p[o + 4] = y + len; p[o + 5] = z;
      }
      this.lines.geometry.attributes.position.needsUpdate = true;
      this.lines.material.opacity = 0.25 + this.rain * 0.3;
    }
    g.audio.env.rain = g.underground ? 0 : this.rain * (1 - g.sky.inside * 0.6);
    g.audio.env.wind = this.wind;
  }

  // a new day: crops that were rained on yesterday got a drink
  newDay() {
    const r = this.rainedToday;
    this.rainedToday = 0;
    return r;
  }
}
