// Replay + load test. LOCAL TEST MACHINE ONLY (server, load generator and subscribers share this machine's CPU, loopback network).
// These are NOT field numbers: no radio network, no phone, no real GPS.
//
//   node scripts/loadtest.js --vehicles 100 --phones 20 --duration 30 --period-ms 2000 [--map real|synthetic] [--label text]
//
// Measures (server-side, from /v1/admin/metrics of the separate server process):
//   total_refresh_ms = steady state: report received & verified -> corridor handed to the broker for all its cells, route plan cached ("position in -> corridor out")
//   total_with_route_ms = same, but this report triggered an OSRM route call (first report of a run, or off-route)
//   verify_ms, route_ms (OSRM call, only on (re)route), build_ms (corridor geometry), sign_ms, publish_ms
// and client-side:
//   http_rtt_ms   = POST /v1/crew/report round trip
//   phone_recv_ms = POST start -> the corridor arrives at a subscribed mock phone (HTTP + server + MQTT, loopback)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import mqtt from 'mqtt';
import { fileURLToPath } from 'node:url';
import { RoadGraph } from '../src/graph.js';
import { OsrmRouter } from '../src/router/osrm.js';
import { SyntheticRouter } from '../src/router/synthetic.js';
import { RoutePlan } from '../src/corridor.js';
import { CrewRegistry } from '../src/registry.js';
import { SimCrewDevice, trackAlong } from '../src/sim.js';
import { Samples } from '../src/metrics.js';
import { geohashEncode, geohashNeighbourhood } from '../src/geo.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('vehicles', 50));
const PHONES = Number(arg('phones', 10));
const DURATION = Number(arg('duration', 30));
const PERIOD = Number(arg('period-ms', 2000));
const MAP = arg('map', 'auto');
const LABEL = arg('label', `${N} vehicles @ ${PERIOD} ms, ${PHONES} phones`);

// Approximate landmark coordinates around Hyderabad, used only as route end points for synthetic tracks (not verified, not hospitals).
const POINTS = [[17.4435, 78.3772], [17.4337, 78.5016], [17.3616, 78.4747], [17.4401, 78.3489], [17.2403, 78.4294], [17.4948, 78.3996],
  [17.3457, 78.5522], [17.4058, 78.5591], [17.4486, 78.3908], [17.4126, 78.4482], [17.4440, 78.4676], [17.3688, 78.5247]];

const realIdx = path.join(ROOT, 'data/generated/hyd_ways.json.gz');
const osrm = new OsrmRouter();
const useReal = MAP === 'real' || (MAP === 'auto' && fs.existsSync(realIdx) && (await osrm.ping()));
const graph = useReal ? RoadGraph.load(realIdx) : RoadGraph.load(path.join(ROOT, 'data/synthetic_graph.json'));
const router = useReal ? osrm : new SyntheticRouter(graph);
console.log(`map=${useReal ? 'REAL OSM + local OSRM' : 'SYNTHETIC graph'}  vehicles=${N} phones=${PHONES} duration=${DURATION}s period=${PERIOD}ms`);

// ---- routes and tracks ----
const routes = [];
if (useReal) {
  for (let i = 0; routes.length < Math.min(40, Math.max(12, N)) && i < 400; i++) {
    const a = POINTS[Math.floor(Math.random() * POINTS.length)]; const b = POINTS[Math.floor(Math.random() * POINTS.length)];
    if (a === b) continue;
    try { routes.push({ plan: new RoutePlan(graph, await router.route(a, b)), dest: { lat: b[0], lon: b[1] } }); } catch { /* skip */ }
  }
} else {
  const o = graph.meta.origin; const eb = (x) => [o[0] + 9 / 111195, o[1] + x / (111195 * Math.cos((o[0] * Math.PI) / 180))];
  const plan = new RoutePlan(graph, await router.route(eb(-200), eb(3000)));
  routes.push({ plan, dest: { lat: eb(3000)[0], lon: eb(3000)[1] } });
}

