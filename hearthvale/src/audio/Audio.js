// Fully synthesised audio: wind, birdsong, crickets, water, footsteps, work sounds (chopping, mining,
// hammering, doors) and a generative lute-and-drone score. No sound files required.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

export class Audio {
  constructor() {
    this.ctx = null;
    this.volumes = { master: 0.8, music: 0.5, sfx: 0.9 };
    this.env = { wind: 0.3, day: 1, forest: 0, water: 0, cave: 0, town: 0, altitude: 0 };
    this.nextBird = 0; this.nextCricket = 0; this.nextDrip = 0; this.nextPhrase = 8;
  }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = this.volumes.master; this.master.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.gain.value = this.volumes.sfx; this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = this.volumes.music * 0.6; this.music.connect(this.master);
    // simple feedback-delay "reverb" shared by music and cave
    this.verb = ctx.createDelay(1.0); this.verb.delayTime.value = 0.23;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    this.verb.connect(lp); lp.connect(fb); fb.connect(this.verb);
    this.verbOut = ctx.createGain(); this.verbOut.gain.value = 0.35;
    lp.connect(this.verbOut); this.verbOut.connect(this.master);

    // noise buffer
    const len = ctx.sampleRate * 3;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown-ish
    this.whiteBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const wd = this.whiteBuf.getChannelData(0);
    for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;

