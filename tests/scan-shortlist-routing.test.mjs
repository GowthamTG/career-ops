import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, parseDigestRow } from '../scan-shortlist.mjs';
import { pass } from './helpers.mjs';

const ctx = { blacklist: new Set(), touched: new Set() };
const row = (host, company, location = 'Bangalore', reason = 'on-site in an approved city') =>
  `- [ ] https://${host}/job | ${company} | Frontend Engineer | ${location} | gate: PASS — ${reason}`;
const bucket = (...args) => classify(parseDigestRow(row(...args)), ctx);
assert.equal(bucket('enter.careers', 'Enter client (unnamed)'), 'D');
assert.equal(bucket('www.relocate.me', 'Acme'), 'B');
assert.equal(bucket('relocate.me', 'Acme', 'Berlin', 'on-site abroad, visa sponsorship or relocation offered'), 'B');
assert.equal(bucket('jobs.ashbyhq.com', 'Acme'), 'A');
pass('Unnamed recruiters and unresolved portals stay separate from direct employer listings');

const root = mkdtempSync(join(tmpdir(), 'co-shortlist-'));
try {
  mkdirSync(join(root, 'data'));
  writeFileSync(join(root, 'lane.md'), [row('one.example', 'Acme'), row('two.example', 'Other')].join('\n'));
  writeFileSync(join(root, 'tracker.md'), '| 1 | 2026-01-01 | Acme | Frontend Engineer |');
  const result = execFileSync(process.execPath, [fileURLToPath(new URL('../scan-shortlist.mjs', import.meta.url)), '--dry-run'], {
    cwd: root, encoding: 'utf8',
    env: { ...process.env, CAREER_OPS_ROOT: root, CAREER_OPS_PIPELINE: 'lane.md', CAREER_OPS_TRACKER: join(root, 'tracker.md') },
  });
  assert.match(result, /2 rows considered -> A 1 /);
  pass('Shortlist reads the selected inbox and filters companies from the selected tracker');
} finally {
  rmSync(root, { recursive: true, force: true });
}
