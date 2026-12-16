import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCorridor, RoutePlan, MAX_SEG_LEN_M, OFF_ROUTE_M } from '../src/corridor.js';
import { effectiveLayer } from '../src/graph.js';
import { matchPointInCorridor } from '../src/matcher.js';
import { angleDiff, bearing, haversine, geohashEncode, geohashNeighbourhood } from '../src/geo.js';
import { graph, xy, eastbound, ambulanceAt, WAY, EB_Y, WB_Y } from './helpers.js';

test('geo: bearing, angle difference, geohash known vector', () => {
  assert.ok(Math.abs(bearing([0, 0], [0, 1]) - 90) < 1e-6);
  assert.equal(angleDiff(350, 10), 20);
  assert.equal(angleDiff(0, 180), 180);
  assert.equal(geohashEncode(57.64911, 10.40744, 11), 'u4pruydqqvj'); // worked example on en.wikipedia.org/wiki/Geohash
  assert.equal(geohashNeighbourhood('tepf8').length, 9);
});

test('lookahead is clamped to 300..800 m and scales with speed', async () => {
  const plan = await eastbound();
  const slow = buildCorridor(plan, ambulanceAt(200, 3));
  const mid = buildCorridor(plan, ambulanceAt(200, 12));
  const fast = buildCorridor(plan, ambulanceAt(200, 30));
  assert.equal(slow.lookahead_m, 300);
  assert.equal(mid.lookahead_m, 720);
  assert.equal(fast.lookahead_m, 800);
});

test('lookahead is shorter than 300 m only because the route ends', async () => {
  const plan = await eastbound();
  const c = buildCorridor(plan, ambulanceAt(2950, 12));
  assert.ok(c.lookahead_m < 300 && c.lookahead_m >= 40, `got ${c.lookahead_m}`);
});

test('segments are contiguous, bounded in length, with monotone ETA and a sensible direction', async () => {
  const plan = await eastbound();
  const c = buildCorridor(plan, ambulanceAt(100, 12));
  assert.ok(c.segments.length >= 4);
  let prevEnd = 0; let prevEta = 0;
  for (const s of c.segments) {
    assert.equal(s.s0_m, prevEnd, 'contiguous');
    assert.ok(s.s1_m - s.s0_m <= MAX_SEG_LEN_M + 1);
    assert.ok(s.eta_s >= prevEta && s.eta_end_s >= s.eta_s, 'eta monotone');
    assert.ok(angleDiff(s.dir, 90) <= 2, `eastbound dir ${s.dir}`);
    assert.ok(s.geom.length >= 2);
    prevEnd = s.s1_m; prevEta = s.eta_end_s;
  }
  assert.ok(Math.abs(prevEta - 60) < 3, `720 m at 12 m/s is ~60 s, got ${prevEta}`);
});

test('flyover: corridor carries the bridge way with layer 1; underneath way is never listed', async () => {
  const plan = await eastbound(); // router prefers the flyover (no signal, faster)
  const c = buildCorridor(plan, ambulanceAt(700, 12));
  const fly = c.segments.filter((s) => s.way_id === WAY.EB_FLY);
  assert.ok(fly.length >= 2, 'flyover segments present');
  for (const s of fly) { assert.equal(s.layer, 1); assert.equal(s.bridge, true); assert.equal(s.layer_src, 'tag'); }
  assert.ok(!c.segments.some((s) => s.way_id === WAY.EB_UNDER), 'at-grade road under the flyover must not be in the corridor');
  const ground = c.segments.filter((s) => s.way_id === WAY.EB_WEST || s.way_id === WAY.EB_EAST);
  for (const s of ground) assert.equal(s.layer, 0);
});

test('flyover: when the route uses the at-grade road, flyover is excluded and layer is 0', async () => {
  const plan = await eastbound({ avoidFlyover: true });
  const c = buildCorridor(plan, ambulanceAt(700, 12));
  assert.ok(c.segments.some((s) => s.way_id === WAY.EB_UNDER && s.layer === 0 && s.bridge === false));
  assert.ok(!c.segments.some((s) => s.way_id === WAY.EB_FLY));
});

