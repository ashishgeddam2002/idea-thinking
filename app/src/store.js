'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Storage interface (all synchronous here; make them async when moving to
// Postgres/Supabase, the callers are few and all in src/app.js, src/retention.js):
//   putRun(run) / getRun(id) / listRuns(pred?) / deleteRun(id)
//   appendPositions(runId, points) / getPositions(runId)
//   putSummary(s) / listSummaries(pred?) / deleteSummary(id)
//   flush()
// Tables for a SQL version: runs, positions(run_id, t, lat, lon, speed),
// run_summaries. There is no table for people: only vehicle codes.
class MemoryStore {
  constructor() {
    this.runs = new Map();
    this.positions = new Map(); // runId -> [{t,lat,lon,speed}]
    this.summaries = new Map();
  }
  putRun(run) { this.runs.set(run.id, run); this._dirty(); return run; }
  getRun(id) { return this.runs.get(id) || null; }
  listRuns(pred) { const all = [...this.runs.values()]; return pred ? all.filter(pred) : all; }
  deleteRun(id) {
    const n = (this.positions.get(id) || []).length;
    this.runs.delete(id);
    this.positions.delete(id);
    this._dirty();
    return n;
  }
  appendPositions(runId, pts) {
    let arr = this.positions.get(runId);
    if (!arr) this.positions.set(runId, (arr = []));
    arr.push(...pts);
    this._dirty();
  }
  getPositions(runId) { return this.positions.get(runId) || []; }
  putSummary(s) { this.summaries.set(s.id, s); this._dirty(); return s; }
  listSummaries(pred) { const all = [...this.summaries.values()]; return pred ? all.filter(pred) : all; }
  deleteSummary(id) { this.summaries.delete(id); this._dirty(); }
  flush() {}
  _dirty() {}
}

// Same data, saved to one JSON file (atomic write via rename, debounced).
// Fine for a pilot on one machine; not for several server processes.
class JsonFileStore extends MemoryStore {
  constructor(file, { debounceMs = 3000 } = {}) {
    super();
    this.file = file;
    this.debounceMs = debounceMs;
    this.timer = null;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file)) {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const r of j.runs || []) this.runs.set(r.id, r);
      for (const [id, arr] of Object.entries(j.positions || {})) this.positions.set(id, arr);
      for (const s of j.summaries || []) this.summaries.set(s.id, s);
    }
  }
  _dirty() {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, this.debounceMs);
    this.timer.unref();
  }
  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const data = {
      runs: [...this.runs.values()],
      positions: Object.fromEntries(this.positions),
      summaries: [...this.summaries.values()],
    };
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
}

module.exports = { MemoryStore, JsonFileStore };
