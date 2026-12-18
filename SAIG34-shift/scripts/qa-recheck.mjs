/* 独立验收复核（QA 侧，不引用 engine 的 validateSchedule）— Node 22+，无依赖。
 * 用法：node scripts/qa-recheck.mjs
 * 覆盖：排班硬约束（独立重算）、结算金额（独立重算）、CSV 行数、语令解析、HTML 无障碍静态审计、红线措辞、外链。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import E from '../src/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const tpl = fs.readFileSync(path.join(ROOT, 'src/index.template.html'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; } else { fail++; console.log('FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

/* ---------- 1. 排班：200 个种子独立重验 ---------- */
const WS = '2026-12-14';
const EMP = new Map(E.EMPLOYEES.map(e => [e.id, e]));
const requiredKeys = new Set();
for (let d = 1; d <= 7; d++) for (let b = 0; b < 3; b++) for (const r of E.ROLE_LIST) requiredKeys.add(`${d}|${b}|${r}`);

let seedsOk = 0, worst = 0, minCount = 99, maxCount = 0, firstErr = '';
for (let seed = 1; seed <= 1000; seed++) {
  let res;
  try { res = E.scheduleFor(WS, seed); } catch (err) { firstErr = 'seed ' + seed + ' threw ' + err.message; continue; }
  const sch = res && res.schedule;
  const errs = [];
  if (!Array.isArray(sch)) { errs.push('no schedule'); }
  else {
    if (sch.length !== 63) errs.push('len=' + sch.length);
    const seen = new Set(), perEmp = new Map(), perEmpDay = new Map();
    for (const a of sch) {
      const e = EMP.get(a.empId);
      if (!e) { errs.push('unknown emp ' + a.empId); continue; }
      const key = `${a.day}|${a.block}|${a.role}`;
      if (!requiredKeys.has(key)) errs.push('bad slot ' + key);
      if (seen.has(key)) errs.push('dup slot ' + key);
      seen.add(key);
      const blocks = (e.avail && e.avail[a.day]) || [];
      if (!blocks.includes(a.block)) errs.push(`${a.empId} not available day${a.day} block${a.block}`);
      if (!e.roles.includes(a.role)) errs.push(`${a.empId} lacks role ${a.role}`);
      perEmp.set(a.empId, (perEmp.get(a.empId) || 0) + 1);
      const dk = `${a.empId}|${a.day}`;
      perEmpDay.set(dk, (perEmpDay.get(dk) || 0) + 1);
      if ((perEmpDay.get(dk) || 0) > 1) errs.push(`${a.empId} double-booked day${a.day}`);
    }
    for (const k of requiredKeys) if (!seen.has(k)) errs.push('gap ' + k);
    for (const e of E.EMPLOYEES) {
      const c = perEmp.get(e.id) || 0;
      if (c > e.maxShifts) errs.push(`${e.id} over max ${c}>${e.maxShifts}`);
      if (c === 0) errs.push(`${e.id} has 0 shifts`);
      minCount = Math.min(minCount, c); maxCount = Math.max(maxCount, c);
    }
  }
  if (errs.length) { if (!firstErr) firstErr = 'seed ' + seed + ': ' + errs.slice(0, 3).join('; '); worst++; }
  else seedsOk++;
}
ok('Q1 排班 1000 seeds 全部满足硬约束（独立重算）', seedsOk === 1000, `ok=${seedsOk} bad=${worst} first=${firstErr}`);
ok('Q2 每人每周 3–4 班', minCount >= 3 && maxCount <= 4, `min=${minCount} max=${maxCount}`);

