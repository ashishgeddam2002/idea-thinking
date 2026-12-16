'use strict';
const crypto = require('node:crypto');
const { signRunToken, verifyRunToken, newId } = require('./token');
const { estimateEta } = require('./eta');
const { summarizeRun } = require('./summary');
const { purgeExpired, findStaleRuns, isTrackLinkLive } = require('./retention');
const { haversineM } = require('./geo');

class HttpError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const safeEq = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const VEHICLE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/; // operator's own code, not a registration number

class Service {
  constructor({ store, config, operators, hospitals, secret, clock = Date.now }) {
    Object.assign(this, { store, config, operators, hospitals, secret, clock });
    this.dispatchClients = new Set(); // {res, operatorId}
    this.trackClients = new Map(); // runId -> Set<res>
    this.lastPurge = { at: 0 };
  }

  // ---- auth ---------------------------------------------------------------
  operatorByCode(code) {
    return this.operators.find((o) => typeof code === 'string' && safeEq(o.code, code)) || null;
  }
  operatorByKey(key) {
    return this.operators.find((o) => typeof key === 'string' && key && safeEq(o.dispatchKey, key)) || null;
  }
  runForToken(token) {
    const v = verifyRunToken(this.secret, token, this.clock());
    if (!v.ok) throw new HttpError(401, `token-${v.reason}`, 'Invalid or expired run token');
    const run = this.store.getRun(v.runId);
    if (!run) throw new HttpError(404, 'no-such-run');
    return run;
  }

  // ---- runs ---------------------------------------------------------------
  startRun({ operatorCode, vehicle, destinationId, siren }) {
    const op = this.operatorByCode(operatorCode);
    if (!op) throw new HttpError(403, 'bad-operator-code', 'Operator code not recognised');
    if (typeof vehicle !== 'string' || !VEHICLE_RE.test(vehicle)) {
      throw new HttpError(400, 'bad-vehicle', 'Vehicle code: 1-20 letters, digits, - or _');
    }
    const dest = this.hospitals.find((h) => h.id === destinationId);
    if (!dest) throw new HttpError(400, 'bad-destination', 'Pick a destination from the list');
    const now = this.clock();
    for (const prev of this.store.listRuns((r) => r.status === 'active' && r.operatorId === op.id && r.vehicle === vehicle)) {
      this.endRun(prev, 'superseded', now);
    }
    const run = this.store.putRun({
      id: newId(12),
      operatorId: op.id,
      vehicle,
      destination: { id: dest.id, name: dest.name, lat: dest.lat, lon: dest.lon },
      siren: !!siren,
      status: 'active',
      startedAt: now,
      updatedAt: now,
      endedAt: null,
      recent: [],
      last: null,
      nPoints: 0,
    });
    const expMs = now + this.config.maxRunMs;
    this._emitRun(run);
    return { run, token: signRunToken(this.secret, run.id, expMs), expiresAt: expMs };
  }

