// End-to-end: real HTTP + real MQTT broker on loopback, a mock phone subscriber doing point-in-corridor matching.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mqtt from 'mqtt';
import { startServer } from '../src/server.js';
import { SimCrewDevice } from '../src/sim.js';
import { CorridorVerifier, matchPointInCorridor } from '../src/matcher.js';
import { geohashEncode, geohashNeighbourhood } from '../src/geo.js';
import { sha256hex } from '../src/partners.js';
import { graph, router, xy, EB_Y, WB_Y, ambulanceAt, WAY } from './helpers.js';

const clock = { t: 1_800_000_000_000 };
let srv; let base; let dev; let partnerToken; let keyDoc;

const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });
const get = (path, headers = {}) => fetch(base + path, { headers });
const dest = (() => { const [lat, lon] = xy(3000, EB_Y); return { lat, lon }; })();
const pos = (x, speed = 12) => { const a = ambulanceAt(x, speed); return { lat: a.lat, lon: a.lon, speed_mps: speed, heading_deg: 90 }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** mqtt.js throws when any topic is refused; the SUBACK return codes are on the error. */
async function granted(client, topics) {
  try { return (await client.subscribeAsync(topics, { qos: 0 })).map((g) => g.qos); } catch (e) { return e.packet.granted; }
}

/** A mock driver phone: anonymous MQTT subscriber to its 3x3 geohash neighbourhood; keeps only verified corridors. */
async function phone(centerLat, centerLon) {
  const cell = geohashEncode(centerLat, centerLon, 5);
  const topics = geohashNeighbourhood(cell).map((c) => `corridor/v1/${c}`);
  const client = await mqtt.connectAsync(`mqtt://127.0.0.1:${srv.mqttPort}`, { clientId: `phone-${Math.random().toString(36).slice(2)}` });
  const verifier = new CorridorVerifier(keyDoc);
  const received = []; const rejected = [];
  client.on('message', (topic, payload) => {
    const raw = payload.toString('utf8');
    const v = verifier.verify(raw, clock.t);
    (v.ok ? received : rejected).push(v.ok ? v.corridor : v.reason);
  });
  const g = await granted(client, topics);
  assert.ok(g.every((q) => q !== 128), 'subscribed to 9 cells');
  return { client, received, rejected, topics, async close() { await client.endAsync(); } };
}

before(async () => {
  // pin the SYNTHETIC graph so this test is hermetic even when a real OSM index and OSRM are present on the machine
  srv = await startServer({ graph, router, ephemeral: true, httpPort: 0, mqttPort: 0, wsPort: 0, now: () => clock.t, adminToken: 'adm' });
  base = `http://127.0.0.1:${srv.httpPort}`;
  dev = new SimCrewDevice('AMB-017', { now: () => clock.t });
  srv.registry.register('AMB-017', dev.publicB64u);
  partnerToken = srv.partners.add('partner-a', { scopes: ['corridors:read', 'outcomes:write', 'outcomes:read'] });
  keyDoc = await (await get('/v1/keys')).json();
});
after(async () => { await srv.close(); });

test('GET /v1/keys serves the public key in the format the driver app needs', () => {
  assert.equal(keyDoc.alg, 'Ed25519');
  assert.equal(keyDoc.keys.length, 1);
  assert.match(keyDoc.keys[0].x, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(keyDoc.keys[0].kid, srv.serverKeys.current.kid);
});

test('E2E: ambulance runs east on the flyover road; phones get a signed corridor and only the right ones match', async () => {
  const [aLat, aLon] = xy(500, EB_Y);
  const ph = await phone(aLat, aLon);
  const sentSeq = [];
  // crew posts 4 reports 2 s apart (fake clock advances); ambulance moves 24 m per report at 12 m/s
  for (let i = 0; i < 4; i++) {
    const r = await post('/v1/crew/report', dev.report({ ...pos(500 + 24 * i), dest }));
    assert.equal(r.status, 202, await r.clone().text());
    sentSeq.push((await r.json()).seq);
    if (i < 3) clock.t += 2000;
  }
  await sleep(150); // loopback delivery
  assert.equal(ph.rejected.length, 0, `unexpected rejections: ${ph.rejected}`);
  assert.equal(ph.received.length, 4, 'one corridor per report, strictly increasing seq');
  assert.deepEqual(ph.received.map((c) => c.seq), sentSeq);
  const c = ph.received.at(-1);
  assert.equal(c.vehicle, 'AMB-017'); assert.equal(c.state, 'EMERGENCY_RUN'); assert.equal(c.ttl_s, 10); assert.equal(c.map, 'synthetic');
  assert.ok(c.lookahead_m >= 300 && c.lookahead_m <= 800);
  assert.ok(c.segments.some((s) => s.way_id === WAY.EB_FLY && s.layer === 1 && s.bridge));

  // ambulance is now at x = 500 + 72 = 572 m, speed 12 m/s. Phones at (x, y, heading, layer):
  const me = (x, y, heading_deg, layer) => { const [lat, lon] = xy(x, y); return { lat, lon, heading_deg, layer }; };
  const t = clock.t;
  const check = (m) => matchPointInCorridor(c, graph, m, t);
  assert.equal(check(me(1000, EB_Y, 90, 1)).match, true, 'on the flyover, same direction, ~430 m ahead');
  assert.equal(check(me(1000, EB_Y, 90, 0)).match, false, 'under the flyover (layer 0): not alerted');
  assert.equal(check(me(1000, EB_Y, 90, null)).reason, 'layer_unknown');
  assert.equal(check(me(1000, WB_Y, 270, 1)).match, false, 'other carriageway, other direction');
  assert.equal(check(me(1000, WB_Y, 270, 0)).match, false);
  assert.equal(check(me(1400, EB_Y, 90, 0)).match, false, 'beyond the corridor end');
  assert.equal(check(me(400, EB_Y, 90, 0)).match, false, 'behind the ambulance');
  assert.equal(check(me(700, 30, 90, 0)).match, false, 'on the parallel service road');
  assert.equal(check(me(1000, 1, 0, 0)).match, false, 'on the cross road (different way)');
  assert.equal(check(me(700, EB_Y, 270, 0)).match, false, 'same carriageway but wrong-way (contra-flow): no alert');

  // end the run: phones receive an ENDED corridor with no segments and stop alerting
  clock.t += 2000;
  const end = await post('/v1/crew/report', dev.report({ ...pos(600), state: 'ENDED', siren: false }));
  assert.equal(end.status, 202);
  await sleep(100);
  const last = ph.received.at(-1);
  assert.equal(last.state, 'ENDED'); assert.deepEqual(last.segments, []);
  assert.equal(matchPointInCorridor(last, graph, me(1000, EB_Y, 90, 1), clock.t).reason, 'not_emergency');
  await ph.close();
});

test('E2E: a phone that is far away (a different cell neighbourhood) receives nothing', async () => {
  const far = await phone(17.52, 78.30); // ~15 km from the synthetic layout
  const [aLat, aLon] = xy(500, EB_Y);
  clock.t += 2000;
  await post('/v1/crew/report', dev.report({ ...pos(500), dest }));
  await sleep(100);
  assert.equal(far.received.length, 0);
  await far.close();
  clock.t += 2000;
  await post('/v1/crew/report', dev.report({ ...pos(500), state: 'CANCELLED', siren: false }));
});

test('E2E: replayed and tampered reports are rejected over HTTP', async () => {
  clock.t += 2000;
  const m = dev.report({ ...pos(500), dest });
  assert.equal((await post('/v1/crew/report', m)).status, 202);
  assert.equal((await post('/v1/crew/report', m)).status, 409); // replay
  const tampered = dev.report({ ...pos(500), dest }).replace('"siren":true', '"siren":false');
  assert.equal((await post('/v1/crew/report', tampered)).status, 401);
  const stranger = new SimCrewDevice('AMB-999', { now: () => clock.t });
  assert.equal((await post('/v1/crew/report', stranger.report({ ...pos(500), dest }))).status, 401); // not registered
  await post('/v1/crew/report', dev.report({ ...pos(500), state: 'CANCELLED', siren: false }));
});

test('E2E: broker is read-only and wildcard-free; clients cannot publish or subscribe to everything', async () => {
  const ph = await phone(...xy(500, EB_Y));
  const attacker = await mqtt.connectAsync(`mqtt://127.0.0.1:${srv.mqttPort}`);
  const g = await granted(attacker, ['#', 'corridor/v1/#', 'corridor/v1/+', '$SYS/#', 'corridor/v1/tepf8']);
  assert.deepEqual(g, [128, 128, 128, 128, 0], 'only the exact cell topic is granted');
  // forged corridor published by a client must never reach other subscribers
  attacker.on('error', () => {});
  attacker.publish(ph.topics[0], '{"v":1,"forged":true}');
  await sleep(200);
  assert.equal(ph.received.length + ph.rejected.length, 0);
  await attacker.endAsync(true);
  // more than 9 cells per anonymous client is refused
  const greedy = await mqtt.connectAsync(`mqtt://127.0.0.1:${srv.mqttPort}`);
  const many = Array.from({ length: 12 }, (_, i) => `corridor/v1/tep${'0123456789bc'[i]}8`);
  const gg = await granted(greedy, many);
  assert.equal(gg.filter((q) => q !== 128).length, 9);
  await greedy.endAsync(true);
  await ph.close();
});

test('MQTT over WebSocket (browser/PWA partners): same rules, receives a verified corridor', async () => {
  clock.t += 2000;
  const [aLat, aLon] = xy(500, EB_Y);
  const cell = geohashEncode(aLat, aLon, 5);
  const ws = await mqtt.connectAsync(`ws://127.0.0.1:${srv.wsPort}`, { protocolVersion: 4 });
  const got = [];
  ws.on('message', (t, p) => got.push(p.toString('utf8')));
  assert.deepEqual(await granted(ws, [`corridor/v1/${cell}`, 'corridor/v1/#']), [0, 128]);
  await post('/v1/crew/report', dev.report({ ...pos(500), dest }));
  await sleep(150);
  assert.equal(got.length, 1);
  assert.equal(new CorridorVerifier(keyDoc).verify(got[0], clock.t).ok, true);
  await ws.endAsync(true);
  clock.t += 2000;
  await post('/v1/crew/report', dev.report({ ...pos(500), state: 'CANCELLED', siren: false }));
});

test('Partner API: auth, scopes, GET /v1/corridors?cell= returns signed messages that verify; TTL empties it', async () => {
  clock.t += 2000;
  const r0 = await post('/v1/crew/report', dev.report({ ...pos(500), dest }));
  assert.equal(r0.status, 202);
  const [aLat, aLon] = xy(500, EB_Y);
  const cell = geohashEncode(aLat, aLon, 5);
  assert.equal((await get(`/v1/corridors?cell=${cell}`)).status, 401);
  assert.equal((await get(`/v1/corridors?cell=${cell}`, { 'x-api-key': 'cp_nope_nope_nope' })).status, 401);
  assert.equal((await get('/v1/corridors?cell=bad', { 'x-api-key': partnerToken })).status, 400);
  const ok = await get(`/v1/corridors?cell=${cell}`, { authorization: `Bearer ${partnerToken}` });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.messages.length, 1);
  const v = new CorridorVerifier(keyDoc).verify(body.messages[0], clock.t);
  assert.equal(v.ok, true, v.reason);
  assert.equal(v.corridor.vehicle, 'AMB-017');
  // read-only token: scope missing -> 403
  const ro = srv.partners.add('partner-ro', { scopes: ['corridors:read'] });
  assert.equal((await post('/v1/outcomes', { cell, window_start: 1_800_000_000 - (1_800_000_000 % 3600), alerts_shown: 6, slowed_or_moved: 3 }, { 'x-api-key': ro })).status, 403);
  // TTL
  clock.t += 10_001;
  const gone = await (await get(`/v1/corridors?cell=${cell}`, { 'x-api-key': partnerToken })).json();
  assert.deepEqual(gone.messages, []);
  await post('/v1/crew/report', dev.report({ ...pos(500), state: 'CANCELLED', siren: false }));
});

test('Partner API: outcomes are counts only; rider-like fields rejected; small counts suppressed on read', async () => {
  const [aLat, aLon] = xy(500, EB_Y);
  const cell = geohashEncode(aLat, aLon, 5);
  const hour = 1_800_000_000 - (1_800_000_000 % 3600);
  const H = { 'x-api-key': partnerToken };
  for (const extra of [{ device_id: 'abc' }, { lat: 17.4 }, { rider: 'x' }, { user_id: 1 }]) {
    const r = await post('/v1/outcomes', { cell, window_start: hour, alerts_shown: 10, slowed_or_moved: 4, ...extra }, H);
    assert.equal(r.status, 400, JSON.stringify(extra));
    assert.match((await r.json()).error, /unexpected field/);
  }
  assert.equal((await post('/v1/outcomes', { cell, window_start: hour, alerts_shown: 3, slowed_or_moved: 9 }, H)).status, 400);
  assert.equal((await post('/v1/outcomes', { cell, window_start: hour + 5, alerts_shown: 3, slowed_or_moved: 1 }, H)).status, 400);
  assert.equal((await post('/v1/outcomes', { cell, window_start: hour, alerts_shown: 2, slowed_or_moved: 1 }, H)).status, 202);
  let rows = (await (await get(`/v1/outcomes?cell=${cell}`, H)).json()).rows;
  assert.deepEqual(rows, [{ cell, window_start: hour, suppressed: true }], 'below k_min the numbers are not returned');
  assert.equal((await post('/v1/outcomes', { cell, window_start: hour, alerts_shown: 38, slowed_or_moved: 21 }, H)).status, 202);
  rows = (await (await get(`/v1/outcomes?cell=${cell}`, H)).json()).rows;
  assert.deepEqual(rows, [{ cell, window_start: hour, alerts_shown: 40, slowed_or_moved: 22 }]);
});

test('Partner API: rate limit returns 429 with Retry-After; tokens are stored hashed', async () => {
  const tok = srv.partners.add('partner-rl', { scopes: ['corridors:read'], ratePerMin: 3 });
  const cell = geohashEncode(...xy(500, EB_Y), 5);
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await get(`/v1/corridors?cell=${cell}`, { 'x-api-key': tok })).status);
  assert.deepEqual(codes, [200, 200, 200, 429, 429]);
  const stored = JSON.stringify([...srv.partners.byHash.values()]);
  assert.ok(!stored.includes(tok) && stored.includes(sha256hex(tok)));
});

test('admin metrics are hidden without the admin token', async () => {
  assert.equal((await get('/v1/admin/metrics')).status, 404);
  const m = await (await get('/v1/admin/metrics', { 'x-admin-token': 'adm' })).json();
  assert.ok(m.counters.corridors_published > 0);
});
