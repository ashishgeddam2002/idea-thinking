// Ed25519 signing for corridors and crew reports.
//
// WIRE FORMAT ("sign the bytes as sent"):
//   message = <JSON object text without sig, ending in "}"> with the member  ,"sig":"<base64url, 86 chars>"  appended as the LAST member.
//   signed bytes = the UTF-8 text of the message with that trailing sig member removed (and the closing brace restored).
// A verifier slices the received text; it never re-serialises JSON, so there is no canonical-JSON/float-formatting ambiguity between
// Node, Kotlin and browsers. The parsed object is taken from the signed bytes, not from any second parse of the full text.
import crypto from 'node:crypto';

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const SIG_TAIL = /,"sig":"([A-Za-z0-9_-]{86})"\}$/;

export function generateKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return { publicKey, privateKey };
}

/** Raw 32-byte public key as base64url (the format the driver app and crew registry use). */
export function publicKeyRawB64u(publicKey) {
  return publicKey.export({ format: 'jwk' }).x; // JWK 'x' for OKP/Ed25519 is the base64url raw public key
}

export function publicKeyFromRawB64u(x) {
  if (typeof x !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(x)) throw new Error('public key must be 32 raw bytes, base64url (43 chars)');
  return crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' });
}

export function privateKeyToPkcs8B64(privateKey) {
  return privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
}
export function privateKeyFromPkcs8B64(b64) {
  return crypto.createPrivateKey({ key: Buffer.from(b64, 'base64'), format: 'der', type: 'pkcs8' });
}

/** Sign a plain object (must not contain `sig`). Returns the wire string. */
export function signMessage(obj, privateKey) {
  if ('sig' in obj) throw new Error('object already has sig');
  const body = JSON.stringify(obj);
  const sig = crypto.sign(null, Buffer.from(body, 'utf8'), privateKey);
  return `${body.slice(0, -1)},"sig":"${b64u(sig)}"}`;
}

/** Split a wire message into signed bytes + signature. Returns null if the shape is wrong. */
export function splitMessage(text) {
  if (typeof text !== 'string') return null;
  const m = SIG_TAIL.exec(text);
  if (!m) return null;
  const body = text.slice(0, m.index) + '}';
  return { body, sig: Buffer.from(m[1], 'base64url') };
}

/**
 * Verify a wire message. `resolveKey(payload)` returns a KeyObject (public) or null for an unknown/revoked key.
 * Returns { ok:true, payload } or { ok:false, reason }.
 */
export function verifyMessage(text, resolveKey) {
  const parts = splitMessage(text);
  if (!parts) return { ok: false, reason: 'malformed' };
  let payload;
  try { payload = JSON.parse(parts.body); } catch { return { ok: false, reason: 'malformed' }; }
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return { ok: false, reason: 'malformed' };
  const key = resolveKey(payload);
  if (!key) return { ok: false, reason: 'unknown_key' };
  let good = false;
  try { good = crypto.verify(null, Buffer.from(parts.body, 'utf8'), key, parts.sig); } catch { good = false; }
  return good ? { ok: true, payload } : { ok: false, reason: 'bad_signature' };
}

/** Public key document served at GET /v1/keys (also usable offline, bundled in the driver app). */
export function publicKeyDoc(keys) {
  return {
    alg: 'Ed25519',
    format: 'x = raw 32-byte public key, base64url (RFC 8037 OKP JWK); spki_b64 = DER SubjectPublicKeyInfo, base64',
    keys: keys.map((k) => ({
      kid: k.kid,
      kty: 'OKP',
      crv: 'Ed25519',
      x: publicKeyRawB64u(k.publicKey),
      spki_b64: k.publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
      not_before: k.notBefore ?? null,
      not_after: k.notAfter ?? null,
    })),
  };
}
