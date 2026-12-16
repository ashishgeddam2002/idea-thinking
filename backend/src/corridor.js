// Route plan + corridor builder.
//  RoutePlan  : a routed path as a polyline with per-edge OSM way info (way id, layer, bridge, tunnel, oneway) and durations.
//  buildCorridor: from the ambulance position, speed and plan -> the next 300-800 m as road segments with direction and ETA.
import { haversine, bearing, interpolate, distToPolyline, angleDiff } from './geo.js';

export const LOOKAHEAD_MIN_M = 300;
export const LOOKAHEAD_MAX_M = 800;
export const HORIZON_S = 60; // matches the 30-60 s time-to-arrival window of the alert spec
export const MAX_SEG_LEN_M = 120; // keep `dir` meaningful on curves
export const MAX_SEG_TURN_DEG = 30;
export const OFF_ROUTE_M = 50;
const RESTART_SPEED_CAP = 8; // m/s: when (almost) stopped, ETA uses min(route edge speed, this)

export class RoutePlan {
  /** @param {import('./graph.js').RoadGraph} graph @param {{nodes:number[], durations:number[], source:string}} route */
  constructor(graph, route) {
    this.source = route.source;
    this.createdMs = Date.now();
    this.pts = [];
    this.edges = []; // edge i joins pts[i] and pts[i+1]
    const ids = route.nodes.filter((id) => graph.coord(id));
    this.unmappedNodes = route.nodes.length - ids.length;
    for (const id of ids) this.pts.push(graph.coord(id));
    this.cum = [0];
    let missing = 0;
    for (let i = 1; i < ids.length; i++) {
      const len = haversine(this.pts[i - 1], this.pts[i]);
      this.cum.push(this.cum[i - 1] + len);
      const way = graph.wayForEdge(ids[i - 1], ids[i]);
      if (!way) missing++;
      const dur = route.durations[i - 1];
      this.edges.push({
        len,
        speed: dur > 0 ? len / dur : null,
        way,
        // direction of travel along this way: true if route follows the way's node order
        fwd: way ? way.nodes.indexOf(ids[i - 1]) < way.nodes.indexOf(ids[i]) : true,
      });
    }
    this.total = this.cum[this.cum.length - 1];
    this.edgesWithoutWay = missing; // coverage metric: edges for which the way index had no match
  }

  /** Project a position onto the plan: { s (m along plan), dist (m off route), edge index }. */
  locate(pos, hintEdge = 0) {
    // search a window around the hint first (positions move forward), fall back to the whole route
    const lo = Math.max(0, hintEdge - 5);
    const hi = Math.min(this.pts.length, hintEdge + 60);
    let r = distToPolyline(pos, this.pts.slice(lo, hi));
    let base = lo;
    if (r.i < 0 || r.dist > OFF_ROUTE_M) { r = distToPolyline(pos, this.pts); base = 0; }
    const e = base + r.i;
    return { s: this.cum[e] + r.t * this.edges[e].len, dist: r.dist, edge: e };
  }
}

const r1 = (x) => Math.round(x * 10) / 10;
const r5 = (x) => Math.round(x * 1e5) / 1e5;

/**
 * @param {RoutePlan} plan
 * @param {{lat:number, lon:number, speed_mps:number, heading_deg?:number}} pos
 * @returns {null | { offRoute:true, dist:number } | { segments:object[], lookahead_m:number, s_amb:number, edge:number, remaining_m:number }}
 */
export function buildCorridor(plan, pos, { hintEdge = 0 } = {}) {
  if (plan.edges.length === 0) return null;
  const loc = plan.locate([pos.lat, pos.lon], hintEdge);
  if (loc.dist > OFF_ROUTE_M) return { offRoute: true, dist: loc.dist };

  const vMeas = Math.max(0, Math.min(40, pos.speed_mps ?? 0));
  const lookahead = Math.max(LOOKAHEAD_MIN_M, Math.min(LOOKAHEAD_MAX_M, vMeas * HORIZON_S));
  const sStart = loc.s;
  const sEnd = Math.min(plan.total, sStart + lookahead);

  const segments = [];
  let cur = null;
  let t = 0; // ETA clock (s) at the current position along the walk

  const flush = () => {
    if (!cur) return;
    const pts = cur.pts;
    const len = cur.s1 - cur.s0;
    if (len > 0.5) {
      const w = cur.edge.way;
      segments.push({
        way_id: w ? w.id : 0, // 0 = no OSM way matched: the phone must not alert on it
        layer: w ? w.layer : null,
        layer_src: w ? w.layer_src : 'unknown',
        bridge: w ? w.bridge : false,
        tunnel: w ? w.tunnel : false,
        oneway: w ? w.oneway : false,
        dir: Math.round(bearing(pts[0], pts[pts.length - 1])) % 360,
        s0_m: Math.round(cur.s0 - sStart),
        s1_m: Math.round(cur.s1 - sStart),
        eta_s: r1(cur.t0),
        eta_end_s: r1(cur.t1),
        geom: pts.map((p) => [r5(p[0]), r5(p[1])]),
      });
    }
    cur = null;
  };

  for (let e = loc.edge; e < plan.edges.length; e++) {
    const edge = plan.edges[e];
    let pS = Math.max(plan.cum[e], sStart); // start of the part of this edge still to emit
    const eS1 = Math.min(plan.cum[e + 1], sEnd);
    if (eS1 - pS <= 0.01) { if (plan.cum[e] >= sEnd) break; continue; }
    const v = vMeas >= 2 ? vMeas : Math.min(edge.speed ?? RESTART_SPEED_CAP, RESTART_SPEED_CAP);
    // An edge is cut into pieces so that no segment exceeds MAX_SEG_LEN_M (long OSM edges on straight roads are common).
    while (eS1 - pS > 0.01) {
      const room = cur ? MAX_SEG_LEN_M - (cur.s1 - cur.s0) : MAX_SEG_LEN_M;
      const sameWay = cur && cur.edge.way?.id === edge.way?.id;
      const a0 = interpolate(plan.pts[e], plan.pts[e + 1], (pS - plan.cum[e]) / edge.len);
      const edgeBearing = bearing(plan.pts[e], plan.pts[e + 1]);
      const turned = cur && angleDiff(edgeBearing, cur.bearing0) > MAX_SEG_TURN_DEG;
      if (!cur || !sameWay || turned || room <= 0.5) {
        flush();
        cur = { edge, pts: [a0], s0: pS, s1: pS, t0: t, t1: t, bearing0: edgeBearing };
      }
      const take = Math.min(eS1, pS + (MAX_SEG_LEN_M - (cur.s1 - cur.s0)));
      const bb = interpolate(plan.pts[e], plan.pts[e + 1], (take - plan.cum[e]) / edge.len);
      cur.pts.push(bb);
      t += (take - pS) / Math.max(v, 0.5);
      cur.s1 = take;
      cur.t1 = t;
      pS = take;
    }
    if (plan.cum[e + 1] >= sEnd) break;
  }
  flush();
  return { segments, lookahead_m: Math.round(sEnd - sStart), s_amb: sStart, edge: loc.edge, remaining_m: Math.round(plan.total - sStart), off_dist: loc.dist };
}