test('flyover + phone layers: phone below the flyover is not matched, phone on it is; unknown layer never matches', async () => {
  const plan = await eastbound();
  const amb = ambulanceAt(500, 12);
  const c = buildCorridor(plan, amb);
  const nowMs = 1_000_000;
  const corridor = { state: 'EMERGENCY_RUN', siren: true, t_ms: nowMs, ttl_s: 10, segments: c.segments };
  const [la, lo] = xy(1000, EB_Y);
  const onFly = matchPointInCorridor(corridor, graph, { lat: la, lon: lo, heading_deg: 90, layer: 1 }, nowMs);
  const below = matchPointInCorridor(corridor, graph, { lat: la, lon: lo, heading_deg: 90, layer: 0 }, nowMs);
  const unknown = matchPointInCorridor(corridor, graph, { lat: la, lon: lo, heading_deg: 90, layer: null }, nowMs);
  assert.equal(onFly.match, true, JSON.stringify(onFly));
  assert.equal(below.match, false); // same lat/lon, layer 0 -> snaps to the at-grade way, not in the corridor
  assert.equal(below.reason, 'not_in_corridor');
  assert.equal(unknown.match, false);
  assert.equal(unknown.reason, 'layer_unknown');
});

test('divided carriageways: the opposite carriageway 18 m away is a different way and does not match', async () => {
  const plan = await eastbound();
  const c = buildCorridor(plan, ambulanceAt(100, 12));
  const ids = new Set(c.segments.map((s) => s.way_id));
  for (const w of [WAY.WB_EAST, WAY.WB_FLY, WAY.WB_UNDER, WAY.WB_WEST]) assert.ok(!ids.has(w), `westbound way ${w} must not appear`);
  const nowMs = 5_000;
  const corridor = { state: 'EMERGENCY_RUN', siren: true, t_ms: nowMs, ttl_s: 10, segments: c.segments };
  const [la, lo] = xy(500, WB_Y); // same x, other carriageway, travelling west
  const other = matchPointInCorridor(corridor, graph, { lat: la, lon: lo, heading_deg: 270, layer: 0 }, nowMs);
  assert.equal(other.match, false);
  const [la2, lo2] = xy(500, EB_Y); // same carriageway
  assert.equal(matchPointInCorridor(corridor, graph, { lat: la2, lon: lo2, heading_deg: 90, layer: 0 }, nowMs).match, true);
  // head-on on the SAME one-way carriageway (wrong-way driver): no snap -> no alert (spec: contra-flow gets no alert in the pilot)
  const wrongWay = matchPointInCorridor(corridor, graph, { lat: la2, lon: lo2, heading_deg: 270, layer: 0 }, nowMs);
  assert.equal(wrongWay.match, false);
});

test('parallel service road 21 m away is a different way and does not match', async () => {
  const plan = await eastbound();
  const c = buildCorridor(plan, ambulanceAt(100, 12));
  assert.ok(!c.segments.some((s) => s.way_id === WAY.SERVICE));
  const nowMs = 5_000;
  const corridor = { state: 'EMERGENCY_RUN', siren: true, t_ms: nowMs, ttl_s: 10, segments: c.segments };
  const [la, lo] = xy(500, 30);
  const r = matchPointInCorridor(corridor, graph, { lat: la, lon: lo, heading_deg: 90, layer: 0 }, nowMs);
  assert.equal(r.match, false);
});

test('TTA window: too near and too far are not alerted', async () => {
  const plan = await eastbound();
  const c = buildCorridor(plan, ambulanceAt(100, 12));
  const nowMs = 5_000;
  const corridor = { state: 'EMERGENCY_RUN', siren: true, t_ms: nowMs, ttl_s: 10, segments: c.segments };
  const at = (cor, x) => { const [la, lo] = xy(x, EB_Y); return matchPointInCorridor(cor, graph, { lat: la, lon: lo, heading_deg: 90, layer: 0 }, nowMs); };
  assert.equal(at(corridor, 250).reason, 'tta_too_near'); // 150 m ahead at 12 m/s = 12.5 s
  assert.equal(at(corridor, 560).match, true); // 460 m = 38 s
  // slow ambulance: the 300 m minimum corridor reaches points that are more than 60 s away
  const slow = buildCorridor(plan, ambulanceAt(100, 3));
  const slowCor = { ...corridor, segments: slow.segments };
  const far = at(slowCor, 350); // 250 m at 3 m/s = 83 s
  assert.equal(far.reason, 'tta_too_far');
});

