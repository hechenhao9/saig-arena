import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('./engine.js');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (extra ? ' :: ' + extra : '')); }
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- 名册与数据 ---------- */
ok('20 位员工', E.EMPLOYEES.length === 20);
ok('ID 唯一', new Set(E.EMPLOYEES.map(e => e.id)).size === 20);
ok('化名唯一', new Set(E.EMPLOYEES.map(e => e.name)).size === 20);
ok('时薪在 22–32 元', E.EMPLOYEES.every(e => e.rate >= 22 && e.rate <= 32));
ok('每周上限 3 或 4 班', E.EMPLOYEES.every(e => e.maxShifts === 3 || e.maxShifts === 4));
ok('每人至少两种岗位技能', E.EMPLOYEES.every(e => e.roles.length >= 2 && e.roles.every(r => E.ROLE_LIST.includes(r))));
ok('每人 4 天可工作', E.EMPLOYEES.every(e => Object.keys(e.avail).length === 4));
ok('时段只在 1–3', E.EMPLOYEES.every(e => Object.values(e.avail).every(bs => bs.every(b => b >= 0 && b <= 2))));
ok('20 个班段岗位总数 63', E.REQUIRED === 63);
ok('可工作时段文字：E01', E.EMPLOYEES[0].availText === '周一、周三、周五、周日 09:00–15:00', E.EMPLOYEES[0].availText);
ok('可工作时段文字：E03', E.EMPLOYEES[2].availText === '周二、周三、周五、周日 09:00–12:00、15:00–18:00', E.EMPLOYEES[2].availText);
ok('没有真实联系方式字段', !/1[3-9]\d{9}|@|身份证|住址/.test(JSON.stringify(E.EMPLOYEES)));

/* ---------- 排班：30 个种子全部可行 ---------- */
let bad = 0, counts0 = null;
for (let seed = 1; seed <= 30; seed++) {
  const r = E.scheduleFor('2026-12-14', seed);
  const v = E.validateSchedule(r.schedule);
  if (r.flow !== 63 || r.schedule.length !== 63 || !v.ok) bad++;
  if (seed === 7) counts0 = v.counts.map(c => c.count);
}
ok('seed 1–30 全部 63/63 且校验通过', bad === 0, 'bad=' + bad);
const r7 = E.scheduleFor('2026-12-14', 7);
const v7 = E.validateSchedule(r7.schedule);
ok('seed 7 完整 63', r7.flow === 63 && r7.schedule.length === 63);
ok('21 个班段 × 3 岗位各 1 人', new Set(r7.schedule.map(a => a.day + '-' + a.block + '-' + a.role)).size === 63);
ok('同班段 3 个岗位为不同员工', (() => {
  for (let d = 1; d <= 7; d++) for (let b = 0; b < 3; b++) {
    const ids = r7.schedule.filter(a => a.day === d && a.block === b).map(a => a.empId);
    if (new Set(ids).size !== 3) return false;
  }
  return true;
})());
ok('每班都在本人可用时段', r7.schedule.every(a => (E.emp(a.empId).avail[a.day] || []).includes(a.block)));
ok('每班都匹配岗位技能', r7.schedule.every(a => E.emp(a.empId).roles.includes(a.role)));
ok('每人每天最多一班', (() => {
  const m = {};
  for (const a of r7.schedule) { const k = a.empId + '-' + a.day; m[k] = (m[k] || 0) + 1; if (m[k] > 1) return false; }
  return true;
})());
ok('每人不超过周上限', E.EMPLOYEES.every(e => r7.schedule.filter(a => a.empId === e.id).length <= e.maxShifts));
ok('平衡后每人 3–4 班', v7.counts.every(c => c.count >= 3 && c.count <= 4), JSON.stringify(counts0));
ok('全员都排到班', v7.counts.every(c => c.count > 0));
/* 回归：修前 seed 11/58/61… 会有人只有 2 班（balance 只能一步转移，补不上下界）。现改为增广链补齐，1–300 全过。 */
(() => {
  let bad = [], badV = [];
  for (let seed = 1; seed <= 300; seed++) {
    const r = E.scheduleFor('2026-12-14', seed);
    const v = E.validateSchedule(r.schedule);
    const vals = E.EMPLOYEES.map(e => r.schedule.filter(a => a.empId === e.id).length);
    if (!v.ok || Math.min(...vals) < 3 || Math.max(...vals) > 4) { bad.push(seed); badV.push(Math.min(...vals) + '/' + Math.max(...vals)); }
  }
  ok('seed 1–300 全部校验通过且每人 3–4 班（增广链补齐下界）', bad.length === 0, 'bad=' + bad.slice(0, 6).join(',') + ' ' + badV.slice(0, 6).join(','));
})();
ok('不同种子产生不同排班', JSON.stringify(E.scheduleFor('2026-12-14', 7).schedule) !== JSON.stringify(E.scheduleFor('2026-12-14', 8).schedule));
ok('同种子结果确定', JSON.stringify(E.scheduleFor('2026-12-14', 7).schedule) === JSON.stringify(E.scheduleFor('2026-12-14', 7).schedule));