  addPositions(run, body) {
    if (run.status !== 'active') throw new HttpError(409, 'run-ended', 'Run already ended');
    const now = this.clock();
    if (!body || !Array.isArray(body.points) || body.points.length > 100) {
      throw new HttpError(400, 'bad-points', 'points must be an array of at most 100');
    }
    if (typeof body.siren === 'boolean') run.siren = body.siren;
    // Correct for a wrong phone clock: shift by (server now - phone "sentAt").
    const skew = Number.isFinite(body.sentAt) ? now - body.sentAt : 0;
    if (Math.abs(skew) > 86400000) throw new HttpError(400, 'bad-clock', 'Phone clock is more than a day off');
    let lastT = run.last ? run.last.t : -Infinity;
    const accepted = [];
    let rejected = 0;
    const pts = body.points
      .map((p) => ({ ...p, t: Number(p && p.t) + skew }))
      .sort((a, b) => a.t - b.t);
    for (const p of pts) {
      const ok =
        Number.isFinite(p.lat) && p.lat >= -90 && p.lat <= 90 &&
        Number.isFinite(p.lon) && p.lon >= -180 && p.lon <= 180 &&
        Number.isFinite(p.t) && now - p.t <= this.config.maxPositionAgeMs && p.t - now <= 5000 &&
        p.t > lastT && run.nPoints + accepted.length < this.config.maxPointsPerRun;
      if (!ok) { rejected++; continue; }
      const q = { t: Math.round(p.t), lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) };
      if (Number.isFinite(p.speed) && p.speed >= 0 && p.speed <= 100) q.speed = +p.speed.toFixed(2);
      accepted.push(q);
      lastT = q.t;
    }
    if (accepted.length) {
      this.store.appendPositions(run.id, accepted);
      run.nPoints += accepted.length;
      run.last = accepted[accepted.length - 1];
      run.recent = [...run.recent, ...accepted].slice(-20);
    }
    run.updatedAt = now;
    this.store.putRun(run);
    this._emitRun(run);
    return { accepted: accepted.length, rejected };
  }

  endRun(run, reason = 'ended', at = this.clock()) {
    if (run.status !== 'active') return run;
    run.status = 'ended';
    run.endedAt = at;
    run.endReason = reason;
    run.updatedAt = at;
    this.store.putRun(run);
    this.store.putSummary(summarizeRun(run, this.store.getPositions(run.id), () => newId(9)));
    this._emitRun(run);
    return run;
  }

  // ---- views --------------------------------------------------------------
  _pos(run) {
    return run.last
      ? { lat: run.last.lat, lon: run.last.lon, t: run.last.t,
          speedKmh: run.recent.length ? Math.round(this._speedKmh(run)) : null }
      : null;
  }
  _speedKmh(run) {
    const eta = estimateEta(run.recent, run.destination, this.clock());
    return eta.speedMps == null ? 0 : eta.speedMps * 3.6;
  }
  _eta(run) {
    if (run.status !== 'active') return { state: 'ended', etaS: null, distanceM: run.last ? Math.round(haversineM(run.last, run.destination)) : null };
    const e = estimateEta(run.recent, run.destination, this.clock());
    return { state: e.state, etaS: e.etaS, distanceM: e.distanceM == null ? null : Math.round(e.distanceM),
      speedKmh: e.speedMps == null ? null : Math.round(e.speedMps * 3.6), isEstimate: true, label: e.label };
  }
  dispatchView(run) {
    return {
      id: run.id, vehicle: run.vehicle, status: run.status, siren: run.siren,
      startedAt: run.startedAt, updatedAt: run.updatedAt, endedAt: run.endedAt,
      destination: run.destination, position: this._pos(run), eta: this._eta(run),
      trackPath: `/track/${run.id}`,
    };
  }
  // Public view: vehicle code, destination point, position, ETA estimate, status. Nothing else.
  trackView(run) {
    const now = this.clock();
    return {
      vehicle: run.vehicle, status: run.status, destination: run.destination,
      position: this._pos(run), eta: this._eta(run),
      startedAt: run.startedAt, endedAt: run.endedAt,
      expiresAt: run.endedAt == null ? null : run.endedAt + this.config.trackLinkTtlMs,
      serverTime: now,
    };
  }
  trackRun(id) {
    const run = typeof id === 'string' ? this.store.getRun(id) : null;
    if (!run) throw new HttpError(404, 'no-such-link', 'Link not found');
    if (!isTrackLinkLive(run, this.clock(), this.config.trackLinkTtlMs)) {
      throw new HttpError(410, 'link-expired', 'This link has expired');
    }
    return run;
  }
  activeRuns(operatorId) {
    return this.store.listRuns((r) => r.status === 'active' && r.operatorId === operatorId).map((r) => this.dispatchView(r));
  }

  // ---- live updates (SSE) -------------------------------------------------
  _emitRun(run) {
    const dv = this.dispatchView(run);
    for (const c of this.dispatchClients) {
      if (c.operatorId === run.operatorId) sse(c.res, run.status === 'active' ? 'update' : 'ended', dv);
    }
    const set = this.trackClients.get(run.id);
    if (set) for (const res of set) sse(res, 'update', this.trackView(run));
  }
  addDispatchClient(res, operatorId) {
    const c = { res, operatorId };
    this.dispatchClients.add(c);
    sse(res, 'snapshot', this.activeRuns(operatorId));
    res.on('close', () => this.dispatchClients.delete(c));
  }
  addTrackClient(res, run) {
    let set = this.trackClients.get(run.id);
    if (!set) this.trackClients.set(run.id, (set = new Set()));
    set.add(res);
    sse(res, 'update', this.trackView(run));
    res.on('close', () => { set.delete(res); if (!set.size) this.trackClients.delete(run.id); });
  }
  heartbeat() {
    for (const c of this.dispatchClients) c.res.write(': hb\n\n');
    for (const set of this.trackClients.values()) for (const res of set) res.write(': hb\n\n');
  }

  // ---- periodic housekeeping ---------------------------------------------
  sweep() {
    const now = this.clock();
    for (const r of findStaleRuns(this.store, now, this.config.staleRunMs)) {
      this.endRun(r, 'stale-timeout', r.updatedAt); // end time = last time we heard from the phone
    }
    // close ETA streams whose link has expired
    for (const [id, set] of [...this.trackClients]) {
      const run = this.store.getRun(id);
      if (!run || !isTrackLinkLive(run, now, this.config.trackLinkTtlMs)) {
        for (const res of set) { sse(res, 'expired', {}); res.end(); }
        this.trackClients.delete(id);
      }
    }
    // purge raw tracks at most once an hour
    let purged = null;
    if (now - this.lastPurge.at >= 3600000) {
      purged = purgeExpired(this.store, now, { retentionDays: this.config.retentionDays, aggregateRetentionDays: this.config.aggregateRetentionDays });
      this.lastPurge.at = now;
    }
    return purged;
  }
  purgeNow() {
    this.lastPurge.at = this.clock();
    return purgeExpired(this.store, this.clock(), { retentionDays: this.config.retentionDays, aggregateRetentionDays: this.config.aggregateRetentionDays });
  }
}

function sse(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

module.exports = { Service, HttpError };
