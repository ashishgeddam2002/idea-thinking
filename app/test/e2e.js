'use strict';
// End-to-end checks. Two parts:
//  A. The REAL server process (node server.js) + a short replay in real time.
//  B. The same code in-process with a VIRTUAL clock, so three full synthetic
//     routes (12-14 simulated minutes each) replay in under a second, and we can
//     test link expiry (+30 min) and retention (+31 days) without waiting.
// All tracks are SYNTHETIC. Exit code 0 only if every check passes.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { replay, samples, loadRoutes } = require('../scripts/replay');
const { loadConfig } = require('../src/config');
const { MemoryStore } = require('../src/store');
const { Service } = require('../src/service');
const { createServer } = require('../src/http');

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; console.log(`  ok  ${msg}`); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; console.log(`  ok  ${msg}`); };
const get = async (base, p) => { const r = await fetch(base + p); const text = await r.text(); let json; try { json = JSON.parse(text); } catch { /* not json */ } return { status: r.status, text, json, headers: r.headers }; };
const post = async (base, p, body, token) => { const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }); return { status: r.status, json: await r.json().catch(() => null) }; };

async function partA() {
  console.log('A. real server process, real clock');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stagea-e2e-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const env = { ...process.env, DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1' };
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await get(base, '/healthz')).status === 200) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
    ok((await get(base, '/healthz')).status === 200, 'server starts and answers /healthz');
    const [op] = JSON.parse(fs.readFileSync(path.join(dir, 'operators.json'), 'utf8'));
    ok(/^CREW-/.test(op.code) && /^DISP-/.test(op.dispatchKey), 'first start created random operator codes (no default password)');

    // security basics
    eq((await post(base, '/api/runs', { operatorCode: 'wrong', vehicle: 'X1', destinationId: 'nims' })).status, 403, 'wrong operator code is refused');
    eq((await get(base, '/api/dispatch/runs')).status, 401, 'dispatcher API needs a key');
    eq((await get(base, '/report.csv?key=nope')).status, 401, 'report needs a key');
    const page = await get(base, '/crew');
    ok(page.status === 200 && /script-src 'self' https:\/\/unpkg\.com/.test(page.headers.get('content-security-policy')) && page.headers.get('referrer-policy') === 'origin', 'pages carry CSP (only unpkg for scripts) and Referrer-Policy: origin');
    ok(!/<script>[^<]/.test(page.text) && !/<script src="https?:\/\/(?!unpkg\.com)/.test(page.text), 'crew page has no inline script and no third-party script');

    // short synthetic route, real time, 3 steps
    const route = { id: 'mini', synthetic: true, vehicle: 'SYN-MINI', destinationId: 'demo-west', points: [{ lat: 17.4401, lon: 78.3489, kmh: 50 }, { lat: 17.4403, lon: 78.3489, kmh: 50 }, { lat: 17.4404, lon: 78.3489, kmh: 0 }] }; // ~33 m
    const run = await post(base, '/api/runs', { operatorCode: op.code, vehicle: 'SYN-TOK', destinationId: 'demo-west' });
    eq(run.status, 201, 'crew can start a run');
    const other = await post(base, '/api/runs', { operatorCode: op.code, vehicle: 'SYN-OTH', destinationId: 'demo-west' });
    const now = Date.now();
    eq((await post(base, `/api/runs/${run.json.runId}/positions`, { points: [{ lat: 17.44, lon: 78.37, t: now }] })).status, 401, 'positions without a token are refused');
    eq((await post(base, `/api/runs/${run.json.runId}/positions`, { points: [{ lat: 17.44, lon: 78.37, t: now }] }, other.json.token)).status, 403, 'a token for another run is refused');
    const tampered = run.json.token.slice(0, -3) + 'AAA';
    eq((await post(base, `/api/runs/${run.json.runId}/positions`, { points: [] }, tampered)).status, 401, 'a tampered token is refused');
    eq((await post(base, `/api/runs/${run.json.runId}/positions`, { points: [{ lat: 17.44, lon: 78.37, t: now }] }, run.json.token)).json.accepted, 1, 'valid token: position accepted');
    await post(base, `/api/runs/${other.json.runId}/end`, {}, other.json.token);

    // replay (real clock, fast steps; explicit synthetic speeds)
    const res = await replay({ baseUrl: base, operatorCode: op.code, route, stepMs: 400, speed: 1, vehicle: 'SYN-MINI' });
    ok(res.steps >= 3, `replay sent ${res.steps} positions and ended the run`);
    const track = await get(base, `/api/track/${res.runId}`);
    eq(track.status, 200, 'ETA link works after the run ended (within 30 min)');
    ok(track.json.status === 'ended' && track.json.expiresAt > Date.now(), 'ETA link shows ended status and an expiry time');
    ok(!/operator|code|token|key/i.test(JSON.stringify(track.json)), 'ETA link JSON contains no operator, code, token or key fields');
    eq((await post(base, `/api/runs/${run.json.runId}/end`, {}, run.json.token)).status, 200, 'crew can end a run');

    // report
    const key = op.dispatchKey;
    const rep = await get(base, `/api/report?key=${key}`);
    const all = rep.json.rows.find((r) => r.vehicle === '(all vehicles)');
    eq(all.runs, 3, 'report counts 3 runs (SYN-TOK, SYN-OTH, SYN-MINI)');
    const csv = await get(base, `/report.csv?key=${key}`);
    ok(csv.status === 200 && /text\/csv/.test(csv.headers.get('content-type')) && csv.text.startsWith('operator,day_ist,vehicle,runs,median_duration_s,p90_duration_s'), 'CSV download has the expected header');
    const html = await get(base, `/report?key=${key}`);
    ok(html.status === 200 && /Response-time report/.test(html.text) && /SYN-MINI/.test(html.text), 'printable HTML report lists the synthetic vehicle');
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => child.once('exit', r));
    fs.rmSync(dir, { recursive: true, force: true });
  }
  // data survives a restart is covered by store round trip below
}

