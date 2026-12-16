// Generates data/synthetic_graph.json: a SYNTHETIC road graph (not real roads; invented way IDs >= 9,000,000).
// Layout (x east, y north, metres from origin 17.4000N 78.4500E, drive on the LEFT as in India):
//   - divided main road: eastbound carriageway at y=+9, westbound at y=-9 (separate oneway ways)
//   - flyover over the cross road: x 880..1120, bridge=yes layer=1, on both carriageways, with the at-grade road underneath (layer 0)
//   - north-south cross road at x=1000 (two-way, signalised at grade)
//   - parallel service road at y=+30 (x 100..800)
//   - a "hospital" node at the east end
import fs from 'node:fs';
const ORIGIN = [17.4, 78.45];
const M_LAT = 111_195; // m per degree latitude (approx, only used to place synthetic points)
const M_LON = 111_195 * Math.cos((ORIGIN[0] * Math.PI) / 180);
const ll = (x, y) => [+(ORIGIN[0] + y / M_LAT).toFixed(7), +(ORIGIN[1] + x / M_LON).toFixed(7)];

const nodes = [];
const ways = [];
let nid = 1;
const newNode = (x, y) => { const id = nid++; nodes.push([id, ...ll(x, y)]); return id; };
let wid = 9_000_001;
const newWay = (nodeIds, tags) => { const id = wid++; ways.push({ id, nodes: nodeIds, tags }); return id; };
const run = (x0, x1, y, step = 50) => { const out = []; const dir = Math.sign(x1 - x0); for (let x = x0; dir > 0 ? x <= x1 : x >= x1; x += dir * step) out.push([x, y]); return out; };

const signals = [];
const main = { highway: 'primary', name: 'Synthetic Main Road' };

function carriageway(dirSign, y) {
  // returns { ids: Map x -> node id } for ground nodes, plus ways
  const xs = [];
  for (let x = -200; x <= 3000; x += 50) xs.push(x);
  if (dirSign < 0) xs.reverse();
  const ground = new Map();
  for (const x of xs) ground.set(x, newNode(x, y));
  const seq = (from, to) => { const arr = xs.filter((x) => (dirSign > 0 ? x >= from && x <= to : x <= to && x >= from)); return arr; };
  const lo = (a, b) => [Math.min(a, b), Math.max(a, b)];
  // Segment lists in travel order
  const west = xs.filter((x) => (dirSign > 0 ? x <= 850 : x >= 1150));
  const underX = xs.filter((x) => x >= 850 && x <= 1150);
  const east = xs.filter((x) => (dirSign > 0 ? x >= 1150 : x <= 850));
  const under = underX; // already in travel order
  // way 1: before flyover
  const w1 = newWay(west.map((x) => ground.get(x)), { ...main, oneway: 'yes' });
  // flyover: starts at node x=850 (shared), runs over, ends at x=1150 (shared); intermediate nodes are NEW nodes (bridge deck)
  const deckXs = under.filter((x) => x > 850 && x < 1150);
  const deck = deckXs.map((x) => newNode(x, y));
  const startG = ground.get(under[0]);
  const endG = ground.get(under[under.length - 1]);
  const fly = newWay([startG, ...deck, endG], { ...main, oneway: 'yes', bridge: 'yes', layer: '1', name: 'Synthetic Flyover' });
  // at-grade road underneath (layer 0, default) with its own ground nodes
  const grade = newWay(under.map((x) => ground.get(x)), { ...main, oneway: 'yes' });
  const w4 = newWay(east.map((x) => ground.get(x)), { ...main, oneway: 'yes' });
  return { ground, ids: { w1, fly, grade, w4 } };
}
const eb = carriageway(+1, +9); // north carriageway, eastbound (left-hand traffic)
const wbMain = carriageway(-1, -9); // south carriageway, westbound

// signalised at-grade crossing node on both carriageways
signals.push(eb.ground.get(1000), wbMain.ground.get(1000));

// cross road (two-way, at grade, layer 0) through x=1000, through both carriageway nodes
const crossS = []; for (let y = -600; y < -9; y += 50) crossS.push(newNode(1000, y));
const crossN = []; for (let y = 59; y <= 600; y += 50) crossN.push(newNode(1000, y));
newWay([...crossS, wbMain.ground.get(1000), eb.ground.get(1000), ...crossN].map((n) => n), { highway: 'secondary', name: 'Synthetic Cross Road' });
// NOTE: the connector between the two carriageway nodes crosses the median: it is part of the cross road way above.

// end connectors so routing can turn around at both ends of the main road
newWay([wbMain.ground.get(-200), eb.ground.get(-200)], { highway: 'primary_link', oneway: 'yes' });
newWay([eb.ground.get(3000), wbMain.ground.get(3000)], { highway: 'primary_link', oneway: 'yes' });

// service road, two-way, parallel at y=+30, joined to the eastbound carriageway at x=100 and x=800
const svc = [eb.ground.get(100)];
for (let x = 100; x <= 800; x += 50) svc.push(newNode(x, 30));
svc.push(eb.ground.get(800));
newWay(svc, { highway: 'service', name: 'Synthetic Service Road' });

const doc = {
  meta: {
    source: 'SYNTHETIC',
    note: 'Invented layout for tests and demos. Not real roads. Way IDs >= 9000001 are fake. Divided carriageways, a flyover over a signalised cross road and a parallel service road.',
    origin: ORIGIN,
    signal_nodes: signals,
    hospital_node: eb.ground.get(3000),
  },
  nodes,
  ways,
};
fs.writeFileSync(new URL('../data/synthetic_graph.json', import.meta.url), JSON.stringify(doc));
console.log(`nodes=${nodes.length} ways=${ways.length} flyover ways=${ways.filter((w) => w.tags.bridge).length}`);