test('off-route ambulance gets no corridor', async () => {
  const plan = await eastbound();
  const [lat, lon] = xy(500, 400);
  const c = buildCorridor(plan, { lat, lon, speed_mps: 12, heading_deg: 90 });
  assert.equal(c.offRoute, true);
  assert.ok(c.dist > OFF_ROUTE_M);
});

test('edges without an OSM way get way_id 0 and layer null (phones must not alert)', async () => {
  // route jumps between two nodes that are not adjacent in any way -> no way for that edge
  const nodes = graph.ways.get(WAY.EB_WEST).nodes;
  const plan = new RoutePlan(graph, { nodes: [nodes[0], nodes[3], nodes[4]], durations: [20, 5], source: 'test' });
  assert.equal(plan.edgesWithoutWay, 1);
  const [lat, lon] = graph.coord(nodes[0]);
  const c = buildCorridor(plan, { lat, lon, speed_mps: 10, heading_deg: 90 });
  const bad = c.segments.find((s) => s.way_id === 0);
  assert.ok(bad); assert.equal(bad.layer, null);
});

test('effectiveLayer follows OSM semantics and does not guess on bad values', () => {
  assert.deepEqual(effectiveLayer({}), { layer: 0, layer_src: 'default', bridge: false, tunnel: false });
  assert.deepEqual(effectiveLayer({ bridge: 'yes' }), { layer: 1, layer_src: 'inferred', bridge: true, tunnel: false });
  assert.deepEqual(effectiveLayer({ tunnel: 'yes' }), { layer: -1, layer_src: 'inferred', bridge: false, tunnel: true });
  assert.equal(effectiveLayer({ bridge: 'yes', layer: '2' }).layer, 2);
  assert.equal(effectiveLayer({ layer: '1;2' }).layer, null);
  assert.equal(effectiveLayer({ bridge: 'no' }).bridge, false);
});

test('distance sanity: corridor length equals haversine along the way (within 2%)', async () => {
  const plan = await eastbound();
  const c = buildCorridor(plan, ambulanceAt(100, 12));
  const first = c.segments[0].geom[0];
  const last = c.segments.at(-1).geom.at(-1);
  const straight = haversine(first, last); // route is straight east here
  assert.ok(Math.abs(straight - c.lookahead_m) / c.lookahead_m < 0.02, `${straight} vs ${c.lookahead_m}`);
});

test('layer defence in depth: each check works alone (snap filter AND corridor-segment layer comparison)', async () => {
  const plan = await eastbound();
  const c = buildCorridor(plan, ambulanceAt(500, 12));
  const nowMs = 1_000_000;
  const corridor = { state: 'EMERGENCY_RUN', siren: true, t_ms: nowMs, ttl_s: 10, segments: c.segments };
  const [la, lo] = xy(1000, EB_Y);
  // (a) snap filter alone: a map whose snap() ignores layers would return the at-grade way, which is not in the corridor -> still no match
  const noLayerSnap = { snap: (p, h) => ({ wayId: WAY.EB_UNDER, idx: 0, dist: 0 }) };
  assert.equal(matchPointInCorridor(corridor, noLayerSnap, { lat: la, lon: lo, heading_deg: 90, layer: 0 }, nowMs).match, false);
  // (b) segment-layer comparison alone: if a (buggy) snap returned the FLYOVER way for a phone that says layer 0, the layer comparison must still refuse
  const wrongSnap = { snap: () => ({ wayId: WAY.EB_FLY, idx: 0, dist: 0 }) };
  const r = matchPointInCorridor(corridor, wrongSnap, { lat: la, lon: lo, heading_deg: 90, layer: 0 }, nowMs);
  assert.equal(r.match, false);
  // sanity: same wrong snap but with the phone really on layer 1 does match
  assert.equal(matchPointInCorridor(corridor, wrongSnap, { lat: la, lon: lo, heading_deg: 90, layer: 1 }, nowMs).match, true);
  // and the real graph snap filter alone refuses to snap a layer-0 phone to the flyover way
  const s = graph.snap(xy(1000, EB_Y), 90, 0);
  assert.notEqual(s.wayId, WAY.EB_FLY);
  assert.equal(graph.snap(xy(1000, EB_Y), 90, 1).wayId, WAY.EB_FLY);
});
