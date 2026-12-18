// Engine self-test (no browser needed): node src/test-engine.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('./engine.js');

let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
function has(text, s) { return String(text).indexOf(s) !== -1; }

// 1) 10 questions, 5 options each (at least), option values unique
ok(E.QUESTIONS.length === 10, '10 questions');
for (const q of E.QUESTIONS) {
  const vals = q.options.map(o => o.v);
  ok(new Set(vals).size === vals.length, 'unique options ' + q.id);
  ok(q.options.length >= 4, '>=4 options ' + q.id);
}

// 2) every option label parses back to itself
for (const q of E.QUESTIONS) {
  for (const o of q.options) {
    const r = E.parseAnswer(q.id, o.label);
    ok(r && r.value === o.v, 'parse label ' + q.id + '=' + o.v, r ? r.value : 'null');
  }
}

// 3) natural-language phrases
const NL = [
  ['industry', '我们是一家做精密零部件的制造工厂', 'manufacturing'],
  ['industry', '连锁便利店，一共 12 家门店', 'retail'],
  ['industry', '我们是做财税代理和咨询的', 'service'],
  ['size', '公司大概三百人', 's1000'],
  ['size', '我们不到50人', 's50'],
  ['size', '100多人', 's200'],
  ['size', '有两千多人', 'sbig'],
  ['pain', '报价和方案书每次都做得很慢', 'quote'],
  ['pain', '客服每天在回重复的问题', 'service'],
  ['pain', '新人找不到资料，上手很慢', 'knowledge'],
  ['pain', '日报周报数据汇总太慢', 'report'],
  ['volume', '每个月大概 300 次', 'v500'],
  ['volume', '每天很多，一个月 5000 多次', 'vbig'],
  ['volume', '没统计过', 'vunk'],
  ['data', '资料都在微信群和网盘里', 'scattered'],
  ['data', '已经整理成知识库了', 'kb'],
  ['data', '都在 ERP 系统里', 'systems'],
  ['platform', '员工主要用钉钉', 'dingtalk'],
  ['platform', '用飞书', 'feishu'],
  ['platform', '没有统一平台，就微信群', 'none'],
  ['systems', 'ERP 能查但不能写，只能给只读接口', 'readonly'],
  ['systems', '有系统但没有接口，只能导 Excel', 'noapi'],
  ['boundary', '数据不能出内网，必须私有化部署', 'private'],
  ['boundary', '脱敏后可以出内网', 'hybrid'],
  ['budget', '五万以内，先做一个月的试点', 'b5'],
  ['budget', '预算 10 万左右', 'b15'],
  ['budget', '预算 20 万', 'b30'],
  ['budget', '预算 50 万以上，做系统改造', 'b40'],
  ['budget', '预算还没定，先看方案', 'b0'],
  ['team', '只有业务负责人能配合', 'biz'],
  ['team', '业务和 IT 都有人', 'both']
];
for (const [id, text, want] of NL) {
  const r = E.parseAnswer(id, text);
  ok(r && r.value === want, 'NL ' + id + ' :: ' + text, r ? r.value : 'null');
}
ok(E.parseAnswer('industry', '量子纠缠') === null, 'gibberish returns null');
ok(E.parseAnswer('size', '') === null, 'empty returns null');

// 4) generate the 3 sample reports + invariants
const summary = [];
for (const s of E.SAMPLES) {
  const p = E.sampleProfile(s.id);
  const rep = E.generateReport(p, { elapsedSec: s.demoElapsed, sample: true, date: new Date(2026, 11, 18, 10, 0, 0) });
  const errs = E.checkReport(rep);
  ok(errs.length === 0, 'sample check ' + s.id, errs.join(' | '));
  ok(rep.agents.length === 3, 'sample 3 agents ' + s.id);
  ok(rep.twentyPass === true, 'sample 20min ' + s.id);
  ok(rep.markdown.length > 2000, 'sample md length ' + s.id);
  ok(!/提升\s*\d+%|节省\s*\d+|多赚\s*\d+|回报率/.test(rep.markdown), 'no revenue promise ' + s.id);
  ok(rep.markdown.includes('不承诺收益数字'), 'redline text ' + s.id);
  ok(rep.markdown.includes('https://cloud.tencent.com/developer/article/2800705'), 'source url ' + s.id);
  ok(rep.markdown.includes('https://www.csdn.net/detail/weixin_28729331/162193'), 'source2 url ' + s.id);
  // totals = sums
  const sum = (k) => rep.agents.reduce((n, a) => n + a[k], 0);
  ok(rep.totals.daysLow === sum('daysLow') && rep.totals.daysHigh === sum('daysHigh'), 'totals days ' + s.id);
  ok(rep.totals.priceLow === sum('priceLow') && rep.totals.priceHigh === sum('priceHigh'), 'totals price ' + s.id);
  // each agent's own arithmetic
  for (const a of rep.agents) {
    ok(a.priceLow === a.daysLow * 2000, 'priceLow formula ' + a.id);
    ok(a.priceHigh === a.daysHigh * 3200, 'priceHigh formula ' + a.id);
    ok(a.workLow >= 2 && a.workHigh >= a.workLow, 'workdays ' + a.id);
    ok(a.metrics.length >= 2, 'metrics ' + a.id);
  }
  ok(rep.maturity.length === 3 && rep.constraints.length >= 1 && rep.constraints.length <= 4, 'maturity/constraints ' + s.id);
  summary.push({ id: s.id, name: s.name, agents: rep.agents.map(a => a.id), days: rep.totals.daysText, price: rep.totals.priceText, work: rep.totals.workText, a1: rep.agents[0].daysText || (rep.agents[0].daysLow + '-' + rep.agents[0].daysHigh), a1price: rep.agents[0].priceText, a1work: rep.agents[0].workLow + '-' + rep.agents[0].workHigh, budget: rep.budget.level, budgetText: rep.budget.text.slice(0, 60), run: rep.runCost.text, mdLen: rep.markdown.length, id2: rep.id });
}
console.log('--- sample summary ---');
console.log(JSON.stringify(summary, null, 1));

