// Plays a recording at whatever speed the scene is running at: slowed, held still, or backwards, a grain at a time.
const GRAIN = 4096, HOP = GRAIN / 2;
class Elastic extends AudioWorkletProcessor {
  constructor() {
    super(); this.data = null; this.pos = 0; this.rate = 0; this.on = 0; this.level = 0; this.count = HOP; this.a = { at: 0, pitch: 0, n: GRAIN }; this.b = { at: 0, pitch: 0, n: GRAIN };
    this.window = Float32Array.from({ length: GRAIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / GRAIN));
    this.port.onmessage = ({ data: m }) => { if (m.data) this.data = m.data; if (m.t !== undefined) { const at = m.t * sampleRate, off = at - this.pos; this.pos = Math.abs(off) > sampleRate * 0.25 ? at : this.pos + off * 0.25; this.rate = m.rate; } if (m.on !== undefined) this.on = m.on; };
  }
  begin() { // the next grain carries on where the last one would have gone, unless the scene has moved away from it
    const r = this.rate, pitch = r > 0.9 && r < 1.1 ? 1 : Math.sign(r || 1) * Math.max(0.3, Math.abs(r)) ** 0.42; const next = this.b.at + HOP * this.b.pitch, same = this.b.n < GRAIN && pitch === this.b.pitch && Math.abs(this.pos - next) < sampleRate * (pitch === 1 ? 0.03 : 0.012);
    this.a = this.b; this.b = { at: same ? next : this.pos + (pitch === 1 ? 0 : (Math.random() - 0.5) * 900), pitch, n: 0 };
  }
  read(ch, p) { const i = Math.floor(p); if (i < 0 || i >= ch.length - 1) return 0; const f = p - i; return ch[i] * (1 - f) + ch[i + 1] * f; }
  process(_, [out]) {
    if (!this.data) return true; const [L, R] = this.data, w = this.window; if (this.on === 0 && this.level < 1e-4) return true;
    for (let i = 0; i < out[0].length; i++) {
      if (this.count++ >= HOP) { this.count = 1; this.begin(); } this.pos += this.rate; this.level += (this.on - this.level) * 0.00012; let l = 0, r = 0;
      for (const g of [this.a, this.b]) if (g.n < GRAIN) { const p = g.at + g.n * g.pitch, k = w[g.n++]; l += this.read(L, p) * k; r += this.read(R, p) * k; }
      out[0][i] = l * this.level; if (out[1]) out[1][i] = r * this.level;
    }
    return true;
  }
}
registerProcessor('elastic', Elastic);
