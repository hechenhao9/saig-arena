/* SAIG #31 企业 AI 转型快速诊断 · 应用层（原生 JS，单文件离线运行，零外部接口） */
(function () {
  'use strict';
  var E = window.DiagEngine;
  if (!E) { console.error('DiagEngine 未加载'); return; }

  var QUESTIONS = E.QUESTIONS;
  var LOG_KEY = 'saig31.log.v1';
  var DIY_KEY = 'saig31.diy.v1';
  var DATA_KEY = 'saig31.dataset.v1';
  var DISCOVERY_KEY = 'saig31.discovery.v1';
  var USAGE_KEY = 'saig31.usage.v1';
  var ACH_KEY = 'saig31.ach.v1';
  var Q_SHORT = { industry: '行业', size: '规模', pain: '最想解决', volume: '月频次', data: '资料在哪', platform: '平台', systems: '系统', boundary: '数据边界', budget: '预算', team: '协作' };
  var SNAP_LABEL = { industry: '行业', size: '规模', pain: '最想先解决', volume: '发生频次', data: '资料在哪', platform: '协作平台', systems: '业务系统', boundary: '数据边界', budget: '预算', team: '协作' };
  var BRAND_FIELDS = [
    ['brandName', 'diyBrandName', '品牌名称'], ['logoText', 'diyLogoText', 'Logo 文字'], ['orgName', 'diyOrgName', '单位 / 落款'],
    ['brandSub', 'diyBrandSub', '副标题'], ['tagline', 'diyTagline', '报告落款后缀'], ['heroLead', 'diyHeroLead', '首页导语'],
    ['footNote', 'diyFootNote', '页脚说明'], ['dataSource', 'diyDataSource', '数据来源说明']
  ];
  var PARAM_KEYS = ['unitLow', 'unitHigh', 'parLow', 'parHigh', 'eff', 'waitLow', 'waitHigh', 'taskLow', 'taskHigh', 'baseLow', 'baseHigh'];

  var S = {
    view: 'home', active: false, reporting: false,
    name: '', answers: {}, answerTexts: {}, qIndex: 0,
    startAt: null, elapsedBase: 0, timerId: null,
    demoFromSample: null, report: null, reportSource: '', reportCtx: null,
    cfg: { branding: E.defaultBranding(), pricing: E.getPricing(), adminPin: '' },
    dataset: { source: '', fileName: '', enterprises: [] },
    datasetBackup: null, packBusy: false, pinAction: null,
    usage: { days: 0, streak: 0, diagnosis: 0, reports: 0, imports: 0, packs: 0, diy: 0, lastDay: '' },
    ach: {}, discoveryIndex: 0,
    logs: []
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtLogTime(ts) {
    var d = new Date(ts);
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function toast(msg) {
    var box = document.getElementById('toastWrap'); if (!box) return;
    var el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2800);
  }

  /* ---------------- 计时 ---------------- */
  function currentElapsed() {
    var base = S.elapsedBase || 0;
    if (S.startAt) return base + Math.max(1, Math.round((Date.now() - S.startAt) / 1000));
    return base;
  }
  function tickTimer() {
    var t = E.fmtTime(currentElapsed());
    var ct = document.getElementById('chatTimer'); if (ct) ct.textContent = t;
    var tt = document.getElementById('topTimer'); if (tt && S.view === 'chat' && S.active) { tt.classList.remove('hide'); tt.textContent = t; }
  }
  function startTimer() { if (S.timerId) return; S.timerId = setInterval(tickTimer, 500); tickTimer(); }
  function stopTimer() { if (S.timerId) { clearInterval(S.timerId); S.timerId = null; } }

  /* ---------------- 使用记录（本地） ---------------- */
  function loadLogs() {
    try { var raw = localStorage.getItem(LOG_KEY); var a = raw ? JSON.parse(raw) : []; S.logs = Array.isArray(a) ? a.slice(-100) : []; }
    catch (e) { S.logs = []; }
  }
  function saveLogs() { try { localStorage.setItem(LOG_KEY, JSON.stringify(S.logs.slice(-100))); } catch (e) { /* 容量满或禁用时忽略 */ } }
  function addLog(kind, text) {
    S.logs.push({ t: Date.now(), k: kind, x: text || '' });
    if (S.logs.length > 100) S.logs = S.logs.slice(-100);
    saveLogs();
    if (S.view === 'guide') renderLogs();
  }
  function renderLogs() {
    var box = document.getElementById('guideLogs'); if (!box) return;
    if (!S.logs.length) {
      box.innerHTML = '<li class="log-empty">还没有使用记录。完成一次诊断、下载或打印后，这里会出现记录（只保存在本机浏览器）。</li>';
      return;
    }
    var rows = S.logs.slice(-12).reverse().map(function (e) {
      return '<li><span class="lt">' + esc(fmtLogTime(e.t)) + '</span><span class="lk">' + esc(e.k) + '</span><span>' + esc(e.x || '') + '</span></li>';
    }).join('');
    box.innerHTML = rows + '<li class="log-empty">共 ' + S.logs.length + ' 条，仅显示最近 12 条；只保存在本机浏览器，不上传。</li>';
  }
  function clearLogs() {
    S.logs = []; saveLogs(); renderLogs(); toast('已清空本机使用记录');
  }

  /* ---------------- DIY 配置 / 导入数据 / 品牌主题 ---------------- */
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function clip(s, n) { return String(s == null ? '' : s).trim().slice(0, n); }
  function defaultCfg() { return { branding: E.defaultBranding(), pricing: clone(E.DEFAULT_PRICING), adminPin: '' }; }
  function loadConfig() {
    var cfg = defaultCfg();
    try {
      var raw = localStorage.getItem(DIY_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          if (o.branding) cfg.branding = E.mergeBranding(o.branding);
          if (o.adminPin != null) cfg.adminPin = clip(o.adminPin, 12);
          if (o.pricing) {
            var r = E.configurePricing(o.pricing);
            if (r.ok) cfg.pricing = r.pricing; else E.resetPricing();
          }
        }
      }
    } catch (e) { try { E.resetPricing(); } catch (e2) { /* 忽略损坏的本机配置 */ } }
    S.cfg = cfg;
  }
  function saveConfig() {
    try { localStorage.setItem(DIY_KEY, JSON.stringify({ branding: S.cfg.branding, pricing: S.cfg.pricing, adminPin: S.cfg.adminPin })); }
    catch (e) { toast('本机存储已满或被禁用，本次修改仅在当前页面生效'); }
  }
  function normEnterprise(obj) {
    if (!obj || typeof obj !== 'object') return null;
    var name = clip(obj.name, 40); if (!name) return null;
    var src = obj.answers && typeof obj.answers === 'object' ? obj.answers : obj;
    var answers = {};
    for (var i = 0; i < QUESTIONS.length; i++) {
      var q = QUESTIONS[i]; var o = E.optOf(q.id, src[q.id]);
      if (!o) return null;
      answers[q.id] = o.v;
    }
    var es = Number(obj.elapsedSec); if (!isFinite(es) || es < 0) es = 0; if (es > 7200) es = 7200;
    return { name: name, answers: answers, elapsedSec: Math.round(es) };
  }
  function loadDataset() {
    S.dataset = { source: '', fileName: '', enterprises: [] };
    try {
      var raw = localStorage.getItem(DATA_KEY); if (!raw) return;
      var o = JSON.parse(raw); var list = o && Array.isArray(o.enterprises) ? o.enterprises : [];
      var ents = [];
      for (var i = 0; i < list.length && ents.length < 100; i++) { var e = normEnterprise(list[i]); if (e) ents.push(e); }
      if (ents.length) S.dataset = { source: 'import', fileName: clip(o.fileName || '本机导入数据', 80), enterprises: ents };
    } catch (e) { S.dataset = { source: '', fileName: '', enterprises: [] }; }
  }
  function saveDataset() {
    try {
      if (!S.dataset.enterprises.length) localStorage.removeItem(DATA_KEY);
      else localStorage.setItem(DATA_KEY, JSON.stringify({ fileName: S.dataset.fileName || '本机导入数据', enterprises: S.dataset.enterprises }));
    } catch (e) { toast('本机存储已满或被禁用，导入数据可能无法在刷新后保留'); }
  }
  function validHex(v) { return /^#[0-9a-fA-F]{6}$/.test(String(v || '')); }
  function hexRgb(h) {
    if (!validHex(h)) h = '#1c4a3b';
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function mixHex(from, to, amount) {
    var a = hexRgb(from), b = hexRgb(to), out = '#';
    for (var i = 0; i < 3; i++) { var v = Math.round(a[i] + (b[i] - a[i]) * amount); out += (v < 16 ? '0' : '') + v.toString(16); }
    return out;
  }
  function setText(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }
  function applyBranding() {
    var b = S.cfg.branding;
    document.title = b.brandName + ' · 10 个问题，20 分钟，拿到三张能落地的智能体处方';
    setText('brandSeal', clip(b.logoText, 2) || '诊');
    setText('brandName', b.brandName);
    setText('brandSub', b.brandSub);
    setText('heroLead', b.heroLead);
    setText('footBrand', b.brandName + ' · ' + b.orgName);
    setText('footNote', b.footNote);
    setText('guideBrandHint', '当前品牌：' + b.brandName + ' · 落款：' + b.orgName + '；这些内容可在「DIY 设置」直接修改并自动保存。');
  }
  function applyTheme() {
    var hex = validHex(S.cfg.branding.primary) ? S.cfg.branding.primary : '#1c4a3b';
    var root = document.documentElement.style;
    root.setProperty('--green', hex);
    root.setProperty('--green2', mixHex(hex, '#000000', 0.16));
    root.setProperty('--green-soft', mixHex(hex, '#ffffff', 0.87));
    setText('diyPrimaryVal', hex.toUpperCase());
    var color = document.getElementById('diyPrimary'); if (color) color.value = hex;
  }
  function reportFromCtx(ctx) {
    if (!ctx || !ctx.profile) return null;
    var meta = clone(ctx.meta || {});
    meta.branding = clone(S.cfg.branding);
    if (ctx.id) meta.id = ctx.id;
    var rep = E.generateReport({ name: ctx.profile.name, answers: clone(ctx.profile.answers) }, meta);
    rep.demoFromSample = ctx.demoFromSample || null;
    return rep;
  }
  function regenerateReport() {
    if (!S.reportCtx || !S.report) return;
    S.reportCtx.id = S.report.id;
    var rep = reportFromCtx(S.reportCtx);
    if (!rep) return;
    rep.generateMs = S.report.generateMs;
    rep.demoFromSample = S.report.demoFromSample;
    S.report = rep;
    if (S.view === 'report') renderReport();
  }
  function refreshAfterConfig() {
    applyBranding(); applyTheme(); renderPricePage(); renderHome(); renderSampleLib(); renderImportedUI();
    regenerateReport(); updateDiyPreview();
  }

  /* ---------------- 视图 ---------------- */
  function showView(view) {
    if (['home', 'chat', 'report', 'samples', 'price', 'guide', 'diy'].indexOf(view) < 0) view = 'home';
    S.view = view;
    document.body.setAttribute('data-view', view);
    $$('.view').forEach(function (sec) { sec.classList.toggle('on', sec.id === 'view-' + view); });
    var active = view === 'report' ? (S.reportSource === 'sample' ? 'samples' : (S.reportSource === 'import' ? 'diy' : 'chat')) : view;
    $$('#nav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === active); });
    var tt = document.getElementById('topTimer');
    if (tt) {
      if (view === 'chat' && S.active) { tt.classList.remove('hide'); tt.textContent = E.fmtTime(currentElapsed()); }
      else if (view === 'report' && S.report) { tt.classList.remove('hide'); tt.textContent = E.fmtTime(S.report.elapsedSec); }
      else tt.classList.add('hide');
    }
    if (view === 'guide') renderLogs();
    if (view === 'diy') renderDiyForm();
    if (view === 'chat') { var mc = document.getElementById('chatMsgs'); if (mc) mc.scrollTop = mc.scrollHeight; }
    window.scrollTo(0, 0);
  }
  function go(view) {
    if (view === 'chat') {
      if (!S.active) { startChat(); return; }
      showView('chat'); return;
    }
    showView(view);
  }

  /* ---------------- 对话 ---------------- */
  function startChat() {
    var ci = document.getElementById('companyInput');
    S.name = ci ? String(ci.value || '').trim() : '';
    stopTimer();
    S.active = true; S.reporting = false;
    S.answers = {}; S.answerTexts = {}; S.qIndex = 0;
    S.startAt = null; S.elapsedBase = 0;
    S.demoFromSample = null; S.report = null; S.reportSource = ''; S.reportCtx = null;
    renderChat(); renderSide(); showView('chat');
    addLog('开始诊断', '进入 10 问对话' + (S.name ? ' · ' + S.name : ' · 未填企业称呼'));
    setTimeout(function () { var el = document.getElementById('chatInput'); if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } }, 60);
  }

  function replaySample(id, step, elapsed) {
    var smp = E.getSample(id); if (!smp) return;
    stopTimer();
    step = (step == null || !isFinite(step)) ? 10 : Math.max(0, Math.min(10, Math.floor(step)));
    S.name = smp.name;
    S.answers = {}; S.answerTexts = {};
    for (var i = 0; i < step; i++) {
      var q = QUESTIONS[i]; var v = smp.answers[q.id];
      if (!v) break;
      S.answers[q.id] = v; S.answerTexts[q.id] = E.labelOf(q.id, v);
    }
    S.qIndex = Math.min(step, Object.keys(S.answers).length);
    S.startAt = null;
    if (elapsed != null && isFinite(elapsed)) S.elapsedBase = elapsed;
    else S.elapsedBase = S.qIndex >= 10 ? smp.demoElapsed : 0;
    S.demoFromSample = id; S.reporting = false; S.report = null; S.reportSource = ''; S.reportCtx = null; S.active = true;
    renderChat(); renderSide(); showView('chat');
  }

  function chatMsgsHTML() {
    var html = '';
    for (var i = 0; i < S.qIndex; i++) {
      var q = QUESTIONS[i]; if (!q) continue;
      var label = E.labelOf(q.id, S.answers[q.id]);
      var shown = S.answerTexts[q.id] || label;
      html += '<div class="msg"><span class="avatar">诊</span><div class="bubble"><div class="qn">问题 ' + (i + 1) + ' / 10</div>' + esc(q.q) + '</div></div>';
      html += '<div class="msg me"><span class="avatar">你</span><div class="bubble">' + esc(shown) + (shown !== label ? '<span class="ans-note">已识别为：' + esc(label) + '</span>' : '') + '</div></div>';
    }
    if (S.qIndex < 10) {
      var cq = QUESTIONS[S.qIndex];
      html += '<div class="msg"><span class="avatar">诊</span><div class="bubble"><div class="qn">问题 ' + (S.qIndex + 1) + ' / 10 · ' + esc(cq.group) + '</div>' + esc(cq.q) + '<div class="why">' + esc(cq.why) + '</div></div></div>';
    } else {
      html += '<div class="chat-done"><div class="big">10 个问题，答完了。</div><div class="muted small">' +
        (S.demoFromSample ? '这是样例回放；点击下方按钮查看虚构样例报告。' : '报告已生成，正在打开。') + '</div>' +
        (S.demoFromSample ? '<div class="btn-row" style="justify-content:center;margin-top:10px"><button class="btn btn-primary" type="button" data-act="report-from-chat">查看诊断报告 →</button></div>' : '') + '</div>';
    }
    return html;
  }
  function chatAskHTML() {
    if (S.qIndex >= 10) return '';
    var q = QUESTIONS[S.qIndex];
    var opts = q.options.map(function (o) {
      return '<button type="button" class="opt" data-v="' + esc(o.v) + '">' + esc(o.label) + '</button>';
    }).join('');
    return '<div class="opts">' + opts + '</div>' +
      '<div class="chat-form"><input class="chat-input" id="chatInput" type="text" maxlength="120" autocomplete="off" placeholder="也可以直接打字，例如：' + esc(q.options[0].label) + '" aria-label="回答第 ' + (S.qIndex + 1) + ' 问"><button class="btn btn-primary" id="chatSend" type="button">发送</button></div>' +
      '<div class="chat-hint">点最接近你的一项；打字也认，但只按关键词与数字识别，识别不了会请你改选，不会替你猜。</div>' +
      '<div class="chat-err" id="chatErr" role="alert"></div>';
  }
  function renderChat() {
    var banner = document.getElementById('chatBanner');
    if (banner) {
      if (S.demoFromSample) {
        var smp = E.getSample(S.demoFromSample);
        banner.style.display = 'flex';
        banner.innerHTML = '<b>样例回放 · 虚构演示</b><span>' + esc(smp.label) + ' · ' + esc(smp.meta) + ' · 已填 ' + S.qIndex + ' / 10 问；继续作答会基于这位虚构企业生成报告。</span><button class="btn btn-sm" type="button" data-sample-open="' + esc(smp.id) + '">直接看样例报告 →</button>';
      } else { banner.style.display = 'none'; banner.innerHTML = ''; }
    }
    var title = document.getElementById('chatTitle');
    if (title) title.textContent = S.demoFromSample ? ('样例回放 · ' + S.name) : (S.qIndex >= 10 ? ('诊断完成 · ' + (S.name || '贵司')) : ('正在诊断 · ' + (S.name || '贵司')));
    var sub = document.getElementById('chatSub');
    if (sub) sub.textContent = S.qIndex >= 10 ? ('10 / 10 已完成 · 用时 ' + E.fmtTime(currentElapsed())) : ('第 ' + (S.qIndex + 1) + ' / 10 问 · ' + (S.startAt ? '计时中' : '第一次回答开始计时'));
    var bar = document.getElementById('chatBar'); if (bar) bar.style.width = (S.qIndex / 10 * 100) + '%';
    var ct = document.getElementById('chatTimer'); if (ct) ct.textContent = E.fmtTime(currentElapsed());
    var msgs = document.getElementById('chatMsgs');
    if (msgs) { msgs.innerHTML = chatMsgsHTML(); msgs.scrollTop = msgs.scrollHeight; }
    var ask = document.getElementById('chatAsk'); if (ask) ask.innerHTML = chatAskHTML();
  }
  function renderSide() {
    var cnt = document.getElementById('pfCount'); if (cnt) cnt.textContent = S.qIndex + ' / 10';
    var comp = document.getElementById('pfCompany'); if (comp) comp.textContent = S.name || '未命名企业';
    var box = document.getElementById('pfRows'); if (!box) return;
    var rows = QUESTIONS.map(function (q, i) {
      var done = i < S.qIndex && !!S.answers[q.id];
      var cur = i === S.qIndex && S.qIndex < 10;
      var cls = cur ? 'cur' : (done ? '' : 'todo');
      var val = done ? E.labelOf(q.id, S.answers[q.id]) : (cur ? '正在回答' : '待答');
      return '<div class="pf-row ' + cls + '"><span class="k">' + Q_SHORT[q.id] + '</span><span class="v">' + esc(val) + '</span></div>';
    }).join('');
    rows += '<div class="pf-done"><span>已回答 ' + S.qIndex + ' / 10</span><span>' + (S.qIndex < 10 ? '下一题：' + Q_SHORT[QUESTIONS[S.qIndex].id] : '完成') + '</div>';
    box.innerHTML = rows;
  }
  function setChatErr(msg) { var el = document.getElementById('chatErr'); if (el) el.textContent = msg || ''; }

  function acceptAnswer(value, label, rawText) {
    if (!S.active || S.qIndex >= 10) return;
    var q = QUESTIONS[S.qIndex];
    if (!S.startAt) { S.startAt = Date.now(); startTimer(); }
    S.answers[q.id] = value;
    S.answerTexts[q.id] = rawText ? rawText : label;
    S.qIndex += 1;
    renderChat(); renderSide();
    if (S.qIndex >= 10) finishDiagnosis();
  }
  function chooseOption(v) {
    if (!S.active || S.qIndex >= 10) return;
    var q = QUESTIONS[S.qIndex]; var o = E.optOf(q.id, v); if (!o) return;
    acceptAnswer(o.v, o.label, null);
  }
  function submitTyped() {
    if (!S.active || S.qIndex >= 10) return;
    var input = document.getElementById('chatInput'); if (!input) return;
    var raw = String(input.value || '').trim();
    if (!raw) { setChatErr('先点一个选项，或输入一句回答。'); input.focus(); return; }
    var q = QUESTIONS[S.qIndex];
    var r = E.parseAnswer(q.id, raw);
    if (!r) { setChatErr('没识别出这个回答。可以点上面的选项，或换个说法（例如“300 人”、“报价最慢”）。'); input.focus(); return; }
    acceptAnswer(r.value, r.label, raw);
  }

  function finishDiagnosis() {
    if (S.reporting || S.qIndex < 10) return;
    S.reporting = true;
    var elapsed = currentElapsed();
    stopTimer();
    S.elapsedBase = elapsed; S.startAt = null;
    S.reportCtx = { profile: { name: S.name, answers: clone(S.answers) }, meta: { sample: !!S.demoFromSample, imported: false, elapsedSec: elapsed }, demoFromSample: S.demoFromSample || null };
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var rep = reportFromCtx(S.reportCtx);
    var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    rep.generateMs = Math.max(0, Math.round(t1 - t0));
    S.report = rep;
    S.reportSource = S.demoFromSample ? 'sample' : 'live';
    S.active = false;
    renderReport();
    showView('report');
    addLog(S.demoFromSample ? '样例报告' : '生成报告', rep.name + ' · 用时 ' + rep.elapsedLabel + ' · ' + rep.totals.priceText);
    toast(rep.sample ? '虚构样例报告已生成 · 用时 ' + rep.elapsedLabel : '报告已生成 · 用时 ' + rep.elapsedLabel);
    S.reporting = false;
  }

  /* ---------------- 样例 / 首页 ---------------- */
  function sampleReport(id) {
    var s = E.getSample(id); if (!s) return null;
    var r = E.generateReport(E.sampleProfile(id), { sample: true, elapsedSec: s.demoElapsed, branding: clone(S.cfg.branding) });
    r.demoSample = s;
    return r;
  }
  function prescHTML(r) {
    var kind = r.sample ? '样例处方 · 虚构演示' : (r.imported ? '我的数据 · 导入生成' : '诊断处方 · 当前数据');
    var stamp = r.sample ? '虚构<br>样例' : (r.imported ? '导入<br>数据' : '本地<br>生成');
    return '<div class="presc">' +
      '<div class="presc-top"><span>' + kind + '</span><span>' + esc(r.name) + '</span></div>' +
      '<h3>先做「' + esc(r.agents[0].name) + '」</h3>' +
      '<div class="pc-meta">' + r.agents[0].daysLow + '–' + r.agents[0].daysHigh + ' 人天 · 约 ' + r.agents[0].workLow + '–' + r.agents[0].workHigh + ' 个工作日出首版</div>' +
      '<p class="pc-line">' + esc(r.headline) + '</p>' +
      r.agents.map(function (x, i) {
        return '<div class="presc-row"><span class="no">0' + (i + 1) + '</span><span class="nm">' + esc(x.name) + '<small>' + esc(x.short) + ' · ' + esc(x.advice) + '</small></span><span class="pr">' + esc(x.priceText) + '</span></div>';
      }).join('') +
      '<div class="presc-total"><span>三项合计 · ' + esc(r.totals.daysText) + '</span><b>' + esc(r.totals.priceText) + '</b></div>' +
      '<div class="presc-stamp">' + stamp + '</div>' +
      '<div class="presc-foot">由 10 个问题生成 · 不含硬件 / 许可 / 驻场 · 不承诺收益数字</div>' +
      '</div>';
  }
  function homeCardHTML(s, i) {
    var r = sampleReport(s.id);
    return '<div class="sample-card">' +
      '<div class="sc-top"><span class="tag fict">虚构演示</span><span>0' + (i + 1) + ' / 03</span></div>' +
      '<h3>' + esc(s.name) + '</h3>' +
      '<div class="sc-meta">' + esc(s.meta) + '</div>' +
      '<div class="sc-pain">最想先解决：' + esc(s.painText) + '</div>' +
      '<p class="sc-blurb">' + esc(s.blurb) + '</p>' +
      '<div class="sc-nums"><div><b>' + E.fmtTime(s.demoElapsed) + '</b>样例用时</div><div><b>' + esc(r.totals.priceText) + '</b>参考价格</div><div><b>' + esc(r.agents[0].short) + '</b>先做</div></div>' +
      '<div class="sc-actions"><button class="btn btn-sm btn-primary" type="button" data-sample-open="' + esc(s.id) + '">看诊断报告</button><button class="btn btn-sm" type="button" data-sample-replay="' + esc(s.id) + '">看对话回放</button></div>' +
      '</div>';
  }
  function libCardHTML(s, i) {
    var r = sampleReport(s.id);
    return '<div class="lib-card">' +
      '<div class="sc-top"><span class="tag fict">虚构演示</span><span>0' + (i + 1) + ' / 03</span></div>' +
      '<h3>' + esc(s.label) + '</h3>' +
      '<div class="sc-pain">最想先解决：' + esc(s.painText) + '</div>' +
      '<p class="sc-blurb">' + esc(s.blurb) + '</p>' +
      '<div class="lib-nums"><div><b>' + esc(r.totals.priceText) + '</b>参考价格</div><div><b>' + esc(r.totals.daysText) + '</b>人天</div><div><b>' + esc(r.totals.workText) + '</b>工期（串行）</div><div><b>' + E.fmtTime(s.demoElapsed) + '</b>样例用时</div></div>' +
      '<div class="lib-actions"><button class="btn btn-sm btn-primary" type="button" data-sample-open="' + esc(s.id) + '">打开诊断报告</button><button class="btn btn-sm" type="button" data-sample-replay="' + esc(s.id) + '">回放 10 问对话</button></div>' +
      '</div>';
  }
  function importedPreviewReport(e) {
    var r = E.generateReport({ name: e.name, answers: clone(e.answers) }, { sample: false, imported: true, elapsedSec: e.elapsedSec, branding: clone(S.cfg.branding) });
    return r;
  }
  function renderHome() {
    var box = document.getElementById('homePresc');
    if (box) {
      var r = null;
      if (S.dataset.enterprises.length) r = importedPreviewReport(S.dataset.enterprises[0]);
      if (!r) r = sampleReport('huachen');
      if (r) box.innerHTML = prescHTML(r);
    }
    var note = document.getElementById('homeImportNote');
    if (note) {
      if (S.dataset.enterprises.length) {
        note.innerHTML = '<div class="import-note-inner"><span><b>正在使用你的数据</b> · 已导入 ' + S.dataset.enterprises.length + ' 家 · 来自「' + esc(S.dataset.fileName || '本机导入') + '」；首页处方先展示「' + esc(S.dataset.enterprises[0].name) + '」。</span><span class="btn-row"><button class="btn btn-sm btn-primary" type="button" data-import-open="0">打开第 1 家报告 →</button><button class="btn btn-sm" type="button" data-go="diy">管理数据</button></span></div>';
      } else note.innerHTML = '';
    }
    var hs = document.getElementById('homeSamples');
    if (hs) hs.innerHTML = E.SAMPLES.map(function (s, i) { return homeCardHTML(s, i); }).join('');
  }
  function renderSampleLib() {
    var box = document.getElementById('sampleLib');
    if (box) box.innerHTML = E.SAMPLES.map(function (s, i) { return libCardHTML(s, i); }).join('');
  }
  function importedCardHTML(e, i) {
    var r = importedPreviewReport(e);
    return '<div class="lib-card imported-card">' +
      '<div class="sc-top"><span class="tag ok">我的导入</span><span>第 ' + (i + 1) + ' 家</span></div>' +
      '<h3>' + esc(e.name) + '</h3>' +
      '<div class="sc-pain">最想先解决：' + esc(E.labelOf('pain', e.answers.pain)) + '</div>' +
      '<p class="sc-blurb">来自本机导入文件「' + esc(S.dataset.fileName || '本机导入') + '」；所有数据只在本机处理。</p>' +
      '<div class="lib-nums"><div><b>' + esc(r.totals.priceText) + '</b>参考价格</div><div><b>' + esc(r.totals.daysText) + '</b>人天</div><div><b>' + esc(r.totals.workText) + '</b>工期（串行）</div><div><b>' + esc(E.labelOf('budget', e.answers.budget)) + '</b>预算</div></div>' +
      '<div class="lib-actions"><button class="btn btn-sm btn-primary" type="button" data-import-open="' + i + '">打开诊断报告</button><button class="btn btn-sm" type="button" data-import-del="' + i + '">移除</button></div>' +
      '</div>';
  }
  function renderImportedUI() {
    var wrap = document.getElementById('importedLibWrap');
    var box = document.getElementById('importedLib');
    if (wrap && box) {
      var ents = S.dataset.enterprises;
      wrap.classList.toggle('hide', !ents.length);
      if (ents.length) {
        var shown = ents.slice(0, 24);
        box.innerHTML = shown.map(function (e, i) { return importedCardHTML(e, i); }).join('') +
          (ents.length > shown.length ? '<p class="small muted" style="grid-column:1/-1">只展示前 ' + shown.length + ' 家；其余 ' + (ents.length - shown.length) + ' 家可在「DIY 设置」里打开。</p>' : '');
      } else box.innerHTML = '';
    }
    var list = document.getElementById('diyDataList');
    if (list) {
      if (!S.dataset.enterprises.length) list.innerHTML = '<div class="diy-empty">还没有导入企业数据。下载样表，改成你的企业后导入即可。</div>';
      else list.innerHTML = S.dataset.enterprises.map(function (e, i) {
        return '<div class="di-row"><span class="di-i">' + (i + 1) + '</span><span class="di-n">' + esc(e.name) + '</span><span class="di-p">' + esc(E.labelOf('pain', e.answers.pain)) + '</span><span class="di-a"><button class="btn btn-sm" type="button" data-import-open="' + i + '">打开</button><button class="btn btn-sm" type="button" data-import-del="' + i + '">移除</button></span></div>';
      }).join('');
    }
    var count = document.getElementById('diyDataCount');
    if (count) count.textContent = S.dataset.enterprises.length ? ('已导入 ' + S.dataset.enterprises.length + ' 家 · ' + (S.dataset.fileName || '本机导入')) : '尚未导入';
    var packHint = document.getElementById('packDataHint');
    if (packHint) packHint.textContent = S.dataset.enterprises.length ? ('当前将打包：你的 ' + S.dataset.enterprises.length + ' 家导入企业（每家的报告 + 汇总表 + 配置）') : '当前将打包：3 家虚构样例报告 + 汇总表 + 配置（导入自己的数据后会改为打包你的企业）';
  }
  function openImported(index) {
    var e = S.dataset.enterprises[index]; if (!e) return;
    stopTimer();
    S.name = e.name; S.answers = clone(e.answers); S.answerTexts = {}; S.qIndex = 10;
    S.startAt = null; S.elapsedBase = Math.round(e.elapsedSec || 0); S.demoFromSample = null; S.active = false; S.reporting = false;
    S.reportCtx = { profile: { name: e.name, answers: clone(e.answers) }, meta: { sample: false, imported: true, elapsedSec: S.elapsedBase }, demoFromSample: null };
    S.report = reportFromCtx(S.reportCtx);
    S.reportSource = 'import';
    renderReport(); showView('report');
    addLog('导入报告', e.name);
  }
  function removeImported(index) {
    var e = S.dataset.enterprises[index]; if (!e) return;
    S.dataset.enterprises.splice(index, 1);
    if (!S.dataset.enterprises.length) { S.dataset = { source: '', fileName: '', enterprises: [] }; }
    saveDataset();
    renderImportedUI(); renderHome();
    if (S.report && S.reportSource === 'import' && S.report.name === e.name) { S.report = null; S.reportCtx = null; S.reportSource = ''; showView('home'); }
    addLog('移除导入数据', e.name);
    toast('已移除「' + e.name + '」');
  }
  function openSample(id) {
    var smp = E.getSample(id); if (!smp) return;
    var frozen = currentElapsed(); stopTimer(); S.elapsedBase = frozen; S.startAt = null;
    S.reportCtx = { profile: E.sampleProfile(id), meta: { sample: true, elapsedSec: smp.demoElapsed }, demoFromSample: id };
    var rep = reportFromCtx(S.reportCtx);
    S.report = rep; S.reportSource = 'sample'; S.demoFromSample = null; S.active = false;
    renderReport(); showView('report');
    addLog('样例报告', smp.label);
  }

  /* ---------------- 报告 ---------------- */
  function agentHTML(a, i) {
    var parts = a.parts.map(function (p) { return '<i style="flex:' + (p.high || 0.01) + '"></i>'; }).join('');
    var legend = a.parts.map(function (p) { return '<span><b></b>' + esc(p.name) + ' ' + p.low + '–' + p.high + '</span>'; }).join('');
    return '<article class="agent">' +
      '<div class="ag-head">' +
        '<div class="ag-idx">0' + (i + 1) + '</div>' +
        '<div class="ag-t">' +
          '<div><span class="advice a' + (i + 1) + '">' + esc(a.advice) + '</span><span class="ag-short">' + esc(a.short) + '</span></div>' +
          '<h3>' + esc(a.name) + '</h3>' +
          '<p class="ag-why">' + esc(a.why) + '</p>' +
        '</div>' +
        '<div class="ag-price">' +
          '<div class="n">' + esc(a.priceText) + '</div>' +
          '<div class="s">' + a.daysLow + '–' + a.daysHigh + ' 人天 · ' + a.workLow + '–' + a.workHigh + ' 个工作日</div>' +
          '<div class="s">' + esc(a.phaseLabel) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="ag-grid">' +
        '<div class="ag-col">' +
          '<div class="ag-h">为什么是它</div>' +
          '<p class="ag-why">' + esc(a.purpose) + '</p>' +
          '<div class="ag-h">给谁用 · 入口</div>' +
          '<div class="kv"><span class="k">使用者</span><span class="v">' + esc(a.who) + '</span></div>' +
          '<div class="kv"><span class="k">入口</span><span class="v">' + esc(a.entry) + '</span></div>' +
          '<div class="ag-h">工作流</div>' +
          '<ol class="ag-steps">' + a.workflow.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ol>' +
          '<div class="ag-h">要准备的数据</div>' +
          '<p class="judge">' + esc(a.inputs) + '</p>' +
          '<div class="ag-h">产出</div>' +
          '<p class="judge">' + esc(a.outputs) + '</p>' +
        '</div>' +
        '<div class="ag-col">' +
          '<div class="ag-h">人工确认 <em>不可省</em></div>' +
          '<p class="judge">' + esc(a.human) + '</p>' +
          '<div class="ag-two">' +
            '<div class="ag-box do"><div class="bt">首版就做</div><p>' + esc(a.mvp) + '</p></div>' +
            '<div class="ag-box dont"><div class="bt">首版不做</div><p>' + esc(a.notdo) + '</p></div>' +
          '</div>' +
          '<div class="ag-h">验收看行为，不看收益</div>' +
          '<ul class="ag-metrics">' + a.metrics.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' +
          '<div class="ag-h">人天怎么拆 <em>' + a.daysLow + '–' + a.daysHigh + ' 人天</em></div>' +
          '<div class="parts-wrap"><div class="parts">' + parts + '</div><div class="pl">' + legend + '</div></div>' +
          '<p class="ag-deps"><b>前置条件：</b>' + esc(a.deps) + '</p>' +
        '</div>' +
      '</div>' +
      '</article>';
  }

  function reportHTML(r) {
    var snap = ['industry', 'size', 'pain', 'volume', 'data', 'platform', 'systems', 'boundary', 'budget', 'team'].map(function (k) {
      return '<div class="snap"><div class="k">' + SNAP_LABEL[k] + '</div><div class="v">' + esc(r.snapshot[k] || '—') + '</div></div>';
    }).join('');
    var mats = r.maturity.map(function (m) {
      return '<div class="mat"><div class="mat-line"><span class="mat-name">' + esc(m.name) + '</span><span class="mat-bar"><i style="width:' + (m.score * 20) + '%"></i></span><span class="mat-score"><b>' + m.score + '</b> / 5 · ' + esc(m.word) + '</span></div><p class="mat-note">' + esc(m.note) + '</p></div>';
    }).join('');
    var constrs = r.constraints.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('');
    var agents = r.agents.map(agentHTML).join('');
    var rows = r.agents.map(function (a, i) {
      return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(a.name) + '</b><div class="small muted">' + esc(a.advice) + ' · ' + esc(a.phaseLabel) + '</div></td><td class="num">' + a.daysLow + '–' + a.daysHigh + '</td><td class="num">' + esc(a.priceText) + '</td><td class="num">' + a.workLow + '–' + a.workHigh + '</td></tr>';
    }).join('');
    var sources = r.priceBasis.sources.map(function (s) {
      var isFull = /全文/.test(s.fetched || '');
      return '<div class="src"><h4>' + s.n + '. ' + esc(s.title) + ' <span class="tag ' + (isFull ? 'ok' : 'warn') + '">' + esc(s.fetched || '') + '</span> <span class="tag">' + esc(s.site) + ((s.date && s.date !== '未标注') ? ' · ' + esc(s.date) : '') + '</span></h4>' +
        '<div class="u"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url) + '</a></div>' +
        '<ul>' + (s.points || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>';
    }).join('');
    var phases = r.phases.map(function (p) {
      return '<div class="phase"><div class="wk">' + esc(p.label) + '</div><h4>' + esc(p.title) + '</h4><p>' + esc(p.goal) + '</p></div>';
    }).join('');
    var redlines = r.redlines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var next = r.nextSteps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var metaMs = r.generateMs != null ? '<span>本机生成耗时 <b>' + r.generateMs + ' ms</b></span>' : '';
    var pb = r.priceBasis || E.getPricing();
    var br = r.branding || S.cfg.branding;
    var priceGap = pb.unitLow > 0 ? Math.round((pb.unitHigh / pb.unitLow - 1) * 100) : 0;
    var dataTag = r.sample ? '虚构演示数据' : (r.imported ? '导入数据' : '真实作答');
    return '<div class="report">' +
      (r.sample ? '<div class="rep-banner sample" style="margin:0 0 12px">虚构示例 · 这是虚构企业的演示数据，不代表任何真实企业</div>' : '') +
      '<div class="rep-hero">' +
        '<div class="rep-eyebrow">AI TRANSFORMATION DIAGNOSIS · ' + (r.sample ? '虚构样例' : '企业 AI 转型快速诊断') + '</div>' +
        '<h1>给「<span>' + esc(r.name) + '</span>」的<br>AI 转型快速诊断</h1>' +
        '<div class="rep-meta">' +
          '<span>诊断编号 <b>' + esc(r.id) + '</b></span>' +
          '<span>生成时间 <b>' + esc(r.generatedAt) + '</b></span>' +
          '<span>作答 <b>' + r.answerCount + ' / 10 题</b></span>' +
          '<span>用时 <b>' + esc(r.elapsedLabel) + '</b> · 20 分钟目标 <b class="' + (r.twentyPass ? 'ok' : 'warn') + '">' + (r.twentyPass ? '达成' : '超出') + '</b></span>' +
          '<span class="' + (r.sample ? 'warn' : 'ok') + '">' + dataTag + '</span>' + metaMs +
        '</div>' +
      '</div>' +
      '<div class="hero-concl">' +
        '<div class="hc-label">一句话结论</div>' +
        '<div class="hc-text">' + esc(r.headline) + '</div>' +
        '<div class="hc-note">只给方向与区间，不承诺收益数字；正式报价需按你的接口与资料量重新询价。</div>' +
      '</div>' +
      '<section class="rep-sec">' +
        '<div class="rs-head"><span class="rs-num">01</span><h2>现状：十个回答拼出的画像</h2><span class="rs-sub">起点判断 + 前置约束</span></div>' +
        '<div class="snap-grid">' + snap + '</div>' +
        '<div class="diag-grid">' +
          '<div class="card-soft"><h3>起步条件 <small>1–5 分，按你的回答打分</small></h3>' + mats + '</div>' +
          '<div class="card-soft"><h3>诊断判断</h3><p class="judge">' + esc(r.judge) + '</p><h3 style="margin-top:14px">先要解决的约束</h3><ol class="constr">' + constrs + '</ol></div>' +
        '</div>' +
      '</section>' +
      '<section class="rep-sec">' +
        '<div class="rs-head"><span class="rs-num">02</span><h2>三个可落地的智能体建议</h2><span class="rs-sub">按顺序做：先做一个，验收通过再续</span></div>' + agents +
      '</section>' +
      '<section class="rep-sec">' +
        '<div class="rs-head"><span class="rs-num">03</span><h2>工期与价格区间</h2><span class="rs-sub">按你的接口、资料与预算估算</span></div>' +
        '<div class="table-wrap"><table class="rep-table"><thead><tr><th>顺序</th><th>智能体</th><th style="text-align:right">人天</th><th style="text-align:right">参考价格</th><th style="text-align:right">出首版（工作日）</th></tr></thead><tbody>' + rows +
          '<tr class="total"><td colspan="2">三项合计 · 按顺序串行（第 1 个验收后启动下一个）</td><td class="num">' + esc(r.totals.daysText) + '</td><td class="num">' + esc(r.totals.priceText) + '</td><td class="num">' + esc(r.totals.workText) + '</td></tr>' +
        '</tbody></table></div>' +
        '<div class="gate ' + esc(r.budget.level) + '"><b>预算闸门</b> · ' + esc(r.budget.text) + '</div>' +
        '<div class="cost-row"><span>上线后月运行成本（估算）</span><span class="big">' + esc(r.runCost.text) + '</span><span>月任务量按 ' + r.runCost.tasksLow + '–' + r.runCost.tasksHigh + ' 次估算</span></div>' +
        '<p class="cost-note">' + esc(r.runCost.note) + '</p>' +
        '<div class="formula-grid">' +
          '<div><b>价格：</b>人天 × 综合单价 ' + E.fmtRangeMoney(pb.unitLow, pb.unitHigh) + ' / 人天；低位对齐公开算账示例的 ' + E.fmtMoney(pb.unitLow) + '，高位比低位高 ' + priceGap + '%。</div>' +
          '<div><b>工期：</b>人天 ÷ 并行人数（低位 ' + pb.parLow + ' 人、高位 ' + pb.parHigh + ' 人）÷ ' + pb.eff + ' 有效系数 + 等待 ' + pb.waitLow + '–' + pb.waitHigh + ' 个工作日，逐项向上取整。</div>' +
        '</div>' +
        '<h4 style="font-family:var(--serif);font-size:16px;margin:16px 0 6px">口径校验：公开依据</h4>' + sources +
        '<p class="cost-note">不含项：算力硬件、模型许可、第三方 API 费用、长期驻场、企业内部人力成本、税费差异，以及私有化部署的 GPU / 服务器；这些都要单独询价。</p>' +
      '</section>' +
      '<section class="rep-sec">' +
        '<div class="rs-head"><span class="rs-num">04</span><h2>落地节奏</h2><span class="rs-sub">按上限工期串行；第 1 个验收通过，再启动下一个</span></div>' +
        '<div class="phases">' + phases + '</div>' +
      '</section>' +
      '<section class="rep-sec">' +
        '<div class="rs-head"><span class="rs-num">05</span><h2>边界与人工确认</h2><span class="rs-sub">这些红线不随任何需求放宽</span></div>' +
        '<ul class="redlines">' + redlines + '</ul>' +
        '<div class="card-soft" style="margin-top:18px"><h3>下一步：3 件可以马上做的事</h3><ol class="next">' + next + '</ol></div>' +
      '</section>' +
      '<div class="rep-foot"><span><b>' + esc(br.brandName) + '</b> · ' + esc(br.orgName) + ' · ' + esc(br.tagline) + '</span><span>' + esc(br.dataSource) + ' · 本地规则引擎 · ' + (r.sample ? '虚构样例，不代表真实企业' : '结果仅为参考，不构成报价或收益承诺') + '</span></div>' +
      '</div>';
  }

  function renderReport() {
    var r = S.report; if (!r) return;
    var banner = document.getElementById('repBanner');
    if (banner) {
      banner.className = 'rep-banner' + (r.sample ? ' sample' : '');
      banner.textContent = r.sample ? '虚构示例 · 不代表真实企业，数据仅供演示' : (r.imported ? ('导入数据生成 · ' + (S.dataset.fileName || '本机导入') + ' · 本地规则引擎，未调用外部接口') : '真实对话生成 · 本地规则引擎，未调用外部接口');
    }
    var body = document.getElementById('reportBody'); if (body) body.innerHTML = reportHTML(r);
  }

  function safeFileName(s, max) {
    return String(s == null ? '' : s).replace(/[\\/:*?"<>|\r\n\t]/g, '-').replace(/\s+/g, ' ').trim().slice(0, max || 60) || '未命名';
  }
  function downloadBlob(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  }
  function downloadText(name, text, mime) {
    try { downloadBlob(name, new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' })); return true; }
    catch (e) { toast('下载未成功：' + (e && e.message ? e.message : '浏览器限制')); return false; }
  }
  function downloadMd() {
    var r = S.report; if (!r) return;
    var name = safeFileName('AI转型诊断-' + r.name + '-' + r.id, 80) + '.md';
    try {
      downloadBlob(name, new Blob([r.markdown], { type: 'text/markdown;charset=utf-8' }));
      addLog('下载', 'Markdown · ' + name);
      toast('已开始下载 Markdown：' + name);
    } catch (e) { toast('下载未成功：' + (e && e.message ? e.message : '浏览器限制')); }
  }
  function doPrint() {
    var r = S.report; if (!r) return;
    addLog('打印', '打印 / 存为 PDF · ' + r.id);
    try { window.print(); toast('已打开打印对话框；目标选“另存为 PDF”'); }
    catch (e) { toast('当前浏览器未打开打印；请用“下载 Markdown”'); }
  }
  function copyMd() {
    var r = S.report; if (!r) return;
    var text = r.markdown;
    function done() { addLog('复制', '复制 Markdown 全文 · ' + r.id); toast('已复制报告全文'); }
    function fallback() {
      try {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand && document.execCommand('copy'); ta.remove();
        if (ok) done(); else toast('浏览器未允许复制；请用“下载 Markdown”或手动选择报告正文。');
      } catch (e) { toast('浏览器未允许复制；请用“下载 Markdown”。'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  /* ---------------- DIY 表单 / 价格页 / 导入 / 一键整包 ---------------- */
  function setVal(id, v) { var el = document.getElementById(id); if (el) el.value = v == null ? '' : v; }
  function fmtSmall(n) {
    var v = Number(n); if (!isFinite(v)) return '¥0';
    if (v >= 1) return E.fmtMoney(v);
    return '¥' + (Math.round(v * 100) / 100).toString();
  }
  function fmtSmallRange(lo, hi) { return fmtSmall(lo) + '–' + String(fmtSmall(hi)).replace('¥', ''); }
  function priceGapOf(p) { return p.unitLow > 0 ? Math.round((p.unitHigh - p.unitLow) / p.unitLow * 100) : 0; }
  function renderPricePage() {
    var p = E.getPricing();
    setText('eqPrice', '人天 × ' + E.fmtRangeMoney(p.unitLow, p.unitHigh));
    setText('eqPriceNote', (p.unitLow === 2000 ? '低位对齐公开算账示例的 ' + E.fmtMoney(p.unitLow) + '，' : '低位取 ' + E.fmtMoney(p.unitLow) + '，') + '高位比低位高 ' + priceGapOf(p) + '%，作为风险/驻场假设，需询价确认。');
    setText('eqWork', '人天 ÷ 并行人数 ÷ ' + p.eff);
    setText('eqWorkNote', '低位按 ' + p.parLow + ' 人、高位按 ' + p.parHigh + ' 人；' + p.eff + ' 是有效工时系数；等待 ' + p.waitLow + '–' + p.waitHigh + ' 天（资料、账号、评审）。');
    setText('eqRun', '任务量 × ' + fmtSmallRange(p.taskLow, p.taskHigh));
    setText('eqRunNote', '不含人工运维；月任务量按你的回答映射（如 100–500 次）。私有化部署的算力与模型许可另计。');
    var custom = PARAM_KEYS.some(function (k) { return Number(p[k]) !== Number(E.DEFAULT_PRICING[k]); });
    var note = document.getElementById('priceCustomNote');
    if (note) {
      note.classList.toggle('hide', !custom);
      note.textContent = custom ? '当前为 DIY 自定义口径（已生效）；下方详细表仍按默认基准举例，报告与价格页公式按当前口径实时重算。' : '';
    }
    var tag = document.getElementById('priceModeTag'); if (tag) tag.textContent = custom ? '自定义口径' : '默认口径';
  }
  function updateDiyPreview() {
    var box = document.getElementById('diyPreview'); if (!box) return;
    var b = S.cfg.branding, p = E.getPricing(), r = sampleReport('huachen'); if (!r) return;
    var a = r.agents[0];
    box.innerHTML = '<div class="dp-panel" style="border-color:' + esc(b.primary) + '">' +
      '<div class="dp-head"><span class="dp-seal" style="background:' + esc(b.primary) + '">' + esc(clip(b.logoText, 2) || '诊') + '</span>' +
        '<div><b>' + esc(b.brandName) + '</b><span>' + esc(b.orgName) + ' · ' + esc(b.brandSub) + '</span></div></div>' +
      '<p class="dp-lead">' + esc(b.heroLead) + '</p>' +
      '<div class="dp-row"><span class="tag ok">先做</span><b>' + esc(a.name) + '</b><span>' + a.daysLow + '–' + a.daysHigh + ' 人天 · ' + esc(a.priceText) + '</span></div>' +
      '<div class="dp-foot">口径：' + E.fmtRangeMoney(p.unitLow, p.unitHigh) + ' / 人天 · 等待 ' + p.waitLow + '–' + p.waitHigh + ' 天 · 数据来源：' + esc(b.dataSource) + '</div>' +
      '<div class="dp-note">' + esc(b.footNote) + '</div>' +
    '</div>';
  }
  function renderDiyForm() {
    var b = S.cfg.branding, p = E.getPricing();
    BRAND_FIELDS.forEach(function (f) { setVal(f[1], b[f[0]] || ''); });
    var col = document.getElementById('diyPrimary'); if (col) col.value = validHex(b.primary) ? b.primary : '#1c4a3b';
    setText('diyPrimaryVal', (validHex(b.primary) ? b.primary : '#1c4a3b').toUpperCase());
    PARAM_KEYS.forEach(function (k) { setVal('diy_' + k, p[k]); });
    setVal('diyPin', S.cfg.adminPin || '');
    var pinMsg = document.getElementById('diyPinMsg');
    if (pinMsg) pinMsg.textContent = S.cfg.adminPin ? '已设置管理员口令（留空并移开焦点可取消）。' : '当前未设置口令：清空/恢复默认会直接执行。';
    var undo = document.getElementById('btnUndoImport'); if (undo) undo.disabled = !S.datasetBackup;
    var err = document.getElementById('diyBrandErr'); if (err) err.textContent = '';
    var perr = document.getElementById('diyParamErr'); if (perr) perr.textContent = '';
    updateDiyPreview();
  }
  function applyBrandForm() {
    var next = clone(S.cfg.branding), bad = '';
    BRAND_FIELDS.forEach(function (f) {
      var el = document.getElementById(f[1]); if (!el) return;
      var v = String(el.value || '').trim();
      if (!v) { if (!bad) bad = f[2]; return; }
      next[f[0]] = clip(v, f[0] === 'heroLead' ? 240 : 80);
    });
    var err = document.getElementById('diyBrandErr');
    if (bad) { if (err) err.textContent = bad + '不能为空；修改未保存。'; return; }
    if (err) err.textContent = '';
    var col = document.getElementById('diyPrimary'); if (col && validHex(col.value)) next.primary = col.value.toLowerCase();
    S.cfg.branding = E.mergeBranding(next);
    saveConfig(); refreshAfterConfig();
  }
  function applyPriceForm() {
    var out = {}, bad = '', err = document.getElementById('diyParamErr');
    PARAM_KEYS.forEach(function (k) {
      var el = document.getElementById('diy_' + k); if (!el) return;
      var raw = String(el.value || '').trim(), n = Number(raw);
      if (raw === '' || !isFinite(n)) { if (!bad) bad = (E.PRICING_RULES[k] || {}).label + ' 需填数字'; return; }
      out[k] = n;
    });
    if (bad) { if (err) err.textContent = bad + '；计价口径未改动。'; return; }
    var r = E.configurePricing(out);
    if (!r.ok) { if (err) err.textContent = (r.errors || ['参数不合法']).join('；') + '；计价口径未改动。'; return; }
    if (err) err.textContent = '';
    S.cfg.pricing = r.pricing; saveConfig(); refreshAfterConfig();
  }
  function savePinField() {
    var el = document.getElementById('diyPin'); if (!el) return;
    var pin = clip(el.value, 12); S.cfg.adminPin = pin; saveConfig();
    var msg = document.getElementById('diyPinMsg');
    if (msg) msg.textContent = pin ? '已设置管理员口令（留空并移开焦点可取消）。' : '当前未设置口令：清空/恢复默认会直接执行。';
  }
  function diyMsg(kind, html) {
    var box = document.getElementById('diyImportMsg'); if (!box) return;
    box.className = 'diy-msg ' + (kind === 'err' ? 'imp-err' : (kind === 'ok' ? 'imp-ok' : 'imp-work'));
    box.innerHTML = html;
  }
  function decodeBuffer(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
    catch (e) {
      try { return new TextDecoder('gbk').decode(buf).replace(/^\uFEFF/, ''); }
      catch (e2) { return new TextDecoder('utf-8').decode(buf).replace(/^\uFEFF/, ''); }
    }
  }
  function csvQuote(v) { var s = String(v == null ? '' : v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function colNum(ref) {
    var m = /^([A-Z]+)/i.exec(String(ref || '')); if (!m) return 0;
    var s = m[1].toUpperCase(), n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }
  async function unzipXlsx(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持解析 xlsx，请另存为 CSV 后导入');
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var eo = -1;
    for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; } }
    if (eo < 0) throw new Error('不是有效的 xlsx 文件（找不到 ZIP 目录）');
    var count = dv.getUint16(eo + 10, true), cdOff = dv.getUint32(eo + 16, true);
    var p = cdOff, out = {};
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('xlsx 中央目录损坏');
      var method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      var nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), commentLen = dv.getUint16(p + 32, true);
      var lo = dv.getUint32(p + 42, true);
      var name = new TextDecoder('utf-8').decode(bytes.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extraLen + commentLen;
      if (!/^xl\/(?:worksheets\/sheet\d+\.xml|sharedStrings\.xml)$/.test(name)) continue;
      if (dv.getUint32(lo, true) !== 0x04034b50) continue;
      var ln = dv.getUint16(lo + 26, true), le = dv.getUint16(lo + 28, true);
      var start = lo + 30 + ln + le, comp = bytes.subarray(start, start + csize);
      if (method === 0) out[name] = new TextDecoder('utf-8').decode(comp);
      else if (method === 8) {
        var ab = await new Response(new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
        out[name] = new TextDecoder('utf-8').decode(new Uint8Array(ab));
      } else throw new Error('xlsx 使用了不支持的压缩方式');
    }
    return out;
  }
  async function xlsxToCSV(bytes) {
    var files = await unzipXlsx(bytes);
    var names = Object.keys(files).filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort();
    if (!names.length) throw new Error('xlsx 里没有找到工作表');
    var shared = [];
    if (files['xl/sharedStrings.xml']) {
      var sd = new DOMParser().parseFromString(files['xl/sharedStrings.xml'], 'application/xml');
      var sis = sd.getElementsByTagName('si');
      for (var s = 0; s < sis.length; s++) {
        var ts = sis[s].getElementsByTagName('t'), str = '';
        for (var t = 0; t < ts.length; t++) str += ts[t].textContent || '';
        shared.push(str);
      }
    }
    var doc = new DOMParser().parseFromString(files[names[0]], 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('xlsx 工作表 XML 解析失败');
    var rowsEl = doc.getElementsByTagName('row'), rows = [];
    for (var r = 0; r < rowsEl.length; r++) {
      var cells = rowsEl[r].getElementsByTagName('c'), row = [], has = false;
      for (var c = 0; c < cells.length; c++) {
        var cell = cells[c], idx = colNum(cell.getAttribute('r')), type = cell.getAttribute('t');
        var vEl = cell.getElementsByTagName('v')[0], val = '';
        if (type === 's') val = vEl ? (shared[parseInt(vEl.textContent, 10)] || '') : '';
        else if (type === 'inlineStr') {
          var is = cell.getElementsByTagName('is')[0];
          if (is) { var its = is.getElementsByTagName('t'); for (var k = 0; k < its.length; k++) val += its[k].textContent || ''; }
        } else if (type === 'b') val = vEl ? (vEl.textContent === '1' ? 'TRUE' : 'FALSE') : '';
        else val = vEl ? (vEl.textContent || '') : '';
        row[idx] = val; if (String(val).trim() !== '') has = true;
      }
      if (has) rows.push(row);
    }
    if (rows.length < 2) throw new Error('Excel 里没有企业数据行');
    return rows.map(function (row) {
      var out = [];
      for (var i = 0; i < Math.max(row.length, 1); i++) out.push(csvQuote(row[i] == null ? '' : row[i]));
      return out.join(',');
    }).join('\r\n');
  }
  async function handleImport() {
    var fi = document.getElementById('diyFile'), f = fi && fi.files && fi.files[0];
    if (!f) { diyMsg('err', '还没有选择文件。先点「下载 CSV 样表」，填好后再选择文件。'); return; }
    if (f.size > 5 * 1024 * 1024) { diyMsg('err', '<b>文件超过 5 MB</b>，请拆分后再导入；原有数据未改动。'); return; }
    var ext = String(f.name).toLowerCase().split('.').pop();
    var btn = document.getElementById('diyImportBtn'); if (btn) btn.disabled = true;
    diyMsg('work', '正在读取并校验「' + esc(f.name) + '」…');
    try {
      var buf = await f.arrayBuffer(), res;
      if (ext === 'xlsx') res = E.parseImportCSV(await xlsxToCSV(new Uint8Array(buf)));
      else if (ext === 'json') res = E.parseImportJSON(decodeBuffer(buf));
      else if (ext === 'csv' || ext === 'tsv' || ext === 'txt') res = E.parseImportCSV(decodeBuffer(buf));
      else throw new Error('支持 .csv / .xlsx / .json；.xls 请先另存为 .xlsx 或 .csv。');
      if (!res.ok) {
        diyMsg('err', '<b>导入失败，原有数据未改动</b><ul>' + res.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>');
        return;
      }
      var modeEl = document.getElementById('diyMode'), mode = modeEl ? modeEl.value : 'append';
      var base = mode === 'replace' ? [] : S.dataset.enterprises.slice();
      var combined = base.concat(clone(res.enterprises));
      if (combined.length > 100) {
        diyMsg('err', '<b>导入后共 ' + combined.length + ' 家，超过 100 家上限</b>；已停止，原有数据未改动。');
        return;
      }
      S.datasetBackup = clone(S.dataset);
      S.dataset = { source: 'import', fileName: clip(f.name, 80), enterprises: combined };
      saveDataset(); renderImportedUI(); renderHome(); updateDiyPreview();
      if (fi) fi.value = '';
      setImportMsgSuccess(res, f.name, combined, mode);
      var idx = mode === 'replace' ? 0 : (combined.length - res.enterprises.length);
      addLog('导入数据', f.name + ' · ' + res.enterprises.length + ' 家');
      updateDiyPreview();
      openImported(idx);
    } catch (err) {
      diyMsg('err', '<b>导入失败，原有数据未改动</b><div>' + esc(err && err.message ? err.message : '文件读取失败') + '</div>');
    } finally { if (btn) btn.disabled = false; }
  }
  function setImportMsgSuccess(res, fileName, combined, mode) {
    diyMsg('ok', '<b>导入成功</b>：从「' + esc(fileName) + '」读入 ' + res.enterprises.length + ' 家，' +
      (mode === 'replace' ? '已替换原有导入数据' : '已追加到原有导入数据') + '；当前共 ' + combined.length + ' 家。数据只在本机处理。');
  }
  function undoImport() {
    if (!S.datasetBackup) { toast('没有可撤销的导入'); return; }
    var prevName = S.dataset.enterprises[0] ? S.dataset.enterprises[0].name : '';
    S.dataset = clone(S.datasetBackup); S.datasetBackup = null;
    saveDataset(); renderImportedUI(); renderHome(); updateDiyPreview();
    var cur = S.report && S.reportSource === 'import' ? S.report.name : '';
    var found = -1;
    for (var i = 0; i < S.dataset.enterprises.length; i++) if (S.dataset.enterprises[i].name === cur || S.dataset.enterprises[i].name === prevName) { found = i; break; }
    if (S.reportSource === 'import' && S.report) {
      if (found >= 0) openImported(found);
      else { S.report = null; S.reportCtx = null; S.reportSource = ''; showView('diy'); }
    }
    addLog('撤销导入', '恢复到上一次导入前的数据');
    toast('已撤销上一次导入');
  }
  function clearImported() {
    requirePin('清空已导入的全部企业数据', function () {
      S.dataset = { source: '', fileName: '', enterprises: [] }; S.datasetBackup = null;
      saveDataset(); renderImportedUI(); renderHome(); updateDiyPreview();
      if (S.report && S.reportSource === 'import') { S.report = null; S.reportCtx = null; S.reportSource = ''; showView('home'); }
      addLog('清空导入', '删除本机导入的全部企业数据');
      toast('已清空导入数据');
    });
  }
  function removeImportedConfirm(index) {
    removeImported(index); updateDiyPreview();
    var undo = document.getElementById('btnUndoImport'); if (undo) undo.disabled = !S.datasetBackup;
  }
  function requirePin(label, action) {
    if (!S.cfg.adminPin) { action(); return; }
    var modal = document.getElementById('pinModal'); if (!modal) { action(); return; }
    S.pinAction = action;
    setText('pinTitle', '管理员确认');
    setText('pinHint', '此操作：' + label + '。请输入管理员口令。');
    var inp = document.getElementById('pinInput'), err = document.getElementById('pinErr');
    if (inp) inp.value = ''; if (err) err.textContent = '';
    modal.hidden = false; modal.removeAttribute('hidden'); modal.classList.remove('hide'); modal.classList.add('on');
    setTimeout(function () { if (inp) inp.focus(); }, 30);
  }
  function closePin() {
    var modal = document.getElementById('pinModal'); if (modal) { modal.classList.add('hidden'); modal.setAttribute('hidden', ''); modal.classList.remove('on'); }
    S.pinAction = null;
  }
  function submitPin() {
    var inp = document.getElementById('pinInput'), err = document.getElementById('pinErr');
    var val = clip(inp ? inp.value : '', 12);
    if (!S.cfg.adminPin) { closePin(); return; }
    if (val !== S.cfg.adminPin) { if (err) err.textContent = '口令不正确，请重试。'; if (inp) { inp.select(); inp.focus(); } return; }
    var fn = S.pinAction; closePin(); if (fn) fn();
  }
  function resetDiyDefaults() {
    requirePin('恢复默认品牌与计价口径', function () {
      S.cfg.branding = E.defaultBranding(); S.cfg.pricing = E.resetPricing(); saveConfig();
      renderDiyForm(); refreshAfterConfig(); addLog('恢复默认', '品牌与计价口径'); toast('已恢复默认品牌与计价口径');
    });
  }
  function clearAllLocal() {
    requirePin('清空本机 DIY 设置、导入数据与使用记录', function () {
      try { localStorage.removeItem(DIY_KEY); localStorage.removeItem(DATA_KEY); localStorage.removeItem(LOG_KEY); } catch (e) { /* 忽略 */ }
      S.cfg = defaultCfg(); E.resetPricing();
      S.dataset = { source: '', fileName: '', enterprises: [] }; S.datasetBackup = null;
      S.logs = []; S.report = null; S.reportCtx = null; S.reportSource = '';
      renderLogs(); renderDiyForm(); renderHome(); renderSampleLib(); renderImportedUI(); applyBranding(); applyTheme();
      if (S.view === 'report' || S.view === 'chat') showView('home'); else { showView(S.view); updateDiyPreview(); }
      toast('已清空本机全部数据');
    });
  }
  function exportLogsCSV() {
    if (!S.logs.length) { toast('还没有使用记录可导出'); return; }
    var rows = [['时间', '操作', '内容']];
    S.logs.forEach(function (e) {
      var d = new Date(e.t);
      var ts = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
      rows.push([ts, e.k || '', e.x || '']);
    });
    var text = '\uFEFF' + rows.map(function (r) { return r.map(csvQuote).join(','); }).join('\r\n') + '\r\n';
    if (downloadText('SAIG31-使用记录-' + new Date().toISOString().slice(0, 10) + '.csv', text, 'text/csv')) {
      addLog('导出记录', '使用记录 CSV');
      toast('已开始下载使用记录 CSV');
    }
  }
  function downloadImportTemplate(kind) {
    if (kind === 'json') { if (downloadText('SAIG31-导入样表.json', E.importSampleJSON(), 'application/json')) addLog('下载样表', 'JSON'); }
    else { if (downloadText('SAIG31-导入样表.csv', E.importSampleCSV(), 'text/csv')) addLog('下载样表', 'CSV'); }
  }

  var CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    var t = [];
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
    CRC_TABLE = t; return t;
  }
  function crc32(u8) {
    var t = crcTable(), c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = (c >>> 8) ^ t[(c ^ u8[i]) & 0xFF];
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function makeZipBlob(files) {
    var enc = new TextEncoder(), now = new Date(), parts = [], central = [], offset = 0;
    var time = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((Math.floor(now.getSeconds() / 2)) & 31);
    var date = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    files.forEach(function (f) {
      var name = enc.encode(f.name);
      var data = (typeof f.data === 'string') ? enc.encode(f.data) : new Uint8Array(f.data);
      var crc = crc32(data);
      var lh = new Uint8Array(30 + name.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true);
      dv.setUint16(10, time, true); dv.setUint16(12, date, true); dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true); dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
      lh.set(name, 30);
      parts.push(lh, data);
      var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true); cv.setUint16(12, time, true); cv.setUint16(14, date, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true); cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true); cv.setUint32(42, offset, true); ch.set(name, 46);
      central.push(ch);
      offset += lh.length + data.length;
    });
    var csize = 0; central.forEach(function (x) { csize += x.length; });
    var eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, csize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [eocd]), { type: 'application/zip' });
  }
  function packEnterprises() {
    if (S.dataset.enterprises.length) {
      return S.dataset.enterprises.map(function (e) {
        return { name: e.name, answers: e.answers, elapsedSec: e.elapsedSec, sample: false, imported: true, sourceLabel: '导入数据' };
      });
    }
    return E.SAMPLES.map(function (s) {
      var smp = E.getSample(s.id);
      return { name: s.name, answers: s.answers, elapsedSec: smp.demoElapsed, sample: true, imported: false, sourceLabel: '虚构样例' };
    });
  }
  function packReport(en) {
    return E.generateReport({ name: en.name, answers: clone(en.answers) }, {
      sample: !!en.sample, imported: !!en.imported, elapsedSec: en.elapsedSec || 0, branding: clone(S.cfg.branding)
    });
  }
  function setPackStatus(text, kind) {
    var el = document.getElementById('packStatus'); if (!el) return;
    el.className = 'pack-status ' + (kind || '');
    el.textContent = text;
  }
  function setPackButtons(busy) {
    S.packBusy = busy;
    $$('[data-oneclick="pack"]').forEach(function (b) {
      if (busy) {
        if (!b.getAttribute('data-label')) b.setAttribute('data-label', b.textContent);
        b.disabled = true; b.textContent = '正在生成…'; b.setAttribute('aria-busy', 'true');
      } else {
        b.disabled = false; var label = b.getAttribute('data-label'); if (label) b.textContent = label; b.removeAttribute('aria-busy');
      }
    });
  }
  function oneClickPack() {
    if (S.packBusy) return;
    var ents = packEnterprises();
    if (!ents.length) { toast('没有可打包的企业'); return; }
    var files = [], reports = [], i = 0, stamp = new Date();
    setPackButtons(true);
    setPackStatus('正在准备 ' + ents.length + ' 家企业的报告…', 'work');
    toast('开始生成整包：共 ' + ents.length + ' 家');
    addLog('一键整包', '开始 · ' + ents.length + ' 家');
    setTimeout(function step() {
      if (i >= ents.length) { finishPack(); return; }
      var en = ents[i];
      setPackStatus('正在生成 ' + (i + 1) + ' / ' + ents.length + ' · ' + en.name, 'work');
      try {
        var rep = packReport(en);
        reports.push({ en: en, rep: rep });
        files.push({ name: '诊断报告/' + pad2(i + 1) + '-' + safeFileName(en.name, 28) + '-诊断报告.md', data: rep.markdown });
        i++; setTimeout(step, 18);
      } catch (err) {
        failPack(err);
      }
    }, 30);

    function finishPack() {
      try {
        setPackStatus('正在打包 ZIP…', 'work');
        var rows = [['企业称呼', '数据来源', '先做智能体', '参考价格', '人天', '工期', '预算闸门', '报告文件']];
        reports.forEach(function (x, idx) {
          var a = x.rep.agents[0];
          var fname = pad2(idx + 1) + '-' + safeFileName(x.en.name, 28) + '-诊断报告.md';
          rows.push([x.en.name, x.en.sourceLabel, a.name, x.rep.totals.priceText, x.rep.totals.daysText, x.rep.totals.workText, x.rep.budget.text, fname]);
        });
        var csv = '\uFEFF' + rows.map(function (r) { return r.map(csvQuote).join(','); }).join('\r\n') + '\r\n';
        var stampStr = stamp.getFullYear() + pad2(stamp.getMonth() + 1) + pad2(stamp.getDate()) + '-' + pad2(stamp.getHours()) + pad2(stamp.getMinutes());
        var guide = 'SAIG #31 企业 AI 转型快速诊断 · 整包说明\r\n' +
          '生成时间：' + stamp.toLocaleString() + '\r\n' +
          '诊断品牌：' + S.cfg.branding.brandName + '（' + S.cfg.branding.orgName + '）\r\n' +
          '数据来源：' + (S.dataset.enterprises.length ? (S.dataset.fileName || '本机导入') : '3 家虚构样例（仅演示，不代表真实企业）') + '\r\n' +
          '企业数量：' + reports.length + '\r\n\r\n' +
          '本包内容：\r\n- 诊断报告/：每家企业一份 Markdown 报告，可直接粘贴到 Word / 飞书 / 邮件，或打开网页版打印为 PDF。\r\n' +
          '- 汇总表.csv：企业、先做智能体、价格、人天、工期与预算闸门一行查看。\r\n' +
          '- 导入样表.csv：改成自己的企业后可回网页「DIY 设置」导入。\r\n' +
          '- DIY设置.json：本次品牌、Logo 文字、主色与计价口径。\r\n\r\n' +
          '边界：不承诺收益数字；价格区间来自公开依据与本机参数，正式报价需按接口、资料与驻场情况重新询价。\r\n' +
          '本包由浏览器本地生成，未上传任何数据，也未调用外部接口。\r\n';
        files.push({ name: '汇总表.csv', data: csv });
        files.push({ name: '导入样表.csv', data: E.importSampleCSV() });
        files.push({ name: 'DIY设置.json', data: JSON.stringify({ generatedAt: stamp.toISOString(), branding: S.cfg.branding, pricing: E.getPricing(), dataset: { source: S.dataset.enterprises.length ? 'import' : 'samples', count: reports.length } }, null, 2) });
        files.push({ name: '00-整包说明.txt', data: guide });
        var zip = makeZipBlob(files);
        downloadBlob('SAIG31-企业AI诊断整包-' + stampStr + '.zip', zip);
        setPackStatus('完成：' + reports.length + ' 份报告已打包，ZIP 下载已开始。', 'ok');
        addLog('一键整包', '完成 · ' + reports.length + ' 家 · ZIP');
        toast('整包已生成：' + reports.length + ' 份报告 + 汇总表');
      } catch (err) { failPack(err); return; }
      setPackButtons(false);
    }
    function failPack(err) {
      setPackButtons(false);
      setPackStatus('生成失败：' + (err && err.message ? err.message : '未知错误') + '；可再点一次重试。', 'err');
      toast('整包生成失败，可以再点一次重试');
    }
  }

  /* ---------------- 事件 ---------------- */
  function doAction(act) {
    if (act === 'rediagnose') { startChat(); return; }
    if (act === 'report-from-chat') {
      if (S.report) { renderReport(); showView('report'); }
      else finishDiagnosis();
      return;
    }
    if (act === 'download') { downloadMd(); return; }
    if (act === 'print') { doPrint(); return; }
    if (act === 'copy') { copyMd(); return; }
  }

  function onClick(e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('#pinOk')) { submitPin(); return; }
    if (t.closest('#pinCancel')) { closePin(); return; }
    if (t.id === 'pinModal') { closePin(); return; }
    var goBtn = t.closest('[data-go]');
    if (goBtn) { go(goBtn.getAttribute('data-go')); return; }
    if (t.closest('#btnStart')) { startChat(); return; }
    if (t.closest('#brandBtn')) { showView('home'); return; }
    if (t.closest('#btnChatRestart')) { startChat(); return; }
    var so = t.closest('[data-sample-open]');
    if (so) { openSample(so.getAttribute('data-sample-open')); return; }
    var sr = t.closest('[data-sample-replay]');
    if (sr) { replaySample(sr.getAttribute('data-sample-replay'), 10, null); return; }
    var io = t.closest('[data-import-open]');
    if (io) { openImported(parseInt(io.getAttribute('data-import-open'), 10)); return; }
    var idel = t.closest('[data-import-del]');
    if (idel) { removeImportedConfirm(parseInt(idel.getAttribute('data-import-del'), 10)); return; }
    var packBtn = t.closest('[data-oneclick="pack"]');
    if (packBtn) { oneClickPack(); return; }
    if (t.closest('#btnResetDiy')) { resetDiyDefaults(); return; }
    if (t.closest('#btnClearAll')) { clearAllLocal(); return; }
    if (t.closest('#btnClearData')) { clearImported(); return; }
    if (t.closest('#btnUndoImport')) { undoImport(); return; }
    if (t.closest('#btnExportLogs')) { exportLogsCSV(); return; }
    if (t.closest('#btnSampleCsv')) { downloadImportTemplate('csv'); return; }
    if (t.closest('#btnSampleJson')) { downloadImportTemplate('json'); return; }
    if (t.closest('#diyImportBtn')) { handleImport(); return; }
    var opt = t.closest('#chatAsk .opt');
    if (opt) { chooseOption(opt.getAttribute('data-v')); return; }
    if (t.closest('#chatSend')) { submitTyped(); return; }
    var act = t.closest('[data-act]');
    if (act) { doAction(act.getAttribute('data-act')); return; }
    if (t.closest('#btnClearLogs')) { clearLogs(); return; }
  }
  function onInput(e) {
    var t = e.target; if (!t || !t.id) return;
    if (t.id === 'diyPrimary') { applyBrandForm(); return; }
    var isBrand = false;
    for (var i = 0; i < BRAND_FIELDS.length; i++) if (BRAND_FIELDS[i][1] === t.id) { isBrand = true; break; }
    if (isBrand) { applyBrandForm(); return; }
    if (t.id.indexOf('diy_') === 0) {
      var key = t.id.slice(4);
      if (PARAM_KEYS.indexOf(key) >= 0) applyPriceForm();
    }
  }
  function onChange(e) {
    var t = e.target; if (!t || !t.id) return;
    if (t.id === 'diyPin') { savePinField(); return; }
    if (t.id === 'diyPrimary') { applyBrandForm(); }
  }
  function onKeydown(e) {
    var t = e.target;
    if (t && (t.id === 'pinInput' || t.closest && t.closest('#pinModal'))) {
      if (e.key === 'Enter') { e.preventDefault(); submitPin(); return; }
      if (e.key === 'Escape') { e.preventDefault(); closePin(); return; }
    }
    if (e.key !== 'Enter') return;
    if (!t) return;
    if (t.id === 'chatInput') { e.preventDefault(); submitTyped(); }
    else if (t.id === 'companyInput') { e.preventDefault(); startChat(); }
  }

  /* ---------------- R7：今天的新发现 · 功能地图 · 快捷键 ---------------- */
  var R7_TIPS = [
    { t: '按 ? 打开功能地图：1–6 直接切页，所有入口一眼看全。' },
    { t: '首页「今天的新发现」点一下就换下一条，本机会记住你看到第几条。' },
    { t: '想换成你们公司？DIY 设置里改品牌名、Logo 字、主色和计价口径，改完即时生效，刷新不丢。' },
    { t: '有企业名单？下载 CSV 样表，填好导入，整套页面换成你的企业，原数据不覆盖、可撤销。' },
    { t: '点一下「一键整包 ZIP」：每家企业一份报告 + 汇总表 + 导入样表 + DIY 设置，一次下载。' },
    { t: '报告里的价格公式摊开给你看：人天 × 单价、人天 ÷ 并行人数 ÷ 有效工时，全部可复算。' },
    { t: '使用记录只在这台电脑上：DIY 里可导出 CSV，管理员口令保护清空与恢复默认。' }
  ];
  function r7Idx() {
    var n = 0;
    try { n = parseInt(localStorage.getItem(DISCOVERY_KEY) || '0', 10) || 0; } catch (e) { n = 0; }
    return ((n % R7_TIPS.length) + R7_TIPS.length) % R7_TIPS.length;
  }
  function renderDiscovery(advance) {
    var el = document.getElementById('discoveryText'), no = document.getElementById('discoveryNo');
    if (!el) return;
    var idx = r7Idx();
    if (advance) { idx = (idx + 1) % R7_TIPS.length; try { localStorage.setItem(DISCOVERY_KEY, String(idx)); } catch (e) {} }
    el.textContent = R7_TIPS[idx].t;
    if (no) no.textContent = (idx + 1) + ' / ' + R7_TIPS.length;
  }
  function openMap() {
    var m = document.getElementById('mapModal'); if (!m) return;
    m.classList.remove('hide'); m.removeAttribute('hidden'); m.classList.add('on');
    m.setAttribute('aria-hidden', 'false');
  }
  function closeMap() {
    var m = document.getElementById('mapModal'); if (!m) return;
    m.classList.add('hide'); m.setAttribute('hidden', ''); m.classList.remove('on');
  }
  function r7IsTyping(e) {
    var t = e.target;
    return !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.closest && t.closest('#pinModal'))));
  }
  function initR7() {
    var disc = document.getElementById('todayDiscovery');
    if (disc) disc.addEventListener('click', function () { renderDiscovery(true); });
    var bm = document.getElementById('btnMap'); if (bm) bm.addEventListener('click', openMap);
    var mc = document.getElementById('mapClose'); if (mc) mc.addEventListener('click', closeMap);
    var mm = document.getElementById('mapModal');
    if (mm) mm.addEventListener('click', function (e) {
      if (e.target === mm) closeMap();
      var g = e.target.closest && e.target.closest('[data-go]'); if (g) closeMap();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeMap(); return; }
      if (r7IsTyping(e)) return;
      if (e.key === '?') {
        e.preventDefault();
        var m = document.getElementById('mapModal');
        if (m && !m.classList.contains('hide')) closeMap(); else openMap();
        return;
      }
      var map = { '1': 'home', '2': 'chat', '3': 'samples', '4': 'price', '5': 'diy', '6': 'guide' };
      if (map[e.key]) { closeMap(); go(map[e.key]); }
    });
    renderDiscovery(true);
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    loadConfig();
    loadDataset();
    loadLogs();
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKeydown);
    applyBranding(); applyTheme();
    renderPricePage(); renderHome(); renderSampleLib(); renderImportedUI(); renderDiyForm(); renderSide();
    initR7();
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
    if (q) {
      var demo = q.get('demo');
      if (demo === 'chat') {
        var stepRaw = q.get('step'); var elRaw = q.get('elapsed');
        var step = stepRaw == null ? 0 : parseInt(stepRaw, 10);
        var el = elRaw == null ? null : parseInt(elRaw, 10);
        replaySample(q.get('sample') || 'huachen', step, el);
        return;
      }
      if (demo === 'report') { openSample(q.get('sample') || 'huachen'); return; }
      if (q.get('sample')) { openSample(q.get('sample')); return; }
      if (demo === 'price' || demo === 'samples' || demo === 'guide' || demo === 'diy') { showView(demo); return; }
    }
    showView('home');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // 供 e2e / 截图脚本做只读探针（不改变状态）
  window.SAIG31 = {
    state: function () {
      return {
        view: S.view, active: S.active, qIndex: S.qIndex, name: S.name,
        answers: JSON.parse(JSON.stringify(S.answers)),
        reportId: S.report ? S.report.id : null,
        reportSample: S.report ? !!S.report.sample : null,
        reportImported: S.report ? !!S.report.imported : null,
        reportBrand: S.report && S.report.branding ? S.report.branding.brandName : null,
        elapsed: currentElapsed(), logs: S.logs.length,
        brandName: S.cfg.branding.brandName, logoText: S.cfg.branding.logoText,
        primary: S.cfg.branding.primary, orgName: S.cfg.branding.orgName,
        pricing: E.getPricing(), adminPinSet: !!S.cfg.adminPin,
        datasetCount: S.dataset.enterprises.length, dataFileName: S.dataset.fileName,
        packBusy: S.packBusy, hasBackup: !!S.datasetBackup
      };
    },
    version: E.VERSION
  };
})();
