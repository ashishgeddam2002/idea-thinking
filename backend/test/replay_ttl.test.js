import test from 'node:test';
import assert from 'node:assert/strict';
import { CrewRegistry, CREW_SKEW_PAST_MS, CREW_SKEW_FUTURE_MS } from '../src/registry.js';
import { CorridorVerifier, matchPointInCorridor, MAX_VALIDITY_S } from '../src/matcher.js';
import { generateKeyPair, publicKeyDoc, signMessage } from '../src/sign.js';
import { Engine } from '../src/service.js';
import { SimCrewDevice } from '../src/sim.js';
import { buildCorridor } from '../src/corridor.js';
import { graph, router, xy, eastbound, ambulanceAt, EB_Y } from './helpers.js';

const serverKp = generateKeyPair();
const signer = { kid: 'srv-test', privateKey: serverKp.privateKey, publicKey: serverKp.publicKey };

function makeEngine(clock) {
  const published = [];
  const registry = new CrewRegistry(null);
  const engine = new Engine({ graph, router, registry, signer, now: () => clock.t, publish: async (topic, payload) => { published.push({ topic, payload }); } });
  const dev = new SimCrewDevice('AMB-017', { now: () => clock.t });
  registry.register('AMB-017', dev.publicB64u);
  return { engine, dev, published, registry };
}
const dest = (() => { const [lat, lon] = xy(3000, EB_Y); return { lat, lon }; })();
const pos = (x, speed = 12) => { const a = ambulanceAt(x, speed); return { lat: a.lat, lon: a.lon, speed_mps: speed, heading_deg: 90 }; };

test('crew -> backend replay: the same signed message twice is rejected the second time', async () => {
  const clock = { t: 1_800_000_000_000 };
  const { engine, dev } = makeEngine(clock);
  const m = dev.report({ ...pos(100), dest });
  assert.equal((await engine.ingest(m)).ok, true);
  const again = await engine.ingest(m);
  assert.deepEqual([again.ok, again.reason], [false, 'replay']);
});

test('crew -> backend replay: an older seq (even if freshly signed) and non-integer seq are rejected', async () => {
  const clock = { t: 1_800_000_000_000 };
  const { engine, dev } = makeEngine(clock);
  const first = dev.report({ ...pos(100), dest, seq: 500 });
  assert.equal((await engine.ingest(first)).ok, true);
  assert.equal((await engine.ingest(dev.report({ ...pos(110), seq: 499 }))).reason, 'replay');
  assert.equal((await engine.ingest(dev.report({ ...pos(110), seq: 500 }))).reason, 'replay');
  assert.equal((await engine.ingest(dev.report({ ...pos(110), seq: 1.5 }))).reason, 'bad_seq');
  assert.equal((await engine.ingest(dev.report({ ...pos(110), seq: 501 }))).ok, true);
});

test('crew -> backend: stale (> 10 s) and far-future timestamps are rejected; boundaries accepted', async () => {
  const clock = { t: 1_800_000_000_000 };
  const { engine, dev } = makeEngine(clock);
  const stale = dev.report({ ...pos(100), dest, t_ms: clock.t - CREW_SKEW_PAST_MS - 1 });
  assert.equal((await engine.ingest(stale)).reason, 'stale');
  const future = dev.report({ ...pos(100), dest, t_ms: clock.t + CREW_SKEW_FUTURE_MS + 1 });
  assert.equal((await engine.ingest(future)).reason, 'future');
  assert.equal((await engine.ingest(dev.report({ ...pos(100), dest, t_ms: clock.t - CREW_SKEW_PAST_MS }))).ok, true);
});

test('a replay of an old captured message after the window is rejected as stale even with a fresh engine (restart)', async () => {
  const clock = { t: 1_800_000_000_000 };
  const a = makeEngine(clock);
  const captured = a.dev.report({ ...pos(100), dest });
  assert.equal((await a.engine.ingest(captured)).ok, true);
  clock.t += 30_000;
  const restarted = new Engine({ graph, router, registry: (() => { const r = new CrewRegistry(null); r.register('AMB-017', a.dev.publicB64u); return r; })(), signer, now: () => clock.t, publish: async () => {} });
  assert.equal((await restarted.ingest(captured)).reason, 'stale'); // seq memory was lost, the timestamp still blocks it
});

