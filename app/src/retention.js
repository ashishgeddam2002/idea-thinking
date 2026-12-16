'use strict';
const DAY_MS = 86400000;

// Delete raw runs (and their position tracks) older than the retention period.
// A run's age is measured from when it ended. The run summary (no coordinates)
// is kept. aggregateRetentionDays: null = keep summaries until deleted by hand.
function purgeExpired(store, now, { retentionDays = 30, aggregateRetentionDays = null } = {}) {
  const cutoff = now - retentionDays * DAY_MS;
  let runs = 0;
  let positions = 0;
  for (const r of store.listRuns()) {
    if (r.status === 'ended' && r.endedAt < cutoff) {
      positions += store.deleteRun(r.id);
      runs++;
    }
  }
  let summaries = 0;
  if (aggregateRetentionDays != null) {
    const aggCutoff = now - aggregateRetentionDays * DAY_MS;
    for (const s of store.listSummaries((x) => x.endedAt < aggCutoff)) {
      store.deleteSummary(s.id);
      summaries++;
    }
  }
  return { runs, positions, summaries };
}

// Active runs with no update for staleMs (crew phone died, screen locked, page closed).
function findStaleRuns(store, now, staleMs) {
  return store.listRuns((r) => r.status === 'active' && now - (r.updatedAt ?? r.startedAt) > staleMs);
}

// Track link validity: from start until ttlMs (30 min) after the run ends.
function isTrackLinkLive(run, now, ttlMs) {
  if (!run) return false;
  if (run.status === 'active') return true;
  return now <= run.endedAt + ttlMs;
}

module.exports = { purgeExpired, findStaleRuns, isTrackLinkLive, DAY_MS };
