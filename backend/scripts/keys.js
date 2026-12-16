// Operator/admin CLI for the crew-key registry and partner tokens (local files under data/, git-ignored).
//   npm run keys -- register AMB-017 <public_key_b64u> [operator]
//   npm run keys -- revoke AMB-017
//   npm run keys -- list
//   npm run keys -- partner-add <id> [corridors:read,outcomes:write,outcomes:read]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { CrewRegistry } from '../src/registry.js';
import { PartnerStore } from '../src/partners.js';

const dir = process.env.DATA_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
fs.mkdirSync(dir, { recursive: true });
const [cmd, ...a] = process.argv.slice(2);
const reg = new CrewRegistry(path.join(dir, 'crew_keys.local.json'));
const partners = new PartnerStore(path.join(dir, 'partners.local.json'));
switch (cmd) {
  case 'register': reg.register(a[0], a[1], { operator: a[2] ?? null }); console.log(`registered ${a[0]}`); break;
  case 'revoke': reg.revoke(a[0]); console.log(`revoked ${a[0]}`); break;
  case 'list': for (const [v, e] of reg.vehicles) console.log(v, e.status, e.pub, e.operator ?? ''); break;
  case 'partner-add': {
    const scopes = (a[1] ?? 'corridors:read').split(',');
    const t = partners.add(a[0], { scopes });
    console.log(`partner ${a[0]} scopes=${scopes.join(',')}\nTOKEN (shown once, store it safely): ${t}`);
    break;
  }
  default: console.error('usage: register|revoke|list|partner-add'); process.exit(2);
}
