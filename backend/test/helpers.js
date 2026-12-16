import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RoadGraph } from '../src/graph.js';
import { SyntheticRouter } from '../src/router/synthetic.js';
import { RoutePlan } from '../src/corridor.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const graph = RoadGraph.load(path.join(ROOT, 'data/synthetic_graph.json'));
export const router = new SyntheticRouter(graph);

const ORIGIN = graph.meta.origin; // synthetic layout origin
const M_LAT = 111_195;
const M_LON = 111_195 * Math.cos((ORIGIN[0] * Math.PI) / 180);
/** Synthetic-layout metres (x east, y north) -> [lat, lon]. */
export const xy = (x, y) => [ORIGIN[0] + y / M_LAT, ORIGIN[1] + x / M_LON];

export const EB_Y = 9; // eastbound carriageway (north side; drive on the left)
export const WB_Y = -9;
export const WAY = { EB_WEST: 9000001, EB_FLY: 9000002, EB_UNDER: 9000003, EB_EAST: 9000004, WB_EAST: 9000005, WB_FLY: 9000006, WB_UNDER: 9000007, WB_WEST: 9000008, CROSS: 9000009, SERVICE: 9000012 };

/** Route along the eastbound carriageway (-200 -> 3000). `avoidFlyover` forces the at-grade road. */
export async function eastbound({ avoidFlyover = false } = {}) {
  const r = await router.route(xy(-200, EB_Y), xy(3000, EB_Y), { avoidWays: new Set(avoidFlyover ? [WAY.EB_FLY] : []) });
  return new RoutePlan(graph, r);
}
export const ambulanceAt = (x, speed_mps = 12, y = EB_Y) => { const [lat, lon] = xy(x, y); return { lat, lon, speed_mps, heading_deg: 90 }; };
