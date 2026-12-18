/* SAIG33 v1.2 真实用户路径验收：草稿续写 / 封存自动下载信封 / 信封离线重开 / ICS / 口令信封 / 我的胶囊再导出 / 手机首页 */
import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:8766/';
const TMP = resolve(ROOT, 'scripts/_tmp/v12');
mkdirSync(TMP, { recursive: true });
let pass = 0, fail = 0;
const results = [];
function ck(name, cond, detail) {
  if (cond) { pass++; results.push({ name, ok: true }); console.log('PASS', name, detail === undefined ? '' : ':: ' + String(detail).slice(0, 240)); }
  else { fail++; results.push({ name, ok: false, detail: String(detail || '').slice(0, 500) }); console.log('FAIL', name, '::', detail); }
}
const ERRCATCH = `window.confirm=function(){return true;};window.__errs=[];addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));addEventListener('unhandledrejection',e=>window.__errs.push('rej '+String(e.reason)));`;
const DLSTUB = `window.__dl=[];window.__blobs={};(function(){var o=URL.createObjectURL;URL.createObjectURL=function(b){var u=o.call(URL,b);window.__blobs[u]=b;return u;};var c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){window.__dl.push({name:this.download,href:this.href});return;}return c.apply(this,arguments);};})();`;
async function stub(page) {
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: DLSTUB });
}
async function answer(page, text) {
  await page.eval(`(function(){var inp=document.getElementById('chatInput'); inp.value=${JSON.stringify(text)}; inp.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('chatNext').click();})()`);
  await sleep(140);
}
async function toReview(page, q4) {
  await page.goto(BASE, 800);
  await page.eval(`document.getElementById('btnStart').click()`); await sleep(220);
  await answer(page, '此刻，我正在等一个结果。');
  await answer(page, '我想记住楼下那家面馆的味道。');
  await answer(page, '十年后的你，还会记得这碗面吗');
  await answer(page, q4 || '别急着成为谁，先好好吃饭');
  await answer(page, '');
  await sleep(350);
}
async function dlText(page, idx) {
  return page.eval(`(function(){var d=window.__dl[${idx}]; if(!d) return ''; return new Promise(function(res){var b=window.__blobs[d.href]; if(!b){res('');return;} var f=new FileReader(); f.onload=function(){res(String(f.result));}; f.readAsText(b);});})()`);
}

