// The corridor engine: verified crew report in -> route plan -> corridor -> signed -> published to geohash topics.
// The server never receives or stores any driver/rider location: the only inputs are signed ambulance reports.
import { RoutePlan, buildCorridor } from './corridor.js';
import { signMessage, verifyMessage } from './sign.js';
import { cellsForPoints, geohashEncode, haversine } from './geo.js';
import { Metrics } from './metrics.js';

export const STATES = new Set(['EMERGENCY_RUN', 'ENDED', 'CANCELLED']);
export const CELL_PRECISION = 5; // ~4.9 x 4.7 km at Hyderabad's latitude (computed from the cell bounds)
export const TOPIC_PREFIX = 'corridor/v1/';
const CREW_KEYS = new Set(['v', 'vehicle', 'seq', 't_ms', 'state', 'siren', 'pos', 'dest']);
const POS_KEYS = new Set(['lat', 'lon', 'speed_mps', 'heading_deg']);
const hr = () => Number(process.hrtime.bigint()) / 1e6; // ms, monotonic

function validateCrew(p) {
  for (const k of Object.keys(p)) if (!CREW_KEYS.has(k)) return `unexpected_field:${k}`; // allowlist: no patient/crew-identity fields can slip in
  if (p.v !== 1) return 'bad_version';
  if (!STATES.has(p.state)) return 'bad_state';
  if (typeof p.siren !== 'boolean') return 'bad_siren';
  const pos = p.pos;
  if (!pos || typeof pos !== 'object') return 'bad_pos';
  for (const k of Object.keys(pos)) if (!POS_KEYS.has(k)) return `unexpected_field:pos.${k}`;
  if (!(pos.lat >= -90 && pos.lat <= 90 && pos.lon >= -180 && pos.lon <= 180)) return 'bad_pos';
  if (!(pos.speed_mps >= 0 && pos.speed_mps <= 70)) return 'bad_speed';
  if (!(pos.heading_deg >= 0 && pos.heading_deg <= 360)) return 'bad_heading';
  if (p.dest !== undefined) {
    if (!p.dest || !(p.dest.lat >= -90 && p.dest.lat <= 90 && p.dest.lon >= -180 && p.dest.lon <= 180) || Object.keys(p.dest).some((k) => k !== 'lat' && k !== 'lon')) return 'bad_dest';
  }
  return null;
}

export class Engine {
  /**
   * @param {object} o
   * @param {import('./graph.js').RoadGraph} o.graph
   * @param {{route:Function, source:string}} o.router
   * @param {import('./registry.js').CrewRegistry} o.registry
   * @param {{kid:string, privateKey:object}} o.signer current server signing key
   * @param {(topic:string, payload:string)=>Promise<void>} o.publish
   */
  constructor({ graph, router, registry, signer, publish, ttlS = 10, now = Date.now, metrics = new Metrics() }) {
    Object.assign(this, { graph, router, registry, signer, publishFn: publish, ttlS, now, metrics });
    this.runs = new Map(); // vehicle -> { plan, dest, hint, seq, busy, pending }
    this.latest = new Map(); // vehicle -> { raw, cells, expiresMs, state }
    this.lastSeqOut = 0;
  }

  /** Verify + freshness checks are synchronous and cheap; corridor work is queued per vehicle (latest report wins). */
  ingest(raw) {
    const t0 = hr();
    const nowMs = this.now();
    const v = verifyMessage(raw, this.registry.resolveKey);
    if (!v.ok) { this.metrics.inc(`rejected.${v.reason}`); return Promise.resolve({ ok: false, reason: v.reason }); }
    const p = v.payload;
    const bad = validateCrew(p);
    if (bad) { this.metrics.inc('rejected.invalid'); return Promise.resolve({ ok: false, reason: 'invalid', detail: bad }); }
    const fresh = this.registry.checkFresh(p, nowMs);
    if (!fresh.ok) { this.metrics.inc(`rejected.${fresh.reason}`); return Promise.resolve({ ok: false, reason: fresh.reason }); }
    this.metrics.observe('verify_ms', hr() - t0);
    return this._schedule(p, t0);
  }

  _schedule(p, t0) {
    let run = this.runs.get(p.vehicle);
    if (!run) { run = { plan: null, dest: null, hint: 0, busy: false, pending: null }; this.runs.set(p.vehicle, run); }
    if (run.busy) {
      // A report is already being processed (e.g. waiting on OSRM). Keep only the newest; older queued one is superseded.
      return new Promise((resolve) => {
        if (run.pending) { this.metrics.inc('superseded'); run.pending.resolve({ ok: true, dropped: 'superseded' }); }
        run.pending = { p, t0, resolve };
      });
    }
    return this._process(run, p, t0);
  }

