'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { signRunToken, verifyRunToken, newId } = require('../../src/token');

const S = Buffer.from('test-secret-aaaaaaaaaaaaaaaaaaaaaaaaaaaa');

test('round trip', () => {
  const id = newId(12);
  const tok = signRunToken(S, id, 5000);
  const v = verifyRunToken(S, tok, 1000);
  assert.deepEqual(v, { ok: true, runId: id, expMs: 5000 });
});

test('wrong secret is rejected', () => {
  const tok = signRunToken(S, 'abcdefghijkl', 5000);
  assert.equal(verifyRunToken(Buffer.from('other-secret'), tok, 1000).reason, 'bad-signature');
});

test('tampering with the run id or the expiry is rejected', () => {
  const [id, exp, sig] = signRunToken(S, 'abcdefghijkl', 5000).split('.');
  assert.equal(verifyRunToken(S, ['zzzzzzzzzzzz', exp, sig].join('.'), 1000).reason, 'bad-signature');
  assert.equal(verifyRunToken(S, [id, '9999999', sig].join('.'), 1000).reason, 'bad-signature');
});

test('expired token is rejected, boundary is inclusive', () => {
  const tok = signRunToken(S, 'abcdefghijkl', 5000);
  assert.equal(verifyRunToken(S, tok, 5000).ok, true);
  assert.equal(verifyRunToken(S, tok, 5001).reason, 'expired');
});

test('malformed input never throws', () => {
  for (const bad of [undefined, null, 42, '', 'a.b', 'a.b.c.d', '../../etc.1.x', 'abcdefghijkl.12x.sig', 'x'.repeat(500)]) {
    assert.equal(verifyRunToken(S, bad, 0).ok, false);
  }
});

test('truncated or padded signature is rejected', () => {
  const tok = signRunToken(S, 'abcdefghijkl', 5000);
  assert.equal(verifyRunToken(S, tok.slice(0, -2), 0).ok, false);
  assert.equal(verifyRunToken(S, tok + 'AA', 0).ok, false);
});
