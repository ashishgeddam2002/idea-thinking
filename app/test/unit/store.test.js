'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { JsonFileStore } = require('../../src/store');

test('JsonFileStore: data survives a restart; deleteRun removes the track from disk too', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'store-'));
  const file = path.join(dir, 'store.json');
  const a = new JsonFileStore(file);
  a.putRun({ id: 'r1', status: 'active' });
  a.appendPositions('r1', [{ t: 1, lat: 17.1, lon: 78.1 }]);
  a.putSummary({ id: 's1', vehicle: 'V' });
  a.flush();
  const b = new JsonFileStore(file);
  assert.equal(b.getRun('r1').status, 'active');
  assert.equal(b.getPositions('r1').length, 1);
  assert.equal(b.listSummaries().length, 1);
  assert.equal(b.deleteRun('r1'), 1);
  b.flush();
  const raw = fs.readFileSync(file, 'utf8');
  assert.ok(!raw.includes('17.1'), 'deleted coordinates must not remain in the file');
  assert.equal(fs.statSync(file).mode & 0o077, 0, 'store file is private to the owner');
  fs.rmSync(dir, { recursive: true });
});
