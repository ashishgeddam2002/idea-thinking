'use strict';
const path = require('node:path');
const { loadConfig, loadSecret, loadOperators, loadHospitals } = require('./src/config');
const { JsonFileStore } = require('./src/store');
const { Service } = require('./src/service');
const { createServer } = require('./src/http');

function main() {
  const config = loadConfig();
  const store = new JsonFileStore(path.join(config.dataDir, 'store.json'));
  const operators = loadOperators(config);
  const service = new Service({ store, config, operators, hospitals: loadHospitals(config), secret: loadSecret(config) });
  const server = createServer(service, config);
  const timers = [
    setInterval(() => service.sweep(), 15000),
    setInterval(() => service.heartbeat(), 20000),
  ];
  timers.forEach((t) => t.unref());
  const purged = service.sweep();
  if (purged) console.log('Retention purge at start:', JSON.stringify(purged));
  server.listen(config.port, config.host, () => {
    const base = `http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${config.port}`;
    console.log(`Ambulance Stage A listening on ${base}  (retention: raw tracks ${config.retentionDays} days)`);
    console.log('Operators (codes are secrets; stored in', config.operatorsFile + ')');
    for (const o of operators) {
      console.log(`  ${o.name}\n    crew:       ${base}/crew        operator code: ${o.code}\n    dispatcher: ${base}/dispatch?key=${o.dispatchKey}\n    report:     ${base}/report?key=${o.dispatchKey}`);
    }
  });
  const stop = () => { store.flush(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main();
