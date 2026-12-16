// Build the way index (data/generated/hyd_ways.json.gz) from an OSM extract, for the corridor builder.
// Needs `osmium` (osmium-tool) at build time only. Streams OPL text so memory stays small.
//   node scripts/build_way_index.js <extract.osm.pbf> [out.json.gz] [extract-date]
// Keeps only ways with a `highway` tag that OSRM's car profile could route on (no footway/cycleway/path/steps/...), their tags needed
// for corridors (highway, name, ref, oneway, junction, layer, bridge, tunnel) and the nodes they use.
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

const [, , inFile, outArg, extractDate] = process.argv;
if (!inFile) { console.error('usage: build_way_index.js <extract.osm.pbf> [out.json.gz] [extract-date]'); process.exit(2); }
const out = outArg ?? path.resolve(path.dirname(new URL(import.meta.url).pathname), '../data/generated/hyd_ways.json.gz');
fs.mkdirSync(path.dirname(out), { recursive: true });

const DRIVABLE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street', 'road',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const KEEP = ['highway', 'name', 'ref', 'oneway', 'junction', 'layer', 'bridge', 'tunnel', 'access', 'motor_vehicle'];

const unesc = (s) => s.replace(/%([0-9a-f]+)%/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
const parseTags = (s) => { const t = {}; if (!s) return t; for (const kv of s.split(',')) { const i = kv.indexOf('='); if (i > 0) t[unesc(kv.slice(0, i))] = unesc(kv.slice(i + 1)); } return t; };

const proc = spawn('osmium', ['cat', inFile, '-f', 'opl', '-o', '-', '--overwrite'], { stdio: ['ignore', 'pipe', 'inherit'] });
const rl = readline.createInterface({ input: proc.stdout, crlfDelay: Infinity });
const coords = new Map(); // all node coords (we filter to used ones later)
const ways = [];
let nodeCount = 0;
for await (const line of rl) {
  const c = line[0];
  if (c === 'n') {
    // n<id> v.. d.. c.. t.. i.. u.. T<tags> x<lon> y<lat>
    const m = /^n(\d+) .* x([-\d.]+) y([-\d.]+)$/.exec(line);
    if (m) { coords.set(Number(m[1]), [Number(m[3]), Number(m[2])]); nodeCount++; }
  } else if (c === 'w') {
    const parts = line.split(' ');
    const id = Number(parts[0].slice(1));
    let tags = ''; let nds = '';
    for (const p of parts) { if (p[0] === 'T') tags = p.slice(1); else if (p[0] === 'N') nds = p.slice(1); }
    const t = parseTags(tags);
    if (!DRIVABLE.has(t.highway)) continue;
    if (t.access === 'no' && t.motor_vehicle !== 'yes') continue;
    const nodes = nds.split(',').filter(Boolean).map((n) => Number(n.slice(1)));
    if (nodes.length < 2) continue;
    const tags2 = {}; for (const k of KEEP) if (t[k] !== undefined) tags2[k] = t[k];
    ways.push({ id, nodes, tags: tags2 });
  }
}
const used = new Set(); for (const w of ways) for (const n of w.nodes) used.add(n);
const nodes = []; let missing = 0;
for (const id of used) { const c = coords.get(id); if (c) nodes.push([id, +c[0].toFixed(7), +c[1].toFixed(7)]); else missing++; }
// drop ways that reference nodes outside the extract bbox (cut edges): keep the way but only if every node is known
const known = new Set(nodes.map((n) => n[0]));
const wayOk = ways.filter((w) => w.nodes.every((n) => known.has(n)));
const doc = { meta: { source: 'OSM', extract: extractDate ?? null, built: new Date().toISOString(), from: path.basename(inFile), license: 'Contains OpenStreetMap data (c) OpenStreetMap contributors, ODbL 1.0', ways_total: ways.length, ways_kept: wayOk.length, nodes: nodes.length, nodes_missing: missing }, nodes, ways: wayOk };
fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(doc), { level: 6 }));
const layered = wayOk.filter((w) => w.tags.layer || w.tags.bridge || w.tags.tunnel).length;
console.log(JSON.stringify({ out, ...doc.meta, ways_with_layer_bridge_or_tunnel: layered, size_mb: +(fs.statSync(out).size / 1e6).toFixed(1) }, null, 2));
