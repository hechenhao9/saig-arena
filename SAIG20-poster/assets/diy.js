/* #20 DIY · 一键 · 五亮点 · 二次元元素（原创吉祥物「籽仔」）—— 纯本地，无外部依赖 */
(function () {
  'use strict';
  var DKEY = 'txj20.diy.v1', LKEY = 'txj20.log.v1', DGDKEY = 'txj20.dg.idx', AKEY = 'txj20.acg.off';
  var DEFAULTS = {
    brand: '陶仙居鱼籽炸酱面', dish: '鱼籽炸酱面', tagline: '鱼籽 拌进炸酱里',
    color: '#c2452a', p1: 18, p2: 2, p3: 3, pin: '8888', menu: null
  };
  var BASE_MENU = [
    ['招牌面', '鱼籽炸酱面', 18], ['招牌面', '老式炸酱面', 14],
    ['家常面', '热干面', 10], ['家常面', '红烧牛肉面', 22], ['家常面', '番茄鸡蛋面', 13], ['家常面', '清汤面', 8],
    ['小吃', '卤蛋', 2], ['小吃', '现炸面窝', 3], ['小吃', '凉拌黄瓜', 6], ['小吃', '三鲜豆皮', 7],
    ['饮品', '酸梅汤', 5], ['饮品', '豆浆', 3], ['饮品', '米酒', 4]
  ];
  /* 与 tests/check_outputs.py 同一张 14 词红线表 */
  var BAD = ['最正宗', '第一', '顶级', '唯一', '100%', '根治', '疗效', '包治', '祖传', '秘制', '好评如潮', '史上', '全网', '国家级'];
  var ACG_LINES = [
    '改改店名、换换主色，右边立刻变成你家的海报～',
    '十八加二加三等于二十三——算术我替你盯着，不会算错！',
    '想上自己的菜？点「选择 CSV」，表头写 分类,菜品,价格 就行。',
    '涨了价别怕漏改：先点「一键合规自检」，我帮你逐项过一遍。',
    '点我换一句；右上角「简洁模式」一按，我就安静退到旁边。'
  ];
  var STICKERS = ['出锅啦！', '鱼籽多多', '午饭 ¥23 安排', '热乎的', '今天也开张'];
  var DISCOVER = [
    { t: '门店改价后不用手算：在下面 DIY 面板改「招牌价 / 卤蛋价 / 豆浆价」，午饭算式自动重算。', go: 'diy' },
    { t: '点「一键生成我的海报 PNG」，1080×1350 的成品图直接下载，底部自带「AI 生成」标识。', go: 'gen' },
    { t: '菜单换成自家的：下载样表 → 改三列（分类,菜品,价格）→ 选择 CSV 导入；写错行号、字段名都会点出来。', go: 'csv' },
    { t: '一键合规自检：14 个广告法极限词 + 价格区间 + 算式一致性，一次扫完。', go: 'check' },
    { t: '按 ? 看全部快捷键：g 生成、d 改店名、i 导入、c 自检、n 换新发现。', go: 'help' },
    { t: '右下角的「籽仔」点一下会换台词；嫌吵就开「简洁模式」，它不会挡正经活。', go: 'acg' },
    { t: '你的改动只存在这台电脑（localStorage），一键清空要先过管理员口令（默认 8888）。', go: 'diy' },
    { t: '改坏了就点「恢复默认」，回到 陶仙居 原始示例，一秒回滚。', go: 'diy' }
  ];
  var state = null, logArr = [], lastGen = null, lastCsvErrors = null, checkingBusy = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nowHHMM() { var d = new Date(); function p(n) { return (n < 10 ? '0' : '') + n; } return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }

  function loadState() {
    var o = {};
    try { o = JSON.parse(lsGet(DKEY, 'null')) || {}; } catch (e) { o = {}; }
    var s = {};
    Object.keys(DEFAULTS).forEach(function (k) { s[k] = (o[k] !== undefined && o[k] !== null) ? o[k] : DEFAULTS[k]; });
    if (!Array.isArray(s.menu) || !s.menu.length) s.menu = null;
    return s;
  }
  function saveState() { lsSet(DKEY, JSON.stringify(state)); }

  function log(act) {
    logArr.push({ t: new Date().toISOString(), a: act });
    if (logArr.length > 200) logArr = logArr.slice(-200);
    lsSet(LKEY, JSON.stringify(logArr));
    renderLog(); renderAcg();
  }
  function loadLog() { try { logArr = JSON.parse(lsGet(LKEY, '[]')) || []; } catch (e) { logArr = []; } }

  /* ---------- 表单 ↔ 预览 ---------- */
  function fillForm(o) {
    $('diy-brand').value = o.brand; $('diy-dish').value = o.dish; $('diy-tagline').value = o.tagline;
    $('diy-color').value = o.color; $('diy-color-hex').textContent = o.color;
    $('diy-p1').value = o.p1; $('diy-p2').value = o.p2; $('diy-p3').value = o.p3;
    $('diy-pin').value = ''; /* 口令不预填：恢复默认/清空/改口令都要亲手输入 */
  }
  function readForm() {
    function num(id) { var v = $(id).value.trim(); return v === '' ? NaN : Number(v); }
    return {
      brand: $('diy-brand').value.trim(), dish: $('diy-dish').value.trim(), tagline: $('diy-tagline').value.trim(),
      color: ($('diy-color').value || '').trim(), p1: num('diy-p1'), p2: num('diy-p2'), p3: num('diy-p3'),
      pin: $('diy-pin').value.trim() || (state ? state.pin : DEFAULTS.pin), menu: state ? state.menu : null
    };
  }
  function validate(o) {
    var errs = [];
    if (!o.brand) errs.push('店名不能为空'); else if (o.brand.length > 20) errs.push('店名最多 20 字');
    if (!o.dish) errs.push('招牌菜名不能为空'); else if (o.dish.length > 10) errs.push('招牌菜名最多 10 字');
    if (!o.tagline) errs.push('主标语不能为空'); else if (o.tagline.length > 16) errs.push('主标语最多 16 字');
    if (!/^#[0-9a-fA-F]{6}$/.test(o.color)) errs.push('主色要是 #RRGGBB 形式');
    [['p1', '招牌价', 1], ['p2', '卤蛋价', 0], ['p3', '豆浆价', 0]].forEach(function (x) {
      var v = o[x[0]];
      if (!isFinite(v)) errs.push(x[1] + '要填数字');
      else if (Math.floor(v) !== v) errs.push(x[1] + '要填整数');
      else if (v < x[2] || v > 200) errs.push(x[1] + '要在 ' + x[2] + '–200 之间');
    });
    if (/^\d{4,8}$/.test(o.pin) === false) errs.push('管理员口令要 4–8 位数字');
    return errs;
  }
  function paint(o) {
    $('pv-brand').textContent = o.brand; $('pv-dish').textContent = o.dish; $('pv-tagline').textContent = o.tagline;
    var sum = (isFinite(o.p1) ? o.p1 : 0) + (isFinite(o.p2) ? o.p2 : 0) + (isFinite(o.p3) ? o.p3 : 0);
    $('pv-price').textContent = '¥' + (isFinite(o.p1) ? o.p1 : '?') + ' / 碗';
    $('pv-eq').textContent = '午饭搭配：' + o.dish + ' ¥' + o.p1 + ' + 卤蛋 ¥' + o.p2 + ' + 豆浆 ¥' + o.p3 + ' = ¥' + sum;
    $('pv-foot').textContent = 'AI 生成 · 示例数据 · 改自「' + o.brand + '」DIY 预览';
    document.documentElement.style.setProperty('--diy', o.color);
    $('diy-color-hex').textContent = o.color;
  }
  function msg(el, text, cls) { var m = $(el); m.textContent = text; m.className = 'diy-msg' + (cls ? ' ' + cls : ''); }

  function renderMenu() {
    var rows = state.menu || BASE_MENU, src = state.menu ? '我的导入菜单（' + rows.length + ' 条）' : '原演示菜单（13 条 · 与 #17 点单同价）';
    var h = '<table class="mini"><tr><th>分类</th><th>菜品</th><th>价格</th></tr>';
    rows.forEach(function (r) { h += '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>¥' + esc(r[2]) + '</td></tr>'; });
    h += '</table><p class="diy-hint" style="margin-top:6px" id="csv-src">当前预览数据：' + esc(src) + '</p>';
    $('csv-table-wrap').innerHTML = h;
  }

  /* ---------- 一键：生成我的海报 PNG ---------- */
  function genPoster() {
    var o; try { o = readForm(); } catch (e) { msg('diy-msg', '表单读取出错：' + e.message, 'warn'); return; }
    var errs = validate(o);
    if (errs.length) { msg('diy-msg', '先改这几处：' + errs.join('；'), 'warn'); return; }
    var btn = $('diy-gen');
    if (btn.disabled) return;
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    var t0 = (window.performance || Date).now();
    msg('diy-msg', '正在生成… 先算价、再等字体就绪、再画 1080×1350 画布', '');
    var done = function () {
      try {
        var W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var c = cv.getContext('2d');
        c.fillStyle = '#fdf8ee'; c.fillRect(0, 0, W, H);
        c.fillStyle = o.color; c.fillRect(0, 0, W, 470);
        c.fillStyle = '#fff7e6'; c.textBaseline = 'alphabetic';
        c.font = '900 ' + (o.brand.length > 12 ? 52 : 68) + 'px "TXJ Serif", "Noto Serif SC", serif';
        c.fillText(o.brand, 72, 140);
        c.fillStyle = '#fff';
        c.font = '900 ' + (o.dish.length > 6 ? 96 : 124) + 'px "TXJ Serif", "Noto Serif SC", serif';
        c.fillText(o.dish, 72, 300);
        c.font = '44px "TXJ Sans", "Noto Sans SC", sans-serif';
        c.fillStyle = '#ffe9d2'; c.fillText(o.tagline, 72, 388);
        c.fillStyle = o.color; c.font = '900 172px "TXJ Serif", "Noto Serif SC", serif';
        c.fillText('¥' + o.p1 + ' / 碗', 72, 640);
        var sum = o.p1 + o.p2 + o.p3;
        c.fillStyle = '#2b1a10'; c.font = '700 42px "TXJ Sans", "Noto Sans SC", sans-serif';
        c.fillText('午饭搭配 = ' + o.dish + ' ¥' + o.p1 + ' + 卤蛋 ¥' + o.p2 + ' + 豆浆 ¥' + o.p3 + ' = ¥' + sum, 72, 716);
        /* 菜单（最多画 10 行，两列） */
        var rows = (state.menu || BASE_MENU).slice(0, 10);
        c.font = '34px "TXJ Sans", "Noto Sans SC", sans-serif'; c.fillStyle = '#2b1a10';
        rows.forEach(function (r, i) {
          var col = i % 2, row = Math.floor(i / 2), x = 72 + col * 490, y = 800 + row * 58;
          c.fillStyle = '#8a7357'; c.fillText(r[0], x, y);
          c.fillStyle = '#2b1a10'; c.fillText(r[1], x + 84, y);
          c.fillStyle = o.color; c.fillText('¥' + r[2], x + 330, y);
        });
        c.strokeStyle = '#d8c3a0'; c.beginPath(); c.moveTo(72, 1210); c.lineTo(1008, 1210); c.stroke();
        c.fillStyle = '#5c4532'; c.font = '28px "TXJ Sans", "Noto Sans SC", sans-serif';
        c.fillText('AI 生成 · 示例数据（价格与营业时间请按门店实际替换）', 72, 1258);
        c.fillText('地址 / 电话：【待店主填写】', 72, 1300);
        /* 籽仔 mini 头像 */
        c.fillStyle = '#f7c04a'; c.beginPath(); c.arc(980, 120, 34, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#a9691a'; c.lineWidth = 4; c.stroke();
        c.fillStyle = '#2b1a10'; c.beginPath(); c.arc(968, 116, 5, 0, Math.PI * 2); c.arc(992, 116, 5, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(980, 130, 11, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
        var name = '我的海报-' + o.brand.replace(/[\\/:*?"<>|\s]+/g, '') + '.png';
        var ms = Math.round((window.performance || Date).now() - t0);
        var finish = function (blob) {
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
          lastGen = { ms: ms, w: W, h: H, name: name, bytes: blob.size };
          window.__lastGen = lastGen;
          log('一键生成海报 PNG（' + ms + ' ms）');
          btn.disabled = false; btn.removeAttribute('aria-busy');
          msg('diy-msg', '已生成并下载：' + name + '（1080×1350，' + ms + ' ms）', 'ok');
        };
        if (cv.toBlob) cv.toBlob(finish, 'image/png'); else finish(dataURLtoBlob(cv.toDataURL('image/png')));
      } catch (e) {
        btn.disabled = false; msg('diy-msg', '生成出错：' + e.message + '（再点一次重试）', 'warn');
      }
    };
    function dataURLtoBlob(d) { var b = atob(d.split(',')[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type: 'image/png' }); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(done, 30); }); else setTimeout(done, 30);
  }

  /* ---------- R2 CSV 导入 ---------- */
  function parseCSV(text) {
    var errs = [], rows = [];
    text = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var lines = text.split('\n').filter(function (l) { return l.trim() !== ''; });
    if (!lines.length) return { errs: ['文件是空的：至少要有表头 分类,菜品,价格 和 1 行数据'], rows: [] };
    var head = lines[0].split(',').map(function (s) { return s.trim(); });
    function idx(names) { for (var i = 0; i < head.length; i++) if (names.indexOf(head[i]) >= 0) return i; return -1; }
    var iC = idx(['分类', '类别']), iN = idx(['菜品', '菜名', '名称']), iP = idx(['价格', '单价', '价格元']);
    var miss = []; if (iC < 0) miss.push('分类'); if (iN < 0) miss.push('菜品'); if (iP < 0) miss.push('价格');
    if (miss.length) return { errs: ['表头缺少列：' + miss.join('、') + '（需要 分类,菜品,价格 三列；你的表头是：' + head.join(' / ') + '）'], rows: [] };
    if (lines.length > 101) errs.push('行数太多了：最多 100 行数据（现在是 ' + (lines.length - 1) + ' 行）');
    for (var i = 1; i < lines.length && i <= 100; i++) {
      var c = lines[i].split(',').map(function (s) { return s.trim(); });
      var ln = i + 1;
      if (c.length < 3) { errs.push('第 ' + ln + ' 行：只有 ' + c.length + ' 列，要 3 列（分类,菜品,价格）'); continue; }
      var cat = c[iC], nm = c[iN], ps = c[iP];
      if (!nm) errs.push('第 ' + ln + ' 行：菜品（字段「菜品」）为空');
      if (!/^\d+(\.\d+)?$/.test(ps)) { errs.push('第 ' + ln + ' 行：字段「价格」是「' + ps + '」，不是数字'); continue; }
      var pv = Number(ps);
      if (pv < 0 || pv > 200) { errs.push('第 ' + ln + ' 行：字段「价格」= ' + pv + '，超出 0–200'); continue; }
      if (!cat) errs.push('第 ' + ln + ' 行：分类（字段「分类」）为空');
      if (errs.length) continue;
      rows.push([cat, nm, pv]);
    }
    if (!errs.length && !rows.length) errs.push('只有表头，没有数据行');
    return { errs: errs, rows: rows };
  }
  function sampleCSV() {
    return '\uFEFF分类,菜品,价格\n' + BASE_MENU.map(function (r) { return r.join(','); }).join('\n') + '\n';
  }
  function download(filename, text, mime) {
    var blob = new Blob([text], { type: (mime || 'text/csv') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }
  function onCSV(file) {
    if (!file) return;
    if (file.size > 200 * 1024) { msg('csv-msg', '文件太大（' + Math.round(file.size / 1024) + ' KB）：CSV 样表只有几百字节，请确认没选错文件', 'warn'); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var res = parseCSV(fr.result);
      lastCsvErrors = res.errs;
      window.__lastCsv = { errs: res.errs, rows: res.rows.length, file: file.name };
      if (res.errs.length) {
        msg('csv-msg', '没导入，原数据没动。发现 ' + res.errs.length + ' 处问题：' + res.errs.slice(0, 5).join('；') + (res.errs.length > 5 ? ' …' : ''), 'warn');
        return;
      }
      state.menu = res.rows; saveState(); renderMenu();
      log('导入 CSV（' + file.name + '，' + res.rows.length + ' 条）');
      msg('csv-msg', '已导入 ' + res.rows.length + ' 条（文件 ' + file.name + '）。原演示菜单仍在，可点「恢复默认菜单」回滚。', 'ok');
    };
    fr.onerror = function () { msg('csv-msg', '读文件失败，请再试一次（选中文件后点「选择 CSV」重试）', 'warn'); };
    fr.readAsText(file, 'utf-8');
  }

  /* ---------- 合规自检 ---------- */
  function runCheck() {
    if (checkingBusy) return;
    checkingBusy = true;
    var o; try { o = readForm(); } catch (e) { o = state; }
    var items = [], errs = validate(o);
    items.push({ ok: !errs.length, t: errs.length ? '表单校验：' + errs.join('；') : '表单校验：店名/菜名/标语/主色/价格 全部在范围内' });
    var rows = state.menu || BASE_MENU, texts = [o.brand, o.dish, o.tagline].concat(rows.map(function (r) { return r[1]; }));
    var hits = [];
    texts.forEach(function (t) { BAD.forEach(function (w) { if (String(t).indexOf(w) >= 0) hits.push(w + '（' + t + '）'); }); });
    items.push({ ok: !hits.length, t: hits.length ? '广告法极限词：命中 ' + hits.join('、') : '广告法极限词：' + BAD.length + ' 词表 · 0 命中（店名、菜名、标语、' + rows.length + ' 道菜名）' });
    var sum = o.p1 + o.p2 + o.p3;
    items.push({ ok: isFinite(sum) && o.p1 >= 1 && o.p2 >= 0 && o.p3 >= 0 && sum <= 400, t: '午饭算式：' + o.dish + ' ¥' + o.p1 + ' + 卤蛋 ¥' + o.p2 + ' + 豆浆 ¥' + o.p3 + ' = ¥' + sum });
    items.push({ ok: $('pv-foot').textContent.indexOf('AI 生成') >= 0, t: 'AI 生成标识：预览卡与生成海报底部都有「AI 生成」' });
    items.push({ ok: true, t: '数据来源：只来自本机输入（localStorage），无外链、无上传' });
    $('check-list').innerHTML = items.map(function (x) { return '<li class="' + (x.ok ? 'ok' : 'bad') + '"><span class="ic">' + (x.ok ? '✓' : '✗') + '</span><span>' + esc(x.t) + '</span></li>'; }).join('');
    $('check-list').hidden = false;
    log('合规自检（' + items.filter(function (x) { return x.ok; }).length + '/' + items.length + ' 通过）');
    msg('diy-msg', '合规自检完成：' + items.filter(function (x) { return x.ok; }).length + '/' + items.length + ' 通过', items.every(function (x) { return x.ok; }) ? 'ok' : 'warn');
    checkingBusy = false;
  }

  /* ---------- 使用记录 ---------- */
  function renderLog() {
    var box = $('log-box'); if (!box) return;
    box.innerHTML = logArr.slice(-30).reverse().map(function (e) {
      var d = new Date(e.t); function p(n) { return (n < 10 ? '0' : '') + n; }
      return '<div>' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + ' · ' + esc(e.a) + '</div>';
    }).join('');
  }
  function exportLog() {
    var csv = '\uFEFF时间,动作\n' + logArr.map(function (e) { return e.t + ',' + String(e.a).replace(/,/g, '，'); }).join('\n') + '\n';
    download('使用记录-' + logArr.length + '条.csv', csv); log('导出使用记录');
    msg('diy-msg', '已下载「使用记录-' + logArr.length + '条.csv」', 'ok');
  }

  /* ---------- 二次元：籽仔 ---------- */
  var acgIdx = 0;
  function energy() { return logArr.length; }
  function acgLevel() { return Math.min(5, 1 + Math.floor(energy() / 3)); }
  function renderAcg() {
    var e = energy(); var lv = acgLevel();
    if ($('acg-energy')) $('acg-energy').textContent = '✦ 元气值 ' + e + ' · Lv.' + lv;
    if ($('acg-sticker')) $('acg-sticker').textContent = '✨ ' + STICKERS[(e + acgIdx) % STICKERS.length];
    var st = $('pv-sticker'); if (st) st.textContent = STICKERS[(e + acgIdx) % STICKERS.length];
  }
  function nextAcgLine() {
    acgIdx = (acgIdx + 1) % ACG_LINES.length;
    var el = $('acg-line'); el.textContent = ACG_LINES[acgIdx];
    el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
    $('acg-mascot').classList.remove('wave'); void $('acg-mascot').offsetWidth; $('acg-mascot').classList.add('wave');
    renderAcg();
  }
  function applyAcgMode(off, persist) {
    document.body.classList.toggle('acg-off', !!off);
    var b = $('acg-toggle'); if (b) { b.textContent = off ? '二次元模式' : '简洁模式'; b.setAttribute('aria-pressed', off ? 'true' : 'false'); }
    if (persist) lsSet(AKEY, off ? '1' : '0');
  }

  /* ---------- 今日新发现 ---------- */
  var dgIdx = 0;
  function renderDiscover(i) {
    dgIdx = ((i % DISCOVER.length) + DISCOVER.length) % DISCOVER.length;
    lsSet(DGDKEY, String(dgIdx));
    $('discover-text').textContent = '新：' + DISCOVER[dgIdx].t;
    $('discover-try').setAttribute('data-go', DISCOVER[dgIdx].go);
  }
  function tryDiscover() {
    var go = $('discover-try').getAttribute('data-go');
    if (go === 'gen') genPoster();
    else if (go === 'csv') { $('diy-csv').click(); }
    else if (go === 'check') runCheck();
    else if (go === 'help') openHelp();
    else if (go === 'acg') nextAcgLine();
    else { $('diy').scrollIntoView({ behavior: 'smooth' }); setTimeout(function () { $('diy-brand').focus(); }, 300); }
  }

  /* ---------- 功能地图 ---------- */
  function openHelp() { $('help-modal').classList.add('open'); }
  function closeHelp() { $('help-modal').classList.remove('open'); }

  /* ---------- 初始化 ---------- */
  function init() {
    state = loadState(); loadLog();
    fillForm(state); paint(state); renderMenu(); renderLog(); renderAcg();
    renderDiscover(Number(lsGet(DGDKEY, '0')) || 0);
    $('discover-try').classList.add('new');
    applyAcgMode(lsGet(AKEY, '0') === '1', false);

    ['diy-brand', 'diy-dish', 'diy-tagline', 'diy-color'].forEach(function (id) {
      $(id).addEventListener('input', function () { paint(readForm()); });
    });
    ['diy-p1', 'diy-p2', 'diy-p3'].forEach(function (id) {
      $(id).addEventListener('input', function () { paint(readForm()); });
    });
    $('diy-save').addEventListener('click', function () {
      var o = readForm(), errs = validate(o);
      if (errs.length) { msg('diy-msg', '没保存：' + errs.join('；'), 'warn'); return; }
      state = Object.assign(state || {}, o); saveState(); paint(state);
      log('保存 DIY 设置（' + o.brand + ' · ' + o.color + '）');
      msg('diy-msg', '已保存到本机（刷新/重开还在）。门店：' + state.brand, 'ok');
    });
    $('diy-reset').addEventListener('click', function () {
      var pin = $('diy-pin').value.trim();
      if (pin !== state.pin) { msg('diy-msg', '口令不对：在「管理员口令」框填当前口令（默认 8888）再点「恢复默认」', 'warn'); return; }
      state = JSON.parse(JSON.stringify(DEFAULTS)); saveState(); fillForm(state); paint(state); renderMenu();
      log('恢复默认'); msg('diy-msg', '已恢复默认：陶仙居 / #c2452a / ¥18+2+3=23', 'ok');
    });
    $('diy-gen').addEventListener('click', genPoster);
    $('diy-sample').addEventListener('click', function () { download('菜单样表.csv', sampleCSV()); log('下载 CSV 样表'); msg('diy-msg', '已下载「菜单样表.csv」（13 行，改完在左边选文件导入）', 'ok'); });
    $('diy-csv').addEventListener('change', function () { var f = this.files && this.files[0]; onCSV(f); this.value = ''; });
    $('diy-menureset').addEventListener('click', function () {
      if ($('diy-pin').value.trim() !== state.pin) { msg('csv-msg', '口令不对：填当前管理员口令（默认 8888）再点「恢复默认菜单」', 'warn'); return; }
      state.menu = null; saveState(); renderMenu(); log('恢复默认菜单'); msg('csv-msg', '已回到原演示菜单（13 条）', 'ok');
    });
    $('diy-check').addEventListener('click', runCheck);
    $('diy-exportlog').addEventListener('click', exportLog);
    $('diy-clear').addEventListener('click', function () {
      if ($('diy-pin').value.trim() !== state.pin) { msg('diy-msg', '口令不对：填当前管理员口令（默认 8888）再点「一键清空」', 'warn'); return; }
      [DKEY, LKEY, DGDKEY, AKEY].forEach(lsDel);
      logArr = []; state = JSON.parse(JSON.stringify(DEFAULTS)); logArr = []; lsSet(LKEY, '[]');
      fillForm(state); paint(state); renderMenu(); renderLog(); renderAcg();
      $('check-list').innerHTML = ''; msg('csv-msg', '');
      msg('diy-msg', '已清空本机数据（设置、菜单、记录）并回到默认。刷新后也还是默认。', 'ok');
    });
    $('acg-mascot').addEventListener('click', nextAcgLine);
    $('acg-mascot').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextAcgLine(); } });
    $('acg-toggle').addEventListener('click', function () { applyAcgMode(!document.body.classList.contains('acg-off'), true); });
    $('discover-next').addEventListener('click', function () { renderDiscover(dgIdx + 1); });
    $('discover-try').addEventListener('click', tryDiscover);
    $('discover-map').addEventListener('click', openHelp);
    $('help-modal').addEventListener('click', function (e) { if (e.target === this) closeHelp(); });
    $('hm-close').addEventListener('click', closeHelp);
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (e.key === 'Escape') closeHelp(); return; }
      if (e.key === '?') { openHelp(); }
      else if (e.key === 'Escape') closeHelp();
      else if (e.key === 'g' || e.key === 'G') genPoster();
      else if (e.key === 'd' || e.key === 'D') { $('diy').scrollIntoView(); $('diy-brand').focus(); }
      else if (e.key === 'i' || e.key === 'I') $('diy-csv').click();
      else if (e.key === 'c' || e.key === 'C') runCheck();
      else if (e.key === 'n' || e.key === 'N') renderDiscover(dgIdx + 1);
    });
    window.__txj20 = { getState: function () { return state; }, getLastGen: function () { return lastGen; }, getCsv: function () { return window.__lastCsv; } };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
