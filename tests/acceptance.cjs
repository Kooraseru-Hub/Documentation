'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { sources } = require('../fixtures/references.json');

const referenceSteps = [
  'STATIC_REFERENCE', 'STATIC_BASELINE', 'STATIC_VISUAL', 'STRUCTURE',
  'REFERENCE_INTERACTIONS', 'INTERACTION_BASELINE', 'INTERACTION_VISUAL', 'CONTROLS',
];

function summarize(root, outcomes) {
  const details = [];
  const warnings = [];
  for (const [name, count] of [['static', sources.length * 2], ['interaction', 9]]) {
    const filename = path.join(root, 'parity-visual', name + '-report/results.json');
    if (!fs.existsSync(filename)) {
      warnings.push('Missing ' + name + ' reference visual evidence');
      continue;
    }
    const { summary, snapshots } = JSON.parse(fs.readFileSync(filename, 'utf8'));
    details.push(name + ': ' + JSON.stringify(summary));
    const matched = summary.total === count && summary.passed === count &&
      summary.changed === 0 && summary.newSnapshots === 0 && summary.missing === 0 &&
      snapshots.length === count && snapshots.every(item => item.status === 'passed' && item.diffCount === 0);
    if (!matched) warnings.push(name + ' reference snapshots differ or are incomplete');
  }
  const structure = path.join(root, 'parity-evidence/report.json');
  if (!fs.existsSync(structure)) warnings.push('Missing scoped reference HTML evidence');
  else {
    const rows = JSON.parse(fs.readFileSync(structure, 'utf8'));
    const counts = { missing: 0, unexpected: 0, attributes: 0, classes: 0, tag: 0 };
    for (const row of rows)
      for (const key of Object.keys(counts)) counts[key] += row.counts[key];
    details.push('Scoped HTML differences: ' + JSON.stringify(counts));
    if (!rows.length || Object.values(counts).some(count => count !== 0))
      warnings.push('Scoped reference HTML differs or is incomplete');
  }
  for (const key of referenceSteps) {
    const outcome = outcomes[key] || 'unavailable';
    details.push(key + ': ' + outcome);
    if (outcome !== 'success') warnings.push(key + ': ' + outcome);
  }
  const conclusion = warnings.length ? 'Differences or incomplete evidence' : 'Matched';
  return { conclusion, details, warnings };
}

if (require.main === module) {
  const { conclusion, details, warnings } = summarize(process.cwd(), process.env);
  for (const detail of details) console.log(detail);
  for (const warning of warnings) console.log('::warning title=External reference parity::' + warning);
  console.log('External reference parity: ' + conclusion);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = ['','### External reference parity — ' + conclusion,'', ...details.map(line => '- ' + line),
      ...warnings.map(warning => '- Advisory: ' + warning),''];
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'));
  }
}

module.exports = { summarize, referenceSteps };
