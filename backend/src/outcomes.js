// Aggregated alert outcomes reported by a partner: COUNTS ONLY. No rider/device ids, no coordinates, no per-event rows.
import { isGeohash } from './geo.js';

export const K_MIN = 5; // design choice, not a legal threshold: cells/hours with fewer alerts are suppressed on read
const ALLOWED = new Set(['cell', 'window_start', 'alerts_shown', 'slowed_or_moved']);

export function validateOutcome(b) {
  if (b === null || typeof b !== 'object' || Array.isArray(b)) return 'body must be an object';
  for (const k of Object.keys(b)) if (!ALLOWED.has(k)) return `unexpected field: ${k} (counts only; allowed: ${[...ALLOWED].join(', ')})`;
  if (!isGeohash(b.cell, 5)) return 'cell must be a 5-char geohash';
  if (!Number.isInteger(b.window_start) || b.window_start % 3600 !== 0 || b.window_start < 1_700_000_000) return 'window_start must be a unix-seconds hour boundary';
  if (!Number.isInteger(b.alerts_shown) || b.alerts_shown < 0 || b.alerts_shown > 1_000_000) return 'alerts_shown must be an integer 0..1000000';
  if (!Number.isInteger(b.slowed_or_moved) || b.slowed_or_moved < 0 || b.slowed_or_moved > b.alerts_shown) return 'slowed_or_moved must be an integer 0..alerts_shown';
  return null;
}

export class OutcomeStore {
  constructor() { this.m = new Map(); }
  add(o) {
    const k = `${o.cell}|${o.window_start}`;
    const cur = this.m.get(k) ?? { cell: o.cell, window_start: o.window_start, alerts_shown: 0, slowed_or_moved: 0, reports: 0 };
    cur.alerts_shown += o.alerts_shown;
    cur.slowed_or_moved += o.slowed_or_moved;
    cur.reports += 1;
    this.m.set(k, cur);
  }
  /** Aggregates for a cell, small counts suppressed. */
  query(cell) {
    const rows = [];
    for (const r of this.m.values()) {
      if (r.cell !== cell) continue;
      if (r.alerts_shown < K_MIN) rows.push({ cell, window_start: r.window_start, suppressed: true });
      else rows.push({ cell, window_start: r.window_start, alerts_shown: r.alerts_shown, slowed_or_moved: r.slowed_or_moved });
    }
    return rows.sort((a, b) => a.window_start - b.window_start);
  }
}