/* ---------- 2. 结算：独立重算 ---------- */
const st = E.makeInitialState('2026-12-18');
const lastWs = E.addDays(E.weekStartOf('2026-12-18'), -7);
const sum = E.settle(lastWs, st.records, st.schedules[lastWs] || [], st.trainings);
let manualCents = 0, manualMin = 0, manualRecN = 0;
for (const r of st.records) {
  const e = EMP.get(r.empId);
  if (!e) continue;
  manualMin += r.minutes;
  // 每一条独立按「分 = round(rate×100 × 分钟 / 60)」
  manualCents += Math.round(Math.round(e.rate * 100) * r.minutes / 60);
  manualRecN++;
}
ok('Q3 上周记录条数 63', manualRecN === 63, String(manualRecN));
ok('Q4 独立重算总分钟 = 11322', manualMin === 11322, String(manualMin));
ok('Q5 独立重算总金额 = ¥5,074.93', manualCents === 507493, String(manualCents));
ok('Q6 engine.settle 合计与独立重算一致', sum.totals.cents === manualCents && sum.totals.minutes === manualMin, `${sum.totals.cents}/${sum.totals.minutes}`);
let rowCents = 0, rowMin = 0, rowRec = 0;
for (const row of sum.rows) { rowCents += row.cents; rowMin += row.minutes; rowRec += row.records; }
ok('Q7 按人汇总逐行相加 = 总额', rowCents === sum.totals.cents && rowMin === sum.totals.minutes && rowRec === sum.totals.records, `${rowCents}/${rowMin}/${rowRec}`);
ok('Q8 培训分钟 840 且不计薪', sum.totals.trainingMinutes === 840 && sum.totals.cents === manualCents, String(sum.totals.trainingMinutes));
ok('Q9 计费样例 180×26=78.00', E.payCents(180, 26) === 7800);
ok('Q10 计费样例 183×26=79.30', E.payCents(183, 26) === 7930);
ok('Q11 计费样例 185×25.5=78.63', E.payCents(185, 25.5) === 7863);
ok('Q12 不足 1 分钟按 1 分钟', E.billMinutesFromMs(0, 1000) === 1 && E.billMinutesFromMs(0, 61000) === 2 && E.billMinutesFromMs(1000, 1000) === 0);
const scsv = E.settleCsv(sum).split('\r\n');
ok('Q13 结算 CSV = 表头 + 20 行 + 合计', scsv.length === 22 && scsv[0].includes('应结金额') && scsv[21].startsWith('合计') && scsv[21].includes('5074.93'), `lines=${scsv.length}`);
const schcsv = E.scheduleCsv(lastWs, st.schedules[lastWs] || []).split('\r\n');
ok('Q14 排班 CSV = 表头 + 63 行', schcsv.length === 64, `lines=${schcsv.length}`);

/* ---------- 3. 语音/文字指令 ---------- */
const cmdRows = [...tpl.matchAll(/<tr><td>([^<]+)<\/td><td>/g)].map(m => m[1]);
const cmdPhrases = cmdRows.flatMap(s => s.split('/').map(x => x.trim())).filter(Boolean);
let parsedBad = [];
for (const ph of cmdPhrases) {
  if (E.parseCommand(ph).type === 'unknown') parsedBad.push(ph);
}
ok('Q15 说明页列出的每条语音/文字指令都能被解析', cmdPhrases.length >= 10 && parsedBad.length === 0, `n=${cmdPhrases.length} bad=${parsedBad.join(',')}`);
ok('Q16 口语变体解析', E.parseCommand('去结算').view === 'settle' && E.parseCommand('打开上岗计时').view === 'clock' && E.parseCommand('开始上岗').type === 'clock-start' && E.parseCommand('结束上岗').type === 'clock-stop' && E.parseCommand('大字').type === 'font' && E.parseCommand('朗读本页').type === 'read' && E.parseCommand('换一版排班').type === 'reroll', JSON.stringify([E.parseCommand('去结算'), E.parseCommand('结束上岗')]));
ok('Q17 乱说不会误触发', E.parseCommand('今天天气不错').type === 'unknown' && E.parseCommand('').type === 'none');