/* ============ 1) 草稿自动保存 / 误关后接着写 ============ */
const p1 = await launch({ width: 1360, height: 900, port: 9411 });
await stub(p1);
await p1.goto(BASE, 900);
await p1.eval(`(function(){ try{localStorage.clear();}catch(e){} })()`);
await p1.goto(BASE, 800);
await p1.eval(`document.getElementById('btnStart').click()`); await sleep(200);
await answer(p1, '此刻，我正在等一个结果。');
await answer(p1, '我想记住楼下那家面馆的味道。');
await p1.eval(`(function(){var inp=document.getElementById('chatInput'); inp.value='没按回车的那半句'; inp.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await sleep(200);
const d0 = await p1.eval(`JSON.parse(localStorage.getItem('saig33.draft.v1')||'null')`);
ck('D1 草稿已落本机（含未提交输入）', d0 && d0.v === 1 && d0.step === 2 && Object.keys(d0.answers).length === 2 && d0.cur === '没按回车的那半句', JSON.stringify(d0 && {step:d0.step, cur:d0.cur, n:Object.keys(d0.answers).length}));
// 模拟误关：重新打开页面
await p1.goto(BASE, 900);
const home1 = await p1.eval(`(function(){return {bar:!document.getElementById('draftBar').hidden, txt:document.getElementById('draftBarText').textContent, btn:document.getElementById('btnStart').textContent};})()`);
ck('D2 首页出现草稿条且主按钮变“继续”', home1.bar && /第 3 句/.test(home1.txt) && home1.btn.includes('继续'), JSON.stringify(home1));
await p1.eval(`document.getElementById('draftResume').click()`); await sleep(250);
const res1 = await p1.eval(`(function(){var s=SAIG33.state(); return {view:s.view, active:s.active, step:s.step, input:document.getElementById('chatInput').value, first:document.querySelector('#sideLetter .sl-line, #sideLetter')&&document.getElementById('sideLetter').textContent.indexOf('等一个结果')>=0};})()`);
ck('D3 续写恢复：第 3 句 + 未提交输入 + 已写内容', res1.view === 'chat' && res1.active && res1.step === 2 && res1.input === '没按回车的那半句' && res1.first, JSON.stringify(res1));
// 直接点开始写信也应当续写（不是覆盖）
await p1.eval(`document.getElementById('btnChatRestart').click()`); await sleep(200);
ck('D4 重新开始会清空草稿', (await p1.eval(`localStorage.getItem('saig33.draft.v1')`)) === null);

/* ============ 2) 五问 → 封存（本地模式，无口令）→ 自动下载信封 ============ */
await toReview(p1);
const rev = await p1.eval(`(function(){return {view:SAIG33.state().view, sample:SAIG33.state().sample, get:document.getElementById('reviewGet')&&document.getElementById('reviewGet').textContent, mode:document.getElementById('modeLocalBox').textContent, pass:!!document.getElementById('passBox'), disabled:document.getElementById('btnSeal').disabled};})()`);
ck('E1 真实回答到 review：默认“带走信封”+ 口令选项存在', rev.view === 'review' && !rev.sample && rev.mode.includes('带走信封文件') && rev.pass && rev.get.includes('.html') && rev.get.includes('.ics'), JSON.stringify(rev));
await p1.eval(`document.getElementById('confirmOwn').click()`); await sleep(100);
ck('E2 勾选确认后封存可点', !(await p1.eval(`document.getElementById('btnSeal').disabled`)));
await p1.eval(`document.getElementById('btnSeal').click()`); await sleep(900);
const sealed = await p1.eval(`(function(){var s=SAIG33.state(); var d=window.__dl; return {view:s.view, save:s.save, dl:d.map(function(x){return x.name;}), banner:document.getElementById('resBanner').textContent, status:document.getElementById('envStatus').textContent, take:!document.getElementById('takeawayBlock').hidden, draft:localStorage.getItem('saig33.draft.v1'), errs:window.__errs};})()`);
ck('E3 封存后自动下载 .html 信封（本地模式）', sealed.view === 'result' && sealed.dl.length === 1 && /^时间信封-.*\.html$/.test(sealed.dl[0]), JSON.stringify({dl:sealed.dl, save:sealed.save}));
ck('E4 封存后草稿清掉、状态行有文件名', sealed.draft === null && sealed.status.includes('.html'), sealed.status);
ck('E5 结果页“带走”区可见', sealed.take && sealed.save.mode === 'local' && sealed.banner.includes('已封存'), sealed.banner);
ck('E6 本地模式保存的是信封模式', sealed.save.mode === 'local', JSON.stringify(sealed.save));
const html = await dlText(p1, 0);
writeFileSync(resolve(TMP, 'envelope-local.html'), html);
ck('E7 下载的信封是完整 HTML（含信里原话）', html.includes('<!DOCTYPE html>') && html.includes('面馆') && html.includes('别急着成为谁') && html.length > 10000, html.length);

// 日历提醒
await p1.eval(`document.getElementById('btnEnvIcs').click()`); await sleep(300);
const ics = await dlText(p1, 1);
ck('E8 日历提醒 .ics 已下载且含启封日与提醒', /^BEGIN:VCALENDAR/.test(ics) && /DTSTART;VALUE=DATE:\d{8}/.test(ics) && /BEGIN:VALARM/.test(ics), ics.slice(0, 160).replace(/\r?\n/g, '|'));

// 离线打开信封（file://），输入无口令 → 读信
const p2 = await launch({ width: 1100, height: 850, port: 9412 });
await stub(p2);
const envUrl = pathToFileURL(resolve(TMP, 'envelope-local.html')).href;
await p2.goto(envUrl, 900);
const envOpen = await p2.eval(`(function(){var b=document.getElementById('btnOpen'); if(!b) return {noBtn:true, html:document.body.innerText.slice(0,200)}; b.click(); return {ok:true};})()`);
await sleep(500);
const envRead = await p2.eval(`(function(){return {text:document.body.innerText, lines:document.querySelectorAll('#envLines .ln').length, errs:window.__errs};})()`);
ck('E9 信封在 file:// 双击可读，不需要服务器/联网', envOpen.ok && envRead.lines === 4 && /如果|未来|十年/.test(envRead.text), JSON.stringify({lines:envRead.lines, errs:envRead.errs}));
ck('E10 信封页无脚本错误', envRead.errs.length === 0, JSON.stringify(envRead.errs));
await p2.close();

/* ============ 3) 带口令信封 ============ */
await toReview(p1, '这一封是带口令的。');
await p1.eval(`(function(){document.getElementById('envPass').value='hello-2036'; document.getElementById('envPass').dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('envPassHint').value='你最喜欢的城市'; document.getElementById('envPassHint').dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('confirmOwn').click();})()`);
await sleep(200);
await p1.eval(`document.getElementById('btnSeal').click()`); await sleep(900);
const dlN = await p1.eval(`window.__dl.length`);
const htmlEnc = await dlText(p1, dlN - 1);
writeFileSync(resolve(TMP, 'envelope-enc.html'), htmlEnc);
ck('F1 带口令信封已下载且密文不含原话', /^时间信封-/.test((await p1.eval(`window.__dl[window.__dl.length-1].name`))) && !htmlEnc.includes('面馆') && !htmlEnc.includes('这一封是带口令的'), htmlEnc.length);
const p3 = await launch({ width: 1100, height: 850, port: 9413 });
await stub(p3);
await p3.goto(pathToFileURL(resolve(TMP, 'envelope-enc.html')).href, 900);
const needPw = await p3.eval(`(function(){var open=document.getElementById('btnOpen'), pw=document.getElementById('pwBox'); return {plainHidden:!!document.getElementById('plainBox') && document.getElementById('plainBox').hidden, pw:!!pw && !pw.hidden};})()`);
await p3.eval(`(function(){var i=document.getElementById('pw'); i.value='wrong-pass'; i.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('btnUnlock').click();})()`); await sleep(700);
const wrong = await p3.eval(`document.getElementById('pwErr').textContent`);
await p3.eval(`(function(){var i=document.getElementById('pw'); i.value='hello-2036'; i.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('btnUnlock').click();})()`); await sleep(900);
const okRead = await p3.eval(`(function(){return {lines:document.querySelectorAll('#envLines .ln').length, text:document.body.innerText, errs:window.__errs};})()`);
ck('F2 带口令信封：错口令有提示，口令正确后读出原信', needPw.plainHidden && needPw.pw && wrong.length > 0 && okRead.lines === 4 && okRead.text.includes('面馆') && okRead.text.includes('带口令') && okRead.errs.length === 0, JSON.stringify({needPw, wrong, lines:okRead.lines}));
await p3.close();

/* ============ 4) 我的胶囊 → 下载信封（记录再导出） ============ */
await p1.goto(BASE, 800);
await p1.eval(`(function(){var b=document.querySelector('[data-go="list"]'); b.click();})()`); await sleep(400);
const list = await p1.eval(`(function(){return {items:document.querySelectorAll('#capsuleList .cap-item').length, envBtns:document.querySelectorAll('#capsuleList [data-env-record]').length, lead:document.querySelector('#view-list .page-lead').textContent};})()`);
ck('H1 我的胶囊列里有“下载信封”按钮', list.items >= 2 && list.envBtns === list.items && list.lead.includes('信封文件'), JSON.stringify(list));
const nBefore = await p1.eval('window.__dl.length');
await p1.eval(`(function(){var b=document.querySelector('#capsuleList [data-env-record]'); b.click();})()`); await sleep(1000);
const nAfter = await p1.eval(`window.__dl.length`);
const envName = await p1.eval(`window.__dl[window.__dl.length-1].name`);
ck('H2 从记录再导出信封成功', nAfter === nBefore + 1 && /^时间信封-.*\.html$/.test(envName), envName);

/* ============ 5) 手机首页：无横向溢出、草稿条/主按钮正常 ============ */
const p4 = await launch({ width: 390, height: 844, port: 9414 });
await stub(p4);
await p4.goto(BASE, 900);
const m = await p4.eval(`(function(){return {sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, btn:document.getElementById('btnStart').getBoundingClientRect().width, errs:window.__errs.length};})()`);
ck('M1 手机首页无横向溢出、无报错', m.sw <= m.cw + 1 && m.btn > 120 && m.errs === 0, JSON.stringify(m));
await p4.goto(BASE + '?demo=chat&sample=acheng&step=3&elapsed=84', 800);
const mq = await p4.eval(`(function(){return {q:document.getElementById('chatQuestion').getBoundingClientRect().top, input:document.getElementById('chatInput').getBoundingClientRect().top, ih:innerHeight};})()`);
ck('M2 手机对话：问题与输入框进首屏', mq.q < mq.ih && mq.input < mq.ih, JSON.stringify(mq));
await p4.close();

await p1.close();
writeFileSync(resolve(ROOT, 'scripts/e2e-v12-result.json'), JSON.stringify({ ts: new Date().toISOString(), pass, fail, results }, null, 1));
console.log(`\nRESULT v1.2 pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
