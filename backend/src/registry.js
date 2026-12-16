// Crew-device key registry and replay guard for crew -> backend messages.
import fs from 'node:fs';
import { publicKeyFromRawB64u } from './sign.js';

export const CREW_SKEW_PAST_MS = 10_000; // architecture doc: drop positions older than 10 s
export const CREW_SKEW_FUTURE_MS = 5_000;

export class CrewRegistry {
  /** @param {string|null} file JSON file path, or null for in-memory */
  constructor(file = null) {
    this.file = file;
    this.vehicles = new Map(); // vehicle -> { kid, pub (b64u), keyObj, status, operator }
    this.lastSeq = new Map(); // vehicle -> highest accepted seq
    if (file && fs.existsSync(file)) this.load();
  }
  load() {
    const doc = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    for (const v of doc.vehicles ?? []) this.register(v.vehicle, v.pub, { status: v.status, operator: v.operator, persist: false });
  }
  save() {
    if (!this.file) return;
    const vehicles = [...this.vehicles.entries()].map(([vehicle, v]) => ({ vehicle, pub: v.pub, status: v.status, operator: v.operator }));
    fs.writeFileSync(this.file, JSON.stringify({ vehicles }, null, 2));
  }
  register(vehicle, pubB64u, { status = 'active', operator = null, persist = true } = {}) {
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(vehicle)) throw new Error('vehicle id must be 1-32 chars [A-Za-z0-9_-] (operator code, not a registration number)');
    const keyObj = publicKeyFromRawB64u(pubB64u);
    this.vehicles.set(vehicle, { pub: pubB64u, keyObj, status, operator });
    if (persist) this.save();
  }
  revoke(vehicle) {
    const v = this.vehicles.get(vehicle);
    if (v) { v.status = 'revoked'; this.save(); }
  }
  /** resolveKey for verifyMessage(): only active vehicles. */
  resolveKey = (payload) => {
    const v = this.vehicles.get(payload?.vehicle);
    return v && v.status === 'active' ? v.keyObj : null;
  };

  /**
   * Replay / freshness check AFTER the signature verified. Mutates last-seq on success.
   * Rejects: non-integer or non-increasing seq (per vehicle), t_ms too old or too far in the future.
   */
  checkFresh(payload, nowMs) {
    const { vehicle, seq, t_ms: t } = payload;
    if (!Number.isSafeInteger(seq) || seq < 0) return { ok: false, reason: 'bad_seq' };
    if (!Number.isFinite(t)) return { ok: false, reason: 'bad_time' };
    if (nowMs - t > CREW_SKEW_PAST_MS) return { ok: false, reason: 'stale' };
    if (t - nowMs > CREW_SKEW_FUTURE_MS) return { ok: false, reason: 'future' };
    const last = this.lastSeq.get(vehicle) ?? -1;
    if (seq <= last) return { ok: false, reason: 'replay' };
    this.lastSeq.set(vehicle, seq);
    return { ok: true };
  }
}
