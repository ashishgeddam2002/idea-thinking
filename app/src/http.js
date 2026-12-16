'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { HttpError } = require('./service');
const { buildReport, toCsv, toHtml } = require('./report');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
// Only the map library (Leaflet from unpkg, pinned + SRI) and OSM tiles are allowed from outside.
const CSP = [
  "default-src 'none'",
  "script-src 'self' https://unpkg.com",
  "style-src 'self' https://unpkg.com",
  "img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
  "connect-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

function baseHeaders(extra = {}) {
  return {
    'Content-Security-Policy': CSP,
    // Send only the origin (never the /track/<id> path) to tile servers and the CDN.
    'Referrer-Policy': 'origin',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    // geolocation is needed by the crew page only; no camera, mic, etc.
    'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
    ...extra,
  };
}

function send(res, status, body, type = 'application/json', extra = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  res.writeHead(status, baseHeaders({ 'Content-Type': type.includes('/') ? type : TYPES[type], 'Content-Length': buf.length, ...extra }));
  res.end(buf);
}

function readJson(req, limit = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    req.on('data', (c) => {
      n += c.length;
      if (n > limit) { reject(new HttpError(413, 'too-large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!n) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'bad-json')); }
    });
    req.on('error', reject);
  });
}

// Tiny sliding-window limiter, per client address.
class Limiter {
  constructor(max, windowMs, clock) { this.max = max; this.windowMs = windowMs; this.clock = clock; this.hits = new Map(); }
  allow(key) {
    const now = this.clock();
    const arr = (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);
    arr.push(now);
    this.hits.set(key, arr);
    if (this.hits.size > 5000) this.hits.clear();
    return arr.length <= this.max;
  }
}

function createServer(service, config) {
  const pub = path.join(config.root, 'public');
  const startLimit = new Limiter(30, 60000, service.clock);
  const keyLimit = new Limiter(120, 60000, service.clock);
  const bearer = (req) => { const m = /^Bearer (\S+)$/.exec(req.headers.authorization || ''); return m ? m[1] : null; };
  const staticFile = (res, name, headers) => {
    const f = path.join(pub, name);
    if (!f.startsWith(pub + path.sep) || !fs.existsSync(f)) throw new HttpError(404, 'not-found');
    send(res, 200, fs.readFileSync(f), TYPES[path.extname(f)] || 'application/octet-stream', headers);
  };
  const dispatchOp = (req, url) => {
    if (!keyLimit.allow(req.socket.remoteAddress)) throw new HttpError(429, 'slow-down');
    const op = service.operatorByKey(url.searchParams.get('key'));
    if (!op) throw new HttpError(401, 'bad-key', 'Dispatcher key not recognised');
    return op;
  };
  const sseHead = (res) => {
    res.writeHead(200, baseHeaders({ 'Content-Type': 'text/event-stream', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }));
    res.write('retry: 3000\n\n');
  };

  async function route(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    const m = req.method;
    let g;

    if (m === 'GET') {
      if (p === '/' || p === '/index.html') return staticFile(res, 'index.html');
      if (p === '/crew') return staticFile(res, 'crew.html');
      if (p === '/dispatch') return staticFile(res, 'dispatch.html');
      if (/^\/track\/[A-Za-z0-9_-]{1,64}$/.test(p)) return staticFile(res, 'track.html');
      if (p === '/healthz') return send(res, 200, { ok: true });
      if (p.startsWith('/static/')) {
        const name = p.slice(8);
        if (!/^[a-z0-9._-]+$/i.test(name)) throw new HttpError(404, 'not-found');
        return staticFile(res, name, { 'Cache-Control': 'no-cache' });
      }
      if (p === '/api/hospitals') return send(res, 200, service.hospitals.map(({ id, name, lat, lon }) => ({ id, name, lat, lon })));
      if (p === '/api/dispatch/runs') return send(res, 200, service.activeRuns(dispatchOp(req, url).id));
      if (p === '/api/dispatch/stream') {
        const op = dispatchOp(req, url);
        sseHead(res);
        return service.addDispatchClient(res, op.id);
      }
      if ((g = /^\/api\/track\/([A-Za-z0-9_-]{1,64})(\/stream)?$/.exec(p))) {
        const run = service.trackRun(g[1]);
        if (!g[2]) return send(res, 200, service.trackView(run));
        sseHead(res);
        return service.addTrackClient(res, run);
      }
      if (p === '/api/report' || p === '/report' || p === '/report.csv') {
        const op = dispatchOp(req, url);
        const from = (url.searchParams.get('from') || '').match(/^\d{4}-\d{2}-\d{2}$/) ? url.searchParams.get('from') : undefined;
        const to = (url.searchParams.get('to') || '').match(/^\d{4}-\d{2}-\d{2}$/) ? url.searchParams.get('to') : undefined;
        const rows = buildReport(service.store.listSummaries((s) => s.operatorId === op.id), { from, to });
        if (p === '/api/report') return send(res, 200, { operator: op.name, rows });
        if (p === '/report.csv') {
          return send(res, 200, toCsv(rows, op.name), 'text/csv; charset=utf-8', { 'Content-Disposition': 'attachment; filename="response-times.csv"' });
        }
        const qs = new URLSearchParams({ key: url.searchParams.get('key') });
        return send(res, 200, toHtml(rows, {
          operatorName: op.name, from, to, generatedAt: new Date(service.clock()).toISOString(),
          retentionDays: config.retentionDays, csvHref: `/report.csv?${qs}`,
        }), 'text/html; charset=utf-8');
      }
    }

    if (m === 'POST') {
      if (p === '/api/runs') {
        if (!startLimit.allow(req.socket.remoteAddress)) throw new HttpError(429, 'slow-down');
        const { run, token, expiresAt } = service.startRun(await readJson(req));
        return send(res, 201, { runId: run.id, token, expiresAt, trackPath: `/track/${run.id}` });
      }
      if ((g = /^\/api\/runs\/([A-Za-z0-9_-]{1,64})\/(positions|end)$/.exec(p))) {
        const run = service.runForToken(bearer(req));
        if (run.id !== g[1]) throw new HttpError(403, 'token-wrong-run');
        if (g[2] === 'end') {
          service.endRun(run, 'ended');
          return send(res, 200, { ok: true, trackExpiresAt: run.endedAt + config.trackLinkTtlMs });
        }
        return send(res, 200, service.addPositions(run, await readJson(req)));
      }
    }
    throw new HttpError(404, 'not-found');
  }

  return http.createServer((req, res) => {
    route(req, res).catch((e) => {
      if (res.headersSent) return res.end();
      if (e instanceof HttpError) return send(res, e.status, { error: e.code, message: e.message });
      console.error(e);
      send(res, 500, { error: 'server-error' });
    });
  });
}

module.exports = { createServer };
