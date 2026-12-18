/* 同频 · 远程上岗台 — 纯本地数据与规则引擎（UMD）
 * 依赖：无。可在浏览器与 Node 中运行。
 * 说明：20 位员工均为虚构化名，数据只包含排班所需字段（化名、可用时段、岗位技能、时薪、上限）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShiftEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var STORE_KEY = 'saig34.state.v1';

  var DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  var DAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];

  var ROLE_LIST = ['order', 'robot', 'stock'];
  var ROLES = {
    order: { id: 'order', name: '点单接待', short: '点单', desc: '确认订单、说明取餐方式、回应排队顾客' },
    robot: { id: 'robot', name: '机器人操作', short: '机器人', desc: '远程操控咖啡机器人出品、巡检设备' },
    stock: { id: 'stock', name: '吧台补货', short: '补货', desc: '查看库存、提醒现场补货与台面清洁' }
  };

  var BLOCKS = [
    { start: '09:00', end: '12:00', name: '上午', minutes: 180 },
    { start: '12:00', end: '15:00', name: '下午', minutes: 180 },
    { start: '15:00', end: '18:00', name: '傍晚', minutes: 180 }
  ];

  var COURSES = [
    { id: 'safety', name: '安全与机器人操作', need: 30, desc: '急停、避让、异常上报；上岗前必学。' },
    { id: 'service', name: '服务与沟通', need: 30, desc: '点单确认、取餐提醒、投诉转人工。' },
    { id: 'privacy', name: '隐私与应急', need: 30, desc: '顾客信息保护与突发情况处置。' }
  ];

  /* 可用时段格式：'日:班次数字'，1/2/3 = 上午/下午/傍晚。
   * 每人每周 4 天可工作，按本人选择设定；每天最多 1 班；maxShifts 为每周最多班次。
   * 所有姓名均为虚构化名，不含电话、住址、证件号等任何真实个人信息。
   */
  var RAW_STAFF = [
    { id: 'E01', name: '林知夏', pref: '读屏优先', rate: 28, maxShifts: 4, roles: ['order', 'robot', 'stock'], av: '1:12,3:12,5:12,7:12' },
    { id: 'E02', name: '周明远', pref: '键盘优先', rate: 26, maxShifts: 4, roles: ['robot', 'stock'], av: '1:23,2:23,4:23,6:23' },
    { id: 'E03', name: '许安然', pref: '大字优先', rate: 25, maxShifts: 3, roles: ['order', 'stock'], av: '2:13,3:13,5:13,7:13' },
    { id: 'E04', name: '沈一禾', pref: '语音优先', rate: 27, maxShifts: 4, roles: ['order', 'robot'], av: '1:12,3:12,4:12,6:12' },
    { id: 'E05', name: '陈望舒', pref: '读屏 + 语音', rate: 28, maxShifts: 4, roles: ['robot', 'stock'], av: '2:23,4:23,5:23,7:23' },
    { id: 'E06', name: '罗小满', pref: '语音优先', rate: 24, maxShifts: 4, roles: ['order', 'robot', 'stock'], av: '1:13,3:13,5:13,6:13' },
    { id: 'E07', name: '唐可心', pref: '大字优先', rate: 29, maxShifts: 4, roles: ['order', 'robot'], av: '2:12,4:12,6:12,7:12' },
    { id: 'E08', name: '何清和', pref: '键盘优先', rate: 26, maxShifts: 4, roles: ['robot', 'stock'], av: '1:23,3:23,5:23,7:23' },
    { id: 'E09', name: '苏念', pref: '读屏优先', rate: 30, maxShifts: 3, roles: ['order', 'stock'], av: '1:13,2:13,4:13,6:13' },
    { id: 'E10', name: '方予安', pref: '朗读优先', rate: 25, maxShifts: 4, roles: ['order', 'robot'], av: '2:12,3:12,5:12,7:12' },
    { id: 'E11', name: '顾南乔', pref: '读屏 + 语音', rate: 27, maxShifts: 4, roles: ['order', 'robot', 'stock'], av: '1:23,3:23,4:23,6:23' },
    { id: 'E12', name: '陆遥遥', pref: '大字优先', rate: 23, maxShifts: 4, roles: ['order', 'stock'], av: '2:13,4:13,5:13,7:13' },
    { id: 'E13', name: '宋知意', pref: '键盘优先', rate: 30, maxShifts: 4, roles: ['order', 'robot'], av: '1:12,3:12,5:12,6:12' },
    { id: 'E14', name: '温言', pref: '语音优先', rate: 27, maxShifts: 4, roles: ['robot', 'stock'], av: '2:23,4:23,6:23,7:23' },
    { id: 'E15', name: '叶青禾', pref: '大字优先', rate: 26, maxShifts: 3, roles: ['order', 'stock'], av: '1:13,3:13,5:13,7:13' },
    { id: 'E16', name: '江晚晴', pref: '语音优先', rate: 24, maxShifts: 4, roles: ['order', 'robot', 'stock'], av: '1:12,2:12,4:12,6:12' },
    { id: 'E17', name: '云舒', pref: '读屏优先', rate: 29, maxShifts: 4, roles: ['robot', 'stock'], av: '2:23,3:23,5:23,7:23' },
    { id: 'E18', name: '白若溪', pref: '键盘优先', rate: 31, maxShifts: 4, roles: ['order', 'stock'], av: '1:13,3:13,4:13,6:13' },
    { id: 'E19', name: '程星野', pref: '读屏 + 语音', rate: 25, maxShifts: 4, roles: ['order', 'robot'], av: '2:12,4:12,5:12,7:12' },
    { id: 'E20', name: '夏至', pref: '大字优先', rate: 28, maxShifts: 4, roles: ['robot', 'stock'], av: '1:23,3:23,5:23,6:23' }
  ];

  var AV_TXT = {
    '01': '09:00–15:00',
    '12': '12:00–18:00',
    '012': '09:00–18:00',
    '02': '09:00–12:00、15:00–18:00',
    '0': '09:00–12:00',
    '1': '12:00–15:00',
    '2': '15:00–18:00'
  };

  function parseAv(av) {
    var out = {};
    String(av || '').split(',').forEach(function (part) {
      var p = part.split(':');
      if (p.length !== 2) return;
      var d = parseInt(p[0], 10);
      var bs = p[1].split('').map(function (ch) { return parseInt(ch, 10) - 1; })
        .filter(function (n) { return n >= 0 && n < 3; });
      out[d] = bs;
    });
    return out;
  }

  function displayAvail(av) {
    var groups = [];
    var seen = {};
    Object.keys(av).map(Number).sort(function (a, b) { return a - b; }).forEach(function (day) {
      var bs = av[day].slice().sort().join('');
      if (!seen[bs]) { seen[bs] = { bs: bs, days: [] }; groups.push(seen[bs]); }
      seen[bs].days.push(day);
    });
    return groups.map(function (g) {
      var days = g.days.map(function (d) { return '周' + DAY_SHORT[d - 1]; }).join('、');
      return days + ' ' + (AV_TXT[g.bs] || '');
    }).join('；');
  }

  var EMPLOYEES = RAW_STAFF.map(function (e) {
    var avail = parseAv(e.av);
    var c = {
      id: e.id, name: e.name, pref: e.pref, rate: e.rate, maxShifts: e.maxShifts,
      roles: e.roles.slice(), avail: avail, availText: displayAvail(avail)
    };
    return c;
  });
  var EMP_MAP = {};
  EMPLOYEES.forEach(function (e) { EMP_MAP[e.id] = e; });
  function emp(id) { return EMP_MAP[id] || null; }

  /* ---------- 企业自己换数据：名册 CSV 导入 / 样表导出 ---------- */
  var STAFF_COLUMNS = ['编号', '姓名', '时薪', '每周最多班次', '可工作时段', '岗位技能'];
  var ROLE_ALIAS = {
    '点单接待': 'order', '点单': 'order', 'order': 'order',
    '机器人操作': 'robot', '机器人': 'robot', 'robot': 'robot',
    '吧台补货': 'stock', '补货': 'stock', 'stock': 'stock'
  };
  var DAY_ALIAS = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7 };
  var BLOCK_ALIAS = { '上午': 1, '下午': 2, '傍晚': 3 };
  var PREF_POOL = ['键盘 + 语音', '语音为主', '键盘为主'];
  function cloneStaff(list) {
    return (list || []).map(function (e) {
      return { id: e.id, name: e.name, pref: e.pref || '', rate: Number(e.rate), maxShifts: Number(e.maxShifts), roles: (e.roles || []).slice(), av: String(e.av || '') };
    });
  }
  function defaultStaff() { return cloneStaff(RAW_STAFF); }
  function setStaff(list) {
    if (!Array.isArray(list) || !list.length) return false;
    EMPLOYEES.length = 0;
    list.forEach(function (e) {
      var avail = parseAv(e.av);
      EMPLOYEES.push({ id: e.id, name: e.name, pref: e.pref || '', rate: Number(e.rate), maxShifts: Number(e.maxShifts), roles: (e.roles || []).slice(), avail: avail, availText: displayAvail(avail) });
    });
    EMP_MAP = {};
    EMPLOYEES.forEach(function (e) { EMP_MAP[e.id] = e; });
    return true;
  }
  function parseCsvRows(text) {
    var s = String(text == null ? '' : text).replace(/^\ufeff/, '');
    var rows = [], row = [], cur = '', q = false, i, ch;
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (q) {
        if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && s[i + 1] === '\n') i++;
        row.push(cur); cur = ''; rows.push(row); row = [];
      } else cur += ch;
    }
    row.push(cur); rows.push(row);
    return rows;
  }
  function parseStaffCsv(text) {
    var rows = parseCsvRows(text), errors = [], staff = [], ids = {}, col = {}, i;
    if (!String(text == null ? '' : text).replace(/^\ufeff/, '').trim()) {
      return { ok: false, staff: [], errors: [{ row: 0, field: '文件', msg: '文件是空的。请先点「下载样表」，按列填好后再导入。' }] };
    }
    var head = rows[0].map(function (c) { return String(c).trim(); });
    STAFF_COLUMNS.forEach(function (name) {
      var at = head.indexOf(name);
      if (at < 0 && name === '编号') at = head.indexOf('工号');
      if (at < 0) errors.push({ row: 1, field: name, msg: '缺少列「' + name + '」。表头应为：' + STAFF_COLUMNS.join(',') });
      col[name] = at;
    });
    if (errors.length) return { ok: false, staff: [], errors: errors };
    for (var r = 1; r < rows.length; r++) {
      var cells = rows[r];
      if (!cells.some(function (c) { return String(c).trim() !== ''; })) continue;
      var ln = r + 1, before = errors.length;
      var get = function (name) { var v = cells[col[name]]; return v == null ? '' : String(v).trim(); };
      var id = get('编号'), nm = get('姓名'), rateS = get('时薪'), maxS = get('每周最多班次'), avS = get('可工作时段'), roleS = get('岗位技能');
      var rowErr = function (field, msg) { errors.push({ row: ln, field: field, msg: msg }); };
      if (staff.length >= 200) { rowErr('编号', '一份名册最多 200 人，请拆成多份。'); break; }
      if (!/^[A-Za-z0-9_-]{1,12}$/.test(id)) rowErr('编号', '只能是 1–12 位字母、数字、下划线或短横线，例如 E01');
      else if (ids[id]) rowErr('编号', '与第 ' + ids[id] + ' 行重复');
      else ids[id] = ln;
      if (!nm || nm.length > 20) rowErr('姓名', '姓名不能为空，也不超过 20 个字');
      var rate = Number(rateS);
      if (rateS === '' || !isFinite(rate) || rate < 10 || rate > 500 || Math.abs(rate * 100 - Math.round(rate * 100)) > 1e-6) rowErr('时薪', '时薪应是 10–500 之间的数字，最多两位小数，例如 26 或 26.5');
      var maxShifts = Number(maxS);
      if (maxS === '' || !/^\d+$/.test(maxS) || maxShifts < 1 || maxShifts > 7) rowErr('每周最多班次', '应是 1–7 的整数（每天最多一班）');
      var blocksByDay = {}, avOk = true, avTokens = avS.split(/[;；、]+/).map(function (t) { return t.trim(); }).filter(Boolean);
      if (!avTokens.length) { rowErr('可工作时段', '至少填一个时段，例如：周一上午;周三下午'); avOk = false; }
      avTokens.forEach(function (tok) {
        var m = /^周?([一二三四五六日天])\s*(上午|下午|傍晚)$/.exec(tok);
        if (!m) { rowErr('可工作时段', '「' + tok + '」格式不对；应写成 周一上午 / 周三下午 / 周五傍晚，用分号隔开'); avOk = false; return; }
        var d = DAY_ALIAS[m[1]], b = BLOCK_ALIAS[m[2]];
        blocksByDay[d] = blocksByDay[d] || [];
        if (blocksByDay[d].indexOf(b) < 0) blocksByDay[d].push(b);
      });
      var roleIds = [], roleTokens = roleS.split(/[;；、]+/).map(function (t) { return t.trim(); }).filter(Boolean);
      if (!roleTokens.length) rowErr('岗位技能', '至少填一个岗位：点单接待 / 机器人操作 / 吧台补货');
      roleTokens.forEach(function (tok) {
        var rid = ROLE_ALIAS[tok] || ROLE_ALIAS[tok.toLowerCase()];
        if (!rid) { rowErr('岗位技能', '「' + tok + '」不认识；只能填 点单接待 / 机器人操作 / 吧台补货，用分号隔开'); return; }
        if (roleIds.indexOf(rid) < 0) roleIds.push(rid);
      });
      if (errors.length !== before) continue;
      var avParts = Object.keys(blocksByDay).map(Number).sort(function (a, b) { return a - b; }).map(function (d) {
        return d + ':' + blocksByDay[d].sort(function (a, b) { return a - b; }).join('');
      });
      staff.push({ id: id, name: nm, pref: PREF_POOL[staff.length % PREF_POOL.length], rate: rate, maxShifts: maxShifts, roles: roleIds, av: avParts.join(',') });
    }
    if (!errors.length && !staff.length) errors.push({ row: 2, field: '名册', msg: '表头下面没有数据行；请至少填 1 位员工。' });
    return { ok: errors.length === 0, staff: errors.length ? [] : staff, errors: errors };
  }
  function staffToCsv(list) {
    var lines = [STAFF_COLUMNS.join(',')];
    (list || []).forEach(function (e) {
      var avTxt = String(e.av || '').split(',').map(function (part) {
        var p = part.split(':'), d = parseInt(p[0], 10);
        if (!d || !p[1]) return '';
        return p[1].split('').map(function (ch) { return '周' + DAY_SHORT[d - 1] + ['上午', '下午', '傍晚'][parseInt(ch, 10) - 1]; }).join(';');
      }).filter(Boolean).join(';');
      var roles = (e.roles || []).map(function (r) { return ROLES[r] ? ROLES[r].name : r; }).join(';');
      lines.push([e.id, e.name, e.rate, e.maxShifts, avTxt, roles].map(csvCell).join(','));
    });
    return '\ufeff' + lines.join('\r\n');
  }

  /* ---------- 日期与时间 ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function isoDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseISO(s) {
    var p = String(s || '').split('-');
    return new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
  }
  function validISO(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    var d = parseISO(s);
    return isoDate(d) === s;
  }
  function todayISO() { return isoDate(new Date()); }
  function addDays(iso, n) {
    var d = parseISO(iso);
    d.setDate(d.getDate() + n);
    return isoDate(d);
  }
  function weekStartOf(iso) {
    var d = parseISO(iso);
    var wd = (d.getDay() + 6) % 7; // 周一=0
    d.setDate(d.getDate() - wd);
    return isoDate(d);
  }
  function weekDates(ws) {
    var out = [];
    for (var i = 0; i < 7; i++) out.push(addDays(ws, i));
    return out;
  }
  function isoWeekday(iso) {
    var d = parseISO(iso);
    return (d.getDay() + 6) % 7 + 1;
  }
  function monthDay(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function weekRangeText(ws) {
    var a = parseISO(ws), b = parseISO(addDays(ws, 6));
    return (a.getMonth() + 1) + '月' + a.getDate() + '日 – ' + (b.getMonth() + 1) + '月' + b.getDate() + '日';
  }
  function weekdayName(day) { return DAY_NAMES[day - 1] || ''; }
  function timeToMin(hm) {
    var p = String(hm || '').split(':');
    var h = parseInt(p[0], 10), m = parseInt(p[1], 10);
    if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return NaN;
    return h * 60 + m;
  }
  function minToHM(m) { m = Math.round(m); return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }

  /* ---------- 最大流排班：source→员工(容量=周上限)→员工×日(容量1)→岗位(容量1)→sink ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function Dinic(n) { this.n = n; this.g = []; for (var i = 0; i < n; i++) this.g.push([]); }
  Dinic.prototype.addEdge = function (u, v, c) {
    var a = { to: v, rev: this.g[v].length, cap: c };
    var b = { to: u, rev: this.g[u].length, cap: 0 };
    this.g[u].push(a); this.g[v].push(b);
    return a;
  };
  Dinic.prototype.maxflow = function (s, t) {
    var flow = 0, g = this.g, n = this.n;
    while (true) {
      var level = new Array(n).fill(-1), q = [s]; level[s] = 0;
      for (var h = 0; h < q.length; h++) {
        var u = q[h];
        for (var i = 0; i < g[u].length; i++) {
          var e = g[u][i];
          if (e.cap > 0 && level[e.to] < 0) { level[e.to] = level[u] + 1; q.push(e.to); }
        }
      }
      if (level[t] < 0) break;
      var it = new Array(n).fill(0);
      function dfs(v, f) {
        if (v === t) return f;
        for (; it[v] < g[v].length; it[v]++) {
          var e = g[v][it[v]];
          if (e.cap > 0 && level[e.to] === level[v] + 1) {
            var ret = dfs(e.to, Math.min(f, e.cap));
            if (ret > 0) { e.cap -= ret; g[e.to][e.rev].cap += ret; return ret; }
          }
        }
        return 0;
      }
      var pushed;
      while ((pushed = dfs(s, 1e9)) > 0) flow += pushed;
    }
    return flow;
  };

  var REQUIRED = 7 * BLOCKS.length * ROLE_LIST.length; // 63

  function slotNode(day, blockIdx, role) {
    return (day - 1) * BLOCKS.length * ROLE_LIST.length + blockIdx * ROLE_LIST.length + ROLE_LIST.indexOf(role);
  }

  function scheduleFor(weekStart, seed) {
    var rng = mulberry32(((seed || 1) >>> 0) || 1);
    var nEmp = EMPLOYEES.length;
    var SRC = 0, empBase = 1, dayBase = empBase + nEmp, slotBase = dayBase + nEmp * 7;
    var SNK = slotBase + 7 * BLOCKS.length * ROLE_LIST.length;
    var din = new Dinic(SNK + 1);
    var i, d, b, r;
    for (i = 0; i < nEmp; i++) din.addEdge(SRC, empBase + i, EMPLOYEES[i].maxShifts);
    for (i = 0; i < nEmp; i++) {
      for (d = 0; d < 7; d++) din.addEdge(empBase + i, dayBase + i * 7 + d, 1);
    }
    var cand = [];
    EMPLOYEES.forEach(function (e, ei) {
      for (d = 1; d <= 7; d++) {
        var blocks = e.avail[d] || [];
        blocks.forEach(function (bi) {
          e.roles.forEach(function (role) {
            cand.push({ ei: ei, empId: e.id, day: d, block: bi, role: role });
          });
        });
      }
    });
    shuffle(cand, rng);
    cand.forEach(function (c) {
      var node = dayBase + c.ei * 7 + (c.day - 1);
      var sn = slotBase + slotNode(c.day, c.block, c.role);
      c.edge = din.addEdge(node, sn, 1);
    });
    for (d = 1; d <= 7; d++) for (b = 0; b < BLOCKS.length; b++) for (r = 0; r < ROLE_LIST.length; r++) {
      din.addEdge(slotBase + slotNode(d, b, ROLE_LIST[r]), SNK, 1);
    }
    var flow = din.maxflow(SRC, SNK);
    var out = [];
    cand.forEach(function (c) {
      if (c.edge.cap === 0) out.push({ day: c.day, block: c.block, role: c.role, empId: c.empId });
    });
    out.sort(function (a, b2) {
      if (a.day !== b2.day) return a.day - b2.day;
      if (a.block !== b2.block) return a.block - b2.block;
      return ROLE_LIST.indexOf(a.role) - ROLE_LIST.indexOf(b2.role);
    });
    if (out.length === REQUIRED) { balanceSchedule(out); ensureMinimum(out, 3); }
    return { weekStart: weekStart, seed: seed, flow: flow, required: REQUIRED, schedule: out };
  }

  /* 在不破坏任何约束的前提下，把班次从排得多的人转给排得少的人（降低方差不影响覆盖）。 */
  function balanceSchedule(list) {
    var counts = {}, byEmpDay = {};
    EMPLOYEES.forEach(function (e) { counts[e.id] = 0; });
    list.forEach(function (a) {
      counts[a.empId]++;
      byEmpDay[a.empId + '-' + a.day] = true;
    });
    function eligible(e, a) {
      var blocks = e.avail[a.day] || [];
      return blocks.indexOf(a.block) >= 0 && e.roles.indexOf(a.role) >= 0 &&
        !byEmpDay[e.id + '-' + a.day] && counts[e.id] < e.maxShifts;
    }
    for (var guard = 0; guard < 400; guard++) {
      var moved = false;
      var donors = EMPLOYEES.slice().sort(function (x, y) { return counts[y.id] - counts[x.id]; });
      for (var di = 0; di < donors.length && !moved; di++) {
        var d = donors[di];
        if (counts[d.id] <= 1) break;
        var recips = EMPLOYEES.slice().sort(function (x, y) { return counts[x.id] - counts[y.id]; });
        for (var ri = 0; ri < recips.length && !moved; ri++) {
          var r = recips[ri];
          if (counts[r.id] + 1 >= counts[d.id]) break;
          for (var j = 0; j < list.length; j++) {
            var a = list[j];
            if (a.empId !== d.id || !eligible(r, a)) continue;
            delete byEmpDay[d.id + '-' + a.day];
            a.empId = r.id;
            byEmpDay[r.id + '-' + a.day] = true;
            counts[d.id]--; counts[r.id]++;
            moved = true;
            break;
          }
        }
      }
      if (!moved) break;
    }
    return list;
  }

  /* 班次下界补齐（增广链）：若有人少于 min，就从多排的人出发，沿「A 的班 → B 能接；B 的班 → C 能接…」
   * 找一条链，把末端一班的缺口补上。中间人接一班、让一班，班次数不变；全程不破坏时段/技能/一天一班/上限。 */
  function ensureMinimum(list, min) {
    for (var round = 0; round < 20; round++) {
      var counts = {}, orig = {}, occ = {};
      EMPLOYEES.forEach(function (e) { counts[e.id] = 0; orig[e.id] = []; });
      list.forEach(function (a) {
        counts[a.empId]++; (orig[a.empId] = orig[a.empId] || []).push(a);
        occ[a.empId + '-' + a.day] = true;
      });
      var deficit = null;
      EMPLOYEES.forEach(function (e) { if (counts[e.id] < min && (!deficit || counts[e.id] < counts[deficit.id])) deficit = e; });
      if (!deficit) break;
      var queue = [], prev = {}, found = null;
      EMPLOYEES.forEach(function (e) { if (counts[e.id] > min) { queue.push(e.id); prev[e.id] = { root: true }; } });
      while (queue.length && !found) {
        var xId = queue.shift();
        var xs = orig[xId] || [];
        for (var i = 0; i < xs.length && !found; i++) {
          var a = xs[i];
          for (var j = 0; j < EMPLOYEES.length; j++) {
            var y = EMPLOYEES[j];
            if (y.id === xId || prev[y.id]) continue;
            if (occ[y.id + '-' + a.day]) continue;
            if ((y.avail[a.day] || []).indexOf(a.block) < 0) continue;
            if (y.roles.indexOf(a.role) < 0) continue;
            prev[y.id] = { from: xId, shift: a };
            if (y.id === deficit.id) { found = y.id; break; }
            if (counts[y.id] >= min && counts[y.id] <= 4 && (orig[y.id] || []).length > 0) queue.push(y.id);
          }
        }
      }
      if (!found) break;
      var cur = found;
      while (prev[cur] && !prev[cur].root) {
        var p = prev[cur], sh = p.shift;
        sh.empId = cur;
        counts[p.from]--; counts[cur]++;
        cur = p.from;
      }
    }
    return list;
  }

  function validateSchedule(schedule) {
    var errors = [], gaps = [], seen = {};
    var byEmp = {}, byEmpDay = {};
    EMPLOYEES.forEach(function (e) { byEmp[e.id] = 0; });
    (schedule || []).forEach(function (a) {
      var key = a.day + '-' + a.block + '-' + a.role;
      if (!/^[1-7]$/.test(String(a.day)) || !(a.block >= 0 && a.block < BLOCKS.length) || ROLE_LIST.indexOf(a.role) < 0) {
        errors.push('无效班次：' + key); return;
      }
      if (seen[key]) { errors.push('同一岗位重复：' + key); return; }
      seen[key] = true;
      var e = emp(a.empId);
      if (!e) { errors.push('未知员工：' + a.empId); return; }
      var blocks = e.avail[a.day] || [];
      if (blocks.indexOf(a.block) < 0) errors.push(e.name + ' 在' + DAY_NAMES[a.day - 1] + ' ' + BLOCKS[a.block].start + '–' + BLOCKS[a.block].end + ' 不可工作');
      if (e.roles.indexOf(a.role) < 0) errors.push(e.name + ' 未具备「' + ROLES[a.role].name + '」技能');
      byEmp[e.id] = (byEmp[e.id] || 0) + 1;
      var dk = e.id + '-' + a.day;
      byEmpDay[dk] = (byEmpDay[dk] || 0) + 1;
      if (byEmpDay[dk] > 1) errors.push(e.name + ' 在' + DAY_NAMES[a.day - 1] + ' 被排了超过一班');
    });
    for (var d = 1; d <= 7; d++) for (var b = 0; b < BLOCKS.length; b++) for (var r = 0; r < ROLE_LIST.length; r++) {
      var k = d + '-' + b + '-' + ROLE_LIST[r];
      if (!seen[k]) gaps.push({ day: d, block: b, role: ROLE_LIST[r] });
    }
    EMPLOYEES.forEach(function (e) {
      if (byEmp[e.id] > e.maxShifts) errors.push(e.name + ' 本周排班 ' + byEmp[e.id] + ' 班，超过上限 ' + e.maxShifts + ' 班');
    });
    var ok = errors.length === 0 && gaps.length === 0;
    var counts = EMPLOYEES.map(function (e) { return { empId: e.id, name: e.name, count: byEmp[e.id] || 0, max: e.maxShifts }; });
    counts.sort(function (a, b) { return b.count - a.count || (a.empId < b.empId ? -1 : 1); });
    return { ok: ok, errors: errors, gaps: gaps, filled: schedule ? schedule.length : 0, required: REQUIRED, byEmp: byEmp, counts: counts };
  }

  /* ---------- 计费 ---------- */
  function payCents(minutes, rate) {
    if (!(minutes > 0)) return 0;
    return Math.round(Math.round(rate * 100) * minutes / 60);
  }
  function billMinutesFromMs(startMs, endMs) {
    if (!(endMs > startMs)) return 0;
    return Math.max(1, Math.ceil((endMs - startMs) / 60000));
  }
  function fmtMoney(cents) {
    var neg = cents < 0; cents = Math.abs(cents);
    var s = (cents / 100).toFixed(2);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-¥' : '¥') + s;
  }
  function fmtDuration(min) {
    min = Math.max(0, Math.round(min));
    var h = Math.floor(min / 60), m = min % 60;
    return h ? (h + ' 小时' + (m ? ' ' + m + ' 分钟' : '')) : (m + ' 分钟');
  }
  function elapsedClock(ms) {
    var t = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }

  /* ---------- 种子数据 ---------- */
  function seededRecords(ws, schedule) {
    var out = [];
    (schedule || []).forEach(function (a, idx) {
      var date = addDays(ws, a.day - 1);
      var blk = BLOCKS[a.block];
      var sm = timeToMin(blk.start), em = timeToMin(blk.end);
      var start = sm, end = em;
      if (idx % 7 === 3) { start = sm + 4; end = em - 3; }
      else if (idx % 11 === 5) { end = em + 9; }
      else if (idx % 13 === 8) { start = sm + 2; end = em + 2; }
      out.push({
        id: 'SD-' + addDays(ws, 6).replace(/-/g, '').slice(4) + '-' + pad2(idx + 1),
        empId: a.empId, date: date, start: minToHM(start), end: minToHM(end),
        minutes: end - start, role: a.role, source: 'seed', note: '演示考勤'
      });
    });
    return out;
  }

  function seededTrainings(ws) {
    var out = [], n = 1;
    EMPLOYEES.forEach(function (e, i) {
      var add = function (courseId, minutes, off) {
        if (!minutes) return;
        out.push({
          id: 'TR-' + pad2(n++), empId: e.id, courseId: courseId, minutes: minutes,
          date: addDays(ws, off), source: 'seed', note: '演示学习'
        });
      };
      add('safety', 30, -9);
      add('service', (i % 4 === 1) ? 15 : 30, -7);
      add('privacy', (i % 3 === 0) ? 30 : (i % 3 === 1 ? 15 : 0), -5);
    });
    return out;
  }

  function makeInitialState(today) {
    var t = validISO(today) ? today : todayISO();
    var ws = weekStartOf(t), last = addDays(ws, -7);
    var cur = scheduleFor(ws, 7), prev = scheduleFor(last, 3);
    var st = {
      v: 1, today: t, weekStart: ws,
      schedules: {}, seeds: {},
      records: seededRecords(last, prev.schedule),
      trainings: seededTrainings(ws),
      activeWork: null, activeTraining: null,
      settings: { font: 'std' }, settleWeek: 'last', schedView: 'slot',
      staff: defaultStaff()
    };
    st.schedules[ws] = cur.schedule;
    st.schedules[last] = prev.schedule;
    st.seeds[ws] = 7; st.seeds[last] = 3;
    return st;
  }

  function shiftOf(schedule, day, empId) {
    for (var i = 0; i < (schedule || []).length; i++) {
      if (schedule[i].day === day && schedule[i].empId === empId) return schedule[i];
    }
    return null;
  }

  function recFlags(rec, schedule) {
    var e = emp(rec.empId);
    var day = isoWeekday(rec.date);
    var sh = shiftOf(schedule, day, rec.empId);
    var out = { scheduled: false, lateMin: 0, earlyMin: 0, extraMin: 0, off: false };
    var s = timeToMin(rec.start), en = timeToMin(rec.end);
    if (sh) {
      var blk = BLOCKS[sh.block];
      out.scheduled = true;
      out.lateMin = Math.max(0, s - timeToMin(blk.start));
      out.earlyMin = Math.max(0, timeToMin(blk.end) - en);
      out.extraMin = Math.max(0, en - timeToMin(blk.end));
    } else {
      out.off = true;
    }
    return out;
  }

  function courseStats(trainings, empId) {
    var rows = COURSES.map(function (c) {
      var min = 0;
      (trainings || []).forEach(function (t) {
        if (t.empId === empId && t.courseId === c.id) min += t.minutes;
      });
      return { id: c.id, name: c.name, need: c.need, minutes: min, done: min >= c.need, pct: Math.min(100, Math.round(min / c.need * 100)) };
    });
    return { rows: rows, total: rows.reduce(function (a, b) { return a + b.minutes; }, 0) };
  }

  function settle(ws, records, schedule, trainings, grace) {
    var g = Math.max(0, Number(grace) || 0);
    var dates = weekDates(ws);
    var recs = (records || []).filter(function (r) { return dates.indexOf(r.date) >= 0; });
    var rows = EMPLOYEES.map(function (e) {
      var rs = recs.filter(function (r) { return r.empId === e.id; });
      var minutes = 0, cents = 0, late = 0, early = 0, extra = 0, off = 0;
      rs.forEach(function (r) {
        minutes += r.minutes;
        cents += payCents(r.minutes, e.rate);
        var fl = recFlags(r, schedule);
        if (fl.scheduled) { if (fl.lateMin > g) late++; if (fl.earlyMin > g) early++; if (fl.extraMin > g) extra++; }
        else off++;
      });
      var schedShifts = (schedule || []).filter(function (a) { return a.empId === e.id; }).length;
      return {
        empId: e.id, name: e.name, rate: e.rate, scheduledShifts: schedShifts,
        plannedMinutes: schedShifts * 180, records: rs.length, minutes: minutes,
        hours: minutes / 60, cents: cents, late: late, early: early, extra: extra, off: off
      };
    });
    var totals = {
      minutes: 0, cents: 0, records: recs.length, scheduledShifts: schedule ? schedule.length : 0,
      plannedMinutes: (schedule ? schedule.length : 0) * 180,
      people: rows.filter(function (r) { return r.records > 0; }).length,
      trainingMinutes: (trainings || []).filter(function (t) { return dates.indexOf(t.date) >= 0; }).reduce(function (a, t) { return a + t.minutes; }, 0)
    };
    rows.forEach(function (r) { totals.minutes += r.minutes; totals.cents += r.cents; });
    return { weekStart: ws, rows: rows, totals: totals, records: recs.slice() };
  }

  /* ---------- 导出 ---------- */
  function csvCell(v) {
    v = String(v == null ? '' : v);
    if (/[",\r\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
    return v;
  }
  function scheduleCsv(ws, schedule) {
    var lines = [['日期', '星期', '时段', '岗位', '员工编号', '姓名'].join(',')];
    (schedule || []).forEach(function (a) {
      var e = emp(a.empId), b = BLOCKS[a.block];
      lines.push([addDays(ws, a.day - 1), DAY_NAMES[a.day - 1], b.start + '–' + b.end, ROLES[a.role].name, a.empId, e ? e.name : ''].map(csvCell).join(','));
    });
    return '\ufeff' + lines.join('\r\n');
  }
  function settleCsv(sum) {
    var lines = [['员工编号', '姓名', '时薪(元/小时)', '排班班次', '出勤记录', '实际分钟', '应结金额(元)', '迟到次数', '早退次数', '超班次数', '非排班记录'].join(',')];
    sum.rows.forEach(function (r) {
      lines.push([r.empId, r.name, r.rate.toFixed(2), r.scheduledShifts, r.records, r.minutes, (r.cents / 100).toFixed(2), r.late, r.early, r.extra, r.off].map(csvCell).join(','));
    });
    lines.push(['合计', '', '', sum.totals.scheduledShifts, sum.totals.records, sum.totals.minutes, (sum.totals.cents / 100).toFixed(2), '', '', '', ''].map(csvCell).join(','));
    return '\ufeff' + lines.join('\r\n');
  }

  /* ---------- 语音/文字指令解析（确定性，可单测） ---------- */
  function parseCommand(raw) {
    var t = String(raw || '').trim().toLowerCase().replace(/[\s，。？！,.?!、]/g, '');
    if (!t) return { type: 'none' };
    if (/^(关闭|退出|取消|算了)/.test(t)) return { type: 'close' };
    if (/朗读|播报|读给|念一下|读一下|听这一页|^读/.test(t)) return { type: 'read' };
    if (/打开|看看|查看|进入|跳到|^去/.test(t) && /(上岗|计时|打卡)/.test(t)) return { type: 'view', view: 'clock' };
    if (/结束|下班|签退|停止|收工/.test(t) && /(上岗|工作|计时|下班|签退|收工|上班)/.test(t)) return { type: 'clock-stop' };
    if (/开始|上班|上岗|签到|上工|开工/.test(t) && /(上岗|工作|计时|上班|签到|上工|开工)/.test(t)) return { type: 'clock-start' };
    if (/培训|学习|课程/.test(t)) return { type: 'view', view: 'training' };
    if (/结算|工资|薪资|薪酬|工时/.test(t)) return { type: 'view', view: 'settle' };
    if (/伙伴|员工|同事|名册|名单/.test(t)) return { type: 'view', view: 'people' };
    if (/说明|帮助|怎么用|规则/.test(t)) return { type: 'view', view: 'help' };
    if (/设置|diy|自定义|品牌|换数据/.test(t)) return { type: 'view', view: 'diy' };
    if (/重排|重新排|换一版|重新生成/.test(t)) return { type: 'reroll' };
    if (/排班|值班|课表/.test(t)) return { type: 'view', view: 'schedule' };
    if (/上岗|计时|打卡/.test(t)) return { type: 'view', view: 'clock' };
    if (/大字|更大|放大|字大|大一点/.test(t)) return { type: 'font', dir: 1 };
    if (/小字|更小|缩小|字小/.test(t)) return { type: 'font', dir: -1 };
    if (/标准字|默认字号|恢复字号|字号/.test(t)) return { type: 'font', dir: 0 };
    if (/首页|主页|回去/.test(t)) return { type: 'view', view: 'schedule' };
    return { type: 'unknown' };
  }

  var FONTS = ['std', 'lg', 'xl'];
  var FONT_LABELS = { std: '标准', lg: '大字', xl: '超大' };
  function nextFont(cur, dir) {
    var i = Math.max(0, FONTS.indexOf(cur || 'std'));
    if (dir === 0) i = 0; else i = Math.min(2, Math.max(0, i + dir));
    return FONTS[i];
  }

  return {
    VERSION: VERSION, STORE_KEY: STORE_KEY,
    DAY_NAMES: DAY_NAMES, DAY_SHORT: DAY_SHORT, ROLE_LIST: ROLE_LIST, ROLES: ROLES, BLOCKS: BLOCKS,
    COURSES: COURSES, EMPLOYEES: EMPLOYEES, emp: emp, REQUIRED: REQUIRED,
    parseAv: parseAv, displayAvail: displayAvail,
    pad2: pad2, isoDate: isoDate, parseISO: parseISO, validISO: validISO, todayISO: todayISO, addDays: addDays,
    weekStartOf: weekStartOf, weekDates: weekDates, isoWeekday: isoWeekday, monthDay: monthDay,
    weekRangeText: weekRangeText, weekdayName: weekdayName, timeToMin: timeToMin, minToHM: minToHM,
    scheduleFor: scheduleFor, validateSchedule: validateSchedule,
    payCents: payCents, billMinutesFromMs: billMinutesFromMs, fmtMoney: fmtMoney, fmtDuration: fmtDuration, elapsedClock: elapsedClock,
    seededRecords: seededRecords, seededTrainings: seededTrainings, makeInitialState: makeInitialState,
    shiftOf: shiftOf, recFlags: recFlags, courseStats: courseStats, settle: settle,
    scheduleCsv: scheduleCsv, settleCsv: settleCsv, parseCommand: parseCommand,
    STAFF_COLUMNS: STAFF_COLUMNS, defaultStaff: defaultStaff, setStaff: setStaff,
    parseStaffCsv: parseStaffCsv, staffToCsv: staffToCsv,
    FONTS: FONTS, FONT_LABELS: FONT_LABELS, nextFont: nextFont
  };
});
