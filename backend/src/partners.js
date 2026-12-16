// Partner (server-to-server) access tokens. Only SHA-256 hashes are stored. Tokens are read-only: corridors:read, plus optional outcomes scopes.
import crypto from 'node:crypto';
import fs from 'node:fs';

export const sha256hex = (s) => crypto.createHash('sha256').update(s).digest('hex');

export class PartnerStore {
  constructor(file = null) {
    this.file = file;
    this.byHash = new Map();
    this.buckets = new Map(); // partner id -> { tokens, ts }
    if (file && fs.existsSync(file)) for (const p of JSON.parse(fs.readFileSync(file, 'utf8')).partners ?? []) this.byHash.set(p.token_sha256, p);
  }
  /** Create a partner and return the plaintext token ONCE. */
  add(id, { scopes = ['corridors:read'], ratePerMin = 120 } = {}) {
    const token = `cp_${crypto.randomBytes(24).toString('base64url')}`;
    this.byHash.set(sha256hex(token), { id, token_sha256: sha256hex(token), scopes, rate_per_min: ratePerMin });
    this.save();
    return token;
  }
  save() {
    if (!this.file) return;
    fs.writeFileSync(this.file, JSON.stringify({ partners: [...this.byHash.values()] }, null, 2));
  }
  authenticate(token) {
    if (typeof token !== 'string' || token.length < 10) return null;
    return this.byHash.get(sha256hex(token)) ?? null;
  }
  /** Token bucket: rate_per_min tokens/min, burst = rate. Returns seconds to wait, or 0 if allowed. */
  take(partner, nowMs = Date.now()) {
    const b = this.buckets.get(partner.id) ?? { tokens: partner.rate_per_min, ts: nowMs };
    b.tokens = Math.min(partner.rate_per_min, b.tokens + ((nowMs - b.ts) / 60_000) * partner.rate_per_min);
    b.ts = nowMs;
    this.buckets.set(partner.id, b);
    if (b.tokens >= 1) { b.tokens -= 1; return 0; }
    return Math.ceil(((1 - b.tokens) / partner.rate_per_min) * 60);
  }
}
