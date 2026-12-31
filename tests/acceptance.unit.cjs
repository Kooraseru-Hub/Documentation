'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { summarize, referenceSteps } = require('./acceptance.cjs');
const { sources } = require('../fixtures/references.json');

test('external differences and missing references produce advisory output with a successful exit', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-report-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const report = path.join(root, 'parity-visual/static-report/results.json');
  fs.mkdirSync(path.dirname(report), { recursive: true });
  fs.writeFileSync(report, JSON.stringify({ summary: { total: 1, changed: 1 }, snapshots: [{ status: 'changed' }] }));
  const result = spawnSync(process.execPath, [require.resolve('./acceptance.cjs')], {
    cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: path.join(root, 'summary.md') },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /::warning title=External reference parity::static reference snapshots differ/);
  assert.match(result.stdout, /Missing interaction reference visual evidence/);
  assert.match(fs.readFileSync(path.join(root, 'summary.md'), 'utf8'), /Differences or incomplete evidence/);
});

test('a complete, unchanged external reference can be reported as matched', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-report-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [name, count] of [['static', sources.length * 2], ['interaction', 9]]) {
    const dir = path.join(root, 'parity-visual', name + '-report');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({
      summary: { total: count, passed: count, changed: 0, newSnapshots: 0, missing: 0 },
      snapshots: Array.from({ length: count }, () => ({ status: 'passed', diffCount: 0 })),
    }));
  }
  fs.mkdirSync(path.join(root, 'parity-evidence'));
  fs.writeFileSync(path.join(root, 'parity-evidence/report.json'), JSON.stringify([{
    counts: { missing: 0, unexpected: 0, attributes: 0, classes: 0, tag: 0 },
  }]));
  const outcomes = Object.fromEntries(referenceSteps.map(step => [step, 'success']));
  assert.deepEqual(summarize(root, outcomes).warnings, []);
  assert.equal(summarize(root, outcomes).conclusion, 'Matched');
});
