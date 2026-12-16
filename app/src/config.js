'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const num = (v, d) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? d : Number(v));

function loadConfig(env = process.env) {
  const dataDir = path.resolve(env.DATA_DIR || path.join(ROOT, 'var'));
  return {
    root: ROOT,
    port: num(env.PORT, 3000),
    host: env.HOST || '127.0.0.1', // set HOST=0.0.0.0 to listen on the network
    dataDir,
    operatorsFile: env.OPERATORS_FILE || path.join(dataDir, 'operators.json'),
    hospitalsFile: env.HOSPITALS_FILE || path.join(ROOT, 'data', 'hospitals.json'),
    retentionDays: num(env.RETENTION_DAYS, 30), // raw tracks
    aggregateRetentionDays: env.AGGREGATE_RETENTION_DAYS ? num(env.AGGREGATE_RETENTION_DAYS, null) : null,
    trackLinkTtlMs: num(env.TRACK_LINK_TTL_MIN, 30) * 60000, // after run end
    staleRunMs: num(env.STALE_RUN_MIN, 5) * 60000, // no positions for this long => run auto-ended
    maxRunMs: num(env.MAX_RUN_HOURS, 8) * 3600000, // token validity
    maxPositionAgeMs: 60000,
    maxPointsPerRun: 20000,
    tokenSecret: env.TOKEN_SECRET || null, // else var/secret.key is created
  };
}

function loadSecret(config) {
  if (config.tokenSecret) return Buffer.from(config.tokenSecret);
  const f = path.join(config.dataDir, 'secret.key');
  fs.mkdirSync(config.dataDir, { recursive: true });
  if (fs.existsSync(f)) return fs.readFileSync(f);
  const s = crypto.randomBytes(32);
  fs.writeFileSync(f, s, { mode: 0o600 });
  return s;
}

// Operators: [{id, name, code (crew), dispatchKey (dispatcher + reports)}].
// Created with random codes on first start so there are no default passwords.
function loadOperators(config) {
  if (!fs.existsSync(config.operatorsFile)) {
    fs.mkdirSync(path.dirname(config.operatorsFile), { recursive: true });
    const r = (n) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x').slice(0, n + 2).toUpperCase();
    const ops = [{ id: 'op-demo', name: 'Demo operator (synthetic)', code: `CREW-${r(5)}`, dispatchKey: `DISP-${r(8)}` }];
    fs.writeFileSync(config.operatorsFile, JSON.stringify(ops, null, 2), { mode: 0o600 });
    console.log(`Created ${config.operatorsFile} with a demo operator.`);
  }
  return JSON.parse(fs.readFileSync(config.operatorsFile, 'utf8'));
}

function loadHospitals(config) {
  return JSON.parse(fs.readFileSync(config.hospitalsFile, 'utf8')).hospitals;
}

module.exports = { loadConfig, loadSecret, loadOperators, loadHospitals };
