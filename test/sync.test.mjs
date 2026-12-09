import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildShared, buildSeed } from '../scripts/sync-backend.mjs';

test('backend/Shared.gs and Seed.gs are up to date (run npm run sync)', () => {
  assert.equal(readFileSync('backend/Shared.gs', 'utf8'), buildShared());
  assert.equal(readFileSync('backend/Seed.gs', 'utf8'), buildSeed());
});

test('Shared.gs loads as a plain script and exposes createServer', () => {
  const ctx = vm.createContext({});
  vm.runInContext(buildShared() + '\nthis.cs = typeof createServer;', ctx);
  assert.equal(ctx.cs, 'function');
});
