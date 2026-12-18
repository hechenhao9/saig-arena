/* 信封阅读器真机测试：把 src/envelope.js 生成的 .html 用 file:// 打开，
 * 验证 无需服务器/无需联网 就能启封、口令错/对口令、以及 .ics 的字段。 */
import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const E = require(resolve(ROOT, 'src/envelope.js'));
const C = require(resolve(ROOT, 'src/core.js'));
const TMP = resolve(ROOT, 'scripts/_tmp');
mkdirSync(TMP, { recursive: true });

let pass = 0, fail = 0;
function ck(name, cond, detail) {
  if (cond) { pass++; console.log('PASS', name, detail === undefined ? '' : ':: ' + String(detail).slice(0, 200)); }
  else { fail++; console.log('FAIL', name, '::', detail === undefined ? '' : String(detail).slice(0, 400)); }
}

const capsule = C.sampleCapsule('acheng');
const plainHtml = await E.build(capsule, {});
const encHtml = await E.build(capsule, { passphrase: 'xiao-yin-2036', hint: '小印的年份' });
writeFileSync(resolve(TMP, 'plain.html'), plainHtml);
writeFileSync(resolve(TMP, 'enc.html'), encHtml);

ck('E1 明文信封不含外部资源', !/(src|href)\s*=\s*["']https?:|@import|url\(\s*["']?https?:/i.test(plainHtml), plainHtml.length);
ck('E2 信封大小适合邮件/网盘（< 20KB）', Buffer.byteLength(plainHtml) < 20000, Buffer.byteLength(plainHtml));
ck('E3 口令信封里没有明文正文', !encHtml.includes('沙茶面') && !encHtml.includes('花生酱'), 'len=' + encHtml.length);

const page = await launch({ width: 1000, height: 900, port: 9388 });
const dialogs = [];
page.send('Page.enable').catch(() => {});
// 自动接受 confirm 并记下原文
const origOnMessage = page.proc; // no-op placeholder
await page.send('Page.setLifecycleEventsEnabled', { enabled: true }).catch(() => {});
function autoAcceptDialogs(p) {
  // cdp.mjs 没有暴露 listeners；直接轮询页面里的 confirm 结果无法做到，所以用 Page.handleJavaScriptDialog 需要事件。
  // 这里改用临时覆盖 window.confirm 的方式在导航前注入（见下）。
}
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.confirm=function(m){window.__lastConfirm=String(m);return true;};" });

/* ---- 明文信封 ---- */
await page.goto(pathToFileURL(resolve(TMP, 'plain.html')).href, 300);
const cov = await page.eval(`(function(){return {created:document.getElementById('envCreated').textContent,open:document.getElementById('envOpen').textContent,count:document.getElementById('envCount').textContent,plainHidden:document.getElementById('plainBox').hidden,letHidden:document.getElementById('letter').hidden,sample:!document.getElementById('sampleMark').hidden}})()`);
ck('E4 封面显示封存/启封日与倒计时', cov.created.includes('2026 年 12 月 18 日') && cov.open.includes('2036 年 12 月 18 日') && /距离启封还有 \d+ 天/.test(cov.count), JSON.stringify(cov));
ck('E5 明文信封显示启封按钮、信件隐藏', cov.plainHidden === false && cov.letHidden === true);
await page.eval(`document.getElementById('btnOpen').click()`); await sleep(250);
const after = await page.eval(`(function(){return {letHidden:document.getElementById('letter').hidden,covHidden:document.getElementById('cover').hidden,lines:Array.from(document.querySelectorAll('#envLines .ln')).map(e=>e.textContent),sig:document.getElementById('envSig').textContent,sal:document.getElementById('envSalute').textContent,confirm:window.__lastConfirm||''}})()`);
ck('E6 点击启封 → 先提示还没到日子（确认框）', /提前打开/.test(after.confirm), after.confirm);
ck('E7 启封后正文是原话且隐藏封面', after.letHidden === false && after.covHidden === true && after.lines.length === 4 && after.lines[1].includes('沙茶面') && after.sal.includes('给十年后的自己'), JSON.stringify(after.lines.slice(0, 2)));

/* ---- 口令信封：先错后对 ---- */
await page.goto(pathToFileURL(resolve(TMP, 'enc.html')).href, 300);
const encCov = await page.eval(`(function(){return {pwHidden:document.getElementById('pwBox').hidden,plainHidden:document.getElementById('plainBox').hidden,hint:document.getElementById('pwHint').textContent,hintHidden:document.getElementById('pwHint').hidden}})()`);
ck('E8 口令信封显示口令框与提示', encCov.pwHidden === false && encCov.plainHidden === true && encCov.hint.includes('小印的年份') && encCov.hintHidden === false, JSON.stringify(encCov));
await page.eval(`(function(){document.getElementById('pw').value='wrong-pass'; document.getElementById('btnUnlock').click();})()`);
await page.waitFor(`document.getElementById('pwErr').textContent.length > 0`, 6000);
ck('E9 错口令被拒，信件仍隐藏', await page.eval(`document.getElementById('letter').hidden === true && document.getElementById('pwErr').textContent.includes('口令不对')`));
await page.eval(`(function(){document.getElementById('pw').value='xiao-yin-2036'; document.getElementById('btnUnlock').click();})()`);
await page.waitFor(`document.getElementById('letter').hidden === false`, 6000);
const opened = await page.eval(`(function(){return {n:document.querySelectorAll('#envLines .ln').length,txt:document.getElementById('envLines').textContent,sig:document.getElementById('envSig').textContent}})()`);
ck('E10 对口令 → 解出原信', opened.n === 4 && opened.txt.includes('先平安，再开心') && opened.sig.includes('阿澄'), opened.sig);

/* ---- .ics ---- */
const ics = E.ics(capsule);
ck('E11 ICS 基本字段', /BEGIN:VCALENDAR/.test(ics) && /DTSTART;VALUE=DATE:20361218/.test(ics) && /DTEND;VALUE=DATE:20361219/.test(ics) && /SUMMARY:启封时间信封/.test(ics) && /BEGIN:VALARM/.test(ics), ics.length);
ck('E12 ICS 行折叠（每行 ≤ 75 字节）', ics.split('\r\n').every(l => Buffer.byteLength(l, 'utf8') <= 75), Math.max(...ics.split('\r\n').map(l => Buffer.byteLength(l, 'utf8'))));
const icsFlat = ics.replace(/\r\n /g, '');
ck('E13 日历描述点名信封文件名与查找位置', icsFlat.includes('时间信封-20361218启封-') && icsFlat.includes('邮箱 / 网盘 / U 盘'));
ck('E14 信封文件名', /^时间信封-20361218启封-.*\.html$/.test(E.fileName(capsule)), E.fileName(capsule));

await page.close();
console.log(`\n==== envelope-test: ${pass} pass / ${fail} fail ====`);
process.exit(fail ? 1 : 0);
