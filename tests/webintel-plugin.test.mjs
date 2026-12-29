// Runs the user-layer webintel plugin's own node:test suite
// (plugins.local/webintel/test/*.suite.mjs, named .suite so the layout check
// does not expect a runner for them) from test-all.mjs, which only
// discovers tests/**. Skipped when the plugin is not installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'fs';
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN = path.join(ROOT, 'plugins.local', 'webintel');
const DIR = path.join(PLUGIN, 'test');

test('webintel plugin suite', { skip: !existsSync(PLUGIN) && 'plugins.local/webintel not installed' }, () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.suite.mjs')).map((f) => path.join(DIR, f));
  assert.ok(files.length, 'webintel is installed but has no test suites');
  const env = { ...process.env };
  // A nested node --test inherits the outer reporter pipe and can exit 0
  // without running any suites. Give this child its own test runner.
  delete env.NODE_TEST_CONTEXT;
  delete env.CAREER_OPS_ROOT; // the suite points it at temp dirs itself
  const r = spawnSync(process.execPath, ['--test', ...files], { cwd: ROOT, encoding: 'utf8', env });
  if (r.error) throw r.error;
  assert.equal(r.status, 0, `${r.stdout.slice(-3000)}\n${r.stderr.slice(-2000)}`);
});
