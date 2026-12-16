// Dijkstra router over a RoadGraph. Used ONLY for the SYNTHETIC graph (tests, demos, fallback when OSRM data is unavailable).
// Not a substitute for OSRM on real data: no turn restrictions, crude speeds, nearest-node snapping.
import { haversine } from '../geo.js';

const SPEED = { motorway: 22, trunk: 18, primary: 14, secondary: 11, tertiary: 9, residential: 6, service: 5, primary_link: 8 };
const SIGNAL_PENALTY_S = 30;

export class SyntheticRouter {
  constructor(graph) {
    if (!graph.isSynthetic) throw new Error('SyntheticRouter is only for the synthetic graph; use OsrmRouter for real OSM data');
    this.graph = graph;
    this.source = 'synthetic';
    this.signals = new Set(graph.meta.signal_nodes ?? []);
    this.adj = new Map();
    for (const w of graph.ways.values()) {
      const base = SPEED[w.tags.highway] ?? 7;
      const speed = w.bridge ? base * 1.15 : base; // a flyover avoids the junction
      for (let i = 1; i < w.nodes.length; i++) {
        const a = w.nodes[i - 1];
        const b = w.nodes[i];
        const len = haversine(graph.coord(a), graph.coord(b));
        this._add(a, b, w.id, len, speed);
        if (!w.oneway) this._add(b, a, w.id, len, speed);
      }
    }
  }
  _add(a, b, wayId, len, speed) {
    if (!this.adj.has(a)) this.adj.set(a, []);
    this.adj.get(a).push({ to: b, wayId, len, dur: len / speed });
  }
  nearestNode(p) {
    let best = null;
    let bd = Infinity;
    for (const [id, c] of this.graph.nodes) {
      const d = haversine(p, c);
      if (d < bd && this.adj.has(id)) { bd = d; best = id; }
    }
    return best;
  }
  async route(from, to, { avoidWays = new Set() } = {}) {
    const s = this.nearestNode(from);
    const t = this.nearestNode(to);
    const dist = new Map([[s, 0]]);
    const prev = new Map();
    const todo = [[0, s]]; // tiny graph: array as PQ
    while (todo.length) {
      todo.sort((a, b) => a[0] - b[0]);
      const [d, u] = todo.shift();
      if (u === t) break;
      if (d > (dist.get(u) ?? Infinity)) continue;
      for (const e of this.adj.get(u) ?? []) {
        if (avoidWays.has(e.wayId)) continue;
        const nd = d + e.dur + (this.signals.has(e.to) ? SIGNAL_PENALTY_S : 0);
        if (nd < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, nd); prev.set(e.to, { from: u, edge: e }); todo.push([nd, e.to]); }
      }
    }
    if (!prev.has(t) && s !== t) throw new Error('no route');
    const nodes = [t];
    const durations = [];
    for (let u = t; u !== s;) { const p = prev.get(u); nodes.push(p.from); durations.push(p.edge.dur); u = p.from; }
    nodes.reverse(); durations.reverse();
    return { nodes, durations, source: this.source };
  }
}
