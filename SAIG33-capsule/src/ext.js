/* Mark印 · 时间胶囊 — ext.js（T06 二次返工：R1 DIY / R2 批量导入 / R3 一键整包 / R7 发现·地图；纯本机，无外部依赖） */
(function () {
  'use strict';
  var C = window.CapsuleCore, D = window.CapsuleCard, X = window.CapsuleCrypto;
  var DIY_KEY = 'saig33.diy.v1', DISC_KEY = 'saig33.discovery.v1', IMP_KEY = 'saig33.import.last.v1';
  var INDEX_KEY = 'saig33.v1', LOG_KEY = 'saig33.log.v1';
  var THEME_IDS = ['stars', 'dawn', 'sea', 'mountain', 'field'];
  var CN = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '二十一', '二十二', '二十三', '二十四', '二十五', '二十六', '二十七', '二十八', '二十九', '三十'];

  var DEFAULTS = {
    brandName: 'Mark印 · 时间胶囊',
    brandSub: '写给十年后的自己 · MARK 印 × 数命 SPU 社区',
    sealChar: '印',
    primary: '#b1452f',
    heroTitle: '用三分钟，\n给十年后的自己\n写一封信。',
    heroLead: '不用会写。我问五句，你答五句——信里每一句都是你的原话，我只替你加上句末标点。写给谁、说什么，都由你决定。',
    footOrg: 'Mark印 · 时间胶囊 ｜ 数命 SPU 社区 · SAIG T06 赛席 · B60',
    openYears: 10,
    pin: '2026'
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function byId(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function toast(msg) {
    var w = byId('toastWrap'); if (!w) return;
    var d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; w.appendChild(d);
    setTimeout(function () { try { d.remove(); } catch (e) {} }, 3400);
  }
  function log(kind, detail) { try { if (window.SAIG33 && window.SAIG33.log) window.SAIG33.log(kind, detail); } catch (e) {} }
  function cnYears(n) { return CN[n] || String(n); }
  function rid(n) {
    var s = 'abcdefghijklmnopqrstuvwxyz0123456789', out = '', a = new Uint8Array(n);
    try { (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); }); } catch (e) { for (var k = 0; k < n; k++) a[k] = Math.floor(Math.random() * 256); }
    for (var i = 0; i < n; i++) out += s[a[i] % s.length]; return out;
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  /* ---------------- 存储 ---------------- */
  function loadIndex() { try { var a = JSON.parse(localStorage.getItem(INDEX_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveIndex(a) { localStorage.setItem(INDEX_KEY, JSON.stringify(a)); }
  function loadLogsArr() { try { var a = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }

  /* ---------------- DIY 配置 ---------------- */
  function normDiy(raw) {
    raw = raw || {}; var d = DEFAULTS, o = {};
    function txt(k, max) { var v = raw[k]; if (typeof v !== 'string') v = d[k]; v = v.replace(/\r/g, '').trim(); if (!v) v = d[k]; return v.slice(0, max); }
    o.brandName = txt('brandName', 30);
    o.brandSub = txt('brandSub', 48);
    var sc = txt('sealChar', 2); o.sealChar = sc.slice(0, 2);
    o.primary = /^#[0-9a-fA-F]{6}$/.test(String(raw.primary || '')) ? String(raw.primary).toLowerCase() : d.primary;
    var ht = (typeof raw.heroTitle === 'string' && raw.heroTitle.trim()) ? raw.heroTitle : d.heroTitle;
    o.heroTitle = ht.replace(/\r/g, '').split('\n').slice(0, 4).join('\n').slice(0, 80);
    var hl = (typeof raw.heroLead === 'string' && raw.heroLead.trim()) ? raw.heroLead : d.heroLead;
    o.heroLead = hl.replace(/\r/g, '').trim().slice(0, 120);
    o.footOrg = txt('footOrg', 60);
    var y = parseInt(raw.openYears, 10); if (!(y >= 1 && y <= 30)) y = d.openYears; o.openYears = y;
    var pin = String(raw.pin == null ? d.pin : raw.pin).trim(); if (!/^\d{4,8}$/.test(pin)) pin = d.pin; o.pin = pin;
    return o;
  }
  function loadDiy() { try { var s = JSON.parse(localStorage.getItem(DIY_KEY) || 'null'); return normDiy(s || {}); } catch (e) { return normDiy({}); } }
  function saveDiy(cfg) { try { localStorage.setItem(DIY_KEY, JSON.stringify(cfg)); } catch (e) {} }

  var cur = null;          // 当前生效配置
  var draftYears = null;   // 草稿里上一次的年限（用于触发重绘）

  function applyDiy(cfg, soft) {
    document.documentElement.style.setProperty('--brand', cfg.primary);
    var bn = $('.brand-name'); if (bn) bn.textContent = cfg.brandName;
    var bs = $('.brand-sub'); if (bs) bs.textContent = cfg.brandSub;
    var se = $('.seal'); if (se) se.textContent = cfg.sealChar;
    var kk = $('.hero-copy .kicker'); if (kk) kk.textContent = cfg.brandName;
    var ht = $('.hero-title'); if (ht) ht.innerHTML = cfg.heroTitle.split('\n').map(function (l) { return esc(l); }).join('<br>');
    var hl = $('.hero-lead'); if (hl) hl.textContent = cfg.heroLead;
    var ft = $('.site-foot .in span'); if (ft) ft.textContent = cfg.footOrg;
    $$('.paper-head span:first-child').forEach(function (el) { el.textContent = cfg.brandName; });
    try { document.title = cfg.brandName + ' — 写给' + cnYears(cfg.openYears) + '年后的自己'; } catch (e) {}
    if (C && C.FIXED) {
      C.FIXED.openYears = cfg.openYears;
      C.FIXED.salutation = '给' + cnYears(cfg.openYears) + '年后的自己：';
    }
    if (!soft) { try { if (window.SAIG33 && window.SAIG33.refresh) window.SAIG33.refresh(); } catch (e) {} }
    else if (cfg.openYears !== draftYears) {
      draftYears = cfg.openYears;
      try { if (window.SAIG33 && window.SAIG33.refresh) window.SAIG33.refresh(); } catch (e) {}
    }
  }

  function fillForm(cfg) {
    byId('diyBrandName').value = cfg.brandName;
    byId('diyBrandSub').value = cfg.brandSub;
    byId('diySealChar').value = cfg.sealChar;
    byId('diyPrimary').value = cfg.primary;
    byId('diyPrimaryVal').textContent = cfg.primary;
    byId('diyHeroTitle').value = cfg.heroTitle;
    byId('diyHeroLead').value = cfg.heroLead;
    byId('diyFootOrg').value = cfg.footOrg;
    byId('diyOpenYears').value = cfg.openYears;
    byId('diyPin').value = cfg.pin;
    draftYears = cfg.openYears;
  }
  function readForm() {
    return {
      brandName: byId('diyBrandName').value, brandSub: byId('diyBrandSub').value, sealChar: byId('diySealChar').value,
      primary: byId('diyPrimary').value, heroTitle: byId('diyHeroTitle').value, heroLead: byId('diyHeroLead').value,
      footOrg: byId('diyFootOrg').value, openYears: byId('diyOpenYears').value, pin: byId('diyPin').value
    };
  }
  function updatePreview() {
    var cfg = normDiy(readForm());
    var openDate = C.formatCnDate(C.addYears(C.todayISO(), cfg.openYears));
    var pv = byId('diyPreview'); if (!pv) return;
    pv.innerHTML = '<span class="pv-seal">' + esc(cfg.sealChar || '印') + '</span><b>' + esc(cfg.brandName) + '</b> · 主色 <code>' + esc(cfg.primary) + '</code> · 启封 <b>' + esc(openDate) + '</b>（' + cfg.openYears + ' 年后）· 管理员 PIN ' + cfg.pin.length + ' 位';
  }
  function onDraft() {
    var raw = readForm();
    byId('diyPrimaryVal').textContent = raw.primary;
    var cfg = normDiy(raw);
    applyDiy(cfg, true);
    updatePreview();
  }

  function openDiy() {
    var m = byId('diyModal'); if (!m) return;
    fillForm(loadDiy());
    byId('diyMsg').textContent = '';
    byId('diyImportErrors').innerHTML = '';
    updatePreview();
    m.hidden = false;
    document.documentElement.setAttribute('data-modal', 'diy');
    try { byId('diyBrandName').focus(); } catch (e) {}
  }
  function closeDiy() {
    var m = byId('diyModal');
    if (m) m.hidden = true;
    if (document.documentElement.getAttribute('data-modal') === 'diy') document.documentElement.removeAttribute('data-modal');
    applyDiy(loadDiy(), false);
  }
  function openMap() {
    var m = byId('mapModal'); if (!m) return;
    m.hidden = false;
    document.documentElement.setAttribute('data-modal', 'map');
  }
  function closeMap() {
    var m = byId('mapModal'); if (m) m.hidden = true;
    if (document.documentElement.getAttribute('data-modal') === 'map') document.documentElement.removeAttribute('data-modal');
  }
  function closeAny() {
    var d = byId('diyModal'), m = byId('mapModal');
    if (d && !d.hidden) closeDiy();
    if (m && !m.hidden) closeMap();
  }

  function saveDiyFromForm() {
    var raw = readForm(), msg = byId('diyMsg');
    var y = String(raw.openYears).trim();
    if (!/^\d+$/.test(y) || Number(y) < 1 || Number(y) > 30) { msg.className = 'diy-msg err'; msg.textContent = '启封年限要填 1–30 的整数。'; return; }
    if (!/^\d{4,8}$/.test(String(raw.pin).trim())) { msg.className = 'diy-msg err'; msg.textContent = '管理员 PIN 要 4–8 位数字（数字 0–9）。'; return; }
    var cfg = normDiy(raw);
    saveDiy(cfg); cur = cfg;
    applyDiy(cfg, false);
    draftYears = cfg.openYears;
    msg.className = 'diy-msg ok';
    msg.textContent = '已保存并应用：刷新页面、下次打开都保留（本机 localStorage：saig33.diy.v1）。';
    toast('DIY 已保存并应用');
    log('DIY 保存', cfg.brandName + ' · ' + cfg.openYears + ' 年');
  }
  function resetDiy() {
    try { localStorage.removeItem(DIY_KEY); } catch (e) {}
    cur = normDiy({});
    fillForm(cur);
    applyDiy(cur, false);
    draftYears = cur.openYears;
    updatePreview();
    var msg = byId('diyMsg'); msg.className = 'diy-msg ok'; msg.textContent = '已恢复默认。';
    toast('已恢复默认设置');
    log('DIY 恢复默认', '');
  }

  /* ---------------- R2 导入：样表 / 解析 / 校验 / 封存 ---------------- */
  var CSV_HEADER = 'createdAt,now,memory,question,wish,sign,theme,elapsedSec';
  function sampleCsv() {
    var rows = [CSV_HEADER];
    rows.push(['2026-12-18', '此刻，我正在整理这一年攒下的车票。', '我想记住车站门口那家热干面的味道。', '三年后的你，还敢不敢重新出发？', '慢一点也没关系，先把今天过好。', '示例·小林', 'sea', '142'].map(csvCell).join(','));
    rows.push(['2026-12-18', '此刻，我正在等一班晚点的末班车。', '我想记住女儿第一次喊我名字的那天。', '十年后的你，还愿意骑车去江边吗？', '别把身体熬坏了。', '示例·老陈', 'stars', '156'].map(csvCell).join(','));
    rows.push(['2026-12-18', '此刻，我正在学校操场上值最后一班岗。', '我想记住毕业那天全班一起喊的那句话。', '五年后的你，还和室友常联系吗？', '愿你还有一群能半夜打电话的人。', '示例·阿禾', 'mountain', '133'].map(csvCell).join(','));
    return '\uFEFF' + rows.join('\r\n') + '\r\n';
  }
  function downloadBlob(blob, name) {
    var a = document.createElement('a'); var u = URL.createObjectURL(blob); a.href = u; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 2000);
  }
  function downloadText(name, text) { downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), name); }

  function parseCsv(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var rows = [], row = [], curf = '', q = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { curf += '"'; i++; } else q = false; }
        else curf += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(curf); curf = ''; }
      else if (ch === '\r') { /* skip */ }
      else if (ch === '\n') { row.push(curf); curf = ''; if (!(row.length === 1 && row[0].trim() === '')) rows.push(row); row = []; }
      else curf += ch;
    }
    row.push(curf);
    if (!(row.length === 1 && row[0].trim() === '')) rows.push(row);
    return rows;
  }
  var COLS = ['createdAt', 'now', 'memory', 'question', 'wish', 'sign', 'theme', 'elapsedSec'];

  function validateRow(obj, label) {
    var errs = [];
    var a = {};
    ['now', 'memory', 'question', 'wish'].forEach(function (k) {
      var v = String(obj[k] == null ? '' : obj[k]).trim();
      var max = 120;
      if (v.length > max) errs.push(k + '：超过 ' + max + ' 字（现在 ' + v.length + ' 字）');
      a[k] = v;
    });
    var sg = String(obj.sign == null ? '' : obj.sign).trim();
    if (sg.length > 24) errs.push('sign：超过 24 字（现在 ' + sg.length + ' 字）');
    a.sign = sg;
    var cd = String(obj.createdAt == null ? '' : obj.createdAt).trim();
    if (cd) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cd) || !C.parseISO(cd)) errs.push('createdAt：要写成 YYYY-MM-DD（例如 2026-12-18）');
    }
    var th = String(obj.theme == null ? '' : obj.theme).trim();
    if (th && THEME_IDS.indexOf(th) < 0) errs.push('theme：只能是 ' + THEME_IDS.join(' / '));
    var el = String(obj.elapsedSec == null ? '' : obj.elapsedSec).trim();
    if (el !== '' && !(/^\d+$/.test(el) && Number(el) <= 7200)) errs.push('elapsedSec：要填 0–7200 的整数秒');
    if (!a.now && !a.memory && !a.question && !a.wish) errs.push('now/memory/question/wish：至少要有一句');
    return { ok: errs.length === 0, errs: errs, row: { answers: a, createdAt: cd || '', theme: th || 'stars', elapsedSec: el ? Number(el) : 0, label: label } };
  }

  function parseImportInput(text, fname) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var trimmed = text.trim();
    if (!trimmed) throw new Error('文件是空的。请先「下载样表 CSV」照样子填一份。');
    var isJson = /\.json$/i.test(fname || '') || trimmed.charAt(0) === '[' || trimmed.charAt(0) === '{';
    var items = [];
    if (isJson) {
      var j;
      try { j = JSON.parse(trimmed); } catch (e) { throw new Error('JSON 解析失败：' + (e && e.message ? e.message : '格式不对')); }
      var arr = Array.isArray(j) ? j : (j && Array.isArray(j.rows) ? j.rows : (j && typeof j === 'object' ? [j] : null));
      if (!arr) throw new Error('JSON 需要是数组，或 { rows: [...] }。');
      arr.forEach(function (o, i) { items.push({ label: '第 ' + (i + 1) + ' 条', obj: o || {} }); });
    } else {
      var rows = parseCsv(trimmed);
      if (rows.length < 2) throw new Error('CSV 至少要有一行表头 + 一行数据（现在只有 ' + rows.length + ' 行）。');
      var head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
      var idx = {};
      COLS.forEach(function (c) { var i = head.indexOf(c.toLowerCase()); if (i >= 0) idx[c] = i; });
      var answerCols = ['now', 'memory', 'question', 'wish'].filter(function (c) { return idx[c] !== undefined; });
      if (!answerCols.length) throw new Error('表头里找不到可识别的列：now / memory / question / wish 至少要有一列。请点「下载样表 CSV」照着填。');
      for (var r = 1; r < rows.length; r++) {
        var cells = rows[r], o = {};
        COLS.forEach(function (c) { if (idx[c] !== undefined) o[c] = cells[idx[c]] == null ? '' : String(cells[idx[c]]); });
        items.push({ label: '第 ' + (r + 1) + ' 行', obj: o });
      }
    }
    return items;
  }

  var impBusy = false;
  function setImpBusy(b) {
    impBusy = b;
    $$('#diyModal #btnDiyImport,#diyModal #btnDiyUndo,#diyModal #btnDiySample').forEach(function (x) { x.disabled = b; });
    var btn = byId('btnDiyImport'); if (btn) btn.textContent = b ? '正在导入…' : '导入并封存';
  }

  async function doImport() {
    if (impBusy) return;
    var msg = byId('diyImportMsg'), errBox = byId('diyImportErrors');
    errBox.innerHTML = '';
    function setMsg(t, cls) { msg.className = 'diy-msg ' + (cls || ''); msg.textContent = t; }
    var f = byId('diyFile').files && byId('diyFile').files[0];
    if (!f) { setMsg('先选一个 CSV 或 JSON 文件（没选文件不会动任何数据）', 'err'); return; }
    if (f.size > 1024 * 1024) { setMsg('文件超过 1 MB，请拆小一点再导入。', 'err'); return; }
    setImpBusy(true);
    try {
      var text = await f.text();
      var items = parseImportInput(text, f.name);
      if (items.length > 200) throw new Error('一次最多导入 200 行（现在 ' + items.length + ' 行），请拆成几份。');
      var good = [], errLines = [];
      items.forEach(function (it) {
        var v = validateRow(it.obj, it.label);
        if (v.ok) good.push(v.row); else errLines.push(it.label + ' · ' + v.errs.join('；'));
      });
      if (errLines.length) {
        errBox.innerHTML = errLines.slice(0, 12).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + (errLines.length > 12 ? '<li>… 还有 ' + (errLines.length - 12) + ' 条</li>' : '');
      }
      if (!good.length) { setMsg('没有一条能导入：' + errLines.length + ' 行都有问题（见下方列表，已指出第几行哪个字段）。原数据没有改动。', 'err'); return; }
      var cfg = loadDiy();
      var newRecs = [], failed = 0, i;
      for (i = 0; i < good.length; i++) {
        var g = good[i];
        try {
          setMsg('正在加密并写入 ' + (i + 1) + ' / ' + good.length + ' …');
          var capsule = C.makeCapsule(g.answers, { createdAt: g.createdAt || C.todayISO(), elapsedSec: g.elapsedSec, theme: g.theme, openYears: cfg.openYears });
          var key = X.randomKey();
          var pack = await X.encryptJSON(capsule, key);
          newRecs.push({ id: 'I' + rid(6), mode: 'local', createdAt: capsule.createdAt, pack: { v: 1, iv: pack.iv, ct: pack.ct, createdAt: capsule.createdAt }, key: key, url: '', imported: true });
        } catch (e) { failed++; }
      }
      if (!newRecs.length) { setMsg('加密写入失败（浏览器可能不支持 WebCrypto）。原数据没有改动。', 'err'); return; }
      var old = loadIndex();
      var merged = newRecs.concat(old);
      saveIndex(merged);
      try { localStorage.setItem(IMP_KEY, JSON.stringify(newRecs.map(function (r) { return r.id; }))); } catch (e) {}
      var skipped = errLines.length + failed;
      setMsg('✓ 已导入 ' + newRecs.length + ' 枚加密胶囊（' + (skipped ? '跳过 ' + skipped + ' 行，见上方' : '全部通过') + '）。去「我的胶囊」看 → 原有胶囊没有被覆盖。', 'ok');
      toast('导入成功：' + newRecs.length + ' 枚胶囊已写入本机');
      log('批量导入', '成功 ' + newRecs.length + ' 枚' + (skipped ? '，跳过 ' + skipped : ''));
      try { if (window.SAIG33 && window.SAIG33.refresh) window.SAIG33.refresh(); } catch (e) {}
      byId('diyFile').value = '';
    } catch (e) {
      setMsg('导入失败：' + (e && e.message ? e.message : e) + '（原数据没有改动，可以改好文件再试）', 'err');
    } finally {
      setImpBusy(false);
    }
  }

  function undoImport() {
    var msg = byId('diyImportMsg');
    var ids = [];
    try { ids = JSON.parse(localStorage.getItem(IMP_KEY) || '[]'); } catch (e) {}
    if (!Array.isArray(ids) || !ids.length) { msg.className = 'diy-msg err'; msg.textContent = '没有可撤销的导入（只有通过「导入并封存」写入的胶囊才能一键撤回）。'; return; }
    var idx = loadIndex();
    var kept = idx.filter(function (r) { return ids.indexOf(r.id) < 0; });
    var removed = idx.length - kept.length;
    saveIndex(kept);
    try { localStorage.removeItem(IMP_KEY); } catch (e) {}
    msg.className = 'diy-msg ok'; msg.textContent = '已撤销上次导入：移除 ' + removed + ' 枚胶囊，其余记录不动。';
    toast('已撤销上次导入');
    log('撤销导入', '移除 ' + removed + ' 枚');
    try { if (window.SAIG33 && window.SAIG33.refresh) window.SAIG33.refresh(); } catch (e) {}
  }

  /* ---------------- R3 一键整包 ZIP ---------------- */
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

  function stamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }

  function logsCsv() {
    var logs = loadLogsArr();
    var out = ['时间,动作,说明'];
    logs.forEach(function (e) {
      var d = new Date(e.t);
      var ts = isNaN(d.getTime()) ? String(e.t || '') : (d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()));
      out.push([ts, e.kind || '', e.detail || ''].map(csvCell).join(','));
    });
    return '\uFEFF' + out.join('\r\n') + '\r\n';
  }

  async function listCsv() {
    var idx = loadIndex();
    var out = ['id,封存日,启封日,主题,落款,用时秒,正文句数,状态'];
    for (var i = 0; i < idx.length; i++) {
      var r = idx[i];
      try {
        var c = await X.decryptJSON(r.pack, r.key);
        out.push([r.id, c.createdAt || '', c.openDate || '', C.themeById(c.theme).name, c.sign || '', c.elapsedSec || 0, (c.letter && c.letter.lines ? c.letter.lines.length : 0), r.imported ? '导入' : (r.mode === 'share' ? '加密链接' : '仅本机')].map(csvCell).join(','));
      } catch (e) {
        out.push([r.id, '', '', '', '', '', '', '无法解密'].map(csvCell).join(','));
      }
    }
    return '\uFEFF' + out.join('\r\n') + '\r\n';
  }

  async function cardPngBytes() {
    var data = null;
    var idx = loadIndex();
    if (idx.length) {
      try {
        var c = await X.decryptJSON(idx[0].pack, idx[0].key);
        data = { theme: c.theme, quote: c.quote, sign: c.sign, createdAt: c.createdAt, openDate: c.openDate, sample: !!c.sample };
      } catch (e) {}
    }
    if (!data) {
      var sc = C.sampleCapsule('acheng');
      data = { theme: sc.theme, quote: sc.quote, sign: sc.sign, createdAt: sc.createdAt, openDate: sc.openDate, sample: true };
    }
    var cv = document.createElement('canvas');
    D.drawCard(cv, data, { scale: 2 });
    var blob = await new Promise(function (res) { cv.toBlob(res, 'image/png'); });
    var buf = await blob.arrayBuffer();
    return new Uint8Array(buf);
  }

  function readmeTxt(cfg, n, skipped) {
    var L = [];
    L.push(cfg.brandName + ' · 时间胶囊 企业活动包');
    L.push('=====================================');
    L.push('生成时间：' + new Date().toLocaleString('zh-CN'));
    L.push('单位 / 品牌：' + cfg.brandName);
    L.push('品牌副标题：' + cfg.brandSub);
    L.push('启封年限：' + cfg.openYears + ' 年（给' + cnYears(cfg.openYears) + '年后的自己），DIY 里可改 1–30');
    L.push('本机胶囊：' + n + ' 枚' + (skipped ? '（另有 ' + skipped + ' 条记录无法解密，已标注）' : ''));
    L.push('');
    L.push('本包 6 个文件');
    L.push('  1. 活动配置.json —— 品牌 / 文案 / 年限 / 5 个问题，交给 IT 可复现');
    L.push('  2. 导入样表.csv —— 给参与者或员工填写（列名固定，别改表头）');
    L.push('  3. 胶囊名单.csv —— 本机现有的胶囊（不含正文、不含密钥）');
    L.push('  4. 使用记录.csv —— 只有动作与时间，没有信件内容');
    L.push('  5. 活动说明.txt —— 本文件');
    L.push('  6. 品牌卡片.png —— 1800×2520 卡片，可直接印或发群');
    L.push('');
    L.push('怎么用');
    L.push('  1) 解压，用浏览器打开 index.html（单文件，离线可用，手机也能开）。');
    L.push('  2) 右上角「⚙ DIY 设置」改单位名 / 印章字 / 主色 / 首页文案 / 启封年限 → 保存并应用；刷新后仍保留。');
    L.push('  3) 要一次办多人活动：下载样表 → 按列填好 →「导入并封存」；每人一行，立刻变成一枚 AES-GCM 加密的本机胶囊。');
    L.push('  4) 出错的行会被点名（第几行、哪个字段），原数据不受影响；「撤销上次导入」可一键回滚。');
    L.push('  5) 隐私：胶囊只存这台设备的浏览器（localStorage，AES-GCM，密钥也在本机）；使用记录只记「动作 + 时间」，不记内容。');
    L.push('');
    L.push('5 个问题（信里只由本人原话组成）');
    C.STEPS.forEach(function (s) { L.push('  ' + s.n + ' [' + s.tag + '] ' + s.q + '（最多 ' + s.max + ' 字' + (s.optional ? '，可留空' : '') + '）'); });
    return L.join('\r\n') + '\r\n';
  }

  function configJson(cfg) {
    return JSON.stringify({
      brandName: cfg.brandName, brandSub: cfg.brandSub, sealChar: cfg.sealChar, primary: cfg.primary,
      heroTitle: cfg.heroTitle, heroLead: cfg.heroLead, footOrg: cfg.footOrg, openYears: cfg.openYears,
      questions: C.STEPS.map(function (s) { return { id: s.id, n: s.n, tag: s.tag, q: s.q, max: s.max, optional: !!s.optional }; }),
      themes: C.THEMES.map(function (t) { return { id: t.id, name: t.name, note: t.note }; }),
      generatedAt: new Date().toISOString()
    }, null, 2);
  }

  var ocBusy = false;
  function setOcBusy(b) {
    ocBusy = b;
    $$('[data-oc]').forEach(function (x) { x.disabled = b; if (b) x.setAttribute('aria-busy', 'true'); else x.removeAttribute('aria-busy'); });
  }

  async function oneClick() {
    if (ocBusy) return;
    var msgEl = byId('oneClickMsg');
    var t0 = Date.now();
    setOcBusy(true);
    function prog(i, name) { if (msgEl) msgEl.textContent = '打包中 ' + i + '/6 · ' + name; try { toast('打包中 ' + i + '/6 · ' + name); } catch (e) {} }
    try {
      var cfg = loadDiy();
      var files = [];
      prog(1, '活动配置.json'); files.push({ name: '活动配置.json', data: '\uFEFF' + configJson(cfg) });
      prog(2, '导入样表.csv'); files.push({ name: '导入样表.csv', data: sampleCsv() });
      prog(3, '胶囊名单.csv'); var lc = await listCsv(); files.push({ name: '胶囊名单.csv', data: lc });
      var n = Math.max(0, lc.split('\r\n').length - 3);
      prog(4, '使用记录.csv'); files.push({ name: '使用记录.csv', data: logsCsv() });
      prog(5, '活动说明.txt'); files.push({ name: '活动说明.txt', data: readmeTxt(cfg, n, 0) });
      prog(6, '品牌卡片.png'); var png = await cardPngBytes(); files.push({ name: '品牌卡片.png', data: png });
      var blob = makeZipBlob(files);
      var name = 'SAIG33-企业活动整包-' + stamp() + '.zip';
      downloadBlob(blob, name);
      var kb = Math.max(1, Math.round(blob.size / 1024));
      var ms = Date.now() - t0;
      if (msgEl) msgEl.textContent = '✓ 已生成 ' + name + '（6 个文件，' + kb + ' KB，' + ms + ' ms）';
      window.__lastBlob = blob;
      toast('整包已生成：6 个文件（' + kb + ' KB）');
      log('一键整包', '6 个文件 · ' + kb + ' KB');
      try { window.__ocResult = { files: files.map(function (f) { return f.name; }), size: blob.size, ms: ms }; } catch (e) {}
    } catch (e) {
      if (msgEl) msgEl.textContent = '生成失败：' + (e && e.message ? e.message : e) + '（按钮已恢复，可再点一次重试）';
      toast('生成失败，可再点一次重试');
    } finally {
      setOcBusy(false);
    }
  }

  /* ---------------- R7 今天的新发现 / 功能地图 / 快捷键 ---------------- */
  var TIPS = [
    '按 <kbd>?</kbd> 打开功能地图：<kbd>1</kbd>–<kbd>5</kbd> 直接切页，<kbd>D</kbd> 开 DIY，<kbd>T</kbd> 切换二次元动效。',
    '点「⚡ 一键活动整包」，配置 / 样表 / 名单 / 记录 / 说明 / 卡片 6 个文件打成 ZIP 一次带走。',
    '换数据不用重写：DIY 设置 →「下载样表 CSV」→ 填好 →「导入并封存」，每行自动变成一枚加密胶囊；错行会被点名第几行哪个字段。',
    '把「启封年限」从 10 改成 3：称呼、启封日期、卡片、示例一起变成「三年后」——学校一年一约、工会三年一届都能用。',
    '右下角小印（纸鹤）点一下换一句台词；按 <kbd>T</kbd> 或点「简洁模式」一键关掉动效。',
    '写信时按 <kbd>Ctrl/⌘ + Enter</kbd> 直接进下一句；回车也行。',
    '使用记录只记动作与时间、不记内容；「使用说明」页可导出 CSV 给行政留档。'
  ];
  var discIdx = 0;
  function renderTip() {
    var t = byId('dvText'), no = byId('dvNo');
    if (t) t.innerHTML = TIPS[discIdx];
    if (no) no.textContent = (discIdx + 1) + ' / ' + TIPS.length;
  }
  function initDiscovery() {
    var prev = parseInt(localStorage.getItem(DISC_KEY) || '-1', 10);
    if (isNaN(prev)) prev = -1;
    discIdx = (prev + 1) % TIPS.length;   // 每次打开轮换下一条，localStorage 记住第几条
    try { localStorage.setItem(DISC_KEY, String(discIdx)); } catch (e) {}
    renderTip();
  }
  function nextTip() {
    discIdx = (discIdx + 1) % TIPS.length;
    try { localStorage.setItem(DISC_KEY, String(discIdx)); } catch (e) {}
    renderTip();
  }

  var MAP_ITEMS = [
    ['1 / 2 / 3 / 4 / 5', '切换页面：首页 / 写信 / 我的胶囊 / 示例 / 使用说明'],
    ['?', '打开 / 关闭这张功能地图'],
    ['D', '打开 DIY 设置（品牌 / 主色 / 文案 / 启封年限 / 管理员 PIN）'],
    ['T', '二次元动效 ↔ 简洁模式（右下角小纸鹤旁）'],
    ['Ctrl/⌘ + Enter', '在写信输入框里直接进入下一句（回车同效）'],
    ['Esc', '关闭弹窗 / 功能地图'],
    ['⚡ 一键活动整包', '首页按钮：6 个文件打成 ZIP 一次下载（进度、防连点、可重试）'],
    ['导入并封存', 'DIY 面板：CSV / JSON 批量导入 → 每行一枚 AES-GCM 加密胶囊，可一键撤销'],
    ['导出使用记录 CSV', '使用说明页底部：只含动作与时间，不含内容，可交行政留档']
  ];
  function renderMap() {
    var box = byId('mapList'); if (!box) return;
    box.innerHTML = MAP_ITEMS.map(function (it) {
      return '<li><span class="ml-k"><kbd>' + esc(it[0]) + '</kbd></span><span class="ml-t">' + esc(it[1]) + '</span></li>';
    }).join('');
  }

  /* ---------------- 管理员：清空（PIN + 二次确认） ---------------- */
  var clearArmed = false, clearTimer = null;
  function clearAllClick() {
    var msg = byId('clearMsg');
    if (!clearArmed) {
      clearArmed = true;
      msg.textContent = '再点一次确认清空（4 秒内有效）';
      clearTimer = setTimeout(function () { clearArmed = false; if (msg) msg.textContent = ''; }, 4000);
      return;
    }
    clearArmed = false; clearTimeout(clearTimer);
    var pin = String((byId('diyPinCheck') || {}).value || '').trim();
    var cfg = loadDiy();
    if (pin !== cfg.pin) { msg.textContent = 'PIN 不对，清空没有执行（默认 PIN 2026，可在 DIY 里改）。'; return; }
    try {
      localStorage.removeItem(INDEX_KEY); localStorage.removeItem(LOG_KEY);
      localStorage.removeItem(DIY_KEY); localStorage.removeItem(IMP_KEY); localStorage.removeItem(DISC_KEY);
    } catch (e) {}
    msg.textContent = '本机数据已清空，页面即将重载…';
    toast('已清空：胶囊索引 / 使用记录 / DIY 配置');
    setTimeout(function () { location.reload(); }, 800);
  }

  /* ---------------- 绑定 ---------------- */
  function bind() {
    byId('btnDiy').addEventListener('click', openDiy);
    byId('btnMap').addEventListener('click', openMap);
    byId('diyClose').addEventListener('click', closeDiy);
    byId('btnDiyClose2').addEventListener('click', closeDiy);
    byId('mapClose').addEventListener('click', closeMap);
    var g1 = byId('btnDiyFromGuide'), g2 = byId('btnMapFromGuide');
    if (g1) g1.addEventListener('click', openDiy);
    if (g2) g2.addEventListener('click', openMap);

    ['diyBrandName', 'diyBrandSub', 'diySealChar', 'diyPrimary', 'diyHeroTitle', 'diyHeroLead', 'diyFootOrg', 'diyOpenYears', 'diyPin'].forEach(function (id) {
      var el = byId(id); if (el) el.addEventListener('input', onDraft);
    });
    byId('diyPrimaryReset').addEventListener('click', function () { byId('diyPrimary').value = DEFAULTS.primary; onDraft(); });
    byId('btnDiySave').addEventListener('click', saveDiyFromForm);
    byId('btnDiyReset').addEventListener('click', resetDiy);

    byId('btnDiySample').addEventListener('click', function () {
      downloadText('SAIG33-导入样表.csv', sampleCsv());
      toast('样表已下载：SAIG33-导入样表.csv（3 行虚构示例，照着填）');
      log('下载样表', 'CSV');
    });
    byId('btnDiyImport').addEventListener('click', doImport);
    byId('btnDiyUndo').addEventListener('click', undoImport);

    $$('[data-oc]').forEach(function (b) { b.addEventListener('click', oneClick); });
    byId('btnClearAll').addEventListener('click', clearAllClick);
    byId('btnExportLogs').addEventListener('click', function () {
      downloadText('SAIG33-使用记录-' + stamp() + '.csv', logsCsv());
      toast('使用记录已导出 CSV（只含动作与时间）');
      log('导出记录', 'CSV');
    });
    byId('dvNext').addEventListener('click', nextTip);

    // 点遮罩关闭弹窗
    ['diyModal', 'mapModal'].forEach(function (id) {
      var ov = byId(id); if (!ov) return;
      ov.addEventListener('click', function (ev) { if (ev.target === ov) { if (id === 'diyModal') closeDiy(); else closeMap(); } });
    });

    document.addEventListener('keydown', function (ev) {
      var t = ev.target || {};
      var tag = String(t.tagName || '').toUpperCase();
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
      if (ev.key === 'Escape') { closeAny(); return; }
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
        var ci = byId('chatInput');
        if (ci && (document.activeElement === ci || ev.target === ci)) { ev.preventDefault(); var nx = byId('chatNext'); if (nx) nx.click(); }
        return;
      }
      if (typing) return;
      if (ev.key === '?') { ev.preventDefault(); var mm = byId('mapModal'); if (mm && !mm.hidden) closeMap(); else openMap(); return; }
      if (ev.key === 'd' || ev.key === 'D') { ev.preventDefault(); var dm = byId('diyModal'); if (dm && !dm.hidden) closeDiy(); else openDiy(); return; }
      if ('12345'.indexOf(ev.key) >= 0) {
        var go = ['home', 'chat', 'list', 'samples', 'guide'][Number(ev.key) - 1];
        var nb = document.querySelector('#nav button[data-go="' + go + '"]');
        if (nb) nb.click();
      }
    });
  }

  function init() {
    cur = loadDiy();
    draftYears = cur.openYears;
    fillForm(cur);
    updatePreview();
    applyDiy(cur, false);        // 把已保存的 DIY 应用（含 FIXED.openYears / 称呼 / 颜色）
    renderMap();
    initDiscovery();
    bind();
  }

  /* 暴露给自动化测试与说明页 */
  window.SAIG33_EXT = {
    version: '1.0.0',
    defaults: DEFAULTS,
    tips: TIPS,
    loadDiy: loadDiy,
    openDiy: openDiy,
    closeDiy: closeDiy,
    openMap: openMap,
    oneClick: oneClick,
    sampleCsv: sampleCsv,
    doImport: doImport,
    state: function () { return { diy: loadDiy(), discIdx: discIdx, ocBusy: ocBusy, impBusy: impBusy, oc: window.__ocResult || null }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
