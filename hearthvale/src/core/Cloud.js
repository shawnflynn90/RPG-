// A copy of your save kept with your Claude account, when the game runs as a Claude artifact. Browsers often
// clear (or refuse) the storage of a page shown inside another site, so the browser's own save alone can vanish;
// this one doesn't. The save is gzipped and split into a few documents in your private space (nobody else, the
// artifact's owner included, can read it). Two slots take turns, so a save cut off half way never spoils the last
// good one. Everywhere else (the desktop copy, a local server) this simply stays off.
const CHUNK = 180000; // characters of base64 per document (documents hold up to 256 KiB)

const within = (p, ms = 12000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function gzip(str) {
  const buf = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  let bin = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function gunzip(b64) {
  const bin = atob(b64), b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

export class Cloud {
  constructor() {
    this.on = false;
    this.busy = false;
    this.ready = this.init();
  }

  async init() {
    try {
      if (!window.claude?.use || typeof CompressionStream === 'undefined') return false;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return false;
      const uid = await user.id();
      if (!uid) return false;
      this.db = db; this.base = `data/users/${uid}`;
      this.on = true;
      return true;
    } catch { return false; }
  }

  meta() { return this.db.doc(`${this.base}/save`); }

  // just when the last cloud save was made (and how big), without fetching it
  async peek() {
    if (!this.on) return null;
    try { const s = await within(this.meta().get()); return s.exists ? s.data() : null; } catch { return null; }
  }

  async save(str, at) {
    if (!this.on || this.busy) return false;
    this.busy = true;
    try {
      const packed = await gzip(str);
      const m = await this.peek();
      const slot = m?.slot === 'a' ? 'b' : 'a';
      const n = Math.ceil(packed.length / CHUNK);
      for (let k = 0; k < n; k++) await within(this.db.doc(`${this.base}/${slot}${k}`).set({ d: packed.slice(k * CHUNK, (k + 1) * CHUNK) }));
      await within(this.meta().set({ slot, n, at, size: str.length }));
      this.last = Date.now();
      this.error = null;
      return true;
    } catch (e) {
      this.error = e?.code || e?.message || 'failed';
      return false;
    } finally { this.busy = false; }
  }

  async load() {
    const m = await this.peek();
    if (!m) return null;
    let packed = '';
    for (let k = 0; k < m.n; k++) {
      const s = await within(this.db.doc(`${this.base}/${m.slot}${k}`).get());
      if (!s.exists) return null;
      packed += s.data().d;
    }
    return { str: await gunzip(packed), at: m.at };
  }
}
