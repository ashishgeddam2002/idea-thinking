import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { generateKeyPair, publicKeyRawB64u, publicKeyFromRawB64u, signMessage, verifyMessage, splitMessage, publicKeyDoc, privateKeyFromPkcs8B64, privateKeyToPkcs8B64 } from '../src/sign.js';
import { CorridorVerifier } from '../src/matcher.js';
import { CrewRegistry } from '../src/registry.js';

const kp = generateKeyPair();
const other = generateKeyPair();
const resolve = (k) => () => k;

test('sign/verify round trip; sig is the last member and 86 base64url chars', () => {
  const msg = signMessage({ v: 1, vehicle: 'AMB-017', seq: 1, note: 'unicode ✓ and ,"sig":"x" inside a string' }, kp.privateKey);
  assert.match(msg, /,"sig":"[A-Za-z0-9_-]{86}"\}$/);
  const r = verifyMessage(msg, resolve(kp.publicKey));
  assert.equal(r.ok, true);
  assert.equal(r.payload.note, 'unicode ✓ and ,"sig":"x" inside a string');
});

test('any tampering with the body is detected', () => {
  const msg = signMessage({ v: 1, vehicle: 'AMB-017', seq: 7, pos: { lat: 17.4, lon: 78.45 } }, kp.privateKey);
  for (const [from, to] of [['"seq":7', '"seq":8'], ['17.4', '17.5'], ['AMB-017', 'AMB-018']]) {
    const t = msg.replace(from, to);
    assert.notEqual(t, msg);
    assert.equal(verifyMessage(t, resolve(kp.publicKey)).reason, 'bad_signature', from);
  }
  // flip one signature character
  const i = msg.length - 5;
  const flipped = msg.slice(0, i) + (msg[i] === 'A' ? 'B' : 'A') + msg.slice(i + 1);
  assert.equal(verifyMessage(flipped, resolve(kp.publicKey)).reason, 'bad_signature');
});

test('wrong key, unknown key, malformed and unsigned messages are rejected', () => {
  const msg = signMessage({ v: 1, a: 1 }, kp.privateKey);
  assert.equal(verifyMessage(msg, resolve(other.publicKey)).reason, 'bad_signature');
  assert.equal(verifyMessage(msg, () => null).reason, 'unknown_key');
  assert.equal(verifyMessage('{"v":1}', resolve(kp.publicKey)).reason, 'malformed');
  assert.equal(verifyMessage('not json', resolve(kp.publicKey)).reason, 'malformed');
  assert.equal(verifyMessage(msg.replace(/"sig":"[^"]+"/, '"sig":"short"'), resolve(kp.publicKey)).reason, 'malformed');
  assert.equal(verifyMessage(42, resolve(kp.publicKey)).reason, 'malformed');
  assert.throws(() => signMessage({ sig: 'x' }, kp.privateKey));
});

test('a signature cannot be moved onto a different body (sig member must be last, body = everything before it)', () => {
  const a = signMessage({ v: 1, x: 'a' }, kp.privateKey);
  const b = signMessage({ v: 1, x: 'b' }, kp.privateKey);
  const sigA = splitMessage(a).sig.toString('base64url');
  const forged = `${splitMessage(b).body.slice(0, -1)},"sig":"${sigA}"}`;
  assert.equal(verifyMessage(forged, resolve(kp.publicKey)).reason, 'bad_signature');
});

test('public key format for the driver app: raw 32-byte base64url (JWK x), SPKI base64, round trip and cross-check with node:crypto', () => {
  const x = publicKeyRawB64u(kp.publicKey);
  assert.equal(x.length, 43);
  assert.equal(Buffer.from(x, 'base64url').length, 32);
  const back = publicKeyFromRawB64u(x);
  const msg = signMessage({ v: 1 }, kp.privateKey);
  assert.equal(verifyMessage(msg, resolve(back)).ok, true);
  const doc = publicKeyDoc([{ kid: 'srv-1', publicKey: kp.publicKey }]);
  assert.equal(doc.keys[0].kty, 'OKP'); assert.equal(doc.keys[0].crv, 'Ed25519'); assert.equal(doc.keys[0].x, x);
  // SPKI for Ed25519 = 12-byte fixed prefix + 32-byte key (RFC 8410)
  const spki = Buffer.from(doc.keys[0].spki_b64, 'base64');
  assert.equal(spki.length, 44);
  assert.equal(spki.subarray(0, 12).toString('hex'), '302a300506032b6570032100');
  assert.equal(spki.subarray(12).toString('base64url'), x);
  assert.throws(() => publicKeyFromRawB64u('short'));
});

test('private key storage round trip (PKCS8)', () => {
  const back = privateKeyFromPkcs8B64(privateKeyToPkcs8B64(kp.privateKey));
  const msg = signMessage({ v: 1 }, back);
  assert.equal(verifyMessage(msg, resolve(kp.publicKey)).ok, true);
});

test('known-answer test vector (RFC 8032 section 7.1, TEST 1): the Ed25519 primitive matches the standard', () => {
  const seed = Buffer.from('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60', 'hex');
  const pk = Buffer.from('d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a', 'hex');
  const expected = 'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b';
  const priv = crypto.createPrivateKey({ key: { kty: 'OKP', crv: 'Ed25519', d: seed.toString('base64url'), x: pk.toString('base64url') }, format: 'jwk' });
  assert.equal(crypto.sign(null, Buffer.alloc(0), priv).toString('hex'), expected);
});

test('crew registry: unregistered and revoked devices are rejected; bad ids refused', () => {
  const reg = new CrewRegistry(null);
  const msg = signMessage({ v: 1, vehicle: 'AMB-017', seq: 1 }, kp.privateKey);
  assert.equal(verifyMessage(msg, reg.resolveKey).reason, 'unknown_key');
  reg.register('AMB-017', publicKeyRawB64u(kp.publicKey));
  assert.equal(verifyMessage(msg, reg.resolveKey).ok, true);
  // another device's key cannot sign for AMB-017
  assert.equal(verifyMessage(signMessage({ v: 1, vehicle: 'AMB-017', seq: 2 }, other.privateKey), reg.resolveKey).reason, 'bad_signature');
  reg.revoke('AMB-017');
  assert.equal(verifyMessage(msg, reg.resolveKey).reason, 'unknown_key');
  assert.throws(() => reg.register('AB 12/../x', publicKeyRawB64u(kp.publicKey)));
});

test('phone-side verifier: unknown kid rejected, valid corridor accepted', () => {
  const doc = publicKeyDoc([{ kid: 'srv-1', publicKey: kp.publicKey }]);
  const v = new CorridorVerifier(doc);
  const now = 1_000_000;
  const mk = (o, key = kp.privateKey) => signMessage({ v: 1, kid: 'srv-1', vehicle: 'AMB-017', seq: 1, t_ms: now, ttl_s: 10, ...o }, key);
  assert.equal(v.verify(mk({}), now + 1000).ok, true);
  assert.equal(v.verify(mk({ kid: 'srv-9', seq: 2 }), now + 1000).reason, 'unknown_key');
  assert.equal(v.verify(mk({ seq: 3 }, other.privateKey), now + 1000).reason, 'bad_signature');
});
