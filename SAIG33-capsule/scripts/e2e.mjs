/* SAIG33 端到端验收：真实 Edge（headless）+ HTTP 本机服务 + file:// 离线 + 手机 390×844 */
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:8766/';
const FILE_URL = pathToFileURL(resolve(ROOT, 'index.html')).href;

const results = [];
let pass = 0, fail = 0;
function ck(name, cond, detail) {
  if (cond) { pass++; results.push({ name, ok: true }); console.log('PASS', name, detail === undefined ? '' : ':: ' + String(detail).slice(0, 200)); }
  else { fail++; results.push({ name, ok: false, detail: detail === undefined ? '' : String(detail).slice(0, 400) }); console.log('FAIL', name, '::', detail); }
}
const ERRCATCH = `window.__errs=[];addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));addEventListener('unhandledrejection',e=>window.__errs.push('rej '+String(e.reason)));const _ce=console.error;console.error=function(){window.__errs.push('console '+Array.from(arguments).join(' '));_ce.apply(console,arguments)};`;

async function answer(page, text, useSkip) {
  if (useSkip) { await page.eval(`document.getElementById('btnSkip').click()`); await sleep(130); return; }
  await page.eval(`(function(){var inp=document.getElementById('chatInput'); inp.value=${JSON.stringify(text)}; inp.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('chatNext').click();})()`);
  await sleep(130);
}

const Q1 = '此刻，我正在准备明天的面试。';
const Q2 = '我想记住楼下早餐店阿姨多给我加了一个蛋。';
const Q3 = '十年后的你，还会为一场面试紧张吗';
const Q4 = '别急着成为谁，先好好吃饭';
const t0 = Date.now();

/* ============================ P1: 首页 / 本机全流程 / 分享 ============================ */
const p1 = await launch({ width: 1440, height: 900, port: 9371 });
await p1.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
await p1.goto(BASE, 900);

const home = await p1.eval(`(function(){return {title:document.title,h1:document.querySelector('#view-home h1').textContent,hs:document.querySelectorAll('#homeSamples .sample-card').length,ss:document.querySelectorAll('#sampleGrid .sample-card').length,nav:document.querySelectorAll('#nav [data-go]').length,hero:document.getElementById('heroCard').toDataURL().length,foot:document.querySelector('.site-foot').textContent,state:SAIG33.state()}})()`);
ck('A1 title', /Mark印.*时间胶囊/.test(home.title), home.title);
ck('A2 h1', home.h1.includes('用三分钟') && home.h1.includes('十年后的自己'), home.h1);
ck('A3 样例卡 3+3', home.hs === 3 && home.ss === 3, `${home.hs}/${home.ss}`);
ck('A4 导航 5 项', home.nav === 5, home.nav);
ck('A5 hero 卡片已绘制', home.hero > 50000, home.hero);
ck('A6 页脚声明', /示例与模拟数据已标注/.test(home.foot), home.foot.trim());
ck('A7 首页 server ok', home.state.server.ok === true && home.state.view === 'home', JSON.stringify(home.state));

