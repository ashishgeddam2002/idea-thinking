'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MemoryStore } = require('../../src/store');
const { Service, HttpError } = require('../../src/service');
const { loadConfig } = require('../../src/config');

const SECRET = Buffer.from('unit-test-secret-unit-test-secret');
const HOSP = [{ id: 'h1', name: 'H1', lat: 17.42, lon: 78.45 }];
function make() {
  const clock = { t: Date.UTC(2026, 11, 16, 6, 0, 0) };
  const svc = new Service({
    store: new MemoryStore(), config: loadConfig({ DATA_DIR: '/nonexistent' }), secret: SECRET, hospitals: HOSP,
    operators: [{ id: 'o1', name: 'Op1', code: 'CREW-1', dispatchKey: 'KEY-1' }], clock: () => clock.t,
  });
  return { svc, clock };
}
const start = (svc, over = {}) => svc.startRun({ operatorCode: 'CREW-1', vehicle: 'AMB-1', destinationId: 'h1', ...over });
const throwsHttp = (fn, status) => assert.throws(fn, (e) => e instanceof HttpError && e.status === status);

test('start run: validates operator, vehicle and destination', () => {
  const { svc } = make();
  throwsHttp(() => start(svc, { operatorCode: 'nope' }), 403);
  throwsHttp(() => start(svc, { vehicle: 'KA 01 AB 1234 / patient Ravi' }), 400);
  throwsHttp(() => start(svc, { destinationId: 'x' }), 400);
  assert.ok(start(svc).token);
});

test('token only works for its own run and only until it expires', () => {
  const { svc, clock } = make();
  const a = start(svc), b = start(svc, { vehicle: 'AMB-2' });
  assert.equal(svc.runForToken(a.token).id, a.run.id);
  assert.notEqual(svc.runForToken(a.token).id, b.run.id);
  clock.t += svc.config.maxRunMs + 1;
  throwsHttp(() => svc.runForToken(a.token), 401);
  throwsHttp(() => svc.runForToken('garbage'), 401);
});

test('positions: old points are rejected, skewed phone clock is corrected, duplicates are ignored', () => {
  const { svc, clock } = make();
  const { run } = start(svc);
  const now = clock.t;
  let r = svc.addPositions(run, { points: [{ lat: 17.4, lon: 78.4, t: now - 61000 }, { lat: 17.4, lon: 78.4, t: now - 1000 }, { lat: 91, lon: 78.4, t: now }] });
  assert.deepEqual(r, { accepted: 1, rejected: 2 });
  r = svc.addPositions(run, { points: [{ lat: 17.4, lon: 78.4, t: now - 1000 }] });
  assert.deepEqual(r, { accepted: 0, rejected: 1 });
  // phone clock is 10 minutes fast: sentAt says so, positions are shifted back
  const fast = 600000;
  r = svc.addPositions(run, { sentAt: now + fast, points: [{ lat: 17.401, lon: 78.4, t: now + fast - 500 }] });
  assert.deepEqual(r, { accepted: 1, rejected: 0 });
  assert.equal(run.last.t, now - 500);
  assert.equal(svc.store.getPositions(run.id).length, 2);
});

test('batch size and bad bodies are rejected', () => {
  const { svc } = make();
  const { run } = start(svc);
  throwsHttp(() => svc.addPositions(run, { points: new Array(101).fill({}) }), 400);
  throwsHttp(() => svc.addPositions(run, null), 400);
});

test('ended run accepts no positions; ending twice is harmless', () => {
  const { svc } = make();
  const { run } = start(svc);
  svc.endRun(run);
  throwsHttp(() => svc.addPositions(run, { points: [] }), 409);
  svc.endRun(run);
  assert.equal(svc.store.listSummaries().length, 1);
});

test('public track view has no operator, token or internal fields', () => {
  const { svc, clock } = make();
  const { run } = start(svc);
  svc.addPositions(run, { points: [{ lat: 17.4, lon: 78.4, t: clock.t }] });
  const v = svc.trackView(run);
  assert.deepEqual(Object.keys(v).sort(), ['destination', 'endedAt', 'eta', 'expiresAt', 'position', 'serverTime', 'startedAt', 'status', 'vehicle']);
  assert.ok(!JSON.stringify(v).includes('o1') && !JSON.stringify(v).includes('CREW-1'));
});

test('ETA link expires 30 minutes after the run ends', () => {
  const { svc, clock } = make();
  const { run } = start(svc);
  svc.endRun(run);
  const endedAt = clock.t;
  clock.t = endedAt + 30 * 60000;
  assert.equal(svc.trackRun(run.id).id, run.id);
  clock.t = endedAt + 30 * 60000 + 1;
  throwsHttp(() => svc.trackRun(run.id), 410);
  throwsHttp(() => svc.trackRun('unknown-id'), 404);
  assert.equal(svc.trackView(run).expiresAt, endedAt + 30 * 60000);
});

test('sweep ends silent runs at the last time we heard from them', () => {
  const { svc, clock } = make();
  const { run } = start(svc);
  const heard = clock.t;
  clock.t += svc.config.staleRunMs + 1000;
  svc.sweep();
  assert.equal(run.status, 'ended');
  assert.equal(run.endedAt, heard);
  assert.equal(run.endReason, 'stale-timeout');
});

test('starting a second run for the same vehicle ends the first', () => {
  const { svc } = make();
  const a = start(svc);
  const b = start(svc);
  assert.equal(a.run.status, 'ended');
  assert.equal(b.run.status, 'active');
  assert.equal(a.run.endReason, 'superseded');
});

test('dispatcher key is per operator', () => {
  const { svc } = make();
  assert.equal(svc.operatorByKey('KEY-1').id, 'o1');
  assert.equal(svc.operatorByKey('KEY-2'), null);
  assert.equal(svc.operatorByKey(''), null);
  assert.equal(svc.operatorByKey(undefined), null);
});
