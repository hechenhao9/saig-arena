// SAIG32-bagong · 端到端验收（headless Edge / CDP，零依赖）
// 运行：node scripts/e2e.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const indexUrl = pathToFileURL(path.join(root, 'index.html')).href;
const tmpDir = path.join(here, 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const results = [];
function check(name, pass, evidence) {
  results.push({ name, pass: !!pass, evidence: String(evidence == null ? '' : evidence).slice(0, 500) });
  console.log((pass ? 'PASS ' : 'FAIL ') + name + ' — ' + String(evidence == null ? '' : evidence).slice(0, 180));
}

const page = await launch({ width: 1440, height: 900, port: 9341 });
let fatal = null;
try {
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__errs = []; window.addEventListener('error', e => window.__errs.push(String(e.message))); window.addEventListener('unhandledrejection', e => window.__errs.push(String(e.reason && e.reason.message || e.reason)));`
  });
  await page.goto(indexUrl, 900);

  // ---------- 基础与引擎 ----------
  const basics = await page.eval(`(() => ({
    title: document.title, n: BGH.QA.length, sources: BGH.SOURCES.length, test: BGH.runSelfTest(),
    tabs: document.querySelectorAll('.tabs [role="tab"]').length,
    tips: document.querySelectorAll('#todayCard').length,
    lang: document.documentElement.lang
  }))()`);
  check('E1 引擎自测 20/20', basics.test.passed === 20 && basics.test.total === 20, JSON.stringify({ passed: basics.test.passed, total: basics.test.total, corpus: basics.test.corpus, self: basics.test.self }));
  check('E0 题库 40 + 出处 6 + 五个标签', basics.n === 40 && basics.sources === 6 && basics.tabs === 5, JSON.stringify({ n: basics.n, sources: basics.sources, tabs: basics.tabs, title: basics.title }));

  // ---------- 20 题逐条走 UI ----------
  const test20 = await page.eval(`BGH.TEST20`);
  let uiPass = 0; const uiFails = [];
  for (let i = 0; i < test20.length; i++) {
    const t = test20[i];
    const lang = /^[A-Za-z]/.test(t.q) ? 'en' : 'zh';
    const current = await page.eval(`document.documentElement.getAttribute('data-lang')`);
    if (current !== lang) { await page.click(`[data-lang-btn="${lang}"]`); await sleep(120); }
    await page.eval(`(() => { const inp = document.querySelector('#askInput'); inp.value = ${JSON.stringify(t.q)}; inp.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#askForm').requestSubmit(); return true; })()`);
    let ok = false;
    for (let k = 0; k < 30; k++) {
      await sleep(80);
      const got = await page.eval(`(() => { const els = document.querySelectorAll('.msg.bot[data-entry]'); return els.length ? els[els.length - 1].getAttribute('data-entry') : ''; })()`);
      if (got === t.id) { ok = true; break; }
    }
    if (ok) uiPass++; else uiFails.push(t.q + ' → ' + t.id);
  }
  check('E2 UI 逐题 20/20（含中英各 10 题）', uiPass === 20, `passed ${uiPass}/20${uiFails.length ? ' · fails: ' + uiFails.join(' ; ') : ''}`);
  await page.click('[data-lang-btn="zh"]'); await sleep(150);

  // ---------- 问答库 / 语言 ----------
  await page.click('#tab-library'); await sleep(200);
  const libN = await page.eval(`document.querySelectorAll('#libGrid .qa-card').length`);
  check('E3 问答库 40 张卡片', libN === 40, `qa-card=${libN}`);
  await page.click('[data-lang-btn="en"]'); await sleep(200);
  const enState = await page.eval(`({ lang: document.documentElement.lang, cards: document.querySelectorAll('#libGrid .qa-card').length, enText: (document.querySelector('#libGrid .qa-card p') || {}).textContent || '' })`);
  const enHasEn = await page.eval(`!!document.querySelector('#libGrid .qa-card .qa-en, #libGrid .qa-card [lang="en"], #libGrid .qa-card .en') && /check-in|breakfast|building/i.test(document.querySelector('#libGrid').textContent)`);
  check('E4 切英文：界面与问答库同步', enState.lang === 'en' && enState.cards === 40 && enHasEn, JSON.stringify({ lang: enState.lang, cards: enState.cards, enHasEn }));
  await page.click('[data-lang-btn="zh"]'); await sleep(150);

  // ---------- 转人工 + 持久化 ----------
  await page.click('#tab-chat'); await sleep(150);
  await page.eval(`(() => { const inp = document.querySelector('#askInput'); inp.value = '凌晨到店还有人吗'; inp.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#askForm').requestSubmit(); return true; })()`);
  await sleep(700);
  await page.eval(`(() => { const bs = document.querySelectorAll('.msg.bot[data-entry] [data-act="handoff"]'); (bs[bs.length-1] || document.querySelector('.btn-handoff')).click(); return true; })()`);
  await page.waitFor(`!document.querySelector('#handoffModal').hidden`);
  await page.eval(`(() => { const r = document.querySelector('#hfRoom'); r.value = '305'; r.dispatchEvent(new Event('input', {bubbles:true})); const n = document.querySelector('#hfNote'); n.value = '客人凌晨 1 点到店'; n.dispatchEvent(new Event('input', {bubbles:true})); return true; })()`);
  const prevText = await page.eval(`document.querySelector('#hfPreview').textContent`);
  await page.click('[data-act="createTicket"]'); await sleep(300);
  await page.waitFor(`!document.querySelector('#hfSuccess').hidden`);
  const ticketNo = await page.eval(`document.querySelector('#hfNo').textContent`);
  await page.click('#hfSuccess [data-act="viewDesk"]'); await sleep(300);
  const deskHas = await page.eval(`document.querySelector('#ticketList').textContent.includes('305')`);
  check('E5 一键转人工：预览→转接单→前台工作台', /BG-/.test(ticketNo) && deskHas, `ticketNo=${ticketNo} · previewHas305=${/305/.test(prevText)} · deskHas305=${deskHas}`);
  await page.goto(indexUrl, 700);
  await page.click('#tab-desk'); await sleep(250);
  const persisted = await page.eval(`document.querySelector('#ticketList').textContent.includes('305') && JSON.parse(localStorage.getItem('bgh.tickets.v1') || '[]').length >= 1`);
  check('E5b 刷新后转接单仍在', persisted, `tickets=${await page.eval(`JSON.parse(localStorage.getItem('bgh.tickets.v1') || '[]').length`)}`);

  // ---------- 隐私 ----------
  await page.click('#tab-chat'); await sleep(120);
  const idNo = '420102199001011234';
  await page.eval(`(() => { const inp = document.querySelector('#askInput'); inp.value = '我的身份证号是 ${idNo}，帮我登记'; inp.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#askForm').requestSubmit(); return true; })()`);
  await sleep(700);
  const priv = await page.eval(`(() => ({
    bubble: !!document.querySelector('.msg.bot .bot-bubble.privacy'),
    stored: (localStorage.getItem('bgh.log.v1') || '') + (localStorage.getItem('bgh.tickets.v1') || ''),
    fields: Array.from(document.querySelectorAll('input,textarea')).map(e => (e.id || '') + '|' + (e.name || '') + '|' + (e.type || '') + '|' + (e.placeholder || ''))
  }))()`);
  const idField = priv.fields.filter(f => /passport|idcard|id-number|身份证|护照|证件/i.test(f));
  check('E6 隐私红线：证件号不落盘、无证件采集字段', priv.bubble && !priv.stored.includes(idNo) && idField.length === 0, `privacyBubble=${priv.bubble} · leaked=${priv.stored.includes(idNo)} · idFields=${idField.length}`);

  // ---------- 空输入 / 超长输入 ----------
  await page.eval(`(() => { const inp = document.querySelector('#askInput'); inp.value = ''; inp.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#askForm').requestSubmit(); return true; })()`);
  await sleep(150);
  const emptyState = await page.eval(`({ invalid: document.querySelector('#askForm').classList.contains('invalid'), hint: document.querySelector('#askHint').textContent })`);
  check('E7a 空输入：提示且不发送', emptyState.invalid && emptyState.hint.length > 0, JSON.stringify(emptyState));
  const longText = '请问'.repeat(260);
  const beforeLogs = await page.eval(`JSON.parse(localStorage.getItem('bgh.log.v1') || '[]').length`);
  await page.eval(`(() => { const inp = document.querySelector('#askInput'); inp.value = ${JSON.stringify(longText)}; inp.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#askForm').requestSubmit(); return true; })()`);
  await sleep(700);
  const longState = await page.eval(`(() => { const logs = JSON.parse(localStorage.getItem('bgh.log.v1') || '[]'); const last = logs[logs.length - 1] || {}; return { logs: logs.length, qlen: (last.q || '').length, errs: window.__errs.length }; })()`);
  check('E7b 超长输入：截断到 300 字且不崩溃', longState.logs === beforeLogs + 1 && longState.qlen <= 120 && longState.errs === 0, JSON.stringify(longState));

  // ---------- R7：今天的新发现 / 快捷键 / 对照 / 复制 / 上次问过 ----------
  const r7a = await page.eval(`(() => ({ tip: document.querySelector('#todayTip').textContent, n: document.querySelector('#todayN').textContent, idx: localStorage.getItem('bgh.tips.v1') }))()`);
  await page.click('#nextTipBtn'); await sleep(150);
  const r7b = await page.eval(`({ tip: document.querySelector('#todayTip').textContent, n: document.querySelector('#todayN').textContent, idx: localStorage.getItem('bgh.tips.v1') })`);
  check('R7-1 今天的新发现：轮换并记住', r7a.tip.length > 10 && r7b.tip !== r7a.tip && r7b.n !== r7a.n && r7b.idx !== null, JSON.stringify({ before: r7a.n, after: r7b.n, idx: r7b.idx, tip: r7b.tip.slice(0, 40) }));
  await page.goto(indexUrl, 700);
  const r7c = await page.eval(`({ n: document.querySelector('#todayN').textContent, idx: localStorage.getItem('bgh.tips.v1') })`);
  check('R7-1b 刷新后仍停在上一条发现', r7c.n === r7b.n && r7c.idx === r7b.idx, JSON.stringify(r7c));
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', text: '?' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '?' });
  await sleep(200);
  const keysOpen = await page.eval(`!document.querySelector('#keysModal').hidden && document.querySelectorAll('#keysModal .keyrow').length`);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(200);
  const keysClosed = await page.eval(`document.querySelector('#keysModal').hidden`);
  check('R7-2 按 ? 打开功能地图、Esc 关闭', keysOpen >= 5 && keysClosed, `keyrows=${keysOpen} · closed=${keysClosed}`);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '2', text: '2' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '2' });
  await sleep(200);
  const tab2 = await page.eval(`document.querySelector('#tab-library').getAttribute('aria-selected')`);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'l', text: 'l' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'l' });
  await sleep(200);
  const langAfter = await page.eval(`document.documentElement.lang`);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'l', text: 'l' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'l' });
  await sleep(150);
  check('R7-2b 数字键切标签、L 切语言', tab2 === 'true' && langAfter === 'en', `tab2=${tab2} · langAfterL=${langAfter}`);
  await page.click('#tab-chat'); await sleep(150);
  await page.eval(`(() => { const inp = document.querySelector('#askInput'); inp.value = '这栋楼什么时候建的？'; inp.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#askForm').requestSubmit(); return true; })()`);
  await sleep(700);
  await page.eval(`(() => { const b = document.querySelector('.msg.bot[data-entry] [data-act="otherLang"]'); if (b) b.click(); return !!b; })()`);
  await sleep(150);
  const altEl = await page.eval(`(() => { const a = document.querySelectorAll('.alt-answer'); return a.length ? a[a.length-1].textContent : ''; })()`);
  check('R7-3 对照另一种语言：答案下方出现英文原文', altEl.length > 20, altEl.slice(0, 70));
  await page.eval(`(() => { const bs = document.querySelectorAll('.msg.bot[data-entry] [data-act="copyAns"]'); if (bs.length) bs[bs.length-1].click(); return bs.length; })()`);
  await sleep(400);
  const copyToast = await page.eval(`document.querySelector('#toast').textContent`);
  await page.click('[data-act="copySsid"]'); await sleep(400);
  const wifiToast = await page.eval(`document.querySelector('#toast').textContent`);
  check('R7-4 复制答案 / 复制 WiFi 均有反馈', /复制/.test(copyToast) && /BagongHouse-Guest/.test(wifiToast), `copy="${copyToast}" · wifi="${wifiToast}"`);
  const recent = await page.eval(`document.querySelectorAll('#quick .chip-recent').length`);
  check('R7-5 上次问过：快捷芯片复用', recent >= 1, `recentChips=${recent}`);
  const chips = await page.eval(`Array.from(document.querySelectorAll('.msg.bot[data-entry] .src-chip')).map(a => a.getAttribute('href') + '|' + a.getAttribute('target') + '|' + a.getAttribute('rel'))`);
  check('R7-6 出处芯片直达原始报道（新窗口 + noopener）', chips.length >= 1 && chips.every(h => /^https:\/\//.test(h) && h.includes('_blank') && h.includes('noopener')), JSON.stringify(chips));
  await page.click('#tab-desk'); await sleep(250);
  await page.click('[data-act="rerun"]'); await sleep(300);
  const selfText = await page.eval(`document.querySelector('#selfTest').textContent.replace(/\s+/g, ' ')`);
  check('R7-7 现场质量自检可复跑：20/20 · 40/40 · 6/6', /20 \/ 20/.test(selfText) && /40 \/ 40/.test(selfText) && /6 \/ 6/.test(selfText), selfText.slice(0, 140));
  await page.click('#tab-chat'); await sleep(150);

  // ---------- 手机溢出 ----------
  await page.resize(390, 844);
  const overflow = [];
  for (const id of ['chat', 'library', 'sources', 'desk', 'diy']) {
    await page.click('#tab-' + id); await sleep(240);
    const o = await page.eval(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, id: '${id}' })`);
    if (o.sw > o.iw + 1) overflow.push(o.id + ':' + o.sw + '>' + o.iw);
  }
  check('E8 手机 390px 五个面板无横向溢出', overflow.length === 0, overflow.length ? overflow.join(' ; ') : 'all 5 tabs fit');
  await page.resize(1440, 900);

  // ---------- DIY：配置 ----------
  await page.click('#tab-diy'); await sleep(200);
  const setCfg = async (key, val) => page.eval(`(() => { const el = document.querySelector('#panel-diy [data-cfg="${key}"]'); el.value = ${JSON.stringify(val)}; el.dispatchEvent(new Event('input', {bubbles:true})); return el.value; })()`);
  await setCfg('brandZh', '汉口测试驿站');
  await setCfg('brandEn', 'Hankou Test House');
  await setCfg('logoText', '测');
  await setCfg('primary', '#1f5f6b');
  await setCfg('heroZh', '测试主标题：一栋红楼');
  await sleep(200);
  const cfgApplied = await page.eval(`(() => ({ brand: document.querySelector('#brandName').textContent, seal: document.querySelector('#brandSeal').textContent, hero: document.querySelector('#heroZh').textContent, brick: getComputedStyle(document.documentElement).getPropertyValue('--brick').trim(), title: document.title, saved: !!localStorage.getItem('bgh.config.v1') }))()`);
  check('D1a 改品牌名/Logo/主色/主标题即时生效', cfgApplied.brand === '汉口测试驿站' && cfgApplied.seal === '测' && cfgApplied.hero.startsWith('测试主标题') && cfgApplied.brick === '#1f5f6b' && cfgApplied.title.includes('汉口测试驿站'), JSON.stringify(cfgApplied));
  await page.goto(indexUrl, 700);
  const cfgPersist = await page.eval(`(() => ({ brand: document.querySelector('#brandName').textContent, seal: document.querySelector('#brandSeal').textContent, brick: getComputedStyle(document.documentElement).getPropertyValue('--brick').trim(), cfg: JSON.parse(localStorage.getItem('bgh.config.v1') || '{}') }))()`);
  check('D1b 刷新后配置仍在', cfgPersist.brand === '汉口测试驿站' && cfgPersist.seal === '测' && cfgPersist.brick === '#1f5f6b', JSON.stringify({ brand: cfgPersist.brand, seal: cfgPersist.seal, brick: cfgPersist.brick }));
  await page.click('#tab-diy'); await sleep(200);
  const resetBtnSel = await page.eval(`(() => { const b = document.querySelector('#panel-diy [data-act="resetCfg"]'); return b ? b.getAttribute('data-act') : ''; })()`);
  if (resetBtnSel) { await page.click('#panel-diy [data-act="resetCfg"]'); await sleep(200); }
  const cfgReset = await page.eval(`({ brand: document.querySelector('#brandName').textContent, brick: getComputedStyle(document.documentElement).getPropertyValue('--brick').trim() })`);
  check('D1c 恢复默认：品牌名与主色回到初始', cfgReset.brand === '巴公房子' && cfgReset.brick === '#9b3a2b', JSON.stringify(cfgReset));

  // ---------- DIY：换数据 ----------
  const badCsv = path.join(tmpDir, 'bad.csv');
  fs.writeFileSync(badCsv, '\uFEFFid,cat,demo,src,question_zh,question_en,answer_zh,answer_en,keywords_zh,keywords_en\r\nbad1,nope,maybe,S9,问,Ask,答,Answer,关键词,keyword\r\n', 'utf8');
  async function setFile(p) {
    const doc = await page.send('DOM.getDocument', { depth: 1 });
    const q = await page.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#diyFile' });
    await page.send('DOM.setFileInputFiles', { files: [p], nodeId: q.nodeId });
  }
  await setFile(badCsv); await sleep(500);
  const badReport = await page.eval(`({ report: document.querySelector('#diyReport').textContent, cls: document.querySelector('#diyReport').className, n: BGH.QA.length, btnDisabled: document.querySelector('#importBtn').disabled })`);
  check('D2 非法 CSV：逐字段报错、原题库不动', /校验未通过/.test(badReport.report) && /第 2 行/.test(badReport.report) && /cat/.test(badReport.report) && /src/.test(badReport.report) && badReport.n === 40 && badReport.btnDisabled, JSON.stringify({ report: badReport.report.slice(0, 140), n: badReport.n, disabled: badReport.btnDisabled }));
  const goodCsv = path.join(tmpDir, 'good.csv');
  fs.writeFileSync(goodCsv, '\uFEFFid,cat,demo,src,question_zh,question_en,answer_zh,answer_en,keywords_zh,keywords_en\r\nsample_built,history,false,S1,这栋楼什么时候建成的？,When was this building completed?,巴公房子建成于 1910 年（S1）。,Bagong House was completed in 1910 (S1).,建成|哪年|什么时候,built|completed|when\r\nsample_hello,stay,true,,前台几点有人？,When is the front desk staffed?,演示条目：前台 24 小时有人（示例口径）。,Sample entry: the front desk is staffed 24 hours (sample wording).,前台|几点,front desk|staffed\r\n', 'utf8');
  await setFile(goodCsv); await sleep(500);
  const goodReport = await page.eval(`({ report: document.querySelector('#diyReport').textContent, btnDisabled: document.querySelector('#importBtn').disabled })`);
  await page.click('#importBtn'); await sleep(250);
  const pinShown = await page.eval(`!document.querySelector('#pinModal').hidden`);
  await page.eval(`(() => { document.querySelector('#pinInput').value = '1910'; document.querySelector('#pinForm').requestSubmit(); return true; })()`);
  await sleep(400);
  const imported = await page.eval(`({ n: BGH.QA.length, src: document.querySelector('#diyDataset').textContent, cards: (document.querySelector('#tab-library').click(), 0) })`);
  await sleep(250);
  const libAfter = await page.eval(`document.querySelectorAll('#libGrid .qa-card').length`);
  await page.click('#tab-chat'); await sleep(200);
  await page.eval(`(() => { const inp = document.querySelector('#askInput'); inp.value = '这栋楼什么时候建成的？'; inp.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#askForm').requestSubmit(); return true; })()`);
  await sleep(700);
  const customAnswer = await page.eval(`(() => { const els = document.querySelectorAll('.msg.bot[data-entry]'); return els.length ? els[els.length - 1].getAttribute('data-entry') : ''; })()`);
  await page.goto(indexUrl, 700);
  const persistedCustom = await page.eval(`({ n: BGH.QA.length, src: JSON.parse(localStorage.getItem('bgh.qa.v1') || 'null') ? 'saved' : 'none' })`);
  check('D3 导入自己的 CSV：校验通过→PIN→2 条生效→刷新保留', /校验通过：2 条/.test(goodReport.report) && !goodReport.btnDisabled && pinShown && imported.n === 2 && libAfter === 2 && customAnswer === 'sample_built' && persistedCustom.n === 2, JSON.stringify({ report: goodReport.report.slice(0, 60), pinShown, imported: imported.n, libAfter, customAnswer, persisted: persistedCustom }));
  // 错误 PIN 拒绝
  await page.click('#tab-diy'); await sleep(200);
  await page.click('#panel-diy [data-act="resetQA"]'); await sleep(250);
  await page.eval(`(() => { document.querySelector('#pinInput').value = '0000'; document.querySelector('#pinForm').requestSubmit(); return true; })()`);
  await sleep(250);
  const wrongPin = await page.eval(`({ err: document.querySelector('#pinErr').textContent, open: !document.querySelector('#pinModal').hidden, n: BGH.QA.length })`);
  check('D4a 错误 PIN 被拒，题库不变', /不正确/.test(wrongPin.err) && wrongPin.open && wrongPin.n === 2, JSON.stringify(wrongPin));
  await page.eval(`(() => { document.querySelector('#pinInput').value = '1910'; document.querySelector('#pinForm').requestSubmit(); return true; })()`);
  await sleep(400);
  const restored = await page.eval(`({ n: BGH.QA.length, modalHidden: document.querySelector('#pinModal').hidden })`);
  check('D4b 正确 PIN 恢复默认 40 条题库', restored.n === 40 && restored.modalHidden, JSON.stringify(restored));

  // ---------- 一键演示 / 一键导出 ----------
  await page.goto(indexUrl, 700);
  const beforeTickets = await page.eval(`JSON.parse(localStorage.getItem('bgh.tickets.v1') || '[]').length`);
  const t0 = Date.now();
  await page.click('#oneDemoBtn');
  const lockedNow = await page.eval(`document.querySelector('#oneDemoBtn').disabled`);
  let status = '';
  for (let i = 0; i < 50; i++) {
    await sleep(100);
    status = await page.eval(`document.querySelector('#oneClickStatus').textContent`);
    if (/④ 完成/.test(status)) break;
  }
  const elapsed = Date.now() - t0;
  await sleep(150);
  const oneState = await page.eval(`({ status: document.querySelector('#oneClickStatus').textContent, btn: document.querySelector('#oneDemoBtn').disabled, tickets: JSON.parse(localStorage.getItem('bgh.tickets.v1') || '[]').length, deskTab: document.querySelector('#tab-desk').getAttribute('aria-selected') })`);
  check('D5 一键演示：防连点、≤3 秒出结果、生成转接单', lockedNow && /④ 完成/.test(oneState.status) && elapsed <= 3000 && oneState.btn === false && oneState.tickets === beforeTickets + 1, `elapsed=${elapsed}ms · locked=${lockedNow} · tickets ${beforeTickets}→${oneState.tickets} · status="${oneState.status}"`);
  await page.eval(`(() => { window.__blob = null; window.URL.createObjectURL = b => { window.__blob = b; return 'blob:stub'; }; window.URL.revokeObjectURL = () => {}; HTMLAnchorElement.prototype.click = function () {}; return true; })()`);
  await page.click('#tab-diy'); await sleep(200);
  await page.click('[data-act="exportAll"]'); await sleep(300);
  const exportState = await page.eval(`(async () => { const st = document.querySelector('#oneClickStatus').textContent; const t = window.__blob ? await window.__blob.text() : ''; let j = null; try { j = JSON.parse(t); } catch (e) {} return { st, len: t.length, keys: j ? Object.keys(j) : [], logs: j ? j.logs.length : -1, tickets: j ? j.tickets.length : -1, hasPin: j ? ('pin' in j.config) : null, count: j ? j.datasetCount : -1 }; })()`);
  check('D6 一键导出使用记录 JSON（不含 PIN）', /已导出/.test(exportState.st) && exportState.len > 100 && exportState.hasPin === false && exportState.logs >= 1 && exportState.tickets >= 1, JSON.stringify(exportState));

  // ---------- 外链与脚本错误 ----------
  const reqs = page.requests.filter(u => !/^(file:|data:|blob:|about:)/.test(u));
  check('E9 零外链请求（断网可跑）', reqs.length === 0, reqs.length ? reqs.slice(0, 5).join(' ; ') : 'requests=' + page.requests.length + ', all local');
  const errs = await page.eval(`window.__errs`);
  check('E10 全程零 JS 异常', Array.isArray(errs) && errs.length === 0, JSON.stringify(errs));
} catch (e) {
  fatal = e;
  check('FATAL 测试脚本异常', false, (e && e.stack || String(e)).slice(0, 600));
} finally {
  try { await page.close(); } catch { /* ignore */ }
}

const passed = results.filter(r => r.pass).length;
const report = { at: new Date().toISOString(), passed, total: results.length, results, fatal: fatal ? String(fatal && fatal.message || fatal) : null };
fs.writeFileSync(path.join(here, 'e2e-report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(`\n==== ${passed}/${results.length} PASSED · ${fatal ? 'FATAL' : 'DONE'} ====`);
process.exit(fatal || passed !== results.length ? 1 : 0);