test('unexpected fields (e.g. patient data) are rejected: allowlist schema', async () => {
  const clock = { t: 1_800_000_000_000 };
  const { engine, dev } = makeEngine(clock);
  const obj = { v: 1, vehicle: 'AMB-017', seq: 9001, t_ms: clock.t, state: 'EMERGENCY_RUN', siren: true, pos: pos(100), dest, patient_name: 'x' };
  const r = await engine.ingest(signMessage(obj, dev.privateKey));
  assert.deepEqual([r.ok, r.reason], [false, 'invalid']);
  assert.match(r.detail, /unexpected_field:patient_name/);
});

test('corridor -> phone replay: verifier rejects the same corridor twice and any lower seq; accepts higher', async () => {
  const clock = { t: 1_800_000_000_000 };
  const { engine, dev, published } = makeEngine(clock);
  await engine.ingest(dev.report({ ...pos(100), dest }));
  clock.t += 2000;
  await engine.ingest(dev.report({ ...pos(124) }));
  const [c1, c2] = [...new Map(published.map((p) => [p.payload, p])).values()].map((p) => p.payload);
  const v = new CorridorVerifier(publicKeyDoc([signer]));
  assert.equal(v.verify(c2, clock.t).ok, true);
  assert.equal(v.verify(c2, clock.t).reason, 'replay');
  assert.equal(v.verify(c1, clock.t).reason, 'replay'); // older seq than the one already seen
});

test('TTL: corridor valid until t+10 s, expired at/after; REST latest drops it; phone matcher says expired', async () => {
  const clock = { t: 1_800_000_000_000 };
  const { engine, dev, published } = makeEngine(clock);
  const r = await engine.ingest(dev.report({ ...pos(500), dest }));
  assert.equal(r.ok, true);
  const cell = r.cells[0];
  assert.equal(engine.latestFor(cell).length, 1);
  const raw = published[0].payload;
  const v = new CorridorVerifier(publicKeyDoc([signer]));
  const t0 = clock.t;
  assert.equal(v.verify(raw, t0 + 9_999).ok, true);
  assert.equal(new CorridorVerifier(publicKeyDoc([signer])).verify(raw, t0 + 10_000).reason, 'expired');
  clock.t = t0 + 9_999; assert.equal(engine.latestFor(cell).length, 1);
  clock.t = t0 + 10_000; assert.equal(engine.latestFor(cell).length, 0);
  // matcher also refuses an expired corridor
  const parsed = JSON.parse(raw.replace(/,"sig":"[^"]+"\}$/, '}'));
  const [la, lo] = xy(1000, EB_Y);
  assert.equal(matchPointInCorridor(parsed, graph, { lat: la, lon: lo, heading_deg: 90, layer: 1 }, t0 + 10_000).reason, 'expired');
});

test('TTL bounds: ttl_s above the 60 s maximum validity, zero or missing is rejected by the phone verifier', () => {
  const v = new CorridorVerifier(publicKeyDoc([signer]));
  const now = 1_000_000;
  const mk = (ttl, seq) => signMessage({ v: 1, kid: 'srv-test', vehicle: 'AMB-1', seq, t_ms: now, ttl_s: ttl }, serverKp.privateKey);
  assert.equal(v.verify(mk(MAX_VALIDITY_S + 1, 1), now).reason, 'bad_ttl');
  assert.equal(v.verify(mk(0, 2), now).reason, 'bad_ttl');
  assert.equal(v.verify(mk(MAX_VALIDITY_S, 3), now).ok, true);
});

test('a corridor stamped in the future is rejected (clock manipulation / replay-ahead)', () => {
  const v = new CorridorVerifier(publicKeyDoc([signer]));
  const m = signMessage({ v: 1, kid: 'srv-test', vehicle: 'AMB-1', seq: 1, t_ms: 2_000_000, ttl_s: 10 }, serverKp.privateKey);
  assert.equal(v.verify(m, 1_000_000).reason, 'future');
});

test('siren off: corridor is published with no segments (nothing alertable); ENDED publishes an empty terminal corridor', async () => {
  const clock = { t: 1_800_000_000_000 };
  const { engine, dev, published } = makeEngine(clock);
  await engine.ingest(dev.report({ ...pos(500), dest, siren: false }));
  const quiet = JSON.parse(published[0].payload.replace(/,"sig":"[^"]+"\}$/, '}'));
  assert.equal(quiet.siren, false); assert.deepEqual(quiet.segments, []);
  clock.t += 2000;
  await engine.ingest(dev.report({ ...pos(520), state: 'ENDED', siren: false }));
  const ended = JSON.parse(published.at(-1).payload.replace(/,"sig":"[^"]+"\}$/, '}'));
  assert.equal(ended.state, 'ENDED'); assert.deepEqual(ended.segments, []);
});
