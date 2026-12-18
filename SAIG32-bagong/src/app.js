/* 巴公房子 · 住客助手 — 界面逻辑（无依赖，离线运行）
 * 数据与匹配引擎在 engine.js（window.BGH）；本文件只管渲染、转接单、本机记录与多语言。 */
(function () {
  'use strict';
  var BGH = window.BGH;
  if (!BGH) { document.body.insertAdjacentHTML('beforeend', '<p style="padding:24px">引擎未加载：请用 build.mjs 生成 index.html。</p>'); return; }
  var CONFIG = BGH.CONFIG, QA = BGH.QA, SOURCES = BGH.SOURCES, CATEGORIES = BGH.CATEGORIES;
  var BY_ID = BGH.BY_ID, SOURCE_BY_ID = BGH.SOURCE_BY_ID, POPULAR = BGH.POPULAR, TEST20 = BGH.TEST20;

  var LANG_KEY = 'bgh.lang.v1', LOG_KEY = 'bgh.log.v1', TICKET_KEY = 'bgh.tickets.v1';
  var CFG_KEY = 'bgh.config.v1', QA_KEY = 'bgh.qa.v1';
  var DEFAULT_CFG = {
    brandZh: '巴公房子', brandEn: 'Bagong House', logoText: '巴', primary: '#9b3a2b',
    heroZh: '一栋红楼，住进百年汉口。', heroEn: 'A red-brick landmark, and the guide to it.',
    ledeZh: "巴公房子中英文住客助手：入住、早餐、Wi-Fi、周边、交通，和这栋 1910 年老楼的故事，都能问。史实标出处，需要真人一键转前台。", ledeEn: "Your bilingual resident assistant for Bagong House: check-in, breakfast, Wi-Fi, the neighbourhood, getting around, and the story of this 1910 landmark. Sourced facts, and one tap to a real person at the front desk.",
    phone: '【待问：前台电话】', ext: '0', threshold: 4.4, pin: '1910'
  };
  var OUT_OF_SCOPE = ['Do you have a gym?', 'Is there a swimming pool?', 'Can I rent a bicycle?', '可以带自行车吗', 'Where can I buy a SIM card?', 'Do you have a conference room?'];

  /* ───────── 文案表 [中文, English] ───────── */
  var T = {
    'a11y.skip': ['跳到提问框', 'Skip to the question box'],
    'a11y.tabs': ['页面导航', 'Sections'],
    'a11y.lang': ['界面语言', 'Interface language'],
    'a11y.close': ['关闭', 'Close'],
    'nav.chat': ['问助手', 'Ask'],
    'nav.library': ['问答库', 'Guide'],
    'nav.sources': ['出处', 'Sources'],
    'nav.desk': ['前台工作台', 'Front desk'],
    'nav.handoff': ['转前台', 'Front desk'],
    'hero.lede': ['巴公房子中英文住客助手：入住、早餐、Wi-Fi、周边、交通，和这栋 1910 年老楼的故事，都能问。史实标出处，需要真人一键转前台。', 'Your bilingual resident assistant for Bagong House: check-in, breakfast, Wi-Fi, the neighbourhood, getting around, and the story of this 1910 landmark. Sourced facts, and one tap to a real person at the front desk.'],
    'fact.checkin': ['入住 CHECK-IN', 'CHECK-IN'],
    'fact.breakfast': ['早餐 BREAKFAST', 'BREAKFAST'],
    'fact.checkout': ['退房 CHECK-OUT', 'CHECK-OUT'],
    'fact.desk': ['前台 FRONT DESK', 'FRONT DESK'],
    'chat.status': ['离线运行 · 无需联网 · 不收集证件信息', 'Runs offline · no network · never asks for ID'],
    'chat.corpus': ['40 组中英问答 · 6 条史实出处', '40 bilingual answers · 6 sources'],
    'chat.label': ['输入你的问题', 'Type your question'],
    'chat.placeholder': ['用中文或英文提问，例如：几点可以入住？', 'Ask in Chinese or English — e.g. What time is check-in?'],
    'chat.send': ['发送', 'Send'],
    'chat.hint': ['最多 300 字 · 请勿输入证件号码', 'Up to 300 characters · please don’t type ID numbers'],
    'chat.empty': ['请先输入问题，例如“几点可以入住？”。', 'Please type a question first — e.g. “What time is check-in?”'],
    'side.about': ['这栋楼 · THE BUILDING', 'THE BUILDING'],
    'side.t1': ['巴诺夫兄弟建成，最初是高端公寓', 'Built for the Panov brothers as upscale flats'],
    'side.t2': ['列入第八批湖北省文物保护单位', 'Listed as a provincial heritage site'],
    'side.t3': ['修缮后以巴公邸酒店重新开放', 'Reopened as the Bagong House hotel'],
    'side.more': ['读完整历史 →', 'Read the full history →'],
    'side.numbers': ['数字 · BY THE NUMBERS', 'BY THE NUMBERS'],
    'side.n1': ['座木楼梯', 'timber staircases'],
    'side.n2u': ['万', '0k'],
    'side.n2': ['块清水红砖', 'red bricks'],
    'side.n3': ['间客房', 'rooms'],
    'side.nsrc': ['出处 S1 · 武汉市政府 2024-12-06 →', 'Source S1 · Wuhan government, 6 Dec 2024 →'],
    'side.helpTitle': ['需要真人？ · A REAL PERSON', 'A REAL PERSON'],
    'side.helpBody': ['前台 24 小时可接手。一键生成转接单，把你刚才的问题和房号带过去，不用重新讲一遍。', 'The front desk is available around the clock. Create a handoff ticket with your last question and room number — no need to explain it all again.'],
    'side.helpBtn': ['转给前台', 'Pass to the front desk'],
    'side.helpNote': ['不收集证件信息 · 只记录问题与自填房号', 'No ID data · only your question and an optional room number'],
    'welcome.title': ['你好，我是巴公房子的住客助手', 'Hello — I’m the Bagong House assistant'],
    'welcome.body': ['入住、早餐、Wi-Fi、周边、交通，或者这栋 1910 年老楼的历史，都可以问我。中文英文都行。', 'Ask me about check-in, breakfast, Wi-Fi, the neighbourhood, getting around, or the history of this 1910 building. Chinese or English — whichever you prefer.'],
    'pop.label': ['常问', 'POPULAR'],
    'msg.sources': ['出处', 'SOURCES'],
    'msg.demo': ['演示口径', 'Demo policy'],
    'msg.fact': ['史实 · 含出处', 'Fact · sourced'],
    'msg.helpful': ['有帮助', 'Helpful'],
    'msg.thanks': ['已记录，谢谢', 'Thanks — noted'],
    'msg.notSolved': ['没解决？转前台', 'Not quite? Front desk'],
    'msg.fallbackPill': ['题库外问题', 'Outside the guide'],
    'msg.fallbackTitle': ['这个问题我拿不准，不想给你编一个答案。', 'I’m not sure about that one, and I’d rather not guess.'],
    'msg.fallbackBody': ['可以换个说法再问，或者直接转给前台，由同事确认后回复你。', 'Try asking another way, or pass it to the front desk and a colleague will confirm.'],
    'msg.fallbackDesk': ['转给前台确认', 'Ask the front desk'],
    'msg.privacyPill': ['隐私保护 · PRIVACY', 'PRIVACY'],
    'msg.privacyTitle': ['请不要在对话框输入证件号码。', 'Please don’t type ID numbers here.'],
    'msg.privacyBody': ['这看起来像身份证或护照号码。本页不收集、不保存任何证件信息，刚才那条也不会写入记录；办理入住时请直接交给前台。', 'That looks like an ID or passport number. This page never collects or stores identity documents, and that message was not logged. Please show your ID to the front desk in person at check-in.'],
    'msg.typing': ['正在查找答案', 'Looking that up'],
    'lib.kicker': ['ANSWER BOOK', 'ANSWER BOOK'],
    'lib.title': ['全部问答库', 'The full answer book'],
    'lib.sub': ['40 组中英对照，覆盖入住、客房、周边、交通和建筑历史。带“演示口径”的是本题自拟的住宿须知；史实条目附出处编号。', '40 bilingual pairs covering check-in, rooms, the neighbourhood, transport and history. Entries marked “demo policy” are self-drafted lodging defaults; history entries carry source numbers.'],
    'lib.all': ['全部', 'All'],
    'lib.searchPh': ['搜索问题或答案…', 'Search questions or answers…'],
    'lib.count': ['显示 {n} / {total}', 'Showing {n} / {total}'],
    'lib.empty': ['没有找到匹配的问题，换个关键词试试。', 'No matching questions — try another keyword.'],
    'lib.use': ['问这个 →', 'Ask this →'],
    'lib.collapsed': ['收起', 'Less'],
    'src.kicker': ['SOURCES & METHOD', 'SOURCES & METHOD'],
    'src.title': ['史实与出处', 'Facts and sources'],
    'src.sub': ['历史部分的每一句都对应下列公开资料，点开可读原文。运营类信息（房价、电话、Wi-Fi 密码、具体政策）没有公开出处，本页一律标为演示口径或占位符。', 'Every historical statement maps to one of the public sources below — open them to read the original. Operational details (rates, phone, Wi-Fi password, specific policies) have no public source, so they are marked as demo policy or placeholders throughout.'],
    'src.rulesTitle': ['引用规则', 'How we cite'],
    'src.r1': ['年份、人物、建筑、文保身份等史实只取自 S1–S6，答案中直接写出来源编号。', 'Dates, people, architecture and heritage status come only from S1–S6, and each answer names its source numbers.'],
    'src.r2': ['政府门户网站、文旅局与地方志为官方或一手来源；维基百科只作二手补充，并在答案中明说。', 'Government portals, the culture bureau and local chronicles are official or primary; Wikipedia is used only as secondary detail and labelled as such.'],
    'src.r3': ['官方来源之间不一致时，以市政府门户网站与市文旅局为准；不采用无法溯源的网络说法。', 'Where official sources differ, the municipal government portal and culture bureau prevail; unsourced internet claims are not used.'],
    'src.r4': ['查阅日期统一为 2026-12-18；外部链接的可用性会随对方网站变化。', 'All sources were accessed on 18 December 2026; external link availability may change.'],
    'src.limitTitle': ['没有出处、也不该编的部分', 'What we don’t cite — because we don’t invent it'],
    'src.l1': ['房价、加床费、提前入住或延迟退房费用：只给口径，具体金额请前台确认。', 'Room rates, extra-bed charges, early check-in or late check-out fees: policy only; confirm amounts with the front desk.'],
    'src.l2': ['前台电话、Wi-Fi 密码、早餐地点等：题目未提供，页面用【待问/待确认】占位，不写假号码。', 'Front-desk phone, Wi-Fi password and breakfast venue were not supplied: the page shows 【待问/待确认】 placeholders instead of inventing them.'],
    'src.l3': ['周边店铺的营业时间、预约方式：只做方向性指引，出发前请用地图核对。', 'Opening hours and booking details for nearby places are directional only — check a map before you go.'],
    'src.note': ['所有“演示口径”条目都是本题允许的自拟演示规则，不代表酒店官方政策。', 'All “demo policy” entries are self-drafted defaults allowed by the brief; they are not official hotel policy.'],
    'src.open': ['打开原文 ↗', 'Open source ↗'],
    'src.accessed': ['查阅', 'Accessed'],
    'src.primary': ['官方 / 一手', 'Official / primary'],
    'src.secondary': ['二手 · 仅补充', 'Secondary · supplementary'],
    'src.supportsLbl': ['支持的事实：', 'What it supports: '],
    'desk.kicker': ['FRONT DESK CONSOLE', 'FRONT DESK CONSOLE'],
    'desk.title': ['前台工作台', 'Front desk console'],
    'desk.sub': ['客人点“转前台”后，转接单出现在这里；问答记录用来看哪些问题最常被问到。全部数据只存在本机浏览器。', 'When a guest taps “Front desk”, the handoff ticket lands here; the question log shows what people ask most. Everything stays in this browser only.'],
    'desk.privacyTitle': ['不收集证件信息：', 'No ID data: '],
    'desk.privacy': ['只记录问题文本、语言、命中条目；证件号码样式的输入会被拦截且不写入；房号与补充说明仅在客人主动填写时记录。', 'we store only the question text, language and matched entry. ID-like input is blocked and never written. Room number and notes are stored only when the guest types them.'],
    'desk.stat.total': ['累计提问', 'Questions asked'],
    'desk.stat.hit': ['题库命中', 'Answered from guide'],
    'desk.stat.fallback': ['未命中 · 转人工', 'Unmatched · to desk'],
    'desk.stat.pending': ['待处理转接单', 'Tickets pending'],
    'desk.tickets': ['转接单', 'Handoff tickets'],
    'desk.ticketsEmpty': ['还没有转接单。在问答页点“转前台”即可生成。', 'No tickets yet. Tap “Front desk” on the Ask page to create one.'],
    'desk.statusPending': ['待前台处理', 'Pending'],
    'desk.statusDone': ['已处理', 'Resolved'],
    'desk.room': ['房号', 'Room'],
    'desk.note': ['补充', 'Note'],
    'desk.lang': ['语言', 'Language'],
    'desk.markDone': ['标记已处理', 'Mark resolved'],
    'desk.reopen': ['重新打开', 'Reopen'],
    'desk.copy': ['复制转接单', 'Copy ticket'],
    'desk.clearTickets': ['清空转接单', 'Clear tickets'],
    'desk.confirm': ['再点一次确认', 'Click again to confirm'],
    'desk.clearLog': ['清空提问记录', 'Clear question log'],
    'desk.log': ['最近提问记录', 'Recent questions'],
    'desk.logEmpty': ['还没有提问记录。', 'No questions logged yet.'],
    'desk.logTime': ['时间', 'Time'],
    'desk.logQ': ['问题', 'Question'],
    'desk.logResult': ['结果', 'Result'],
    'desk.logBlocked': ['已拦截：疑似证件号码', 'Blocked: ID-like input'],
    'desk.logMiss': ['未命中题库', 'Not in the guide'],
    'desk.logHidden': ['（未保存内容）', '(text not stored)'],
    'desk.logSummary': ['最近 30 条', 'Latest 30'],
    'desk.quality': ['质量自检（现场可复跑）', 'Quality self-check (re-runnable live)'],
    'desk.rerun': ['重新运行', 'Run again'],
    'desk.self20': ['验收 20 题', '20 acceptance questions'],
    'desk.self40': ['题库中英自匹配', 'Bilingual self-match'],
    'desk.selfOut': ['题库外 6 问走转人工', '6 out-of-scope queries → desk'],
    'desk.selfDetail': ['展开 20 题明细', 'Show all 20 results'],
    'desk.selfPass': ['命中', 'pass'],
    'desk.selfFail': ['未命中', 'miss'],
    'desk.selfQ': ['提问', 'Question'],
    'desk.selfExpect': ['期望', 'Expected'],
    'desk.selfGot': ['实际', 'Got'],
    'desk.selfScore': ['分', 'pts'],
    'desk.selfNote': ['匹配引擎：关键词加权 + 字符二元组相似度；分数低于阈值时不硬答，转人工。测试在浏览器现场运行，不是预录结果。', 'Matcher: weighted keywords plus character-bigram similarity; below the threshold it declines instead of guessing. Tests run live in the browser, not pre-recorded.'],
    'desk.selfBoundaryOk': ['全部正确转人工：', 'all correctly handed off: '],
    'desk.selfBoundaryBad': ['误命中：', 'wrongly matched: '],
    'modal.title': ['转给前台', 'Pass to the front desk'],
    'modal.sub': ['生成一张转接单，把问题和房号带给前台。不包含、也不需要证件信息。', 'Create a handoff ticket that carries your question and room number to the desk. No ID information is included or needed.'],
    'modal.context': ['最近的问题', 'Last question'],
    'modal.noQuestion': ['（客人还没有提问）', '(No question yet)'],
    'modal.langLbl': ['语言', 'Language'],
    'modal.room': ['房号（选填）', 'Room number (optional)'],
    'modal.roomPh': ['例如 305', 'e.g. 305'],
    'modal.note': ['补充说明（选填）', 'Anything to add? (optional)'],
    'modal.notePh': ['例如：客人想确认提前入住是否收费', 'e.g. guest wants to confirm whether early check-in costs extra'],
    'modal.privacy': ['只填房号和补充说明；请勿填写证件、手机号等个人信息。', 'Only a room number and a short note — please don’t enter IDs, phone numbers or other personal data.'],
    'modal.preview': ['转接单预览', 'Ticket preview'],
    'modal.close': ['关闭', 'Close'],
    'modal.copy': ['复制转接单', 'Copy ticket'],
    'modal.create': ['生成转接单', 'Create ticket'],
    'modal.done': ['转接单已生成', 'Ticket created'],
    'modal.doneMeta': ['前台工作台已出现这张单；本机保存，刷新不丢。', 'It is now in the front desk console and survives a refresh on this device.'],
    'modal.viewDesk': ['查看前台工作台', 'Open front desk console'],
    'modal.errId': ['内容里疑似有证件号码，请删去后再生成。本页不收集证件信息。', 'Something looks like an ID number — remove it before creating the ticket. This page never collects ID data.'],
    'modal.errRoom': ['房号只填字母、数字或连字符，最多 8 位（例如 305）。', 'Room number: letters, digits or hyphens only, up to 8 characters (e.g. 305).'],
    'modal.phoneLine': ['前台电话：{phone} · 分机 {ext} · {hours}', 'Front desk: {phone} · ext. {ext} · {hours}'],
    'ticket.title': ['【巴公房子 · 前台转接单】', '[Bagong House · Front desk ticket]'],
    'ticket.no': ['单号：', 'Ticket: '],
    'ticket.noPreview': ['（生成后分配）', '(assigned on create)'],
    'ticket.time': ['时间：', 'Time: '],
    'ticket.lang': ['语言：', 'Language: '],
    'ticket.q': ['问题：', 'Question: '],
    'ticket.room': ['房号：', 'Room: '],
    'ticket.note': ['补充：', 'Note: '],
    'ticket.status': ['状态：', 'Status: '],
    'ticket.foot': ['（由住客助手生成，未收集证件信息）', '(Generated by the resident assistant; no ID data collected)'],
    'ticket.none': ['（未填写）', '(not provided)'],
    'lang.zhName': ['中文（简体）', '中文（简体）'],
    'lang.enName': ['English', 'English'],
    'toast.copied': ['已复制到剪贴板', 'Copied to clipboard'],
    'toast.copyFail': ['复制失败，请手动选中文本复制', 'Copy failed — please select the text manually'],
    'toast.clearedTickets': ['转接单已清空', 'Tickets cleared'],
    'toast.clearedLog': ['提问记录已清空', 'Question log cleared'],
    'toast.helpful': ['已记录，谢谢反馈', 'Noted — thank you'],
    'toast.ticketCreated': ['转接单已生成', 'Ticket created'],
    'footer.left': ['巴公房子 · 住客助手 — 离线单文件，不联网、不收集证件信息。', 'Bagong House Resident Assistant — offline single file, no network, no ID collection.'],
    'footer.right': ['住宿须知为本题自拟演示口径 · 史实出处见“出处”页 · T06 社区与本地服务', 'Lodging policies are self-drafted demo defaults · sources on the Sources tab · Track T06 Community & Local Services']
  };

  function t(key, vars) {
    var pair = T[key] || [key, key];
    var s = pair[state.lang === 'en' ? 1 : 0];
    if (vars) { s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; }); }
    return s;
  }

  /* ───────── 状态与存储 ───────── */
  var state = {
    lang: 'zh', tab: 'chat', messages: [], pending: false,
    libCat: 'all', libQuery: '',
    logs: [], tickets: [], self: null,
    cfg: null, datasetSource: 'default', importPreview: null, lastCfgBad: 0, oneClick: false,
    pin: { open: false, cb: null, returnFocus: null, descText: '' },
    modal: { open: false, view: 'form', q: '', ticket: null, returnFocus: null },
    confirmClear: null, confirmTimer: null, emptyTimer: null, toastTimer: null
  };

  function load(key, fallback) {
    try { var raw = localStorage.getItem(key); if (raw == null) return fallback; var v = JSON.parse(raw); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 本机存储不可用时仅保留内存状态 */ } }
  function saveLogs() { if (state.logs.length > 200) state.logs = state.logs.slice(-200); save(LOG_KEY, state.logs); }
  function saveTickets() { save(TICKET_KEY, state.tickets); }

  /* ───────── 小工具 ───────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtDateTime(ts) { var d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtClock(ts) { var d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function catName(id) { for (var i = 0; i < CATEGORIES.length; i++) { if (CATEGORIES[i].id === id) return CATEGORIES[i][state.lang] || CATEGORIES[i].zh; } return id; }
  function langLabel(l) { return l === 'en' ? t('lang.enName') : t('lang.zhName'); }
  function $(id) { return document.getElementById(id); }

  var askForm, askInput, askHint, charCount, thread, quick, libFilters, libGrid, libCount, libSearch, srcList,
    deskStats, ticketList, logList, ticketBadge, ticketSummary, logSummary, selfTest, modalEl, hfForm, hfSuccess, hfErr,
    hfQuestion, hfLang, hfRoom, hfNote, hfPreview, hfPhone, toastEl, sendBtn, clearTicketsBtn, clearLogBtn,
    pinForm, pinInput, pinErr, pinDesc, pinModal, diyFile, keysModal;
  var TIP_KEY = 'bgh.tips.v1';

  function cache() {
    askForm = $('askForm'); askInput = $('askInput'); askHint = $('askHint'); charCount = $('charCount');
    thread = $('thread'); quick = $('quick'); libFilters = $('libFilters'); libGrid = $('libGrid'); libCount = $('libCount');
    libSearch = $('libSearch'); srcList = $('srcList'); deskStats = $('deskStats'); ticketList = $('ticketList');
    logList = $('logList'); ticketBadge = $('ticketBadge'); ticketSummary = $('ticketSummary'); logSummary = $('logSummary');
    selfTest = $('selfTest'); modalEl = $('handoffModal'); hfForm = $('hfForm'); hfSuccess = $('hfSuccess'); hfErr = $('hfErr');
    hfQuestion = $('hfQuestion'); hfLang = $('hfLang'); hfRoom = $('hfRoom'); hfNote = $('hfNote'); hfPreview = $('hfPreview');
    hfPhone = $('hfPhone'); toastEl = $('toast'); sendBtn = $('sendBtn');
    clearTicketsBtn = $('clearTicketsBtn'); clearLogBtn = $('clearLogBtn');
    pinForm = $('pinForm'); pinInput = $('pinInput'); pinErr = $('pinErr'); pinDesc = $('pinDesc'); pinModal = $('pinModal'); keysModal = $('keysModal');
    diyFile = $('diyFile');
  }

  var toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2100);
  }

  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? t('toast.copied') : t('toast.copyFail'));
      if (ok && done) done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(t('toast.copied')); if (done) done(); }, fallback);
    } else { fallback(); }
  }

  /* ───────── 静态文案 ───────── */
  function applyStaticLang() {
    var i, list;
    list = document.querySelectorAll('[data-i18n]');
    for (i = 0; i < list.length; i++) list[i].textContent = t(list[i].getAttribute('data-i18n'));
    list = document.querySelectorAll('[data-i18n-ph]');
    for (i = 0; i < list.length; i++) list[i].setAttribute('placeholder', t(list[i].getAttribute('data-i18n-ph')));
    list = document.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < list.length; i++) list[i].setAttribute('aria-label', t(list[i].getAttribute('data-i18n-aria')));
  }

  function renderFacts() {
    $('factCheckin').textContent = CONFIG.checkin[state.lang];
    $('factBreakfast').textContent = CONFIG.breakfast[state.lang];
    $('factCheckout').textContent = CONFIG.checkout[state.lang];
    $('factDesk').textContent = CONFIG.frontDesk.hours[state.lang];
  }

  /* ───────── 问答线程 ───────── */
  function sourceChip(s) {
    var label = state.lang === 'en' ? (s.shortEn || s.short) : s.short;
    return '<a class="src-chip" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(s.title) + '"><b>' + esc(s.id) + '</b>' + esc(label) + '</a>';
  }

  function answerBody(entry, idx, helpful, other) {
    var meta = '<span class="pill pill-cat">' + esc(catName(entry.cat)) + '</span>' +
      (entry.demo ? '<span class="pill pill-demo">' + esc(t('msg.demo')) + '</span>' : '<span class="pill pill-fact">' + esc(t('msg.fact')) + '</span>');
    var srcs = '';
    if (entry.src && entry.src.length) {
      srcs = '<div class="sources"><span class="sources-label">' + esc(t('msg.sources')) + '</span>' +
        entry.src.map(function (id) { return SOURCE_BY_ID[id] ? sourceChip(SOURCE_BY_ID[id]) : ''; }).join('') + '</div>';
    }
    var actions = '<div class="msg-actions">' +
      '<button type="button" class="act" data-act="helpful" data-msg="' + idx + '"' + (helpful ? ' disabled' : '') + '>' + esc(helpful ? t('msg.thanks') : t('msg.helpful')) + '</button>' +
      '<button type="button" class="act ask-desk" data-act="handoff" data-msg="' + idx + '">' + esc(t('msg.notSolved')) + '</button>' +
      '<button type="button" class="act" data-act="otherLang" data-msg="' + idx + '">' + (state.lang === 'zh' ? '对照英文' : 'Show Chinese') + '</button>' +
      '<button type="button" class="act" data-act="copyAns" data-msg="' + idx + '">' + (state.lang === 'zh' ? '复制答案' : 'Copy') + '</button></div>';
    return '<div class="msg bot" data-entry="' + esc(entry.id) + '"><span class="seal" aria-hidden="true">' + seal() + '</span><div class="bubble"><div class="bot-bubble"><div class="meta">' + meta + '</div><p' + (state.lang === 'en' ? ' class="en-answer" lang="en"' : ' lang="zh-CN"') + '>' + esc(entry.a[state.lang]) + '</p>' + (other ? '<p class="alt-answer" lang="' + (state.lang === 'zh' ? 'en' : 'zh-CN') + '">' + esc(entry.a[state.lang === 'zh' ? 'en' : 'zh']) + '</p>' : '') + srcs + actions + '</div></div></div>';
  }

  function msgHTML(m, idx) {
    if (m.role === 'user') {
      return '<div class="msg user"><div class="bubble"><div class="user-bubble">' + esc(m.text) + '</div></div></div>';
    }
    if (m.kind === 'welcome') {
      return '<div class="msg bot"><span class="seal" aria-hidden="true">' + seal() + '</span><div class="bubble"><div class="bot-bubble welcome"><h3>' + esc(t('welcome.title')) + '</h3><p>' + esc(t('welcome.body')) + '</p></div></div></div>';
    }
    if (m.kind === 'answer') {
      var e = BY_ID[m.entryId];
      return e ? answerBody(e, idx, !!m.helpful, !!m.showOther) : '';
    }
    if (m.kind === 'fallback') {
      var alt = '';
      if (m.alternatives && m.alternatives.length) {
        alt = '<div class="chips">' + m.alternatives.map(function (id) {
          var e = BY_ID[id]; if (!e) return '';
          var q = e.q[state.lang];
          return '<button type="button" class="chip" data-act="ask" data-q="' + esc(q) + '">' + esc(q) + '</button>';
        }).join('') + '</div>';
      }
      return '<div class="msg bot"><span class="seal" aria-hidden="true">' + seal() + '</span><div class="bubble"><div class="bot-bubble fallback">' +
        '<div class="meta"><span class="pill pill-demo">' + esc(t('msg.fallbackPill')) + '</span></div>' +
        '<p><strong>' + esc(t('msg.fallbackTitle')) + '</strong></p><p>' + esc(t('msg.fallbackBody')) + '</p>' + alt +
        '<div class="msg-actions"><button type="button" class="act ask-desk" data-act="handoff" data-msg="' + idx + '">' + esc(t('msg.fallbackDesk')) + '</button></div>' +
        '</div></div></div>';
    }
    if (m.kind === 'privacy') {
      return '<div class="msg bot"><span class="seal" aria-hidden="true">' + seal() + '</span><div class="bubble"><div class="bot-bubble privacy">' +
        '<div class="meta"><span class="pill pill-fact">' + esc(t('msg.privacyPill')) + '</span></div>' +
        '<p><strong>' + esc(t('msg.privacyTitle')) + '</strong></p><p>' + esc(t('msg.privacyBody')) + '</p>' +
        '</div></div></div>';
    }
    return '';
  }

  function renderThread() {
    var html = state.messages.map(function (m, i) { return msgHTML(m, i); }).join('');
    if (state.pending) {
      html += '<div class="msg bot" id="typingRow"><span class="seal" aria-hidden="true">' + seal() + '</span><div class="bubble"><div class="bot-bubble"><div class="typing" role="status" aria-label="' + esc(t('msg.typing')) + '"><i></i><i></i><i></i></div></div></div></div>';
    }
    thread.innerHTML = html;
    thread.scrollTop = thread.scrollHeight;
  }

  function renderQuick() {
    var ids = POPULAR[state.lang] || POPULAR.zh;
    var entries = ids.map(function (id) { return BY_ID[id]; }).filter(Boolean);
    if (entries.length < 2) entries = QA.slice(0, 4);
    var seen = {}, recent = [];
    for (var li = state.logs.length - 1; li >= 0 && recent.length < 2; li--) {
      var lg = state.logs[li];
      if (!lg || !lg.q || lg.kind === 'privacy') continue;
      if (seen[lg.q]) continue;
      seen[lg.q] = 1; recent.push(lg.q);
    }
    quick.innerHTML = '<span class="quick-label">' + esc(t('pop.label')) + '</span>' + entries.map(function (e) {
      var q = e.q[state.lang];
      return '<button type="button" class="chip" data-act="ask" data-q="' + esc(q) + '">' + esc(q) + '</button>';
    }).join('') + recent.map(function (q) {
      return '<button type="button" class="chip chip-recent" data-act="ask" data-q="' + esc(q) + '">↻ ' + esc(q) + '</button>';
    }).join('');
  }

  /* ───────── 提问 ───────── */
  function updateCount() { charCount.textContent = (askInput.value || '').length + ' / 300'; }
  function resetAskUI() {
    if (!askForm) return;
    askForm.classList.remove('invalid');
    if (askHint) { askHint.textContent = t('chat.hint'); askHint.classList.remove('warn'); }
  }
  function emptyInput() {
    askForm.classList.add('invalid');
    askHint.textContent = t('chat.empty'); askHint.classList.add('warn');
    askInput.focus();
    clearTimeout(state.emptyTimer);
    state.emptyTimer = setTimeout(function () { askForm.classList.remove('invalid'); }, 700);
  }

  function addLog(o) {
    state.logs.push({ t: Date.now(), kind: o.kind, q: (o.q || '').slice(0, 120), lang: o.lang, entry: o.entry || null, cat: o.cat || null });
    saveLogs();
  }

  function sendQuestion(raw) {
    if (state.pending) return false;
    var text = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (text.length > 300) text = text.slice(0, 300);
    if (!text) { emptyInput(); return false; }
    resetAskUI();
    state.pending = true;
    state.messages.push({ role: 'user', text: text });
    var sensitive = BGH.containsSensitiveId(text);
    renderThread();
    setTimeout(function () {
      if (sensitive) {
        addLog({ kind: 'privacy', q: '', lang: state.lang });
        state.messages.push({ role: 'bot', kind: 'privacy' });
      } else {
        var res = BGH.matchQuestion(text);
        if (res.entry) {
          addLog({ kind: 'match', q: text, lang: state.lang, entry: res.entry.id, cat: res.entry.cat });
          state.messages.push({ role: 'bot', kind: 'answer', entryId: res.entry.id, query: text });
        } else {
          addLog({ kind: 'fallback', q: text, lang: state.lang });
          state.messages.push({
            role: 'bot', kind: 'fallback', query: text,
            alternatives: (res.alternatives || []).map(function (e) { return e.id; })
          });
        }
      }
      state.pending = false;
      renderThread();
      if (state.tab === 'desk') renderDesk();
      if (state.modal.open && state.modal.view === 'form') { /* 不自动改动已打开的转接单 */ }
    }, 260);
    return true;
  }

  /* ───────── 问答库 ───────── */
  function renderLibrary() {
    if (!libGrid) return;
    var counts = { all: QA.length };
    QA.forEach(function (e) { counts[e.cat] = (counts[e.cat] || 0) + 1; });
    var chips = [{ id: 'all', label: t('lib.all') }].concat(CATEGORIES.map(function (c) { return { id: c.id, label: c[state.lang] || c.zh }; }));
    libFilters.innerHTML = chips.map(function (c) {
      return '<button type="button" class="chip" data-act="libcat" data-arg="' + c.id + '" aria-pressed="' + (state.libCat === c.id ? 'true' : 'false') + '">' +
        esc(c.label) + ' <span class="muted">' + (counts[c.id] || 0) + '</span></button>';
    }).join('');
    var q = (state.libQuery || '').trim().toLowerCase();
    var list = QA.filter(function (e) {
      if (state.libCat !== 'all' && e.cat !== state.libCat) return false;
      if (!q) return true;
      return [e.id, e.q.zh, e.q.en, e.a.zh, e.a.en].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    libCount.textContent = t('lib.count', { n: list.length, total: QA.length });
    if (!list.length) { libGrid.innerHTML = '<div class="empty" style="grid-column:1/-1">' + esc(t('lib.empty')) + '</div>'; return; }
    libGrid.innerHTML = list.map(function (e) {
      var meta = '<span class="pill pill-cat">' + esc(catName(e.cat)) + '</span>' +
        (e.demo ? '<span class="pill pill-demo">' + esc(t('msg.demo')) + '</span>' : '<span class="pill pill-fact">' + esc(t('msg.fact')) + '</span>') +
        '<span class="pill pill-id">' + esc(e.id) + '</span>';
      var srcs = (e.src || []).map(function (id) { return SOURCE_BY_ID[id] ? sourceChip(SOURCE_BY_ID[id]) : ''; }).join('');
      var askQ = e.q[state.lang];
      return '<article class="qa-card">' +
        '<div class="meta">' + meta + '</div>' +
        '<p class="q-zh" lang="zh-CN">' + esc(e.q.zh) + '</p>' +
        '<p class="a-zh" lang="zh-CN">' + esc(e.a.zh) + '</p>' +
        '<div class="divider"></div>' +
        '<p class="q-en" lang="en">' + esc(e.q.en) + '</p>' +
        '<p class="a-en" lang="en">' + esc(e.a.en) + '</p>' +
        '<div class="foot">' + srcs + '<button type="button" class="use" data-act="useLib" data-q="' + esc(askQ) + '">' + esc(t('lib.use')) + '</button></div>' +
        '</article>';
    }).join('');
  }

  /* ───────── 出处 ───────── */
  function renderSources() {
    if (!srcList) return;
    srcList.innerHTML = SOURCES.map(function (s) {
      var badge = s.primary !== false ? '<span class="badge-note">' + esc(t('src.primary')) + '</span>' : '<span class="badge-warn">' + esc(t('src.secondary')) + '</span>';
      var supports = state.lang === 'en' ? (s.supportsEn || s.supports) : s.supports;
      var date = state.lang === 'en' && s.dateEn ? s.dateEn : s.date;
      return '<article class="src-card" data-sid="' + esc(s.id) + '">' +
        '<div class="sid">' + esc(s.id) + '</div>' +
        '<div><h3>' + esc(s.title) + '</h3>' +
        '<p class="pub">' + esc(s.publisher[state.lang] || s.publisher.zh) + ' · ' + esc(date) + '</p>' +
        '<p class="supports"><b>' + esc(t('src.supportsLbl')) + '</b>' + esc(supports) + '</p>' +
        '<span class="url">' + esc(s.url) + '</span></div>' +
        '<div class="col">' + badge +
        '<a class="btn btn-ghost btn-sm" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('src.open')) + '</a>' +
        '<span class="date">' + esc(t('src.accessed')) + ' ' + esc(s.accessed) + '</span></div>' +
        '</article>';
    }).join('');
  }

  /* ───────── 前台工作台 ───────── */
  function computeSelftest() {
    var boundary = OUT_OF_SCOPE.map(function (q) {
      var m = BGH.matchQuestion(q);
      return { q: q, got: m.entry ? m.entry.id : null };
    });
    if (state.datasetSource === 'custom') {
      var results = [];
      QA.forEach(function (e) {
        ['zh', 'en'].forEach(function (l) {
          var m = BGH.matchQuestion(e.q[l]);
          results.push({ q: e.q[l], expect: e.id, got: m.entry ? m.entry.id : null, score: m.score, pass: !!m.entry && m.entry.id === e.id });
        });
      });
      var sp = 0;
      QA.forEach(function (e) {
        var a = BGH.matchQuestion(e.q.zh), b = BGH.matchQuestion(e.q.en);
        if (a.entry && a.entry.id === e.id && b.entry && b.entry.id === e.id) sp++;
      });
      return { custom: true, passed: results.filter(function (x) { return x.pass; }).length, total: results.length, selfPassed: sp, selfTotal: QA.length, results: results, boundary: boundary };
    }
    var r = BGH.runSelfTest();
    return { custom: false, passed: r.passed, total: r.total, selfPassed: r.selfPassed, selfTotal: r.selfTotal, results: r.results, boundary: boundary };
  }

  function renderBadge() {
    var pending = state.tickets.filter(function (x) { return x.status !== 'done'; }).length;
    ticketBadge.textContent = pending ? String(pending) : '';
  }

  function ticketText(tk) {
    var no = tk.no || t('ticket.noPreview');
    var tkTitle = state.lang === 'en' ? ('[' + brandEn() + ' · Front desk ticket]') : ('【' + brandZh() + ' · 前台转接单】');
    var lines = [
      tkTitle,
      t('ticket.no') + no,
      t('ticket.time') + fmtDateTime(tk.ts || Date.now()),
      t('ticket.lang') + langLabel(tk.lang || state.lang),
      t('ticket.q') + (tk.question || t('ticket.none')),
      t('ticket.room') + (tk.room || t('ticket.none'))
    ];
    if (tk.note) lines.push(t('ticket.note') + tk.note);
    lines.push(t('ticket.status') + (tk.status === 'done' ? t('desk.statusDone') : t('desk.statusPending')));
    lines.push(t('ticket.foot'));
    return lines.join('\n');
  }

  function resetClearButtons() {
    if (clearTicketsBtn) clearTicketsBtn.textContent = t('desk.clearTickets');
    if (clearLogBtn) clearLogBtn.textContent = t('desk.clearLog');
  }

  function renderSelftest(self) {
    var ok20 = self.passed === self.total;
    var ok40 = self.selfPassed === self.selfTotal;
    var boundaryOk = self.boundary.filter(function (b) { return !b.got; }).length;
    var allOut = boundaryOk === self.boundary.length;
    var html = '<div class="self-summary">' +
      '<span class="pill ' + (ok20 ? 'pill-fact' : 'pill-demo') + '">' + esc(self.custom ? (state.lang === 'en' ? 'Custom answer book self-match (zh + en)' : '当前自定义题库自匹配（中英各一遍）') : t('desk.self20')) + ' ' + self.passed + ' / ' + self.total + '</span>' +
      '<span class="pill ' + (ok40 ? 'pill-fact' : 'pill-demo') + '">' + esc(t('desk.self40')) + ' ' + self.selfPassed + ' / ' + self.selfTotal + '</span>' +
      '<span class="pill ' + (allOut ? 'pill-fact' : 'pill-demo') + '">' + esc(t('desk.selfOut')) + ' ' + boundaryOk + ' / ' + self.boundary.length + '</span>' +
      '</div>';
    html += '<p class="muted" style="margin:0 0 6px">' + esc(t('desk.selfNote')) + '</p>';
    html += '<p class="muted" style="margin:0 0 8px">' + esc(allOut ? t('desk.selfBoundaryOk') : t('desk.selfBoundaryBad')) +
      self.boundary.map(function (b) { return esc(b.q) + (b.got ? ' → ' + esc(b.got) : ''); }).join(' · ') + '</p>';
    html += '<details class="self-detail"><summary>' + esc(t('desk.selfDetail')) + '</summary>' +
      '<table class="self-table"><thead><tr><th>#</th><th>' + esc(t('desk.selfQ')) + '</th><th>' + esc(t('desk.selfExpect')) + '</th><th>' + esc(t('desk.selfGot')) + '</th><th>' + esc(t('desk.selfScore')) + '</th><th></th></tr></thead><tbody>' +
      self.results.map(function (r, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.q) + '</td><td>' + esc(r.expect) + '</td><td>' + esc(r.got || '—') + '</td><td>' + esc(r.score) + '</td><td class="' + (r.pass ? 'ok' : 'bad') + '">' + esc(r.pass ? t('desk.selfPass') : t('desk.selfFail')) + '</td></tr>';
      }).join('') + '</tbody></table></details>';
    selfTest.innerHTML = html;
  }

  function renderDesk() {
    if (!deskStats) return;
    var pending = state.tickets.filter(function (x) { return x.status !== 'done'; }).length;
    var hits = state.logs.filter(function (x) { return x.kind === 'match'; }).length;
    var fallback = state.logs.filter(function (x) { return x.kind === 'fallback'; }).length;
    deskStats.innerHTML = [
      [state.logs.length, t('desk.stat.total')],
      [hits, t('desk.stat.hit')],
      [fallback, t('desk.stat.fallback')],
      [pending, t('desk.stat.pending')]
    ].map(function (x) { return '<div class="stat"><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('');

    var tickets = state.tickets.slice().sort(function (a, b) { return b.ts - a.ts; });
    ticketSummary.textContent = tickets.length ? (tickets.length + ' · ' + pending + ' ' + t('desk.statusPending')) : '';
    if (!tickets.length) {
      ticketList.innerHTML = '<div class="empty">' + esc(t('desk.ticketsEmpty')) + '</div>';
    } else {
      ticketList.innerHTML = tickets.map(function (tk) {
        var done = tk.status === 'done';
        var bits = '';
        if (tk.room) bits += ' · ' + esc(t('desk.room') + ' ' + tk.room);
        if (tk.note) bits += ' · ' + esc(t('desk.note') + ' ' + tk.note);
        return '<div class="ticket' + (done ? ' done' : '') + '">' +
          '<div class="t-head"><span class="no">' + esc(tk.no) + '</span>' +
          '<span class="pill ' + (done ? 'pill-fact' : 'pill-demo') + '">' + esc(done ? t('desk.statusDone') : t('desk.statusPending')) + '</span>' +
          '<span class="when">' + esc(fmtDateTime(tk.ts)) + '</span></div>' +
          '<p class="t-q">' + esc(tk.question || t('ticket.none')) + '</p>' +
          '<p class="t-meta">' + esc(t('desk.lang') + '：' + langLabel(tk.lang)) + bits + '</p>' +
          '<div class="t-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="ticketToggle" data-no="' + esc(tk.no) + '">' + esc(done ? t('desk.reopen') : t('desk.markDone')) + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="ticketCopy" data-no="' + esc(tk.no) + '">' + esc(t('desk.copy')) + '</button>' +
          '</div></div>';
      }).join('');
    }

    var logs = state.logs.slice().reverse().slice(0, 30);
    logSummary.textContent = logs.length ? t('desk.logSummary') : '';
    if (!logs.length) {
      logList.innerHTML = '<div class="empty">' + esc(t('desk.logEmpty')) + '</div>';
    } else {
      logList.innerHTML = '<table class="log-table"><thead><tr><th>' + esc(t('desk.logTime')) + '</th><th>' + esc(t('desk.logQ')) + '</th><th>' + esc(t('desk.logResult')) + '</th></tr></thead><tbody>' +
        logs.map(function (x) {
          var result;
          if (x.kind === 'match' && x.entry && BY_ID[x.entry]) result = catName(x.cat) + ' · ' + BY_ID[x.entry].q[state.lang];
          else if (x.kind === 'privacy') result = t('desk.logBlocked');
          else result = t('desk.logMiss');
          return '<tr><td class="t">' + esc(fmtClock(x.t)) + '</td><td>' + esc(x.kind === 'privacy' ? t('desk.logHidden') : (x.q || '')) + '</td><td>' + esc(result) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }

    if (!state.self) state.self = computeSelftest();
    renderSelftest(state.self);
    resetClearButtons();
    renderBadge();
  }

  function clearWithConfirm(kind) {
    if (state.confirmClear !== kind) {
      state.confirmClear = kind;
      resetClearButtons();
      (kind === 'tickets' ? clearTicketsBtn : clearLogBtn).textContent = t('desk.confirm');
      clearTimeout(state.confirmTimer);
      state.confirmTimer = setTimeout(function () { state.confirmClear = null; resetClearButtons(); }, 3200);
      return;
    }
    clearTimeout(state.confirmTimer);
    state.confirmClear = null;
    resetClearButtons();
    requirePin(kind === 'tickets' ? '清空全部转接单' : '清空提问记录', function () {
      if (kind === 'tickets') { state.tickets = []; saveTickets(); toast(t('toast.clearedTickets')); }
      else { state.logs = []; saveLogs(); toast(t('toast.clearedLog')); }
      renderDesk();
    });
  }

  /* ───────── 转前台弹窗 ───────── */
  function currentPreviewTicket() {
    return { question: state.modal.q || '', room: (hfRoom.value || '').trim(), note: (hfNote.value || '').trim(), lang: state.lang, ts: Date.now() };
  }
  function renderPreview() {
    if (!state.modal.open || state.modal.view !== 'form') return;
    hfPreview.textContent = ticketText(currentPreviewTicket());
  }
  function setPreviewText() { if (hfPreview) hfPreview.textContent = ticketText(currentPreviewTicket()); }

  function renderModal() {
    if (!state.modal.open) return;
    var m = state.modal;
    hfForm.hidden = m.view !== 'form';
    hfSuccess.hidden = m.view !== 'success';
    hfQuestion.textContent = m.q || t('modal.noQuestion');
    hfQuestion.className = 'val' + (m.q ? '' : ' empty');
    hfLang.textContent = langLabel(state.lang);
    hfPhone.textContent = t('modal.phoneLine', {
      phone: CONFIG.frontDesk.phone, ext: CONFIG.frontDesk.extension, hours: CONFIG.frontDesk.hours[state.lang]
    });
    if (m.view === 'form') {
      renderPreview();
    } else if (m.ticket) {
      var tk = m.ticket;
      $('hfNo').textContent = tk.no;
      $('hfDoneMeta').textContent = t('modal.doneMeta');
      $('hfDonePreview').textContent = ticketText(tk);
    }
  }

  function openHandoff(msgIdx) {
    var q = '';
    if (typeof msgIdx === 'number' && state.messages[msgIdx]) q = state.messages[msgIdx].query || '';
    if (!q) {
      for (var i = state.messages.length - 1; i >= 0; i--) {
        if (state.messages[i].role === 'user') { q = state.messages[i].text; break; }
      }
    }
    if (q && BGH.containsSensitiveId(q)) q = '';
    var m = state.modal;
    m.open = true; m.view = 'form'; m.q = q; m.ticket = null;
    m.returnFocus = document.activeElement;
    hfRoom.value = ''; hfNote.value = ''; hfErr.textContent = '';
    renderModal();
    modalEl.hidden = false;
    document.body.style.overflow = 'hidden';
    var dlg = modalEl.querySelector('.modal');
    if (dlg) setTimeout(function () { try { dlg.focus(); } catch (e) {} }, 30);
  }

  function closeModal() {
    if (modalEl.hidden) return;
    modalEl.hidden = true;
    state.modal.open = false;
    state.modal.view = 'form';
    document.body.style.overflow = '';
    if (state.modal.returnFocus && state.modal.returnFocus.focus) { try { state.modal.returnFocus.focus(); } catch (e) {} }
  }

  function nextTicketNo(ts) {
    var d = new Date(ts), prefix = 'BG-' + pad(d.getMonth() + 1) + pad(d.getDate()) + '-';
    var exists = {};
    state.tickets.forEach(function (x) { exists[x.no] = 1; });
    var n = 1;
    while (exists[prefix + ('00' + n).slice(-3)]) n++;
    return prefix + ('00' + n).slice(-3);
  }

  function createTicket() {
    if (state.modal.view !== 'form') return;
    var room = (hfRoom.value || '').trim();
    var note = (hfNote.value || '').trim();
    if (room && !/^[A-Za-z0-9-]{1,8}$/.test(room)) { hfErr.textContent = t('modal.errRoom'); hfRoom.focus(); return; }
    if (BGH.containsSensitiveId((state.modal.q || '') + ' ' + room + ' ' + note)) { hfErr.textContent = t('modal.errId'); return; }
    hfErr.textContent = '';
    var ts = Date.now();
    var tk = { no: nextTicketNo(ts), ts: ts, question: state.modal.q || '', lang: state.lang, room: room, note: note, status: 'pending' };
    state.tickets.push(tk);
    saveTickets();
    state.modal.ticket = tk;
    state.modal.view = 'success';
    renderModal();
    renderBadge();
    if (state.tab === 'desk') renderDesk();
    toast(t('toast.ticketCreated'));
  }

  function copyCurrentTicket() {
    var text = state.modal.view === 'success' && state.modal.ticket
      ? ticketText(state.modal.ticket)
      : ticketText(currentPreviewTicket());
    copyText(text);
  }

  /* ───────── 标签页与语言 ───────── */
  function switchTab(tab, scroll) {
    if (['chat', 'library', 'sources', 'desk', 'diy'].indexOf(tab) < 0) tab = 'chat';
    state.tab = tab;
    ['chat', 'library', 'sources', 'desk', 'diy'].forEach(function (id) {
      var b = $('tab-' + id), p = $('panel-' + id);
      var on = id === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      p.hidden = !on;
    });
    state.confirmClear = null; clearTimeout(state.confirmTimer);
    if (tab === 'library') renderLibrary();
    if (tab === 'sources') renderSources();
    if (tab === 'desk') renderDesk();
    if (tab === 'diy') { syncDiyForm(); renderDiyReport('', ''); renderDiyStatus(); }
    resetClearButtons();
    if (scroll) {
      var p = $('panel-' + tab);
      var y = p.getBoundingClientRect().top + window.scrollY - 78;
      try { window.scrollTo({ top: y, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, y); }
    }
  }

  function flashSource(id) {
    setTimeout(function () {
      var el = srcList.querySelector('[data-sid="' + id + '"]');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 120);
  }

  function applyLang() {
    document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.setAttribute('data-lang', state.lang);
    applyStaticLang();
    var btns = document.querySelectorAll('[data-lang-btn]');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-lang-btn') === state.lang ? 'true' : 'false');
    document.title = currentTitle();
    renderFacts();
    renderThread();
    renderQuick();
    renderLibrary();
    renderSources();
    renderDesk();
    if (state.modal.open) renderModal();
    resetAskUI();
    updateCount();
    applyCfg();
    renderTip();
  }

  function setLang(l) {
    if (l !== 'zh' && l !== 'en') l = 'zh';
    state.lang = l;
    save(LANG_KEY, l);
    applyLang();
  }

  /* ───────── 事件 ───────── */
  function onClick(ev) {
    var el = ev.target;
    var tabBtn = el.closest ? el.closest('[data-tab]') : null;
    if (tabBtn) { switchTab(tabBtn.getAttribute('data-tab'), true); return; }
    var langBtn = el.closest ? el.closest('[data-lang-btn]') : null;
    if (langBtn) { setLang(langBtn.getAttribute('data-lang-btn')); return; }
    var actEl = el.closest ? el.closest('[data-act]') : null;
    if (!actEl) return;
    var act = actEl.getAttribute('data-act');
    switch (act) {
      case 'home': ev.preventDefault(); switchTab('chat', true); break;
      case 'ask': sendQuestion(actEl.getAttribute('data-q')); break;
      case 'handoff': {
        var mv = actEl.getAttribute('data-msg');
        openHandoff(mv === null || mv === '' ? undefined : Number(mv)); break;
      }
      case 'history': switchTab('chat', true); sendQuestion(BY_ID.building.q[state.lang]); break;
      case 'toSource': switchTab('sources', true); flashSource(actEl.getAttribute('data-arg')); break;
      case 'helpful': {
        var mi = Number(actEl.getAttribute('data-msg'));
        var m = state.messages[mi];
        if (m && m.role === 'bot' && !m.helpful) { m.helpful = true; renderThread(); toast(t('toast.helpful')); }
        break;
      }
      case 'closeModal': closeModal(); break;
      case 'otherLang': {
        var ox = Number(actEl.getAttribute('data-msg'));
        if (state.messages[ox]) { state.messages[ox].showOther = !state.messages[ox].showOther; renderThread(); }
        break;
      }
      case 'copyAns': {
        var cix = Number(actEl.getAttribute('data-msg')), cm = state.messages[cix];
        var ce = cm && BY_ID[cm.entryId];
        if (ce) { copyText(ce.a[state.lang] + '\n— ' + brandZh() + ' / ' + brandEn(), function () { toast(state.lang === 'zh' ? '答案已复制' : 'Answer copied'); }); }
        break;
      }
      case 'nextTip': nextTip(); break;
      case 'tryTip': tryTip(); break;
      case 'showKeys': showKeys(); break;
      case 'closeKeys': closeKeys(); break;
      case 'copySsid': copySsid(); break;
      case 'copyPass': copyPass(); break;
      case 'copyTicket': copyCurrentTicket(); break;
      case 'createTicket': createTicket(); break;
      case 'viewDesk': closeModal(); switchTab('desk', true); break;
      case 'libcat': state.libCat = actEl.getAttribute('data-arg'); renderLibrary(); break;
      case 'useLib': {
        var q = actEl.getAttribute('data-q');
        switchTab('chat', true);
        sendQuestion(q);
        break;
      }
      case 'ticketToggle': {
        var no = actEl.getAttribute('data-no');
        for (var i = 0; i < state.tickets.length; i++) {
          if (state.tickets[i].no === no) { state.tickets[i].status = state.tickets[i].status === 'done' ? 'pending' : 'done'; break; }
        }
        saveTickets(); renderDesk();
        break;
      }
      case 'ticketCopy': {
        var no2 = actEl.getAttribute('data-no');
        for (var j = 0; j < state.tickets.length; j++) {
          if (state.tickets[j].no === no2) { copyText(ticketText(state.tickets[j])); break; }
        }
        break;
      }
      case 'clearTickets': clearWithConfirm('tickets'); break;
      case 'clearLog': clearWithConfirm('log'); break;
      case 'rerun': state.self = computeSelftest(); renderDesk(); break;
      case 'saveCfg': onCfgInput(); toast(state.lastCfgBad ? '有字段超出范围，已保留上一个有效值' : '已保存并应用'); break;
      case 'resetCfg': resetCfg(); break;
      case 'dlSample': downloadSampleCSV(); break;
      case 'importQA': applyImport(); break;
      case 'resetQA': requirePin('恢复默认 40 条题库', doResetQA); break;
      case 'oneDemo': runOneClick(); break;
      case 'exportAll': exportAll(); break;
      case 'clearAll': requirePin('清空本机使用数据', doClearAll); break;
      case 'pinCancel': closePin(); break;
    }
  }

  function onKeydown(ev) {
    if (ev.key === 'Escape' && pinModal && !pinModal.hidden) { closePin(); return; }
    if (ev.key === 'Escape' && keysModal && !keysModal.hidden) { closeKeys(); return; }
    if (ev.key === 'Escape' && !modalEl.hidden) { closeModal(); return; }
    var tg = ev.target, tag = tg && tg.tagName ? tg.tagName.toUpperCase() : '';
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable);
    if (!typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      var k = ev.key;
      var tabsAll = ['chat', 'library', 'sources', 'desk', 'diy'];
      if (k >= '1' && k <= '5') { switchTab(tabsAll[Number(k) - 1], true); var tb = $('tab-' + tabsAll[Number(k) - 1]); if (tb) tb.focus(); ev.preventDefault(); return; }
      if (k === 'l' || k === 'L') { setLang(state.lang === 'zh' ? 'en' : 'zh'); return; }
      if (k === 'h' || k === 'H') { openHandoff(); return; }
      if (k === '?') { ev.preventDefault(); showKeys(); return; }
      if (k === '/') { ev.preventDefault(); switchTab('chat', true); askInput.focus(); return; }
    }
    var tabsEl = ev.target.closest ? ev.target.closest('.tabs') : null;
    if (tabsEl && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
      var ids = ['chat', 'library', 'sources', 'desk', 'diy'];
      var cur = ids.indexOf(state.tab);
      var next = ids[(cur + (ev.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
      switchTab(next, true);
      var b = $('tab-' + next); if (b) b.focus();
      ev.preventDefault();
    }
  }

  function bind() {
    askForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = askInput.value;
      if (sendQuestion(v)) { askInput.value = ''; updateCount(); }
    });
    askInput.addEventListener('input', function () { updateCount(); resetAskUI(); });
    libSearch.addEventListener('input', function () { state.libQuery = libSearch.value; renderLibrary(); });
    hfRoom.addEventListener('input', function () { hfErr.textContent = ''; renderPreview(); });
    hfNote.addEventListener('input', function () { hfErr.textContent = ''; renderPreview(); });
    modalEl.addEventListener('click', function (ev) { if (ev.target === modalEl) closeModal(); });
    if (pinForm) pinForm.addEventListener('submit', submitPin);
    if (pinModal) pinModal.addEventListener('click', function (ev) { if (ev.target === pinModal) closePin(); });
    var dp = $('panel-diy');
    if (dp) dp.addEventListener('input', function (ev) {
      var el = ev.target;
      if (el && el.getAttribute && el.getAttribute('data-cfg')) onCfgInput();
    });
    if (diyFile) diyFile.addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (f) onDiyFile(f);
    });
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeydown);
  }

  /* ───────── DIY：配置、换数据、一键功能、管理员口令 ───────── */
  function seal() { return esc((state.cfg && state.cfg.logoText) || '巴'); }
  function brandZh() { return (state.cfg && state.cfg.brandZh) || CONFIG.hotelName.zh; }
  function brandEn() { return (state.cfg && state.cfg.brandEn) || CONFIG.hotelName.en; }
  function currentTitle() {
    return state.lang === 'en' ? (brandEn() + ' Resident Assistant｜' + brandZh() + '住客助手') : (brandZh() + ' · 住客助手｜' + brandEn() + ' Resident Assistant');
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function c(x) { return Math.max(0, Math.min(255, Math.round(x + x * f))); }
    return '#' + ((1 << 24) + (c(r) << 16) + (c(g) << 8) + c(b)).toString(16).slice(1);
  }
  function normCfg(raw) {
    var d = {}, k;
    for (k in DEFAULT_CFG) d[k] = DEFAULT_CFG[k];
    if (raw && typeof raw === 'object') { for (k in DEFAULT_CFG) { if (raw[k] != null) d[k] = raw[k]; } }
    ['brandZh', 'brandEn', 'heroZh', 'heroEn', 'ledeZh', 'ledeEn', 'phone'].forEach(function (k) {
      d[k] = String(d[k]).trim(); if (!d[k]) d[k] = DEFAULT_CFG[k];
    });
    d.ext = String(d.ext == null ? DEFAULT_CFG.ext : d.ext).trim().slice(0, 6); if (!d.ext) d.ext = DEFAULT_CFG.ext;
    d.logoText = String(d.logoText).trim().slice(0, 2); if (!d.logoText) d.logoText = DEFAULT_CFG.logoText;
    if (!/^#[0-9a-fA-F]{6}$/.test(String(d.primary))) d.primary = DEFAULT_CFG.primary;
    d.primary = String(d.primary).toLowerCase();
    d.threshold = Number(d.threshold); if (!isFinite(d.threshold)) d.threshold = DEFAULT_CFG.threshold;
    d.threshold = Math.max(1.5, Math.min(10, Math.round(d.threshold * 100) / 100));
    d.pin = String(d.pin == null ? '' : d.pin); if (!/^\d{4,8}$/.test(d.pin)) d.pin = DEFAULT_CFG.pin;
    return d;
  }
  function updateDynamicCounts() {
    var en = state.lang === 'en';
    if ($('corpusNote')) $('corpusNote').textContent = en ? (QA.length + ' bilingual answers · 6 sources') : (QA.length + ' 组中英问答 · 6 条史实出处');
    if ($('libSub')) {
      var base = T['lib.sub'][en ? 1 : 0];
      $('libSub').textContent = en ? base.replace('40 bilingual pairs', QA.length + ' bilingual pairs') : base.replace('40 组', QA.length + ' 组');
    }
  }
  function applyCfg() {
    var c = state.cfg; if (!c) return;
    document.documentElement.style.setProperty('--brick', c.primary);
    document.documentElement.style.setProperty('--brick-deep', shade(c.primary, -0.28));
    if ($('brandName')) $('brandName').textContent = c.brandZh;
    if ($('brandSub')) $('brandSub').textContent = (c.brandEn || 'BAGONG HOUSE').toUpperCase() + ' · 1910';
    if ($('brandSeal')) $('brandSeal').textContent = c.logoText;
    if ($('heroZh')) $('heroZh').textContent = c.heroZh;
    if ($('heroEn')) $('heroEn').textContent = c.heroEn;
    if ($('heroLede')) $('heroLede').textContent = state.lang === 'en' ? c.ledeEn : c.ledeZh;
    var brandA = document.querySelector('.brand');
    if (brandA) brandA.setAttribute('aria-label', c.brandZh + ' ' + c.brandEn);
    CONFIG.frontDesk.phone = c.phone; CONFIG.frontDesk.extension = c.ext;
    CONFIG.hotelName.zh = c.brandZh; CONFIG.hotelName.en = c.brandEn;
    BGH.setThreshold(c.threshold);
    document.title = currentTitle();
    updateDynamicCounts();
    if ($('diyPrimaryHex')) $('diyPrimaryHex').textContent = c.primary;
  }
  function syncDiyForm() {
    if (!state.cfg) return;
    var inputs = document.querySelectorAll('#panel-diy [data-cfg]');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].value = state.cfg[inputs[i].getAttribute('data-cfg')];
      inputs[i].classList.remove('invalid');
    }
    if ($('diyPrimaryHex')) $('diyPrimaryHex').textContent = state.cfg.primary;
  }
  function readCfgForm() {
    var c = {}, k;
    for (k in state.cfg) c[k] = state.cfg[k];
    var bad = [];
    var inputs = document.querySelectorAll('#panel-diy [data-cfg]');
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i], key = el.getAttribute('data-cfg'), v = el.value;
      if (key === 'threshold') {
        var n = Number(v);
        if (!isFinite(n) || n < 1.5 || n > 10) { bad.push(key); el.classList.add('invalid'); }
        else { el.classList.remove('invalid'); c.threshold = Math.round(n * 100) / 100; }
      } else if (key === 'pin') {
        if (!/^\d{4,8}$/.test(String(v))) { bad.push(key); el.classList.add('invalid'); }
        else { el.classList.remove('invalid'); c.pin = String(v); }
      } else if (key === 'primary') {
        if (!/^#[0-9a-fA-F]{6}$/.test(String(v))) { bad.push(key); el.classList.add('invalid'); }
        else { el.classList.remove('invalid'); c.primary = String(v).toLowerCase(); }
      } else {
        var str = String(v).trim();
        if (!str) { bad.push(key); el.classList.add('invalid'); continue; }
        el.classList.remove('invalid');
        if (key === 'logoText') str = str.slice(0, 2);
        if (key === 'ext') str = str.slice(0, 6);
        c[key] = str;
      }
    }
    return { cfg: c, bad: bad };
  }
  function onCfgInput() {
    if (!state.cfg) return 0;
    var r = readCfgForm();
    state.cfg = r.cfg;
    state.lastCfgBad = r.bad.length;
    save(CFG_KEY, state.cfg);
    applyCfg();
    if (state.tab === 'diy') renderDiyStatus();
    if ($('diySaved')) $('diySaved').textContent = r.bad.length ? '有字段超出范围，已保留上一个有效值' : '已保存 · 刷新后保留';
    renderThread();
    if (state.modal.open) renderModal();
    return r.bad.length;
  }
  function resetCfg() {
    var pin = state.cfg.pin;
    state.cfg = normCfg({ pin: pin });
    save(CFG_KEY, state.cfg);
    applyCfg();
    syncDiyForm();
    renderThread();
    renderQuick();
    if (state.modal.open) renderModal();
    if ($('diySaved')) $('diySaved').textContent = '';
    toast('外观已恢复默认（管理员口令保留）');
  }
  function renderDiyStatus() {
    var el = $('diyDataset');
    if (el && state.cfg) el.textContent = '当前题库：' + QA.length + ' 条（' + (state.datasetSource === 'custom' ? '自定义 · 已存本机' : '默认题库') + '）';
    if ($('importBtn')) $('importBtn').disabled = !state.importPreview;
  }
  function renderDiyReport(kind, html) {
    var el = $('diyReport');
    if (!el) return;
    el.className = 'diy-report' + (kind ? ' ' + kind : '');
    el.innerHTML = html || '';
  }
  function splitList(v) {
    if (Array.isArray(v)) return v.map(function (x) { return String(x).trim(); }).filter(Boolean);
    if (v == null) return [];
    return String(v).split(/[|、;；]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function csvCell(v) {
    v = String(v == null ? '' : v);
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function parseCSV(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var rows = [], row = [], cur = '', q = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') { q = true; }
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') { cur += ch; }
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function validateEntries(list, offset) {
    var errors = [], out = [], seen = {}, ids = CATEGORIES.map(function (c) { return c.id; });
    if (!Array.isArray(list) || !list.length) return { entries: [], errors: ['没有数据行'] };
    if (list.length > 500) errors.push('共 ' + list.length + ' 条，超过单次 500 条上限');
    list.forEach(function (e, i) {
      e = e || {};
      var row = i + offset, before = errors.length;
      if (e._err) errors.push('第 ' + row + ' 行 · ' + e._err);
      var id = String(e.id == null ? '' : e.id).trim();
      if (!id) errors.push('第 ' + row + ' 行 · 字段 id：必填');
      else if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) errors.push('第 ' + row + ' 行 · 字段 id：“' + id + '”只能用字母、数字、下划线或连字符，最长 32 位');
      else if (seen[id]) errors.push('第 ' + row + ' 行 · 字段 id：与第 ' + seen[id] + ' 行重复');
      else seen[id] = row;
      var cat = String(e.cat == null ? '' : e.cat).trim();
      if (ids.indexOf(cat) < 0) errors.push('第 ' + row + ' 行 · 字段 cat：未知分类“' + cat + '”（可用 ' + ids.join(' / ') + '）');
      ['zh', 'en'].forEach(function (l) {
        ['q', 'a'].forEach(function (k) {
          var v = e[k] && e[k][l] != null ? String(e[k][l]).trim() : '';
          if (!v) errors.push('第 ' + row + ' 行 · 字段 ' + (k === 'q' ? 'question_' : 'answer_') + l + '：必填');
        });
      });
      var src = Array.isArray(e.src) ? e.src.map(function (s) { return String(s).trim(); }).filter(Boolean) : splitList(e.src);
      src.forEach(function (s) { if (!SOURCE_BY_ID[s]) errors.push('第 ' + row + ' 行 · 字段 src：未知出处编号“' + s + '”（可用 S1–S6）'); });
      var kzh = splitList(e.kw && e.kw.zh), ken = splitList(e.kw && e.kw.en);
      if (!kzh.length && !ken.length) errors.push('第 ' + row + ' 行 · 字段 keywords_zh / keywords_en：至少填一个关键词');
      if (errors.length > before) return;
      out.push({
        id: id, cat: cat, demo: !!e.demo, src: src,
        q: { zh: String(e.q.zh).trim(), en: String(e.q.en).trim() },
        a: { zh: String(e.a.zh).trim(), en: String(e.a.en).trim() },
        kw: { zh: kzh.filter(function (x, ix) { return kzh.indexOf(x) === ix; }), en: ken.filter(function (x, ix) { return ken.indexOf(x) === ix; }) }
      });
    });
    return { entries: out, errors: errors };
  }
  function importFromCSV(text) {
    var rows = parseCSV(text);
    if (!rows.length) throw new Error('CSV 为空');
    var header = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    var idx = {}; header.forEach(function (h, i) { if (h) idx[h] = i; });
    var req = ['id', 'cat', 'question_zh', 'question_en', 'answer_zh', 'answer_en'];
    var missing = req.filter(function (c) { return idx[c] == null; });
    if (missing.length) throw new Error('CSV 缺少列：' + missing.join(', '));
    if (rows.length < 2) throw new Error('CSV 只有表头，没有数据行');
    var raw = rows.slice(1).map(function (r) {
      function g(c) { return idx[c] == null ? '' : String(r[idx[c]] == null ? '' : r[idx[c]]).trim(); }
      var dv = g('demo').toLowerCase();
      var allowed = ['', 'true', '1', 'yes', '是', 'y', 'false', '0', 'no', '否', 'n'];
      var e = {
        id: g('id'), cat: g('cat'),
        demo: (dv === 'true' || dv === '1' || dv === 'yes' || dv === '是' || dv === 'y'),
        src: splitList(g('src')),
        q: { zh: g('question_zh'), en: g('question_en') },
        a: { zh: g('answer_zh'), en: g('answer_en') },
        kw: { zh: splitList(g('keywords_zh')), en: splitList(g('keywords_en')) }
      };
      if (allowed.indexOf(dv) < 0) e._err = '字段 demo：只能填 true 或 false（当前“' + g('demo') + '”）';
      return e;
    });
    return validateEntries(raw, 2);
  }
  function importFromJSON(text) {
    var data = JSON.parse(text);
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
    if (!list) throw new Error('JSON 需为数组，或 {"items":[...]}');
    var raw = list.map(function (x) {
      x = x || {};
      return {
        id: x.id, cat: x.cat,
        demo: (x.demo === true || x.demo === 'true' || x.demo === 1 || x.demo === '1' || x.demo === 'yes' || x.demo === '是'),
        src: Array.isArray(x.src) ? x.src : splitList(x.src),
        q: x.q || { zh: x.question_zh, en: x.question_en },
        a: x.a || { zh: x.answer_zh, en: x.answer_en },
        kw: x.kw || { zh: splitList(x.keywords_zh), en: splitList(x.keywords_en) }
      };
    });
    return validateEntries(raw, 1);
  }
  function onDiyFile(file) {
    state.importPreview = null;
    renderDiyStatus();
    renderDiyReport('', '');
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result || '');
        var isJson = /\.json$/i.test(file.name) || /^\s*[\[{]/.test(text);
        var res = isJson ? importFromJSON(text) : importFromCSV(text);
        if (res.errors.length) {
          renderDiyReport('bad', esc('校验未通过，共 ' + res.errors.length + ' 处，题库未改动：') + '<ul>' +
            res.errors.slice(0, 15).map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') +
            (res.errors.length > 15 ? '<li>…</li>' : '') + '</ul>');
          return;
        }
        state.importPreview = { entries: res.entries, file: file.name };
        renderDiyStatus();
        renderDiyReport('ok', esc('校验通过：' + res.entries.length + ' 条（' + file.name + '）。点「一键导入并应用」替换当前题库。'));
      } catch (err) {
        state.importPreview = null;
        renderDiyStatus();
        renderDiyReport('bad', esc('文件解析失败：' + ((err && err.message) || String(err))));
      }
    };
    reader.onerror = function () { renderDiyReport('bad', esc('文件解析失败：FileReader')); };
    reader.readAsText(file, 'utf-8');
  }
  function downloadText(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 400);
      return true;
    } catch (e) { return false; }
  }
  function downloadSampleCSV() {
    var rows = [
      ['id', 'cat', 'demo', 'src', 'question_zh', 'question_en', 'answer_zh', 'answer_en', 'keywords_zh', 'keywords_en'],
      ['sample_built', 'history', 'false', 'S1', '这栋楼什么时候建成的？', 'When was this building completed?', '巴公房子建成于 1910 年（S1）。', 'Bagong House was completed in 1910 (S1).', '建成|哪年|什么时候', 'built|completed|when'],
      ['sample_frontdesk', 'stay', 'true', '', '前台几点有人？', 'When is the front desk staffed?', '演示条目：前台 24 小时有人，客房电话拨 0。（导入后请换成你自己的口径。）', 'Sample entry: the front desk is staffed 24 hours; dial 0 from your room phone. (Replace with your own wording after import.)', '前台|几点|有人', 'front desk|staffed|hours']
    ];
    var text = '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
    var ok = downloadText('bagong-qa-sample.csv', text, 'text/csv;charset=utf-8');
    renderDiyReport(ok ? 'ok' : 'bad', esc('样表已生成：表头 + 2 条示例，Excel 可直接打开。'));
  }
  function applyImport() {
    if (!state.importPreview) { toast('请先选择 CSV 或 JSON 文件。'); return; }
    var prev = state.importPreview;
    requirePin('导入并替换当前题库', function () {
      BGH.setQA(prev.entries);
      save(QA_KEY, prev.entries.slice());
      state.datasetSource = 'custom';
      state.importPreview = null;
      state.libCat = 'all'; state.libQuery = ''; if (libSearch) libSearch.value = '';
      state.self = null;
      state.messages = [{ role: 'bot', kind: 'welcome' }];
      state.pending = false;
      syncDiyForm();
      renderDiyStatus();
      renderDiyReport('ok', esc('已导入 ' + QA.length + ' 条并应用，刷新后仍保留。'));
      applyLang();
      toast('已导入 ' + QA.length + ' 条并应用');
    });
  }
  function doResetQA() {
    BGH.resetQA();
    try { localStorage.removeItem(QA_KEY); } catch (e) {}
    state.datasetSource = 'default';
    state.importPreview = null;
    state.libCat = 'all'; state.libQuery = ''; if (libSearch) libSearch.value = '';
    state.self = null;
    state.messages = [{ role: 'bot', kind: 'welcome' }];
    state.pending = false;
    renderDiyStatus();
    renderDiyReport('ok', esc('已恢复默认 40 条题库。'));
    applyLang();
    toast('已恢复默认 40 条题库');
  }

  function exportAll() {
    var cfg = {}, k;
    for (k in state.cfg) { if (k !== 'pin') cfg[k] = state.cfg[k]; }
    var data = {
      exportedAt: new Date().toISOString(), app: 'SAIG32-bagong', brand: brandZh(),
      config: cfg, datasetSource: state.datasetSource, datasetCount: QA.length,
      logs: state.logs, tickets: state.tickets
    };
    var d = new Date();
    var name = 'bagong-usage-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
    var ok = downloadText(name, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
    var msg = ok
      ? ('已导出：' + name + '（' + state.logs.length + ' 条提问记录，' + state.tickets.length + ' 张转接单）')
      : '导出失败：当前浏览器不支持下载';
    var st = $('oneClickStatus'); if (st) st.textContent = msg;
    toast(msg);
  }
  function doClearAll() {
    state.logs = []; state.tickets = [];
    saveLogs(); saveTickets();
    state.self = null;
    renderBadge();
    if (state.tab === 'desk') renderDesk();
    var st = $('oneClickStatus'); if (st) st.textContent = '本机使用数据已清空（题库与外观保留）。';
    toast('本机使用数据已清空');
  }
  function runOneClick() {
    if (state.oneClick) return;
    state.oneClick = true;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var btn = $('oneDemoBtn'), st = $('oneClickStatus');
    if (btn) btn.disabled = true;
    if (st) st.textContent = '① 正在提问并检索题库…';
    switchTab('chat', true);
    var qEntry = BY_ID.building || QA[0];
    if (qEntry) sendQuestion(qEntry.q.zh);
    setTimeout(function () {
      if (st) st.textContent = '② 已命中，正在打开出处…';
      switchTab('sources', true); flashSource('S1');
    }, 700);
    setTimeout(function () {
      if (st) st.textContent = '③ 正在生成转接单…';
      openHandoff();
      if (hfRoom) hfRoom.value = '305';
      if (hfNote) hfNote.value = state.lang === 'en' ? 'One-click demo: confirm early check-in' : '一键演示：想确认提前入住';
      renderPreview();
      createTicket();
    }, 1300);
    setTimeout(function () {
      closeModal();
      switchTab('desk', true);
      var ms = Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - t0);
      state.oneClick = false;
      if (btn) btn.disabled = false;
      var doneMsg = '④ 完成：转接单已生成，已进入前台工作台（' + ms + ' ms）';
      if (st) st.textContent = doneMsg;
      toast(doneMsg);
    }, 1800);
  }
  function openPin(descText, cb) {
    state.pin = { open: true, cb: cb, descText: descText, returnFocus: document.activeElement };
    if (pinDesc) pinDesc.textContent = descText;
    if (pinErr) pinErr.textContent = '';
    if (pinInput) pinInput.value = '';
    if (pinModal) pinModal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { if (pinInput) { try { pinInput.focus(); } catch (e) {} } }, 30);
  }
  function closePin() {
    if (!pinModal || pinModal.hidden) return;
    var rf = state.pin.returnFocus;
    pinModal.hidden = true;
    state.pin.open = false;
    state.pin.cb = null;
    if (!modalEl || modalEl.hidden) document.body.style.overflow = '';
    if (rf && rf.focus) { try { rf.focus(); } catch (e) {} }
  }
  function submitPin(ev) {
    if (ev) ev.preventDefault();
    if (!state.pin.open) return;
    var v = (pinInput && pinInput.value || '').trim();
    if (v !== state.cfg.pin) {
      if (pinErr) pinErr.textContent = '口令不正确，请重试。';
      if (pinInput) { try { pinInput.select(); } catch (e) {} }
      return;
    }
    var cb = state.pin.cb;
    closePin();
    if (cb) cb();
  }
  function requirePin(descText, cb) { openPin(descText, cb); }

  /* ───────── R7：今天的新发现 · 快捷键地图 · 快捷复制 ───────── */
  function ui(zh, en) { return state.lang === 'en' ? en : zh; }
  var TIPS = [
    { key: 'building', zh: '问一句「这栋楼什么时候建的」，答案下面直接挂出处芯片，点一下回到原始报道。', en: 'Ask when this building was completed — source chips sit right under the answer and link back to the original report.' },
    { key: 'handoff', zh: '问不到或要人工？一键转前台：自动带上你的问题和语言，生成转接单，前台在工作台里就能看到。', en: 'No answer or need a person? One click hands off to the front desk with your question and language attached as a ticket.' },
    { key: 'focus', zh: '按一下 / 直接开始打字；按 ? 看全部快捷键，1–5 切五块功能，L 中英互换。', en: 'Press / to start typing; press ? for the full shortcut map — 1–5 switch panels and L flips Chinese/English.' },
    { key: 'lang', zh: '同一屏中英切换：切到 EN 后，界面、答案、转接单和问答库一起变英文。', en: 'One switch flips the whole page: interface, answers, tickets and the Q&A library all turn English together.' },
    { key: 'wifi', zh: '右侧「复制 WiFi 名称 / 密码」一点进剪贴板，不用手抄。前台电话和分机在 DIY 配置里填一次即可。', en: 'Copy the Wi-Fi name or password in one tap from the side card. Fill in the real front-desk number once under DIY.' },
    { key: 'desk', zh: '「前台工作台」记录每一次提问与转接单：可标记已处理、复制、清空，也能一键导出 JSON 留档。', en: 'The front-desk console keeps every question and ticket: mark done, copy, clear, or export the whole log as JSON.' },
    { key: 'diy', zh: '「DIY 配置」三分钟改成你自己的：改品牌名/Logo/主色/文案、导入自己的 CSV 题库、一键演示。', en: 'DIY turns it into yours in three minutes: brand, logo, colour, copy, your own CSV question bank, and a one-click demo.' },
    { key: 'building2', zh: '答完一条，点「对照英文 / 对照中文」即可双语同屏，也可以一键复制答案发给同行人。', en: 'After any answer, tap “Show Chinese / Show English” for a side-by-side second language, or copy the answer to share.' }
  ];
  function renderTip() {
    var tip = TIPS[state.tipIndex % TIPS.length]; if (!tip || !$('todayTip')) return;
    $('todayTip').textContent = ui(tip.zh, tip.en);
    if ($('todayN')) $('todayN').textContent = ((state.tipIndex % TIPS.length) + 1) + ' / ' + TIPS.length;
    if ($('todayTitle')) $('todayTitle').textContent = ui('今天的新发现', "Today's discovery");
    if ($('tryTipBtn')) $('tryTipBtn').textContent = ui('试一下 →', 'Try it →');
    if ($('nextTipBtn')) $('nextTipBtn').textContent = ui('换一条', 'Next tip');
    if ($('copySsidBtn')) $('copySsidBtn').textContent = ui('复制 WiFi 名称', 'Copy Wi-Fi name');
    if ($('copyPassBtn')) $('copyPassBtn').textContent = ui('复制 WiFi 密码', 'Copy Wi-Fi password');
    if ($('footerKeysBtn')) $('footerKeysBtn').textContent = ui('功能地图（按 ?）', 'Feature map (press ?)');
    if ($('todayCard')) $('todayCard').setAttribute('data-tip', tip.key);
  }
  function nextTip() {
    state.tipIndex = (state.tipIndex + 1) % TIPS.length;
    save(TIP_KEY, state.tipIndex);
    renderTip();
  }
  function tryTip() {
    var tip = TIPS[state.tipIndex % TIPS.length]; if (!tip) return;
    switch (tip.key) {
      case 'building': case 'building2':
        switchTab('chat', true);
        if (BY_ID.building) sendQuestion(BY_ID.building.q[state.lang]); else sendQuestion(QA[0].q[state.lang]);
        break;
      case 'handoff': openHandoff(); break;
      case 'focus': switchTab('chat', true); try { askInput.focus(); } catch (e) {} break;
      case 'keys': showKeys(); break;
      case 'lang': setLang(state.lang === 'zh' ? 'en' : 'zh'); break;
      case 'wifi': copySsid(); break;
      case 'desk': switchTab('desk', true); break;
      case 'diy': switchTab('diy', true); break;
    }
  }
  function showKeys() {
    if (!keysModal) keysModal = $('keysModal');
    if (!keysModal) return;
    keysModal.hidden = false;
    document.body.style.overflow = 'hidden';
    var b = keysModal.querySelector('[data-act="closeKeys"]'); if (b && b.focus) { try { b.focus(); } catch (e) {} }
  }
  function closeKeys() {
    if (!keysModal || keysModal.hidden) return;
    keysModal.hidden = true;
    if ((!modalEl || modalEl.hidden) && (!pinModal || pinModal.hidden)) document.body.style.overflow = '';
  }
  function copySsid() {
    copyText(CONFIG.wifiSsid, function () { toast(ui('已复制 WiFi 名称：', 'Wi-Fi name copied: ') + CONFIG.wifiSsid); });
  }
  function copyPass() {
    copyText(CONFIG.wifiPassword, function () { toast(ui('已复制 WiFi 密码：', 'Wi-Fi password copied: ') + CONFIG.wifiPassword); });
  }

  /* ───────── 启动与演示参数 ───────── */
  function runDemo(params) {
    var demo = params.get('demo');
    if (demo === '1' || demo === '3') { if (params.get('lang') !== 'en') { state.lang = 'zh'; applyLang(); } }
    if (demo === '2') { if (params.get('lang') !== 'zh') { state.lang = 'en'; applyLang(); } }
    if (demo === '4') switchTab('library');
    if (demo === '5') switchTab('sources');
    if (demo === '6') switchTab('desk');
    var eBuilding = BY_ID.building || QA[0];
    var eCheckin = BY_ID.checkin || QA[0];
    if (demo === '1' && eBuilding) setTimeout(function () { sendQuestion(eBuilding.q[state.lang]); }, 180);
    if (demo === '2' && eCheckin) setTimeout(function () { sendQuestion(eCheckin.q[state.lang]); }, 180);
    if (demo === '3' && eCheckin) {
      setTimeout(function () {
        sendQuestion(eCheckin.q[state.lang]);
        setTimeout(function () {
          openHandoff();
          hfRoom.value = '305';
          hfNote.value = state.lang === 'zh' ? '客人想确认提前入住是否收费' : 'Guest would like to know whether early check-in costs extra';
          renderPreview();
          createTicket();
        }, 520);
      }, 180);
    }
  }

  function init() {
    cache();
    var params = new URLSearchParams(location.search);
    var langParam = params.get('lang');
    var stored = load(LANG_KEY, 'zh');
    state.lang = (langParam === 'en' || langParam === 'zh') ? langParam : (stored === 'en' ? 'en' : 'zh');
    state.logs = load(LOG_KEY, []); if (!Array.isArray(state.logs)) state.logs = [];
    state.tickets = load(TICKET_KEY, []); if (!Array.isArray(state.tickets)) state.tickets = [];
    state.cfg = normCfg(load(CFG_KEY, {}));
    BGH.setThreshold(state.cfg.threshold);
    var savedQA = load(QA_KEY, null);
    if (Array.isArray(savedQA) && savedQA.length) {
      var vr = validateEntries(savedQA, 1);
      if (!vr.errors.length && vr.entries.length) { BGH.setQA(vr.entries); state.datasetSource = 'custom'; }
      else { try { localStorage.removeItem(QA_KEY); } catch (e) {} }
    }
    state.messages = [{ role: 'bot', kind: 'welcome' }];
    var savedTip = load(TIP_KEY, null);
    if (savedTip === null || savedTip === '' || !isFinite(Number(savedTip))) {
      savedTip = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 86400000) % TIPS.length;
      if (savedTip < 0) savedTip = 0;
    }
    state.tipIndex = ((Number(savedTip) % TIPS.length) + TIPS.length) % TIPS.length;
    var dlg = modalEl.querySelector('.modal'); if (dlg) dlg.setAttribute('tabindex', '-1');
    applyLang();
    bind();
    runDemo(params);
    var q = params.get('q');
    if (q) setTimeout(function () { sendQuestion(q); }, 200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
