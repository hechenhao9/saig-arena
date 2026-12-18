// #34 DIY 三测 + 五亮点实测：无头 Edge + CDP，file:// 离线运行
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
const page = await launch({ width: 1440, height: 900, port: 9394 });
try {
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
  await page.goto(URL_START, 1200);
  const click = async (sel) => { await page.eval(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(160); };
  const text = async (sel) => await page.eval(`(document.querySelector(${JSON.stringify(sel)})||{}).textContent||''`);
  const errs = async () => await page.eval('JSON.stringify(window.__errs)');
  const setVal = async (id, v) => { await page.eval(`(()=>{var el=document.getElementById(${JSON.stringify(id)});el.value=${JSON.stringify(v)};el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()`); };

  /* ===== 三测 1：改单位名 + 主色，即时预览，刷新后还在 ===== */
  await click('#nav [data-go="diy"]');
  ok('T1a DIY 页打开，标题可见', (await text('#h-diy')).length > 0);
  const unit0 = await page.eval('document.getElementById("diyUnit").value');
  let t1 = Date.now();
  await setVal('diyUnit', '晨光助残服务中心');
  await setVal('diyPrimary', '#3a4f9a');
  await sleep(120);
  t1 = Date.now() - t1;
  const live = await page.eval('JSON.stringify({foot:document.getElementById("footUnit").textContent, teal:getComputedStyle(document.documentElement).getPropertyValue("--teal").trim(), brand:document.getElementById("diyBrand").value})');
  ok('T1b 输入即时预览：页脚单位与主色已变', JSON.parse(live).foot.includes('晨光助残服务中心') && JSON.parse(live).teal === '#3a4f9a', live);
  await page.goto(URL_KEEP, 1000);
  const kept = await page.eval('JSON.stringify({foot:document.getElementById("footUnit").textContent, teal:getComputedStyle(document.documentElement).getPropertyValue("--teal").trim(), unit:JSON.parse(localStorage.getItem("saig34.state.v1")).settings.unit})');
  ok('T1c 刷新后仍在（单位名 + 主色）', JSON.parse(kept).foot.includes('晨光助残服务中心') && JSON.parse(kept).teal === '#3a4f9a' && JSON.parse(kept).unit === '晨光助残服务中心', kept);
  ok('T1d 三测 1 耗时 < 3000ms', t1 < 3000, t1 + 'ms');
  rows[rows.length - 4] && (rows[rows.length - 4].ms = t1);

  /* ===== 三测 2：导入自己的名册 CSV，页面跟着变 ===== */
  await click('#nav [data-go="diy"]');
  const csv = '编号,姓名,时薪,每周最多班次,可工作时段,岗位技能\nX01,阿岚,28,4,周一上午;周二上午;周三上午;周四上午,点单接待\nX02,小禾,26,4,周一上午;周二上午;周三上午;周四上午,机器人操作\nX03,老周,25,4,周一上午;周二上午;周三上午;周四上午,吧台补货\nX04,阿青,27,4,周二上午;周三上午;周四上午;周五上午,点单接待\nX05,大川,28,4,周二上午;周三上午;周四上午;周五上午,机器人操作\nX06,小满,24,4,周二上午;周三上午;周四上午;周五上午,吧台补货';
  let t2 = Date.now();
  await page.eval(`(()=>{const dt=new DataTransfer();dt.items.add(new File([${JSON.stringify(csv)}],'roster.csv',{type:'text/csv'}));const i=document.getElementById('diyCsvFile');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(300);
  await click('#btnDiyImport');
  await sleep(350);
  t2 = Date.now() - t2;
  const afterCsv = await page.eval('JSON.stringify({n:window.SAIG34.engine.EMPLOYEES.length, names:window.SAIG34.engine.EMPLOYEES.map(e=>e.name), people:document.querySelectorAll("#peopleGrid .person").length, sum:document.getElementById("diyStaffSummary").textContent, sched:JSON.parse(localStorage.getItem("saig34.state.v1")).schedules["2026-12-14"].length})');
  const ac = JSON.parse(afterCsv);
  ok('T2 导入 6 人名册：名册/伙伴/排班跟着变', ac.n === 6 && ac.people === 6 && ac.sum.includes('6') && ac.sched > 0 && ac.names[0] === '阿岚', afterCsv);
  ok('T2b 三测 2 耗时 < 3000ms', t2 < 3000, t2 + 'ms');
  rows[rows.length - 2] && (rows[rows.length - 2].ms = t2);

  /* ===== 错表校验：报第几行哪个字段，且原数据不动 ===== */
  const badCsv = '编号,姓名,时薪,每周最多班次,可工作时段,岗位技能\nY01,阿海,9,4,周一上午,点单接待\nY02,阿海,28,4,周八上午,神秘岗位\nY01,小北,28,4,周一上午,点单接待';
  await page.eval(`(()=>{const dt=new DataTransfer();dt.items.add(new File([${JSON.stringify(badCsv)}],'bad.csv',{type:'text/csv'}));const i=document.getElementById('diyCsvFile');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(300);
  await click('#btnDiyImport');
  await sleep(200);
  const errTxt = await page.eval('document.getElementById("diyCsvErr").textContent');
  const still6 = await page.eval('window.SAIG34.engine.EMPLOYEES.length');
  ok('T2c 错表报出行号与字段', /第\s*2\s*行/.test(errTxt) && errTxt.includes('时薪') && /第\s*3\s*行/.test(errTxt) && /第\s*4\s*行/.test(errTxt), errTxt.slice(0, 160));
  ok('T2d 导入失败不覆盖原名册（仍 6 人）', still6 === 6, still6);

  /* ===== 恢复演示名册，再测一键整包 ===== */
  await click('#btnDiyRestoreStaff');
  await sleep(300);
  ok('T2e 恢复演示名册 20 人', (await page.eval('window.SAIG34.engine.EMPLOYEES.length')) === 20);
  await page.eval('window.__dl=0;const _ou=URL.createObjectURL;URL.createObjectURL=function(b){window.__dl++;return _ou.call(URL,b);};');
  await click('#nav [data-go="schedule"]');
  const t3 = Date.now();
  await page.eval('document.getElementById("btnOneClick").click();document.getElementById("btnOneClick").click();');
  await page.waitFor('window.__lastFileName && window.__lastFileName.indexOf("上岗台整包-")===0', 4000);
  const t3ms = Date.now() - t3;
  const fn = await page.eval('window.__lastFileName');
  const packText = await page.eval('window.__lastBlob ? window.__lastBlob.text() : ""');
  ok('T3 一键整包：1 次点击出文件，3 秒内', t3ms < 3000 && /^上岗台整包-2026-12-14\.md$/.test(fn), fn + ' ' + t3ms + 'ms');
  ok('T3b 整包含名册/排班/结算/记录四段', packText.includes('名册') && packText.includes('本周排班') && packText.includes('上周结算') && packText.includes('最近') , packText.slice(0, 80));
  ok('T3c 连点两次只生成 1 次', (await page.eval('window.__dl')) === 1, await page.eval('window.__dl'));
  ok('T3d 整包大小 > 3000 字节', packText.length > 3000, packText.length);
  rows[rows.length - 4] && (rows[rows.length - 4].ms = t3ms);

  /* ===== 五亮点证据 ===== */
  const d1 = await text('#discoverText');
  await click('#btnDiscoverNext'); const d2 = await text('#discoverText');
  await click('#btnDiscoverNext'); const d3 = await text('#discoverText');
  await click('#btnDiscoverNext'); const d4 = await text('#discoverText');
  await click('#btnDiscoverNext'); const d5 = await text('#discoverText');
  ok('H-a 今天的新发现轮换 ≥5 条且各不相同', new Set([d1, d2, d3, d4, d5]).size >= 5);
  await page.goto(URL_KEEP, 1000);
  ok('H-b 新发现进度刷新后记住', (await page.eval('localStorage.getItem("saig34.discover.v1")')) === '4', await page.eval('localStorage.getItem("saig34.discover.v1")'));

  await page.eval('document.body.focus();document.dispatchEvent(new KeyboardEvent("keydown",{key:"?",bubbles:true}))');
  await sleep(150);
  ok('H-c 按 ? 打开快捷键地图', (await page.eval('!document.getElementById("keyMask").hasAttribute("hidden")')));
  ok('H-d 地图列出 ≥10 条快捷键', (await page.eval('document.querySelectorAll("#keyMask .key-list li").length')) >= 10);
  await page.eval('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
  await sleep(150);
  ok('H-e Esc 关闭地图', (await page.eval('document.getElementById("keyMask").hasAttribute("hidden")')));
  await page.eval('document.dispatchEvent(new KeyboardEvent("keydown",{key:"7",bubbles:true}))');
  await sleep(200);
  ok('H-f 单键 7 直达设置页', (await page.eval('window.SAIG34.state().view')) === 'diy', await page.eval('window.SAIG34.state().view'));
  await page.eval('document.dispatchEvent(new KeyboardEvent("keydown",{key:"1",bubbles:true}))');
  await sleep(150);
  ok('H-g 单键 1 回到排班页', (await page.eval('window.SAIG34.state().view')) === 'schedule');

  const usage = await text('#usageLine');
  ok('H-h 使用足迹显示天数与操作次数', /已使用 \d+ 天/.test(usage) && /本机操作 \d+ 次/.test(usage), usage);

  /* 容差参数 */
  await click('#nav [data-go="diy"]');
  await setVal('diyGrace', '10');
  await click('#btnDiySave');
  await sleep(200);
  const g = await page.eval('JSON.parse(localStorage.getItem("saig34.state.v1")).settings.grace');
  ok('H-i 容差改为 10 分钟并保存', g === 10, g);

  /* 清空数据：错 PIN 不动，对 PIN 清空 */
  await setVal('diyPinConfirm', '0000');
  await click('#btnDiyClear');
  await sleep(200);
  ok('H-j 错 PIN 不清空', (await page.eval('JSON.parse(localStorage.getItem("saig34.state.v1")).settings.grace')) === 10);
  await setVal('diyPinConfirm', '3400');
  await click('#btnDiyClear');
  await sleep(300);
  const cleared = await page.eval('JSON.stringify({staff:window.SAIG34.engine.EMPLOYEES.length, grace:JSON.parse(localStorage.getItem("saig34.state.v1")).settings.grace, foot:document.getElementById("footUnit").textContent})');
  const cl = JSON.parse(cleared);
  ok('H-k 正确 PIN 清空并恢复默认', cl.staff === 20 && cl.grace === 0 && cl.foot.includes('数命 SPU 社区'), cleared);

  ok('Z1 全程无 JS 错误', (await errs()) === '[]', await errs());
} catch (e) {
  fail++; rows.push({ name: 'EXCEPTION', ok: false, extra: e.message }); console.log('EXCEPTION ' + e.message);
} finally { await page.close(); }

const ms = Date.now() - t0;
writeFileSync('scripts/diy-result.json', JSON.stringify({ pass, fail, ms, rows }, null, 2));
console.log(`RESULT pass=${pass} fail=${fail} ms=${ms}`);
if (fail) process.exit(1);
