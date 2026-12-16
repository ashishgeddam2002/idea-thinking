// OSRM HTTP client. OSRM runs LOCALLY (docker, see scripts/osrm_setup.sh) on an OpenStreetMap extract.
// The public demo server is refused on purpose: its usage policy forbids heavy/production use and we must not depend on it.
const FORBIDDEN_HOSTS = ['router.project-osrm.org', 'project-osrm.org'];

export class OsrmRouter {
  constructor({ baseUrl = process.env.OSRM_URL ?? 'http://127.0.0.1:5000', timeoutMs = 2000 } = {}) {
    const u = new URL(baseUrl);
    if (FORBIDDEN_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) {
      throw new Error('Refusing to use the public OSRM demo server. Run your own OSRM (scripts/osrm_setup.sh).');
    }
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
    this.source = 'osrm';
  }
  /** Is a local OSRM answering? */
  async ping() {
    try {
      const r = await fetch(`${this.baseUrl}/nearest/v1/driving/78.47,17.38`, { signal: AbortSignal.timeout(1500) });
      return r.ok;
    } catch { return false; }
  }
  /** from/to are [lat, lon]. Returns OSM node ids and per-edge durations (s) from OSRM annotations. */
  async route(from, to) {
    const url = `${this.baseUrl}/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=false&annotations=nodes,duration&steps=false`;
    const r = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    if (!r.ok) throw new Error(`OSRM HTTP ${r.status}`);
    const j = await r.json();
    if (j.code !== 'Ok' || !j.routes?.length) throw new Error(`OSRM: ${j.code}`);
    const ann = j.routes[0].legs[0].annotation;
    return { nodes: ann.nodes, durations: ann.duration, source: this.source };
  }
}