    // wind bed
    this.windSrc = this.loopNoise(this.noiseBuf);
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 500; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.windSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.sfx);
    // water bed
    this.waterSrc = this.loopNoise(this.whiteBuf);
    this.waterFilter = ctx.createBiquadFilter(); this.waterFilter.type = 'lowpass'; this.waterFilter.frequency.value = 900;
    this.waterGain = ctx.createGain(); this.waterGain.gain.value = 0;
    this.waterSrc.connect(this.waterFilter); this.waterFilter.connect(this.waterGain); this.waterGain.connect(this.sfx);
    // rain bed: a hiss with a patter in it
    this.rainSrc = this.loopNoise(this.whiteBuf);
    this.rainFilter = ctx.createBiquadFilter(); this.rainFilter.type = 'bandpass'; this.rainFilter.frequency.value = 2600; this.rainFilter.Q.value = 0.4;
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
    this.rainSrc.connect(this.rainFilter); this.rainFilter.connect(this.rainGain); this.rainGain.connect(this.sfx);
    // cave drone
    this.drone = ctx.createOscillator(); this.drone.type = 'sine'; this.drone.frequency.value = 55;
    this.droneGain = ctx.createGain(); this.droneGain.gain.value = 0;
    this.drone.connect(this.droneGain); this.droneGain.connect(this.sfx); this.drone.start();
    this.ksCache = new Map();
  }

  loopNoise(buf) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s;
  }

  setVolumes(v) {
    Object.assign(this.volumes, v);
    if (!this.ctx) return;
    this.master.gain.value = this.volumes.master;
    this.music.gain.value = this.volumes.music * 0.6;
    this.sfx.gain.value = this.volumes.sfx;
  }

  // ---- one-shots ----
  footstep(surface, intensity = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    const cfg = {
      grass: ['lowpass', 900, 0.13, 0.12], dirt: ['lowpass', 1300, 0.16, 0.1], gravel: ['bandpass', 2600, 0.22, 0.1],
      stone: ['bandpass', 1800, 0.18, 0.06], wood: ['bandpass', 500, 0.3, 0.09], snow: ['lowpass', 1600, 0.2, 0.18],
      sand: ['lowpass', 2000, 0.12, 0.14], water: ['bandpass', 900, 0.3, 0.22],
    }[surface] || ['lowpass', 1000, 0.15, 0.1];
    f.type = cfg[0]; f.frequency.value = cfg[1] * (0.85 + Math.random() * 0.3); f.Q.value = surface === 'wood' ? 3 : 0.8;
    const peak = cfg[2] * intensity;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + cfg[3]);
    src.connect(f); f.connect(g); g.connect(this.sfx);
    if (this.env.cave > 0.5) g.connect(this.verb);
    src.start(t, Math.random() * 0.5, cfg[3] + 0.05);
    if (surface === 'wood') this.tone(110 + Math.random() * 30, 0.08, 0.05, 'triangle');
  }

  tone(freq, dur, vol, type = 'sine', dest) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  swoosh() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(3000, t + 0.18);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.06); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(t, 0, 0.35);
  }

  splash() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(t, 0, 0.7);
  }

  hit() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(t, Math.random(), 0.2);
    this.tone(90, 0.15, 0.2, 'sine');
  }
  clang() { [880, 1320, 2100].forEach((f, i) => this.tone(f * (0.95 + Math.random() * 0.1), 0.35 - i * 0.08, 0.08, 'triangle')); }
  coins() { [1800, 2200, 2600].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 0.05, 'triangle'), i * 60)); }
  growl(big) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(big ? 60 : 110, t); o.frequency.linearRampToValueAtTime(big ? 45 : 80, t + 0.8);
    f.type = 'lowpass'; f.frequency.value = big ? 300 : 600;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(big ? 0.25 : 0.12, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(f); f.connect(g); g.connect(this.sfx); g.connect(this.verb); o.start(t); o.stop(t + 1);
  }

  noiseHit(freq, dur, vol, type = 'bandpass', q = 1.5) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  chop() { this.noiseHit(900 + Math.random() * 300, 0.12, 0.5, 'bandpass', 2); this.tone(180 + Math.random() * 40, 0.12, 0.18, 'triangle'); }
  mine() { this.noiseHit(2600, 0.09, 0.35, 'bandpass', 3); [1400, 2300].forEach((f) => this.tone(f * (0.9 + Math.random() * 0.2), 0.18, 0.05, 'triangle')); }
  knock() { this.noiseHit(500, 0.08, 0.4, 'bandpass', 3); this.tone(140, 0.1, 0.15, 'square'); }
  thud(v = 1) { this.noiseHit(220, 0.2, 0.35 * v, 'lowpass', 1); this.tone(70, 0.2, 0.2 * v, 'sine'); }
  crash() { this.noiseHit(300, 0.9, 0.6, 'lowpass', 0.7); this.tone(55, 0.8, 0.3, 'sine'); }
  door(open) { this.noiseHit(open ? 700 : 400, 0.25, 0.2, 'bandpass', 4); if (!open) this.tone(110, 0.12, 0.12, 'square'); }
  pop() { this.tone(500 + Math.random() * 200, 0.08, 0.06, 'sine'); }
  craft() { this.knock(); setTimeout(() => this.knock(), 140); setTimeout(() => this.tone(660, 0.2, 0.05, 'triangle'), 300); }
  ding() { this.tone(1320, 0.5, 0.06, 'sine'); setTimeout(() => this.tone(1760, 0.6, 0.05, 'sine'), 120); }
  eat() { for (let i = 0; i < 3; i++) setTimeout(() => this.noiseHit(1500, 0.06, 0.15, 'bandpass', 2), i * 120); }
  plop() { this.noiseHit(800, 0.25, 0.25, 'lowpass', 1); }

  // thunder: a crack close by, a long rumble far off
  thunder(near = 0.5) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400 + near * 1600, t); f.frequency.exponentialRampToValueAtTime(90, t + 3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * near + 0.15, t + 0.05 + (1 - near) * 0.4); g.gain.exponentialRampToValueAtTime(0.0005, t + 3.5 + (1 - near) * 2);
    s.connect(f); f.connect(g); g.connect(this.sfx); g.connect(this.verb); s.start(t, Math.random() * 1.5); s.stop(t + 6);
  }

  chime() { [0, 4, 7, 12].forEach((s, i) => setTimeout(() => this.pluck(62 + s, 0.25, true), i * 110)); }

  bird() {
    const ctx = this.ctx, t = ctx.currentTime;
    const base = 2200 + Math.random() * 2200;
    const n = 2 + Math.floor(Math.random() * 5);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.sfx); }
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      const st = t + i * (0.09 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), st);
      o.frequency.exponentialRampToValueAtTime(base * (Math.random() < 0.5 ? 1.5 : 0.7), st + 0.07);
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.025, st + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, st + 0.08);
      o.connect(g); g.connect(pan || this.sfx); o.start(st); o.stop(st + 0.1);
    }
  }

  cricket() {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.frequency.value = 4200 + Math.random() * 600;
    lfo.frequency.value = 28; lg.gain.value = 0.012;
    lfo.connect(lg); lg.connect(g.gain);
    g.gain.value = 0.0;
    g.gain.setValueAtTime(0.012, t); g.gain.setValueAtTime(0, t + 0.35 + Math.random() * 0.3);
    o.connect(g); g.connect(this.sfx);
    o.start(t); lfo.start(t); o.stop(t + 0.8); lfo.stop(t + 0.8);
  }

  drip() {
    const f = 900 + Math.random() * 900;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.05);
    g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.15);
    o.connect(g); g.connect(this.sfx); g.connect(this.verb); o.start(t); o.stop(t + 0.2);
  }

  // Karplus-Strong plucked string
  ksBuffer(midi) {
    if (this.ksCache.has(midi)) return this.ksCache.get(midi);
    const ctx = this.ctx, sr = ctx.sampleRate;
    const f = NOTE(midi), N = Math.round(sr / f), len = Math.floor(sr * 2.4);
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0;
    for (let i = 0; i < len; i++) {
      const nxt = (p + 1) % N;
      const v = ring[p];
      ring[p] = (v + ring[nxt]) * 0.4965;
      d[i] = v * 0.5;
      p = nxt;
    }
    this.ksCache.set(midi, buf);
    return buf;
  }

  pluck(midi, vol = 0.3, sfx = false) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.ksBuffer(midi);
    const g = ctx.createGain(); g.gain.value = vol;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200;
    s.connect(f); f.connect(g); g.connect(sfx ? this.sfx : this.music); g.connect(this.verb);
    s.start(t);
  }

  playPhrase() {
    const root = 50 + [0, 2, -2, 5][Math.floor(Math.random() * 4)]; // D-ish
    const ctx = this.ctx;
    // drone on root + fifth
    const t = ctx.currentTime;
    for (const iv of [0, 7]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = NOTE(root - 12 + iv);
      f.type = 'lowpass'; f.frequency.value = 500;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 3); g.gain.linearRampToValueAtTime(0, t + 14);
      o.connect(f); f.connect(g); g.connect(this.music); o.start(t); o.stop(t + 14.5);
    }
    // melody: a random walk through the dorian scale with arpeggiated chords
    let deg = 7 + Math.floor(Math.random() * 3);
    const notes = 10 + Math.floor(Math.random() * 10);
    let time = 0.4;
    for (let i = 0; i < notes; i++) {
      deg += [-2, -1, -1, 1, 1, 2, 0, 3, -3][Math.floor(Math.random() * 9)];
      deg = Math.max(3, Math.min(13, deg));
      const midi = root + 12 + DORIAN[deg % 7] + Math.floor(deg / 7) * 12 - 12;
      const dur = [0.32, 0.32, 0.64, 0.64, 0.96][Math.floor(Math.random() * 5)];
      setTimeout(() => {
        if (!this.ctx) return;
        this.pluck(midi, 0.22);
        if (i % 4 === 0) { this.pluck(midi - 12, 0.12); setTimeout(() => this.pluck(midi - 5, 0.08), 90); }
      }, time * 1000);
      time += dur;
    }
  }

  update(dt) {
    if (!this.ctx) return;
    const e = this.env, now = this.ctx.currentTime;
    const outside = 1 - e.cave;
    const wind = outside * (0.05 + e.altitude * 0.25 + e.wind * 0.08);
    this.windGain.gain.setTargetAtTime(wind, now, 0.8);
    this.windFilter.frequency.setTargetAtTime(Math.max(120, 420 + 180 * Math.sin(now * 0.13) + 120 * Math.sin(now * 0.37) + e.altitude * 400), now, 0.5);
    this.waterGain.gain.setTargetAtTime(e.water * 0.11 * outside, now, 0.5);
    this.droneGain.gain.setTargetAtTime(e.cave * 0.035, now, 1.0);
    this.rainGain.gain.setTargetAtTime((e.rain || 0) * 0.16 * outside, now, 0.6);
    this.time = (this.time || 0) + dt;
    if (outside > 0.5) {
      if (e.day > 0.5 && (e.rain || 0) < 0.3 && this.time > this.nextBird) {
        if (Math.random() < 0.3 + e.forest * 0.7) this.bird();
        this.nextBird = this.time + 1.2 + Math.random() * (5 - e.forest * 3);
      }
      if (e.day < 0.4 && this.time > this.nextCricket) { this.cricket(); this.nextCricket = this.time + 0.4 + Math.random() * 1.4; }
    } else if (this.time > this.nextDrip) { this.drip(); this.nextDrip = this.time + 0.6 + Math.random() * 3; }
    if (this.volumes.music > 0 && this.time > this.nextPhrase) {
      this.playPhrase();
      this.nextPhrase = this.time + 35 + Math.random() * 50;
    }
  }
}
