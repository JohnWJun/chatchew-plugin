import { readFileSync } from 'node:fs';
import { poll } from './account.mjs';
process.umask(0o077);
const proof=readFileSync(0,'utf8');
if(/^[a-f0-9]{64}$/.test(proof))await poll(proof);
