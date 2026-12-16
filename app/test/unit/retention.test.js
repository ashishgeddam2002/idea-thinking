'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MemoryStore } = require('../../src/store');
const { purgeExpired, findStaleRuns, isTrackLinkLive, DAY_MS } = require('../../src/retention');

const NOW = Date.UTC(2026, 11, 16);
const run = (id, over = {}) => ({ id, operatorId: 'o', vehicle: 'V', status: 'ended', startedAt: NOW - 100 * DAY_MS, endedAt: NOW - 100 * DAY_MS, updatedAt: NOW - 100 * DAY_MS, ...over });
function seed() {
  const s = new MemoryStore();
  s.putRun(run('old', { endedAt: NOW - 31 * DAY_MS }));
  s.putRun(run('edge', { endedAt: NOW - 30 * DAY_MS })); // exactly 30 days: kept
  s.putRun(run('new', { endedAt: NOW - 1 * DAY_MS }));
  s.putRun(run('active', { status: 'active', endedAt: null, startedAt: NOW - 90 * DAY_MS }));
  for (const id of ['old', 'edge', 'new', 'active']) s.appendPositions(id, [{ t: 1, lat: 1, lon: 1 }, { t: 2, lat: 1, lon: 1 }]);
  s.putSummary({ id: 's-old', endedAt: NOW - 31 * DAY_MS });
  s.putSummary({ id: 's-new', endedAt: NOW - 1 * DAY_MS });
  return s;
}

test('default 30 days: raw runs and tracks older than that are deleted, aggregates stay', () => {
  const s = seed();
  const r = purgeExpired(s, NOW);
  assert.deepEqual(r, { runs: 1, positions: 2, summaries: 0 });
  assert.equal(s.getRun('old'), null);
  assert.deepEqual(s.getPositions('old'), []);
  assert.ok(s.getRun('edge') && s.getRun('new') && s.getRun('active'));
  assert.equal(s.listSummaries().length, 2);
});

test('retention is configurable', () => {
  const s = seed();
  purgeExpired(s, NOW, { retentionDays: 7 });
  assert.equal(s.getRun('edge'), null);
  assert.ok(s.getRun('new'));
  const s2 = seed();
  purgeExpired(s2, NOW, { retentionDays: 365 });
  assert.ok(s2.getRun('old'));
});

test('an active run is never purged, however old', () => {
  const s = seed();
  purgeExpired(s, NOW, { retentionDays: 1 });
  assert.ok(s.getRun('active'));
});

test('aggregate retention is optional and separate', () => {
  const s = seed();
  const r = purgeExpired(s, NOW, { retentionDays: 30, aggregateRetentionDays: 30 });
  assert.equal(r.summaries, 1);
  assert.deepEqual(s.listSummaries().map((x) => x.id), ['s-new']);
});

test('purge is idempotent', () => {
  const s = seed();
  purgeExpired(s, NOW);
  assert.deepEqual(purgeExpired(s, NOW), { runs: 0, positions: 0, summaries: 0 });
});

test('track link: live while active, live up to 30 min after end, then expired', () => {
  const TTL = 30 * 60000;
  const ended = { status: 'ended', endedAt: NOW };
  assert.equal(isTrackLinkLive({ status: 'active' }, NOW + 99 * DAY_MS, TTL), true);
  assert.equal(isTrackLinkLive(ended, NOW, TTL), true);
  assert.equal(isTrackLinkLive(ended, NOW + TTL, TTL), true);
  assert.equal(isTrackLinkLive(ended, NOW + TTL + 1, TTL), false);
  assert.equal(isTrackLinkLive(null, NOW, TTL), false);
});

test('stale active runs are found', () => {
  const s = new MemoryStore();
  s.putRun(run('quiet', { status: 'active', endedAt: null, updatedAt: NOW - 6 * 60000 }));
  s.putRun(run('live', { status: 'active', endedAt: null, updatedAt: NOW - 60000 }));
  s.putRun(run('done'));
  assert.deepEqual(findStaleRuns(s, NOW, 5 * 60000).map((r) => r.id), ['quiet']);
});
