// Reference implementation of the PHONE-SIDE logic (docs/alert_message_spec.md, docs/mvp_architecture.md section 2).
// It lives in the backend repo so the driver-app developer has a tested spec, and the e2e test has a mock subscriber.
// It never talks to a server: the phone's position is an argument and stays local.
import { verifyMessage, publicKeyFromRawB64u } from './sign.js';
import { angleDiff } from './geo.js';

export const MAX_VALIDITY_S = 60; // privacy doc: validity window of 60 s at most
export const ALERT_HEADING_TOL_DEG = 45;
export const ALERT_TTA_MIN_S = 30;
export const ALERT_TTA_MAX_S = 60;

/** Holds the server public keys and per-vehicle replay state; what the driver app keeps in memory. */
export class CorridorVerifier {
  /** @param {{keys:{kid:string,x:string}[]}} keyDoc  the document from GET /v1/keys */
  constructor(keyDoc) {
    this.keys = new Map(keyDoc.keys.map((k) => [k.kid, publicKeyFromRawB64u(k.x)]));
    this.lastSeq = new Map();
  }
  /**
   * @param {string} raw the wire message exactly as received (MQTT payload or REST item)
   * @param {number} nowMs the phone's clock (spec: use a monotonic delta from last server contact; here simply passed in)
   * @returns {{ok:true, corridor:object, expiresMs:number} | {ok:false, reason:string}}
   */
  verify(raw, nowMs) {
    const res = verifyMessage(raw, (p) => this.keys.get(p.kid) ?? null);
    if (!res.ok) return res;
    const c = res.payload;
    if (c.v !== 1 || typeof c.vehicle !== 'string' || !Number.isSafeInteger(c.seq) || !Number.isFinite(c.t_ms)) return { ok: false, reason: 'malformed' };
    if (!Number.isFinite(c.ttl_s) || c.ttl_s <= 0 || c.ttl_s > MAX_VALIDITY_S) return { ok: false, reason: 'bad_ttl' };
    const expiresMs = c.t_ms + c.ttl_s * 1000;
    if (nowMs >= expiresMs) return { ok: false, reason: 'expired' };
    if (c.t_ms - nowMs > 5000) return { ok: false, reason: 'future' };
    const last = this.lastSeq.get(c.vehicle) ?? -1;
    if (c.seq <= last) return { ok: false, reason: 'replay' };
    this.lastSeq.set(c.vehicle, c.seq);
    return { ok: true, corridor: c, expiresMs };
  }
}

/**
 * Point-in-corridor test, as the phone would run it.
 * @param {object} corridor verified corridor
 * @param {import('./graph.js').RoadGraph} localMap the phone's on-device road index (snapping)
 * @param {{lat:number, lon:number, heading_deg:number, layer:number|null}} me  layer: phone's own layer estimate, null = unknown
 * @returns {{match:boolean, reason:string, tta_s?:number, segment?:object}}
 */
export function matchPointInCorridor(corridor, localMap, me, nowMs) {
  if (corridor.state !== 'EMERGENCY_RUN' || corridor.siren !== true) return { match: false, reason: 'not_emergency' };
  if (nowMs >= corridor.t_ms + corridor.ttl_s * 1000) return { match: false, reason: 'expired' };
  const snap = localMap.snap([me.lat, me.lon], me.heading_deg, me.layer);
  if (!snap) return { match: false, reason: me.layer == null ? 'layer_unknown' : 'no_snap' };
  for (const seg of corridor.segments) {
    if (seg.way_id === 0 || seg.way_id !== snap.wayId) continue;
    if (seg.layer === null || seg.layer !== me.layer) continue; // layer unknown or different: never alert
    if (angleDiff(me.heading_deg, seg.dir) > ALERT_HEADING_TOL_DEG) return { match: false, reason: 'heading', segment: seg };
    // Is my snapped position inside this segment's own geometry (not merely on the same long way)?
    const along = alongSegment(seg, [me.lat, me.lon]);
    if (along === null) continue;
    const tta = seg.eta_s + along * (seg.eta_end_s - seg.eta_s);
    const elapsed = (nowMs - corridor.t_ms) / 1000; // ambulance has moved since the corridor was cut
    const ttaNow = tta - elapsed;
    if (ttaNow > ALERT_TTA_MAX_S) return { match: false, reason: 'tta_too_far', tta_s: ttaNow, segment: seg };
    if (ttaNow < ALERT_TTA_MIN_S) return { match: false, reason: 'tta_too_near', tta_s: ttaNow, segment: seg };
    return { match: true, reason: 'ok', tta_s: ttaNow, segment: seg };
  }
  return { match: false, reason: 'not_in_corridor' };
}

import { projectOnSegment } from './geo.js';
/** Fractional position 0..1 of p along the segment geometry if within 30 m of it, else null. */
function alongSegment(seg, p) {
  let best = null;
  let total = 0;
  const lens = [];
  for (let i = 1; i < seg.geom.length; i++) { const d = Math.hypot((seg.geom[i][0] - seg.geom[i - 1][0]) * 111195, (seg.geom[i][1] - seg.geom[i - 1][1]) * 111195 * Math.cos((seg.geom[i][0] * Math.PI) / 180)); lens.push(d); total += d; }
  let acc = 0;
  for (let i = 1; i < seg.geom.length; i++) {
    const r = projectOnSegment(p, seg.geom[i - 1], seg.geom[i]);
    if (r.dist <= 30 && (best === null || r.dist < best.dist)) best = { dist: r.dist, f: total > 0 ? (acc + r.t * lens[i - 1]) / total : 0 };
    acc += lens[i - 1];
  }
  return best ? best.f : null;
}