/* ---------- 全新 5 问 → review → 本机封存 ---------- */
await p1.eval(`document.getElementById('btnStart').click()`); await sleep(250);
let st = await p1.eval('SAIG33.state()');
ck('B1 开始写信进入对话并计时', st.view === 'chat' && st.active === true && st.step === 0, JSON.stringify(st));
const tA = st.elapsed; await sleep(1350);
st = await p1.eval('SAIG33.state()');
ck('B2 计时在走', st.elapsed >= tA + 1, `${tA} → ${st.elapsed}`);
ck('B3 第 1 句', (await p1.eval(`document.getElementById('chatStepNo').textContent`)).includes('第 1 / 5 句'));
await p1.eval(`document.getElementById('chatNext').click()`); await sleep(120);
ck('B4 空答被拦', (await p1.eval(`document.getElementById('chatErr').textContent`)).includes('写一句你自己的话') && (await p1.eval('SAIG33.state().step')) === 0);
await answer(p1, Q1);
ck('B5 第 2 句', (await p1.eval(`document.getElementById('chatStepNo').textContent`)).includes('第 2 / 5 句') && (await p1.eval('SAIG33.state().step')) === 1);
await answer(p1, Q2);
await answer(p1, Q3);
await answer(p1, Q4);
ck('B6 第 5 句', (await p1.eval(`document.getElementById('chatStepNo').textContent`)).includes('第 5 / 5 句'));
ck('B7 上一句/回改', await p1.eval(`(function(){document.getElementById('btnPrev').click(); return document.getElementById('chatInput').value === ${JSON.stringify(Q4)} && SAIG33.state().step === 3;})()`));
await sleep(150);
await p1.eval(`document.getElementById('chatNext').click()`); await sleep(150);
ck('B8 回改后回到第 5 句', (await p1.eval('SAIG33.state().step')) === 4);
await answer(p1, '');
await sleep(350);
st = await p1.eval('SAIG33.state()');
ck('B9 落款空 → 默认此刻的我 → review', st.view === 'review' && st.step === 5, JSON.stringify(st));
const rv = await p1.eval(`(function(){return {lines:Array.from(document.querySelectorAll('#letterLines .lp-text')).map(e=>e.textContent),sign:document.querySelector('#letterLines .lp-sign').textContent,meta:document.getElementById('reviewMeta').textContent,openDate:document.getElementById('reviewOpenDate').textContent,card:document.getElementById('reviewCard').toDataURL().length,sealDisabled:document.getElementById('btnSeal').disabled,shareAvail:document.getElementById('shareUnavailable').hidden}})()`);
ck('B10 四行都是原话+只补句末标点', rv.lines.length === 4 && rv.lines[0] === Q1 && rv.lines[1] === Q2 && rv.lines[2] === Q3 + '？' && rv.lines[3] === Q4 + '。', JSON.stringify(rv.lines));
ck('B11 落款默认此刻的我', rv.sign.includes('此刻的我'), rv.sign);
ck('B12 reviewMeta 未保存/封存日', rv.meta.includes('还没保存') && rv.openDate.includes('2036 年 12 月 18 日'), rv.meta + ' | ' + rv.openDate);
ck('B13 预览卡已绘', rv.card > 30000, rv.card);
ck('B14 未勾确认→封存禁用', rv.sealDisabled === true);
ck('B15 本机服务在线 → 分享可选', rv.shareAvail === true && (await p1.eval('document.getElementById("saveModeShare").disabled')) === false);
await p1.eval(`document.getElementById('saveModeShare').click()`); await sleep(180);
const sh1 = await p1.eval(`(function(){return {warn:!document.getElementById('shareWarn').hidden, box:!document.getElementById('confirmShareBox').hidden, dis:document.getElementById('btnSeal').disabled}})()`);
ck('B16 选加密链接 → 显示同意与警告、封存禁用', sh1.warn && sh1.box && sh1.dis, JSON.stringify(sh1));
await p1.eval(`document.getElementById('confirmOwn').click()`); await sleep(100);
ck('B17 只勾本人确认仍禁用', (await p1.eval('document.getElementById("btnSeal").disabled')) === true);
await p1.eval(`document.getElementById('confirmShare').click()`); await sleep(100);
ck('B18 两项都勾→封存可用', (await p1.eval('document.getElementById("btnSeal").disabled')) === false);
await p1.eval(`document.getElementById('saveModeLocal').click()`); await sleep(150);
ck('B19 改回仅本机→封存仍可用', (await p1.eval('document.getElementById("btnSeal").disabled')) === false && (await p1.eval('document.getElementById("shareWarn").hidden')) === true);

