/* 同频 · 远程上岗台 — 交互与无障碍逻辑（原生 JS，无外部依赖） */
(function () {
  'use strict';
  var E = window.ShiftEngine;
  var LOG_KEY = 'saig34.log.v1';
  var VIEWS = ['schedule', 'clock', 'training', 'settle', 'people', 'help', 'diy'];
  var VIEW_LABEL = { schedule: '排班', clock: '上岗计时', training: '培训打卡', settle: '结算', people: '伙伴', help: '说明', diy: '设置' };
  var SRC_LABEL = { seed: '演示', clock: '计时', manual: '补录' };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function byId(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clockStamp(ts) {
    var d = new Date(ts);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  function stamp(ts) {
    var d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function logTime(ts) {
    var d = new Date(ts);
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function randId(n) {
    var s = '', c = '0123456789abcdefghijklmnopqrstuvwxyz';
    for (var i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  }

  var S = {
    st: null, view: 'schedule', logs: [], clockEmp: null, trainEmp: 'E02', pendingCsv: null,
    schedView: 'slot', settleWeek: 'last', warned: false
  };
  var voice = { rec: null, listening: false, lastFocus: null, finalText: '' };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  /* ---------- 播报 / toast / 记录 ---------- */
  function announce(msg) {
    var el = byId('srStatus');
    if (!el) return;
    el.textContent = '';
    // 让同一句连续的播报也能被读屏重新读出
    window.setTimeout(function () { el.textContent = msg; }, 30);
  }
  function toast(msg) {
    var wrap = byId('toastWrap');
    if (!wrap) return;
    var d = document.createElement('div');
    d.className = 'toast';
    d.textContent = msg;
    wrap.appendChild(d);
    window.setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
  }
  function loadLogs() {
    try {
      var a = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
      return Array.isArray(a) ? a.slice(0, 60) : [];
    } catch (e) { return []; }
  }
  function saveLogs() {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(S.logs.slice(0, 60))); } catch (e) {}
  }
  function addLog(kind, note) {
    S.logs.unshift({ t: Date.now(), kind: String(kind || ''), note: String(note || '') });
    if (S.logs.length > 60) S.logs.length = 60;
    saveLogs();
    bumpAction();
    renderLogs();
  }
  function save() {
    try { localStorage.setItem(E.STORE_KEY, JSON.stringify(S.st)); }
    catch (e) {
      if (!S.warned) { S.warned = true; toast('浏览器没有允许写入本地存储，刷新后记录会丢失。'); }
    }
  }

  /* ---------- 视图切换 ---------- */
  function showView(v, opts) {
    if (VIEWS.indexOf(v) < 0) v = 'schedule';
    S.view = v;
    $$('.view').forEach(function (el) {
      var on = el.id === 'view-' + v;
      el.classList.toggle('on', on);
      if (on) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
    });
    $$('#nav .nav-btn').forEach(function (b) {
      if (b.getAttribute('data-go') === v) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    renderView(v);
    if (!(opts && opts.noFocus)) {
      var h = byId('h-' + v);
      if (h) { try { h.focus({ preventScroll: false }); } catch (e) { h.focus(); } }
    }
  }
  function go(v) {
    showView(v);
    announce('已打开：' + VIEW_LABEL[v]);
  }
  function renderView(v) {
    if (v === 'schedule') renderSchedule();
    else if (v === 'clock') renderClock();
    else if (v === 'training') renderTraining();
    else if (v === 'settle') renderSettle();
    else if (v === 'people') renderPeople();
    else if (v === 'help') renderLogs();
    else if (v === 'diy') renderDiy();
  }

  /* ---------- 字号 ---------- */
  function applyFont(f, silent) {
    if (E.FONTS.indexOf(f) < 0) f = 'std';
    S.st.settings.font = f;
    document.documentElement.setAttribute('data-font', f);
    var lab = byId('fontState');
    if (lab) lab.textContent = '字号 · ' + E.FONT_LABELS[f];
    if (!silent) save();
  }
  function changeFont(dir) {
    var cur = S.st.settings.font || 'std';
    var nf = dir === 0 ? 'std' : E.nextFont(cur, dir);
    if (nf === cur) { toast('已经是' + E.FONT_LABELS[cur] + '字号'); announce('已经是' + E.FONT_LABELS[cur] + '字号'); return; }
    applyFont(nf);
    addLog('调整字号', E.FONT_LABELS[nf]);
    announce('字号已调为' + E.FONT_LABELS[nf]);
    toast('字号 · ' + E.FONT_LABELS[nf]);
  }

  /* ---------- 排班 ---------- */
  function statCard(n, k, d, good) {
    return '<div class="stat' + (good ? ' good' : '') + '"><b>' + esc(n) + '</b><span class="sk">' + esc(k) + '</span><span class="sd">' + esc(d) + '</span></div>';
  }
  function roleChip(role) {
    var r = E.ROLES[role];
    return '<span class="rchip r-' + role + '">' + esc(r ? r.short : role) + '</span>';
  }
  function renderSchedule() {
    var ws = S.st.weekStart;
    var sch = S.st.schedules[ws] || [];
    var val = E.validateSchedule(sch);
    byId('weekRange').textContent = E.weekRangeText(ws);
    byId('weekSub').textContent = ws.slice(0, 4) + ' 年 · 周一起算 · 演示排班';
    var alertEl = byId('schedAlert');
    if (!val.ok) {
      alertEl.removeAttribute('hidden');
      alertEl.textContent = '排班校验未通过：' + (val.errors[0] || ('还缺 ' + val.gaps.length + ' 个岗位'));
    } else { alertEl.setAttribute('hidden', ''); }

    byId('statStrip').innerHTML =
      statCard(val.filled + ' / ' + val.required, '岗位已排满', val.ok ? '时段、技能、每天一班、周上限全部满足' : '还有缺口，请看提示', val.ok) +
      statCard(String(val.errors.length), '排班冲突', '越界 / 双班 / 超上限 / 重复岗位', val.errors.length === 0) +
      statCard(String(E.EMPLOYEES.length), '位伙伴', '全部为虚构化名', false) +
      statCard('21', '个班段', '7 天 × 3 个时段（09–12 / 12–15 / 15–18）', false);

    $$('[data-schedview]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-schedview') === S.schedView ? 'true' : 'false');
    });

    var body = byId('scheduleBody');
    var todayDow = E.isoWeekday(S.st.today);
    if (S.schedView === 'partner') {
      var counts = {};
      sch.forEach(function (a) { counts[a.empId] = (counts[a.empId] || 0) + 1; });
      var html = '<div class="legend"><span>按伙伴查看：每个人的可工作时段、本周班次与上限。</span><span class="lg-note">共 ' + E.EMPLOYEES.length + ' 位伙伴 · 本周 ' + val.filled + ' 个岗位</span></div><div class="pgrid">';
      E.EMPLOYEES.forEach(function (e) {
        var list = sch.filter(function (a) { return a.empId === e.id; }).sort(function (a, b) {
          return a.day - b.day || a.block - b.block;
        });
        var chips = list.length ? list.map(function (a) {
          return '<span class="shift-chip"><b>' + E.DAY_NAMES[a.day - 1] + '</b> ' + E.BLOCKS[a.block].name + ' · ' + E.ROLES[a.role].short + '</span>';
        }).join('') : '<span class="shift-chip">本周未排班</span>';
        var ok = list.every(function (a) {
          return (e.avail[a.day] || []).indexOf(a.block) >= 0 && e.roles.indexOf(a.role) >= 0;
        });
        html += '<article class="pcard">' +
          '<div class="pcard-top"><h3>' + esc(e.name) + '</h3><span class="pid">' + e.id + '</span></div>' +
          '<p class="pcard-meta">' + esc(e.pref) + ' · ' + E.fmtMoney(e.rate * 100) + '/时 · 本周 <b>' + list.length + '</b> / ' + e.maxShifts + ' 班</p>' +
          '<div class="pcard-shifts">' + chips + '</div>' +
          '<p class="pcard-avail">可工作：' + esc(e.availText) + '</p>' +
          (ok && list.length ? '<p class="ok-line">✓ 时段、技能与周上限都满足</p>' : '') +
          '</article>';
      });
      html += '</div>';
      body.innerHTML = html;
      return;
    }

    var map = {};
    sch.forEach(function (a) { map[a.day + '-' + a.block + '-' + a.role] = a; });
    var dates = E.weekDates(ws);
    var today = S.st.today;
    var head = '<tr><th scope="col" class="time-th">时段</th>';
    for (var d = 1; d <= 7; d++) {
      var ds = dates[d - 1].split('-');
      var isToday = (ds[0] + '-' + ds[1] + '-' + ds[2]) === today;
      head += '<th scope="col" class="' + (isToday ? 'is-today' : '') + '">' + E.DAY_NAMES[d - 1] + '<span class="d-date">' + ds[1] + '.' + ds[2] + (isToday ? ' · 今天' : '') + '</span></th>';
    }
    head += '</tr>';
    var rows = '';
    for (var b = 0; b < E.BLOCKS.length; b++) {
      var blk = E.BLOCKS[b];
      rows += '<tr><th scope="row" class="blk"><span class="blk-n">' + blk.name + '</span><span class="blk-t">' + blk.start + '–' + blk.end + '</span></th>';
      for (var dd = 1; dd <= 7; dd++) {
        var dateStr = dates[dd - 1];
        var cls = dateStr === today ? 'cell is-today' : 'cell';
        rows += '<td class="' + cls + '">';
        E.ROLE_LIST.forEach(function (role) {
          var a = map[dd + '-' + b + '-' + role];
          if (!a) {
            rows += '<div class="asg missing">' + roleChip(role) + '<span class="who">—</span></div>';
          } else {
            var em = E.emp(a.empId);
            rows += '<div class="asg r-' + role + '" title="' + E.ROLES[role].name + ' · ' + (em ? em.name : a.empId) + '（' + a.empId + '）">' + roleChip(role) + '<span class="who">' + esc(em ? em.name : a.empId) + '</span></div>';
          }
        });
        rows += '</td>';
      }
      rows += '</tr>';
    }
    var html2 = '<div class="legend">' +
      '<span>岗位：</span>' + roleChip('order') + '<span>点单接待</span>' + roleChip('robot') + '<span>机器人操作</span>' + roleChip('stock') + '<span>吧台补货</span>' +
      '<span class="lg-note">今天 ' + E.monthDay(today) + '（' + E.weekdayName(todayDow) + '）的列稍深；表格可左右滑动。</span></div>' +
      '<div class="table-wrap" tabindex="0" role="region" aria-label="本周排班表，可横向滚动">' +
      '<table class="roster"><caption class="sr-only">本周排班表，' + E.weekRangeText(ws) + '，共 ' + val.filled + ' 个岗位，' + val.errors.length + ' 个冲突；行是上午、下午、傍晚，列是周一至周日。</caption>' +
      '<thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="roster-note">共 ' + val.filled + ' / ' + val.required + ' 个岗位 · ' + val.errors.length + ' 个冲突 · 每位伙伴每周 3–4 班。换版只换排法，不改变任何人的可工作时段与上限。</p>';
    body.innerHTML = html2;
  }

  function doReroll() {
    var ws = S.st.weekStart;
    if (!S.st.seeds) S.st.seeds = {};
    var seed = (S.st.seeds[ws] || 7) + 1;
    var r = E.scheduleFor(ws, seed);
    var v = E.validateSchedule(r.schedule);
    if (r.flow !== 63 || !v.ok) { toast('这次没有排满，请再点一次。'); return; }
    S.st.schedules[ws] = r.schedule;
    S.st.seeds[ws] = seed;
    save();
    renderSchedule();
    renderClock();
    renderPeople();
    addLog('换一版排班', '第 ' + seed + ' 版 · ' + v.filled + '/63 岗位 · 0 冲突');
    announce('已换一版排班：63 个岗位全部排满，0 冲突。');
    toast('已换一版 · 63/63 岗位 · 0 冲突');
  }

  /* ---------- 文件下载 / 打印 ---------- */
  function downloadText(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      window.__lastBlob = blob;
      window.__lastFileName = name;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    } catch (e) { toast('下载没有成功，请再试一次。'); }
  }
  function exportScheduleCsv() {
    var ws = S.st.weekStart;
    var sch = S.st.schedules[ws] || [];
    downloadText('排班表-' + ws + '.csv', E.scheduleCsv(ws, sch), 'text/csv;charset=utf-8');
    addLog('导出排班 CSV', ws + ' · ' + sch.length + ' 行');
    toast('已导出排班 CSV · ' + sch.length + ' 行');
    announce('已导出排班 CSV，共 ' + sch.length + ' 行。');
  }
  function printView(what) {
    addLog('打印', what + ' · ' + E.weekRangeText(S.st.weekStart));
    window.print();
  }

  /* ---------- 上岗计时 ---------- */
  function renderClock() {
    var ws = S.st.weekStart;
    var sch = S.st.schedules[ws] || [];
    var today = S.st.today;
    var tDow = E.isoWeekday(today);
    var todays = sch.filter(function (a) { return a.day === tDow; }).sort(function (a, b) {
      return a.block - b.block || E.ROLE_LIST.indexOf(a.role) - E.ROLE_LIST.indexOf(b.role);
    });
    var ids = [], seen = {};
    todays.forEach(function (a) { if (!seen[a.empId]) { seen[a.empId] = true; ids.push(a.empId); } });
    var aw = S.st.activeWork;
    if (aw) S.clockEmp = aw.empId;
    if (!S.clockEmp || ids.indexOf(S.clockEmp) < 0) S.clockEmp = ids[0] || null;

    var sel = byId('clockEmp');
    var opts = '';
    ids.forEach(function (id) {
      var e = E.emp(id); if (!e) return;
      var sh = E.shiftOf(sch, tDow, id);
      var lab = e.name + ' · ' + (sh ? E.BLOCKS[sh.block].name + ' ' + E.BLOCKS[sh.block].start + '–' + E.BLOCKS[sh.block].end + ' · ' + E.ROLES[sh.role].name : '进行中（' + aw.date + '）');
      opts += '<option value="' + id + '">' + esc(lab) + '</option>';
    });
    if (!opts) opts = '<option value="">今天没有排班</option>';
    sel.innerHTML = opts;
    sel.value = S.clockEmp || '';
    sel.disabled = !!aw || !ids.length;

    var e = S.clockEmp ? E.emp(S.clockEmp) : null;
    var sh = S.clockEmp ? E.shiftOf(sch, tDow, S.clockEmp) : null;
    var shiftEl = byId('clockShift');
    if (e && sh) {
      shiftEl.innerHTML = '今日班次：<strong>' + E.BLOCKS[sh.block].name + ' ' + E.BLOCKS[sh.block].start + '–' + E.BLOCKS[sh.block].end + ' · ' + E.ROLES[sh.role].name + '</strong>（' + esc(e.name) + '）';
    } else if (e && aw) {
      shiftEl.textContent = '正在计时（' + aw.date + ' · 开始于 ' + stamp(aw.startTs) + '）';
    } else {
      shiftEl.textContent = '今天没有可值班的班次。';
    }
    byId('clockWho').textContent = e ? (aw ? e.name + '，正在上岗' : e.name + ' · 准备上岗') : '请选择伙伴';
    byId('clockRate').textContent = e ? e.id + ' · 时薪 ' + E.fmtMoney(e.rate * 100) + ' / 小时 · 每周最多 ' + e.maxShifts + ' 班' : '';
    byId('clockBig').textContent = aw ? E.elapsedClock(Date.now() - aw.startTs) : '00:00:00';
    byId('clockState').textContent = aw ? '计时中 · 开始于 ' + stamp(aw.startTs) + ' · 点「结束上岗」生成记录' : '未开始 · 结束上岗后自动生成一条记录与金额';
    byId('btnClockStart').disabled = !!aw || !sh;
    byId('btnClockStop').disabled = !aw;

    byId('todayRosterSub').textContent = E.monthDay(today) + ' · ' + E.weekdayName(tDow) + ' · ' + todays.length + ' 个岗位';
    byId('todayRoster').innerHTML = todays.map(function (a) {
      var em = E.emp(a.empId);
      return '<button type="button" class="roster-row" data-emp="' + a.empId + '" aria-pressed="' + (S.clockEmp === a.empId ? 'true' : 'false') + '">' +
        '<span class="rr-who">' + esc(em ? em.name : a.empId) + '</span>' +
        '<span class="rr-role">' + roleChip(a.role) + '</span>' +
        '<span class="rr-time">' + E.BLOCKS[a.block].name + ' ' + E.BLOCKS[a.block].start + '–' + E.BLOCKS[a.block].end + '</span></button>';
    }).join('') || '<p class="side-empty">今天没有排班。</p>';

    // 本周记录
    var dates = E.weekDates(ws);
    var recs = (S.st.records || []).filter(function (r) { return dates.indexOf(r.date) >= 0; }).sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    });
    byId('weekRecCount').textContent = recs.length + ' 条';
    if (!recs.length) {
      byId('weekRecords').innerHTML = '<div class="empty">本周还没有计时记录。选一位今天有班的伙伴，点「开始上岗」；结束后这里会出现第一条记录。</div>';
    } else {
      var rows = recs.map(function (r) {
        var em = E.emp(r.empId) || { name: r.empId, rate: 0 };
        var cents = E.payCents(r.minutes, em.rate);
        var role = E.ROLES[r.role] ? E.ROLES[r.role].name : '—';
        return '<tr><td class="nowrap">' + E.monthDay(r.date) + '<span class="sub">' + E.weekdayName(E.isoWeekday(r.date)) + '</span></td>' +
          '<td><b>' + esc(em.name) + '</b><span class="sub">' + r.empId + '</span></td>' +
          '<td class="nowrap">' + esc(r.start) + '–' + esc(r.end) + '</td><td>' + esc(role) + '</td>' +
          '<td class="num">' + r.minutes + '</td><td class="num">' + E.fmtMoney(cents) + '</td>' +
          '<td>' + (SRC_LABEL[r.source] || esc(r.source || '—')) + '</td><td>' + esc(r.note || '—') + '</td></tr>';
      }).join('');
      byId('weekRecords').innerHTML = '<div class="table-wrap"><table class="data-table"><caption class="sr-only">本周计时与补录记录，共 ' + recs.length + ' 条</caption>' +
        '<thead><tr><th scope="col">日期</th><th scope="col">伙伴</th><th scope="col">起–止</th><th scope="col">岗位</th><th scope="col">分钟</th><th scope="col">金额</th><th scope="col">来源</th><th scope="col">备注</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table></div>';
    }

    // 补录表单的选项与日期范围（不覆盖用户已填的内容）
    var mEmp = byId('mEmp');
    var curM = mEmp.value;
    mEmp.innerHTML = E.EMPLOYEES.map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + '（' + x.id + '）</option>'; }).join('');
    mEmp.value = (curM && E.emp(curM)) ? curM : (S.clockEmp || 'E01');
    var mDate = byId('mDate');
    var max = E.addDays(ws, 6);
    mDate.min = ws; mDate.max = max;
    if (!(mDate.value >= ws && mDate.value <= max)) mDate.value = today;
    if (!byId('mStart').value) byId('mStart').value = '12:00';
    if (!byId('mEnd').value) byId('mEnd').value = '15:00';
  }

  function startWork() {
    if (S.st.activeWork) { toast('已经有一条正在进行的上岗计时，先结束它。'); return; }
    var id = byId('clockEmp').value || S.clockEmp;
    var e = id ? E.emp(id) : null;
    if (!e) { toast('先选择一位今天有班的伙伴。'); return; }
    var sch = S.st.schedules[S.st.weekStart] || [];
    var tDow = E.isoWeekday(S.st.today);
    var sh = E.shiftOf(sch, tDow, id);
    if (!sh) { toast('今天没有这位伙伴的排班，不能开始上岗；临时替班请用补录。'); return; }
    S.st.activeWork = { empId: id, date: S.st.today, startTs: Date.now(), role: sh.role };
    save();
    renderClock();
    addLog('开始上岗', e.name + '（' + id + '）· ' + E.BLOCKS[sh.block].name + ' · ' + E.ROLES[sh.role].name);
    var msg = '开始上岗：' + e.name + '，' + E.BLOCKS[sh.block].name + ' ' + E.BLOCKS[sh.block].start + ' 到 ' + E.BLOCKS[sh.block].end + '，' + E.ROLES[sh.role].name + '。计时开始。';
    announce(msg);
    toast('开始计时 · ' + e.name);
  }
  function stopWork() {
    var w = S.st.activeWork;
    if (!w) { toast('现在没有正在进行的上岗计时。'); announce('现在没有正在进行的上岗计时。'); return; }
    var end = Date.now();
    var e = E.emp(w.empId);
    var mins = E.billMinutesFromMs(w.startTs, end);
    var rec = {
      id: 'CL-' + w.date.replace(/-/g, '').slice(4) + '-' + randId(4),
      empId: w.empId, date: w.date, start: clockStamp(w.startTs), end: clockStamp(end),
      minutes: mins, role: w.role, source: 'clock', note: '上岗计时'
    };
    S.st.records.push(rec);
    S.st.activeWork = null;
    save();
    renderClock();
    renderSettle();
    var cents = E.payCents(mins, e.rate);
    addLog('结束上岗', e.name + '（' + w.empId + '）· ' + mins + ' 分钟 · ' + E.fmtMoney(cents));
    var msg = '上岗结束：' + e.name + '，本次 ' + mins + ' 分钟，应结 ' + E.fmtMoney(cents) + '。';
    announce(msg);
    toast(msg);
  }
  function submitManual(ev) {
    ev.preventDefault();
    var errEl = byId('manualErr');
    errEl.textContent = '';
    var ws = S.st.weekStart, max = E.addDays(ws, 6);
    var empId = byId('mEmp').value;
    var date = byId('mDate').value;
    var start = byId('mStart').value;
    var end = byId('mEnd').value;
    var role = byId('mRole').value;
    var note = byId('mNote').value.trim();
    var e = E.emp(empId);
    if (!e) { errEl.textContent = '请选择伙伴。'; return; }
    if (!E.validISO(date) || date < ws || date > max) { errEl.textContent = '只能补录本周（' + E.weekRangeText(ws) + '）内的记录。'; return; }
    var sm = E.timeToMin(start), em = E.timeToMin(end);
    if (isNaN(sm) || isNaN(em)) { errEl.textContent = '请填好开始与结束时间。'; return; }
    if (em <= sm) { errEl.textContent = '结束时间要晚于开始时间，请检查。'; return; }
    if (!E.ROLES[role]) { errEl.textContent = '请选择岗位。'; return; }
    var mins = em - sm;
    var rec = {
      id: 'MN-' + date.replace(/-/g, '').slice(4) + '-' + randId(4),
      empId: empId, date: date, start: start, end: end, minutes: mins, role: role,
      source: 'manual', note: note.slice(0, 40) || '值班主管补录'
    };
    S.st.records.push(rec);
    save();
    byId('mNote').value = '';
    renderClock();
    renderSettle();
    var cents = E.payCents(mins, e.rate);
    addLog('补录出勤', e.name + '（' + empId + '）· ' + E.monthDay(date) + ' ' + start + '–' + end + ' · ' + mins + ' 分钟 · ' + E.fmtMoney(cents));
    var msg = '已补录：' + e.name + '，' + E.monthDay(date) + '，' + mins + ' 分钟，应结 ' + E.fmtMoney(cents) + '。';
    announce(msg);
    toast('已补录 · ' + mins + ' 分钟 · ' + E.fmtMoney(cents));
  }

  /* ---------- 培训 ---------- */
  function renderTraining() {
    var sel = byId('trainEmp');
    if (!S.trainEmp || !E.emp(S.trainEmp)) S.trainEmp = E.EMPLOYEES[1] ? E.EMPLOYEES[1].id : (E.EMPLOYEES[0] ? E.EMPLOYEES[0].id : null);
    if (S.st.activeTraining) S.trainEmp = S.st.activeTraining.empId;
    sel.innerHTML = E.EMPLOYEES.map(function (e) {
      return '<option value="' + e.id + '">' + esc(e.name) + '（' + e.id + '）</option>';
    }).join('');
    sel.value = S.trainEmp;
    sel.disabled = !!S.st.activeTraining;

    var emp = E.emp(S.trainEmp);
    var stats = E.courseStats(S.st.trainings, S.trainEmp);
    var done = stats.rows.filter(function (r) { return r.done; }).length;
    byId('trainSummary').textContent = emp.name + '（' + emp.id + '）· 已学 ' + stats.total + ' 分钟 · 已完成 ' + done + ' / ' + E.COURSES.length + ' 门 · 常用方式：' + emp.pref;

    var at = S.st.activeTraining;
    if (at) {
      var ae = E.emp(at.empId);
      var ac = E.COURSES.filter(function (c) { return c.id === at.courseId; })[0];
      byId('trainActive').innerHTML = '<div class="active-train"><div><p class="kicker">LEARNING NOW · 正在学习</p>' +
        '<h3>' + esc(ac.name) + '</h3>' +
        '<p>' + esc(ae.name) + ' · 开始于 ' + stamp(at.startTs) + ' · 已计时 <span class="train-clock" id="trainClock">' + E.elapsedClock(Date.now() - at.startTs) + '</span></p></div>' +
        '<button type="button" class="btn btn-primary" id="btnTrainStop">结束并打卡</button></div>';
    } else {
      byId('trainActive').innerHTML = '';
    }

    var cards = stats.rows.map(function (r, i) {
      var c = E.COURSES[i];
      var status = r.done ? '已完成' : (r.minutes > 0 ? '进行中' : '未开始');
      var chipCls = r.done ? 'ok' : (r.minutes > 0 ? 'warn' : '');
      var isActive = at && at.courseId === c.id;
      var btnLabel = isActive ? '正在计时…' : (r.done ? '已完成' : '开始学习');
      var disabled = r.done || !!at;
      return '<article class="course-card' + (r.done ? ' done' : '') + '">' +
        '<div class="cc-top"><span class="cc-idx">课程 0' + (i + 1) + '</span><span class="chip ' + chipCls + '">' + status + '</span></div>' +
        '<h3>' + esc(c.name) + '</h3><p class="cc-desc">' + esc(c.desc) + '</p>' +
        '<div class="bar" role="progressbar" aria-label="' + esc(c.name) + ' 学习进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + r.pct + '" aria-valuetext="已学 ' + r.minutes + ' 分钟，共需 ' + c.need + ' 分钟"><i style="width:' + r.pct + '%"></i></div>' +
        '<p class="cc-meta">已学 <strong>' + r.minutes + '</strong> / ' + c.need + ' 分钟 <span>' + (r.done ? '✓ 达标' : '还差 ' + (c.need - r.minutes) + ' 分钟') + '</span></p>' +
        '<button type="button" class="btn' + (r.done ? ' btn-ghost' : '') + '" data-course="' + c.id + '"' + (disabled ? ' disabled' : '') + '>' + btnLabel + '</button>' +
        '</article>';
    }).join('');
    byId('courseGrid').innerHTML = cards;

    var recs = (S.st.trainings || []).filter(function (t) { return t.empId === S.trainEmp; }).slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.id < b.id ? 1 : -1;
    });
    byId('trainRecCount').textContent = recs.length + ' 条记录';
    if (!recs.length) {
      byId('trainRecords').innerHTML = '<div class="empty">这位伙伴还没有培训记录。选一门课开始学习，结束后打卡。</div>';
    } else {
      var rows = recs.map(function (t) {
        var c = E.COURSES.filter(function (x) { return x.id === t.courseId; })[0] || { name: t.courseId };
        return '<tr><td class="nowrap">' + E.monthDay(t.date) + '<span class="sub">' + E.weekdayName(E.isoWeekday(t.date)) + '</span></td>' +
          '<td>' + esc(c.name) + '</td><td class="num">' + t.minutes + ' 分钟</td>' +
          '<td>' + (SRC_LABEL[t.source] || esc(t.source || '—')) + '</td><td>' + esc(t.note || '—') + '</td></tr>';
      }).join('');
      byId('trainRecords').innerHTML = '<div class="table-wrap"><table class="data-table"><caption class="sr-only">' + esc(emp.name) + '的培训记录，共 ' + recs.length + ' 条</caption>' +
        '<thead><tr><th scope="col">日期</th><th scope="col">课程</th><th scope="col">时长</th><th scope="col">来源</th><th scope="col">备注</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
  }
  function startTraining(courseId) {
    if (S.st.activeTraining) { toast('已经有一门课在计时，先结束并打卡。'); return; }
    var c = E.COURSES.filter(function (x) { return x.id === courseId; })[0];
    if (!c) return;
    var e = E.emp(S.trainEmp);
    if (!e) return;
    var st = E.courseStats(S.st.trainings, S.trainEmp).rows.filter(function (r) { return r.id === courseId; })[0];
    if (st && st.done) { toast('这门课已完成，不用重复学。'); return; }
    S.st.activeTraining = { empId: S.trainEmp, courseId: courseId, startTs: Date.now(), date: S.st.today };
    save();
    renderTraining();
    addLog('开始培训', e.name + ' · ' + c.name);
    announce('开始学习：' + e.name + '，' + c.name + '。');
    toast('开始学习 · ' + c.name);
  }
  function stopTraining() {
    var at = S.st.activeTraining;
    if (!at) { toast('现在没有正在进行的培训计时。'); return; }
    var e = E.emp(at.empId);
    var c = E.COURSES.filter(function (x) { return x.id === at.courseId; })[0] || { name: at.courseId };
    var end = Date.now();
    var mins = E.billMinutesFromMs(at.startTs, end);
    var rec = {
      id: 'TR-' + at.date.replace(/-/g, '').slice(4) + '-' + randId(4),
      empId: at.empId, courseId: at.courseId, minutes: mins, date: at.date, source: 'clock', note: '培训打卡'
    };
    S.st.trainings.push(rec);
    S.st.activeTraining = null;
    save();
    renderTraining();
    addLog('培训打卡', e.name + ' · ' + c.name + ' · ' + mins + ' 分钟');
    var stats = E.courseStats(S.st.trainings, at.empId).rows.filter(function (r) { return r.id === at.courseId; })[0];
    var msg = '培训打卡：' + e.name + '，' + c.name + ' ' + mins + ' 分钟' + (stats.done ? '，这门课已完成。' : '，还差 ' + (stats.need - stats.minutes) + ' 分钟完成。') + '培训时长不计薪。';
    announce(msg);
    toast('已打卡 · ' + mins + ' 分钟 · ' + c.name);
  }

  /* ---------- 结算 ---------- */
  function renderSettle() {
    $$('[data-settle]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-settle') === S.settleWeek ? 'true' : 'false');
    });
    var isLast = S.settleWeek === 'last';
    var ws = isLast ? E.addDays(S.st.weekStart, -7) : S.st.weekStart;
    var schedule = S.st.schedules[ws] || [];
    var sum = E.settle(ws, S.st.records, schedule, S.st.trainings, S.st.settings.grace);
    var T = sum.totals;

    var head = '<div class="settle-head"><div><p class="kicker">PAYROLL · ' + (isLast ? '上周 · 演示考勤' : '本周 · 实时记录') + '</p><h2>' + E.weekRangeText(ws) + '</h2></div>' +
      '<p class="settle-sub">' + (isLast ? '虚构演示记录（63 条，含迟到/早退/超班样例）' : '本机新增的计时与补录') + ' · 共 ' + T.records + ' 条</p></div>';
    head += '<div class="pay-cards">' +
      '<div class="pay-card main"><span>应结总额</span><strong>' + E.fmtMoney(T.cents) + '</strong><small>逐条四舍五入到分后相加</small></div>' +
      '<div class="pay-card"><span>实际工时</span><strong>' + E.fmtDuration(T.minutes) + '</strong><small>' + T.minutes + ' 分钟 · 计划 ' + T.plannedMinutes + ' 分钟</small></div>' +
      '<div class="pay-card"><span>出勤记录</span><strong>' + T.records + ' 条</strong><small>覆盖 ' + T.people + ' 位伙伴 · 排班 ' + T.scheduledShifts + ' 班</small></div>' +
      '<div class="pay-card"><span>培训时长</span><strong>' + T.trainingMinutes + ' 分钟</strong><small>单独统计，不计薪</small></div>' +
      '</div>';

    // 按伙伴汇总
    var rows = sum.rows.map(function (r) {
      var ex = [];
      if (r.late) ex.push('迟到 ' + r.late + ' 次');
      if (r.early) ex.push('早退 ' + r.early + ' 次');
      if (r.extra) ex.push('超班 ' + r.extra + ' 次');
      if (r.off) ex.push('非排班 ' + r.off + ' 次');
      return '<tr><td><b>' + esc(r.name) + '</b><span class="sub">' + r.empId + '</span></td>' +
        '<td class="num">' + E.fmtMoney(r.rate * 100) + '</td>' +
        '<td class="num">' + r.scheduledShifts + ' 班</td>' +
        '<td class="num">' + r.records + ' 条</td>' +
        '<td class="num">' + r.minutes + '</td>' +
        '<td class="num"><b>' + E.fmtMoney(r.cents) + '</b></td>' +
        '<td>' + (ex.length ? '<span class="flag warn">' + ex.join(' · ') + '</span>' : '—') + '</td></tr>';
    }).join('');
    var table1 = '<div class="panel"><div class="panel-head"><h3>按伙伴汇总</h3><span class="panel-sub">' + E.EMPLOYEES.length + ' 位伙伴 · 与明细逐条相加一致</span></div>' +
      '<div class="table-wrap"><table class="data-table"><caption class="sr-only">按伙伴汇总的排班、出勤、实际分钟与应结金额，共 20 位伙伴</caption>' +
      '<thead><tr><th scope="col">伙伴</th><th scope="col">时薪</th><th scope="col">排班</th><th scope="col">出勤</th><th scope="col">实际分钟</th><th scope="col">应结</th><th scope="col">异常</th></tr></thead>' +
      '<tbody>' + rows + '</tbody>' +
      '<tfoot><tr><td>合计</td><td></td><td class="num">' + T.scheduledShifts + ' 班</td><td class="num">' + T.records + ' 条</td><td class="num">' + T.minutes + ' 分钟</td><td class="num">' + E.fmtMoney(T.cents) + '</td><td></td></tr></tfoot></table></div></div>';

    // 逐条明细
    var recs = sum.records.slice().sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    });
    var table2;
    if (!recs.length) {
      table2 = '<div class="panel"><div class="panel-head"><h3>逐条明细</h3><span class="panel-sub">0 条</span></div><div class="empty">这一周还没有出勤记录。去「上岗计时」开始第一条，或用「值班主管补录」放一条。</div></div>';
    } else {
      var det = recs.map(function (r) {
        var em = E.emp(r.empId) || { name: r.empId, rate: 0 };
        var f = E.recFlags(r, schedule);
        var g = S.st.settings.grace || 0;
        var flags = [];
        if (f.off) flags.push('<span class="flag off">非排班</span>');
        else {
          if (f.lateMin > g) flags.push('<span class="flag late">迟到 ' + f.lateMin + ' 分</span>');
          if (f.earlyMin > g) flags.push('<span class="flag warn">早退 ' + f.earlyMin + ' 分</span>');
          if (f.extraMin > g) flags.push('<span class="flag warn">超班 ' + f.extraMin + ' 分</span>');
          if (!flags.length) flags.push('<span class="flag ok">按排班</span>');
        }
        var cents = E.payCents(r.minutes, em.rate);
        return '<tr><td class="nowrap">' + E.monthDay(r.date) + '<span class="sub">' + E.weekdayName(E.isoWeekday(r.date)) + '</span></td>' +
          '<td><b>' + esc(em.name) + '</b><span class="sub">' + r.empId + '</span></td>' +
          '<td class="nowrap">' + esc(r.start) + '–' + esc(r.end) + '<span class="sub">' + (SRC_LABEL[r.source] || esc(r.source || '')) + (r.note ? ' · ' + esc(r.note) : '') + '</span></td>' +
          '<td>' + (E.ROLES[r.role] ? E.ROLES[r.role].short : '—') + '</td>' +
          '<td class="num">' + r.minutes + '</td><td class="num">' + E.fmtMoney(em.rate * 100) + '</td>' +
          '<td class="num"><b>' + E.fmtMoney(cents) + '</b></td><td>' + flags.join('') + '</td></tr>';
      }).join('');
      table2 = '<div class="panel"><div class="panel-head"><h3>逐条明细</h3><span class="panel-sub">' + recs.length + ' 条 · 每条单独取整到分</span></div>' +
        '<div class="table-wrap"><table class="data-table"><caption class="sr-only">逐条出勤记录，共 ' + recs.length + ' 条</caption>' +
        '<thead><tr><th scope="col">日期</th><th scope="col">伙伴</th><th scope="col">起–止</th><th scope="col">岗位</th><th scope="col">分钟</th><th scope="col">时薪</th><th scope="col">金额</th><th scope="col">核对</th></tr></thead>' +
        '<tbody>' + det + '</tbody></table></div></div>';
    }

    var formula = '<div class="formula-box"><h3>这笔账怎么算</h3>' +
      '<p><code>金额 = 分钟 ÷ 60 × 时薪</code>，每条记录单独四舍五入到分；总额 = 逐条相加，也等于按伙伴汇总逐行相加。</p>' +
      '<ul><li>180 分钟 × ¥26.00 = ¥78.00</li><li>183 分钟 × ¥26.00 = ¥79.30</li><li>185 分钟 × ¥25.50 = ¥78.63</li></ul>' +
      '<p class="fine">迟到、早退、超班只做标记，不改变金额——金额始终按实际出勤分钟计算。培训 ' + T.trainingMinutes + ' 分钟不计薪。补录与计时记录同样纳入本周结算。</p></div>';

    byId('settleBody').innerHTML = head + table1 + table2 + formula;
    var has = recs.length > 0;
    byId('btnSettleCsv').disabled = !has;
    byId('btnSettlePrint').disabled = !has;
  }
  function exportSettleCsv() {
    var isLast = S.settleWeek === 'last';
    var ws = isLast ? E.addDays(S.st.weekStart, -7) : S.st.weekStart;
    var sum = E.settle(ws, S.st.records, S.st.schedules[ws] || [], S.st.trainings, S.st.settings.grace);
    if (!sum.records.length) { toast('这一周还没有记录可导出。'); return; }
    downloadText('结算表-' + (isLast ? '上周' : '本周') + '-' + ws + '.csv', E.settleCsv(sum), 'text/csv;charset=utf-8');
    addLog('导出结算 CSV', (isLast ? '上周' : '本周') + ' ' + ws + ' · ' + sum.totals.records + ' 条 · ' + E.fmtMoney(sum.totals.cents));
    toast('已导出结算 CSV · ' + E.fmtMoney(sum.totals.cents));
    announce('已导出结算 CSV，共 ' + sum.totals.records + ' 条记录，应结 ' + E.fmtMoney(sum.totals.cents) + '。');
  }

  /* ---------- 伙伴 ---------- */
  function renderPeople() {
    var sch = S.st.schedules[S.st.weekStart] || [];
    var counts = {};
    sch.forEach(function (a) { counts[a.empId] = (counts[a.empId] || 0) + 1; });
    byId('peopleGrid').innerHTML = E.EMPLOYEES.map(function (e) {
      var skills = e.roles.map(function (r) { return '<span class="skill-chip">' + E.ROLES[r].name + '</span>'; }).join('');
      return '<article class="person"><div class="person-top"><h3>' + esc(e.name) + '</h3><span class="pid">' + e.id + '</span></div>' +
        '<p class="pref">常用方式 · ' + esc(e.pref) + '</p>' +
        '<div class="pmeta"><span>时薪 <b>' + E.fmtMoney(e.rate * 100) + '</b> / 时</span><span>每周上限 <b>' + e.maxShifts + ' 班</b></span><span>本周 <b>' + (counts[e.id] || 0) + ' 班</b></span></div>' +
        '<p class="avail"><b>技能</b> · ' + skills + '</p>' +
        '<p class="avail"><b>可工作</b> · ' + esc(e.availText) + '</p></article>';
    }).join('');
  }

  /* ---------- 使用记录 ---------- */
  function renderLogs() {
    var el = byId('helpLogs');
    var cnt = byId('helpLogCount');
    if (cnt) cnt.textContent = S.logs.length ? ('最近 ' + Math.min(S.logs.length, 15) + ' 条 · 本机共 ' + S.logs.length + ' 条') : '还没有记录';
    if (!el) return;
    if (!S.logs.length) {
      el.innerHTML = '<li class="empty-line">还没有操作记录。开始上岗、培训打卡、换一版排班或导出时，这里会留下时间与动作。</li>';
      return;
    }
    el.innerHTML = S.logs.slice(0, 15).map(function (x) {
      return '<li><span class="lt">' + logTime(x.t) + '</span><span class="lk">' + esc(x.kind) + '</span><span class="ln">' + esc(x.note) + '</span></li>';
    }).join('');
  }

  /* ---------- 朗读 ---------- */
  function viewSummary() {
    var ws = S.st.weekStart, sch = S.st.schedules[ws] || [];
    if (S.view === 'schedule') {
      var v = E.validateSchedule(sch);
      var counts = E.EMPLOYEES.map(function (e) { return sch.filter(function (a) { return a.empId === e.id; }).length; });
      var minC = Math.min.apply(null, counts), maxC = Math.max.apply(null, counts);
      var td = E.isoWeekday(S.st.today);
      var todays = sch.filter(function (a) { return a.day === td; });
      var parts = E.BLOCKS.map(function (b, bi) {
        var seg = todays.filter(function (a) { return a.block === bi; }).sort(function (a, b2) { return E.ROLE_LIST.indexOf(a.role) - E.ROLE_LIST.indexOf(b2.role); });
        if (!seg.length) return '';
        return b.name + '：' + seg.map(function (a) { var em = E.emp(a.empId); return E.ROLES[a.role].name + ' ' + (em ? em.name : a.empId); }).join('，');
      }).filter(Boolean).join('；');
      return '本周排班，' + E.weekRangeText(ws) + '。共 ' + v.filled + ' 个岗位，' + v.errors.length + ' 个冲突；20 位伙伴每人 ' + minC + ' 到 ' + maxC + ' 班。今天 ' + E.weekdayName(td) + '：' + (parts || '没有排班') + '。';
    }
    if (S.view === 'clock') {
      var w = S.st.activeWork;
      if (w) {
        var e = E.emp(w.empId);
        return e.name + ' 正在上岗，从 ' + stamp(w.startTs) + ' 开始，已计时 ' + E.elapsedClock(Date.now() - w.startTs) + '。' + E.ROLES[w.role].name + '。点结束上岗生成记录。';
      }
      var tdw = E.isoWeekday(S.st.today);
      var names = {};
      sch.filter(function (a) { return a.day === tdw; }).forEach(function (a) { var em = E.emp(a.empId); names[a.empId] = em ? em.name : a.empId; });
      return '上岗计时。今天是 ' + E.monthDay(S.st.today) + ' ' + E.weekdayName(tdw) + '，值班伙伴有 ' + Object.keys(names).map(function (k) { return names[k]; }).join('、') + '。没有正在进行的计时。选择今天有班的伙伴，点开始上岗。';
    }
    if (S.view === 'training') {
      var emp = E.emp(S.trainEmp);
      var stats = E.courseStats(S.st.trainings, S.trainEmp);
      var at = S.st.activeTraining;
      var txt = stats.rows.map(function (r) {
        return r.name + ' ' + r.minutes + ' 分钟，' + (r.done ? '已完成' : '还差 ' + (r.need - r.minutes) + ' 分钟');
      }).join('；');
      return '培训打卡。' + emp.name + '，共已学 ' + stats.total + ' 分钟。' + txt + '。' + (at ? '正在学习：' + (E.COURSES.filter(function (c) { return c.id === at.courseId; })[0] || {}).name + '。' : '') + '培训时长不计薪。';
    }
    if (S.view === 'settle') {
      var isLast = S.settleWeek === 'last';
      var wss = isLast ? E.addDays(S.st.weekStart, -7) : S.st.weekStart;
      var sum = E.settle(wss, S.st.records, S.st.schedules[wss] || [], S.st.trainings);
      return (isLast ? '上周' : '本周') + '结算，' + E.weekRangeText(wss) + '。应结总额 ' + E.fmtMoney(sum.totals.cents) + '，实际工时 ' + sum.totals.minutes + ' 分钟，出勤记录 ' + sum.totals.records + ' 条，覆盖 ' + sum.totals.people + ' 位伙伴；培训 ' + sum.totals.trainingMinutes + ' 分钟，不计薪。';
    }
    if (S.view === 'people') {
      return '伙伴名册，共 20 位，全部是虚构化名。名册只包含可工作时段、岗位技能、时薪和每周上限，没有电话、住址或证件号。';
    }
    return '使用说明。在排班页查看本周 63 个岗位；在培训打卡页学习并记录时长；在上岗计时页开始和结束计时；在结算页核对应结金额并导出 CSV。右上角可以调大字号、打开语音指令或朗读本页要点。';
  }
  function readPage() {
    var text = viewSummary();
    var label = VIEW_LABEL[S.view];
    var synth = window.speechSynthesis;
    var Utter = window.SpeechSynthesisUtterance;
    if (!synth || !Utter) {
      announce(text);
      toast('这个浏览器没有本地朗读；要点已交给状态栏。');
      addLog('朗读本页', label + '（仅状态栏）');
      return;
    }
    try {
      synth.cancel();
      var u = new Utter(text);
      u.lang = 'zh-CN'; u.rate = 0.95; u.pitch = 1;
      synth.speak(u);
      announce('正在朗读本页要点');
      toast('正在朗读 · ' + label);
      addLog('朗读本页', label);
    } catch (e) {
      announce(text);
      toast('朗读没有启动；要点已交给状态栏。');
    }
  }
  function stopSpeaking() {
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
  }

  /* ---------- 语音对话框 ---------- */
  function setMic(on) {
    var b = byId('btnMic');
    if (!b) return;
    b.classList.toggle('listening', !!on);
    b.textContent = on ? '正在听… 点这里停止' : '按下开始说话';
  }
  function openVoice() {
    var mask = byId('voiceMask');
    if (!mask) return;
    voice.lastFocus = document.activeElement;
    mask.removeAttribute('hidden');
    document.body.classList.add('modal-open');
    byId('voiceErr').textContent = '';
    byId('voiceInput').value = '';
    byId('voiceLive').textContent = SR ? '还没有开始听。' : '这个浏览器没有语音听写功能；可以在下面直接打字下指令。';
    setMic(false);
    window.setTimeout(function () { var b = byId('btnMic'); if (b) b.focus(); }, 30);
  }
  function closeVoice() {
    var mask = byId('voiceMask');
    if (!mask || mask.hasAttribute('hidden')) return;
    if (voice.rec) {
      try { voice.rec.onend = null; voice.rec.onerror = null; voice.rec.onresult = null; voice.rec.onstart = null; voice.rec.abort(); } catch (e) {}
      voice.rec = null;
    }
    voice.listening = false;
    setMic(false);
    mask.setAttribute('hidden', '');
    document.body.classList.remove('modal-open');
    var f = voice.lastFocus;
    voice.lastFocus = null;
    if (f && f.focus) { try { f.focus(); } catch (e) {} }
  }
  function startListen() {
    var errEl = byId('voiceErr');
    errEl.textContent = '';
    if (!SR) { errEl.textContent = '这个浏览器不支持语音听写，请用 Chrome / Edge，或者直接打字下指令。'; return; }
    if (voice.listening && voice.rec) { try { voice.rec.stop(); } catch (e) {} return; }
    var rec;
    try { rec = new SR(); } catch (e) { errEl.textContent = '没能启动语音听写，请直接打字。'; return; }
    rec.lang = 'zh-CN';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    voice.rec = rec;
    voice.finalText = '';
    rec.onstart = function () {
      voice.listening = true; setMic(true);
      byId('voiceLive').textContent = '正在听… 请说一条指令（例如：打开排班）。';
    };
    rec.onresult = function (ev) {
      var interim = '', final = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (r.isFinal) final += r[0].transcript; else interim += r[0].transcript;
      }
      if (interim) byId('voiceLive').textContent = '听到：' + interim;
      if (final) {
        voice.finalText = final;
        byId('voiceLive').textContent = '听到：' + final;
        try { rec.stop(); } catch (e) {}
      }
    };
    rec.onerror = function (ev) {
      voice.listening = false; setMic(false);
      var map = {
        'not-allowed': '浏览器没有拿到麦克风权限。请在地址栏允许麦克风，或直接打字。',
        'service-not-allowed': '当前浏览器没有允许语音识别服务；请直接打字。',
        'no-speech': '没听到内容，可以再试一次，或直接打字。',
        'network': '语音识别需要联网，网络不可用时请直接打字。',
        'audio-capture': '没有找到麦克风，请检查设备。',
        'aborted': '已停止听写。'
      };
      errEl.textContent = map[ev.error] || ('语音识别出错（' + ev.error + '）；可以再试一次或直接打字。');
    };
    rec.onend = function () {
      voice.listening = false; setMic(false);
      var t = voice.finalText;
      voice.finalText = '';
      voice.rec = null;
      if (t) executeCommand(t, '语音');
    };
    try { rec.start(); } catch (e) { errEl.textContent = '没能启动听写，请再点一次，或直接打字。'; }
  }
  function voiceFail(msg) {
    var mask = byId('voiceMask');
    if (!mask.hasAttribute('hidden')) byId('voiceErr').textContent = msg;
    toast(msg);
    return false;
  }
  function executeCommand(text, how) {
    text = String(text || '').trim();
    if (!text) return false;
    var cmd = E.parseCommand(text);
    if (cmd.type === 'none' || cmd.type === 'unknown') {
      return voiceFail('没听懂「' + text + '」。可以试试：打开排班、开始上岗、结束上岗、大字、看结算。');
    }
    if (cmd.type === 'close') { closeVoice(); return true; }
    if (cmd.type === 'view') {
      closeVoice();
      showView(cmd.view);
      addLog(how === '语音' ? '语音指令' : '文字指令', '打开' + VIEW_LABEL[cmd.view]);
      announce('已打开：' + VIEW_LABEL[cmd.view]);
      return true;
    }
    if (cmd.type === 'read') {
      closeVoice();
      addLog(how === '语音' ? '语音指令' : '文字指令', '朗读本页');
      window.setTimeout(readPage, 90);
      return true;
    }
    if (cmd.type === 'font') {
      var cur = S.st.settings.font || 'std';
      var nf = cmd.dir === 0 ? 'std' : E.nextFont(cur, cmd.dir);
      applyFont(nf);
      addLog(how === '语音' ? '语音指令' : '文字指令', '调整字号为' + E.FONT_LABELS[nf]);
      addLog('调整字号', E.FONT_LABELS[nf]);
      closeVoice();
      announce('字号已调为' + E.FONT_LABELS[nf]);
      toast('字号 · ' + E.FONT_LABELS[nf]);
      return true;
    }
    if (cmd.type === 'reroll') {
      closeVoice();
      addLog(how === '语音' ? '语音指令' : '文字指令', '换一版排班');
      doReroll();
      return true;
    }
    if (cmd.type === 'clock-start') {
      closeVoice();
      addLog(how === '语音' ? '语音指令' : '文字指令', '开始上岗');
      startWork();
      return true;
    }
    if (cmd.type === 'clock-stop') {
      closeVoice();
      addLog(how === '语音' ? '语音指令' : '文字指令', '结束上岗');
      stopWork();
      return true;
    }
    return voiceFail('这条指令现在用不了。');
  }


  /* ---------- 设置：品牌 / 参数 / 换数据 / 一键整包（DIY） ---------- */
  function normalizeSettings(st) {
    var s = st.settings || (st.settings = {});
    if (!s.font) s.font = 'std';
    if (!s.brand) s.brand = '同频 · 远程上岗台';
    if (!s.unit) s.unit = '数命 SPU 社区';
    if (!s.logo) s.logo = '同';
    if (!/^#[0-9a-fA-F]{6}$/.test(s.primary || '')) s.primary = '#2c6b60';
    if (!s.headline) s.headline = '这一周，谁在什么时候上线。';
    if (typeof s.grace !== 'number' || !isFinite(s.grace)) s.grace = 0;
    if (!/^\d{4,8}$/.test(s.pin || '')) s.pin = '3400';
    return s;
  }
  function shade(hex, f) {
    var m = /^#([0-9a-fA-F]{6})$/.exec(hex || '');
    if (!m) return hex;
    var n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var a = function (v) { return Math.max(0, Math.min(255, Math.round(v + (f < 0 ? v * f : (255 - v) * f)))); };
    return '#' + [a(r), a(g), a(b)].map(function (v) { return pad2(v.toString(16)); }).join('');
  }
  function applyBrand() {
    if (!S.st) return;
    var s = normalizeSettings(S.st);
    var bn = byId('brandName'); if (bn) bn.textContent = s.brand;
    var bs = byId('brandSeal'); if (bs) bs.textContent = s.logo;
    var bb = byId('brandBtn'); if (bb) bb.setAttribute('aria-label', s.brand + '，回到排班');
    document.title = s.brand + ' — 助残机器人咖啡厅排班与计时';
    try {
      document.documentElement.style.setProperty('--teal', s.primary);
      document.documentElement.style.setProperty('--teal-deep', shade(s.primary, -0.28));
      document.documentElement.style.setProperty('--teal-soft', shade(s.primary, 0.86));
    } catch (e) {}
    var hs = byId('h-schedule'); if (hs) hs.textContent = s.headline;
    var n = E.EMPLOYEES.length;
    var fb = byId('footBrand'); if (fb) fb.textContent = s.brand + '｜' + n + ' 位虚拟员工均为虚构演示设定 · 只有排班所需字段';
    var fu = byId('footUnit'); if (fu) fu.textContent = s.unit + ' · SAIG T06 赛席 · B60 · 本地运行，数据留在本机';
    var hp = byId('h-people'); if (hp) hp.textContent = n + ' 位伙伴，' + n + ' 种顺手的方式。';
    var chip = byId('diyChip'); if (chip) chip.style.background = s.primary;
  }
  function setDiyMsg(msg, ok) {
    var el = byId('diyMsg'); if (!el) return;
    el.textContent = msg || '';
    el.className = 'diy-msg' + (ok === true ? ' ok' : ok === false ? ' bad' : '');
  }
  function diyDefaults() {
    return { brand: '同频 · 远程上岗台', unit: '数命 SPU 社区', logo: '同', primary: '#2c6b60', headline: '这一周，谁在什么时候上线。', grace: 0, pin: '3400' };
  }
  function isDefaultStaff(staff) {
    try { return JSON.stringify(staff) === JSON.stringify(E.defaultStaff()); } catch (e) { return false; }
  }
  function renderDiy() {
    if (!S.st) return;
    var s = normalizeSettings(S.st);
    var set = function (id, v) { var el = byId(id); if (el && document.activeElement !== el) el.value = v; };
    set('diyBrand', s.brand); set('diyUnit', s.unit); set('diyLogo', s.logo); set('diyPrimary', s.primary);
    set('diyHeadline', s.headline); set('diyGrace', s.grace); set('diyPin', s.pin);
    var chip = byId('diyChip'); if (chip) chip.style.background = s.primary;
    var sum = byId('diyStaffSummary');
    if (sum) sum.textContent = '当前名册：' + E.EMPLOYEES.length + ' 位' + (isDefaultStaff(S.st.staff) ? '（演示名册）' : '（企业导入名册）');
    var sc = byId('diySchedSummary');
    if (sc) {
      var v = E.validateSchedule(S.st.schedules[S.st.weekStart] || []);
      sc.textContent = '本周排班：' + v.filled + ' / ' + v.required + ' 个岗位，' + v.errors.length + ' 个冲突' + (v.ok ? '。' : '（' + (v.errors[0] || ('还缺 ' + v.gaps.length + ' 个岗位')) + '）');
    }
  }
  function applyLiveSettings() {
    var s = S.st.settings;
    var b = byId('diyBrand').value.trim(), u = byId('diyUnit').value.trim(), l = byId('diyLogo').value.trim();
    var p = byId('diyPrimary').value.trim(), h = byId('diyHeadline').value.trim();
    if (b) s.brand = b.slice(0, 24); else s.brand = '同频 · 远程上岗台';
    if (u) s.unit = u.slice(0, 30); else s.unit = '数命 SPU 社区';
    if (l) s.logo = l.slice(0, 2); else s.logo = '同';
    if (/^#[0-9a-fA-F]{6}$/.test(p)) s.primary = p;
    if (h) s.headline = h.slice(0, 32); else s.headline = '这一周，谁在什么时候上线。';
    save(); applyBrand();
  }
  function saveDiySettings() {
    var s = S.st.settings, gEl = byId('diyGrace'), pEl = byId('diyPin');
    var g = Number(gEl.value);
    if (!/^\d+$/.test(String(gEl.value).trim()) || g < 0 || g > 30) {
      setDiyMsg('迟到 / 早退容差要是 0–30 的整数分钟，未保存。', false); gEl.focus(); return;
    }
    if (!/^\d{4,8}$/.test(String(pEl.value).trim())) {
      setDiyMsg('管理员 PIN 要是 4–8 位数字，未保存。', false); pEl.focus(); return;
    }
    applyLiveSettings();
    s.grace = g; s.pin = String(pEl.value).trim();
    save(); renderAll(); renderDiy();
    addLog('保存设置', '品牌「' + s.brand + '」· 单位「' + s.unit + '」· 主色 ' + s.primary + ' · 容差 ' + s.grace + ' 分钟');
    setDiyMsg('已保存并生效：刷新页面后仍然保留。', true);
    toast('设置已保存'); announce('设置已保存并生效。');
  }
  function resetDiySettings() {
    var d = diyDefaults(), s = S.st.settings;
    s.brand = d.brand; s.unit = d.unit; s.logo = d.logo; s.primary = d.primary; s.headline = d.headline; s.grace = d.grace; s.pin = d.pin;
    save(); applyBrand(); renderAll(); renderDiy();
    addLog('恢复默认设置', '品牌、单位、Logo、主色、标题、容差与 PIN 已恢复默认');
    setDiyMsg('已恢复默认外观与参数；名册和记录没有改动。', true);
    toast('已恢复默认设置');
  }
  function regenerateWithStaff() {
    var st = S.st, ws = st.weekStart, last = E.addDays(ws, -7);
    var cur = E.scheduleFor(ws, st.seeds[ws] || 7).schedule;
    var prev = E.scheduleFor(last, st.seeds[last] || 3).schedule;
    st.schedules[ws] = cur; st.schedules[last] = prev;
    st.records = E.seededRecords(last, prev);
    st.trainings = E.seededTrainings(ws);
    st.activeWork = null; st.activeTraining = null;
    S.clockEmp = null; S.trainEmp = null;
    save();
  }
  function exportStaffSample() {
    var csv = E.staffToCsv(S.st.staff || E.defaultStaff());
    downloadText('名册样表-上岗台.csv', csv, 'text/csv;charset=utf-8');
    addLog('下载名册样表', '当前名册 ' + E.EMPLOYEES.length + ' 人');
    setDiyMsg('样表已下载：用 Excel 打开，按列填好后保存为 CSV（UTF-8），再回到这里导入。', true);
    toast('已下载名册样表');
  }
  function csvErrHtml(errors) {
    return '<ul>' + errors.slice(0, 30).map(function (e) {
      return '<li>' + (e.row ? '第 ' + e.row + ' 行 · ' : '') + '<b>' + esc(e.field || '文件') + '</b>：' + esc(e.msg) + '</li>';
    }).join('') + '</ul>' + (errors.length > 30 ? '<p>另有 ' + (errors.length - 30) + ' 处问题未列出。</p>' : '');
  }
  function importStaffText(text, fileName) {
    var err = byId('diyCsvErr');
    var res = E.parseStaffCsv(text);
    if (!res.ok) {
      if (err) { err.innerHTML = '<p class="diy-err-h">导入失败，原有名册与记录一点没动：</p>' + csvErrHtml(res.errors); err.removeAttribute('hidden'); }
      setDiyMsg('导入失败：' + res.errors.length + ' 处问题，原数据未改动。请按上面的行号和字段改好再导入。', false);
      addLog('导入名册失败', (fileName || 'CSV') + ' · ' + res.errors.length + ' 处问题，未改动数据');
      announce('导入失败，共 ' + res.errors.length + ' 处格式问题，原数据未改动。');
      return false;
    }
    if (err) { err.setAttribute('hidden', ''); err.innerHTML = ''; }
    E.setStaff(res.staff);
    S.st.staff = res.staff;
    regenerateWithStaff();
    var v = E.validateSchedule(S.st.schedules[S.st.weekStart] || []);
    applyBrand(); renderAll(); renderDiy();
    var msg = '已导入 ' + res.staff.length + ' 位员工（' + (fileName || 'CSV') + '）；本周排班 ' + v.filled + '/' + v.required + ' 岗位、' + v.errors.length + ' 个冲突。';
    setDiyMsg(msg, true);
    addLog('导入名册', fileName || 'CSV' + ' · ' + res.staff.length + ' 人 · 排班 ' + v.filled + '/' + v.required);
    toast('已导入 ' + res.staff.length + ' 位员工');
    announce(msg);
    return true;
  }
  function restoreDefaultStaff() {
    var d = E.defaultStaff();
    E.setStaff(d); S.st.staff = d;
    regenerateWithStaff();
    applyBrand(); renderAll(); renderDiy();
    setDiyMsg('已恢复 20 位演示伙伴，排班、考勤与培训也回到演示数据。', true);
    addLog('恢复演示名册', '20 位虚拟员工');
    toast('已恢复演示名册');
  }
  function buildPackReport(curV, sum) {
    var st = S.st, s = st.settings, ws = st.weekStart, last = E.addDays(ws, -7);
    var L = [];
    L.push('# ' + s.brand + ' · 一周上岗整包');
    L.push('');
    L.push('- 单位：' + s.unit);
    L.push('- 生成时间：' + stamp(Date.now()));
    L.push('- 本周：' + E.weekRangeText(ws) + '；上周：' + E.weekRangeText(last));
    L.push('- 名册：' + E.EMPLOYEES.length + ' 位（' + (isDefaultStaff(st.staff) ? '演示名册' : '企业导入名册') + '）');
    L.push('- 排班校验：' + curV.filled + ' / ' + curV.required + ' 个岗位，' + curV.errors.length + ' 个冲突' + (curV.ok ? '（通过）' : '（有缺口或冲突）'));
    L.push('- 上周应结：' + E.fmtMoney(sum.totals.cents) + '（' + sum.totals.records + ' 条 · ' + sum.totals.minutes + ' 分钟 · 培训 ' + sum.totals.trainingMinutes + ' 分钟不计薪）');
    L.push('');
    L.push('## 一、名册');
    L.push('');
    L.push('| 编号 | 姓名 | 时薪 | 周上限 | 岗位技能 | 可工作时段 |');
    L.push('|---|---|---|---|---|---|');
    E.EMPLOYEES.forEach(function (e) {
      L.push('| ' + e.id + ' | ' + e.name + ' | ' + e.rate + ' | ' + e.maxShifts + ' | ' + e.roles.map(function (r) { return E.ROLES[r].name; }).join('、') + ' | ' + e.availText + ' |');
    });
    L.push('');
    L.push('## 二、本周排班（' + (st.schedules[ws] || []).length + ' 条）');
    L.push('');
    L.push('| 日期 | 星期 | 时段 | 岗位 | 编号 | 姓名 |');
    L.push('|---|---|---|---|---|---|');
    (st.schedules[ws] || []).forEach(function (a) {
      var e = E.emp(a.empId), b = E.BLOCKS[a.block];
      L.push('| ' + E.addDays(ws, a.day - 1) + ' | ' + E.DAY_NAMES[a.day - 1] + ' | ' + b.start + '–' + b.end + ' | ' + E.ROLES[a.role].name + ' | ' + a.empId + ' | ' + (e ? e.name : '') + ' |');
    });
    L.push('');
    L.push('## 三、上周结算（' + E.weekRangeText(last) + '）');
    L.push('');
    L.push('| 编号 | 姓名 | 时薪 | 排班 | 出勤 | 分钟 | 应结 | 迟到 | 早退 | 超班 |');
    L.push('|---|---|---|---|---|---|---|---|---|---|');
    sum.rows.forEach(function (r) {
      L.push('| ' + r.empId + ' | ' + r.name + ' | ' + r.rate.toFixed(2) + ' | ' + r.scheduledShifts + ' | ' + r.records + ' | ' + r.minutes + ' | ' + E.fmtMoney(r.cents) + ' | ' + r.late + ' | ' + r.early + ' | ' + r.extra + ' |');
    });
    L.push('| 合计 |  |  | ' + sum.totals.scheduledShifts + ' | ' + sum.totals.records + ' | ' + sum.totals.minutes + ' | ' + E.fmtMoney(sum.totals.cents) + ' |  |  |  |');
    L.push('');
    L.push('> 计费：每条按 分钟 ÷ 60 × 时薪 四舍五入到分，再逐条相加；迟到 / 早退容差 ' + (s.grace || 0) + ' 分钟，标记不改金额；培训不计薪。');
    L.push('');
    L.push('## 四、最近使用记录');
    L.push('');
    S.logs.slice(0, 20).forEach(function (x) { L.push('- ' + logTime(x.t) + ' · ' + x.kind + ' · ' + x.note); });
    return L.join('\n');
  }
  function oneClickPack(ev) {
    var btn = ev && ev.currentTarget;
    if (btn && btn.getAttribute('data-busy') === '1') return;
    if (btn) { btn.setAttribute('data-busy', '1'); btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    setDiyMsg('正在生成本周排班、考勤与结算…', null);
    window.setTimeout(function () {
      try {
        var st = S.st, ws = st.weekStart, last = E.addDays(ws, -7);
        var cur = st.schedules[ws] || [], v = E.validateSchedule(cur);
        if (!v.ok) {
          var base = st.seeds[ws] || 7;
          for (var k = 0; k < 40; k++) {
            var cand = E.scheduleFor(ws, base + k).schedule, vv = E.validateSchedule(cand);
            if (vv.ok || vv.filled > v.filled) { cur = cand; v = vv; st.seeds[ws] = base + k; break; }
          }
          st.schedules[ws] = cur;
        }
        if (!st.schedules[last] || !st.schedules[last].length) {
          st.schedules[last] = E.scheduleFor(last, st.seeds[last] || 3).schedule;
        }
        var lastDates = E.weekDates(last);
        var hasLast = (st.records || []).some(function (r) { return lastDates.indexOf(r.date) >= 0; });
        if (!hasLast) st.records = (st.records || []).concat(E.seededRecords(last, st.schedules[last]));
        save();
        var sum = E.settle(last, st.records, st.schedules[last], st.trainings, st.settings.grace);
        var md = buildPackReport(v, sum);
        downloadText('上岗台整包-' + ws + '.md', md, 'text/markdown;charset=utf-8');
        var msg = '整包已生成并下载：排班 ' + v.filled + '/' + v.required + ' 岗位、' + v.errors.length + ' 冲突；上周结算 ' + sum.totals.records + ' 条、' + E.fmtMoney(sum.totals.cents) + '。';
        addLog('一键生成整包', '排班 ' + v.filled + '/' + v.required + ' · 名册 ' + E.EMPLOYEES.length + ' 人 · 上周应结 ' + E.fmtMoney(sum.totals.cents));
        renderAll(); renderDiy();
        setDiyMsg(msg, true);
        toast('一键整包已下载');
        announce(msg);
      } catch (e) {
        setDiyMsg('生成中断：' + (e && e.message ? e.message : e) + '。数据没有损坏，可以再点一次重试。', false);
      }
      if (btn) { btn.removeAttribute('data-busy'); btn.removeAttribute('aria-busy'); btn.disabled = false; }
    }, 30);
  }
  function clearAllLocal() {
    var pin = (byId('diyPinConfirm') || {}).value || '';
    pin = String(pin).trim();
    if (!pin) { setDiyMsg('先在上面的「清空本机数据」框里输入管理员 PIN（默认 3400）。', false); return; }
    if (pin !== S.st.settings.pin) { setDiyMsg('PIN 不对，没有清空任何数据。', false); announce('PIN 不正确，未清空数据。'); return; }
    try { localStorage.removeItem(LOG_KEY); } catch (e) {}
    resetDemo();
    setDiyMsg('已清空本机数据并恢复默认（名册、品牌、记录与 PIN 全部重置）。', true);
    addLog('清空本机数据', '管理员 PIN 验证通过');
  }


  /* ---------- 今天的新发现 · 快捷键地图 · 使用足迹 ---------- */
  var DISC_KEY = 'saig34.discover.v1';
  var USE_KEY = 'saig34.usage.v1';
  function loadDisc() { try { var n = parseInt(localStorage.getItem(DISC_KEY) || '0', 10); return isFinite(n) && n >= 0 ? n : 0; } catch (e) { return 0; } }
  function saveDisc(i) { try { localStorage.setItem(DISC_KEY, String(i)); } catch (e) {} }
  var DISC = [
    { t: '一键整包：点一下，把本周排班、上周结算、名册和最近使用记录合成一份 Markdown 下载。', label: '生成整包', run: function () { oneClickPack({ currentTarget: byId('btnOneClick') }); } },
    { t: '排班想换一批人不用重来：工具栏「换一版排班」换一个种子，仍然 63/63、0 冲突。', label: '换一版', run: function () { doReroll(); } },
    { t: '在「设置」里导入你们自己的名册 CSV，排班、考勤、结算一起换成你们的员工；列错了会指出第几行哪个字段。', label: '去设置', run: function () { go('diy'); } },
    { t: '不想用鼠标：按 ? 打开快捷键地图，数字 1–7 切页面、V 开语音、+ 和 − 调字号。', label: '打开地图', run: function () { openKeys(); } },
    { t: '迟到、早退的标记容差可以改：设置 → 迟到 / 早退标记容差，0–30 分钟，金额仍按实际分钟算。', label: '去设置', run: function () { go('diy'); var el = byId('diyGrace'); if (el) el.focus(); } },
    { t: '再小的屏幕也能读：字号 A− / A+ 三档（16 / 18 / 20），Tab 可以走遍每个按钮，焦点有粗描边。', label: '放大字', run: function () { if (S.st.settings.font !== 'xl') changeFont(1); } },
    { t: '语音也能上岗：点「语音指令」说「开始上岗」「结束上岗」，不用切页面找按钮。', label: '打开语音', run: function () { openVoice(); } }
  ];
  function renderDiscover() {
    var t = byId('discoverText'), a = byId('btnDiscoverAct'); if (!t) return;
    var i = S.discIdx % DISC.length; if (i < 0) i += DISC.length;
    t.textContent = DISC[i].t;
    if (a) a.textContent = DISC[i].label || '试一试';
  }
  function nextDiscover() {
    S.discIdx = (S.discIdx + 1) % DISC.length; saveDisc(S.discIdx); renderDiscover();
    announce('新发现：' + DISC[S.discIdx].t);
  }
  function actDiscover() {
    var i = S.discIdx % DISC.length; if (i < 0) i += DISC.length;
    try { DISC[i].run(); } catch (e) {}
  }

  function loadUsage() {
    try { var u = JSON.parse(localStorage.getItem(USE_KEY) || 'null'); if (u && Array.isArray(u.days)) return { days: u.days.slice(-60), opens: +u.opens || 0, actions: +u.actions || 0 }; } catch (e) {}
    return { days: [], opens: 0, actions: 0 };
  }
  function saveUsage() { try { localStorage.setItem(USE_KEY, JSON.stringify(S.usage)); } catch (e) {} }
  function isoToday() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function markVisit() {
    if (!S.usage) S.usage = loadUsage();
    var u = S.usage, d = E.todayISO();
    if (u.days.indexOf(d) < 0) u.days.push(d);
    u.opens++; saveUsage(); renderUsage();
  }
  function bumpAction() { if (!S.usage) return; S.usage.actions++; saveUsage(); renderUsage(); }
  function renderUsage() {
    var el = byId('usageLine'); if (!el || !S.usage) return;
    var days = S.usage.days || [], streak = 0, d = new Date();
    var key = E.todayISO();
    for (var k = 0; k < 400; k++) {
      if (days.indexOf(key) >= 0) { streak++; var p = new Date(key + 'T12:00:00'); p.setDate(p.getDate() - 1); key = p.getFullYear() + '-' + pad2(p.getMonth() + 1) + '-' + pad2(p.getDate()); }
      else break;
    }
    el.textContent = '已使用 ' + days.length + ' 天（连续 ' + streak + ' 天） · 本机操作 ' + S.usage.actions + ' 次 · 按 ? 看快捷键';
  }

  var keyReturnFocus = null;
  function openKeys() {
    var m = byId('keyMask'); if (!m) return;
    keyReturnFocus = document.activeElement;
    m.removeAttribute('hidden');
    var d = m.querySelector('.key-dialog'); if (d) { try { d.focus(); } catch (e) {} }
    announce('快捷键与功能地图已打开，按 Esc 关闭。');
  }
  function closeKeys() {
    var m = byId('keyMask'); if (!m || m.hasAttribute('hidden')) return;
    m.setAttribute('hidden', '');
    if (keyReturnFocus && keyReturnFocus.focus) { try { keyReturnFocus.focus(); } catch (e) {} }
    keyReturnFocus = null;
  }
  function toggleKeys() { var m = byId('keyMask'); if (!m) return; if (m.hasAttribute('hidden')) openKeys(); else closeKeys(); }
  function isEditable(el) {
    if (!el) return false;
    var tag = (el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
  }
  function onGlobalKey(ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var km = byId('keyMask'), vm = byId('voiceMask');
    var kmOpen = km && !km.hasAttribute('hidden'), vmOpen = vm && !vm.hasAttribute('hidden');
    if (ev.key === 'Escape') { if (kmOpen) { ev.preventDefault(); closeKeys(); } return; }
    if (kmOpen) {
      if (ev.key === '?' || ev.key === '？') { ev.preventDefault(); closeKeys(); }
      return;
    }
    if (ev.key === '?' || ev.key === '？') {
      if (isEditable(ev.target)) return;
      ev.preventDefault(); openKeys(); return;
    }
    if (vmOpen || isEditable(ev.target)) return;
    var k = ev.key;
    if (k >= '1' && k <= '7') { var v = VIEWS[parseInt(k, 10) - 1]; if (v) { ev.preventDefault(); go(v); } return; }
    if (k === 'r' || k === 'R') { ev.preventDefault(); doReroll(); return; }
    if (k === 'v' || k === 'V') { ev.preventDefault(); openVoice(); return; }
    if (k === '+' || k === '=') { ev.preventDefault(); changeFont(1); return; }
    if (k === '-' || k === '_') { ev.preventDefault(); changeFont(-1); return; }
  }
  function bindDiscovery() {
    var nb = byId('btnDiscoverNext'), ab = byId('btnDiscoverAct');
    if (nb) nb.addEventListener('click', nextDiscover);
    if (ab) ab.addEventListener('click', actDiscover);
    var kc = byId('btnKeyClose'); if (kc) kc.addEventListener('click', closeKeys);
    var km = byId('keyMask');
    if (km) km.addEventListener('click', function (ev) { if (ev.target === km) closeKeys(); });
    document.addEventListener('keydown', onGlobalKey);
  }

  /* ---------- 重置 ---------- */

  function resetDemo() {
    stopSpeaking();
    try { localStorage.removeItem(E.STORE_KEY); } catch (e) {}
    E.setStaff(E.defaultStaff());
    S.st = E.makeInitialState(E.todayISO());
    normalizeSettings(S.st);
    S.logs = []; saveLogs();
    S.schedView = 'slot'; S.settleWeek = 'last'; S.clockEmp = null; S.trainEmp = 'E02';
    S.st.schedView = 'slot'; S.st.settleWeek = 'last';
    applyFont('std', true);
    applyBrand();
    save();
    renderAll();
    showView('schedule');
    renderDiy();
    announce('演示数据已重置为今天。');
    toast('已重置演示数据');
  }
  function renderAll() {
    renderSchedule();
    renderClock();
    renderTraining();
    renderSettle();
    renderPeople();
    renderLogs();
  }

  /* ---------- tick ---------- */
  function tick() {
    if (!S.st) return;
    if (S.st.activeWork) {
      var el = byId('clockBig');
      if (el) el.textContent = E.elapsedClock(Date.now() - S.st.activeWork.startTs);
    }
    if (S.st.activeTraining) {
      var tl = byId('trainClock');
      if (tl) tl.textContent = E.elapsedClock(Date.now() - S.st.activeTraining.startTs);
    }
  }

  /* ---------- 事件 ---------- */
  var bound = false;
  function bind() {
    if (bound) return;
    bound = true;
    $$('#nav [data-go]').forEach(function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-go')); });
    });
    byId('brandBtn').addEventListener('click', function () { go('schedule'); });

    $$('[data-schedview]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-schedview');
        S.schedView = v; S.st.schedView = v; save(); renderSchedule();
        announce('已切换为' + (v === 'slot' ? '按班次' : '按伙伴') + '查看。');
      });
    });
    byId('btnReroll').addEventListener('click', doReroll);
    byId('btnSchCsv').addEventListener('click', exportScheduleCsv);
    byId('btnSchPrint').addEventListener('click', function () { printView('排班表'); });

    byId('clockEmp').addEventListener('change', function () {
      if (S.st.activeWork) { renderClock(); return; }
      S.clockEmp = byId('clockEmp').value;
      renderClock();
      var e = E.emp(S.clockEmp);
      if (e) announce('已选择：' + e.name);
    });
    byId('todayRoster').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-emp]') : null;
      if (!b) return;
      if (S.st.activeWork) { toast('结束当前计时后再切换伙伴。'); return; }
      S.clockEmp = b.getAttribute('data-emp');
      renderClock();
      var e = E.emp(S.clockEmp);
      if (e) announce('已选择：' + e.name);
    });
    byId('btnClockStart').addEventListener('click', startWork);
    byId('btnClockStop').addEventListener('click', stopWork);
    byId('manualForm').addEventListener('submit', submitManual);

    byId('trainEmp').addEventListener('change', function () {
      if (S.st.activeTraining) { renderTraining(); return; }
      S.trainEmp = byId('trainEmp').value; renderTraining();
      var e = E.emp(S.trainEmp);
      if (e) announce('已选择：' + e.name);
    });
    byId('courseGrid').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-course]') : null;
      if (!b || b.disabled) return;
      startTraining(b.getAttribute('data-course'));
    });
    byId('trainActive').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('#btnTrainStop') : null;
      if (b) stopTraining();
    });

    $$('[data-settle]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.settleWeek = b.getAttribute('data-settle');
        S.st.settleWeek = S.settleWeek; save(); renderSettle();
        announce('已切换到' + (S.settleWeek === 'last' ? '上周演示考勤' : '本周实时记录') + '。');
      });
    });
    byId('btnSettleCsv').addEventListener('click', exportSettleCsv);
    byId('btnSettlePrint').addEventListener('click', function () {
      if (S.settleWeek === 'last') printView('上周结算');
      else printView('本周结算');
    });

    byId('btnFontDown').addEventListener('click', function () { changeFont(-1); });
    byId('btnFontUp').addEventListener('click', function () { changeFont(1); });
    byId('btnRead').addEventListener('click', readPage);
    byId('btnVoice').addEventListener('click', openVoice);

    byId('btnClearLogs').addEventListener('click', function () {
      S.logs = []; saveLogs(); renderLogs();
      announce('使用记录已清空。'); toast('使用记录已清空');
    });
    byId('btnReset').addEventListener('click', resetDemo);

    /* DIY 设置：品牌与参数即时预览 */
    ['diyBrand', 'diyUnit', 'diyLogo', 'diyPrimary', 'diyHeadline'].forEach(function (id) {
      var el = byId(id); if (!el) return;
      el.addEventListener('input', function () { applyLiveSettings(); });
    });
    $$('.swatch[data-color]').forEach(function (b) {
      b.addEventListener('click', function () {
        var el = byId('diyPrimary'); if (el) el.value = b.getAttribute('data-color');
        applyLiveSettings();
      });
    });
    byId('btnDiySave').addEventListener('click', saveDiySettings);
    byId('btnDiyReset').addEventListener('click', resetDiySettings);
    byId('btnDiySample').addEventListener('click', exportStaffSample);
    byId('diyCsvFile').addEventListener('change', function () {
      var inp = byId('diyCsvFile');
      var f = inp.files && inp.files[0];
      if (!f) { S.pendingCsv = null; return; }
      if (f.size > 512 * 1024) { setDiyMsg('文件超过 512 KB，请精简到 200 人以内再导入。', false); S.pendingCsv = null; return; }
      var rd = new FileReader();
      rd.onload = function () { S.pendingCsv = { name: f.name, text: String(rd.result || '') }; setDiyMsg('已选择 ' + f.name + '，点「导入名册」开始校验。', null); };
      rd.onerror = function () { S.pendingCsv = null; setDiyMsg('读不了这个文件，请确认它是 CSV。', false); };
      rd.readAsText(f, 'utf-8');
    });
    byId('btnDiyImport').addEventListener('click', function () {
      if (!S.pendingCsv) { setDiyMsg('先在「选择 CSV 文件」选一份名册（没有名册就点「下载样表」）。', false); return; }
      importStaffText(S.pendingCsv.text, S.pendingCsv.name);
    });
    byId('btnDiyRestoreStaff').addEventListener('click', restoreDefaultStaff);
    byId('btnDiyClear').addEventListener('click', clearAllLocal);
    ['btnOneClick', 'btnOneClickDiy'].forEach(function (id) { var el = byId(id); if (el) el.addEventListener('click', oneClickPack); });

    byId('btnMic').addEventListener('click', startListen);
    byId('btnVoiceClose').addEventListener('click', closeVoice);
    byId('voiceForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var inp = byId('voiceInput');
      var t = inp.value.trim();
      if (!t) { byId('voiceErr').textContent = '先说或写一条指令，例如：打开排班。'; return; }
      byId('voiceErr').textContent = '';
      executeCommand(t, '打字');
    });
    byId('voiceChips').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-cmd]') : null;
      if (!b) return;
      byId('voiceErr').textContent = '';
      executeCommand(b.getAttribute('data-cmd'), '打字');
    });
    byId('voiceMask').addEventListener('click', function (ev) {
      if (ev.target === byId('voiceMask')) closeVoice();
    });
    document.addEventListener('keydown', function (ev) {
      var mask = byId('voiceMask');
      if (!mask || mask.hasAttribute('hidden')) return;
      if (ev.key === 'Escape') { ev.preventDefault(); closeVoice(); return; }
      if (ev.key === 'Tab') {
        var dlg = mask.querySelector('.voice-dialog');
        var f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', dlg).filter(function (el) {
          return !el.disabled && el.offsetParent !== null;
        });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
        else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- 启动 ---------- */
  function boot() {
    S.logs = loadLogs();
    var q = new URLSearchParams(location.search);
    var dateParam = q.get('date');
    if (!E.validISO(dateParam)) dateParam = null;
    var raw = null;
    if (q.get('reset') !== '1') {
      try { raw = JSON.parse(localStorage.getItem(E.STORE_KEY) || 'null'); } catch (e) {}
    }
    var st = (raw && raw.v === 1 && raw.schedules && raw.settings && raw.weekStart) ? raw : null;
    var base = dateParam || E.todayISO();
    if (!st) st = E.makeInitialState(base);
    else if (dateParam) {
      if (st.today !== dateParam || st.weekStart !== E.weekStartOf(dateParam)) st = E.makeInitialState(dateParam);
    } else {
      var now = E.todayISO();
      if (st.today !== now) {
        if (E.weekStartOf(now) === st.weekStart) st.today = now;
        else st = E.makeInitialState(now);
      }
    }
    if (!st.schedules) st.schedules = {};
    if (!st.seeds) st.seeds = {};
    if (!st.settings) st.settings = { font: 'std' };
    if (!st.records) st.records = [];
    if (!st.trainings) st.trainings = [];
    if (!st.schedules[st.weekStart]) {
      var r = E.scheduleFor(st.weekStart, st.seeds[st.weekStart] || 7);
      st.schedules[st.weekStart] = r.schedule; st.seeds[st.weekStart] = st.seeds[st.weekStart] || 7;
    }
    var last = E.addDays(st.weekStart, -7);
    if (!st.schedules[last]) {
      var rl = E.scheduleFor(last, st.seeds[last] || 3);
      st.schedules[last] = rl.schedule; st.seeds[last] = st.seeds[last] || 3;
    }
    if (!Array.isArray(st.staff) || !st.staff.length) st.staff = E.defaultStaff();
    E.setStaff(st.staff);
    normalizeSettings(st);
    S.st = st;
    S.schedView = st.schedView === 'partner' ? 'partner' : 'slot';
    S.settleWeek = st.settleWeek === 'cur' ? 'cur' : 'last';
    if (q.get('sched') === 'partner' || q.get('sched') === 'slot') { S.schedView = q.get('sched'); st.schedView = S.schedView; }
    if (q.get('settle') === 'cur' || q.get('settle') === 'last') { S.settleWeek = q.get('settle'); st.settleWeek = S.settleWeek; }
    var fq = q.get('font');
    if (E.FONTS.indexOf(fq) >= 0) st.settings.font = fq;
    var eq = q.get('emp');
    if (eq && E.emp(eq)) { S.trainEmp = eq; S.clockEmp = eq; } else { S.trainEmp = 'E02'; }

    applyFont(st.settings.font, true);
    applyBrand();
    bind();
    bindDiscovery();
    S.discIdx = loadDisc();
    S.usage = loadUsage();
    markVisit();
    renderAll();
    renderDiy();
    renderDiscover();
    var vq = q.get('view');
    if (VIEWS.indexOf(vq) < 0) vq = 'schedule';
    showView(vq, { noFocus: true });
    save();
    if (q.get('demo') === 'voice') window.setTimeout(openVoice, 80);
    if (q.get('demo') === 'manual') { var mb = byId('manualBox'); if (mb) mb.open = true; }
    window.setInterval(tick, 500);

    window.SAIG34 = {
      engine: E,
      state: function () {
        var sch = S.st.schedules[S.st.weekStart] || [];
        return {
          view: S.view, today: S.st.today, weekStart: S.st.weekStart, scheduleLen: sch.length,
          valid: E.validateSchedule(sch).ok, font: S.st.settings.font, schedView: S.schedView,
          settleWeek: S.settleWeek, activeWork: S.st.activeWork, activeTraining: S.st.activeTraining,
          records: S.st.records.length, trainings: S.st.trainings.length, logs: S.logs.length,
          voiceOpen: !byId('voiceMask').hasAttribute('hidden')
        };
      },
      validate: function () { return E.validateSchedule(S.st.schedules[S.st.weekStart] || []); },
      runCommand: function (text) { return executeCommand(text, '测试'); }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