/* ---------- 4. HTML 无障碍静态审计 ---------- */
ok('Q18 html lang=zh-CN 且有 viewport', /<html lang="zh-CN"/.test(html) && /<meta name="viewport"/.test(html));
ok('Q19 首个可聚焦元素是跳转主内容链接', /<body>\s*<a class="skip" href="#main">/.test(html) && /<main id="main" tabindex="-1">/.test(html));
ok('Q20 aria-live 状态区 + role=status', /id="srStatus"[^>]*role="status"[^>]*aria-live="polite"/.test(html));
const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
const unnamedButtons = buttons.filter(m => {
  if (/aria-label=|aria-labelledby=/.test(m[1])) return false;
  const txt = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, '');
  return !txt;
}).map(m => m[0].slice(0, 80));
ok('Q21 所有静态 button 都有可读名称', buttons.length >= 20 && unnamedButtons.length === 0, `${buttons.length} 个，缺名 ${unnamedButtons.length}: ${unnamedButtons.slice(0, 2).join(' | ')}`);
const inputs = [...html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)].filter(m => !/type="(hidden|submit|button)"/.test(m[2]));
const labeledIds = new Set([...html.matchAll(/<label\b[^>]*for="([^"]+)"/g)].map(m => m[1]));
const unlabeled = inputs.filter(m => { const id = (m[2].match(/\bid="([^"]+)"/) || [])[1]; return !(id && labeledIds.has(id)) && !/aria-label=/.test(m[2]); }).map(m => m[0].slice(0, 80));
ok('Q22 所有静态表单控件有 label/aria-label', inputs.length >= 5 && unlabeled.length === 0, unlabeled.join(' | '));
const ths = [...html.matchAll(/<th\b([^>]*)>/g)];
ok('Q23 表头 th 全部带 scope', ths.length >= 6 && ths.every(m => /scope=/.test(m[1])), `${ths.length} th`);
ok('Q24 每个 table 都有 caption', (html.match(/<table\b/g) || []).length === (html.match(/<caption\b/g) || []).length && (html.match(/<caption\b/g) || []).length >= 1, `${(html.match(/<table\b/g) || []).length} tables / ${(html.match(/<caption\b/g) || []).length} captions`);
const imgs = [...html.matchAll(/<img\b([^>]*)>/g)];
ok('Q25 无缺 alt 的 img（静态）', imgs.every(m => /alt=/.test(m[1])));
ok('Q26 标题层级从 h1 开始（每个视图一个 h1）', (html.match(/<h1\b/g) || []).length === 6);
ok('Q27 字号三档：A− / A+ 按钮带 aria-label', /id="btnFontDown"[^>]*aria-label="缩小字号"/.test(html) && /id="btnFontUp"[^>]*aria-label="放大字号"/.test(html));
ok('Q28 语音对话框 role=dialog aria-modal + labelledby', /role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="voiceTitle"/.test(html));
ok('Q29 朗读按钮与语音按钮存在', /id="btnRead"[^>]*>朗读本页</.test(html) && /id="btnVoice"[^>]*>语音指令</.test(html));
ok('Q30 键盘 focus 样式存在', /:focus-visible|:focus/.test(html));

/* ---------- 5. 红线措辞与外链 ---------- */
ok('Q31 含「残疾人同胞」', html.includes('残疾人同胞'));
ok('Q32 含「虚拟员工」', html.includes('虚拟员工'));
ok('Q33 不再出现「残障人士」', !html.includes('残障人士'));
ok('Q34 页脚保留虚构演示声明', /虚构演示/.test((html.match(/<footer[\s\S]*?<\/footer>/) || [''])[0]));
ok('Q35 无任何外部资源引用（http/https/protocol-relative）', !/(src|href)\s*=\s*["'](https?:)?\/\//i.test(html) && !/url\(\s*["']?https?:/i.test(html) && !/@import/i.test(html));
ok('Q36 不收集个人信息：无电话/身份证输入框', !/(type="tel")/i.test(html) && !/(身份证|手机号|银行卡)/.test(html));
ok('Q37 无 localStorage 之外的网络写入（fetch/XHR/WebSocket）', !/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/.test(html));
ok('Q38 字号三档 16/18/20px 生效（style 内置）', html.includes('html[data-font="lg"] { font-size: 18px; }') && html.includes('html[data-font="xl"] { font-size: 20px; }'));

/* ---------- 6. 直接复核产物 ---------- */
const idx = fs.statSync(path.join(ROOT, 'index.html'));
ok('Q39 index.html 在 100KB–300KB 之间', idx.size > 100000 && idx.size < 300000, String(idx.size));
const shotFiles = fs.readdirSync(path.join(ROOT, 'screenshots')).filter(f => f.endsWith('.png'));
ok('Q40 截图 12 张', shotFiles.length === 12, String(shotFiles.length));

console.log(`QA-RECHECK RESULT pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
