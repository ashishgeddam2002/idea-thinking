// Wires everything together. Run: npm start   (env: see README)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RoadGraph } from './graph.js';
import { OsrmRouter } from './router/osrm.js';
import { SyntheticRouter } from './router/synthetic.js';
import { CrewRegistry } from './registry.js';
import { PartnerStore } from './partners.js';
import { Engine } from './service.js';
import { createBroker } from './broker.js';
import { createHttpServer } from './http.js';
import { generateKeyPair, privateKeyFromPkcs8B64, privateKeyToPkcs8B64, publicKeyRawB64u } from './sign.js';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Load or create the server signing key. DEV ONLY storage: a plain local file. Production: HSM/secret manager. */
export function loadServerKeys(file) {
  let doc;
  if (file && fs.existsSync(file)) doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  else {
    const { privateKey } = generateKeyPair();
    doc = { keys: [{ kid: `srv-${new Date().toISOString().slice(0, 10)}`, pkcs8_b64: privateKeyToPkcs8B64(privateKey), created: new Date().toISOString() }] };
    if (file) fs.writeFileSync(file, JSON.stringify(doc, null, 2), { mode: 0o600 });
  }
  const list = doc.keys.map((k) => {
    const privateKey = privateKeyFromPkcs8B64(k.pkcs8_b64);
    return { kid: k.kid, privateKey, publicKey: crypto.createPublicKey(privateKey), notBefore: k.created ?? null, notAfter: k.retired ?? null };
  });
  return { list, current: list[list.length - 1] };
}

export async function startServer(cfg = {}) {
  const c = {
    mqttPort: Number(process.env.MQTT_PORT ?? 1883),
    wsPort: Number(process.env.MQTT_WS_PORT ?? 8083),
    httpPort: Number(process.env.HTTP_PORT ?? 8080),
    host: process.env.HOST ?? '127.0.0.1',
    graphFile: process.env.GRAPH_FILE ?? null,
    osrmUrl: process.env.OSRM_URL ?? 'http://127.0.0.1:5000',
    adminToken: process.env.ADMIN_TOKEN ?? null,
    ttlS: Number(process.env.CORRIDOR_TTL_S ?? 10),
    dataDir: process.env.DATA_DIR ?? path.join(ROOT, 'data'),
    ephemeral: false, // true in tests: keys/registry/partners kept in memory only
    ...cfg,
  };
  fs.mkdirSync(c.dataDir, { recursive: true });
  const f = (n) => (c.ephemeral ? null : path.join(c.dataDir, n));

  // ---- map + router: real OSM + OSRM if available, otherwise the labelled synthetic graph ----
  let graph; let router;
  const realIndex = c.graphFile ?? [path.join(ROOT, 'data/generated/hyd_ways.json.gz')].find((p) => fs.existsSync(p));
  if (c.graph) { graph = c.graph; router = c.router ?? (graph.isSynthetic ? new SyntheticRouter(graph) : new OsrmRouter({ baseUrl: c.osrmUrl })); }
  else if (realIndex && fs.existsSync(realIndex)) {
    const o = new OsrmRouter({ baseUrl: c.osrmUrl });
    if (await o.ping()) { graph = RoadGraph.load(realIndex); router = o; }
  }
  if (!graph) {
    graph = RoadGraph.load(path.join(ROOT, 'data/synthetic_graph.json'));
    router = new SyntheticRouter(graph);
  }
  const banner = graph.isSynthetic ? 'MAP: SYNTHETIC road graph (not real roads). Run scripts/osrm_setup.sh for real OSM data.' : `MAP: OpenStreetMap index (${graph.meta.extract ?? 'unknown extract'}), router: OSRM @ ${c.osrmUrl}`;

  const serverKeys = c.serverKeys ?? loadServerKeys(f('server_key.local.json'));
  const registry = c.registry ?? new CrewRegistry(f('crew_keys.local.json'));
  const partners = c.partners ?? new PartnerStore(f('partners.local.json'));
  const broker = await createBroker({ partners, mqttPort: c.mqttPort, wsPort: c.wsPort, host: c.host });
  const engine = new Engine({ graph, router, registry, signer: serverKeys.current, publish: broker.publish, ttlS: c.ttlS, now: c.now ?? Date.now });
  const { server: httpServer, outcomes } = createHttpServer({ engine, partners, serverKeys, adminToken: c.adminToken });
  await new Promise((r) => httpServer.listen(c.httpPort, c.host, r));
  const sweeper = setInterval(() => engine.sweep(), 2000);
  sweeper.unref();

  return {
    banner, engine, graph, registry, partners, serverKeys, outcomes, broker,
    httpPort: httpServer.address().port,
    mqttPort: broker.mqttPort,
    wsPort: broker.wsPort,
    async close() { clearInterval(sweeper); await new Promise((r) => httpServer.close(r)); httpServer.closeAllConnections?.(); await broker.close(); },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startServer();
  console.log(s.banner);
  console.log(`HTTP :${s.httpPort}  MQTT :${s.mqttPort}  MQTT-over-WS :${s.wsPort}  server key kid=${s.serverKeys.current.kid} pub=${publicKeyRawB64u(s.serverKeys.current.publicKey)}`);
  process.on('SIGINT', async () => { await s.close(); process.exit(0); });
  process.on('SIGTERM', async () => { await s.close(); process.exit(0); });
}
