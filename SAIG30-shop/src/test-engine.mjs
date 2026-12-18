import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const e = require('./engine.js');
let allOk = true;
for (const s of e.SAMPLES) {
  console.log(`== ${s.name} | owner=${s.owner} | cat=${s.category} | loc=${s.location} | hours=${s.hours} | contact=${s.contact}`);
  console.log(`  tagline=${s.tagline}`);
  for (const p of s.products) console.log(`  P: ${p.name} | ${p.price} | ${p.unit} | ${p.desc}`);
  console.log('  notes: ' + s.notes.join(' / '));
  const ad = e.adCheck(s);
  console.log(`  ad ok=${ad.ok} hits=${ad.hits.map(h => h.word).join(',')}`);
  const t = e.runSelfTest(s);
  console.log(`  selftest ${t.passed}/${t.total}`);
  for (const r of t.items) if (!r.pass) { allOk = false; console.log(`   FAIL ${r.no} ${r.type} Q:${r.q} A:${r.answer} [${r.basis}]`); }
}
console.log('ALL_OK=' + allOk);