async function partB() {
  console.log('B. in-process server, virtual clock, three full synthetic routes');
  const clock = { t: Date.UTC(2026, 11, 16, 4, 0, 0) }; // 09:30 IST
  const config = loadConfig({ DATA_DIR: '/nonexistent' });
  const store = new MemoryStore();
  const operators = [{ id: 'op1', name: 'Test operator (synthetic)', code: 'CREW-E2E', dispatchKey: 'DISP-E2E' }];
  const hospitals = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'hospitals.json'), 'utf8')).hospitals;
  const svc = new Service({ store, config, operators, hospitals, secret: Buffer.from('e2e-secret-e2e-secret-e2e-secret'), clock: () => clock.t });
  const server = createServer(svc, config);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const sleep = async (ms) => { clock.t += ms; };

  // listen to the dispatcher SSE stream while the replays run
  const events = [];
  const ac = new AbortController();
  const sseDone = (async () => {
    const r = await fetch(`${base}/api/dispatch/stream?key=DISP-E2E`, { signal: ac.signal });
    const dec = new TextDecoder();
    let buf = '';
    try { for await (const chunk of r.body) { buf += dec.decode(chunk); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = /^event: (\w+)/m.exec(buf.slice(0, i)); if (m) events.push(m[1]); buf = buf.slice(i + 2); } } } catch { /* aborted */ }
  })();

  const routes = loadRoutes();
  eq(routes.length, 3, 'three synthetic routes are included');
  ok(routes.every((r) => r.synthetic === true && /SYNTHETIC/.test(r.name)), 'every route is labelled SYNTHETIC');
  const results = [];
  const expected = [];
  for (const route of routes) {
    const startT = clock.t;
    const res = await replay({ baseUrl: base, operatorCode: 'CREW-E2E', route, stepMs: 2500, speed: 1, now: () => clock.t, sleep });
    results.push({ route, ...res, durationS: (clock.t - startT) / 1000 });
    // independent expectation from the route generator (not from the server)
    const speeds = [...samples(route, 2500)].map((s) => s.speed);
    expected.push({ n: speeds.length, lowS: speeds.slice(1).filter((v) => v < 10 / 3.6).length * 2.5 });
    clock.t += 60000; // a minute between runs
  }
  await new Promise((r) => setTimeout(r, 50));
  ok(events.includes('snapshot') && events.filter((e) => e === 'update').length >= expected.reduce((a, e) => a + e.n, 0), 'dispatcher SSE delivered a snapshot and every position as an update');
  eq(events.filter((e) => e === 'ended').length, 3, 'dispatcher SSE delivered 3 ended events');
  ac.abort(); await sseDone;

  const rep = (await get(base, '/api/report?key=DISP-E2E')).json.rows;
  const day = rep.find((r) => r.vehicle === '(all vehicles)');
  eq(day.runs, 3, 'report: 3 runs on the day');
  const durations = results.map((r) => Math.round(r.durationS)).sort((a, b) => a - b);
  eq(day.medianDurationS, durations[1], `report: median duration ${durations[1]} s matches replay time`);
  eq(day.p90DurationS, durations[2], `report: p90 duration ${durations[2]} s (nearest-rank, 3 runs = the longest)`);
  results.forEach((r, i) => {
    const row = rep.find((x) => x.vehicle === r.route.vehicle);
    eq(row.runs, 1, `report: ${r.route.vehicle} has one run`);
    eq(row.lowSpeedS, Math.round(expected[i].lowS), `report: ${r.route.vehicle} time below 10 km/h = ${expected[i].lowS} s (expected from route definition)`);
    ok(row.distanceKm > 5, `report: ${r.route.vehicle} distance ${row.distanceKm} km looks plausible for its route`);
  });
  ok(rep.every((r) => r.day === '2026-12-16'), 'report: day is the IST calendar day');

  // another operator's key must not see these runs
  svc.operators.push({ id: 'op2', name: 'Other', code: 'CREW-OTHER', dispatchKey: 'DISP-OTHER' });
  eq((await get(base, '/api/report?key=DISP-OTHER')).json.rows, [], 'a different operator sees none of these runs');

  // ETA link expiry: valid at end+30 min, gone after
  const link = results[0].runId;
  const endedAt = store.getRun(link).endedAt;
  clock.t = endedAt + 30 * 60000;
  eq((await get(base, `/api/track/${link}`)).status, 200, 'ETA link still works exactly 30 min after the run ended');
  clock.t = endedAt + 30 * 60000 + 1000;
  eq((await get(base, `/api/track/${link}`)).status, 410, 'ETA link is gone (410) after 30 min');
  eq((await get(base, '/api/track/doesnotexist1234')).status, 404, 'unknown link gives 404');
  eq((await post(base, `/api/runs/${link}/positions`, { points: [] }, 'bogus')).status, 401, 'cannot post to a finished run with a bad token');

  // retention: raw tracks deleted after 30 days, aggregates kept
  ok(store.getPositions(link).length > 100, 'raw track exists before retention');
  clock.t = endedAt + 29 * 86400000;
  svc.purgeNow();
  ok(store.getPositions(link).length > 100, 'raw track still kept at 29 days');
  clock.t = endedAt + 31 * 86400000;
  const purged = svc.purgeNow();
  eq(purged.runs, 3, 'after 31 days the 3 raw runs are purged');
  eq(store.getPositions(link), [], 'raw GPS points are gone');
  eq(store.getRun(link), null, 'run record (destination, last position) is gone');
  const rep2 = (await get(base, '/api/report?key=DISP-E2E')).json.rows.find((r) => r.vehicle === '(all vehicles)');
  eq(rep2.runs, 3, 'report numbers survive the purge (aggregates kept)');
  ok(!JSON.stringify(store.listSummaries()).match(/"lat"|"lon"/), 'stored aggregates contain no coordinates');

  await new Promise((r) => server.close(r));
}

(async () => {
  await partA();
  await partB();
  console.log(`\nE2E PASSED: ${checks} checks`);
})().catch((e) => { console.error('\nE2E FAILED:', e.message); console.error(e.stack); process.exit(1); });
