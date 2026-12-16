// HTTP API: partner endpoints (server to server) and the crew report ingest. No rider data goes in or out.
import http from 'node:http';
import { isGeohash } from './geo.js';
import { publicKeyDoc } from './sign.js';
import { validateOutcome, OutcomeStore, K_MIN } from './outcomes.js';
import { CELL_PRECISION } from './service.js';

const MAX_BODY = 16 * 1024;

export function createHttpServer({ engine, partners, serverKeys, adminToken = null, outcomes = new OutcomeStore() }) {
  const send = (res, code, obj, headers = {}) => {
    const body = JSON.stringify(obj);
    res.writeHead(code, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store', ...headers });
    res.end(body);
  };
  const readBody = (req) => new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { reject(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
  const auth = (req, res, scope) => {
    const h = req.headers.authorization;
    const token = req.headers['x-api-key'] ?? (h?.startsWith('Bearer ') ? h.slice(7) : null);
    const p = token ? partners.authenticate(token) : null;
    if (!p) { send(res, 401, { error: 'missing or invalid API key' }, { 'www-authenticate': 'Bearer' }); return null; }
    if (!p.scopes.includes(scope)) { send(res, 403, { error: `token lacks scope ${scope}` }); return null; }
    const wait = partners.take(p);
    if (wait) { send(res, 429, { error: 'rate limit' }, { 'retry-after': String(wait) }); return null; }
    return p;
  };

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      const route = `${req.method} ${url.pathname}`;
      switch (route) {
        case 'GET /v1/health':
          return send(res, 200, { ok: true, map: engine.graph.isSynthetic ? 'synthetic' : 'osm', router: engine.router.source });
        case 'GET /v1/keys':
          return send(res, 200, publicKeyDoc(serverKeys.list), { 'cache-control': 'public, max-age=300' });
        case 'GET /v1/corridors': {
          const p = auth(req, res, 'corridors:read'); if (!p) return;
          const cell = url.searchParams.get('cell');
          if (!isGeohash(cell, CELL_PRECISION)) return send(res, 400, { error: `cell must be a ${CELL_PRECISION}-char geohash` });
          return send(res, 200, { cell, now_ms: Date.now(), ttl_s: engine.ttlS, messages: engine.latestFor(cell) });
        }
        case 'POST /v1/outcomes': {
          const p = auth(req, res, 'outcomes:write'); if (!p) return;
          let b; try { b = JSON.parse(await readBody(req)); } catch (e) { return send(res, e.code === 413 ? 413 : 400, { error: 'invalid JSON body' }); }
          const bad = validateOutcome(b);
          if (bad) return send(res, 400, { error: bad });
          outcomes.add(b);
          return send(res, 202, { ok: true });
        }
        case 'GET /v1/outcomes': {
          const p = auth(req, res, 'outcomes:read'); if (!p) return;
          const cell = url.searchParams.get('cell');
          if (!isGeohash(cell, CELL_PRECISION)) return send(res, 400, { error: `cell must be a ${CELL_PRECISION}-char geohash` });
          return send(res, 200, { cell, k_min: K_MIN, rows: outcomes.query(cell) });
        }
        case 'POST /v1/crew/report': {
          // Authenticated by the Ed25519 signature inside the body (crew device key registered by the operator).
          let raw; try { raw = await readBody(req); } catch (e) { return send(res, 413, { error: 'too large' }); }
          const r = await engine.ingest(raw);
          if (!r.ok) return send(res, r.reason === 'internal' || r.reason === 'route_failed' ? 503 : r.reason === 'replay' ? 409 : r.reason === 'invalid' ? 400 : 401, { ok: false, reason: r.reason });
          return send(res, 202, { ok: true, seq: r.seq ?? null, dropped: r.dropped ?? null });
        }
        case 'GET /v1/admin/metrics': {
          if (!adminToken || req.headers['x-admin-token'] !== adminToken) return send(res, 404, { error: 'not found' });
          return send(res, 200, engine.metrics.snapshot());
        }
        case 'POST /v1/admin/metrics/reset': {
          if (!adminToken || req.headers['x-admin-token'] !== adminToken) return send(res, 404, { error: 'not found' });
          engine.metrics.reset();
          return send(res, 200, { ok: true });
        }
        default:
          return send(res, 404, { error: 'not found' });
      }
    } catch (e) {
      send(res, 500, { error: 'internal' });
    }
  });
  server.keepAliveTimeout = 65_000; // crew devices reuse connections every 2-3 s; avoid the idle-close/reuse race of the 5 s default
  server.headersTimeout = 66_000;
  return { server, outcomes };
}
