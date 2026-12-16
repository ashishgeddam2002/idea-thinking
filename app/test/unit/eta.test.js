'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { estimateEta, recentSpeedMps } = require('../../src/eta');
const { haversineM } = require('../../src/geo');

// ~1 degree of latitude is ~111.2 km, so 0.001 deg lat is ~111 m.
const DEST = { lat: 17.4239, lon: 78.4506 };
const track = (n, stepM, t0 = 0, stepMs = 1000) =>
  Array.from({ length: n }, (_, i) => ({ lat: DEST.lat - 0.01 + (i * stepM) / 111195, lon: DEST.lon, t: t0 + i * stepMs }));

test('haversine: 0.01 degree of latitude is about 1112 m', () => {
  const d = haversineM({ lat: 17, lon: 78 }, { lat: 17.01, lon: 78 });
  assert.ok(Math.abs(d - 1112) < 3, String(d));
});

test('moving: ETA is straight-line distance / recent speed', () => {
  const pts = track(11, 10); // 10 m per second for 10 s, ends 1112-100 = ~1012 m from DEST
  const now = pts[10].t;
  const e = estimateEta(pts, DEST, now);
  assert.equal(e.state, 'moving');
  assert.ok(Math.abs(e.speedMps - 10) < 0.1, String(e.speedMps));
  assert.ok(Math.abs(e.distanceM - 1012) < 5, String(e.distanceM));
  assert.ok(Math.abs(e.etaS - 101) <= 2, String(e.etaS));
  assert.match(e.label, /Estimate/);
});

test('stopped: below 1.5 m/s gives no ETA', () => {
  const pts = track(11, 0.5);
  const e = estimateEta(pts, DEST, pts[10].t);
  assert.equal(e.state, 'stopped');
  assert.equal(e.etaS, null);
});

test('arrived: within 75 m of the destination', () => {
  const e = estimateEta([{ ...DEST, lat: DEST.lat - 0.0003, t: 0 }, { ...DEST, lat: DEST.lat - 0.0002, t: 1000 }], DEST, 1000);
  assert.equal(e.state, 'arrived');
  assert.equal(e.etaS, 0);
});

test('no data: empty or a single fix', () => {
  assert.equal(estimateEta([], DEST, 0).state, 'no-data');
  assert.equal(estimateEta([{ lat: 17.4, lon: 78.4, t: 0 }], DEST, 0).state, 'no-data');
});

test('only the last 30 s count as "recent"', () => {
  const fast = track(11, 20, 0); // 20 m/s early
  const slow = track(40, 2, 11000).map((p) => ({ ...p, lat: fast[10].lat + (p.t - 11000) * 2e-8 })); // ~2 m/s later
  const now = slow[39].t;
  const v = recentSpeedMps([...fast, ...slow], now);
  assert.ok(v < 3, `speed should reflect the slow part only, got ${v}`);
});

test('speed is capped (GPS jump) so ETA is not absurdly small', () => {
  const e = estimateEta([{ lat: 17.3, lon: 78.4, t: 0 }, { lat: 17.4, lon: 78.4, t: 1000 }], DEST, 1000);
  assert.ok(e.speedMps <= 40);
  assert.ok(e.etaS >= e.distanceM / 40 - 1);
});