/* 校验器能抓错 */
{
  const bad1 = r7.schedule.map(a => ({ ...a }));
  const target0 = r7.schedule[0];
  const wrongEmp = E.EMPLOYEES.find(e => !(e.avail[target0.day] || []).includes(target0.block) || !e.roles.includes(target0.role));
  bad1[0] = { ...target0, empId: wrongEmp.id };
  ok('校验器抓越界/技能（任一）', !E.validateSchedule(bad1).ok, 'wrongEmp=' + wrongEmp.id);
  const bad2 = r7.schedule.slice(1);
  const v = E.validateSchedule(bad2);
  ok('校验器抓缺口', !v.ok && v.gaps.length === 1, JSON.stringify(v.gaps));
  const bad3 = r7.schedule.concat([{ ...r7.schedule[0] }]);
  ok('校验器抓重复岗位', !E.validateSchedule(bad3).ok);
}

/* ---------- 日期 ---------- */
ok('weekStartOf 2026-12-18 → 12-14', E.weekStartOf('2026-12-18') === '2026-12-14');
ok('weekStartOf 2026-12-14 → 12-14', E.weekStartOf('2026-12-14') === '2026-12-14');
ok('weekStartOf 2026-12-20 → 12-14', E.weekStartOf('2026-12-20') === '2026-12-14');
ok('addDays 跨月', E.addDays('2026-12-28', 7) === '2027-01-04');
ok('weekDates 7 天', E.weekDates('2026-12-14').join(',') === '2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19,2026-12-20');
ok('isoWeekday 周五=5 周日=7', E.isoWeekday('2026-12-18') === 5 && E.isoWeekday('2026-12-20') === 7);
ok('weekRangeText', E.weekRangeText('2026-12-14') === '12月14日 – 12月20日');
ok('monthDay', E.monthDay('2026-12-18') === '12月18日');
ok('validISO 闰日/坏值', E.validISO('2024-02-29') && !E.validISO('2026-02-29') && !E.validISO('2026-13-01'));
ok('timeToMin', E.timeToMin('09:00') === 540 && E.timeToMin('18:00') === 1080 && isNaN(E.timeToMin('25:00')));
ok('minToHM', E.minToHM(540) === '09:00' && E.minToHM(1080) === '18:00');

/* ---------- 计费 ---------- */
ok('180 分钟 × 26 元 = ¥78.00', E.payCents(180, 26) === 7800);
ok('183 分钟 × 26 元 = ¥79.30', E.payCents(183, 26) === 7930);
ok('1 分钟 × 26 元 = ¥0.43（四舍五入到分）', E.payCents(1, 26) === 43);
ok('0 分钟 = ¥0.00', E.payCents(0, 26) === 0 && E.payCents(-3, 26) === 0);
ok('185 分钟 × 25.5 元 = 7863 分', E.payCents(185, 25.5) === 7863, String(E.payCents(185, 25.5)));
ok('fmtMoney', E.fmtMoney(7800) === '¥78.00' && E.fmtMoney(503863) === '¥5,038.63' && E.fmtMoney(43) === '¥0.43');
ok('fmtDuration', E.fmtDuration(180) === '3 小时' && E.fmtDuration(185) === '3 小时 5 分钟' && E.fmtDuration(45) === '45 分钟');
ok('billMinutesFromMs：2 秒 → 1 分钟', E.billMinutesFromMs(0, 2000) === 1);
ok('billMinutesFromMs：60 秒 → 1 分钟', E.billMinutesFromMs(0, 60000) === 1);
ok('billMinutesFromMs：60.001 秒 → 2 分钟', E.billMinutesFromMs(0, 60001) === 2);
ok('billMinutesFromMs：90 分钟 → 90', E.billMinutesFromMs(0, 90 * 60000) === 90);
ok('elapsedClock', E.elapsedClock(3661000) === '01:01:01');

