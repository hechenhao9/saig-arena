// Generate the 3 sample diagnosis reports (Markdown) from the same engine the page uses.
// Usage: node scripts/make-samples.mjs
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const E = require(join(ROOT, 'src', 'engine.js'));
const OUT = join(ROOT, '样例报告');
mkdirSync(OUT, { recursive: true });

let ok = 0;
for (const s of E.SAMPLES) {
  const rep = E.generateReport(E.sampleProfile(s.id), { sample: true, elapsedSec: s.demoElapsed });
  const errs = E.checkReport(rep);
  const md = rep.markdown;
  const file = s.name + '-AI转型诊断.md';
  writeFileSync(join(OUT, file), md, 'utf8');
  const summary = {
    file, bytes: Buffer.byteLength(md, 'utf8'), chars: md.length,
    agents: rep.agents.map(a => a.name).join(' -> '),
    days: rep.totals.daysText, price: rep.totals.priceText, work: rep.totals.workText,
    budget: rep.budget.level, checkErrors: errs.length,
  };
  console.log(JSON.stringify(summary));
  if (errs.length) { console.error('checkReport errors:', errs); process.exitCode = 1; } else ok++;
}
console.log('samples written:', ok, '/', E.SAMPLES.length);
