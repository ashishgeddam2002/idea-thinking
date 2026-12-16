// Road graph = OSM ways (with the tags the corridor needs) + node coordinates.
// Loaded from JSON: { meta, nodes: [[id, lat, lon], ...], ways: [{ id, nodes: [id...], tags: {...} }] }.
// Two sources share this schema: the REAL Hyderabad index built from an OSM extract (scripts/build_way_index.js),
// and the checked-in SYNTHETIC graph (data/synthetic_graph.json, meta.source === "SYNTHETIC").
import fs from 'node:fs';
import zlib from 'node:zlib';
import { projectOnSegment, bearing, angleDiff } from './geo.js';

const FALSEY = new Set(['no', 'false', '0', '']);
const truthyTag = (v) => v !== undefined && !FALSEY.has(String(v).toLowerCase());

/** OSM layer semantics: explicit layer tag wins; bridge => +1 and tunnel => -1 when untagged (flagged 'inferred'); else 0. */
export function effectiveLayer(tags) {
  const bridge = truthyTag(tags.bridge);
  const tunnel = truthyTag(tags.tunnel) && String(tags.tunnel) !== 'building_passage';
  if (tags.layer !== undefined) {
    const n = Number(String(tags.layer).trim());
    if (Number.isInteger(n)) return { layer: n, layer_src: 'tag', bridge, tunnel };
    return { layer: null, layer_src: 'unknown', bridge, tunnel }; // e.g. "1;2": do not guess
  }
  if (bridge) return { layer: 1, layer_src: 'inferred', bridge, tunnel };
  if (tunnel) return { layer: -1, layer_src: 'inferred', bridge, tunnel };
  return { layer: 0, layer_src: 'default', bridge, tunnel };
}

export function isOneway(tags) {
  const o = String(tags.oneway ?? '').toLowerCase();
  if (o === 'yes' || o === 'true' || o === '1' || o === '-1') return true;
  return tags.junction === 'roundabout' || tags.highway === 'motorway';
}

export class RoadGraph {
  constructor(doc) {
    this.meta = doc.meta ?? {};
    this.nodes = new Map(); // id -> [lat, lon]
    for (const [id, lat, lon] of doc.nodes) this.nodes.set(id, [lat, lon]);
    this.ways = new Map(); // id -> { id, nodes, tags, ...layerinfo, oneway }
    this.edgeToWay = new Map(); // "a,b" (both orders) -> way id
    for (const w of doc.ways) {
      const info = { id: w.id, nodes: w.nodes, tags: w.tags ?? {}, ...effectiveLayer(w.tags ?? {}), oneway: isOneway(w.tags ?? {}) };
      this.ways.set(w.id, info);
      for (let i = 1; i < w.nodes.length; i++) {
        const a = w.nodes[i - 1];
        const b = w.nodes[i];
        if (!this.edgeToWay.has(`${a},${b}`)) this.edgeToWay.set(`${a},${b}`, w.id);
        if (!this.edgeToWay.has(`${b},${a}`)) this.edgeToWay.set(`${b},${a}`, w.id);
      }
    }
    this._grid = null;
  }

  static load(file) {
    let buf = fs.readFileSync(file);
    if (file.endsWith('.gz')) buf = zlib.gunzipSync(buf);
    return new RoadGraph(JSON.parse(buf.toString('utf8')));
  }

  get isSynthetic() { return this.meta.source === 'SYNTHETIC'; }
  coord(id) { return this.nodes.get(id); }
  wayForEdge(a, b) { const id = this.edgeToWay.get(`${a},${b}`); return id === undefined ? null : this.ways.get(id); }

  /** Lazy 150 m grid over way segments; used by the on-phone matching simulation, not by the server hot path. */
  _buildGrid() {
    const CELL = 0.0015; // ~165 m in latitude
    const grid = new Map();
    const key = (la, lo) => `${Math.floor(la / CELL)},${Math.floor(lo / CELL)}`;
    for (const w of this.ways.values()) {
      for (let i = 1; i < w.nodes.length; i++) {
        const a = this.nodes.get(w.nodes[i - 1]);
        const b = this.nodes.get(w.nodes[i]);
        if (!a || !b) continue;
        const la0 = Math.floor(Math.min(a[0], b[0]) / CELL);
        const la1 = Math.floor(Math.max(a[0], b[0]) / CELL);
        const lo0 = Math.floor(Math.min(a[1], b[1]) / CELL);
        const lo1 = Math.floor(Math.max(a[1], b[1]) / CELL);
        for (let x = la0; x <= la1; x++) for (let y = lo0; y <= lo1; y++) {
          const k = `${x},${y}`;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push([w.id, i - 1]);
        }
      }
    }
    this._grid = { grid, CELL, key };
  }

  /**
   * Candidate way segments near a point: [{ way, idx, dist, dir_fwd }], nearest first.
   * dir_fwd = bearing of the segment in way-node order.
   */
  nearbySegments(p, maxDist = 40) {
    if (!this._grid) this._buildGrid();
    const { grid, CELL } = this._grid;
    const out = [];
    const seen = new Set();
    const cx = Math.floor(p[0] / CELL);
    const cy = Math.floor(p[1] / CELL);
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) {
      for (const [wid, i] of grid.get(`${x},${y}`) ?? []) {
        const k = `${wid}:${i}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const w = this.ways.get(wid);
        const a = this.nodes.get(w.nodes[i]);
        const b = this.nodes.get(w.nodes[i + 1]);
        const r = projectOnSegment(p, a, b);
        if (r.dist <= maxDist) out.push({ way: w, idx: i, dist: r.dist, dir_fwd: bearing(a, b) });
      }
    }
    return out.sort((u, v) => u.dist - v.dist);
  }

  /**
   * Snap like the driver app would: nearest way segment that agrees with the phone heading (<= 60 deg, either way for two-way roads;
   * one-way roads only in their direction), restricted to the phone's own layer. layer === null (unknown) -> returns null (fail silent).
   */
  snap(p, heading, layer, maxDist = 30) {
    if (layer === null || layer === undefined) return null;
    for (const c of this.nearbySegments(p, maxDist)) {
      if (c.way.layer !== layer) continue;
      const fwd = angleDiff(heading, c.dir_fwd) <= 60;
      const rev = angleDiff(heading, (c.dir_fwd + 180) % 360) <= 60;
      if (fwd || (rev && !c.way.oneway)) return { wayId: c.way.id, idx: c.idx, dist: c.dist };
    }
    return null;
  }
}
