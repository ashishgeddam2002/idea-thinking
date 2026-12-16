// Tiny in-process metrics: counters and sample histograms with exact percentiles (nearest-rank).
export class Samples {
  constructor(cap = 2_000_000) { this.a = []; this.cap = cap; }
  add(x) { if (this.a.length < this.cap) this.a.push(x); }
  summary() {
    const n = this.a.length;
    if (!n) return { n: 0 };
    const s = [...this.a].sort((x, y) => x - y);
    const q = (p) => s[Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1))];
    return { n, min: s[0], p50: q(0.5), p95: q(0.95), p99: q(0.99), max: s[n - 1], mean: s.reduce((a, b) => a + b, 0) / n };
  }
}
export class Metrics {
  constructor() { this.counters = new Map(); this.hist = new Map(); }
  inc(name, by = 1) { this.counters.set(name, (this.counters.get(name) ?? 0) + by); }
  observe(name, ms) { if (!this.hist.has(name)) this.hist.set(name, new Samples()); this.hist.get(name).add(ms); }
  snapshot() {
    return {
      counters: Object.fromEntries(this.counters),
      latency_ms: Object.fromEntries([...this.hist].map(([k, v]) => [k, v.summary()])),
    };
  }
  reset() { this.counters.clear(); this.hist.clear(); }
}
