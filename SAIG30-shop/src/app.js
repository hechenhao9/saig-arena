/* 一句话开店 · 应用层（无框架，单文件离线可用） */
(function () {
  'use strict';
  const E = window.ShopEngine;
  const QR = window.QRCode;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const LS_LOG = 'saig30.log.v1';
  const LS_LAST = 'saig30.last.v1';
  const LS_QA = 'saig30.qa.v1';

  const GLYPH = { coffee: '咖', drinks: '饮', food: '食', books: '书', plants: '花', craft: '作', general: '摊' };
  const THEME_HEX = {
    coffee: ['#6f452b', '#efe1d0'], food: ['#b2432b', '#f6e0d4'], books: ['#2f4d57', '#dfe9e7'],
    plants: ['#3f6b45', '#e0ecd8'], craft: ['#9a5a2c', '#f1e2d0'], drinks: ['#2b6a66', '#dcecea'], general: ['#8b3a2c', '#f0ddd4']
  };
  const VIEW_NAMES = { editor: '开店编辑', shop: '店铺页', gallery: '样例库', qa: '质检台', guide: '使用说明' };

  const S = {
    view: 'editor',
    shop: null,
    origin: '',            // new | sample | shared
    timer: { running: false, done: false, start: 0, elapsed: 0, frozen: false },
    logs: [],
    server: { ok: false, lan: '', port: 0 },
    publish: null,         // {url, id, mode}
    qaSel: '__current',
    chat: [],
    chatCount: 0,
    askSeq: [],
    publishing: false
  };

  // ───────────────── 小工具 ─────────────────
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtClock(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function hhmm(ts) {
    const d = new Date(ts);
    const p = n => (n < 10 ? '0' : '') + n;
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function toast(msg, ms) {
    const wrap = $('#toastWrap');
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, ms || 2400);
  }
  function icon(name) {
    const paths = {
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
      chat: '<path d="M4 5h16v11H9l-5 4z"/>',
      copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5h10"/>',
      check: '<path d="M4 12l5 5L20 6"/>',
      arrow: '<path d="M4 12h14M13 6l6 6-6 6"/>',
      qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 20h2M20 14v2"/>',
      edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M13 7l4 4"/>'
    };
    return '<svg class="ic-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || '') + '</svg>';
  }
  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
  }

  // ───────────────── 使用记录 ─────────────────
  function loadLogs() {
    try { S.logs = JSON.parse(localStorage.getItem(LS_LOG) || '[]'); } catch (e) { S.logs = []; }
    if (!Array.isArray(S.logs)) S.logs = [];
  }
  function saveLogs() {
    try { localStorage.setItem(LS_LOG, JSON.stringify(S.logs.slice(-199))); } catch (e) { /* ignore */ }
  }
  function log(type, detail) {
    const item = { t: Date.now(), type, detail };
    S.logs.push(item); saveLogs();
    if (S.server.ok) {
      try {
        fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) }).catch(() => {});
      } catch (e) { /* ignore */ }
    }
    if (S.view === 'qa') renderQA();
  }

  // ───────────────── 计时器 ─────────────────
  let timerHandle = null;
  function timerDisplay() {
    const pill = $('#timerPill'), txt = $('#timerText');
    if (!pill) return;
    const elapsed = S.timer.running ? (Date.now() - S.timer.start) / 1000 : S.timer.elapsed;
    txt.textContent = fmtClock(elapsed);
    pill.classList.toggle('running', S.timer.running);
    pill.classList.toggle('done', S.timer.done && !S.timer.running);
  }
  function timerStart() {
    if (S.timer.running || S.timer.done || S.timer.frozen) return;
    S.timer.running = true; S.timer.start = Date.now();
    if (!timerHandle) timerHandle = setInterval(timerDisplay, 250);
    timerDisplay();
  }
  function timerStop() {
    if (S.timer.running) {
      S.timer.elapsed = (Date.now() - S.timer.start) / 1000;
      S.timer.running = false; S.timer.done = true;
    }
    timerDisplay();
  }
  function timerReset() {
    S.timer.running = false; S.timer.done = false; S.timer.start = 0; S.timer.elapsed = 0;
    timerDisplay();
  }

  // ───────────────── 输入预览 ─────────────────
  function readSentences() {
    return [$('#s1').value, $('#s2').value, $('#s3').value].map(x => x.trim());
  }
  function updateCounters() {
    ['#s1', '#s2', '#s3'].forEach((id, i) => {
      const el = $(id), c = $('#c' + (i + 1));
      const n = el.value.length;
      c.textContent = n + ' / 300';
      c.classList.toggle('over', n >= 300);
    });
  }
  let previewTimer = null;
  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 90);
  }
  function renderPreview() {
    const sentences = readSentences();
    updateCounters();
    const any = sentences.some(Boolean);
    const empty = $('#previewEmpty'), live = $('#previewLive'), state = $('#buildState');
    if (!any) {
      empty.style.display = ''; live.style.display = 'none';
      state.textContent = '等待输入'; state.className = 'tag line';
      return;
    }
    const shop = E.parseThree(sentences);
    empty.style.display = 'none'; live.style.display = '';
    const priced = shop.products.filter(p => p.price != null);
    const items = [
      ['店名', shop.name, true],
      ['在售商品', shop.products.length ? shop.products.length + ' 款' : '未识别到“商品+价格”', shop.products.length > 0],
      ['价格', priced.length ? '¥' + Math.min(...priced.map(p => p.price)) + (priced.length > 1 ? ' 起' : '') : '未识别', priced.length > 0],
      ['出摊时间', shop.hours || '还没写', !!shop.hours],
      ['摊位位置', shop.location || '还没写', !!shop.location],
      ['联系方式', shop.contact || '还没写', !!shop.contact]
    ];
    $('#checklist').innerHTML = items.map(it =>
      '<li class="' + (it[2] ? 'on' : '') + '"><span class="tick">' + (it[2] ? '✓' : '·') + '</span><span>' + esc(it[0]) + '</span><span class="val" title="' + esc(it[1]) + '">' + esc(it[1]) + '</span></li>'
    ).join('');
    $('#miniProducts').innerHTML = shop.products.slice(0, 4).map(p =>
      '<div class="mini-prod"><b>' + esc(p.name) + '</b><span class="p">' + esc(E.priceText(p)) + '</span></div>'
    ).join('');
    const ad = E.adCheck(shop);
    const box = $('#adBoxPre');
    if (ad.ok) {
      box.className = 'ad-box ok';
      box.innerHTML = '<span>✓</span><div><b>无夸大体检通过。</b>没有发现极限词、功效词或无法证实的承诺。</div>';
      state.textContent = '可以上线了'; state.className = 'tag ok';
    } else {
      box.className = 'ad-box bad';
      box.innerHTML = '<span>!</span><div><b>先改一下这些词：</b><ul>' + ad.hits.slice(0, 4).map(h => '<li>“' + esc(h.word) + '” · ' + esc(h.kind) + '</li>').join('') + '</ul></div>';
      state.textContent = '有 ' + ad.hits.length + ' 处要改'; state.className = 'tag bad';
    }
  }
  function onSentenceInput() {
    timerStart();
    schedulePreview();
  }
  function fillEditor(sentences, silent) {
    $('#s1').value = sentences[0] || '';
    $('#s2').value = sentences[1] || '';
    $('#s3').value = sentences[2] || '';
    renderPreview();
    if (!silent) toast('三句话已填好，可以直接点“生成店铺页并上线”');
  }
  function clearEditor() {
    fillEditor(['', '', ''], true);
    timerReset();
    toast('已清空，计时归零');
  }

  // ───────────────── 上线 ─────────────────
  function showAdModal(ad) {
    const mask = $('#modalMask');
    $('#modalTitle').textContent = '这 ' + ad.hits.length + ' 处说法会夸大，先改再上线';
    $('#modalBody').innerHTML =
      '<p>红线：商品描述不夸大。下面这些词没有凭证支撑，请按提示改掉原句，再点上线。</p>' +
      '<div class="hits">' + ad.hits.map((h, i) =>
        '<div class="hit-item"><b>' + (i + 1) + '. “' + esc(h.word) + '”</b> <span class="tag bad">' + esc(h.kind) + '</span>' +
        '<div class="ctx">原句附近：' + esc(h.context) + '</div><div class="ctx">改法：' + esc(h.hint) + '</div></div>'
      ).join('') + '</div>';
    mask.classList.add('open');
  }
  async function publish() {
    if (S.publishing) return;
    const sentences = readSentences();
    if (!sentences.some(Boolean)) { toast('先写三句话，或者从下面选一个样例填进去'); return; }
    const shop = E.parseThree(sentences);
    const ad = E.adCheck(shop);
    if (!ad.ok) { log('体检拦截', shop.name + ' · ' + ad.hits.map(h => h.word).slice(0, 5).join('、')); showAdModal(ad); return; }
    S.publishing = true;
    const btn = $('#btnPublish'); if (btn) btn.disabled = true;
    try {
      timerStop();
      shop.elapsedSec = Math.round(S.timer.elapsed || 0);
      shop.createdAt = Date.now();
      S.shop = shop; S.origin = 'new'; S.publish = null;
      try { localStorage.setItem(LS_LAST, JSON.stringify(shop)); } catch (e) { /* ignore */ }
      await ensurePublish(shop);
      S.chat = []; S.chatCount = 0;
      log('上线', '「' + shop.name + '」' + shop.products.length + ' 款商品 · 用时 ' + fmtClock(shop.elapsedSec) + ' · ' + (S.publish && S.publish.mode === 'server' ? '已发布短链 ' + S.publish.short : '本机离线链接'));
      showView('shop');
      renderShop();
      renderChat();
      drawQR();
      toast('店铺已上线 · 用时 ' + fmtClock(shop.elapsedSec));
    } finally {
      S.publishing = false;
      if (btn) btn.disabled = false;
    }
  }
  async function ensurePublish(shop) {
    if (shop.isSample) {
      S.publish = { mode: 'sample', url: shareBase() + '#sample=' + shop.id, short: '#sample=' + shop.id };
      return S.publish;
    }
    if (S.server.ok) {
      try {
        const res = await fetch('/api/publish', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shop })
        });
        if (res.ok) {
          const data = await res.json();
          S.publish = { mode: 'server', url: data.url, short: data.short, id: data.id };
          return S.publish;
        }
      } catch (e) { /* fall through to offline */ }
    }
    const enc = await E.encodeShop(shop);
    S.publish = { mode: 'file', url: location.href.split('#')[0] + '#shop=' + enc, short: '#shop=' + enc.slice(0, 26) + '…' };
    return S.publish;
  }
  function shareBase() {
    if (S.server.ok && S.server.lan) return 'http://' + S.server.lan + ':' + S.server.port + '/';
    return location.href.split('#')[0].split('?')[0];
  }

  // ───────────────── 视图切换 ─────────────────
  function showView(v) {
    if (v === 'shop' && !S.shop) { toast('还没有店铺：先在“开一间店”写三句话上线'); v = 'editor'; }
    S.view = v;
    $$('.view').forEach(el => el.classList.toggle('active', el.id === 'view-' + v));
    $$('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.view === v ? 'page' : 'false'));
    if (v === 'qa') renderQA();
    if (v === 'gallery') renderGallery();
    if (v === 'shop') { drawQR(); }
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  // ───────────────── 样例库 ─────────────────
  function loadSampleIntoShop(id, opts) {
    const shop = E.cloneSample(id);
    if (!shop) return;
    S.shop = shop; S.origin = 'sample';
    S.publish = { mode: 'sample', url: shareBase() + '#sample=' + id, short: '#sample=' + id };
    S.chat = []; S.chatCount = 0;
    document.body.dataset.theme = shop.category;
    showView('shop'); renderShop(); renderChat(); drawQR();
    log('打开样例', shop.name + '（' + shop.category + '）');
    if (opts && opts.ask) askQuestions(opts.ask);
  }
  function renderGallery() {
    const grid = $('#galleryGrid');
    grid.innerHTML = E.SAMPLES.map(s => {
      const glyph = GLYPH[s.category] || '摊';
      const prices = s.products.slice(0, 3).map(p => '<span>' + esc(p.name) + ' <b>' + esc(E.priceText(p)) + '</b></span>').join('');
      return '<article class="gcard" data-theme="' + s.category + '">' +
        '<div class="gcover" data-glyph="' + glyph + '" data-theme="' + s.category + '">' +
        '<div class="gtop"><span class="tag">虚构演示</span><span class="tag line">' + esc(E.CATEGORIES[s.category].label) + '</span></div>' +
        '<div class="gname">' + esc(s.name) + '</div><div class="gtag">' + esc(s.tagline) + ' · ' + esc(s.hours || '时间待写') + '</div></div>' +
        '<div class="gbody"><div class="gprices">' + prices + '</div>' +
        '<div class="gfoot"><button class="btn accent sm" data-open-sample="' + s.id + '">打开店铺</button>' +
        '<button class="btn ghost sm" data-edit-sample="' + s.id + '">装进编辑器</button></div></div></article>';
    }).join('');
  }
  function renderSampleChips() {
    const wrap = $('#sampleChips');
    wrap.innerHTML = E.SAMPLES.map(s => '<button class="chip-btn" data-edit-sample="' + s.id + '">' + esc(s.name) + ' · ' + esc(s.tagline) + '</button>').join('');
  }
  function editSample(id) {
    const s = E.getSample(id);
    if (!s) return;
    timerReset();
    fillEditor(s.sentences, true);
    showView('editor');
    toast('已把「' + s.name + '」的三句话装进编辑器，点上线即可走完整流程');
    setTimeout(() => { $('#btnPublish').focus(); }, 100);
  }

  // ───────────────── 店铺页渲染 ─────────────────
  function renderShop() {
    const shop = S.shop;
    if (!shop) return;
    const cat = E.CATEGORIES[shop.category] || E.CATEGORIES.general;
    document.body.dataset.theme = shop.category;
    const hero = $('#shopHero');
    if (hero) hero.dataset.glyph = GLYPH[shop.category] || '摊';

    // 顶部状态条
    const strip = $('#onlineStrip');
    if (S.origin === 'new') {
      strip.innerHTML = '<span class="led"></span><span>上线成功 · 三句话到上线 <b>' + esc(fmtClock(shop.elapsedSec)) + '</b> · ' + (S.publish && S.publish.mode === 'server' ? '已发布，可扫码' : '本机离线地址') + '</span>';
    } else if (S.origin === 'sample') {
      strip.innerHTML = '<span class="led"></span><span>样例演示 · 这是一个<b>虚构</b>店铺，直接体验顾客视角</span>';
    } else {
      strip.innerHTML = '<span class="led"></span><span>已从分享链接打开 · 只读取这条链接里的店铺信息</span>';
    }

    // 标签
    const tags = [];
    if (S.origin === 'sample') tags.push('<span class="tag">虚构演示样例</span>');
    if (S.origin === 'new') tags.push('<span class="tag ok">刚刚上线</span>');
    if (S.origin === 'shared') tags.push('<span class="tag line">分享链接打开</span>');
    tags.push('<span class="tag line">' + esc(cat.label) + '</span>');
    tags.push('<span class="tag line">' + icon('chat') + ' 已配置店铺智能体</span>');
    if (S.publish) tags.push('<span class="tag line">' + icon('qr') + ' 可扫码分享</span>');
    $('#shopTags').innerHTML = tags.join('');

    // 标题
    const titleEl = $('#shopTitle');
    titleEl.innerHTML = esc(shop.name) + '<span class="dot">。</span>';
    // 副标题
    const subs = [];
    if (shop.owner) subs.push('<span class="who">摊主 ' + esc(shop.owner) + '</span>');
    subs.push('<span>' + esc(shop.tagline || cat.label) + '</span>');
    subs.push('<span class="sep"></span>');
    subs.push('<span>' + esc(shop.location || '位置写在第三句') + '</span>');
    $('#shopSub').innerHTML = subs.join('');

    // 价格带
    const priced = shop.products.filter(p => p.price != null);
    $('#shopRibbon').innerHTML = priced.slice(0, 4).map(p => '<span>' + esc(p.name) + ' <b>' + esc(E.priceText(p)) + '</b></span>').join('') ||
      (shop.products.length ? '' : '<span>商品信息见摊主原话</span>');
    $('#shopStamp').innerHTML = '市集<br>小摊';

    // 商品
    $('#prodCount').textContent = shop.products.length ? '共 ' + shop.products.length + ' 款' : '';
    const prodWrap = $('#shopProducts');
    if (shop.products.length) {
      prodWrap.innerHTML = shop.products.map((p, i) =>
        '<article class="product-card">' +
        '<span class="no">' + (i < 9 ? '0' : '') + (i + 1) + '</span>' +
        '<div class="pname">' + esc(p.name) + '</div>' +
        '<div class="pprice"><span class="cur">¥</span><span class="num">' + esc(E.fmtPrice(p)) + '</span>' + (p.unit ? '<span class="unit">/ ' + esc(p.unit) + '</span>' : '') + '</div>' +
        '<div class="pdesc' + (p.desc ? '' : ' none') + '">' + (p.desc ? esc(p.desc) : '摊主没写更多说明，我不替摊主编。') + '</div>' +
        '</article>'
      ).join('');
    } else {
      const raw = (shop.sentences && shop.sentences[1]) || '摊主没有写商品和价格。';
      prodWrap.innerHTML = '<div class="product-card" style="grid-column:1/-1"><div class="pname">摊主原话</div><div class="pdesc">' + esc(raw) + '</div>' +
        '<div class="pdesc none">没有识别到“商品 + 价格”，可以先这样上线，再回到编辑器把第二句写成“卖A 18元、B 20元”。</div></div>';
    }

    // 摊主提醒
    const nw = $('#noticeWrap');
    if (shop.notes && shop.notes.length) {
      nw.innerHTML = '<div class="notice-tape"><div class="tape-head">' + icon('edit') + ' 摊主提醒 · 来自三句话原话</div><ul>' +
        shop.notes.map(n => '<li><span class="dash">—</span><span>' + esc(n) + '</span></li>').join('') + '</ul></div>';
    } else {
      nw.innerHTML = '';
    }

    // 信息格
    const cells = [
      { ic: 'clock', k: '出摊时间', v: shop.hours || (shop.hoursRaw ? '原话：' + shop.hoursRaw : ''), none: '摊主没写，当面确认' },
      { ic: 'pin', k: '摊位位置', v: shop.location, none: '摊主没写，当面确认' },
      { ic: 'chat', k: '联系方式', v: shop.contact, none: '摊主没留联系方式' }
    ];
    $('#shopInfo').innerHTML = cells.map(c =>
      '<div class="info-cell"><div class="ic">' + icon(c.ic) + '</div><div><div class="k">' + c.k + '</div>' +
      '<div class="v' + (c.v ? '' : ' none') + '">' + esc(c.v || c.none) + '</div></div></div>'
    ).join('');

    // 分享区
    renderShare();
  }

  function renderShare() {
    const shop = S.shop;
    const url = S.publish ? S.publish.url : '';
    $('#shareUrl').textContent = url || '（尚未发布）';
    $('#btnCopyShare').style.display = url ? '' : 'none';
    $('#btnCopyLink2').style.display = url ? '' : 'none';
    let note = '';
    if (S.publish && S.publish.mode === 'server') {
      note = '短链指向本机服务 /s/' + S.publish.id + '，同一 Wi-Fi 的手机扫码即可打开；服务关闭后链接失效。';
      $('#shareHint').textContent = '贴在摊桌上，客人扫码就能打开店铺、直接问智能体。';
    } else if (S.publish && S.publish.mode === 'sample') {
      note = S.server.ok
        ? '这是内置样例：二维码指向本机服务上的样例页，同一 Wi-Fi 的手机扫码可打开。'
        : '这是离线演示：二维码里是这台电脑的文件链接，手机扫不开；用 run.ps1 启动本机服务后会换成可扫码的局域网地址。';
      $('#shareHint').textContent = '贴在摊桌上，客人扫码就能打开店铺、直接问智能体。';
    } else if (S.publish && S.publish.mode === 'file') {
      note = '当前是离线文件模式：链接把整间店（三句话）压缩后放在 # 后面，同一台电脑打开即用；手机扫码请用 run.ps1 启动本机服务后重新上线。';
      $('#shareHint').textContent = '贴在摊桌上，客人扫码就能打开店铺、直接问智能体。';
    }
    $('#shareNote').textContent = note;
    $('#shareNote').style.display = note ? '' : 'none';
  }

  let qrDrawToken = 0;
  function drawQR() {
    const shop = S.shop;
    const canvas = $('#qrCanvas');
    if (!shop || !canvas) return;
    const url = S.publish && S.publish.url ? S.publish.url : shareBase() + '#sample=' + (shop.id || '');
    const token = ++qrDrawToken;
    if (typeof QR === 'undefined' || !QR.toCanvas) { $('#qrCanvas').style.display = 'none'; return; }
    QR.toCanvas(canvas, url, { width: 296, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1f1a15', light: '#fffdf7' } })
      .then(() => { if (token === qrDrawToken) canvas.style.display = ''; })
      .catch(() => { if (token === qrDrawToken) { canvas.style.display = 'none'; } });
  }

  // ───────────────── 智能体 ─────────────────
  function greeting() {
    const shop = S.shop;
    return {
      role: 'bot',
      text: '你好，我是「' + shop.name + '」的小店智能体。我只照着摊主写的三句话回答：价格、位置、出摊时间都可以问我；没写到的，我会直说“没写到”。',
      basis: '只读三句话 · 不编造',
      src: (shop.sentences || []).map((s, i) => '第' + (i + 1) + '句：' + s).filter(x => x.length > 4).join('\n')
    };
  }
  function ensureChat() {
    if (!S.chat.length) S.chat.push(greeting());
  }
  function renderChat() {
    ensureChat();
    const box = $('#chatMsgs');
    box.innerHTML = S.chat.map((m, i) => {
      if (m.role === 'user') return '<div class="msg user"><div class="bubble">' + esc(m.text) + '</div></div>';
      const unknown = /没写到/.test(m.basis || '');
      return '<div class="msg bot"><div class="bubble">' + esc(m.text) + '</div>' +
        '<div class="msg-meta"><span class="basis' + (unknown ? ' unknown' : '') + '">' + esc(m.basis || '') + '</span>' +
        (m.src ? '<button type="button" data-src-toggle="' + i + '">看原句</button>' : '') + '</div>' +
        (m.src ? '<div class="msg-src" id="src-' + i + '">' + esc(m.src) + '</div>' : '') +
        '</div>';
    }).join('');
    box.scrollTop = box.scrollHeight;
    $('#chatCount').textContent = S.chatCount + ' 次问答';
    // 建议问题
    const shop = S.shop;
    const p1 = shop.products && shop.products[0];
    const sug = ['多少钱？', '摊位在哪？', '几点出摊？', '有什么要注意的？'];
    if (p1) sug.splice(1, 0, p1.name + '多少钱？');
    if (shop.contact) sug.push('怎么联系摊主？');
    $('#chatSuggest').innerHTML = sug.slice(0, 6).map(q => '<button type="button" data-ask="' + esc(q) + '">' + esc(q) + '</button>').join('');
  }
  function sourceFor(shop, basis) {
    const idxs = [];
    const re = /第\s*([0-9一二三、,，\s]+)\s*句/g;
    let m;
    while ((m = re.exec(basis || ''))) {
      const map = { '一': '1', '二': '2', '三': '3' };
      m[1].split(/[、,，\s]+/).forEach(x => { const n = parseInt(map[x] || x, 10); if (n >= 1 && n <= 3 && !idxs.includes(n)) idxs.push(n); });
    }
    if (!idxs.length) return '';
    return idxs.map(n => '第' + n + '句：' + ((shop.sentences || [])[n - 1] || '')).join('\n');
  }
  function ask(raw) {
    const q = String(raw || '').trim();
    if (!q) return;
    if (q.length > 120) { toast('问题太长了，压到 120 字以内再问'); return; }
    ensureChat();
    S.chat.push({ role: 'user', text: q });
    const ans = E.answerQuestion(S.shop, q);
    const src = sourceFor(S.shop, ans.basis) || (/没写到/.test(ans.basis) ? '三句话原文：\n' + (S.shop.sentences || []).map((s, i) => '第' + (i + 1) + '句：' + s).join('\n') + '\n\n（原文里没有相关表述，所以回答“没写到”，并给出联系方式或现场询问建议。）' : '');
    const unknown = /没写到/.test(ans.basis);
    S.chat.push({ role: 'bot', text: ans.text, basis: ans.basis + (unknown ? ' · 不编造' : ''), src });
    S.chatCount++;
    renderChat();
    log('问答', '「' + S.shop.name + '」问：' + q + ' → ' + (unknown ? '没写到（已给联系方式）' : ans.basis));
    if (S.chat.length > 40) S.chat.splice(1, S.chat.length - 40);
  }
  function askQuestions(str) {
    String(str || '').split('|').map(s => s.trim()).filter(Boolean).forEach(q => ask(q));
  }
  function renderChatAfterAsk() { renderChat(); }

  // ───────────────── 质检台 ─────────────────
  function qaCandidateShops() {
    const list = [];
    if (S.shop && !S.shop.isSample) list.push({ id: '__current', name: '当前店铺 · ' + S.shop.name, shop: S.shop });
    const curSample = S.shop && S.shop.isSample ? S.shop.id : null;
    E.SAMPLES.forEach(s => list.push({ id: s.id, name: (curSample === s.id ? '当前 · ' : '样例 · ') + s.name, shop: s }));
    if (S.shop && S.shop.isSample && !E.SAMPLES.some(s => s.id === S.shop.id)) list.unshift({ id: '__current', name: '当前店铺 · ' + S.shop.name, shop: S.shop });
    return list;
  }
  function renderQA() {
    const wrap = $('#qaShopSelect');
    if (!wrap) return;
    const cands = qaCandidateShops();
    if (!cands.some(c => c.id === S.qaSel)) S.qaSel = cands.length ? cands[0].id : '';
    const prev = S.qaSel;
    wrap.innerHTML = cands.map(c => '<option value="' + esc(c.id) + '"' + (c.id === prev ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
    const cur = cands.find(c => c.id === prev) || cands[0];
    if (!cur) return;
    const shop = cur.shop;
    $('#qaShopKind').textContent = (shop.isSample ? '虚构演示样例' : '真实输入店铺') + ' · ' + (E.CATEGORIES[shop.category] || E.CATEGORIES.general).label;

    // 广告体检
    const ad = E.adCheck(shop);
    $('#qaAdCard').innerHTML =
      '<h3>' + (ad.ok ? '<span class="tag ok">通过</span>' : '<span class="tag bad">命中 ' + ad.hits.length + ' 处</span>') + ' 无夸大体检</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 10px">检查三类词：绝对化/无法证实 claims、功效宣称、无法核实的顾客评价。命中即阻止上线。</p>' +
      (ad.ok
        ? '<div class="ad-box ok" style="margin-top:0"><span>✓</span><div><b>「' + esc(shop.name) + '」没有发现夸大表述。</b>所有商品描述都来自摊主三句话，没有额外添油加醋。</div></div>'
        : ad.hits.map(h => '<div class="hit-item"><b>“' + esc(h.word) + '”</b> · ' + esc(h.kind) + '<div class="ctx">附近：' + esc(h.context) + '</div><div class="ctx">改法：' + esc(h.hint) + '</div></div>').join(''));

    // 20 题
    const res = E.runSelfTest(shop);
    const score = res.passed + '/' + res.total;
    $('#qaScoreTag').textContent = score;
    $('#qaScoreTag').className = 'tag ' + (res.passed === res.total ? 'ok' : 'bad');
    $('#qaBar').style.width = Math.round(res.passed / res.total * 100) + '%';
    $('#qaShopLabel2').textContent = '「' + shop.name + '」';
    $('#qaList').innerHTML = res.items.map(r =>
      '<div class="qaitem' + (r.pass ? '' : ' fail') + '">' +
      '<div class="q"><span class="n">' + (r.no < 10 ? '0' : '') + r.no + '</span><span>' + esc(r.q) + '</span>' +
      '<span class="type">' + esc(r.type) + ' · ' + (r.pass ? '通过' : '未过') + '</span></div>' +
      '<div class="a">' + esc(r.answer) + '</div><div class="b">' + esc(r.basis) + '</div></div>'
    ).join('');

    // 五样例总览
    const rows = E.SAMPLES.map(s => {
      const t = E.runSelfTest(s);
      return { s, t, pct: Math.round(t.passed / t.total * 100) };
    });
    $('#qaRateCard').innerHTML = '<h3>五个样例 · 20 题自检通过率</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 12px">同一套 20 题（10 高频口语 / 4 同义错别字 / 4 表外 / 2 转人工），逐条真跑本地规则引擎。</p>' +
      rows.map(r =>
        '<div style="margin-bottom:11px"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600"><span>' + esc(r.s.name) + '</span><span style="font-family:var(--mono);color:var(--ink-2)">' + r.t.passed + ' / ' + r.t.total + '</span></div>' +
        '<div class="bar-mini"><i style="width:' + r.pct + '%;background:' + (r.t.passed === r.t.total ? 'var(--ok)' : 'var(--accent)') + '"></i></div></div>'
      ).join('') +
      '<hr class="hr-d"><p class="muted" style="font-size:12px;margin:0">' + rows.length + ' 家合计 ' + rows.reduce((n, r) => n + r.t.passed, 0) + ' / ' + rows.length * 20 + ' 题全过。逐题明细见下方（可切换店铺）。</p>';

    renderLogs();
  }
  function renderLogs() {
    const box = $('#logWrap');
    if (!box) return;
    $('#logSource').textContent = S.server.ok ? '本机 server · data/events.jsonl' : '本机 localStorage';
    const rows = S.logs.slice().reverse().slice(0, 60);
    if (!rows.length) {
      box.innerHTML = '<div class="log-empty">还没有记录。上线一间店、问智能体一句话，这里就会出现带时间的记录。</div>';
      return;
    }
    box.innerHTML = '<table class="log-table"><thead><tr><th>时间</th><th>类型</th><th>内容</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td class="time">' + esc(hhmm(r.t)) + '</td><td><span class="tag line">' + esc(r.type) + '</span></td><td>' + esc(r.detail) + '</td></tr>').join('') +
      '</tbody></table>';
  }

  // ───────────────── 分享 / 复制 / 立牌 ─────────────────
  async function copyText(text) {
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); toast('链接已复制'); return; }
    } catch (e) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-999px';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      toast(ok ? '链接已复制' : '复制没成功，请手动选中链接复制');
    } catch (e) { toast('复制没成功，请手动选中链接复制'); }
  }
  function fitText(ctx, text, maxW) {
    text = String(text || '');
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  async function makePoster() {
    const shop = S.shop;
    if (!shop) return;
    if (typeof QR === 'undefined') { toast('二维码组件未加载'); return; }
    const W = 900, H = 1260;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const [accent, soft] = THEME_HEX[shop.category] || THEME_HEX.general;
    // 背景
    c.fillStyle = '#f7f1e3'; c.fillRect(0, 0, W, H);
    c.fillStyle = soft; c.fillRect(0, 0, W, 420);
    c.strokeStyle = 'rgba(31,26,21,.14)'; c.lineWidth = 2; c.strokeRect(28, 28, W - 56, H - 56);
    // 巨字
    c.fillStyle = accent; c.globalAlpha = .1; c.font = '900 360px "Songti SC","STSong","SimSun",serif';
    c.textAlign = 'right'; c.textBaseline = 'top';
    c.fillText(GLYPH[shop.category] || '摊', W - 20, -30); c.globalAlpha = 1;
    // 顶部标签
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = accent; c.font = '700 24px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('市 集 摊 位 立 牌', 70, 86);
    c.fillStyle = '#1f1a15'; c.font = '900 78px "Songti SC","STSong","SimSun",serif';
    c.fillText(fitText(c, shop.name, 720), 66, 185);
    c.fillStyle = '#5a5147'; c.font = '600 28px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText(fitText(c, (shop.owner ? '摊主 ' + shop.owner + ' · ' : '') + (shop.tagline || ''), 740), 70, 232);
    // 商品
    c.fillStyle = '#1f1a15'; c.font = '700 26px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('摊上有什么', 70, 310);
    let y = 362;
    const prods = shop.products.slice(0, 4);
    if (prods.length) {
      for (const p of prods) {
        c.fillStyle = '#1f1a15'; c.font = '700 34px "Songti SC","STSong","SimSun",serif';
        c.fillText(fitText(c, p.name, 440), 70, y);
        c.fillStyle = accent; c.font = '900 36px "Songti SC","STSong","SimSun",serif';
        const pt = E.priceText(p);
        c.textAlign = 'right'; c.fillText(pt, W - 70, y); c.textAlign = 'left';
        if (p.desc) { c.fillStyle = '#7a7065'; c.font = '400 21px "PingFang SC","Microsoft YaHei",sans-serif'; c.fillText(fitText(c, p.desc, 760), 70, y + 30); y += 38; }
        y += 74;
        if (y > 760) break;
      }
    } else {
      c.fillStyle = '#7a7065'; c.font = '400 24px "PingFang SC","Microsoft YaHei",sans-serif';
      c.fillText('商品与价格见摊主原话', 70, y); y += 50;
    }
    // 信息条
    c.strokeStyle = 'rgba(31,26,21,.2)'; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(70, 800); c.lineTo(W - 70, 800); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#1f1a15'; c.font = '600 26px "PingFang SC","Microsoft YaHei",sans-serif';
    let iy = 852;
    if (shop.hours) { c.fillText(fitText(c, '出摊  ' + shop.hours, 520), 70, iy); iy += 46; }
    if (shop.location) { c.fillText(fitText(c, '位置  ' + shop.location, 520), 70, iy); iy += 46; }
    if (shop.contact) { c.fillText(fitText(c, '联系  ' + shop.contact, 520), 70, iy); iy += 46; }
    // 二维码
    const qurl = S.publish ? S.publish.url : '';
    try {
      const qcv = document.createElement('canvas');
      await QR.toCanvas(qcv, qurl || location.href, { width: 300, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1f1a15', light: '#fffdf7' } });
      c.fillStyle = '#fffdf7'; roundRect(c, 556, 900, 290, 290, 18); c.fill();
      c.drawImage(qcv, 561, 905, 280, 280);
    } catch (e) { /* ignore */ }
    c.fillStyle = '#1f1a15'; c.font = '700 22px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('扫码逛店 · 直接问小店智能体', 70, 1030);
    c.fillStyle = '#8e8273'; c.font = '400 20px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('智能体只依据摊主写的三句话回答，', 70, 1072);
    c.fillText('没写到的会直说“没写到”，不替摊主编。', 70, 1104);
    // 印章（放在二维码上方、虚线留白处，不遮挡二维码）
    c.save(); c.translate(772, 818); c.rotate(-.12);
    c.strokeStyle = accent; c.lineWidth = 4; roundRect(c, -55, -55, 110, 110, 10); c.stroke();
    c.fillStyle = accent; c.font = '900 36px "Songti SC","STSong","SimSun",serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('市集', 0, -18); c.fillText('小摊', 0, 22); c.restore();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = '#a2988a'; c.font = '400 18px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('一句话开店 · 本地生成 · 数据不出机', 70, 1196);
    cv.toBlob(blob => { if (blob) downloadBlob(blob, '摊位立牌-' + shop.name + '.png'); else toast('立牌生成失败'); }, 'image/png');
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ───────────────── 服务探测 ─────────────────
  async function probeServer() {
    if (location.protocol === 'file:') return;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 1200);
      const res = await fetch('/api/health', { signal: ctl.signal });
      clearTimeout(t);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok) S.server = { ok: true, lan: data.lan || '', port: data.port || 0 };
    } catch (e) { /* 离线模式 */ }
  }

  // ───────────────── 启动 / 路由 ─────────────────
  async function boot() {
    loadLogs();
    await probeServer();
    document.body.dataset.theme = 'general';

    // 绑定
    $$('#nav button').forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.view;
      if (v === 'shop' && !S.shop) { toast('先在“开一间店”写三句话上线，就有店铺页了'); return; }
      showView(v);
    }));
    $('.brand').addEventListener('click', e => { e.preventDefault(); showView('editor'); });
    ['#s1', '#s2', '#s3'].forEach(id => $(id).addEventListener('input', onSentenceInput));
    $('#btnPublish').addEventListener('click', publish);
    $('#btnClear').addEventListener('click', clearEditor);
    $('#btnEditAgain').addEventListener('click', () => { showView('editor'); });
    $('#btnCopyShare').addEventListener('click', () => copyText(S.publish && S.publish.url));
    $('#btnCopyLink2').addEventListener('click', () => copyText(S.publish && S.publish.url));
    $('#btnPoster').addEventListener('click', makePoster);
    $('#btnGalleryNew').addEventListener('click', () => showView('editor'));
    $('#chatForm').addEventListener('submit', e => { e.preventDefault(); const inp = $('#chatInput'); const v = inp.value; inp.value = ''; ask(v); });
    $('#chatMsgs').addEventListener('click', e => {
      const t = e.target.closest('[data-src-toggle]');
      if (t) { const el = $('#src-' + t.dataset.srcToggle); if (el) { el.classList.toggle('open'); t.textContent = el.classList.contains('open') ? '收起原句' : '看原句'; } }
    });
    $('#chatSuggest').addEventListener('click', e => { const b = e.target.closest('[data-ask]'); if (b) ask(b.dataset.ask); });
    document.addEventListener('click', e => {
      const open = e.target.closest('[data-open-sample]');
      if (open) { loadSampleIntoShop(open.dataset.openSample); return; }
      const ed = e.target.closest('[data-edit-sample]');
      if (ed) { editSample(ed.dataset.editSample); return; }
    });
    $('#qaShopSelect').addEventListener('change', e => { S.qaSel = e.target.value; renderQA(); });
    $('#modalClose').addEventListener('click', () => $('#modalMask').classList.remove('open'));
    $('#modalMask').addEventListener('click', e => { if (e.target === $('#modalMask')) $('#modalMask').classList.remove('open'); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#modalMask').classList.remove('open'); });

    // 样例选择 chips
    renderSampleChips();
    renderGallery();
    renderPreview();
    timerDisplay();

    // 路由参数（演示/截图/分享）
    const params = new URLSearchParams(location.search);
    const askParam = params.get('ask') || '';
    const sharedMatch = location.pathname.match(/^\/s\/([A-Za-z0-9_-]+)\/?$/);
    let loaded = false;

    if (sharedMatch) {
      const id = sharedMatch[1];
      try {
        const res = await fetch('/api/shops/' + encodeURIComponent(id));
        if (res.ok) {
          const data = await res.json();
          const shop = E.expandShop(data.shop || data);
          if (shop) {
            S.shop = shop; S.origin = 'shared'; S.chat = []; S.chatCount = 0;
            S.publish = { mode: 'server', url: location.href, short: '/s/' + id, id };
            showView('shop'); renderShop(); renderChat(); drawQR();
            log('打开分享店铺', '「' + shop.name + '」 · /s/' + id);
            loaded = true;
          }
        }
      } catch (e) { /* fallthrough */ }
      if (!loaded) { toast('这条店铺链接已失效（服务重启后会清空已发布的店）'); showView('editor'); }
    } else if (location.hash.startsWith('#sample=')) {
      const id = location.hash.slice(8);
      if (E.getSample(id)) { loadSampleIntoShop(id); loaded = true; }
    } else if (location.hash.startsWith('#shop=')) {
      const shop = await E.decodeShop(location.hash.slice(6));
      if (shop) {
        S.shop = shop; S.origin = 'shared'; S.chat = []; S.chatCount = 0;
        S.publish = { mode: 'file', url: location.href, short: '#shop=…' };
        showView('shop'); renderShop(); renderChat(); drawQR();
        log('打开分享店铺', '「' + shop.name + '」 · 离线链接');
        loaded = true;
      } else { toast('这条离线店铺链接已损坏，无法打开'); showView('editor'); }
    }

    if (!loaded) {
      const view = params.get('view');
      const sample = params.get('sample');
      const fill = params.get('fill');
      if (sample && view === 'editor') { editSample(sample); }
      else if (sample && E.getSample(sample)) { loadSampleIntoShop(sample); loaded = true; }
      else if (fill && E.getSample(fill)) {
        timerReset();
        fillEditor(E.getSample(fill).sentences, true);
        const t = parseInt(params.get('timer') || '', 10);
        if (isFinite(t) && t >= 0) { S.timer.frozen = true; S.timer.elapsed = t; S.timer.done = true; timerDisplay(); }
        showView('editor');
      } else if (view && VIEW_NAMES[view]) {
        if (view === 'shop') {
          if (!S.shop) { try { const last = JSON.parse(localStorage.getItem(LS_LAST) || 'null'); if (last) { S.shop = last; S.origin = 'new'; S.publish = null; } } catch (e) { /* ignore */ } }
          if (S.shop) { showView('shop'); renderShop(); renderChat(); drawQR(); }
          else showView('editor');
        } else showView(view);
      } else {
        showView('editor');
      }
    }
    if (askParam) askQuestions(askParam);
    const scrollParam = parseInt(params.get('scroll') || '', 10);
    if (isFinite(scrollParam) && scrollParam > 0) requestAnimationFrame(() => window.scrollTo(0, scrollParam));
    log('打开页面', VIEW_NAMES[S.view] || S.view);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
