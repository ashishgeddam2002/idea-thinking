// Generates golden fixtures for the Android core tests from the REAL backend code (branch claude/backend-corridor).
// Usage: copy this file into backend/scripts/, then:  node scripts/gen_backend_fixtures.mjs <out_dir>
// Output: keys.json (as served by GET /v1/keys), corridors.json (signed wire strings + the phone positions used).
// Everything here is SYNTHETIC (invented road layout from backend/data/synthetic_graph.json); no real road, no real vehicle.
import fs from 'node:fs';
import path from 'node:path';
import { Engine } from '../src/service.js';
import { CrewRegistry } from '../src/registry.js';
import { SimCrewDevice } from '../src/sim.js';
import { generateKeyPair, publicKeyDoc } from '../src/sign.js';
import { graph, router, xy, EB_Y, WB_Y, WAY } from '../test/helpers.js';

const out = process.argv[2] ?? '.';
fs.mkdirSync(out, { recursive: true });
const clock = { t: 1_800_000_000_000 };
const { publicKey, privateKey } = generateKeyPair();
const kid = 'fixture-key-1';
const registry = new CrewRegistry(null);
const dev = new SimCrewDevice('AMB-017', { now: () => clock.t });
registry.register('AMB-017', dev.publicB64u);
const published = [];
const engine = new Engine({ graph, router, registry, signer: { kid, privateKey }, publish: async (topic, raw) => { published.push(raw); }, now: () => clock.t });
const [dlat, dlon] = xy(3000, EB_Y);
const report = (x, speed = 12, extra = {}) => {
  const [lat, lon] = xy(x, EB_Y);
  return dev.report({ state: 'EMERGENCY_RUN', siren: true, lat, lon, speed_mps: speed, heading_deg: 90, dest: { lat: dlat, lon: dlon }, ...extra });
};
const fixtures = { clock_ms: clock.t, steps: [] };
// Ambulance eastbound at 12 m/s, reports every 2 s from x=0 (before the flyover).
for (const [i, x] of [0, 24, 48, 700].entries()) {
  published.length = 0;
  const res = await engine.ingest(report(x));
  if (!res.ok) throw new Error('ingest failed ' + JSON.stringify(res));
  fixtures.steps.push({ t_ms: clock.t, ambulance_x: x, raw: published[0] });
  clock.t += 2000;
}
// A terminal message and a siren-off one for cancel handling.
published.length = 0;
await engine.ingest(dev.report({ state: 'ENDED', siren: false, lat: xy(72, EB_Y)[0], lon: xy(72, EB_Y)[1], speed_mps: 0, heading_deg: 90 }));
fixtures.ended = { t_ms: clock.t, raw: published[0] };
fixtures.phone_positions = Object.fromEntries([200, 400, 600, 1100].map((x) => [`eb_x${x}`, { x, lat: xy(x, EB_Y)[0], lon: xy(x, EB_Y)[1], heading_deg: 90 }]));
fixtures.ways = WAY;
fs.writeFileSync(path.join(out, 'keys.json'), JSON.stringify(publicKeyDoc([{ kid, publicKey }]), null, 2));
fs.writeFileSync(path.join(out, 'corridors.json'), JSON.stringify(fixtures, null, 2));
console.log('wrote', out, 'steps', fixtures.steps.length, 'bytes', fixtures.steps[0].raw.length);
