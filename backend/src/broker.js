// Embedded MQTT broker (Aedes) with strict, privacy-preserving rules:
//  * Only the backend publishes (via broker.publish(), which bypasses client authorisation). Every client PUBLISH is refused.
//  * Subscriptions only to exact corridor/v1/<geohash5> topics: no wildcards, so nobody can listen to "everything".
//  * Drivers connect anonymously (no account needed for alerts); partners may connect with username=<partner id>, password=<token>.
//  * Nothing about subscribers is logged or stored by this code (no IP, no client id, no topic list). Aedes keeps live session state in memory only.
//  * Corridors are QoS 0 and never retained: a phone that was offline gets nothing stale (fail silent).
import net from 'node:net';
import http from 'node:http';
import { Aedes } from 'aedes';
import { WebSocketServer, createWebSocketStream } from 'ws';
import { isGeohash } from './geo.js';
import { CELL_PRECISION, TOPIC_PREFIX } from './service.js';

export const MAX_SUBS_DRIVER = 9; // own cell + 8 neighbours
export const MAX_SUBS_PARTNER = 100;

export async function createBroker({ partners, mqttPort = 1883, wsPort = 8083, host = '127.0.0.1' }) {
  const aedes = await Aedes.createBroker({
    // No client-id based persistence of anything we publish (QoS 0), keep the connect handshake tight.
    connectTimeout: 10_000,
    maxClientsIdLength: 64,
    queueLimit: 10,
    authenticate(client, username, password, cb) {
      if (username === undefined || username === null) { client.role = 'driver'; return cb(null, true); }
      const partner = partners.authenticate(password ? Buffer.from(password).toString() : '');
      if (partner && partner.id === username && partner.scopes.includes('corridors:read')) { client.role = 'partner'; return cb(null, true); }
      const e = new Error('bad credentials'); e.returnCode = 4; return cb(e, false);
    },
    authorizePublish(client, packet, cb) { cb(new Error('read-only broker: clients cannot publish')); },
    authorizeSubscribe(client, sub, cb) {
      const t = sub.topic;
      const ok = t.startsWith(TOPIC_PREFIX) && isGeohash(t.slice(TOPIC_PREFIX.length), CELL_PRECISION);
      if (!ok) return cb(null, null); // SUBACK failure, no wildcards, no other topics
      client.cells ??= new Set();
      const limit = client.role === 'partner' ? MAX_SUBS_PARTNER : MAX_SUBS_DRIVER;
      if (!client.cells.has(t) && client.cells.size >= limit) return cb(null, null);
      client.cells.add(t);
      return cb(null, { ...sub, qos: 0 });
    },
  });

  const sockets = new Set();
  const tcp = net.createServer((sock) => { sockets.add(sock); sock.on('close', () => sockets.delete(sock)); aedes.handle(sock); });
  const httpServer = http.createServer((req, res) => { res.writeHead(426); res.end('MQTT over WebSocket only'); });
  const wss = new WebSocketServer({ server: httpServer, handleProtocols: (p) => (p.has('mqtt') ? 'mqtt' : false) });
  wss.on('connection', (ws, req) => aedes.handle(createWebSocketStream(ws), req));

  await new Promise((r) => tcp.listen(mqttPort, host, r));
  await new Promise((r) => httpServer.listen(wsPort, host, r));

  return {
    aedes,
    mqttPort: tcp.address().port,
    wsPort: httpServer.address().port,
    publish: (topic, payload) => new Promise((resolve, reject) => aedes.publish({ topic, payload: Buffer.from(payload), qos: 0, retain: false }, (e) => (e ? reject(e) : resolve()))),
    async close() {
      wss.clients.forEach((c) => c.terminate());
      sockets.forEach((sk) => sk.destroy());
      await new Promise((r) => wss.close(r));
      await new Promise((r) => httpServer.close(r));
      await new Promise((r) => tcp.close(r));
      await new Promise((r) => aedes.close(r));
    },
  };
}
