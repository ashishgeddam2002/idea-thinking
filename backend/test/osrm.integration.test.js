// Runs only when a LOCAL OSRM (scripts/osrm_setup.sh) and the real way index (data/generated/hyd_ways.json.gz) are present.
// Otherwise every test here is reported as SKIPPED with the reason: it is not silently passing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RoadGraph } from '../src/graph.js';
import { OsrmRouter } from '../src/router/osrm.js';
import { RoutePlan, buildCorridor } from '../src/corridor.js';
import { Engine } from '../src/service.js';
import { CrewRegistry } from '../src/registry.js';
import { SimCrewDevice, trackAlong } from '../src/sim.js';
import { CorridorVerifier } from '../src/matcher.js';
import { generateKeyPair, publicKeyDoc } from '../src/sign.js';
import { ROOT } from './helpers.js';

const idx = path.join(ROOT, 'data/generated/hyd_ways.json.gz');
const router = new OsrmRouter();
let skip = false;
if (!fs.existsSync(idx)) skip = `real way index missing (${idx}); run scripts/osrm_setup.sh`;
else if (!(await router.ping())) skip = 'no local OSRM on OSRM_URL (default http://127.0.0.1:5000); run scripts/osrm_setup.sh';
const graph = skip ? null : RoadGraph.load(idx);

// Hitec City -> Secunderabad station; passes Durgam Cheruvu Bridge (OSM way 852586032, layer=1, bridge=yes) about 1.9 km in.
const A = [17.4435, 78.3772]; const B = [17.4337, 78.5016];

test('real OSM: every routed edge maps to an OSM way (coverage) and real bridge/tunnel tags are present', { skip }, async () => {
  const plan = new RoutePlan(graph, await router.route(A, B));
  assert.equal(plan.unmappedNodes, 0);
  assert.equal(plan.edgesWithoutWay, 0);
  const bridge = plan.edges.filter((e) => e.way?.bridge && e.way.layer === 1);
  assert.ok(bridge.length > 0, 'route contains bridge edges with layer 1');
  assert.ok(plan.edges.some((e) => e.way?.id === 852586032), 'Durgam Cheruvu Bridge way is on the route');
});

test('real OSM: a corridor cut 300 m before the bridge includes the bridge way on layer 1', { skip }, async () => {
  const plan = new RoutePlan(graph, await router.route(A, B));
  const i = plan.edges.findIndex((e) => e.way?.id === 852586032);
  const s = plan.cum[i] - 300;
  const e0 = plan.cum.findIndex((c) => c >= s);
  const p = plan.pts[e0];
  const c = buildCorridor(plan, { lat: p[0], lon: p[1], speed_mps: 13, heading_deg: 0 });
  assert.ok(c.lookahead_m >= 300 && c.lookahead_m <= 800);
  const br = c.segments.filter((x) => x.way_id === 852586032);
  assert.ok(br.length > 0);
  for (const x of br) { assert.equal(x.layer, 1); assert.equal(x.bridge, true); }
  assert.ok(c.segments.every((x) => x.way_id !== 0));
});

test('real OSM + OSRM through the engine: signed corridors for a replayed track verify, with way ids from the real map', { skip }, async () => {
  const clock = { t: 1_800_000_000_000 };
  const kp = generateKeyPair();
  const signer = { kid: 'srv-int', privateKey: kp.privateKey, publicKey: kp.publicKey };
  const registry = new CrewRegistry(null);
  const out = [];
  const engine = new Engine({ graph, router, registry, signer, now: () => clock.t, publish: async (t, p) => out.push(p) });
  const dev = new SimCrewDevice('AMB-017', { now: () => clock.t });
  registry.register('AMB-017', dev.publicB64u);
  const plan = new RoutePlan(graph, await router.route(A, B));
  const track = trackAlong(plan, { speed_mps: 13, dt: 2 }).slice(0, 12);
  const dest = { lat: B[0], lon: B[1] };
  const verifier = new CorridorVerifier(publicKeyDoc([signer]));
  let n = 0;
  for (const [k, pt] of track.entries()) {
    const r = await engine.ingest(dev.report({ lat: pt.lat, lon: pt.lon, speed_mps: pt.speed_mps, heading_deg: pt.heading_deg, dest: k === 0 ? dest : undefined }));
    assert.equal(r.ok, true, JSON.stringify(r));
    clock.t += 2000;
    n++;
  }
  const uniq = [...new Set(out)];
  assert.equal(uniq.length, n);
  let ok = 0;
  for (const raw of uniq) { clock.t = JSON.parse(raw.replace(/,"sig":"[^"]+"\}$/, '}')).t_ms + 1000; if (verifier.verify(raw, clock.t).ok) ok++; }
  assert.equal(ok, n);
  assert.equal(engine.metrics.counters.get('reroutes'), 1, 'one route computation, then the plan is reused while on route');
  assert.equal(engine.metrics.counters.get('edges_without_way') ?? 0, 0);
});