await p1.eval(`document.getElementById('btnSeal').click()`);
await p1.waitFor(`SAIG33.state().view === 'result' && SAIG33.state().hasResult`, 6000);
await sleep(250);
st = await p1.eval('SAIG33.state()');
ck('B20 本机封存成功', st.save && st.save.mode === 'local' && /^L[a-z0-9]{6}$/.test(st.save.id) && st.active === false, JSON.stringify(st.save));
const resL = await p1.eval(`(function(){return {banner:document.getElementById('resBanner').textContent,title:document.getElementById('resTitle').textContent,meta:document.getElementById('resMeta').textContent,letter:document.getElementById('resLetter').textContent,note:document.getElementById('localNote').textContent,nfc:document.getElementById('nfcPanel').hidden,cover:document.getElementById('resSealedCover').hidden,card:document.getElementById('resCard').toDataURL().length}})()`);
ck('B21 结果页文案', resL.banner.includes('启封信封') && resL.title.startsWith('这封信，封存于'), resL.banner + ' | ' + resL.title);
ck('B22 结果元信息', resL.meta.includes('封存') && resL.meta.includes('启封') && resL.meta.includes('在 3 分钟内') && resL.meta.includes('星野'), resL.meta);
ck('B23 信件内容保留原话', resL.letter.includes(Q1) && resL.letter.includes(Q2) && resL.letter.includes(Q3 + '？') && resL.letter.includes(Q4 + '。') && resL.letter.includes('此刻的我'), '');
ck('B24 结果说明指向信封备份', resL.note.includes('.html') && resL.note.includes('网盘') && resL.note.includes('不靠这个网站'), resL.note.slice(0, 60));
ck('B25 本机模式无 NFC 面板/无封存封面', resL.nfc === true && resL.cover === true);
ck('B26 结果卡片已绘', resL.card > 30000, resL.card);
const e1 = await p1.eval('SAIG33.state().elapsed'); await sleep(1250);
const e2 = await p1.eval('SAIG33.state().elapsed');
ck('B27 封存后计时冻结', e1 === e2, `${e1} → ${e2}`);

/* ---------- 下载 PNG / 复制全文 ---------- */
await p1.eval(`(function(){window.__blob=null;window.__dl=[];URL.createObjectURL=function(b){window.__blob=b;return 'blob:x';};HTMLAnchorElement.prototype.click=function(){window.__dl.push({download:this.download,href:this.href});};})()`);
await p1.eval(`document.getElementById('btnCardPng').click()`);
await p1.waitFor(`!!window.__blob`, 4000);
const png = await p1.eval(`(async function(){var b=window.__blob;var ab=new Uint8Array(await b.arrayBuffer());return {size:b.size,type:b.type,magic:Array.from(ab.slice(0,8)),dl:window.__dl}})()`);
ck('B28 卡片 PNG 1800×2520 下载', png.type === 'image/png' && png.size > 40000 && png.magic[0] === 137 && png.magic[1] === 80 && png.magic[2] === 78 && png.magic[3] === 71 && png.dl.length === 1 && /时间胶囊-此刻的我-\d{8}\.png$/.test(png.dl[0].download), JSON.stringify({ size: png.size, dl: png.dl }));
const copyStub = await p1.eval(`(function(){window.__copied=null;try{Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__copied=t;return Promise.resolve();}},configurable:true});return true;}catch(e){return false;}})()`);
await p1.eval(`document.getElementById('btnCopyLetter').click()`); await sleep(250);
ck('B29 复制全文', copyStub ? (await p1.eval('typeof window.__copied === "string" && window.__copied.includes("给十年后的自己：")')) : (await p1.eval(`document.getElementById('toastWrap').textContent.includes('复制')`)), 'stub=' + copyStub);

/* ---------- 使用记录 + 我的胶囊 + 移除 ---------- */
const logs1 = await p1.eval(`JSON.parse(localStorage.getItem('saig33.log.v1')||'[]')`);
ck('B30 使用记录写入 localStorage', Array.isArray(logs1) && logs1.length >= 4 && logs1.some(l => l.kind === '确认封存') && logs1.some(l => l.kind === '下载卡片') && logs1.some(l => l.kind === '复制全文'), 'n=' + logs1.length);
const idx1 = await p1.eval(`JSON.parse(localStorage.getItem('saig33.v1')||'[]')`);
ck('B31 本机索引保存密文(无明文)', Array.isArray(idx1) && idx1.length === 1 && !!idx1[0].pack.iv && !!idx1[0].pack.ct && !JSON.stringify(idx1).includes(Q1) && !JSON.stringify(idx1).includes('早餐店'), 'n=' + idx1.length);
await p1.eval(`document.querySelector('#nav [data-go="list"]').click()`); await sleep(500);
const lst = await p1.eval(`(function(){return {n:document.querySelectorAll('#capsuleList .cap-item').length, name:document.querySelector('#capsuleList .cap-name')?document.querySelector('#capsuleList .cap-name').textContent:'', meta:document.querySelector('#capsuleList .cap-meta')?document.querySelector('#capsuleList .cap-meta').textContent:'', canvas:document.querySelector('#capsuleList canvas')?document.querySelector('#capsuleList canvas').toDataURL().length:0}})()`);
ck('B32 我的胶囊 1 条并解密缩略图', lst.n === 1 && lst.name === '此刻的我' && lst.meta.includes('封存') && lst.meta.includes('启封') && lst.canvas > 5000, JSON.stringify({ n: lst.n, name: lst.name, meta: lst.meta, cv: lst.canvas }));
await p1.eval(`document.querySelector('#capsuleList [data-open-record]').click()`); await p1.waitFor(`SAIG33.state().view === 'result'`, 4000); await sleep(250);
ck('B33 从本机记录重新打开', await p1.eval(`document.getElementById('resLetter').textContent.includes(${JSON.stringify(Q2)}) && document.getElementById('resSealedCover').hidden === true`));
await p1.eval(`document.querySelector('#nav [data-go="list"]').click()`); await sleep(400);
await p1.eval(`document.querySelector('#capsuleList [data-remove]').click()`); await sleep(300);
ck('B34 移除本机记录', (await p1.eval(`document.querySelectorAll('#capsuleList .cap-item').length`)) === 0 && (await p1.eval(`JSON.parse(localStorage.getItem('saig33.v1')||'[]').length`)) === 0);

