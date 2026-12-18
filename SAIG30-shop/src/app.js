/* 一句话开店 · 应用层（无框架，单文件离线可用） */
(function () {
  'use strict';
  const E = window.ShopEngine;
  const QR = window.QRCode;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  // 首屏还是模板原样时先留一份，给“一键整包”里的离线单店页用
  const PRISTINE_HTML = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;

  const LS_LOG = 'saig30.log.v1';
  const LS_LAST = 'saig30.last.v1';
  const LS_QA = 'saig30.qa.v1';
  const LS_DIY = 'saig30.diy.v1';
  const LS_DIYSHOPS = 'saig30.diyshops.v1';
  const LS_USE = 'saig30.use.v1';
  const LS_TIP = 'saig30.tip.v1';

  const DIY_DEFAULT = {
    brandName: '一句话开店',
    unitName: 'OPC 市集 · 黎黄陂路',
    logoText: '摊',
    primaryColor: '#9c3b2a',
    heroTitle: '三句话，开一间能回答问题的店。',
    ctaText: '生成店铺页并上线',
    maxProducts: 8,
    adminPin: '2468'
  };
  let DIY = Object.assign({}, DIY_DEFAULT);
  let DIY_SHOPS = [];
  let USE = { count: 0, days: [], lastDay: '', shops: 0, tip: 0 };
  let SAVED_TIP = 0;

  const DISCOVERIES = [
    '在店铺页问「能刷卡吗？」——智能体会直说没写到，并给联系方式，不编造。',
    '三句话里写「全城第一」再点上线——夸大体检会拦下，并指出原句附近怎么改。',
    '「DIY 配置 → 换自己的数据」导入摊位 CSV——页面立即切到你的店，不改一行代码。',
    '「DIY 配置 → 一键生成并下载整包」——店铺页、立牌、清单、问答样例和说明一次打包。',
    '按 ? 打开功能地图，按 1–6 直接切功能；Esc 关闭弹窗。',
    '在地址后加 ?fill=sample-xiaoman&timer=37 —— 演示状态可复现，截图不会跑偏。'
  ];

  const GLYPH = { coffee: '咖', drinks: '饮', food: '食', books: '书', plants: '花', craft: '作', general: '摊' };
  const THEME_HEX = {
    coffee: ['#6f452b', '#efe1d0'], food: ['#b2432b', '#f6e0d4'], books: ['#2f4d57', '#dfe9e7'],
    plants: ['#3f6b45', '#e0ecd8'], craft: ['#9a5a2c', '#f1e2d0'], drinks: ['#2b6a66', '#dcecea'], general: ['#8b3a2c', '#f0ddd4']
  };
  const VIEW_NAMES = { editor: '开店编辑', shop: '店铺页', gallery: '样例库', qa: '质检台', guide: '使用说明', diy: 'DIY 配置' };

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
    const item = { t: Date.now(), type, detail, who: DIY.unitName || '本机用户' };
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
      updatePackHint();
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
    updatePackHint();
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
    if (shop.products.length > DIY.maxProducts) {
      log('上限拦截', '「' + shop.name + '」解析到 ' + shop.products.length + ' 款商品，超过上限 ' + DIY.maxProducts + ' 款');
      toast('这家店解析到 ' + shop.products.length + ' 款商品，超过当前上限 ' + DIY.maxProducts + ' 款；可在「DIY 配置」调高上限或删减商品');
      showView('diy');
      return;
    }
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
      USE.shops = (USE.shops || 0) + 1; saveUse(); renderDiscovery();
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
    if (v === 'diy') renderDiy();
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
    box.innerHTML = '<table class="log-table"><thead><tr><th>时间</th><th>操作者</th><th>类型</th><th>内容</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td class="time">' + esc(hhmm(r.t)) + '</td><td>' + esc(r.who || '本机用户') + '</td><td><span class="tag line">' + esc(r.type) + '</span></td><td>' + esc(r.detail) + '</td></tr>').join('') +
      '</tbody></table>';
  }

  // ───────────────── DIY：品牌 / 换数据 / 一键整包 / 企业留痕 ─────────────────
  function fullTime(ts) {
    const d = new Date(ts), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function dayKey(ts) {
    const d = new Date(ts || Date.now()), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvText(rows) { return rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'; }
  function hexToRgb(hex) {
    const h = String(hex || '').replace('#', '');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  function rgbToHex(r, g, b) {
    const c = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  }
  function mixHex(a, b, t) {
    const x = hexToRgb(a), y = hexToRgb(b);
    return rgbToHex(x.r + (y.r - x.r) * t, x.g + (y.g - x.g) * t, x.b + (y.b - x.b) * t);
  }
  function textLen(s) { return Array.from(String(s || '').trim()).length; }
  function setText(id, value) { const el = document.getElementById(id); if (el) el.textContent = value; }

  function readDiyForm() {
    const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    return {
      brandName: val('diyBrandName'), unitName: val('diyUnitName'), logoText: val('diyLogoText'),
      primaryColor: val('diyPrimaryColor'), heroTitle: val('diyHeroTitle'), ctaText: val('diyCtaText'),
      maxProducts: Number(val('diyMaxProducts')), adminPin: val('diyAdminPin')
    };
  }
  function fillDiyForm(d) {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    set('diyBrandName', d.brandName); set('diyUnitName', d.unitName); set('diyLogoText', d.logoText);
    set('diyPrimaryColor', d.primaryColor); set('diyHeroTitle', d.heroTitle); set('diyCtaText', d.ctaText);
    set('diyMaxProducts', d.maxProducts); set('diyAdminPin', d.adminPin);
    const picker = document.getElementById('diyColorPicker');
    if (picker && /^#[0-9a-f]{6}$/i.test(d.primaryColor)) picker.value = d.primaryColor;
  }
  function validateDiy(d) {
    const errors = [];
    const data = {
      brandName: String(d.brandName || '').trim(), unitName: String(d.unitName || '').trim(),
      logoText: String(d.logoText || '').trim(), primaryColor: String(d.primaryColor || '').trim().toLowerCase(),
      heroTitle: String(d.heroTitle || '').trim(), ctaText: String(d.ctaText || '').trim(),
      maxProducts: Number(d.maxProducts), adminPin: String(d.adminPin || '').trim()
    };
    if (textLen(data.brandName) < 2 || textLen(data.brandName) > 16) errors.push('品牌名要 2–16 个字');
    if (textLen(data.unitName) < 2 || textLen(data.unitName) > 24) errors.push('单位名要 2–24 个字');
    if (textLen(data.logoText) < 1 || textLen(data.logoText) > 2) errors.push('Logo 文字要 1–2 个字');
    if (!/^#[0-9a-f]{6}$/.test(data.primaryColor)) errors.push('主色要写成 #RRGGBB');
    else {
      const c = hexToRgb(data.primaryColor), lum = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
      if (lum > 0.82) errors.push('主色太浅，纸色背景上对比不足（亮度要低于 82%）');
    }
    if (textLen(data.heroTitle) < 4 || textLen(data.heroTitle) > 40) errors.push('主标题要 4–40 个字');
    if (textLen(data.ctaText) < 2 || textLen(data.ctaText) > 16) errors.push('按钮文案要 2–16 个字');
    if (!Number.isInteger(data.maxProducts) || data.maxProducts < 1 || data.maxProducts > 12) errors.push('商品上限要填 1–12 的整数');
    if (!/^\d{4,8}$/.test(data.adminPin)) errors.push('管理员 PIN 要 4–8 位数字');
    return { ok: errors.length === 0, error: errors[0] || '', errors, data };
  }
  function setDiyMsg(id, text, bad) {
    const el = document.getElementById(id); if (!el) return;
    el.textContent = text || '';
    el.className = 'diy-msg' + (text ? (bad ? ' bad' : '') : '');
  }
  function applyDiy(d, opts) {
    const prev = DIY, lenient = !!(opts && opts.lenient);
    const next = Object.assign({}, DIY_DEFAULT, d || {});
    DIY = next;
    const pickText = (key, min, max) => {
      const v = String(next[key] == null ? '' : next[key]).trim(), n = textLen(v);
      if (n >= min && n <= max) return v;
      return lenient ? prev[key] : DIY_DEFAULT[key];
    };
    const brand = pickText('brandName', 2, 16), unit = pickText('unitName', 2, 24);
    const logo = pickText('logoText', 1, 2), hero = pickText('heroTitle', 4, 40), cta = pickText('ctaText', 2, 16);
    let color = String(next.primaryColor || '').toLowerCase(), colorOk = /^#[0-9a-f]{6}$/.test(color);
    if (colorOk) { const c = hexToRgb(color); colorOk = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255 <= 0.82; }
    if (!colorOk) color = lenient ? prev.primaryColor : DIY_DEFAULT.primaryColor;
    if (color !== DIY_DEFAULT.primaryColor && /^#[0-9a-f]{6}$/.test(color)) {
      document.body.style.setProperty('--accent', color);
      document.body.style.setProperty('--accent-2', mixHex(color, '#000000', 0.22));
      document.body.style.setProperty('--accent-soft', mixHex(color, '#f7f1e3', 0.78));
    } else {
      document.body.style.removeProperty('--accent');
      document.body.style.removeProperty('--accent-2');
      document.body.style.removeProperty('--accent-soft');
    }
    setText('brandSeal', logo); setText('brandName', brand); setText('brandSub', unit);
    setText('heroTitle', hero); setText('ctaText', cta); setText('footBrand', brand);
    document.title = brand + ' · ' + hero;
  }
  function saveDiy() { try { localStorage.setItem(LS_DIY, JSON.stringify(DIY)); } catch (e) { /* storage off */ } }
  function loadDiy() {
    const seed = (typeof window !== 'undefined') ? window.__SAIG_BOOT_DIY__ : null;
    if (seed) {
      const sv = validateDiy(Object.assign({}, DIY_DEFAULT, seed));
      if (sv.ok) { DIY = sv.data; try { localStorage.setItem(LS_DIY, JSON.stringify(DIY)); } catch (e) { /* file mode */ } return; }
    }
    try {
      const raw = JSON.parse(localStorage.getItem(LS_DIY) || 'null');
      if (raw) { const v = validateDiy(Object.assign({}, DIY_DEFAULT, raw)); if (v.ok) { DIY = v.data; return; } }
    } catch (e) { /* ignore damaged settings */ }
    DIY = Object.assign({}, DIY_DEFAULT);
  }
  function saveDiyShops() { try { localStorage.setItem(LS_DIYSHOPS, JSON.stringify(DIY_SHOPS)); } catch (e) { /* storage off */ } }
  function loadDiyShops() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_DIYSHOPS) || '[]');
      DIY_SHOPS = Array.isArray(raw) ? raw.filter(x => x && x.id && Array.isArray(x.sentences) && x.sentences.length === 3).map(x => ({
        id: String(x.id), owner: String(x.owner || ''), sentences: x.sentences.map(s => String(s || '').slice(0, 300))
      })) : [];
    } catch (e) { DIY_SHOPS = []; }
  }
  function renderDiyShops() {
    const sel = $('#diyShopSelect'), box = $('#diyShops'), loadBtn = $('#btnDiyLoadShop');
    if (!sel || !box) return;
    if (!DIY_SHOPS.length) {
      sel.innerHTML = '<option value="">还没有导入店铺</option>'; sel.disabled = true;
      if (loadBtn) loadBtn.disabled = true;
      box.innerHTML = '<div class="log-empty">还没有自己的数据。先下载样表，或直接导入一份 CSV / JSON。</div>';
      return;
    }
    sel.disabled = false; if (loadBtn) loadBtn.disabled = false;
    sel.innerHTML = DIY_SHOPS.map(x => '<option value="' + esc(x.id) + '">' + esc(x.id) + ' · ' + esc(x.owner) + '</option>').join('');
    box.innerHTML = DIY_SHOPS.map(x => '<div class="diy-shop-row"><b>' + esc(x.id) + '</b><span>' + esc(x.owner) + '</span><span class="muted">' + esc(String(x.sentences[0]).slice(0, 30)) + (String(x.sentences[0]).length > 30 ? '…' : '') + '</span></div>').join('');
  }
  function updatePackHint() {
    const hint = $('#diyPackHint'); if (!hint) return;
    if (S.shop) { hint.textContent = '将打包当前店铺「' + S.shop.name + '」：店铺页、立牌、商品清单、数据、问答样例、使用记录和说明。'; return; }
    const s = readSentences();
    if (s.some(Boolean)) { hint.textContent = '将用编辑器里的三句话先生成店铺，再打包：店铺页、立牌、商品清单、数据、问答样例、使用记录和说明。'; return; }
    hint.textContent = '还没有店铺。先写三句话，或在「换自己的数据」里载入一条，再回来点一键整包。';
  }
  function renderDiy() {
    fillDiyForm(DIY); renderDiyShops(); updatePackHint();
    setDiyMsg('diyMsg', '', false); setDiyMsg('diyPackMsg', '', false);
  }
  function onDiyInput(e) {
    let raw = readDiyForm();
    if (e && e.target && e.target.id === 'diyColorPicker') {
      const el = $('#diyPrimaryColor'); if (el) el.value = String(raw.primaryColor).toLowerCase();
      raw = readDiyForm();
    }
    if (e && e.target && e.target.id === 'diyPrimaryColor' && /^#[0-9a-f]{6}$/i.test(raw.primaryColor)) {
      const picker = $('#diyColorPicker'); if (picker) picker.value = raw.primaryColor;
    }
    const v = validateDiy(raw);
    if (v.ok) {
      applyDiy(v.data); saveDiy();
      setDiyMsg('diyMsg', '已自动保存到本机，刷新后仍在。', false);
    } else {
      applyDiy(raw, { lenient: true });
      setDiyMsg('diyMsg', '还没保存：' + v.error, true);
    }
  }
  function saveDiyFromForm() {
    const v = validateDiy(readDiyForm());
    if (!v.ok) { setDiyMsg('diyMsg', v.error, true); toast('先改一下：' + v.error); return; }
    applyDiy(v.data); saveDiy(); fillDiyForm(DIY);
    setDiyMsg('diyMsg', '已保存到本机；下次打开仍是这套设置。', false);
    log('保存 DIY', '品牌「' + DIY.brandName + '」 · 主色 ' + DIY.primaryColor + ' · 商品上限 ' + DIY.maxProducts);
    toast('DIY 设置已保存');
  }
  function resetDiy() {
    DIY = Object.assign({}, DIY_DEFAULT); saveDiy(); applyDiy(DIY); fillDiyForm(DIY);
    setDiyMsg('diyMsg', '已恢复默认设置。', false); log('恢复默认', '恢复默认品牌、配色与参数'); toast('已恢复默认');
  }

  // ── 换数据：CSV / JSON 解析与校验 ──
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (q) throw new Error('CSV 引号没有闭合');
    row.push(cell); rows.push(row);
    return rows;
  }
  function parseShopRows(raw) {
    let text = String(raw || '').replace(/^\ufeff/, '').trim();
    if (!text) return { ok: false, error: '文件是空的，没有可导入的数据' };
    let records = [];
    try {
      if (text[0] === '[' || text[0] === '{') {
        const j = JSON.parse(text);
        const arr = Array.isArray(j) ? j : (j && Array.isArray(j.rows) ? j.rows : null);
        if (!arr) return { ok: false, error: 'JSON 顶层要用数组，或 {"rows": [...]} 结构' };
        records = arr.map((r, i) => ({
          at: '第 ' + (i + 1) + ' 项', id: r['摊位号'] != null ? r['摊位号'] : r.id,
          owner: r['摊主'] != null ? r['摊主'] : r.owner,
          s1: r['第一句'] != null ? r['第一句'] : r.s1,
          s2: r['第二句'] != null ? r['第二句'] : r.s2,
          s3: r['第三句'] != null ? r['第三句'] : r.s3
        }));
      } else {
        const rows = parseCSV(text);
        const head = (rows[0] || []).map(x => String(x).trim());
        const need = ['摊位号', '摊主', '第一句', '第二句', '第三句'];
        const miss = need.filter(k => head.indexOf(k) < 0);
        if (miss.length) return { ok: false, error: '表头缺少列：' + miss.join('、') + '（需要：' + need.join(',') + '）' };
        const ix = {}; need.forEach(k => { ix[k] = head.indexOf(k); });
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i];
          if (!r || r.every(c => String(c).trim() === '')) continue;
          records.push({ at: '第 ' + (i + 1) + ' 行', id: r[ix['摊位号']], owner: r[ix['摊主']], s1: r[ix['第一句']], s2: r[ix['第二句']], s3: r[ix['第三句']] });
        }
      }
    } catch (e) { return { ok: false, error: '解析失败：' + (e && e.message ? e.message : '格式不对') }; }
    if (!records.length) return { ok: false, error: '没有数据行（表头下面至少要有 1 条摊位）' };
    const out = [], seen = {};
    for (let i = 0; i < records.length; i++) {
      const r = records[i], at = r.at || ('第 ' + (i + 1) + ' 条');
      const id = String(r.id == null ? '' : r.id).trim(), owner = String(r.owner == null ? '' : r.owner).trim();
      const ss = [r.s1, r.s2, r.s3].map(x => String(x == null ? '' : x).trim());
      if (!id) return { ok: false, error: at + ' · 摊位号：不能为空' };
      if (!/^[A-Za-z0-9_\-\u4e00-\u9fff]{1,24}$/.test(id)) return { ok: false, error: at + ' · 摊位号：只能是 1–24 位汉字、字母、数字、下划线或连字符' };
      if (seen[id] != null) return { ok: false, error: at + ' · 摊位号：与' + seen[id] + '重复（' + id + '）' };
      seen[id] = at;
      if (!owner) return { ok: false, error: at + ' · 摊主：不能为空' };
      if (textLen(owner) > 20) return { ok: false, error: at + ' · 摊主：超过 20 个字' };
      const names = ['第一句', '第二句', '第三句'];
      for (let k = 0; k < 3; k++) {
        if (!ss[k]) return { ok: false, error: at + ' · ' + names[k] + '：不能为空' };
        if (ss[k].length > 300) return { ok: false, error: at + ' · ' + names[k] + '：' + ss[k].length + ' 字，超过 300 字上限' };
      }
      out.push({ id, owner, sentences: ss });
    }
    return { ok: true, rows: out };
  }
  function downloadDiyTemplate() {
    const rows = [
      ['摊位号', '摊主', '第一句', '第二句', '第三句'],
      ['B01', '小满', '我叫小满，在黎黄陂路市集摆一个手冲咖啡摊，摊名叫小满手冲。', '卖茉莉浅烘18元一杯、桂花中烘20元一杯；都现点现做；自带杯减2元。', '每周六周日在黎黄陂路市集B区7号摊，下午1点到7点，微信号 xiaoman_coffee。'],
      ['B02', '阿梅', '我叫阿梅，在黎黄陂路市集摆一个小吃摊，摊名叫阿梅藕粉。', '卖现冲藕粉10元一碗、糊汤粉12元一碗、米酒8元一杯；藕粉有原味和桂花两种。', '每周五、六、日在中庭C区3号摊，上午10点到下午4点，微信号 amei_oufen。']
    ];
    downloadBlob(new Blob(['\ufeff' + csvText(rows)], { type: 'text/csv;charset=utf-8' }), '摊位导入样表.csv');
    log('下载样表', '摊位导入样表.csv');
    toast('样表已下载；可以直接用 Excel 改完再存成 CSV');
  }
  async function importDiyText(text, filename) {
    const p = parseShopRows(text);
    if (!p.ok) {
      setDiyMsg('diyMsg', '导入失败：' + p.error, true);
      log('导入失败', String(filename || '数据') + ' · ' + p.error);
      toast('导入失败，原有数据没动：' + p.error);
      return;
    }
    const map = {};
    DIY_SHOPS.forEach((x, i) => { map[x.id] = i; });
    const merged = DIY_SHOPS.slice();
    p.rows.forEach(r => { if (map[r.id] != null) merged[map[r.id]] = r; else { map[r.id] = merged.length; merged.push(r); } });
    DIY_SHOPS = merged; saveDiyShops(); renderDiyShops();
    const sel = $('#diyShopSelect'); if (sel) sel.value = p.rows[0].id;
    setDiyMsg('diyMsg', '已导入 ' + p.rows.length + ' 条并合并到本机；正在打开第一条「' + p.rows[0].id + '」。', false);
    log('导入数据', String(filename || '粘贴数据') + ' · ' + p.rows.length + ' 条 · 校验通过');
    toast('已导入 ' + p.rows.length + ' 条自有数据');
    await loadDiyShop(p.rows[0].id);
  }
  async function loadDiyShop(id) {
    const row = DIY_SHOPS.find(x => x.id === id);
    if (!row) { toast('先选一条已导入的店铺'); return; }
    clearTimeout(previewTimer);
    fillEditor(row.sentences.slice(), true);
    timerReset(); showView('editor'); renderPreview();
    log('载入导入店铺', '摊位号 ' + row.id + ' · 摊主 ' + row.owner);
    await publish();
  }

  // ── 一键整包：纯前端 ZIP（store 不压缩，文件名 UTF-8） ──
  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
    return t;
  })();
  function crc32(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    const d = new Date(), dosTime = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF;
    const dosDate = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = f.data instanceof Uint8Array ? f.data : enc.encode(String(f.data == null ? '' : f.data));
      const crc = crc32(data);
      const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true); lh.set(name, 30);
      parts.push(lh, data);
      const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
      ch.set(name, 46); central.push(ch);
      offset += lh.length + data.length;
    }
    const cdSize = central.reduce((n, p) => n + p.length, 0);
    const eo = new Uint8Array(22), ev = new DataView(eo.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [eo]), { type: 'application/zip' });
  }
  function injectPackBoot(html, enc, withHash) {
    let js = 'window.__SAIG_BOOT_DIY__=' + JSON.stringify(Object.assign({}, DIY)) + ';';
    if (withHash) js += 'try{location.hash=' + JSON.stringify('#shop=' + enc) + ';}catch(e){}';
    const tag = '<' + 'script>' + js + '<' + '/script>';
    const marker = '<!-- ' + 'INJECT_SHOP_HASH' + ' -->';
    if (html.indexOf(marker) >= 0) return html.replace(marker, tag);
    const at = html.lastIndexOf('</body>');
    return at < 0 ? html + tag : html.slice(0, at) + tag + html.slice(at);
  }
  function safeFilePart(s) { return String(s || 'shop').replace(/[\\/:*?"<>|\r\n]+/g, '_').slice(0, 30) || 'shop'; }
  function logsCsv() {
    const rows = [['时间', '操作者', '类型', '内容']];
    S.logs.forEach(r => rows.push([fullTime(r.t), r.who || '本机用户', r.type, r.detail]));
    return '\ufeff' + csvText(rows);
  }
  function exportLogsCsv() {
    if (!S.logs.length) { toast('还没有使用记录可导出'); return; }
    downloadBlob(new Blob([logsCsv()], { type: 'text/csv;charset=utf-8' }), '一句话开店-使用记录.csv');
    log('导出记录', S.logs.length + ' 条记录 → CSV');
    toast('使用记录已导出');
  }
  function clearAllLocalData() {
    const input = $('#diyPinConfirm'), pin = input ? input.value.trim() : '';
    if (pin !== DIY.adminPin) {
      setDiyMsg('diyMsg', '口令不对，没有清空任何数据。', true);
      toast('口令不对，数据没动'); if (input) input.focus();
      return;
    }
    const doomed = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('saig30.') === 0) doomed.push(k); }
    doomed.forEach(k => localStorage.removeItem(k));
    S.logs = []; S.shop = null; S.publish = null; S.origin = ''; S.chat = []; S.chatCount = 0; S.askSeq = 0;
    DIY = Object.assign({}, DIY_DEFAULT); DIY_SHOPS = []; USE = { count: 0, days: [], lastDay: '', shops: 0, tip: 0 }; SAVED_TIP = 0;
    applyDiy(DIY); fillEditor(['', '', ''], true); timerReset(); document.body.dataset.theme = 'general';
    fillDiyForm(DIY); renderDiyShops(); renderQA(); renderDiscovery();
    if (input) input.value = '';
    log('清空本机数据', '口令确认 · 仅清空 saig30.* 本机数据');
    setDiyMsg('diyMsg', '本机数据已清空；已保留默认设置，并新增一条清空记录。', false);
    toast('本机数据已清空');
  }
  async function posterBlobFor(shop, qrUrl) {
    const cv = await renderPosterCanvas(shop, { qrUrl: qrUrl || '' });
    return await new Promise((resolve, reject) => cv.toBlob(b => b ? resolve(b) : reject(new Error('立牌生成失败')), 'image/png'));
  }
  async function makePack() {
    const btn = $('#btnDiyPack'); if (!btn || S.packing) return;
    S.packing = true; btn.disabled = true; btn.textContent = '正在打包…';
    setDiyMsg('diyPackMsg', '正在生成店铺页、立牌和清单…', false);
    const t0 = performance.now();
    try {
      let shop = S.shop;
      if (!shop) {
        const sentences = readSentences();
        if (!sentences.some(Boolean)) throw new Error('还没有店铺：先写三句话，或到「换自己的数据」里载入一条');
        shop = E.parseThree(sentences);
        if (shop.products.length > DIY.maxProducts) { showView('diy'); throw new Error('商品 ' + shop.products.length + ' 款，超过当前上限 ' + DIY.maxProducts + ' 款，请先调高上限或删减'); }
        const ad = E.adCheck(shop);
        if (!ad.ok) { log('体检拦截', shop.name + ' · ' + ad.hits.map(h => h.word).slice(0, 5).join('、')); showAdModal(ad); throw new Error('体检没过：先按弹窗提示改词，再点整包'); }
        timerStop(); shop.elapsedSec = Math.round(S.timer.elapsed || 0); shop.createdAt = Date.now();
        S.shop = shop; S.origin = 'new'; S.publish = null; S.chat = []; S.chatCount = 0;
        await ensurePublish(shop);
        USE.shops = (USE.shops || 0) + 1; saveUse(); renderDiscovery();
        log('上线', '「' + shop.name + '」' + shop.products.length + ' 款商品 · 一键整包时生成');
        renderShop(); renderChat(); drawQR();
      }
      const enc = await E.encodeShop(shop);
      const standalone = injectPackBoot(PRISTINE_HTML, enc, true);
      const cleanEntry = injectPackBoot(PRISTINE_HTML, enc, false);
      const poster = await posterBlobFor(shop, S.publish && S.publish.url ? S.publish.url : '');
      const qa = E.runSelfTest(shop);
      const prodRows = [['序号', '商品', '价格', '说明', '单位']];
      shop.products.forEach((p, i) => prodRows.push([i + 1, p.name, E.priceText(p), p.desc || '', p.unit || '']));
      const qaMd = ['# 「' + shop.name + '」智能体问答样例', '', '> 本地规则引擎，只依据摊主三句话回答。自检 ' + qa.passed + '/' + qa.total + ' 通过。', '']
        .concat(qa.items.map(it => '## ' + String(it.no).padStart(2, '0') + ' · [' + it.type + '] ' + it.q + '\n\n答：' + it.answer + '\n\n依据：' + (it.basis || '—') + '\n\n自检：' + (it.pass ? '通过' : '待改') + '\n'))
        .join('\n');
      const readme = [
        '一句话开店 · 整包使用说明',
        '==========================',
        '1. 双击「店铺页.html」：离线也能用的店铺页，直接打开智能体对话。',
        '2. 「index.html」：同一个工具的干净入口，三句话、样例、质检、DIY 都在。',
        '3. 「摊位立牌.png」：900×1260，可直接打印；二维码指向生成本包时的分享地址。',
        '4. 「商品清单.csv」「店铺数据.json」「智能体问答样例.md」：可编辑、可导入其他工具。',
        '5. 「使用记录.csv」：本机关键操作留痕，可留档可审计。',
        '',
        '本包由「' + DIY.unitName + '」的本机工具生成，数据只留本机；未上传任何服务器。',
        '店铺：' + shop.name + ' / 摊主：' + (shop.owner || '未写'),
        '提示：立牌上的二维码若要能被手机扫开，请在「店铺页」用本机 server 或已部署的链接重新生成。'
      ].join('\n');
      const files = [
        { name: '店铺页.html', data: standalone },
        { name: 'index.html', data: cleanEntry },
        { name: '摊位立牌.png', data: new Uint8Array(await poster.arrayBuffer()) },
        { name: '商品清单.csv', data: '\ufeff' + csvText(prodRows) },
        { name: '店铺数据.json', data: JSON.stringify(shop, null, 2) },
        { name: '智能体问答样例.md', data: qaMd },
        { name: '使用记录.csv', data: logsCsv() },
        { name: '使用说明.txt', data: readme }
      ];
      const zip = zipStore(files);
      downloadBlob(zip, '一句话开店-' + safeFilePart(shop.name) + '-整包.zip');
      const ms = Math.round(performance.now() - t0);
      log('一键整包', '「' + shop.name + '」 · ' + files.length + ' 个文件 · ' + Math.round(zip.size / 1024) + ' KB · ' + ms + ' ms');
      setDiyMsg('diyPackMsg', '已生成并开始下载：' + files.length + ' 个文件 · ' + Math.round(zip.size / 1024) + ' KB · ' + ms + ' ms。', false);
      toast('整包已生成并开始下载');
    } catch (e) {
      const msg = e && e.message ? e.message : '打包失败';
      setDiyMsg('diyPackMsg', '未完成：' + msg, true);
      log('整包失败', msg);
      toast('整包没生成：' + msg);
    } finally {
      S.packing = false; btn.disabled = false; btn.textContent = '一键生成并下载整包（ZIP）';
    }
  }

  // ───────────────── 第5点：今天的新发现 / 使用里程碑 / 功能地图 ─────────────────
  function loadUse() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_USE) || 'null');
      if (raw && typeof raw === 'object') USE = Object.assign({ count: 0, days: [], lastDay: '', shops: 0, tip: 0 }, raw);
    } catch (e) { /* ignore */ }
    if (!Array.isArray(USE.days)) USE.days = [];
    SAVED_TIP = Number(localStorage.getItem(LS_TIP) || 0) || 0;
  }
  function saveUse() { try { localStorage.setItem(LS_USE, JSON.stringify(USE)); } catch (e) { /* ignore */ } }
  function touchUsage() {
    const today = dayKey();
    USE.count = (Number(USE.count) || 0) + 1;
    if (USE.lastDay !== today) { if (USE.days.indexOf(today) < 0) USE.days.push(today); USE.lastDay = today; }
    saveUse();
  }
  function renderDiscovery() {
    const el = $('#discoveryText'); if (!el) return;
    const total = DISCOVERIES.length;
    const idx = ((Number(USE.count) || 1) + SAVED_TIP) % total;
    el.textContent = DISCOVERIES[idx];
    const pill = $('#usagePill');
    if (pill) pill.textContent = '已用 ' + Math.max(1, (USE.days || []).length) + ' 天 · 累计上线 ' + (Number(USE.shops) || 0) + ' 家';
  }
  function nextDiscovery() {
    SAVED_TIP = (SAVED_TIP + 1) % DISCOVERIES.length;
    try { localStorage.setItem(LS_TIP, String(SAVED_TIP)); } catch (e) { /* ignore */ }
    renderDiscovery();
    toast('换了一条新发现');
  }
  function showShortcutMap() {
    $('#modalTitle').textContent = '功能地图 · 快捷键';
    $('#modalBody').innerHTML =
      '<p>主任务 3 步内完成；下面这些键在输入框外按下就生效。</p>' +
      '<ul class="shortcut-list">' +
      '<li><kbd>?</kbd> 打开这张功能地图</li>' +
      '<li><kbd>1</kbd> 开一间店　<kbd>2</kbd> 我的店铺　<kbd>3</kbd> 样例库</li>' +
      '<li><kbd>4</kbd> 质检台　<kbd>5</kbd> 使用说明　<kbd>6</kbd> DIY 配置</li>' +
      '<li><kbd>Esc</kbd> 关闭弹窗</li></ul>' +
      '<p><b>今天的新发现</b> 每次打开轮换一条；「DIY 配置 → 一键生成并下载整包」一次拿齐店铺页、立牌、清单、问答样例与记录。</p>' +
      '<p class="muted">所有数据只在本机浏览器；换客户时在 DIY 里改品牌、导入 CSV，不用改代码。</p>';
    $('#modalMask').classList.add('open');
    log('打开功能地图', '快捷键说明');
  }
  function bindDiyEvents() {
    const form = $('#diyForm');
    if (form) form.addEventListener('input', onDiyInput);
    const color = $('#diyColorPicker'); if (color) color.addEventListener('input', onDiyInput);
    const save = $('#btnDiySave'); if (save) save.addEventListener('click', saveDiyFromForm);
    const reset = $('#btnDiyReset'); if (reset) reset.addEventListener('click', resetDiy);
    const tpl = $('#btnDiyTemplate'); if (tpl) tpl.addEventListener('click', downloadDiyTemplate);
    const file = $('#diyFile');
    if (file) file.addEventListener('change', async () => {
      const f = file.files && file.files[0]; if (!f) return;
      try { await importDiyText(await f.text(), f.name); } catch (e) { setDiyMsg('diyMsg', '导入失败：' + (e && e.message ? e.message : '读文件出错'), true); }
      file.value = '';
    });
    const loadBtn = $('#btnDiyLoadShop');
    if (loadBtn) loadBtn.addEventListener('click', () => { const s = $('#diyShopSelect'); if (s) loadDiyShop(s.value); });
    const exp = $('#btnDiyExportLog'); if (exp) exp.addEventListener('click', exportLogsCsv);
    const clr = $('#btnDiyClear'); if (clr) clr.addEventListener('click', clearAllLocalData);
    const pack = $('#btnDiyPack'); if (pack) pack.addEventListener('click', makePack);
    const next = $('#btnDiscoveryNext'); if (next) next.addEventListener('click', nextDiscovery);
    const map = $('#btnShortcutMap'); if (map) map.addEventListener('click', showShortcutMap);
    document.addEventListener('keydown', e => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') { e.preventDefault(); showShortcutMap(); return; }
      const mapKeys = { '1': 'editor', '2': 'shop', '3': 'gallery', '4': 'qa', '5': 'guide', '6': 'diy' };
      if (mapKeys[e.key]) {
        const v = mapKeys[e.key];
        if (v === 'shop' && !S.shop) { toast('还没有店铺：先在「开一间店」写三句话'); return; }
        e.preventDefault(); showView(v);
      }
    });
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
  async function renderPosterCanvas(shop, opts) {
    if (!shop) return null;
    if (typeof QR === 'undefined') throw new Error('二维码组件未加载');
    const W = 900, H = 1260;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    let [accent, soft] = THEME_HEX[shop.category] || THEME_HEX.general;
    if (DIY.primaryColor && DIY.primaryColor.toLowerCase() !== DIY_DEFAULT.primaryColor.toLowerCase()) {
      accent = DIY.primaryColor; soft = mixHex(accent, '#f7f1e3', 0.78);
    }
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
    const qurl = (opts && opts.qrUrl) || (S.publish ? S.publish.url : '') || location.href;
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
    return cv;
  }
  async function makePoster() {
    const shop = S.shop;
    if (!shop) return;
    try {
      const cv = await renderPosterCanvas(shop, {});
      cv.toBlob(blob => { if (blob) downloadBlob(blob, '摊位立牌-' + shop.name + '.png'); else toast('立牌生成失败'); }, 'image/png');
    } catch (e) { toast('立牌生成失败：' + (e && e.message ? e.message : '看看浏览器是否支持 canvas')); }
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
    loadLogs(); loadDiy(); loadDiyShops(); applyDiy(DIY); loadUse(); touchUsage();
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
    bindDiyEvents();

    // 样例选择 chips
    renderSampleChips();
    renderGallery();
    renderPreview();
    fillDiyForm(DIY); renderDiyShops(); renderDiscovery();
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