// 5) budget gate branches
function withAns(base, patch) { const p = JSON.parse(JSON.stringify(base)); Object.assign(p.answers, patch); return p; }
const base = E.sampleProfile('huachen');
{
  const p = withAns(base, { budget: 'b0' });
  const r = E.generateReport(p, { elapsedSec: 300 });
  ok(r.budget.level === 'unknown' && has(r.budget.text, '2–4 人天'), 'budget b0 text');
  ok(has(r.budget.text, '范围澄清'), 'budget b0 name');
}
{
  const p = withAns(base, { budget: 'b40', boundary: 'private' });
  const r = E.generateReport(p, { elapsedSec: 300 });
  ok(r.budget.level === 'ok' && has(r.budget.text, '30 万以上'), 'budget b40');
  ok(has(r.budget.text, '硬件') || has(r.budget.text, '模型许可'), 'budget private note');
}
{
  // force conflict: b5 + expensive quote setup in a private, scattered, noapi, large org
  const p = withAns(base, { budget: 'b5', data: 'none', systems: 'readwrite', boundary: 'private', volume: 'vbig', team: 'boss', size: 'sbig' });
  const r = E.generateReport(p, { elapsedSec: 300 });
  ok(r.budget.level === 'conflict' && r.budget.fitLow === 0, 'budget conflict', r.budget.level + '/' + r.budget.fitLow + ' a1=' + r.agents[0].priceText);
  ok(has(r.budget.text, '收窄') && has(r.budget.text, '10–15 人天'), 'conflict text');
  ok(has(r.headline, '预算'), 'conflict headline');
}
{
  // tight: b5 with sample qian (faq first)
  const r = E.generateReport(E.sampleProfile('qian'), { elapsedSec: 67, sample: true });
  ok(r.budget.level === 'tight' || r.budget.level === 'conflict', 'qian budget tight-ish', r.budget.level + ' fitLow=' + r.budget.fitLow + ' fitHigh=' + r.budget.fitHigh);
}
{
  // twenty minutes false when exceeded
  const r = E.generateReport(base, { elapsedSec: 1300 });
  ok(r.twentyPass === false, 'twentyPass false');
  ok(has(r.markdown, '超出'), 'markdown elapsed over');
}
// 6) tampered reports fail checkReport
{
  const r = E.generateReport(base, { elapsedSec: 100 });
  r.markdown += '\n本方案保证收益，回报率 300%。';
  ok(E.checkReport(r).some(e => e.includes('收益承诺')), 'checkReport catches promise');
  const r2 = E.generateReport(base, { elapsedSec: 100 });
  r2.agents = r2.agents.slice(0, 2);
  ok(E.checkReport(r2).some(e => e.includes('3 个智能体')), 'checkReport catches 2 agents');
}
// 7) id stable for same answers/name/date
{
  const d = new Date(2026, 11, 18, 10, 0, 0);
  const r1 = E.generateReport(base, { elapsedSec: 10, date: d });
  const r2 = E.generateReport(base, { elapsedSec: 999, date: d });
  ok(r1.id === r2.id, 'id stable');
  ok(/^DX-20261218-[0-9A-F]{4}$/.test(r1.id), 'id format', r1.id);
}
// 8) fmt helpers
ok(E.fmtTime(84) === '01:24' && E.fmtTime(61) === '01:01' && E.fmtTime(0) === '00:00', 'fmtTime');
ok(E.fmtMoney(36000) === '¥3.6 万' && E.fmtMoney(50000) === '¥5 万' && E.fmtRangeMoney(36000, 102400).includes('–'), 'fmtMoney');

console.log('RESULT pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