/* ---------- 使用说明页显示记录 ---------- */
await p1.eval(`document.querySelector('#nav [data-go="guide"]').click()`); await sleep(350);
const guide = await p1.eval(`(function(){return {view:document.querySelector('.view.on').id, n:document.querySelectorAll('#guideLogs li').length, txt:document.getElementById('guideLogs').textContent.slice(0,80)}})()`);
ck('B35 使用说明页可见使用记录', guide.view === 'view-guide' && guide.n >= 3, JSON.stringify({ view: guide.view, n: guide.n }));

/* ============================ C: 分享流程（新一封） ============================ */
await p1.eval(`document.getElementById('btnAgain').click()`); await sleep(250);
st = await p1.eval('SAIG33.state()');
ck('C1 再写一封重置', st.view === 'chat' && st.step === 0 && st.active === true && (await p1.eval(`document.getElementById('chatInput').value`)) === '', JSON.stringify(st));
await answer(p1, '此刻，我在工位上等下班。');
await answer(p1, '', true); // 跳过 memory
await answer(p1, '十年后的你，还敢不敢从头开始？');
await answer(p1, '慢慢来，比较快。');
await answer(p1, '小周');
await sleep(350);
const rv2 = await p1.eval(`(function(){return {view:document.querySelector('.view.on').id, lines:Array.from(document.querySelectorAll('#letterLines .lp-text')).map(e=>e.textContent), sign:document.querySelector('#letterLines .lp-sign').textContent, meta:document.getElementById('reviewMeta').textContent}})()`);
ck('C2 跳过一句留空不补', rv2.view === 'view-review' && rv2.lines.length === 4 && /这句跳过了/.test(rv2.lines[1]) && rv2.lines[0].includes('等下班。') && rv2.lines[2].includes('从头开始？'), JSON.stringify(rv2.lines));
ck('C3 落款小周', rv2.sign.includes('小周'), rv2.sign);
await p1.eval(`document.querySelector('#themePicker [data-theme="sea"]').click()`); await sleep(300);
ck('C4 切换深海主题', (await p1.eval('SAIG33.state().theme')) === 'sea' && (await p1.eval(`document.querySelector('#themePicker .theme-btn.on').getAttribute('data-theme')`)) === 'sea');
await p1.eval(`document.getElementById('saveModeShare').click()`); await sleep(200);
await p1.eval(`document.getElementById('confirmOwn').click()`); await sleep(100);
await p1.eval(`document.getElementById('confirmShare').click()`); await sleep(100);
ck('C5 分享条件满足 → 可封存', (await p1.eval('document.getElementById("btnSeal").disabled')) === false);
await p1.eval(`document.getElementById('btnSeal').click()`);
await p1.waitFor(`SAIG33.state().view === 'result' && SAIG33.state().save && SAIG33.state().save.mode === 'share'`, 8000);
await sleep(500);
st = await p1.eval('SAIG33.state()');
const shareUrl = st.save.url; const shareId = st.save.id;
ck('C6 分享封存生成短链+密钥在#k', /^http:\/\/[\d.]+:8766\/c\/[a-z0-9]{8}#k=[A-Za-z0-9_-]{43}$/.test(shareUrl), shareUrl);
const resS = await p1.eval(`(function(){return {banner:document.getElementById('resBanner').textContent,meta:document.getElementById('resMeta').textContent,nfcHidden:document.getElementById('nfcPanel').hidden,url:document.getElementById('nfcUrl').value,qr:document.getElementById('nfcQr').toDataURL().length,note:document.getElementById('localNote').textContent,actHidden:document.getElementById('resShareActions').hidden}})()`);
ck('C7 分享结果页 + NFC 面板', resS.banner.includes('已生成加密链接') && resS.meta.includes('深海') && resS.nfcHidden === false && resS.url === shareUrl && resS.qr > 2000 && resS.note.includes('data/capsules') && resS.actHidden === false, JSON.stringify({ banner: resS.banner, meta: resS.meta, qr: resS.qr }));
const recTxt = await p1.eval(`fetch('/api/capsules/${shareId}').then(r=>r.text())`);
const rec = JSON.parse(recTxt);
ck('C8 服务器只存密文', Object.keys(rec).sort().join(',') === 'createdAt,ct,iv,storedAt,v' && !/小周|慢慢来|工位|从头开始/.test(recTxt) && rec.iv.length >= 12 && rec.ct.length > 100, Object.keys(rec).join(',') + ' ct=' + rec.ct.length);
const events = await p1.eval(`fetch('/api/events').then(r=>r.json())`);
const evs = Array.isArray(events) ? events : (events.events || []);
ck('C9 服务端事件记录', evs.some(e => e.kind === '确认封存') && evs.some(e => e.kind === '生成链接'), 'n=' + evs.length);
const st2 = await p1.eval(`fetch('/api/capsules/${shareId}').then(r=>r.status)`);
ck('C10 密文可读 200', st2 === 200, st2);
const nfcTxt = await p1.eval(`(function(){window.__blob=null;window.__dl=[];document.getElementById('btnNfcTxt').click();return {dl:window.__dl[0]||null,type:window.__blob?window.__blob.type:''};})()`);
ck('C11 写卡说明 txt 下载', nfcTxt.dl && /^写卡说明-[a-z0-9]+\.txt$/.test(nfcTxt.dl.download) && nfcTxt.type.includes('text/plain'), JSON.stringify(nfcTxt.dl));
await p1.eval(`document.getElementById('btnNfcWrite').click()`); await sleep(250);
ck('C12 非支持浏览器 NFC 写入提示', (await p1.eval(`document.getElementById('nfcStatus').textContent`)).length > 10, (await p1.eval(`document.getElementById('nfcStatus').textContent`)).slice(0, 40));
const errs1 = await p1.eval('window.__errs');
ck('C13 主流程无 JS 错误', errs1.length === 0, JSON.stringify(errs1));

/* ============================ D: 新页面打开加密链接 / 错 key / 缺 key / 404 ============================ */
const p2 = await launch({ width: 1440, height: 900, port: 9372 });
await p2.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
const localUrl = shareUrl.replace('172.249.0.1', '127.0.0.1');
await p2.goto(localUrl, 1100);
await p2.waitFor(`SAIG33.state().hasResult && SAIG33.state().save && SAIG33.state().save.mode === 'link'`, 6000);
const link1 = await p2.eval(`(function(){return {banner:document.getElementById('resBanner').textContent,coverHidden:document.getElementById('resSealedCover').hidden,letterHidden:document.getElementById('resLetter').hidden,title:document.getElementById('resSealedTitle').textContent,note:document.getElementById('resSealedNote').textContent,nfc:document.getElementById('nfcPanel').hidden,shareAct:document.getElementById('resShareActions').hidden,state:SAIG33.state()}})()`);
ck('D1 加密链接解密并停在启封封面', link1.banner.includes('从加密链接打开') && link1.coverHidden === false && link1.letterHidden === true && link1.title.includes('2036 年 12 月 18 日才启封') && link1.note.includes('3653'), JSON.stringify({ t: link1.title, n: link1.note }));
ck('D2 链接打开不显示 NFC 面板/分享入口', link1.nfc === true && link1.shareAct === true);
await p2.eval(`document.getElementById('btnOpenEarly').click()`); await sleep(350);
const link2 = await p2.eval(`(function(){return {coverHidden:document.getElementById('resSealedCover').hidden,letterHidden:document.getElementById('resLetter').hidden,letter:document.getElementById('resLetter').textContent,logs:JSON.parse(localStorage.getItem('saig33.log.v1')||'[]').map(l=>l.kind)}})()`);
ck('D3 提前打开 → 显示信件原文', link2.coverHidden === true && link2.letterHidden === false && link2.letter.includes('慢慢来，比较快。') && link2.letter.includes('小周') && link2.letter.includes('等下班'), '');
ck('D4 提前打开写入记录', link2.logs.includes('提前打开') && link2.logs.includes('打开胶囊'), JSON.stringify(link2.logs));

const noKeyUrl = localUrl.split('#')[0];
await p2.goto('about:blank', 200);
await p2.goto(noKeyUrl, 900);
await p2.waitFor(`!document.getElementById('linkError').hidden`, 5000);
ck('D5 缺 key → 提示缺少密钥', (await p2.eval(`document.getElementById('linkErrText').textContent`)).includes('缺少密钥'), await p2.eval(`document.getElementById('linkErrText').textContent`));

const wrongKey = noKeyUrl + '#k=' + 'A'.repeat(43);
await p2.goto('about:blank', 200); await p2.goto(wrongKey, 900);
await p2.waitFor(`!document.getElementById('linkError').hidden`, 5000);
ck('D6 错 key → 打不开且不泄内容', /打不开|密钥不对/.test(await p2.eval(`document.getElementById('linkErrText').textContent`)) && (await p2.eval(`document.getElementById('resultContent').hidden`)) === true, (await p2.eval(`document.getElementById('linkErrText').textContent`)));

await p2.goto('about:blank', 200); await p2.goto(BASE + 'c/aaaaaaaa#k=' + 'A'.repeat(43), 900);
await p2.waitFor(`!document.getElementById('linkError').hidden`, 5000);
ck('D7 不存在 → 404 提示', (await p2.eval(`document.getElementById('linkErrText').textContent`)).includes('找不到这枚胶囊'), (await p2.eval(`document.getElementById('linkErrText').textContent`)));
const errs2 = await p2.eval('window.__errs');
ck('D8 链接页无 JS 错误', errs2.length === 0, JSON.stringify(errs2));
await p2.close();

/* ============================ E: 样例与演示参数（新页面） ============================ */
const p3 = await launch({ width: 1440, height: 900, port: 9373 });
await p3.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
await p3.goto(BASE + '?demo=chat&sample=acheng&step=3&elapsed=84', 1000);
const dc = await p3.eval(`(function(){return {step:SAIG33.state().step,stepNo:document.getElementById('chatStepNo').textContent,timer:document.getElementById('sideTimer').textContent,banner:document.getElementById('chatBanner').hidden? '' : document.getElementById('chatBannerText').textContent,side:document.getElementById('sideLetter').textContent,input:document.getElementById('chatInput').value,elapsed:SAIG33.state().elapsed}})()`);
ck('E1 demo chat 回放 step3/01:24 冻结', dc.step === 3 && dc.stepNo.includes('第 4 / 5 句') && dc.timer === '01:24' && dc.elapsed === 84 && dc.banner.includes('示例回放') && dc.banner.includes('已填 3/5 句') && dc.side.includes('改第三版简历') && dc.input === '', JSON.stringify(dc).slice(0, 300));

await p3.goto(BASE + '?demo=review&sample=xiaoman&elapsed=151', 1000);
const dr = await p3.eval(`(function(){return {view:document.querySelector('.view.on').id,meta:document.getElementById('reviewMeta').textContent,time:document.getElementById('topTimer').textContent,lines:document.querySelectorAll('#letterLines .lp-line').length,disabled:document.getElementById('btnSeal').disabled,theme:SAIG33.state().theme}})()`);
ck('E2 demo review 样例（星野/02:31/封存禁用）', dr.view === 'view-review' && dr.meta.includes('示例 · 虚构演示') && dr.meta.includes('02:31') && dr.time === '02:31' && dr.lines === 4 && dr.disabled === true && dr.theme === 'stars', JSON.stringify(dr));

await p3.goto(BASE + '?demo=capsule&sample=laozhou', 1000);
const ds = await p3.eval(`(function(){return {view:document.querySelector('.view.on').id,banner:document.getElementById('resBanner').textContent,letter:document.getElementById('resLetter').textContent,nfc:document.getElementById('nfcPanel').hidden,title:document.getElementById('resTitle').textContent,cover:document.getElementById('resSealedCover').hidden}})()`);
ck('E3 demo capsule 样例（老周/麦田）', ds.view === 'view-result' && ds.banner.includes('示例') && ds.letter.includes('少抽点烟，多听她说话。') && ds.nfc === true && ds.title.includes('一封示例信') && ds.cover === true, ds.banner);

await p3.goto(BASE + '?demo=capsule&sample=acheng&share=1', 1200);
await p3.waitFor(`SAIG33.state().save && SAIG33.state().save.mode === 'share' && !document.getElementById('nfcPanel').hidden`, 6000);
await sleep(400);
const dsh = await p3.eval(`(function(){return {url:document.getElementById('nfcUrl').value,banner:document.getElementById('resBanner').textContent,qr:document.getElementById('nfcQr').toDataURL().length,badge:document.querySelector('#view-result .res-badge')?document.querySelector('#view-result .res-badge').textContent:''}})()`);
ck('E4 demo capsule&share=1 生成样例加密链接+二维码', /\/c\/[a-z0-9]{8}#k=/.test(dsh.url) && dsh.qr > 2000 && dsh.badge.includes('示例'), JSON.stringify({ url: dsh.url, qr: dsh.qr }));

await p3.goto(BASE + '?demo=samples', 800);
ck('E5 demo samples', (await p3.eval(`document.querySelector('.view.on').id`)) === 'view-samples' && (await p3.eval(`document.querySelectorAll('#sampleGrid .sample-card').length`)) === 3);
await p3.goto(BASE + '?demo=guide', 800);
const gl = await p3.eval(`(function(){return {view:document.querySelector('.view.on').id,n:document.querySelectorAll('#guideLogs li').length}})()`);
ck('E6 demo guide 显示记录', gl.view === 'view-guide' && gl.n >= 1, JSON.stringify(gl));
await p3.eval(`document.getElementById('btnClearLogs').click()`); await sleep(250);
const cleared = await p3.eval(`(JSON.parse(localStorage.getItem('saig33.log.v1')||'[]').length)`);
ck('E7 清空使用记录', cleared === 0, cleared);
await p3.goto(BASE + '?demo=list', 700);
ck('E8 demo list 空态', (await p3.eval(`document.querySelector('.view.on').id`)) === 'view-list' && (await p3.eval(`document.getElementById('listEmpty').hidden`)) === false);
const errs3 = await p3.eval('window.__errs');
ck('E9 样例页无 JS 错误', errs3.length === 0, JSON.stringify(errs3));
await p3.close();

/* ============================ F: file:// 离线全流程 ============================ */
const p4 = await launch({ width: 1440, height: 900, port: 9374 });
await p4.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
await p4.goto(FILE_URL, 900);
const off0 = await p4.eval(`(function(){return {state:SAIG33.state(),scope:window.isSecureContext,subtle:!!(window.crypto&&window.crypto.subtle)}})()`);
ck('F1 file:// 打开（server ok=false，安全上下文/WebCrypto 可用）', off0.state.server.ok === false && off0.scope === true && off0.subtle === true, JSON.stringify(off0));
await p4.eval(`document.getElementById('btnStart').click()`); await sleep(200);
await answer(p4, '此刻，我在老家院子里晒太阳。');
await answer(p4, '我想记住奶奶晒的橘子皮的味道。');
await answer(p4, '十年后的你，还记得怎么慢下来吗？');
await answer(p4, '记得按时吃饭。');
await answer(p4, '小禾');
await sleep(350);
const offR = await p4.eval(`(function(){return {view:document.querySelector('.view.on').id,shareDisabled:document.getElementById('saveModeShare').disabled,unavail:document.getElementById('shareUnavailable').hidden,check:document.getElementById('confirmShareBox').hidden}})()`);
ck('F2 离线 review：分享禁用并说明', offR.view === 'view-review' && offR.shareDisabled === true && offR.unavail === false, JSON.stringify(offR));
await p4.eval(`document.getElementById('confirmOwn').click()`); await sleep(120);
ck('F3 离线只勾本人确认→可本机封存', (await p4.eval('document.getElementById("btnSeal").disabled')) === false);
await p4.eval(`document.getElementById('btnSeal').click()`);
await p4.waitFor(`SAIG33.state().view === 'result' && SAIG33.state().hasResult`, 5000);
await sleep(300);
const offRes = await p4.eval(`(function(){return {save:SAIG33.state().save,banner:document.getElementById('resBanner').textContent,letter:document.getElementById('resLetter').textContent,note:document.getElementById('localNote').textContent,err:window.__errs}})()`);
ck('F4 离线封存生成本机胶囊 + 带走的信封', offRes.save && offRes.save.mode === 'local' && offRes.banner.includes('启封信封') && offRes.letter.includes('记得按时吃饭。') && offRes.note.includes('.html') && offRes.err.length === 0, JSON.stringify({ save: offRes.save, err: offRes.err }));
await p4.eval(`(function(){window.__blob=null;window.__dl=[];URL.createObjectURL=function(b){window.__blob=b;return 'blob:x';};HTMLAnchorElement.prototype.click=function(){window.__dl.push({download:this.download});};})()`);
await p4.eval(`document.getElementById('btnCardPng').click()`);
await p4.waitFor(`!!window.__blob`, 4000);
const offPng = await p4.eval(`(async function(){var ab=new Uint8Array(await window.__blob.arrayBuffer());return {size:window.__blob.size,type:window.__blob.type,magic:Array.from(ab.slice(0,4)),dl:window.__dl}})()`);
ck('F5 离线导出 PNG 有效', offPng.type === 'image/png' && offPng.size > 40000 && offPng.magic.join(',') === '137,80,78,71' && /时间胶囊-小禾-\d{8}\.png/.test(offPng.dl[0].download), JSON.stringify({ size: offPng.size, dl: offPng.dl }));
const offIdx = await p4.eval(`JSON.parse(localStorage.getItem('saig33.v1')||'[]')`);
ck('F6 离线本机索引保存 1 条', offIdx.length === 1 && !!offIdx[0].pack.ct, 'n=' + offIdx.length);
await p4.eval(`document.querySelector('#nav [data-go="list"]').click()`); await sleep(500);
ck('F7 离线我的胶囊可读', (await p4.eval(`document.querySelectorAll('#capsuleList .cap-item').length`)) === 1 && (await p4.eval(`document.querySelector('#capsuleList .cap-name').textContent`)) === '小禾');
await p4.close();

/* ============================ G: 手机 390×844 ============================ */
const p5 = await launch({ width: 390, height: 844, port: 9375 });
await p5.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
async function mobCheck(tag) {
  const m = await p5.eval(`(function(){return {sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, errs:window.__errs.length}})()`);
  ck(tag, m.sw <= m.cw + 1 && m.errs === 0, JSON.stringify(m));
  return m;
}
await p5.goto(BASE, 1000);
await mobCheck('G1 手机首页无横向溢出');
ck('G2 手机首页导航 5 项', (await p5.eval(`document.querySelectorAll('#nav [data-go]').length`)) === 5);
await p5.goto(BASE + '?demo=chat&sample=acheng&step=3&elapsed=84', 900);
await mobCheck('G3 手机对话无横向溢出');
ck('G4 手机对话当前问题在视口内', await p5.eval(`(function(){var r=document.getElementById('chatQuestion').getBoundingClientRect();return r.width>100 && r.left>=0 && r.right<=innerWidth+1 && document.getElementById('chatInput').getBoundingClientRect().top < innerHeight;})()`));
await p5.goto(BASE + '?demo=review&sample=xiaoman&elapsed=151', 900);
await mobCheck('G5 手机 review 无横向溢出');
await p5.goto(BASE + '?demo=capsule&sample=acheng', 900);
await mobCheck('G6 手机 result 无横向溢出');
ck('G7 手机 result 卡片可见', (await p5.eval(`(function(){var r=document.getElementById('resCard').getBoundingClientRect();return r.width>200 && r.height>280;})()`)));
await p5.close();

const summary = { ts: new Date().toISOString(), ms: Date.now() - t0, pass, fail, results };
writeFileSync(resolve(ROOT, 'scripts', 'e2e-result.json'), JSON.stringify(summary, null, 2));
console.log(`RESULT pass=${pass} fail=${fail} ms=${summary.ms}`);
process.exit(fail ? 1 : 0);
