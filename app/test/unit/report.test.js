'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { percentile, median } = require('../../src/stats');
const { buildReport, toCsv, toHtml, dayKey } = require('../../src/report');
const { summarizeRun } = require('../../src/summary');

test('median and nearest-rank percentile', () => {
  assert.equal(median([]), null);
  assert.equal(median([5]), 5);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(percentile([], 90), null);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90), 9);
  assert.equal(percentile([10, 20, 30], 90), 30); // with 3 runs p90 is the max
  assert.equal(percentile([7], 90), 7);
});

test('day boundaries are IST (UTC+5:30)', () => {
  assert.equal(dayKey(Date.UTC(2026, 11, 15, 18, 29)), '2026-12-15');
  assert.equal(dayKey(Date.UTC(2026, 11, 15, 18, 30)), '2026-12-16');
});

const S = (vehicle, startUtc, durationS, lowSpeedS, trackedS = 100, distanceM = 1000) => ({
  operatorId: 'o', vehicle, startedAt: startUtc, endedAt: startUtc + durationS * 1000, durationS, lowSpeedS, trackedS, distanceM,
});
const D = Date.UTC(2026, 11, 16, 6, 0, 0);

test('report groups by day and vehicle and adds an all-vehicles row', () => {
  const rows = buildReport([S('A', D, 600, 60), S('A', D + 1000, 900, 30), S('B', D, 300, 0), S('A', D + 86400000, 100, 10)]);
  const a = rows.find((r) => r.day === '2026-12-16' && r.vehicle === 'A');
  assert.equal(a.runs, 2);
  assert.equal(a.medianDurationS, 750);
  assert.equal(a.p90DurationS, 900);
  assert.equal(a.lowSpeedS, 90);
  assert.equal(a.lowSpeedPct, 45);
  const all = rows.find((r) => r.day === '2026-12-16' && r.vehicle === '(all vehicles)');
  assert.equal(all.runs, 3);
  assert.equal(all.medianDurationS, 600);
  assert.equal(rows.filter((r) => r.day === '2026-12-17').length, 2);
});

test('date range filter', () => {
  const rows = buildReport([S('A', D, 600, 0), S('A', D + 86400000, 600, 0)], { from: '2026-12-17' });
  assert.deepEqual([...new Set(rows.map((r) => r.day))], ['2026-12-17']);
});

test('CSV: header, quoting and formula-injection guard', () => {
  const csv = toCsv(buildReport([S('=cmd', D, 60, 0)]), 'Op, "Inc"');
  const lines = csv.trim().split('\r\n');
  assert.match(lines[0], /^operator,day_ist,vehicle,runs,median_duration_s,p90_duration_s/);
  assert.match(lines[1], /^"Op, ""Inc"""/);
  assert.ok(csv.includes("'=cmd"));
});

test('HTML report escapes dynamic text', () => {
  const html = toHtml(buildReport([S('<img src=x>', D, 60, 0)]), { operatorName: '<b>x</b>', generatedAt: 'now', retentionDays: 30, csvHref: '/report.csv?key=a"b' });
  assert.ok(!html.includes('<img src=x>'));
  assert.ok(!html.includes('<b>x</b>'));
  assert.ok(html.includes('&lt;img src=x&gt;'));
  assert.ok(!html.includes('key=a"b'));
});

test('summary: time below 10 km/h counts only intervals up to 15 s apart', () => {
  const run = { operatorId: 'o', vehicle: 'V', startedAt: 0, endedAt: 60000 };
  const pts = [
    { t: 0, lat: 17.4, lon: 78.4, speed: 1 },
    { t: 2500, lat: 17.4, lon: 78.4, speed: 1 }, // slow, counts 2.5 s
    { t: 5000, lat: 17.4, lon: 78.4, speed: 15 }, // fast
    { t: 40000, lat: 17.4, lon: 78.4, speed: 0 }, // 35 s gap: ignored
    { t: 42500, lat: 17.4, lon: 78.4 }, // no reported speed, no movement: slow, counts 2.5 s
  ];
  const s = summarizeRun(run, pts, () => 'id');
  assert.equal(s.lowSpeedS, 5);
  assert.equal(s.trackedS, 8); // 2.5 + 2.5 + 2.5 = 7.5 -> rounds to 8
  assert.equal(s.durationS, 60);
  assert.ok(!('lat' in s) && !('positions' in s), 'summary must hold no coordinates');
});