// ---- server as a separate process, with its own data dir ----
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-'));
const devices = Array.from({ length: N }, (_, i) => new SimCrewDevice(`LT-${String(i).padStart(4, '0')}`));
const reg = new CrewRegistry(path.join(dataDir, 'crew_keys.local.json'));
for (const d of devices) reg.register(d.vehicle, d.publicB64u);
const ADMIN = 'lt-admin';
const child = spawn(process.execPath, [path.join(ROOT, 'src/server.js')], {
  env: { ...process.env, HTTP_PORT: '0', MQTT_PORT: '0', MQTT_WS_PORT: '0', DATA_DIR: dataDir, ADMIN_TOKEN: ADMIN, GRAPH_FILE: useReal ? realIdx : '' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const ports = await new Promise((resolve, reject) => {
  let buf = '';
  child.stdout.on('data', (d) => { buf += d; const m = /HTTP :(\d+)\s+MQTT :(\d+)/.exec(buf); if (m) resolve({ http: +m[1], mqtt: +m[2] }); });
  child.on('exit', (c) => reject(new Error(`server exited ${c}`)));
  setTimeout(() => reject(new Error('server start timeout')), 30000);
});
if (useReal !== !/SYNTHETIC/.test(await (await fetch(`http://127.0.0.1:${ports.http}/v1/health`)).text())) throw new Error('server map does not match load generator map');

const agent = new http.Agent({ keepAlive: true, maxSockets: 512 });
const post = (body) => new Promise((resolve, reject) => {
  const t0 = performance.now();
  const req = http.request({ host: '127.0.0.1', port: ports.http, path: '/v1/crew/report', method: 'POST', agent, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, (res) => {
    res.resume(); res.on('end', () => resolve({ status: res.statusCode, ms: performance.now() - t0 }));
  });
  req.on('error', reject); req.end(body);
});

// ---- mock phones: anonymous subscribers on the 3x3 neighbourhood of the first route's start ----
const sent = new Map(); // key -> Date.now() at POST start
const phoneRecv = new Samples(); let phoneMsgs = 0; let phoneBytes = 0;
const first = routes[0].plan.pts[0];
const topics = geohashNeighbourhood(geohashEncode(first[0], first[1], 5)).map((c) => `corridor/v1/${c}`);
const phones = [];
for (let i = 0; i < PHONES; i++) {
  const c = await mqtt.connectAsync(`mqtt://127.0.0.1:${ports.mqtt}`);
  c.on('message', (t, p) => {
    const now = Date.now(); phoneMsgs++; phoneBytes += p.length;
    if (i !== 0) return; // latency from one phone only (all see the same stream); others add fan-out load
    const s = p.toString('utf8'); const m = /"vehicle":"([^"]+)".*"pos":\{"lat":([-\d.]+),"lon":([-\d.]+)/.exec(s);
    if (m) { const t0 = sent.get(`${m[1]}|${m[2]}|${m[3]}`); if (t0) phoneRecv.add(now - t0); }
  });
  try { await c.subscribeAsync(topics, { qos: 0 }); } catch (e) { /* some cells refused */ }
  phones.push(c);
}

// ---- replay ----
const rtt = new Samples(); let errors = 0; let ok = 0; const statuses = {}; const errMsgs = {};
const samplesPer = Math.max(1, Math.floor((DURATION * 1000) / PERIOD));
const t0 = performance.now();
await Promise.all(devices.map(async (dev, i) => {
  const { plan, dest } = routes[i % routes.length];
  const speed = 8 + Math.random() * 8;
  const track = trackAlong(plan, { speed_mps: speed, dt: PERIOD / 1000 }).slice(0, samplesPer);
  const offset = Math.random() * PERIOD;
  for (let k = 0; k < track.length; k++) {
    const due = offset + k * PERIOD;
    const wait = due - (performance.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const pt = track[k];
    const body = dev.report({ lat: +pt.lat.toFixed(6), lon: +pt.lon.toFixed(6), speed_mps: +pt.speed_mps.toFixed(1), heading_deg: pt.heading_deg, dest: k === 0 ? dest : undefined });
    sent.set(`${dev.vehicle}|${+pt.lat.toFixed(6)}|${+pt.lon.toFixed(6)}`, Date.now());
    try { const r = await post(body); statuses[r.status] = (statuses[r.status] ?? 0) + 1; if (r.status === 202) { ok++; rtt.add(r.ms); } else errors++; } catch (e) { errors++; errMsgs[e.code ?? e.message] = (errMsgs[e.code ?? e.message] ?? 0) + 1; }
  }
}));
const elapsed = (performance.now() - t0) / 1000;
await new Promise((r) => setTimeout(r, 500));
const server = await (await fetch(`http://127.0.0.1:${ports.http}/v1/admin/metrics`, { headers: { 'x-admin-token': ADMIN } })).json();
const rss = Number((await fs.promises.readFile(`/proc/${child.pid}/status`, 'utf8')).match(/VmRSS:\s+(\d+)/)?.[1] ?? 0) / 1024;
const cpu = (await fs.promises.readFile(`/proc/${child.pid}/stat`, 'utf8')).split(' ').slice(13, 15).map(Number); // utime stime (clock ticks)
const cpuS = (cpu[0] + cpu[1]) / 100;

const f = (s) => (s && s.n ? { n: s.n, p50: +s.p50.toFixed(3), p95: +s.p95.toFixed(3), p99: +s.p99.toFixed(3), max: +s.max.toFixed(3) } : null);
const result = {
  label: LABEL,
  environment: 'LOCAL TEST MACHINE (cloud container), loopback network; server, generator and mock phones share the CPU. NOT FIELD.',
  machine: { cpus: os.cpus().length, model: os.cpus()[0].model, mem_gb: +(os.totalmem() / 2 ** 30).toFixed(1), node: process.version },
  map: useReal ? 'real OSM extract (Hyderabad bbox) + local OSRM v5.27.1' : 'SYNTHETIC graph',
  config: { vehicles: N, phones: PHONES, duration_s: DURATION, period_ms: PERIOD },
  achieved: { elapsed_s: +elapsed.toFixed(1), reports_ok: ok, report_errors: errors, statuses, error_kinds: errMsgs, reports_per_s: +(ok / elapsed).toFixed(1), phone_msgs_total: phoneMsgs, phone_MB: +(phoneBytes / 1e6).toFixed(1) },
  server_side_ms: { total_position_in_to_corridor_out_all: f(server.latency_ms.total_ms), steady_state_refresh_cached_route: f(server.latency_ms.total_refresh_ms), first_report_with_osrm_route: f(server.latency_ms.total_with_route_ms), verify: f(server.latency_ms.verify_ms), route_osrm_call: f(server.latency_ms.route_ms), corridor_build: f(server.latency_ms.build_ms), sign: f(server.latency_ms.sign_ms), publish: f(server.latency_ms.publish_ms) },
  client_side_ms: { http_rtt: f(rtt.summary()), post_to_phone_recv: f(phoneRecv.summary()) },
  server_counters: server.counters,
  server_process: { rss_mb: +rss.toFixed(0), cpu_seconds: cpuS, cpu_percent_of_one_core: +((cpuS / elapsed) * 100).toFixed(0) },
};
console.log(JSON.stringify(result, null, 2));
fs.mkdirSync(path.join(ROOT, 'results'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'results', `loadtest_${(useReal ? 'real' : 'synthetic')}_${N}v_${PERIOD}ms.json`), JSON.stringify(result, null, 2));

for (const p of phones) p.end(true);
agent.destroy(); child.kill('SIGTERM');
await new Promise((r) => child.on('exit', r));
fs.rmSync(dataDir, { recursive: true, force: true });
