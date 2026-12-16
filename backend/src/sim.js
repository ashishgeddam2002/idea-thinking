// Simulation helpers for tests and the load test: a signing crew device and synthetic ambulance tracks.
import { generateKeyPair, publicKeyRawB64u, signMessage } from './sign.js';
import { RoutePlan } from './corridor.js';
import { interpolate, bearing } from './geo.js';

export class SimCrewDevice {
  constructor(vehicle, { now = Date.now } = {}) {
    this.vehicle = vehicle;
    this.now = now;
    const kp = generateKeyPair();
    this.privateKey = kp.privateKey;
    this.publicB64u = publicKeyRawB64u(kp.publicKey);
    this.seq = now();
  }
  /** Build a signed crew report (wire string). Pass overrides to craft bad/replayed messages. */
  report({ lat, lon, speed_mps, heading_deg, state = 'EMERGENCY_RUN', siren = true, dest, seq, t_ms } = {}) {
    const obj = { v: 1, vehicle: this.vehicle, seq: seq ?? ++this.seq, t_ms: t_ms ?? this.now(), state, siren, pos: { lat, lon, speed_mps, heading_deg } };
    if (dest) obj.dest = dest;
    return signMessage(obj, this.privateKey);
  }
}

/** Walk along a route polyline at a constant speed, returning one sample per `dt` seconds. */
export function trackAlong(plan, { speed_mps = 12, dt = 2, startS = 0 } = {}) {
  const out = [];
  for (let s = startS; s <= plan.total; s += speed_mps * dt) {
    let e = 0;
    while (e < plan.edges.length - 1 && plan.cum[e + 1] < s) e++;
    const f = plan.edges[e].len > 0 ? (s - plan.cum[e]) / plan.edges[e].len : 0;
    const p = interpolate(plan.pts[e], plan.pts[e + 1], Math.min(1, Math.max(0, f)));
    out.push({ lat: p[0], lon: p[1], speed_mps, heading_deg: Math.round(bearing(plan.pts[e], plan.pts[e + 1])) % 360, s });
  }
  return out;
}
export { RoutePlan };
