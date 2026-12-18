// SAIG #31 端到端验收：Edge headless + CDP，file:// 离线运行
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const base = pathToFileURL(path.join(root, 'index.html')).href;
const results = [];
function check(id, name, ok, detail) {
  results.push({ id, name, ok: !!ok, detail: detail == null ? '' : String(detail).slice(0, 400) });
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + name + (detail != null ? ' :: ' + String(detail).slice(0, 150) : ''));
}

const page = await launch({ width: 1440, height: 900, port: 9361 });
await page.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__errs=[]; window.addEventListener('error', function(e){window.__errs.push(String(e.message||e.error));});
  window.addEventListener('unhandledrejection', function(e){window.__errs.push('rej:'+String(e.reason));});
  (function(){ var ce=console.error; console.error=function(){ window.__errs.push(Array.prototype.join.call(arguments,' ')); ce.apply(console,arguments); }; })();`
});

try {
  await page.goto(base, 400);

  // ---------- A 首页 ----------
  const home = await page.eval(`({h1:(document.querySelector('#view-home h1')||{}).textContent||'', presc:(document.getElementById('homePresc')||{}).textContent||'', cards:document.querySelectorAll('#homeSamples .sample-card').length, nav:document.querySelectorAll('#nav button').length, view:window.SAIG31.state().view, legal:(document.querySelector('.site-foot')||{}).textContent||'', errs:window.__errs.slice()})`);
  check('A1', '首页主标题为“十个问题，二十分钟…”', home.h1.includes('十个问题') && home.h1.includes('二十分钟'), home.h1);
  check('A2', '首页样例处方渲染（华辰精密）', home.presc.includes('华辰精密') && home.presc.includes('虚构'), home.presc.slice(0, 60));
  check('A3', '首页 3 张样例卡', home.cards === 3, home.cards);
  check('A4', '5 个导航入口', home.nav === 5, home.nav);
  check('A5', '页脚标注虚构样例与模拟', home.legal.includes('虚构'), home.legal.slice(0, 80));
  check('A6', '首页无 JS 错误', home.errs.length === 0, JSON.stringify(home.errs));

  // ---------- B 真实对话（10 问，混合打字与点选） ----------
  await page.eval(`(function(){ var el=document.getElementById('companyInput'); el.value='青禾测试公司'; document.getElementById('btnStart').click(); })()`);
  await sleep(250);
  let st = await page.eval(`window.SAIG31.state()`);
  check('B1', '点开始进入对话，10 问中的第 1 问', st.view === 'chat' && st.active === true && st.qIndex === 0 && st.name === '青禾测试公司', JSON.stringify({ view: st.view, active: st.active, q: st.qIndex }));
  const q1 = await page.eval(`({q:(document.querySelector('#chatMsgs .bubble')||{}).textContent||'', timer:document.getElementById('chatTimer').textContent, bar:(document.getElementById('chatBar').style.width||'')})`);
  check('B2', '第 1 问为行业题，计时未启动', q1.q.includes('哪个行业') && q1.timer === '00:00' && q1.bar === '0%', JSON.stringify(q1));

  await page.eval(`document.querySelector('#chatAsk .opt[data-v="manufacturing"]').click()`);
  await sleep(250);
  const after1 = await page.eval(`({st:window.SAIG31.state(), timer:document.getElementById('chatTimer').textContent, msgs:document.querySelectorAll('#chatMsgs .msg').length})`);
  check('B3', '点选“制造业”后进入第 2 问，计时开始', after1.st.qIndex === 1 && after1.st.answers.industry === 'manufacturing' && after1.timer !== '00:00' && after1.msgs === 3, JSON.stringify({ q: after1.st.qIndex, timer: after1.timer, msgs: after1.msgs }));

  // 识别失败：不推进，给出提示
  await page.eval(`(function(){ var el=document.getElementById('chatInput'); el.value='嗯嗯嗯嗯'; document.getElementById('chatSend').click(); })()`);
  await sleep(150);
  const bad = await page.eval(`({err:(document.getElementById('chatErr')||{}).textContent||'', q:window.SAIG31.state().qIndex})`);
  check('B4', '打字无法识别时停在原题并提示', bad.q === 1 && bad.err.includes('没识别出'), JSON.stringify(bad));

  await page.eval(`(function(){ var el=document.getElementById('chatInput'); el.value='三百人'; document.getElementById('chatSend').click(); })()`);
  await sleep(150);
  st = await page.eval(`window.SAIG31.state()`);
  check('B5', '打字“三百人”识别为 201–1000 人', st.qIndex === 2 && st.answers.size === 's1000', JSON.stringify(st.answers));

  await page.eval(`document.querySelector('#chatAsk .opt[data-v="quote"]').click()`);
  await sleep(150);
  st = await page.eval(`window.SAIG31.state()`);
  check('B6', '点选痛点“报价、方案书做得慢”', st.qIndex === 3 && st.answers.pain === 'quote', JSON.stringify(st.answers));

  await page.eval(`(function(){ var el=document.getElementById('chatInput'); el.value='每月大概300次'; document.getElementById('chatSend').click(); })()`);
  await sleep(150);
  st = await page.eval(`window.SAIG31.state()`);
  check('B7', '打字“每月大概300次”识别为 100–500 次', st.qIndex === 4 && st.answers.volume === 'v500', JSON.stringify(st.answers));

  await page.eval(`(function(){ var el=document.getElementById('chatInput'); el.value='资料散落在群聊和网盘里'; document.getElementById('chatSend').click(); })()`);
  await sleep(150);
  st = await page.eval(`window.SAIG31.state()`);
  check('B8', '打字“散落在群聊和网盘”识别为 scattered', st.qIndex === 5 && st.answers.data === 'scattered', JSON.stringify(st.answers));

  await page.eval(`document.querySelector('#chatAsk .opt[data-v="wecom"]').click()`);
  await sleep(120);
  await page.eval(`document.querySelector('#chatAsk .opt[data-v="readonly"]').click()`);
  await sleep(120);
  await page.eval(`document.querySelector('#chatAsk .opt[data-v="hybrid"]').click()`);
  await sleep(120);
  st = await page.eval(`window.SAIG31.state()`);
  check('B9', '三题点选：企微 / 只读接口 / 混合边界', st.qIndex === 8 && st.answers.platform === 'wecom' && st.answers.systems === 'readonly' && st.answers.boundary === 'hybrid', JSON.stringify({ q: st.qIndex, a: st.answers }));

  const side = await page.eval(`({rows:document.querySelectorAll('#pfRows .pf-row').length, cnt:document.getElementById('pfCount').textContent, comp:document.getElementById('pfCompany').textContent, done:Array.from(document.querySelectorAll('#pfRows .pf-row')).filter(function(r){return r.textContent.indexOf('待答')<0&&r.textContent.indexOf('正在回答')<0;}).length})`);
  check('B10', '右侧画像实时更新（8/10、公司名、已答 8 行）', side.rows === 10 && side.cnt === '8 / 10' && side.comp === '青禾测试公司' && side.done === 8, JSON.stringify(side));

  await page.eval(`(function(){ var el=document.getElementById('chatInput'); el.value='预算15万'; document.getElementById('chatSend').click(); })()`);
  await sleep(150);
  st = await page.eval(`window.SAIG31.state()`);
  check('B11', '打字“预算15万”识别为 5–15 万档', st.qIndex === 9 && st.answers.budget === 'b15', JSON.stringify(st.answers));

  const timing = await page.eval(`(function(){ var t0=performance.now(); document.querySelector('#chatAsk .opt[data-v="both"]').click(); var t1=performance.now(); return Math.max(0, Math.round(t1-t0)); })()`);
  await sleep(400);
  await page.waitFor("document.querySelector('#view-report.on') && document.querySelector('#reportBody .report')");
  st = await page.eval(`window.SAIG31.state()`);
  check('B12', '第 10 问答完自动进入报告页', st.view === 'report' && st.active === false && st.qIndex === 10 && st.reportId != null && st.reportSample === false, JSON.stringify({ view: st.view, q: st.qIndex, id: st.reportId }));

  // ---------- C 报告内容 ----------
  const rep = await page.eval(`(function(){
    var t=document.querySelector('.report').innerText||'';
    var q=function(s){return document.querySelector(s);};
    return {
      headline:(q('.hero-concl .hc-text')||{}).textContent||'',
      meta:(q('.rep-meta')||{}).innerText||'',
      agents:Array.prototype.map.call(document.querySelectorAll('.agent h3'),function(e){return e.textContent;}),
      snaps:Array.prototype.map.call(document.querySelectorAll('.snap'),function(e){return e.innerText.replace(/\\s+/g,' ');}),
      gateClass:q('.gate')?q('.gate').className:'',
      gateText:q('.gate')?q('.gate').innerText:'',
      srcCount:document.querySelectorAll('#reportBody .src').length,
      srcLinks:Array.prototype.map.call(document.querySelectorAll('#reportBody .src a'),function(a){return a.href;}),
      srcText:Array.prototype.map.call(document.querySelectorAll('#reportBody .src'),function(e){return e.innerText;}).join(' | '),
      total:q('.rep-table tr.total')?q('.rep-table tr.total').innerText:'',
      redlines:q('.redlines')?q('.redlines').innerText:'',
      banner:q('#repBanner')?q('#repBanner').textContent:'',
      bodyText:t,
      elapsed:window.SAIG31.state().elapsed
    };
  })()`);
  check('C1', '一句话结论以“先做「报价 / 方案书助手」”开头', rep.headline.startsWith('先做「报价') && rep.headline.includes('方案书助手'), rep.headline.slice(0, 80));
  check('C2', '报告编号格式 DX-日期-4位十六进制', /DX-\d{8}-[0-9A-F]{4}/.test(rep.meta), (rep.meta.match(/DX-\d{8}-[0-9A-F]{4}/) || [''])[0]);
  check('C3', '元信息显示 10/10 题与“真实作答”', rep.meta.includes('10 / 10') && rep.meta.includes('真实作答'), rep.meta.replace(/\s+/g, ' ').slice(0, 120));
  const genMsMatch = rep.meta.match(/本机生成耗时\s*(\d+)\s*ms/);
  check('C4', '10 题到报告生成 < 200 ms（实测毫秒）', !!genMsMatch && Number(genMsMatch[1]) < 200, 'gen=' + (genMsMatch ? genMsMatch[1] : 'n/a') + 'ms; click→report sync=' + timing + 'ms');
  check('C5', '样例标识为真实对话生成（非样例）', rep.banner.includes('真实对话生成') && !rep.banner.includes('虚构示例'), rep.banner);
  check('C6', '3 个智能体且顺序为 报价/知识库/工单', rep.agents.length === 3 && rep.agents[0].includes('报价') && rep.agents[1].includes('知识库') && rep.agents[2].includes('工单'), rep.agents.join(' | '));
  check('C7', '现状 10 项快照', rep.snaps.length === 10, rep.snaps.length);
  check('C8', '快照内容与回答一致（制造业 / 201–1000 / 报价 / 散落 / 企微）', rep.snaps.join(' ').includes('制造业') && rep.snaps.join(' ').includes('201–1000') && rep.snaps.join(' ').includes('报价') && rep.snaps.join(' ').includes('散落') && rep.snaps.join(' ').includes('企业微信'), rep.snaps.slice(0, 3).join(' | ').slice(0, 140));
  check('C9', '预算闸门出现且带档位样式', /gate\s+(ok|partial|tight|conflict|unknown)/.test(rep.gateClass) && rep.gateText.includes('预算'), rep.gateClass + ' · ' + rep.gateText.slice(0, 60));
  check('C10', '合计行有价格区间与工期', rep.total.includes('¥') && rep.total.includes('万') && rep.total.includes('–'), rep.total.replace(/\s+/g, ' ').slice(0, 140));
  check('C11', '两条公开依据且首条链接正确、已读/仅摘要标注', rep.srcCount === 2 && rep.srcLinks[0].includes('cloud.tencent.com/developer/article/2800705') && rep.srcText.includes('已读取全文') && rep.srcText.includes('仅搜索摘要'), rep.srcLinks.join(' | ').slice(0, 120));
  check('C12', '报告含“不承诺收益数字”红线', rep.redlines.includes('不承诺收益数字'), rep.redlines.replace(/\s+/g, ' ').slice(0, 80));
  check('C13', '正文无“提升 x% / 节省 x 万”类收益承诺', !/(?:提升|提高|节省|多赚|增收|降本)[^。；\n]{0,6}\d+\s*[%％]/.test(rep.bodyText), 'checked ' + rep.bodyText.length + ' chars');
  const e0 = rep.elapsed;
  await sleep(1300);
  const e1 = await page.eval(`window.SAIG31.state().elapsed`);
  check('C14', '报告生成后计时停止（1.3 秒后读数不变）', e0 === e1, e0 + ' → ' + e1);

  // ---------- D 下载 / 复制 / 打印 / 使用记录 ----------
  await page.eval(`(function(){ window.__dl=null; window.__dlName=''; var oc=URL.createObjectURL; URL.createObjectURL=function(b){ window.__dl=b; return oc.call(URL,b); }; HTMLAnchorElement.prototype.click=function(){ window.__dlName=this.download; }; })()`);
  await page.eval(`document.querySelector('[data-act="download"]').click()`);
  await sleep(300);
  const dl = await page.eval(`(async function(){ if(!window.__dl) return {ok:false}; var t=await window.__dl.text(); return {ok:true, size:window.__dl.size, type:window.__dl.type, name:window.__dlName, len:t.length, hasName:t.indexOf('青禾测试公司')>=0, hasNo:t.indexOf('不承诺收益数字')>=0, hasSource:t.indexOf('腾讯云开发者社区')>=0, hasPrice:t.indexOf('2,000')>=0, head:t.slice(0,40)}; })()`);
  check('D1', 'Markdown 下载 Blob 生成，文件名 .md', dl.ok && dl.type.startsWith('text/markdown') && dl.name.startsWith('AI转型诊断-') && dl.name.endsWith('.md'), JSON.stringify(dl).slice(0, 180));
  check('D2', '下载的 Markdown 含公司名 / 价格 / 来源 / 不承诺收益', dl.ok && dl.len > 3000 && dl.hasName && dl.hasNo && dl.hasSource && dl.hasPrice, JSON.stringify({ len: dl.len, name: dl.name }));

  const copyStub = await page.eval(`(function(){ try{ Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){ window.__copied=t; return Promise.resolve(); }}, configurable:true}); return 'own'; }catch(e){ try{ Object.defineProperty(Navigator.prototype,'clipboard',{get:function(){ return {writeText:function(t){ window.__copied=t; return Promise.resolve(); }}; }, configurable:true}); return 'proto'; }catch(e2){ return 'fail:'+e2.message; } } })()`);
  await page.eval(`document.querySelector('[data-act="copy"]').click()`);
  await sleep(350);
  const copied = await page.eval(`({len:window.__copied?window.__copied.length:0, stubOk:${JSON.stringify(copyStub)}})`);
  check('D3', '复制全文：clipboard 写入完整 Markdown', copied.len > 3000, JSON.stringify(copied));

  await page.eval(`(function(){ window.print=function(){ window.__printed=(window.__printed||0)+1; }; document.querySelector('[data-act="print"]').click(); })()`);
  await sleep(150);
  const printed = await page.eval(`window.__printed||0`);
  check('D4', '打印按钮调用 window.print（供另存 PDF）', printed === 1, printed);

  const logsState = await page.eval(`({n:window.SAIG31.state().logs, raw:(localStorage.getItem('saig31.log.v1')||'')})`);
  check('D5', '使用记录写入 localStorage（含生成/下载/复制/打印）', logsState.n >= 4 && logsState.raw.includes('生成报告') && logsState.raw.includes('下载') && logsState.raw.includes('复制') && logsState.raw.includes('打印'), 'n=' + logsState.n);

  await page.eval(`document.querySelector('#nav button[data-go="guide"]').click()`);
  await sleep(200);
  const guide = await page.eval(`({view:window.SAIG31.state().view, items:document.querySelectorAll('#guideLogs li').length, txt:(document.getElementById('guideLogs')||{}).innerText||''})`);
  check('D6', '使用说明页能看到最近使用记录', guide.view === 'guide' && guide.items >= 4 && guide.txt.includes('生成报告'), 'items=' + guide.items);

  // ---------- E 样例库 / 样例报告 / 重新诊断 / 价格依据页 ----------
  await page.eval(`document.querySelector('#nav button[data-go="samples"]').click()`);
  await sleep(200);
  const lib = await page.eval(`({view:window.SAIG31.state().view, cards:document.querySelectorAll('#sampleLib .lib-card').length, txt:document.getElementById('sampleLib').innerText})`);
  check('E1', '样例库 3 张虚构样例卡', lib.view === 'samples' && lib.cards === 3 && lib.txt.includes('虚构演示'), 'cards=' + lib.cards);

  await page.eval(`document.querySelector('#sampleLib [data-sample-open]').click()`);
  await sleep(250);
  const srep = await page.eval(`({st:window.SAIG31.state(), banner:document.getElementById('repBanner').textContent, agents:document.querySelectorAll('.agent').length, time:(document.querySelector('.rep-meta')||{}).innerText||''})`);
  check('E2', '打开样例报告：标记虚构样例、3 个智能体', srep.st.view === 'report' && srep.st.reportSample === true && srep.banner.includes('虚构示例') && srep.agents === 3, 'banner=' + srep.banner.slice(0, 40));
  check('E3', '样例报告元信息标“虚构演示数据”与用时', srep.time.includes('虚构演示数据') && /用时\s*\d{2}:\d{2}/.test(srep.time), srep.time.replace(/\s+/g, ' ').slice(0, 100));

  await page.eval(`document.querySelector('[data-act="rediagnose"]').click()`);
  await sleep(200);
  const again = await page.eval(`window.SAIG31.state()`);
  check('E4', '“重新诊断”回到 10 问起点', again.view === 'chat' && again.active === true && again.qIndex === 0 && Object.keys(again.answers).length === 0, JSON.stringify({ view: again.view, q: again.qIndex }));

  await page.eval(`document.querySelector('#nav button[data-go="price"]').click()`);
  await sleep(200);
  const price = await page.eval(`({view:window.SAIG31.state().view, txt:document.getElementById('view-price').innerText, links:Array.prototype.map.call(document.querySelectorAll('#view-price a'),function(a){return a.href;})})`);
  check('E5', '价格依据页：公式、公开来源链接、红线', price.view === 'price' && price.txt.includes('2,000') && price.txt.includes('腾讯云') && price.txt.includes('CSDN') && price.txt.includes('不承诺收益数字') && price.links.length >= 2, 'links=' + price.links.length);

  // ---------- F URL 回放（样例对话 / 样例报告 / 价格） ----------
  await page.goto(base + '?demo=chat&sample=qian&step=4&elapsed=47', 350);
  const demo = await page.eval(`({st:window.SAIG31.state(), banner:(document.getElementById('chatBanner')||{}).innerText||'', ben:getComputedStyle(document.getElementById('chatBanner')).display, q:(document.querySelector('#chatMsgs .msg:last-child .bubble')||{}).textContent||'', timer:document.getElementById('chatTimer').textContent})`);
  check('F1', '样例对话回放：栖岸便利 / 已填 4 问 / 用时 47 秒 / 横幅可见', demo.st.view === 'chat' && demo.st.qIndex === 4 && demo.st.elapsed === 47 && demo.ben !== 'none' && demo.banner.includes('样例回放') && demo.banner.includes('栖岸便利'), JSON.stringify({ q: demo.st.qIndex, el: demo.st.elapsed, ben: demo.ben }));
  check('F2', '回放显示第 5 问且计时冻结在 00:47', demo.q.includes('资料') && demo.timer === '00:47', demo.q.slice(0, 40) + ' | ' + demo.timer);
  await sleep(1100);
  const demo2 = await page.eval(`window.SAIG31.state().elapsed`);
  check('F3', '回放模式计时不继续走（1.1 秒后仍 47 秒）', demo2 === 47, demo2);

  await page.goto(base + '?sample=qinghe', 350);
  const qing = await page.eval(`({st:window.SAIG31.state(), agents:Array.prototype.map.call(document.querySelectorAll('.agent h3'),function(e){return e.textContent;}), banner:document.getElementById('repBanner').textContent})`);
  check('F4', '?sample=qinghe 直接打开清禾样例报告：知识库排第一', qing.st.view === 'report' && qing.st.reportSample === true && qing.agents[0].includes('知识库') && qing.banner.includes('虚构示例'), qing.agents.join(' | '));

  await page.goto(base + '?demo=price', 250);
  const p2 = await page.eval(`window.SAIG31.state().view`);
  check('F5', '?demo=price 直达价格依据页', p2 === 'price', p2);

  // ---------- G 移动端（390×844）布局 ----------
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.goto(base + '?demo=report&sample=huachen', 400);
  const mob = await page.eval(`({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, agents:document.querySelectorAll('.agent').length, errs:window.__errs.slice(), top:(document.querySelector('.topbar')||{}).getBoundingClientRect().height||0})`);
  check('G1', '手机 390 宽：报告页无横向溢出，3 个智能体', mob.sw <= 391 && mob.cw === 390 && mob.agents === 3, JSON.stringify({ sw: mob.sw, cw: mob.cw }));
  check('G2', '手机报告页无 JS 错误', mob.errs.length === 0, JSON.stringify(mob.errs));
  await page.goto(base + '?demo=chat&sample=huachen&step=5&elapsed=40', 400);
  const mobc = await page.eval(`({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, view:window.SAIG31.state().view, q:window.SAIG31.state().qIndex, errs:window.__errs.slice()})`);
  check('G3', '手机 390 宽：对话页无横向溢出、已填 5 问', mobc.sw <= 391 && mobc.cw === 390 && mobc.view === 'chat' && mobc.q === 5, JSON.stringify({ sw: mobc.sw, cw: mobc.cw, q: mobc.q }));
  check('G4', '手机对话页无 JS 错误', mobc.errs.length === 0, JSON.stringify(mobc.errs));
  const mobov = await page.eval(`Array.prototype.map.call(document.querySelectorAll('#view-chat *'),function(e){ var r=e.getBoundingClientRect(); return r.right>391.5? (e.className||e.tagName)+':'+Math.round(r.right):''; }).filter(Boolean).slice(0,6)`);
  check('G5', '手机对话页无越界元素', mobov.length === 0, JSON.stringify(mobov));

  const pass = results.filter(r => r.ok).length;
  const fail = results.length - pass;
  fs.writeFileSync(path.join(here, 'e2e-result.json'), JSON.stringify({ ts: new Date().toISOString(), pass, fail, timingMs: timing, results }, null, 2));
  console.log('RESULT pass=' + pass + ' fail=' + fail);
  if (fail) process.exitCode = 1;
} finally {
  await page.close();
}
