// #34 端到端验收：无头 Edge + CDP，file:// 离线运行
import { launch, sleep } from './cdp.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';

const base = pathToFileURL(resolve('index.html')).href;
const URL_START = base + '?date=2026-12-18&reset=1';
const URL_KEEP = base + '?date=2026-12-18';
const ERRCATCH = `window.__errs=[];window.addEventListener('error',e=>window.__errs.push('ERR '+e.message));window.addEventListener('unhandledrejection',e=>window.__errs.push('REJ '+e.reason));const oe=console.error;console.error=function(){window.__errs.push('CON '+Array.from(arguments).join(' '));oe.apply(console,arguments);};`;

let pass = 0, fail = 0; const rows = []; const t0 = Date.now();
function ok(name, cond, extra) {
  if (cond) { pass++; rows.push({ name, ok: true }); }
  else { fail++; rows.push({ name, ok: false, extra: extra == null ? '' : String(extra) }); console.log('FAIL ' + name + (extra != null ? ' :: ' + extra : '')); }
}
const page = await launch({ width: 1440, height: 900, port: 9393 });
const shot = async () => {};
try {
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
  await page.goto(URL_START, 1200);
  const st = async () => JSON.parse(await page.eval('JSON.stringify(window.SAIG34.state())'));
  const click = async (sel) => { await page.eval(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(160); };
  const nav = async (v) => { await click(`#nav [data-go="${v}"]`); await sleep(120); };
  const setVal = async (id, v) => { await page.eval(`(()=>{var el=document.getElementById(${JSON.stringify(id)});el.value=${JSON.stringify(v)};el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()`); };
  const errs = async () => await page.eval('JSON.stringify(window.__errs)');
  const text = async (sel) => await page.eval(`(document.querySelector(${JSON.stringify(sel)})||{}).textContent||''`);
  const count = async (sel) => await page.eval(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  const stored = async () => JSON.parse(await page.eval("localStorage.getItem('saig34.state.v1')||'null'"));

  /* A 首屏与语义 */
  ok('A1 标题', (await page.eval('document.title')).includes('同频'));
  let s = await st();
  ok('A2 初始状态 63 且有效', s.scheduleLen === 63 && s.valid === true && s.records === 63 && s.trainings === 54);
  ok('A3 统计条 63/63·0·20·21', JSON.stringify(JSON.parse(await page.eval('JSON.stringify(Array.from(document.querySelectorAll("#statStrip .stat b")).map(x=>x.textContent))'))) === JSON.stringify(['63 / 63', '0', '20', '21']));
  ok('A4 表格 3 行 × 21 格 × 63 岗位', (await count('#scheduleBody tbody tr')) === 3 && (await count('#scheduleBody td.cell')) === 21 && (await count('#scheduleBody .asg')) === 63);
  ok('A5 导航当前页 schedule', (await page.eval('document.querySelector("#nav [aria-current]").getAttribute("data-go")')) === 'schedule');
  ok('A6 首屏无 JS 错误', (await errs()) === '[]', await errs());
  ok('A7 页脚含虚构声明', (await text('.site-foot')).includes('虚构演示'));
  ok('A8 跳转链接 #main', await page.eval(`!!document.querySelector('.skip[href="#main"]') && !!document.getElementById("main")`));
  ok('A9 srStatus role=status aria-live', await page.eval('(()=>{var e=document.getElementById("srStatus");return e&&e.getAttribute("role")==="status"&&e.getAttribute("aria-live")==="polite";})()'));
  const unlabeled = await page.eval(`JSON.stringify(Array.from(document.querySelectorAll('select,input,textarea')).filter(el=>{
    if(el.type==='hidden') return false;
    if(el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')) return false;
    if(el.id && document.querySelector('label[for="'+el.id+'"]')) return false;
    if(el.closest('label')) return false;
    return true;
  }).map(el=>el.id||el.tagName))`);
  ok('A10 表单控件都有可访问名称', unlabeled === '[]', unlabeled);
  ok('A11 表格 caption 与 th scope', (await page.eval('!!document.querySelector("#scheduleBody table caption.sr-only") && document.querySelectorAll("#scheduleBody th[scope]").length>=8')) === true);

  /* B 排班约束与工具 */
  const violated = await page.eval(`(()=>{var E=window.SAIG34.engine,st=JSON.parse(localStorage.getItem('saig34.state.v1'));var sch=st.schedules[st.weekStart];var bad=0,seen={};
    sch.forEach(function(a){var e=E.emp(a.empId);if(!e)bad++;if(!(e.avail[a.day]||[]).includes(a.block))bad++;if(!e.roles.includes(a.role))bad++;var k=a.day+'-'+a.empId;if(seen[k])bad++;seen[k]=1;});
    var c={};sch.forEach(function(a){c[a.empId]=(c[a.empId]||0)+1;});Object.keys(c).forEach(function(id){if(c[id]>E.emp(id).maxShifts)bad++;});
    return bad;})()`).catch(() => -1);
  ok('B1 逐条校验 0 违规（时段/技能/一天一班/上限）', violated === 0, violated);
  ok('B2 覆盖每人 3–4 班', await page.eval(`(()=>{var E=window.SAIG34.engine,st=JSON.parse(localStorage.getItem('saig34.state.v1'));var c={};st.schedules[st.weekStart].forEach(a=>c[a.empId]=(c[a.empId]||0)+1);var v=Object.values(c);return v.length===20&&v.every(n=>n>=3&&n<=4);})()`));
  await click('[data-schedview="partner"]');
  ok('B3 按伙伴 20 卡', (await count('#scheduleBody .pcard')) === 20);
  ok('B4 按伙伴切换 aria-pressed', await page.eval('document.querySelector(\'[data-schedview="partner"]\').getAttribute("aria-pressed")==="true"'));
  ok('B5 每人显示「时段、技能与周上限都满足」', (await count('#scheduleBody .ok-line')) === 20);
  await click('[data-schedview="slot"]');
  const firstBefore = await page.eval('JSON.stringify(JSON.parse(localStorage.getItem("saig34.state.v1")).schedules[JSON.parse(localStorage.getItem("saig34.state.v1")).weekStart].slice(0,5))');
  await click('#btnReroll'); await sleep(250);
  const firstAfter = await page.eval('JSON.stringify(JSON.parse(localStorage.getItem("saig34.state.v1")).schedules[JSON.parse(localStorage.getItem("saig34.state.v1")).weekStart].slice(0,5))');
  s = await st();
  ok('B6 换一版后仍 63/63 且有效', s.valid === true && s.scheduleLen === 63);
  ok('B7 换一版排法确实改变', firstBefore !== firstAfter);
  ok('B8 换一版后统计条仍 63/63', (await page.eval('document.querySelector("#statStrip .stat b").textContent')) === '63 / 63');
  await click('#btnSchCsv'); await sleep(250);
  const csvName = await page.eval('window.__lastFileName');
  const csvText = await page.eval('window.__lastBlob ? window.__lastBlob.text() : ""');
  ok('B9 导出排班 CSV 文件名/64 行', csvName === '排班表-2026-12-14.csv' && csvText.split('\n').length === 64, csvName + ' / ' + (csvText || '').split('\n').length);
  ok('B10 CSV 含 63 条 + 表头', csvText.includes('员工编号') && csvText.split('\n').filter(l => /2026-12-1[4-9]|2026-12-20/.test(l)).length === 63);

  /* C 上岗计时（含持久化） */
  await nav('clock');
  ok('C1 计时页视图与今日 9 岗位', (await st()).view === 'clock' && (await count('#todayRoster .roster-row')) === 9);
  ok('C2 开始按钮可用/结束禁用', (await page.eval('document.getElementById("btnClockStart").disabled')) === false && (await page.eval('document.getElementById("btnClockStop").disabled')) === true);
  const empId = await page.eval('document.getElementById("clockEmp").value');
  await click('#btnClockStart');
  s = await st();
  ok('C3 开始上岗写入 activeWork', s.activeWork && s.activeWork.empId === empId && s.activeWork.date === '2026-12-18', JSON.stringify(s.activeWork));
  await sleep(1300);
  const timerText = await page.eval('document.getElementById("clockBig").textContent');
  ok('C4 计时器在走', /^00:00:0[1-9]$/.test(timerText), timerText);
  ok('C5 进行中时按钮互斥', (await page.eval('document.getElementById("btnClockStart").disabled')) === true && (await page.eval('document.getElementById("btnClockStop").disabled')) === false);
  await click('#btnClockStop');
  s = await st();
  ok('C6 结束上岗生成 1 条计时记录', s.activeWork === null && s.records === 64);
  const rec1 = await page.eval(`(()=>{var st=JSON.parse(localStorage.getItem('saig34.state.v1'));return JSON.stringify(st.records[st.records.length-1]);})()`);
  ok('C7 计时记录字段正确（分钟≥1，来源 clock）', JSON.parse(rec1).source === 'clock' && JSON.parse(rec1).minutes >= 1 && JSON.parse(rec1).role !== undefined, rec1);
  ok('C8 本周记录表出现 1 行', (await page.eval('document.querySelectorAll("#weekRecords tbody tr").length')) === 1);
  // 刷新后持久化
  await page.goto(URL_KEEP, 900);
  s = await st();
  ok('C9 刷新后记录仍在（64），视图回到默认排班', s.records === 64 && s.view === 'schedule');
  // 补录
  await page.eval('document.getElementById("manualBox").open=true');
  await setVal('mEmp', 'E01'); await setVal('mDate', '2026-12-18'); await setVal('mStart', '12:00'); await setVal('mEnd', '15:00'); await setVal('mRole', 'order'); await setVal('mNote', '补录测试');
  await page.eval('document.getElementById("manualForm").requestSubmit()'); await sleep(250);
  s = await st();
  ok('C10 补录 12:00–15:00 生成 180 分钟记录', s.records === 65 && (await page.eval('JSON.parse(localStorage.getItem("saig34.state.v1")).records.slice(-1)[0].minutes')) === 180);
  ok('C11 本周记录表 2 行', (await page.eval('document.querySelectorAll("#weekRecords tbody tr").length')) === 2);
  // 非法补录
  await setVal('mStart', '12:00'); await setVal('mEnd', '08:00');
  await page.eval('document.getElementById("manualForm").requestSubmit()'); await sleep(200);
  s = await st();
  ok('C12 结束早于开始被拒绝且不新增记录', s.records === 65 && (await text('#manualErr')).includes('结束时间要晚于开始时间'), await text('#manualErr'));
  // 补录表单无障碍错误提示
  ok('C13 错误信息 role=alert', await page.eval('document.getElementById("manualErr").getAttribute("role")==="alert"'));
  // C14 clock 页空态按钮状态
  ok('C14 计时页无 JS 错误', (await errs()) === '[]', await errs());

  /* D 培训打卡 */
  await nav('training');
  ok('D1 培训页 20 人下拉 + 3 课程卡', (await page.eval('document.getElementById("trainEmp").options.length')) === 20 && (await count('#courseGrid .course-card')) === 3);
  ok('D2 3 个进度条 role=progressbar', (await count('#courseGrid [role="progressbar"]')) === 3);
  ok('D3 已完成的 safety 按钮禁用', await page.eval('document.querySelector(\'[data-course="safety"]\').disabled === true'));
  await click('[data-course="service"]');
  s = await st();
  ok('D4 开始学习写入 activeTraining', s.activeTraining && s.activeTraining.courseId === 'service' && s.activeTraining.empId === 'E02');
  await sleep(1200);
  ok('D5 学习计时在走', (await text('#trainClock')).match(/^00:00:0[1-9]$/) !== null, await text('#trainClock'));
  await click('#btnTrainStop');
  s = await st();
  ok('D6 结束培训打卡新增 1 条（54→55）', s.activeTraining === null && s.trainings === 55);
  ok('D7 培训记录表有行', (await page.eval('document.querySelectorAll("#trainRecords tbody tr").length')) >= 1);
  ok('D8 培训不产生工资记录', s.records === 65);

  /* E 结算 */
  await nav('settle');
  ok('E1 结算默认上周，总额 ¥5,074.93', (await text('.pay-card.main strong')) === '¥5,074.93', await text('.pay-card.main strong'));
  ok('E2 汇总 20 行 + 明细 63 行', (await page.eval('document.querySelectorAll("#settleBody .panel table.data-table")[0].querySelectorAll("tbody tr").length')) === 20 && (await page.eval('document.querySelectorAll("#settleBody .panel table.data-table")[1].querySelectorAll("tbody tr").length')) === 63);
  ok('E3 有异常标记', (await count('#settleBody .flag')) > 0);
  ok('E4 公式说明含四舍五入与例子', (await text('.formula-box')).includes('四舍五入到分') && (await text('.formula-box')).includes('¥79.30'));
  await page.eval('window.__prints=0; window.print=function(){window.__prints++;};');
  await click('#btnSettlePrint');
  ok('E5 打印调用一次', (await page.eval('window.__prints')) === 1);
  await click('#btnSettleCsv'); await sleep(250);
  ok('E6 导出上周结算 CSV 22 行', (await page.eval('window.__lastFileName')) === '结算表-上周-2026-12-07.csv' && (await page.eval('window.__lastBlob ? window.__lastBlob.text() : ""')).split('\n').length === 22);
  // 切换本周
  await click('[data-settle="cur"]');
  s = await st();
  const curTotal = await text('.pay-card.main strong');
  ok('E7 本周有 2 条记录与金额', s.records === 65 && curTotal !== '¥0.00' && (await text('.settle-sub')).includes('2 条'), curTotal);
  ok('E8 本周明细 2 行', (await page.eval('document.querySelectorAll("#settleBody .panel table.data-table")[1].querySelectorAll("tbody tr").length')) === 2);
  await click('[data-settle="last"]');

  /* F 伙伴 */
  await nav('people');
  ok('F1 20 张伙伴卡', (await count('#peopleGrid .person')) === 20);
  ok('F2 页面含虚构声明', (await text('#view-people')).includes('虚构'));
  const phoneHit = await page.eval('/(?:1[3-9]\\d{9})/.test(document.body.textContent)');
  ok('F3 页面无手机号样式数字', phoneHit === false);

  /* G 使用记录 / 字号 / 朗读 */
  await nav('help');
  ok('G1 7 张说明卡', (await count('#view-help .guide-card')) === 7);
  ok('G2 使用记录已出现', (await page.eval('document.querySelectorAll("#helpLogs li").length')) >= 5);
  const logKinds = await page.eval('JSON.stringify(JSON.parse(localStorage.getItem("saig34.log.v1")||"[]").map(x=>x.kind))');
  ok('G3 日志含上岗/补录/培训/导出', /开始上岗|结束上岗/.test(logKinds) && /补录出勤/.test(logKinds) && /培训打卡/.test(logKinds) && /导出结算 CSV|导出排班 CSV/.test(logKinds), logKinds);
  const f0 = await page.eval('document.documentElement.getAttribute("data-font")');
  await click('#btnFontUp');
  ok('G4 A+ 变大到 lg', (await page.eval('document.documentElement.getAttribute("data-font")')) === 'lg' && (await text('#fontState')).includes('大字'));
  await click('#btnFontUp');
  await click('#btnFontUp');
  ok('G5 最大为 xl 不再变化', (await page.eval('document.documentElement.getAttribute("data-font")')) === 'xl');
  await click('#btnFontDown'); await click('#btnFontDown'); await click('#btnFontDown');
  ok('G6 回到 std', (await page.eval('document.documentElement.getAttribute("data-font")')) === (f0 === 'std' ? 'std' : f0));
  await click('#btnRead'); await sleep(250);
  ok('G7 朗读本页记录日志', (await page.eval('JSON.parse(localStorage.getItem("saig34.log.v1")||"[]").some(x=>x.kind==="朗读本页")')) === true);
  // 朗读不会抛错
  ok('G8 朗读后无 JS 错误', (await errs()) === '[]', await errs());

  /* H 语音对话框 */
  await click('#btnVoice'); await sleep(200);
  ok('H1 语音对话框打开且焦点在麦克风', (await page.eval('!document.getElementById("voiceMask").hasAttribute("hidden")')) && (await page.eval('document.activeElement.id')) === 'btnMic');
  ok('H2 对话框 role=dialog aria-modal', await page.eval('(()=>{var d=document.querySelector("#voiceMask .voice-dialog");return d&&d.getAttribute("role")==="dialog"&&d.getAttribute("aria-modal")==="true";})()'));
  // 打字指令：打开结算
  await setVal('voiceInput', '打开结算');
  await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(250);
  ok('H3 「打开结算」切到结算并关闭对话框', (await st()).view === 'settle' && (await page.eval('document.getElementById("voiceMask").hasAttribute("hidden")')));
  // 未识别
  await click('#btnVoice'); await sleep(150);
  await setVal('voiceInput', '帮我订机票');
  await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(200);
  ok('H4 未识别指令留在对话框并提示', (await page.eval('!document.getElementById("voiceMask").hasAttribute("hidden")')) && (await text('#voiceErr')).includes('没听懂'));
  // 字号指令
  await setVal('voiceInput', '大字');
  await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(250);
  ok('H5 「大字」生效并关闭', (await page.eval('document.documentElement.getAttribute("data-font")')) === 'lg' && (await page.eval('document.getElementById("voiceMask").hasAttribute("hidden")')));
  // 标准字号（点击两次 A−）
  await click('#btnFontDown');
  // 语音开始/结束上岗
  await click('#btnVoice'); await sleep(150); await setVal('voiceInput', '打开上岗计时');
  await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(200);
  ok('H6 「打开上岗计时」进入计时页', (await st()).view === 'clock');
  const activeBefore = (await st()).activeWork;
  if (!activeBefore) {
    await click('#btnVoice'); await sleep(150); await setVal('voiceInput', '开始上岗');
    await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(250);
  }
  s = await st();
  ok('H7 语音「开始上岗」写入 activeWork', s.activeWork && s.records === 65, JSON.stringify(s.activeWork));
  await sleep(1100);
  await click('#btnVoice'); await sleep(150); await setVal('voiceInput', '结束上岗');
  await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(250);
  s = await st();
  ok('H8 语音「结束上岗」生成记录（65→66）', s.activeWork === null && s.records === 66);
  // Esc 关闭与焦点归还（先聚焦，模拟真实点击）
  await page.eval('document.getElementById("btnVoice").focus(); document.getElementById("btnVoice").click()'); await sleep(200);
  await page.eval('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))'); await sleep(150);
  ok('H9 Esc 关闭对话框且焦点回到触发按钮', (await page.eval('document.getElementById("voiceMask").hasAttribute("hidden")')) && (await page.eval('document.activeElement.id')) === 'btnVoice');
  // 麦克风：实际识别不可用环境给中文提示，不报错
  await click('#btnVoice'); await sleep(150);
  await click('#btnMic'); await sleep(1600);
  const micErr = await text('#voiceErr');
  const micLive = await text('#voiceLive');
  ok('H10 点击麦克风给出状态或中文提示（无崩溃）', micErr.length > 0 || micLive.includes('听到') || micLive.includes('正在听'), micErr + ' | ' + micLive);
  await click('#btnVoiceClose'); await sleep(120);
  ok('H11 关闭按钮生效', await page.eval('document.getElementById("voiceMask").hasAttribute("hidden")'));
  // 空输入与超长输入
  await click('#btnVoice'); await sleep(150);
  await setVal('voiceInput', '');
  await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(150);
  ok('H12 空指令给出提示且不关闭', (await page.eval('!document.getElementById("voiceMask").hasAttribute("hidden")')) && (await text('#voiceErr')).includes('先说或写一条指令'));
  await setVal('voiceInput', '请'.repeat(400));
  await page.eval('document.getElementById("voiceForm").requestSubmit()'); await sleep(200);
  ok('H13 超长输入 400 字不崩溃并提示没听懂', (await page.eval('!document.getElementById("voiceMask").hasAttribute("hidden")')) && (await text('#voiceErr')).includes('没听懂'));
  await click('#btnVoiceClose'); await sleep(120);

  /* I 播报状态 */
  await nav('schedule'); await sleep(200);
  ok('I1 切页后 srStatus 有播报', (await text('#srStatus')).includes('已打开'));

  /* J 重置 */
  await nav('help');
  await click('#btnReset'); await sleep(300);
  s = await st();
  ok('J1 重置演示数据：63 条记录、0 日志、回到排班', s.records === 63 && s.logs === 0 && s.view === 'schedule' && s.font === 'std');
  ok('J2 重置后无 JS 错误', (await errs()) === '[]', await errs());
} catch (e) {
  fail++; rows.push({ name: 'E2E-EXCEPTION', ok: false, extra: e.message }); console.log('EXCEPTION ' + e.message);
  try { console.log('page errs:', await page.eval('JSON.stringify(window.__errs)')); } catch {}
} finally { await page.close(); }

/* 手机 390×844 */
const mp = await launch({ width: 390, height: 844, port: 9394 });
try {
  await mp.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
  await mp.goto(URL_START, 1100);
  const mst = async () => JSON.parse(await mp.eval('JSON.stringify(window.SAIG34.state())'));
  const mclick = async (sel) => { await mp.eval(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(200); };
  ok('K1 手机首屏无横向溢出', (await mp.eval('document.documentElement.scrollWidth')) <= 390, await mp.eval('document.documentElement.scrollWidth'));
  ok('K2 手机排班表在容器内可横向滚动', await mp.eval('(()=>{var w=document.querySelector("#scheduleBody .table-wrap");return w&&w.scrollWidth>w.clientWidth;})()'));
  for (const v of ['clock', 'training', 'settle', 'people', 'help']) {
    await mclick(`#nav [data-go="${v}"]`);
    const sw = await mp.eval('document.documentElement.scrollWidth');
    ok('K3 手机视图 ' + v + ' 无横向溢出', sw <= 390, sw);
  }
  await mclick('#nav [data-go="settle"]');
  ok('K4 手机可切换本周', (await (async () => { await mclick('[data-settle="cur"]'); return true; })()) && (await mst()).settleWeek === 'cur');
  await mclick('#btnVoice'); await sleep(200);
  const fit = await mp.eval('(()=>{var r=document.querySelector("#voiceMask .voice-dialog").getBoundingClientRect();return r.left>=0 && r.right<=390;})()');
  ok('K5 手机语音对话框不溢出', fit);
  await mclick('#btnVoiceClose');
  await mp.eval('document.documentElement.setAttribute("data-font","xl")');
  await sleep(100);
  ok('K6 手机大字号下无横向溢出', (await mp.eval('document.documentElement.scrollWidth')) <= 390, await mp.eval('document.documentElement.scrollWidth'));
  ok('K7 手机端无 JS 错误', (await mp.eval('JSON.stringify(window.__errs)')) === '[]');
  ok('K8 手机端语义标题存在', await mp.eval('!!document.querySelector("#h-schedule") && !!document.querySelector("#view-schedule table caption")'));
} catch (e) {
  fail++; rows.push({ name: 'MOBILE-EXCEPTION', ok: false, extra: e.message }); console.log('MOBILE EXCEPTION ' + e.message);
} finally { await mp.close(); }

const ms = Date.now() - t0;
const res = { pass, fail, ms, rows };
writeFileSync('scripts/e2e-result.json', JSON.stringify(res, null, 2));
console.log(`RESULT pass=${pass} fail=${fail} ms=${ms}`);
if (fail) process.exit(1);