  async _process(run, p, t0) {
    run.busy = true;
    let result;
    try { result = await this._build(run, p, t0); } catch (e) { this.metrics.inc('errors'); result = { ok: false, reason: 'internal', detail: String(e.message ?? e) }; }
    run.busy = false;
    if (run.pending) {
      const nxt = run.pending; run.pending = null;
      this._process(run, nxt.p, nxt.t0).then(nxt.resolve);
    }
    return result;
  }

  async _build(run, p, t0) {
    if (p.state !== 'EMERGENCY_RUN') return this._terminal(run, p, t0);

    // ---- route prediction (reuse the plan while the ambulance stays on it) ----
    const here = [p.pos.lat, p.pos.lon];
    const dest = p.dest ? [p.dest.lat, p.dest.lon] : run.dest;
    if (!dest) { this.metrics.inc('rejected.no_dest'); return { ok: false, reason: 'no_dest' }; }
    const destChanged = run.dest && haversine(run.dest, dest) > 5;
    let needRoute = !run.plan || destChanged;
    let rerouted = false;
    let corr = null;
    if (!needRoute) {
      corr = this._corridor(run.plan, p.pos, run.hint);
      if (!corr || corr.offRoute) needRoute = true;
    }
    if (needRoute) {
      const tr = hr();
      let route;
      try { route = await this.router.route(here, dest); } catch (e) { this.metrics.inc('route_failed'); return { ok: false, reason: 'route_failed', detail: String(e.message ?? e) }; }
      this.metrics.observe('route_ms', hr() - tr);
      this.metrics.inc('reroutes');
      rerouted = true;
      run.plan = new RoutePlan(this.graph, route);
      run.dest = dest;
      run.hint = 0;
      this.metrics.inc('edges_without_way', run.plan.edgesWithoutWay);
      this.metrics.inc('edges_total', run.plan.edges.length);
      corr = this._corridor(run.plan, p.pos, 0);
      if (!corr || corr.offRoute) { this.metrics.inc('off_route'); return { ok: false, reason: 'off_route' }; }
    }
    run.hint = corr.edge;
    const segments = p.siren ? corr.segments : []; // siren off: publish nothing alertable
    return this._publish(run, p, segments, corr.lookahead_m, t0, rerouted);
  }

  _corridor(plan, pos, hint) {
    const tb = hr();
    const c = buildCorridor(plan, pos, { hintEdge: hint });
    this.metrics.observe('build_ms', hr() - tb); // corridor geometry only
    return c;
  }

  async _terminal(run, p, t0) {
    this.runs.delete(p.vehicle);
    return this._publish(run, p, [], 0, t0);
  }

  async _publish(run, p, segments, lookahead, t0, rerouted = false) {
    const tNow = this.now();
    const seq = Math.max(this.lastSeqOut + 1, tNow); // strictly increasing, restart-proof (ms clock seeds it)
    this.lastSeqOut = seq;
    const corridor = {
      v: 1,
      kid: this.signer.kid,
      vehicle: p.vehicle,
      seq,
      t: Math.floor(tNow / 1000),
      t_ms: tNow,
      ttl_s: this.ttlS,
      state: p.state,
      siren: p.siren,
      map: this.graph.isSynthetic ? 'synthetic' : 'osm',
      lookahead_m: lookahead,
      segments,
      pos: p.pos,
    };
    const ts = hr();
    const raw = signMessage(corridor, this.signer.privateKey);
    this.metrics.observe('sign_ms', hr() - ts);
    const pts = [[p.pos.lat, p.pos.lon], ...segments.flatMap((s) => s.geom)];
    const cells = cellsForPoints(pts, CELL_PRECISION);
    const tp = hr();
    await Promise.all(cells.map((c) => this.publishFn(TOPIC_PREFIX + c, raw)));
    const done = hr();
    this.metrics.observe('publish_ms', done - tp);
    this.metrics.observe('total_ms', done - t0); // position-in (verified) -> corridor handed to the broker
    this.metrics.observe(rerouted ? 'total_with_route_ms' : 'total_refresh_ms', done - t0); // split: OSRM called vs cached route plan
    this.metrics.inc('corridors_published');
    this.latest.set(p.vehicle, { raw, cells, expiresMs: tNow + this.ttlS * 1000, state: p.state });
    return { ok: true, seq, cells, segments: segments.length, bytes: raw.length };
  }

  /** Unexpired signed corridors for a cell (REST pull). Expired entries are dropped here (TTL). */
  latestFor(cell) {
    const nowMs = this.now();
    const out = [];
    for (const [veh, e] of this.latest) {
      if (e.expiresMs <= nowMs) { this.latest.delete(veh); this.metrics.inc('expired'); continue; }
      if (e.cells.includes(cell)) out.push(e.raw);
    }
    return out;
  }
  sweep() { const nowMs = this.now(); for (const [veh, e] of this.latest) if (e.expiresMs <= nowMs) this.latest.delete(veh); }
}
export { geohashEncode };
