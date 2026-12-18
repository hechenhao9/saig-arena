// QA 场景回放器（本地自测用）：读取 团队\scenarios\SAIG30-*.json 的 actions 并在 Edge headless 里执行。
// 仅支持文件场景（page 字段）；server 场景（page 为空）请直接对服务 URL 测。
// 用法：node scripts\qa-replay.mjs 团队\scenarios\SAIG30-core.json [...]
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { launch, sleep } from './cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node qa-replay.mjs <scenario.json> [...]'); process.exit(2); }

function toExpr(js) { return '(' + js + ')'; }

let totalPass = 0, totalFail = 0, totalSkip = 0;
const report = [];
let port = 9380;
for (const rel of files) {
  const file = resolve(ROOT, rel);
  const sc = JSON.parse(readFileSync(file, 'utf8'));
  const vp = (sc.viewport || '1440x900').split('x').map(Number);
  const entry = { file: rel, name: sc.name || '', pass: 0, fail: 0, skip: 0, failures: [], evals: [], skippedShots: 0 };
  report.push(entry);
  if (!sc.page && !process.env.QA_BASE) { entry.skip = sc.actions.length; totalSkip += entry.skip; entry.note = 'no page（server 场景，需对服务 URL 测；可设 QA_BASE）'; continue; }
  const page = await launch({ width: vp[0] || 1440, height: vp[1] || 900, port: port++ });
  try {
    let url;
    if (sc.page) url = pathToFileURL(resolve(ROOT, sc.page)).href;
    else url = process.env.QA_BASE;
    if (sc.query) url += '?' + sc.query;
    await page.goto(url, 900);
    let i = 0;
    for (const a of sc.actions) {
      i++;
      try {
        if (a.waitFor != null) {
          await page.waitFor(a.waitFor, a.timeout || 8000);
        } else if (a.wait != null) {
          await sleep(Number(a.wait) || 0);
        } else if (a.eval != null) {
          const v = await page.eval(a.eval);
          entry.evals.push({ i, value: v });
          if (v === false || v == null) { entry.fail++; entry.failures.push({ i, kind: 'eval', msg: 'eval 返回 ' + v }); }
        } else if (a.assert != null) {
          const v = await page.eval(a.assert);
          if (v) entry.pass++; else { entry.fail++; entry.failures.push({ i, kind: 'assert', msg: a.msg || a.assert, expr: a.assert }); }
        } else if (a.click != null) {
          await page.eval(`(()=>{const el=document.querySelector(${JSON.stringify(a.click)}); if(!el) throw new Error('no element: '+${JSON.stringify(a.click)}); el.click(); return true;})()`);
          if (a.after) await sleep(Number(a.after) || 0);
        } else if (a.fill != null) {
          await page.eval(`(()=>{const el=document.querySelector(${JSON.stringify(a.fill)}); if(!el) throw new Error('no element: '+${JSON.stringify(a.fill)}); el.focus(); el.value=${JSON.stringify(String(a.value ?? ''))}; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true;})()`);
          if (a.after) await sleep(Number(a.after) || 0);
        } else if (a.shot != null) {
          entry.skippedShots++;
        }
      } catch (e) {
        entry.fail++; entry.failures.push({ i, kind: Object.keys(a).filter(k => ['waitFor','eval','assert','click','fill'].includes(k))[0] || '?', msg: String(e.message || e).slice(0, 300) });
      }
    }
  } finally {
    await page.close();
  }
  totalPass += entry.pass; totalFail += entry.fail; totalSkip += entry.skip;
  const brief = `${entry.pass} pass / ${entry.fail} fail` + (entry.skippedShots ? `（跳过截图 ${entry.skippedShots}）` : '');
  console.log(`[${entry.fail ? 'FAIL' : 'PASS'}] ${rel} — ${brief}`);
  for (const f of entry.failures) console.log(`    ✗ #${f.i} ${f.kind}: ${f.msg}`);
}
writeFileSync(resolve(HERE, 'qa-replay-result.json'), JSON.stringify({ at: new Date().toISOString(), pass: totalPass, fail: totalFail, skip: totalSkip, report }, null, 2));
console.log(`RESULT pass=${totalPass} fail=${totalFail} skip=${totalSkip}`);
process.exit(totalFail ? 1 : 0);