/* ---------- 种子考勤与结算 ---------- */
const st = E.makeInitialState('2026-12-18');
const ws = st.weekStart, last = E.addDays(ws, -7);
ok('初始 state：本周/上周排班', st.schedules[ws].length === 63 && st.schedules[last].length === 63);
ok('初始 state：上周 63 条考勤', st.records.length === 63 && st.records.every(r => r.date >= last && r.date <= E.addDays(last, 6)));
ok('初始 state：本周无考勤', st.records.every(r => r.date < ws));
ok('初始 state：54 条培训记录', st.trainings.length === 54);
const sumL = E.settle(last, st.records, st.schedules[last], st.trainings);
ok('上周结算：63 条 · 计划 11340 分钟', sumL.totals.records === 63 && sumL.totals.plannedMinutes === 11340);
ok('上周结算：实际 11322 分钟', sumL.totals.minutes === 11322, String(sumL.totals.minutes));
ok('上周结算：总额 = 逐条 payCents 之和', sumL.totals.cents === st.records.reduce((a, r) => a + E.payCents(r.minutes, E.emp(r.empId).rate), 0) && sumL.totals.cents === 507493, String(sumL.totals.cents));
ok('上周结算：20 人有效', sumL.totals.people === 20, String(sumL.totals.people));
ok('上周结算：培训 840 分钟（不计薪）', sumL.totals.trainingMinutes === 840, String(sumL.totals.trainingMinutes));
ok('结算表 20 行', sumL.rows.length === 20);
ok('员工行金额相加 = 总额', sumL.rows.reduce((a, r) => a + r.cents, 0) === sumL.totals.cents);
ok('有迟到/早退/超班标记', sumL.rows.some(r => r.late > 0) && sumL.rows.some(r => r.early > 0) && sumL.rows.some(r => r.extra > 0));
ok('本周结算为空', E.settle(ws, st.records, st.schedules[ws], st.trainings).totals.records === 0);
ok('makeInitialState 两次一致', JSON.stringify(E.makeInitialState('2026-12-18')) === JSON.stringify(st));

/* 手动记录 + 标记 */
{
  const e = E.emp('E01');
  const sh = st.schedules[ws].find(a => a.empId === 'E01');
  if (sh) {
    const d = E.addDays(ws, sh.day - 1);
    const blk = E.BLOCKS[sh.block];
    const sMin = E.timeToMin(blk.start) + 5, eMin = E.timeToMin(blk.end) - 3;
    const rec = { empId: 'E01', date: d, start: E.minToHM(sMin), end: E.minToHM(eMin), minutes: eMin - sMin, role: sh.role };
    const f = E.recFlags(rec, st.schedules[ws]);
    ok('recFlags：迟到 5 早退 3', f.scheduled && f.lateMin === 5 && f.earlyMin === 3 && f.extraMin === 0);
    const freeDay = [1, 2, 3, 4, 5, 6, 7].find(d => !st.schedules[ws].some(a => a.empId === 'E01' && a.day === d));
    const rec2 = { empId: 'E01', date: E.addDays(ws, freeDay - 1), start: '09:00', end: '10:00', minutes: 60 };
    ok('recFlags：非排班日', E.recFlags(rec2, st.schedules[ws]).off === true, 'freeDay=' + freeDay);
  } else { ok('recFlags：E01 需有班（E01 排班异常）', false); }
}

/* ---------- 培训进度 ---------- */
{
  const c1 = E.courseStats(st.trainings, 'E01');
  ok('E01 培训 90 分钟 3 门完成', c1.total === 90 && c1.rows.every(r => r.done));
  const c2 = E.courseStats(st.trainings, 'E02');
  ok('E02 培训 60 分钟 只完成安全', c2.total === 60 && c2.rows[0].done && !c2.rows[1].done && c2.rows[1].pct === 50);
  const c0 = E.courseStats([], 'E01');
  ok('无培训记录为 0', c0.total === 0 && c0.rows.every(r => !r.done));
}

/* ---------- CSV ---------- */
{
  const csv = E.scheduleCsv(ws, st.schedules[ws]);
  ok('排班 CSV：BOM + 表头 + 63 行', csv.startsWith('\ufeff日期,星期,时段,岗位,员工编号,姓名') && csv.split('\r\n').length === 64);
  const csv2 = E.settleCsv(sumL);
  ok('结算 CSV：表头 + 20 行 + 合计', csv2.split('\r\n').length === 22 && csv2.includes('合计'));
}

/* ---------- 语音解析 ---------- */
{
  const cases = [
    ['开始上岗', { type: 'clock-start' }], ['下班', { type: 'clock-stop' }], ['结束上岗', { type: 'clock-stop' }],
    ['打开上岗计时', { type: 'view', view: 'clock' }], ['打开排班', { type: 'view', view: 'schedule' }],
    ['看结算', { type: 'view', view: 'settle' }], ['去培训', { type: 'view', view: 'training' }],
    ['打开伙伴名册', { type: 'view', view: 'people' }], ['帮助', { type: 'view', view: 'help' }],
    ['重排', { type: 'reroll' }], ['大字', { type: 'font', dir: 1 }], ['标准字', { type: 'font', dir: 0 }],
    ['朗读排班', { type: 'read' }], ['关闭', { type: 'close' }], ['你好', { type: 'unknown' }], ['', { type: 'none' }]
  ];
  let good = 0;
  for (const [text, want] of cases) {
    const got = E.parseCommand(text);
    if (eq(got, want)) good++;
    else console.log('  parseCommand mismatch:', text, JSON.stringify(got), 'want', JSON.stringify(want));
  }
  ok('parseCommand 15 条', good === cases.length, good + '/' + cases.length);
}
ok('nextFont 循环', E.nextFont('std', 1) === 'lg' && E.nextFont('lg', 1) === 'xl' && E.nextFont('xl', 1) === 'xl' && E.nextFont('lg', -1) === 'std' && E.nextFont('xl', 0) === 'std');

console.log('\nRESULT pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
