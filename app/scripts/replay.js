#!/usr/bin/env node
'use strict';
// Replays SYNTHETIC GPS tracks (or your own JSON route in the same format) into a
// running server, as if a crew phone were sending them. For demos and tests.
//
//   node scripts/replay.js --all                      # three synthetic routes in parallel
//   node scripts/replay.js --route syn-hitec-nims
//   options: --url http://localhost:3000  --code <operator code>  --speed 1  --step 2500
//
// --speed N sends N times faster than real time. Timestamps are then compressed, so
// the server's own speed and ETA estimates look N times too fast. Use 1 for honest demos.
const fs = require('node:fs');
const path = require('node:path');
const { haversineM } = require('../src/geo');

// Yields one sample per stepMs along the polyline, moving at each segment's `kmh`.
// Stops when the last point is reached. Speed 0 segments are skipped (end point).
function* samples(route, stepMs = 2500) {
  const pts = route.points;
  let seg = 0, off = 0; // metres into the current segment
  yield at(0, 0);
  while (seg < pts.length - 1) {
    let remaining = stepMs / 1000;
    let v = 0;
    while (remaining > 0 && seg < pts.length - 1) {
      const a = pts[seg], b = pts[seg + 1];
      const len = haversineM(a, b);
      v = Math.max(a.kmh, 1) / 3.6;
      const need = (len - off) / v;
      if (need > remaining) { off += v * remaining; remaining = 0; } else { remaining -= need; seg++; off = 0; }
    }
    if (seg >= pts.length - 1) { yield { lat: pts[pts.length - 1].lat, lon: pts[pts.length - 1].lon, speed: 0 }; return; }
    yield at(seg, off);
  }
  function at(s, o) {
    const a = pts[s], b = pts[Math.min(s + 1, pts.length - 1)];
    const len = haversineM(a, b) || 1;
    const f = Math.min(1, o / len);
    return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, speed: Math.max(a.kmh, 0) / 3.6 };
  }
}

async function post(baseUrl, p, body, token) {
  const r = await fetch(baseUrl + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${p} -> ${r.status} ${j.error || ''}`);
  return j;
}

async function replay({ baseUrl, operatorCode, route, stepMs = 2500, speed = 1, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), vehicle, log = () => {} }) {
  const start = await post(baseUrl, '/api/runs', { operatorCode, vehicle: vehicle || route.vehicle, destinationId: route.destinationId, siren: true });
  log(`${route.id}: run started, ETA link ${baseUrl}${start.trackPath}`);
  let n = 0;
  for (const s of samples(route, stepMs)) {
    const t = now();
    await post(baseUrl, `/api/runs/${start.runId}/positions`, { points: [{ lat: s.lat, lon: s.lon, t, speed: s.speed }], siren: true, sentAt: t }, start.token);
    n++;
    await sleep(stepMs / speed);
  }
  await post(baseUrl, `/api/runs/${start.runId}/end`, {}, start.token);
  log(`${route.id}: run ended after ${n} positions`);
  return { runId: start.runId, trackPath: start.trackPath, steps: n };
}

function loadRoutes(dir = path.join(__dirname, 'routes')) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
  const baseUrl = opt('url', 'http://localhost:3000');
  let code = opt('code', process.env.OPERATOR_CODE);
  if (!code) {
    const f = process.env.OPERATORS_FILE || path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'var'), 'operators.json');
    try { code = JSON.parse(fs.readFileSync(f, 'utf8'))[0].code; } catch { /* handled below */ }
  }
  if (!code) { console.error('No operator code. Start the server once (it creates var/operators.json) or pass --code.'); process.exit(1); }
  const all = loadRoutes();
  const routes = args.includes('--all') ? all : all.filter((r) => r.id === opt('route', all[0].id));
  if (!routes.length) { console.error('No such route. Available:', all.map((r) => r.id).join(', ')); process.exit(1); }
  console.log('*** SYNTHETIC DATA: invented tracks for demos. Not a real ambulance. ***');
  const speed = Number(opt('speed', 1));
  const stepMs = Number(opt('step', 2500));
  await Promise.all(routes.map((route) => replay({ baseUrl, operatorCode: code, route, stepMs, speed, log: console.log })));
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });

module.exports = { replay, samples, loadRoutes };
