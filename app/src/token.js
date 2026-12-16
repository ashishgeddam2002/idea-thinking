'use strict';
const crypto = require('node:crypto');

// Run token: "<runId>.<expiryMs>.<hmac>". The HMAC-SHA256 covers a version tag,
// the run id and the expiry, keyed with a server-side secret. Only the crew
// device that started the run receives it. Knowing a run id (e.g. from the
// public ETA link) is not enough to post positions.
const b64u = (buf) => Buffer.from(buf).toString('base64url');

function mac(secret, runId, expMs) {
  return crypto.createHmac('sha256', secret).update(`v1.${runId}.${expMs}`).digest();
}

function signRunToken(secret, runId, expMs) {
  return `${runId}.${expMs}.${b64u(mac(secret, runId, expMs))}`;
}

function verifyRunToken(secret, token, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 300) return { ok: false, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, reason: 'malformed' };
  const [runId, expStr, sig] = parts;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(runId) || !/^\d{1,16}$/.test(expStr)) {
    return { ok: false, reason: 'malformed' };
  }
  const expMs = Number(expStr);
  const want = mac(secret, runId, expMs);
  let got;
  try {
    got = Buffer.from(sig, 'base64url');
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) {
    return { ok: false, reason: 'bad-signature' };
  }
  if (now > expMs) return { ok: false, reason: 'expired' };
  return { ok: true, runId, expMs };
}

function newId(bytes = 16) {
  return crypto.randomBytes(bytes).toString('base64url');
}

module.exports = { signRunToken, verifyRunToken, newId };
