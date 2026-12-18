/* Mark印 · 时间胶囊 — app.js（原生 JS，无外部依赖） */
(function () {
  'use strict';
  var C = window.CapsuleCore, D = window.CapsuleCard, X = window.CapsuleCrypto, E = window.CapsuleEnvelope;
  var INDEX_KEY = 'saig33.v1', LOG_KEY = 'saig33.log.v1', DRAFT_KEY = 'saig33.draft.v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(sec) { sec = Math.max(0, Math.round(Number(sec) || 0)); return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60); }
  function dot(iso) { return String(iso || '').replace(/-/g, '.'); }
  function randId(n) { var s = 'abcdefghijklmnopqrstuvwxyz0123456789', out = '', a = new Uint8Array(n); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); }); for (var i = 0; i < n; i++) out += s[a[i] % s.length]; return out; }
  function byId(id) { return document.getElementById(id); }

  var S = {
    view: 'home', active: false, step: 0, answers: {}, startAt: 0, elapsedBase: 0, elapsedFrozen: false, timerId: null,
    replay: false, replaySample: null, theme: 'stars', sealed: false, sealing: false, opened: true,
    result: null, save: null, server: { ok: false, base: null, lan: '', port: 0 }, logs: []
  };

  /* ============================ storage ============================ */
  function loadIndex() { try { var a = JSON.parse(localStorage.getItem(INDEX_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveIndex(a) { localStorage.setItem(INDEX_KEY, JSON.stringify(a)); }
  function loadLogs() { try { var a = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveLogs() { try { localStorage.setItem(LOG_KEY, JSON.stringify(S.logs)); } catch (e) {} }

  /* ============================ 草稿（误关页面可以接着写） ============================ */
  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (!d || d.v !== 1 || !d.answers || typeof d.answers !== 'object') return null;
      if (!C.hasContent(d.answers) && !(d.cur && String(d.cur).trim())) return null;
      return d;
    } catch (e) { return null; }
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} renderDraftBar(); }
  function saveDraft() {
    if (!S.active || S.replay || S.sealed) return;
    try {
      var cur = (S.step < 5 && S.view === 'chat' && byId('chatInput')) ? (byId('chatInput').value || '') : '';
      if (!C.hasContent(S.answers) && !cur.trim()) return;
      var d = { v: 1, savedAt: Date.now(), step: S.step, answers: S.answers, cur: cur, curStep: S.step, theme: S.theme, elapsed: currentElapsed() };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (e) {}
  }
  function renderDraftBar() {
    var bar = byId('draftBar'); if (!bar) return;
    var d = loadDraft(); var btn = byId('btnStart');
    if (!d) {
      bar.hidden = true;
      if (btn) btn.innerHTML = '开始写信 <span aria-hidden="true">→</span>';
      return;
    }
    var a = C.normalizeAnswers(d.answers || {}), done = 0;
    ['now', 'memory', 'question', 'wish'].forEach(function (k) { if (a[k]) done++; });
    var when = '';
    try { var dt = new Date(d.savedAt); when = (dt.getMonth() + 1) + '-' + pad2(dt.getDate()) + ' ' + pad2(dt.getHours()) + ':' + pad2(dt.getMinutes()); } catch (e) {}
    var where = (d.step >= 5) ? '整封信都写好了，就差封存' : ('写到第 ' + (Math.min(4, d.step) + 1) + ' 句');
    byId('draftBarText').textContent = '草稿自动存在这台设备上 · ' + where + '（已写 ' + done + ' 句' + (when ? ' · ' + when : '') + '）';
    bar.hidden = false;
    if (btn) btn.innerHTML = '继续写上次的信 <span aria-hidden="true">→</span>';
  }

  function toast(msg) {
    var w = byId('toastWrap'); if (!w) return;
    var d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; w.appendChild(d);
    setTimeout(function () { try { d.remove(); } catch (e) {} }, 3200);
  }

  function logEvent(kind, detail) {
    var d = new Date(); var entry = { t: d.toISOString(), kind: kind, detail: detail || '' };
    S.logs.push(entry); if (S.logs.length > 100) S.logs = S.logs.slice(-100); saveLogs();
    if (S.view === 'guide') renderLogs();
    if (S.server.ok && (location.protocol === 'http:' || location.protocol === 'https:')) {
      try {
        fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: entry.t, kind: kind, note: (detail || '').slice(0, 60) }) }).catch(function () {});
      } catch (e) {}
    }
  }
  function renderLogs() {
    var box = byId('guideLogs'); if (!box) return;
    if (!S.logs.length) { box.innerHTML = '<li class="log-empty">还没有记录。写一封信、下载卡片或打开胶囊后，这里会多一行（不记录内容）。</li>'; return; }
    box.innerHTML = S.logs.slice(-12).reverse().map(function (e) {
      var d = new Date(e.t);
      var ts = (d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
      return '<li><time>' + esc(ts) + '</time><span>' + esc(e.kind) + (e.detail ? ' · ' + esc(e.detail) : '') + '</span></li>';
    }).join('');
  }

  /* ============================ timer ============================ */
  function currentElapsed() {
    if (S.elapsedFrozen) return S.elapsedBase;
    if (S.startAt) return S.elapsedBase + Math.floor((Date.now() - S.startAt) / 1000);
    return S.elapsedBase;
  }
  function updateTimerLabels() {
    var t = fmt(currentElapsed());
    var a = byId('topTimer'); if (a) a.textContent = t;
    var b = byId('sideTimer'); if (b) b.textContent = t;
  }
  function startTicking() { if (S.timerId) return; S.timerId = setInterval(updateTimerLabels, 500); }
  function stopTicking() { if (S.timerId) { clearInterval(S.timerId); S.timerId = null; } }
  function stopAndFreezeTimer(elapsed) { stopTicking(); S.elapsedBase = elapsed; S.startAt = 0; S.elapsedFrozen = true; updateTimerLabels(); }

  /* ============================ views ============================ */
  function showView(v) {
    S.view = v;
    $$('.view').forEach(function (x) { x.classList.toggle('on', x.id === 'view-' + v); });
    document.body.setAttribute('data-view', v);
    var navKey = v === 'home' ? 'home' : (v === 'review' ? 'chat' : (v === 'result' ? ((S.save && S.save.mode === 'sample') ? 'samples' : 'list') : v));
    $$('#nav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === navKey); });
    byId('topTimer').hidden = !(v === 'chat' || v === 'review');
    if (v === 'guide') renderLogs();
    if (v === 'list') renderList();
    updateTimerLabels();
    if (v === 'home') renderDraftBar();
    window.scrollTo(0, 0);
  }

  function handleGo(go) {
    if (go === 'home') { showView('home'); return; }
    if (go === 'chat') {
      if (!S.active) { startFreshChat(); return; }
      if (S.step > 4) S.step = 4;
      renderChat(); showView('chat'); return;
    }
    if (go === 'samples') { showView('samples'); return; }
    if (go === 'list') { renderList(); showView('list'); return; }
    if (go === 'guide') { renderLogs(); showView('guide'); return; }
    showView('home');
  }

  /* ============================ samples ============================ */
  function sampleCardsHTML(ids) {
    return ids.map(function (id) {
      var s = C.getSample(id), th = C.themeById(s.theme);
      return '<article class="sample-card"><canvas class="sc-canvas" width="900" height="1260"></canvas><div class="sample-body"><div class="sc-head"><span class="tag sample">示例 · 虚构演示</span><span class="tag">主题 · ' + esc(th.name) + '</span></div><h3 class="sample-name">' + esc(s.sign) + '</h3><p class="sample-blurb">' + esc(s.blurb) + '。用时 ' + fmt(s.elapsedSec) + '，回答了 4 句——每一句都是这位虚构的人自己写的。</p><div class="sample-actions"><button class="btn btn-primary btn-sm" type="button" data-sample-open="' + id + '">打开这封示例信</button><button class="btn btn-line btn-sm" type="button" data-sample-replay="' + id + '">回放这段对话</button></div></div></article>';
    }).join('');
  }
  function fillSampleCards(box, ids) {
    if (!box) return;
    box.innerHTML = sampleCardsHTML(ids);
    var cvs = box.querySelectorAll('canvas');
    ids.forEach(function (id, i) {
      var sc = C.sampleCapsule(id); if (!sc || !cvs[i]) return;
      D.drawCard(cvs[i], { theme: sc.theme, quote: sc.quote, sign: sc.sign, createdAt: sc.createdAt, openDate: sc.openDate, sample: true }, { scale: 1 });
    });
  }
  function drawHero() {
    var sc = C.sampleCapsule('acheng'); if (!sc) return;
    D.drawCard(byId('heroCard'), { theme: sc.theme, quote: sc.quote, sign: sc.sign, createdAt: sc.createdAt, openDate: sc.openDate, sample: true }, { scale: 1 });
  }

  /* ============================ chat ============================ */
  function startFreshChat() {
    stopTicking();
    S.active = true; S.step = 0; S.answers = {}; S.elapsedBase = 0; S.elapsedFrozen = false;
    S.replay = false; S.replaySample = null; S.theme = 'stars'; S.result = null; S.save = null; S.sealed = false; S.sealing = false; S.opened = true;
    S.envOpts = null;
    byId('linkError').hidden = true; byId('resultContent').hidden = false;
    S.startAt = Date.now(); startTicking();
    renderChat(); showView('chat');
    logEvent('开始写信', '');
  }

  function resumeDraft() {
    var d = loadDraft(); if (!d) { startFreshChat(); return; }
    stopTicking();
    S.active = true; S.answers = d.answers || {}; S.step = Math.min(5, Math.max(0, Number(d.step) || 0));
    S.theme = (d.theme && C.themeById(d.theme)) ? d.theme : 'stars';
    S.replay = false; S.replaySample = null; S.result = null; S.save = null; S.sealed = false; S.sealing = false; S.opened = true;
    S.envOpts = null;
    S.elapsedBase = Math.max(0, Number(d.elapsed) || 0); S.elapsedFrozen = false; S.startAt = Date.now();
    byId('linkError').hidden = true; byId('resultContent').hidden = false;
    startTicking();
    if (S.step >= 5) { S.step = 5; showReview(); }
    else {
      renderChat(); showView('chat');
      var inp = byId('chatInput');
      if (d.curStep === S.step && d.cur) { inp.value = d.cur; updateCounter(); }
      try { inp.focus(); } catch (e) {}
    }
    logEvent('继续草稿', '第 ' + (Math.min(4, S.step) + 1) + ' 句');
  }

  function replayChat(id, step, elapsed) {
    var s = C.getSample(id); if (!s) { startFreshChat(); return; }
    stopTicking();
    step = Math.max(0, Math.min(5, Number(step) || 0));
    S.active = true; S.step = Math.min(step, 4); S.answers = {}; S.replay = true; S.replaySample = id; S.theme = s.theme;
    S.startAt = 0; S.elapsedBase = Math.max(0, Number(elapsed) || 0); S.elapsedFrozen = true;
    S.result = null; S.save = null; S.sealed = false; S.sealing = false; S.opened = true;
    C.STEPS.slice(0, step).forEach(function (st) { if (s.answers[st.id]) S.answers[st.id] = s.answers[st.id]; });
    byId('linkError').hidden = true; byId('resultContent').hidden = false;
    if (step >= 5) { S.step = 5; showReview(); } else { renderChat(); showView('chat'); }
  }

  function renderSideLetter() {
    var box = byId('sideLetter'); if (!box) return;
    var a = C.normalizeAnswers(S.answers);
    var h = '<div class="sl-salute">给十年后的自己：</div>';
    var any = false;
    ['now', 'memory', 'question', 'wish'].forEach(function (id, i) {
      var v = a[id], st = C.STEPS[i];
      if (v) { any = true; h += '<div class="sl-line">' + esc(C.terminal(v, st.kind)) + '</div>'; }
      else h += '<div class="sl-empty">〔第 ' + (i + 1) + ' 句还没写〕</div>';
    });
    if (any) h += '<div class="sl-sign">落款：' + esc(a.sign || C.FIXED.signFallback) + '</div>';
    box.innerHTML = h;
  }

  function updateCounter() {
    var inp = byId('chatInput'), st = C.STEPS[Math.min(S.step, 4)], c = byId('chatCounter');
    if (c) c.textContent = (inp.value || '').length + ' / ' + st.max;
  }

  function oracleHook(name) { try { if (window.CapsuleOracle && typeof window.CapsuleOracle[name] === 'function') window.CapsuleOracle[name](); } catch (e) {} }

  function renderChat() {
    var step = Math.min(S.step, 4); S.step = step;
    var st = C.STEPS[step]; var s = S.replaySample ? C.getSample(S.replaySample) : null;
    byId('chatStepNo').textContent = '第 ' + (step + 1) + ' / 5 句';
    byId('chatTag').textContent = st.tag;
    byId('chatQuestion').textContent = st.q;
    byId('chatHint').textContent = st.hint;
    byId('chatWhy').textContent = '为什么问这句：' + st.why;
    byId('chatEx').textContent = st.ex;
    var inp = byId('chatInput'); inp.maxLength = st.max; inp.placeholder = st.ph;
    var val = S.answers[st.id];
    if ((val === undefined || val === '') && s && st.id === 'sign' && step === 4) val = s.answers.sign;
    inp.value = val || '';
    updateCounter();
    byId('chatBar').style.width = Math.round(step / 5 * 100) + '%';
    byId('btnPrev').disabled = step === 0;
    byId('chatNext').textContent = step === 4 ? '看看我的信 →' : '下一句 →';
    byId('btnSkip').textContent = st.id === 'sign' ? '用“此刻的我”' : '跳过这句';
    byId('chatErr').textContent = '';
    var banner = byId('chatBanner');
    if (S.replay && s) {
      banner.hidden = false;
      var filled = C.STEPS.filter(function (x) { return !!S.answers[x.id]; }).length;
      byId('chatBannerText').textContent = '示例回放 · 虚构演示 · ' + s.blurb + ' · 已填 ' + filled + '/5 句；继续作答会基于这位虚构的人。';
    } else banner.hidden = true;
    renderSideLetter();
    updateTimerLabels();
    oracleHook('onChat');
  }

  function acceptAnswer(skip) {
    var step = S.step; if (step > 4) return;
    var st = C.STEPS[step];
    var v = skip ? '' : C.cleanAnswer(byId('chatInput').value, st.max);
    if (!skip) {
      if (!v && !st.optional) { byId('chatErr').textContent = '写一句你自己的话，或者点“跳过这句”。'; return; }
    }
    S.answers[st.id] = v;
    if (skip) logEvent('跳过一句', '第 ' + (step + 1) + ' 句');
    S.step = step + 1;
    if (S.step >= 5) { finishQuestions(); return; }
    renderChat();
    saveDraft();
    try { byId('chatInput').focus(); } catch (e) {}
  }
  function finishQuestions() { S.step = 5; showReview(); }

  /* ============================ review ============================ */
  function reviewData() {
    var created = C.todayISO(); var a = C.normalizeAnswers(S.answers); var letter = C.composeLetter(a, { createdAt: created });
    var quote = a.wish ? C.terminal(a.wish, 'statement') : ((letter.lines[0] && letter.lines[0].text) || '');
    return { theme: S.theme, quote: quote || '（还没写下最想说的那一句）', sign: letter.sign, createdAt: created, openDate: C.addYears(created, C.FIXED.openYears || 10), sample: !!S.replaySample };
  }
  function drawReviewCard() { try { D.drawCard(byId('reviewCard'), reviewData(), { scale: 1 }); } catch (e) {} }

  function showReview() {
    S.step = 5;
    var a = C.normalizeAnswers(S.answers);
    var created = C.todayISO();
    var letter = C.composeLetter(a, { createdAt: created });
    var html = '<div class="lp-salute">' + esc(C.FIXED.salutation) + '</div>';
    ['now', 'memory', 'question', 'wish'].forEach(function (id, i) {
      var st = C.STEPS[i], v = a[id];
      html += '<div class="lp-line"><span class="lp-no">第' + st.n.replace(/^0/, '') + '句</span><p class="lp-text' + (v ? '' : ' skipped') + '">' + (v ? esc(C.terminal(v, st.kind)) : '（这句跳过了——空着，不替你补。）') + '</p><button type="button" class="lp-edit" data-edit="' + id + '">' + (v ? '改这句' : '补这句') + '</button></div>';
    });
    html += '<div class="lp-sign">' + esc(C.FIXED.signLabel + letter.sign) + '</div>';
    byId('letterLines').innerHTML = html;
    byId('letterDate').textContent = C.formatCnDate(created);
    byId('reviewMeta').textContent = S.replaySample ? ('示例 · 虚构演示 · 用时 ' + fmt(S.elapsedBase)) : '封存前预览 · 还没保存';
    byId('reviewOpenDate').textContent = C.formatCnDate(C.addYears(created, C.FIXED.openYears || 10));
    byId('themePicker').innerHTML = C.THEMES.map(function (t) {
      return '<button type="button" class="theme-btn' + (t.id === S.theme ? ' on' : '') + '" data-theme="' + t.id + '"><i style="background:linear-gradient(135deg,' + t.sw[0] + ',' + t.sw[1] + ' 55%,' + t.sw[2] + ')"></i>' + esc(t.name) + '</button>';
    }).join('');
    drawReviewCard();
    var ok = !!S.server.ok;
    var shareRadio = byId('saveModeShare');
    shareRadio.disabled = !ok;
    byId('modeShareBox').classList.toggle('disabled', !ok);
    if (!ok && shareRadio.checked) { shareRadio.checked = false; byId('saveModeLocal').checked = true; }
    byId('shareUnavailable').hidden = ok;
    byId('envPass').value = (S.envOpts && S.envOpts.passphrase) || '';
    byId('envPassHint').value = (S.envOpts && S.envOpts.hint) || '';
    byId('confirmOwn').checked = false; byId('confirmShare').checked = false;
    byId('sealErr').textContent = '';
    updateSealState();
    showView('review');
    saveDraft();
    oracleHook('onReview');
  }

  function updateSealState() {
    var share = byId('saveModeShare').checked;
    var own = byId('confirmOwn').checked;
    var agree = !share || byId('confirmShare').checked;
    byId('modeLocalBox').classList.toggle('on', !share);
    byId('modeShareBox').classList.toggle('on', share);
    byId('shareWarn').hidden = !share;
    byId('confirmShareBox').hidden = !share;
    byId('btnSeal').disabled = S.sealing || !own || !agree || (share && !S.server.ok);
  }

  async function doSeal() {
    if (S.sealing) return;
    var share = byId('saveModeShare').checked;
    var own = byId('confirmOwn').checked;
    var agree = !share || byId('confirmShare').checked;
    var errBox = byId('sealErr'); errBox.textContent = '';
    if (!own) { errBox.textContent = '请先勾选：这封信写的是我自己的意思。'; return; }
    if (share && !agree) { errBox.textContent = '请勾选同意：生成含密钥的链接。'; return; }
    if (share && !S.server.ok) { errBox.textContent = '本机胶囊服务未连接：请双击 run.ps1 后用它给的地址打开本页，或改选“带走信封文件（.html）”。'; return; }
    if (!C.hasContent(S.answers)) { errBox.textContent = '至少要写一句（四句里任意一句），这封信才有你的话。'; return; }
    var envPass = (byId('envPass').value || '').trim();
    var envHint = (byId('envPassHint').value || '').trim();
    if (envPass && envPass.length < 4) { errBox.textContent = '信封口令至少 4 位；不设口令就把口令框留空。'; return; }
    S.envOpts = { passphrase: envPass, hint: envHint };
    S.sealing = true; byId('btnSeal').disabled = true;
    var elapsed = currentElapsed();
    try {
      var created = C.todayISO();
      var capsule = C.makeCapsule(S.answers, { createdAt: created, elapsedSec: elapsed, theme: S.theme, openYears: C.FIXED.openYears || 10 });
      if (S.replaySample) capsule.sample = true;
      var key = X.randomKey();
      var pack = await X.encryptJSON(capsule, key);
      var body = { v: 1, iv: pack.iv, ct: pack.ct, createdAt: created };
      var save = { mode: null, key: key, id: null, url: '' };
      if (share) {
        var res = await fetch('/api/capsules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        var j = null; try { j = await res.json(); } catch (e) {}
        if (!res.ok || !j || !j.ok) throw new Error((j && j.error) || ('服务返回 ' + res.status));
        save.mode = 'share'; save.id = j.id; save.url = S.server.base + '/c/' + j.id + '#k=' + key;
      } else {
        save.mode = 'local'; save.id = 'L' + randId(6);
      }
      try {
        var idx = loadIndex();
        idx.unshift({ id: save.id, mode: save.mode, createdAt: created, pack: body, key: key, url: save.url || '' });
        saveIndex(idx);
      } catch (e) { toast('本机索引没能写入（浏览器存储不可用）；请立刻复制链接或下载卡片。'); }
      stopAndFreezeTimer(elapsed);
      S.result = { capsule: capsule, key: key, pack: pack, sample: !!capsule.sample, elapsedSec: elapsed };
      S.save = save; S.sealed = true; S.active = false; S.opened = true;
      clearDraft();
      logEvent('确认封存', (share ? '加密链接 ' + save.id : '本机 ' + save.id) + (envPass ? ' · 信封带口令' : ' · 信封无口令'));
      renderResult(); showView('result');
      if (share) logEvent('生成链接', save.id);
      if (!share) { try { downloadEnvelope(true); } catch (e) {} }
    } catch (e) {
      errBox.textContent = '封存失败：' + ((e && e.message) ? e.message : String(e)) + '（没有保存任何内容，可以重试或改选“仅保存在本机”）';
    } finally {
      S.sealing = false; updateSealState();
    }
  }

  /* ============================ result ============================ */
  function setNfcStatus(msg) { var el = byId('nfcStatus'); if (el) el.textContent = msg || ''; }

  function setupNfc(url) {
    var panel = byId('nfcPanel'); if (!panel) return;
    panel.hidden = false;
    byId('nfcUrl').value = url;
    setNfcStatus('');
    var cv = byId('nfcQr'); if (!cv) return;
    try {
      var ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
      var QR = window.QRCode;
      if (QR && QR.toCanvas) {
        QR.toCanvas(cv, url, { width: 380, margin: 1, color: { dark: '#101528', light: '#ffffff' } }, function (err) {
          if (err) { try { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); } catch (e) {} setNfcStatus('二维码生成失败：链接太长？可先复制链接。'); }
        });
      } else { setNfcStatus('二维码组件未加载，可直接复制链接。'); }
    } catch (e) { setNfcStatus('二维码生成失败，可直接复制链接。'); }
  }

  function renderResult() {
    var r = S.result; if (!r || !r.capsule) return;
    var c = r.capsule; var sample = !!(c.sample || (S.save && S.save.mode === 'sample'));
    var mode = S.save ? S.save.mode : 'local';
    var th = C.themeById(c.theme);
    var rb = byId('resBanner');
    if (sample) { rb.className = 'res-badge sample'; rb.textContent = '示例 · 虚构演示 · 不是真实用户'; }
    else if (mode === 'link') { rb.className = 'res-badge link'; rb.textContent = '从加密链接打开的胶囊'; }
    else if (mode === 'share') { rb.className = 'res-badge'; rb.textContent = '已封存 · 已生成加密链接与信封'; }
    else { rb.className = 'res-badge'; rb.textContent = '已封存 · 已生成启封信封'; }
    byId('resTitle').textContent = sample ? '一封示例信：写给十年后的自己。' : ('这封信，封存于 ' + dot(c.createdAt) + '。');
    var el = Math.round(c.elapsedSec || 0);
    byId('resMeta').innerHTML = '封存 <b>' + dot(c.createdAt) + '</b><span class="dot">·</span>启封 <b>' + dot(c.openDate) + '</b><span class="dot">·</span>主题 <b>' + esc(th.name) + '</b><span class="dot">·</span>用时 <b>' + fmt(el) + '</b>' + (el <= 180 ? '（在 3 分钟内）' : '（超过了 3 分钟一点）') + '<span class="dot">·</span>正文 <b>' + (c.letter ? c.letter.charCount : 0) + '</b> 字';
    try {
      D.drawCard(byId('resCard'), { theme: c.theme, quote: c.quote, sign: c.sign, createdAt: c.createdAt, openDate: c.openDate, sample: sample }, { scale: 1 });
    } catch (e) {}
    var lh = '<div class="lp-salute">' + esc(C.FIXED.salutation) + '</div>';
    if (c.letter && c.letter.lines && c.letter.lines.length) {
      c.letter.lines.forEach(function (l) { lh += '<div class="lp-line"><p class="lp-text">' + esc(l.text) + '</p></div>'; });
    } else { lh += '<div class="lp-line"><p class="lp-text skipped">（这封信没有正文——四句都跳过了。）</p></div>'; }
    lh += '<div class="lp-sign">' + esc(C.FIXED.signLabel + c.sign) + '</div><div class="lp-date">' + esc(C.formatCnDate(c.createdAt)) + '</div>';
    byId('resLetter').innerHTML = lh;

    /* 从链接打开时先停在封存封面：可以点“提前打开” */
    var sealed = S.opened === false;
    byId('resSealedCover').hidden = !sealed;
    byId('resLetter').hidden = sealed;
    if (sealed) {
      var days = C.daysUntil(c.openDate, new Date());
      byId('resSealedTitle').textContent = '这封信，要等到 ' + C.formatCnDate(c.openDate) + '才启封。';
      byId('resSealedNote').textContent = days > 0 ? ('距离启封还有 ' + days + ' 天。想现在就打开也可以——只是别忘了，你当初是想让十年后的自己拆的。') : '启封日已经到了。现在打开它吧。';
    }

    var note = '';
    if (sample) note = '这是虚构示例信，用来展示“问题 → 你的原话 → 一封信”的样子。示例不会公开任何人的真实内容。';
    else if (mode === 'local') note = '刚才下载的 .html 信封文件就是这封信的正式备份：存进邮箱 / 网盘 / U 盘，十年后任意设备双击就能打开——不用联网、不靠这个网站。下面的“我的胶囊”只是这台设备上的便利清单（清浏览器数据、换设备就没了）。';
    else if (mode === 'share') note = '这封信的密文存在本机服务的 data/capsules/ 里，密钥只在这条链接的 #k= 后面；服务器不存密钥，任何拿到完整链接或 NFC 卡的人都能读到它。想留一份十年后不依赖本机服务的备份，用上面的“下载启封信封”。';
    else if (mode === 'link') note = '这是从加密链接打开的胶囊。查看动作已记入本机记录（只记动作与时间，不记内容）。想留一份不依赖本机服务的备份，用上面的“下载启封信封”。';
    byId('localNote').textContent = note;

    /* 带走区：真实信件才显示（示例信不催促） */
    var tk = byId('takeawayBlock');
    if (tk) {
      tk.hidden = !!sample;
      if (!sample) {
        var passOn = !!(S.envOpts && S.envOpts.passphrase);
        byId('envNote').textContent = passOn
          ? '这个信封已设口令：打开时要输入它，口令提示会印在信封封面上。十年后忘了口令就打不开——把提示写清楚，或抄一份口令和信封分开收着。'
          : '这个信封没有设口令：谁拿到这个文件，谁就能读。请把它当成信本身来保管（发给自己、存网盘、拷 U 盘）。';
        byId('envStatus').textContent = '';
      }
    }

    var url = (S.save && S.save.url) ? S.save.url : '';
    var canShare = !!url && mode !== 'link';
    byId('resShareActions').hidden = !canShare;
    if (canShare) setupNfc(url); else byId('nfcPanel').hidden = true;
    byId('linkError').hidden = true; byId('resultContent').hidden = false;
    updateTimerLabels();
    oracleHook('onResult');
  }

  function openSampleResult(id) {
    var sc = C.sampleCapsule(id); if (!sc) return;
    S.result = { capsule: sc, key: null, sample: true, elapsedSec: sc.elapsedSec };
    S.save = { mode: 'sample' }; S.replaySample = null; S.sealed = true; S.active = false; S.opened = true;
    renderResult(); showView('result');
    logEvent('打开示例', 'sample-' + id);
  }

  function showLinkError(msg) {
    byId('resultContent').hidden = true;
    byId('linkError').hidden = false;
    byId('linkErrText').textContent = msg || '链接打不开。';
    var rb = byId('resBanner'); rb.className = 'res-badge sample'; rb.textContent = '链接打不开';
    showView('result');
  }
  function keyFromHash() { var m = String(location.hash || '').match(/[#&]k=([A-Za-z0-9_-]+)/); return m ? m[1] : ''; }

  async function openLink(id, key) {
    S.result = null; S.save = null; S.active = false;
    byId('resultContent').hidden = true; byId('linkError').hidden = true;
    var rb = byId('resBanner'); rb.className = 'res-badge link'; rb.textContent = '正在打开胶囊…';
    showView('result');
    if (!key) { showLinkError('链接里缺少密钥（#k= 后面那一串）。没有它，密文打不开。'); return; }
    try {
      var res = await fetch('/api/capsules/' + id);
      if (res.status === 404) { showLinkError('找不到这枚胶囊：可能没有保存成功，或服务端文件已删除。'); return; }
      if (!res.ok) { showLinkError('胶囊服务返回 ' + res.status + '，请稍后再试。'); return; }
      var pack = await res.json();
      var capsule;
      try { capsule = await X.decryptJSON(pack, key); } catch (e) { showLinkError((e && e.message) ? e.message : '密钥不对，或内容被改过。'); return; }
      if (!capsule || capsule.v !== 1 || !capsule.letter) { showLinkError('内容格式不对。'); return; }
      S.result = { capsule: capsule, key: key, pack: pack, sample: false, elapsedSec: capsule.elapsedSec || 0 };
      S.save = { mode: 'link', id: id, url: location.href, key: key };
      S.sealed = true; S.opened = false;
      renderResult(); showView('result');
      logEvent('打开胶囊', 'id=' + id);
    } catch (e) {
      var msg = (e && e.message) ? e.message : String(e);
      if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) msg = '连不上胶囊服务：请确认这是通过本机 run.ps1 打开的服务地址，并且本机服务在线。';
      showLinkError(msg);
    }
  }

  /* ============================ list ============================ */
  async function renderList() {
    var idx = loadIndex(); var box = byId('capsuleList');
    box.innerHTML = ''; byId('listEmpty').hidden = idx.length > 0;
    if (!idx.length) return;
    idx.forEach(function (rec) {
      var item = document.createElement('div'); item.className = 'cap-item';
      item.innerHTML = '<canvas class="cap-thumb" width="96" height="134"></canvas><div class="cap-info"><div class="cap-name">正在解密…</div><div class="cap-meta">' + (rec.mode === 'share' ? '加密链接' : '仅本机') + ' · ' + esc(dot(rec.createdAt)) + '</div></div><div class="cap-actions"></div>';
      box.appendChild(item);
      var cv = item.querySelector('canvas'), info = item.querySelector('.cap-info'), acts = item.querySelector('.cap-actions');
      X.decryptJSON(rec.pack, rec.key).then(function (c) {
        var th = C.themeById(c.theme);
        try { D.drawCard(cv, { theme: c.theme, quote: c.quote, sign: c.sign, createdAt: c.createdAt, openDate: c.openDate, sample: !!c.sample }, { scale: 1 }); cv.style.width = '96px'; cv.style.height = '134px'; } catch (e) {}
        info.innerHTML = '<div class="cap-name">' + esc(c.sign) + '</div><div class="cap-meta">' + esc(th.name) + ' · 封存 ' + esc(dot(c.createdAt)) + ' · 启封 ' + esc(dot(c.openDate)) + ' · 用时 ' + fmt(c.elapsedSec || 0) + (c.sample ? ' · 示例' : '') + '</div>';
        var h = '<button class="btn btn-primary btn-sm" type="button" data-open-record="' + rec.id + '">打开</button>';
        h += '<button class="btn btn-line btn-sm" type="button" data-env-record="' + rec.id + '">下载信封</button>';
        if (rec.url) h += '<button class="btn btn-line btn-sm" type="button" data-open-url="' + rec.id + '">打开加密链接</button>';
        h += '<button class="btn btn-ghost btn-sm" type="button" data-remove="' + rec.id + '">移除本机记录</button>';
        acts.innerHTML = h;
      }).catch(function () {
        info.innerHTML = '<div class="cap-name">打不开这条记录</div><div class="cap-meta">密钥或数据不完整</div>';
        acts.innerHTML = '<button class="btn btn-ghost btn-sm" type="button" data-remove="' + rec.id + '">移除本机记录</button>';
      });
    });
  }
  function findRecord(id) { var idx = loadIndex(); for (var i = 0; i < idx.length; i++) if (idx[i].id === id) return idx[i]; return null; }
  function openRecord(id) {
    var rec = findRecord(id); if (!rec) { toast('找不到这条记录'); renderList(); return; }
    X.decryptJSON(rec.pack, rec.key).then(function (capsule) {
      S.result = { capsule: capsule, key: rec.key, pack: rec.pack, sample: !!capsule.sample, elapsedSec: capsule.elapsedSec || 0 };
      S.save = { mode: rec.mode === 'share' ? 'share' : 'local', id: rec.id, url: rec.url || '', key: rec.key };
      S.opened = true;
      renderResult(); showView('result');
      logEvent('打开胶囊', 'record ' + rec.id);
    }).catch(function (e) { toast('打不开这条本机记录：' + ((e && e.message) ? e.message : e)); });
  }
  function removeRecord(id) {
    var idx = loadIndex().filter(function (r) { return r.id !== id; });
    try { saveIndex(idx); } catch (e) { toast('移除失败：浏览器存储不可用'); return; }
    logEvent('移除胶囊', 'record ' + id); toast('已移除本机记录'); renderList();
  }

  /* ============================ downloads ============================ */
  function cardDataNow() {
    if (S.result && S.result.capsule) {
      var c = S.result.capsule;
      return { theme: c.theme, quote: c.quote, sign: c.sign, createdAt: c.createdAt, openDate: c.openDate, sample: !!(c.sample || (S.save && S.save.mode === 'sample')) };
    }
    return reviewData();
  }
  function downloadCardPng() {
    var data = cardDataNow();
    var cv = document.createElement('canvas');
    try { D.drawCard(cv, data, { scale: 2 }); } catch (e) { toast('生成卡片失败'); return; }
    cv.toBlob(function (blob) {
      if (!blob) { toast('生成卡片失败'); return; }
      var name = '时间胶囊-' + String(data.sign || '此刻的我').replace(/[\\/:*?"<>|]/g, '_').slice(0, 20) + '-' + String(data.createdAt || '').replace(/-/g, '') + '.png';
      window.__lastBlob = blob;
      var a = document.createElement('a'); var u = URL.createObjectURL(blob); a.href = u; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 2000);
      logEvent('下载卡片', '1800x2520');
      toast('卡片 PNG 已生成（1800×2520）');
    }, 'image/png');
  }

  function copyText(text, okMsg, logKind) {
    function done() { if (logKind) logEvent(logKind, ''); toast(okMsg || '已复制'); }
    function fallback() {
      try {
        var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy'); ta.remove();
        if (ok) done(); else toast('复制没有成功，请手动选择文本复制');
      } catch (e) { toast('复制没有成功，请手动复制'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else fallback();
  }

  function downloadNfcTxt() {
    var url = byId('nfcUrl').value; if (!url) { toast('还没有链接'); return; }
    var txt = 'Mark印 · 时间胶囊 — NFC 写卡说明\n\n1. 在手机上打开 NFC 写卡工具（安卓可用 NFC Tools 等），选择“写入记录 → URL / URI”。\n2. 粘贴下面这条完整链接（它包含密钥，不能少字符）：\n\n' + url + '\n\n3. 准备 NTAG213 / 215 / 216 标签。NTAG213 约 144 字节，建议 215 更宽松。\n4. 把标签贴近手机背面 NFC 区域，提示写入成功后，贴在卡片或礼物上。\n5. 十年后，手机解锁后触碰即可打开这枚胶囊。\n\n注意：任何拿到完整链接或 NFC 卡的人都能读到这封信；请把卡当信物保管，不要公开传播。\n本机服务只在这台电脑运行时可打开；请同时备份 data/capsules 下的密文文件与链接密钥。\n';
    var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); var u = URL.createObjectURL(blob); a.href = u;
    a.download = '写卡说明-' + ((S.save && S.save.id) ? S.save.id : 'capsule') + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 2000);
    logEvent('下载写卡说明', '');
    toast('写卡说明已下载');
  }

  async function nfcWrite() {
    var url = byId('nfcUrl').value; if (!url) { toast('还没有链接'); return; }
    if (!('NDEFReader' in window)) {
      setNfcStatus('这个浏览器不支持网页 NFC 写入（需要安卓 Chrome，且在 HTTPS 或 localhost 页面）。请用 NFC Tools 等写卡工具粘贴上面的链接。');
      logEvent('NFC 写入尝试', '浏览器不支持');
      return;
    }
    try {
      var ndef = new NDEFReader();
      await ndef.write({ records: [{ recordType: 'url', data: url }] });
      setNfcStatus('写入成功：把这枚标签贴到卡片或礼物上。');
      logEvent('写入 NFC 卡', 'ok');
      toast('已写入 NFC 卡');
    } catch (e) {
      setNfcStatus('写入失败：' + ((e && e.message) ? e.message : e) + '。请让标签贴近手机 NFC 区域后重试。');
      logEvent('NFC 写入尝试', '失败');
    }
  }

  async function demoShare(id) {
    var sc = C.sampleCapsule(id); if (!sc) return;
    if (!S.server.ok) { toast('示例链接需要本机服务（双击 run.ps1）'); return; }
    try {
      var key = X.randomKey();
      var pack = await X.encryptJSON(sc, key);
      var res = await fetch('/api/capsules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: 1, iv: pack.iv, ct: pack.ct, createdAt: sc.createdAt }) });
      var j = await res.json();
      if (!res.ok || !j.ok) throw new Error('发布失败');
      S.result = { capsule: sc, key: key, pack: pack, sample: true, elapsedSec: sc.elapsedSec };
      S.save = { mode: 'share', id: j.id, url: S.server.base + '/c/' + j.id + '#k=' + key, key: key };
      renderResult();
    } catch (e) { toast('示例链接生成失败：' + ((e && e.message) ? e.message : e)); }
  }

  /* ============================ 信封 / 日历（带走） ============================ */
  async function downloadEnvelope(auto) {
    if (!S.result || !S.result.capsule) return null;
    var btn = byId('btnEnvHtml'), st = byId('envStatus');
    var opts = S.envOpts || {};
    var old = btn ? btn.textContent : '';
    try {
      if (btn) { btn.disabled = true; btn.textContent = '正在打包信封…'; }
      var res = await E.download(S.result.capsule, { passphrase: opts.passphrase || '', hint: opts.hint || '' });
      var kb = Math.max(1, Math.round(res.size / 1024));
      if (st) st.textContent = (opts.passphrase ? '已生成带口令的信封：' : '已生成信封：') + res.name + '（' + kb + ' KB）。把它存到至少两个地方：自己的邮箱、网盘或 U 盘。';
      logEvent('下载信封', (opts.passphrase ? '有口令 ' : '无口令 ') + kb + 'KB' + (auto ? ' · 封存时自动' : ''));
      toast('启封信封已下载：' + res.name);
      return res;
    } catch (e) {
      if (st) st.textContent = '信封生成失败：' + ((e && e.message) ? e.message : String(e)) + '（点按钮可重试）';
      toast('信封生成失败，请重试');
      return null;
    } finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
  }

  function downloadIcs() {
    if (!S.result || !S.result.capsule) return null;
    var st = byId('envStatus');
    try {
      var res = E.downloadIcs(S.result.capsule);
      if (st) st.textContent = '日历提醒已下载：' + res.name + '。在手机上打开它（或用“日历 → 导入”）就会在启封日提醒你。';
      logEvent('下载日历提醒', res.name);
      toast('日历提醒已下载');
      return res;
    } catch (e) {
      if (st) st.textContent = '日历提醒生成失败：' + ((e && e.message) ? e.message : String(e));
      return null;
    }
  }

  async function downloadEnvelopeForRecord(id) {
    var rec = findRecord(id);
    if (!rec) { toast('找不到这条记录'); return null; }
    try {
      var cap = await X.decryptJSON(rec.pack, rec.key);
      var res = await E.download(cap, {});
      logEvent('下载信封', 'record ' + id);
      toast('信封已下载：' + res.name);
      return res;
    } catch (e) { toast('信封生成失败：' + ((e && e.message) ? e.message : e)); return null; }
  }

  /* ============================ probe / boot ============================ */
  function probeServer() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return Promise.resolve();
    return fetch('/api/health', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('no server'); return r.json(); }).then(function (j) {
      if (j && j.ok) S.server = { ok: true, base: j.base || location.origin, lan: j.lan || '', port: j.port || 0 };
    }).catch(function () { S.server = { ok: false, base: null, lan: '', port: 0 }; });
  }

  function route() {
    var q; try { q = new URLSearchParams(location.search); } catch (e) { q = { get: function () { return null; } }; }
    var demo = q.get('demo');
    var pathLink = location.pathname.match(/^\/c\/([a-z0-9]{8})\/?$/);
    if (pathLink) { openLink(pathLink[1], keyFromHash()); return; }
    if (demo === 'chat') {
      var sid = q.get('sample');
      if (sid && C.getSample(sid)) replayChat(sid, parseInt(q.get('step') || '0', 10) || 0, parseInt(q.get('elapsed') || '0', 10) || 0);
      else startFreshChat();
      return;
    }
    if (demo === 'review') {
      var sid2 = q.get('sample'); var s = C.getSample(sid2 || '');
      if (!s) { startFreshChat(); return; }
      stopTicking();
      S.active = true; S.step = 5; S.answers = C.normalizeAnswers(s.answers); S.theme = s.theme; S.replay = true; S.replaySample = sid2;
      S.startAt = 0; S.elapsedBase = parseInt(q.get('elapsed') || String(s.elapsedSec), 10) || s.elapsedSec; S.elapsedFrozen = true;
      S.result = null; S.save = null; S.sealed = false;
      showReview(); return;
    }
    if (demo === 'capsule') {
      var sid3 = q.get('sample'); if (!C.getSample(sid3 || '')) { showView('home'); return; }
      openSampleResult(sid3);
      if (q.get('share')) demoShare(sid3);
      return;
    }
    if (demo === 'samples' || demo === 'guide' || demo === 'list') { showView(demo); return; }
    var sample = q.get('sample');
    if (sample && C.getSample(sample)) { openSampleResult(sample); return; }
    showView('home');
  }

  function bind() {
    byId('btnStart').addEventListener('click', function () {
      if (loadDraft()) resumeDraft(); else startFreshChat();
      if (S.view === 'chat') { try { byId('chatInput').focus(); } catch (e) {} }
    });
    byId('draftResume').addEventListener('click', resumeDraft);
    byId('draftDiscard').addEventListener('click', function () { clearDraft(); startFreshChat(); try { byId('chatInput').focus(); } catch (e) {} });
    byId('brandBtn').addEventListener('click', function () { showView('home'); });

    document.addEventListener('click', function (ev) {
      var t = ev.target; if (!t.closest) return;
      var el;
      if ((el = t.closest('[data-go]'))) { handleGo(el.getAttribute('data-go')); return; }
      if ((el = t.closest('[data-sample-open]'))) { openSampleResult(el.getAttribute('data-sample-open')); return; }
      if ((el = t.closest('[data-sample-replay]'))) { var s = C.getSample(el.getAttribute('data-sample-replay')); if (s) replayChat(s.id, 4, s.elapsedSec); return; }
      if ((el = t.closest('[data-edit]'))) { S.step = C.stepIndex(el.getAttribute('data-edit')); renderChat(); showView('chat'); saveDraft(); return; }
      if ((el = t.closest('[data-theme]'))) {
        S.theme = el.getAttribute('data-theme');
        $$('#themePicker .theme-btn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-theme') === S.theme); });
        drawReviewCard(); saveDraft(); return;
      }
      if ((el = t.closest('[data-open-record]'))) { openRecord(el.getAttribute('data-open-record')); return; }
      if ((el = t.closest('[data-env-record]'))) { downloadEnvelopeForRecord(el.getAttribute('data-env-record')); return; }
      if ((el = t.closest('[data-open-url]'))) { var rec = findRecord(el.getAttribute('data-open-url')); if (rec && rec.url) window.open(rec.url, '_blank', 'noopener'); return; }
      if ((el = t.closest('[data-remove]'))) { removeRecord(el.getAttribute('data-remove')); return; }
    });

    byId('chatNext').addEventListener('click', function () { acceptAnswer(false); });
    byId('btnSkip').addEventListener('click', function () { acceptAnswer(true); });
    byId('btnPrev').addEventListener('click', function () { if (S.step > 0) { S.step -= 1; renderChat(); saveDraft(); try { byId('chatInput').focus(); } catch (e) {} } });
    byId('btnChatRestart').addEventListener('click', function () { clearDraft(); startFreshChat(); });
    byId('chatInput').addEventListener('input', function () { updateCounter(); byId('chatErr').textContent = ''; saveDraft(); });
    byId('chatInput').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); acceptAnswer(false); } });
    byId('chatBannerLink').addEventListener('click', function () { if (S.replaySample) openSampleResult(S.replaySample); });

    byId('btnSeal').addEventListener('click', doSeal);
    byId('btnBackChat').addEventListener('click', function () { S.step = 4; renderChat(); showView('chat'); });
    $$('input[name="saveMode"]').forEach(function (r) { r.addEventListener('change', updateSealState); });
    byId('confirmOwn').addEventListener('change', updateSealState);
    byId('confirmShare').addEventListener('change', updateSealState);

    byId('btnAgain').addEventListener('click', function () { clearDraft(); startFreshChat(); });
    byId('btnEnvHtml').addEventListener('click', function () { downloadEnvelope(false); });
    byId('btnEnvIcs').addEventListener('click', downloadIcs);
    byId('envPass').addEventListener('input', function () { S.envOpts = { passphrase: (byId('envPass').value || '').trim(), hint: (byId('envPassHint').value || '').trim() }; });
    byId('envPassHint').addEventListener('input', function () { S.envOpts = { passphrase: (byId('envPass').value || '').trim(), hint: (byId('envPassHint').value || '').trim() }; });
    window.addEventListener('pagehide', function () { try { saveDraft(); } catch (e) {} });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { try { saveDraft(); } catch (e) {} } });
    byId('btnOpenEarly').addEventListener('click', function () {
      S.opened = true; renderResult();
      logEvent('提前打开', (S.save && S.save.id) ? 'id=' + S.save.id : '');
      toast('已打开这封信');
    });
    byId('btnCardPng').addEventListener('click', downloadCardPng);
    byId('btnCopyLetter').addEventListener('click', function () {
      var text = (S.result && S.result.capsule) ? (S.result.capsule.letterText || '') : '';
      if (!text) { toast('这封信还没有正文'); return; }
      copyText(text, '全文已复制', '复制全文');
    });
    byId('btnGoNfc').addEventListener('click', function () {
      var p = byId('nfcPanel'); if (p.hidden) return;
      try { p.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (e) {}
    });
    byId('btnCopyLink2').addEventListener('click', function () { var v = byId('nfcUrl').value; if (v) copyText(v, '加密链接已复制', '复制链接'); });
    byId('btnNfcWrite').addEventListener('click', nfcWrite);
    byId('btnNfcTxt').addEventListener('click', downloadNfcTxt);
    byId('btnClearLogs').addEventListener('click', function () { S.logs = []; saveLogs(); renderLogs(); toast('本机使用记录已清空'); });
  }

  function boot() {
    S.logs = loadLogs();
    drawHero();
    fillSampleCards(byId('homeSamples'), ['acheng', 'xiaoman', 'laozhou']);
    fillSampleCards(byId('sampleGrid'), ['acheng', 'xiaoman', 'laozhou']);
    bind();
    probeServer().then(route, route);
  }

  /* T06：DIY 改完年限/品牌后，让当前页面立刻跟着变（ext.js 调用） */
  function refreshAll() {
    try { drawHero(); } catch (e) {}
    try { fillSampleCards(byId('homeSamples'), ['acheng', 'xiaoman', 'laozhou']); } catch (e) {}
    try { fillSampleCards(byId('sampleGrid'), ['acheng', 'xiaoman', 'laozhou']); } catch (e) {}
    if (S.view === 'review') { try { showReview(); } catch (e) {} }
    else if (S.view === 'result' && S.result) { try { renderResult(); } catch (e) {} }
    else if (S.view === 'list') { try { renderList(); } catch (e) {} }
    else if (S.view === 'chat') { try { renderChat(); } catch (e) {} }
  }

  window.SAIG33 = {
    version: '1.2.0',
    refresh: refreshAll,
    draft: function () { return loadDraft(); },
    envelope: function () { return downloadEnvelope(false); },
    ics: function () { return downloadIcs(); },
    resumeDraft: resumeDraft,
    log: function (kind, detail) { logEvent(kind, detail); },
    answers: function () { return S.answers || {}; },
    resultAnswers: function () { return (S.result && S.result.capsule) ? (S.result.capsule.answers || null) : null; },
    setTheme: function (id) { if (!C.themeById(id)) return false; S.theme = id; if (S.view === 'review') showReview(); return true; },
    state: function () {
      return { view: S.view, active: S.active, step: S.step, theme: S.theme, elapsed: currentElapsed(), server: S.server, hasResult: !!S.result, sample: !!S.replaySample, hasDraft: !!loadDraft(), envPass: !!(S.envOpts && S.envOpts.passphrase), save: S.save ? { mode: S.save.mode, id: S.save.id, url: S.save.url || '' } : null, logs: S.logs.length };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
