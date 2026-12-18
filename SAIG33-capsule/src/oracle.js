/* 小印的时空占卜 · SAIG33-capsule
   离线、可复算的人格签：不联网、不调用模型。
   所有“解签”都来自本文件的词表与固定规则，页面上每条依据都能点开复核。
   纯逻辑（analyze / react / dailySign）可在 Node 里单独运行，见 test-oracle.mjs。 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CapsuleOracle = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  var hasDoc = (typeof document !== 'undefined' && typeof window !== 'undefined');
  var CORE = ['now', 'memory', 'question', 'wish'];
  var STEP_LABEL = { now: '第一签·此刻', memory: '第二签·记忆', question: '第三签·想问的', wish: '第四签·想说的', sign: '第五签·落款' };

  /* ============================ 五维与五型 ============================ */
  var DIM_DEFS = [
    { id: 'star', label: '星', sub: '想象', full: '星 · 想象' },
    { id: 'tide', label: '潮', sub: '感受', full: '潮 · 感受' },
    { id: 'light', label: '光', sub: '期许', full: '光 · 期许' },
    { id: 'stone', label: '山', sub: '笃定', full: '山 · 笃定' },
    { id: 'field', label: '野', sub: '自由', full: '野 · 自由' }
  ];
  var DIM_BY_ID = {};
  DIM_DEFS.forEach(function (d) { DIM_BY_ID[d.id] = d; });
  var TYPE_ORDER = ['star', 'tide', 'light', 'stone', 'field'];

  var TYPE_DEFS = [
    {
      id: 'star', theme: 'stars', glyph: '星', name: '星野守夜人', code: 'STAR-KEEPER',
      essence: '在黑夜里替未来点灯的人',
      poem: ['你把问题放得很高，', '高到只有星星听得见。', '十年后若还睡不着，', '就抬头，那颗星没走。'],
      read: '你是那种会把问题想得更远的人：别人看今天，你会先抬头看天。想得多并不等于想不开。签里提醒你——把想到的那一步，今天就走一小格，星星才接得住你。',
      keys: ['夜', '远方', '设想'],
      ten: '十年后的你，大概还保留着抬头看天的习惯。',
      bonus: '满签 · 小印多送一句：想得远不是毛病，记得把想到的那一步，今天就走一小格。',
      lucky: ['夜蓝', '睡前', '一张便签']
    },
    {
      id: 'tide', theme: 'sea', glyph: '潮', name: '深海潜航员', code: 'DEEP DIVER',
      essence: '把每一件小事都游到底的人',
      poem: ['你把小事藏得很深，', '像潮水把月亮记在心里。', '总有一天会有个人，', '读懂你沉默里的温度。'],
      read: '你走路的样子很轻，却把每一件小事都记得很清楚。别人以为你好说话，其实你只是把在意藏得深。签里说：你记得别人，也留一格记得自己。',
      keys: ['记得', '温度', '心软'],
      ten: '十年后的你，还会因为一句旧话忽然安静下来。',
      bonus: '满签 · 小印多送一句：你记得别人，也留一格记得自己。',
      lucky: ['海松绿', '傍晚', '一只旧杯子']
    },
    {
      id: 'light', theme: 'dawn', glyph: '光', name: '晨光织梦者', code: 'DAWN WEAVER',
      essence: '相信明天会有好事发生的人',
      poem: ['你总把明天想得比今天亮，', '所以今天走慢一点也无妨。', '等风从东边来，', '你会认出自己的光。'],
      read: '你习惯先替明天点灯，再回头照亮今天。等得久一点你也不怕，因为你是真的相信好事会发生。签里说：你替明天织了那么多光，今天也分一点给自己。',
      keys: ['期待', '愿望', '相信'],
      ten: '十年后的你，应该还是先笑再说“没事”的那种人。',
      bonus: '满签 · 小印多送一句：你替明天织了那么多光，今天也分一点给自己。',
      lucky: ['杏橙', '清晨', '窗边的一束光']
    },
    {
      id: 'stone', theme: 'mountain', glyph: '山', name: '山岚行路人', code: 'TRAIL WALKER',
      essence: '一步一步把远方走出声的人',
      poem: ['你不急着到山顶，', '只把脚下的路走稳。', '十年之后回头看，', '每一步都算数。'],
      read: '你不喊口号，也不太爱解释，手上做着什么，心就落在哪里。走得慢一点没关系。你的签里写的是：每一步都算数。',
      keys: ['手头', '踏实', '稳住'],
      ten: '十年后的你，大概还是那个先做事再说话的人。',
      bonus: '满签 · 小印多送一句：山不奖励走得快的人，奖励一直走的人——你已经在走了。',
      lucky: ['岩灰', '午后', '一双走旧的鞋']
    },
    {
      id: 'field', theme: 'field', glyph: '野', name: '麦浪追风人', code: 'WIND CHASER',
      essence: '把日子过成风的人',
      poem: ['你不太喜欢被谁点名，', '更爱把自己交给风。', '别怕走远，', '麦浪会替你认路。'],
      read: '你不太喜欢被谁点名，一闻到风的味道就想出发。别人说你漂，其实你只是不肯把日子过成同一天。签里说：风不欠你一个目的地，可你欠自己一次出发。',
      keys: ['出发', '自由', '心气'],
      ten: '十年后的你，应该还是说走就走、但记得带伞的人。',
      bonus: '满签 · 小印多送一句：风不欠你一个目的地，可你欠自己一次出发。',
      lucky: ['麦金', '起风的下午', '一张车票']
    },
    {
      id: 'blank', theme: 'stars', glyph: '白', name: '留白旅人', code: 'BLANK TRAVELER',
      essence: '什么都没写，也是一种回答',
      poem: ['你把这封信留成了空白，', '像雪地，还没落下第一行。', '不必急着填满，', '想写的哪天，再来。'],
      read: '你把这封信留成了空白，像雪地还没落下第一行。不必急着填满——想写的哪天，再来。小印会替你留着笔。',
      keys: ['留白', '雪地', '慢慢来'],
      ten: '十年后的你，也许会庆幸这一天没有替当时的自己乱写。',
      bonus: '',
      lucky: ['雪白', '现在', '一支笔']
    }
  ];
  var TYPE_BY_ID = {};
  TYPE_DEFS.forEach(function (t) { TYPE_BY_ID[t.id] = t; });

  /* ============================ 词表（权重 1–3） ============================ */
  var LEX = {
    star: [['星空', 2], ['星星', 2], ['星', 1], ['银河', 3], ['宇宙', 2], ['夜空', 2], ['夜', 1], ['失眠', 1], ['梦', 2], ['想象', 2], ['如果', 2], ['会不会', 1], ['有一天', 2], ['天空', 1], ['云', 1], ['月亮', 2], ['平行世界', 3], ['好奇', 2], ['童话', 2], ['漫画', 1], ['光年', 2], ['窗外', 1], ['为什么', 1], ['也许', 1], ['望着', 1], ['问题', 1], ['屋顶', 2], ['晚上', 1], ['凌晨', 1]],
    tide: [['记得', 3], ['记住', 2], ['想起', 2], ['想念', 3], ['舍不得', 3], ['怀念', 2], ['味道', 2], ['好吃', 1], ['香', 1], ['妈妈', 2], ['爸爸', 2], ['爸妈', 2], ['奶奶', 2], ['爷爷', 2], ['外婆', 2], ['外公', 2], ['阿姨', 2], ['回家', 2], ['家', 1], ['朋友', 2], ['猫', 2], ['狗', 2], ['哭', 2], ['眼泪', 3], ['笑', 1], ['喜欢', 2], ['爱', 2], ['拥抱', 2], ['温度', 2], ['小时候', 3], ['那年', 2], ['傍晚', 2], ['巷子', 2], ['楼下', 1], ['声音', 1], ['下雨', 1], ['雨', 1], ['委屈', 2], ['谢谢', 1], ['陪我', 2], ['饭', 1], ['晚饭', 2], ['吃饭', 2], ['冰棍', 1], ['开心', 2], ['高兴', 2], ['难过', 2], ['累', 2], ['停下来', 1], ['闺女', 2], ['儿子', 2], ['孩子', 1], ['那天', 2], ['心', 1]],
    light: [['希望', 3], ['期待', 3], ['相信', 2], ['想要', 2], ['以后', 2], ['未来', 3], ['明天', 2], ['一定', 2], ['愿望', 3], ['愿', 2], ['祝福', 2], ['加油', 2], ['成为', 2], ['长大', 2], ['梦想', 2], ['打算', 2], ['计划', 1], ['准备', 1], ['等', 1], ['好消息', 3], ['光', 1], ['太阳', 1], ['早晨', 1], ['早上', 1], ['开始', 1], ['憧憬', 3], ['盼', 3], ['生活', 1]],
    stone: [['正在', 1], ['完成', 3], ['做完', 2], ['工作', 2], ['上班', 2], ['加班', 2], ['考试', 2], ['学习', 2], ['写', 1], ['读', 1], ['跑步', 2], ['锻炼', 2], ['一步一步', 2], ['一步步', 2], ['坚持', 3], ['今天', 1], ['现在', 1], ['此刻', 2], ['赶', 2], ['忙', 2], ['攒', 2], ['存', 1], ['认真', 2], ['踏实', 2], ['早起', 1], ['早睡', 2], ['收摊', 2], ['做饭', 1], ['简历', 2], ['努力', 2], ['路上', 1], ['别急', 1]],
    field: [['旅行', 3], ['出发', 3], ['远方', 3], ['海', 2], ['自由', 3], ['一个人', 2], ['世界', 2], ['去看', 2], ['走', 1], ['逃离', 2], ['辞职', 2], ['冒险', 3], ['闯', 2], ['外面', 1], ['流浪', 2], ['机票', 2], ['草原', 2], ['沙漠', 2], ['出国', 2], ['风', 1], ['探索', 2], ['试试', 1], ['山', 1], ['山顶', 2], ['出门', 1], ['远门', 2], ['换个', 1], ['陌生', 2], ['很远', 1], ['看海', 2], ['第一次', 1]]
  };

  /* ============================ 签语种子（四选一，可改） ============================ */
  var SEEDS = {
    now: [
      { t: '此刻，我正在赶一件想完成的事。' },
      { t: '此刻，我刚停下来，忽然很想念一个很久没见的人。' },
      { t: '此刻，我在等一个好消息，心里已经先高兴起来了。' },
      { t: '此刻，我望着窗外，脑子里跑着一整个宇宙。' }
    ],
    memory: [
      { t: '我想记住妈妈在厨房叫我的那一声。' },
      { t: '我想记住那年夏天，和朋友在楼下分一根冰棍。' },
      { t: '我想记住第一次一个人出远门，车窗外的风。' },
      { t: '我想记住小时候躺在屋顶上，数星星的那个晚上。' }
    ],
    question: [
      { t: '十年后的你，过上你想要的生活了吗？' },
      { t: '十年后的你，还会记得今天这间屋子和窗外的风吗？' },
      { t: '十年后的你，还在为同一个问题失眠吗？' },
      { t: '十年后的你，敢不敢一个人去很远的地方？' }
    ],
    wish: [
      { t: '别急，一步一步来，你已经在路上了。' },
      { t: '先平安，再开心，记得好好吃饭。' },
      { t: '愿你仍有梦，仍敢相信明天。' },
      { t: '去看看海吧，别把自己困在原地。' }
    ],
    sign: [
      { t: '此刻的我' },
      { t: '一个还没想好名字的人' },
      { t: '还在路上的人' },
      { t: '十年后的你的老朋友' }
    ]
  };

  /* ============================ 小印的台词 ============================ */
  var INTRO = {
    now: '第一签 · 此刻。别想太久——此刻你手边正在发生什么，就写什么。',
    memory: '第二签 · 记忆。有一件很小的事，你希望十年后的自己还记得。',
    question: '第三签 · 想问的。把最想问他的那句话，直接问出来。',
    wish: '第四签 · 想说的。说一句最想让十年后的他记得的话。',
    sign: '最后一签 · 落款。留个名字，或者一个你愿意认领的称呼。'
  };
  var NEUTRAL = {
    now: ['嗯，我听见了。此刻的你，就是这个样子。', '好，这一笔我收下了。', '我知道了。现在，我们把这一页翻过去。'],
    memory: ['嗯……刚才有一秒，我也跟着安静了。', '记住这件小事，是有原因的。', '好，这一格我会替你压平放好。'],
    question: ['好问题。我把它原样留给十年后的你。', '嗯，这句我替你折好，放在信封最里面。', '我把这个问题念了一遍——十年后的他听见了。'],
    wish: ['我听见了。这句会撑你很久。', '好，我替你朝着十年后念了一遍。', '这一句，就是信的骨头。'],
    skip: ['留白也是回答。这一格我先替你空着。', '嗯，不想写就不写。空着也成立。']
  };
  var RULES = [
    { re: /猫|狗/, expr: 'happy', lines: ['喵——它是不是又在你脚边转了一圈？', '猫和狗都记得谁对它好。你也是那种人。', '嗯，会照顾小生命的人，心都软。'] },
    { re: /妈妈|爸爸|爸妈|奶奶|爷爷|外婆|外公|闺女|儿子|老妈|老爸/, expr: 'happy', lines: ['家人这两个字，我一听就放轻了声音。', '嗯……被谁这样叫过，是很难忘的。', '家人啊，是最不好写、也最不会忘的那一签。'] },
    { re: /吃|饭|面|奶茶|火锅|冰棍|糖|水果|晚饭|雪糕/, expr: 'happy', lines: ['说到吃的，签筒都轻轻响了一下。', '记住这个味道——十年后的你可能正需要它。', '嗯，热的东西最能把人留住。'] },
    { re: /考试|学习|作业|论文|工作|加班|简历|面试|项目|生意|上班|做题|汇报/, expr: 'think', lines: ['嗯，手头的事，我先不催你。', '忙的时候还愿意写这封信，已经很难得。', '这一签，我闻到了墨水和熬夜的味道。'] },
    { re: /海|旅行|出发|远方|草原|机票|外面|山顶|沙漠/, expr: 'happy', lines: ['风从很远的地方吹过来了。', '你一写到这些，句子都变轻了。', '好，我把这阵风替你收进签筒。'] },
    { re: /夜|星|梦|月亮|失眠|睡不着|宇宙/, expr: 'mystery', lines: ['嘘——夜里说的话，星星都会记下。', '嗯，我听见有一点很轻的叹息。', '这一签很安静，像凌晨三点的窗。'] },
    { re: /爱|喜欢|朋友|想念|记得|舍不得|拥抱/, expr: 'happy', lines: ['嗯，这一句有温度。', '被人惦记着，是很好的签。', '我听见你声音软了一下。'] },
    { re: /累|难过|哭|委屈|害怕|压力|焦虑|撑不住/, expr: 'think', lines: ['嗯……先别急着好起来。', '这句话很重，我替你放轻一点拿。', '辛苦的人，也值得被自己记得。'] },
    { re: /希望|以后|未来|愿望|愿|成为|想要|梦想/, expr: 'normal', lines: ['嗯，未来这两个字，从你嘴里说出来是真的。', '好，这一句我替十年后的你收好。', '有愿望的人，签会亮一点。'] }
  ];
  var DAILY_DO = [
    '宜：把想说的话写下来；忌：替十年后的自己着急。',
    '宜：早点睡；忌：在夜里翻旧账。',
    '宜：出门走一段路；忌：把答案交给别人。',
    '宜：吃一顿热饭；忌：把“来得及”当成必须。',
    '宜：给一个人发消息；忌：假装没事。',
    '宜：把桌角收干净；忌：同时开五件事。',
    '宜：抬头看看天；忌：反复读三年前的聊天记录。'
  ];
  var MOOD_ICON = { normal: '✦', think: '…', happy: '♪', mystery: '☾' };

  /* ============================ 纯逻辑 ============================ */
  function hashStr(s) {
    var h = 2166136261; s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function pick(arr, seed) { return arr[hashStr(seed) % arr.length]; }
  function normText(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function normalize(answers) {
    var a = answers || {}, out = {};
    CORE.concat(['sign']).forEach(function (k) { out[k] = normText(a[k]); });
    return out;
  }
  function signature(answers) {
    var a = normalize(answers);
    return CORE.map(function (k) { return a[k]; }).join('\u0001');
  }
  function clampDim(v) { return Math.max(18, Math.min(100, v)); }
  function snippetAround(text, word) {
    var i = text.indexOf(word); if (i < 0) return text.slice(0, 26);
    var s = Math.max(0, i - 9), e = Math.min(text.length, i + word.length + 9);
    return (s > 0 ? '…' : '') + text.slice(s, e) + (e < text.length ? '…' : '');
  }

  /* 核心：由四句原话算出五维与一型。纯函数，同样的话永远得到同样的签。 */
  function analyze(answers) {
    var a = normalize(answers);
    var filled = CORE.filter(function (k) { return a[k]; }).length;
    var raw = { star: 0, tide: 0, light: 0, stone: 0, field: 0 };
    var evidence = [];
    CORE.forEach(function (step) {
      var text = a[step]; if (!text) return;
      DIM_DEFS.forEach(function (d) {
        LEX[d.id].forEach(function (pair) {
          var w = pair[0], wt = pair[1];
          if (text.indexOf(w) >= 0) {
            raw[d.id] += wt;
            evidence.push({ dim: d.id, word: w, w: wt, step: step, snippet: snippetAround(text, w) });
          }
        });
      });
    });
    var values = {};
    var mode, typeId;
    if (filled === 0) {
      mode = 'blank'; typeId = 'blank';
      DIM_DEFS.forEach(function (d) { values[d.id] = 18; });
    } else if (evidence.length === 0) {
      /* 没命中一个词：按这段话的指纹展开五维——仍是确定性的、可复核的 */
      mode = 'hash';
      var sig0 = signature(a), h = hashStr('fingerprint|' + sig0);
      DIM_DEFS.forEach(function (d, i) { values[d.id] = 34 + ((h >>> (i * 4)) % 56); });
      typeId = TYPE_ORDER[0];
      var best = -1;
      TYPE_ORDER.forEach(function (id) { if (values[id] > best) { best = values[id]; typeId = id; } });
    } else {
      mode = 'lex';
      DIM_DEFS.forEach(function (d) { values[d.id] = clampDim(30 + raw[d.id] * 7); });
      typeId = TYPE_ORDER[0];
      var top = -1;
      TYPE_ORDER.forEach(function (id) { if (values[id] > top) { top = values[id]; typeId = id; } });
    }
    var dims = DIM_DEFS.map(function (d) {
      return { id: d.id, label: d.label, sub: d.sub, full: d.full, value: values[d.id], raw: raw[d.id] || 0 };
    });
    evidence.sort(function (x, y) { return (y.w - x.w) || (CORE.indexOf(x.step) - CORE.indexOf(y.step)); });
    return {
      sig: signature(a), filled: filled, full: filled === 4, mode: mode,
      dims: dims, type: TYPE_BY_ID[typeId], top: typeId,
      evidence: evidence, totalHits: evidence.length
    };
  }

  /* 小印对每一句的接话：先问“这句话里有什么”，再固定地挑一句（同一句话永远同一句回应）。 */
  function react(step, text) {
    text = String(text || '');
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i].re.test(text)) return { line: pick(RULES[i].lines, step + '|' + text), expr: RULES[i].expr, rule: i };
    }
    var pool = NEUTRAL[step] || NEUTRAL.now;
    return { line: pick(pool, step + '|' + text), expr: 'normal', rule: -1 };
  }

  /* 今日时空签：按日期算，同一天同一签 */
  function dailySign(iso) {
    iso = String(iso || '');
    var h = hashStr('daily|' + iso);
    var id = TYPE_ORDER[h % TYPE_ORDER.length];
    return { iso: iso, type: TYPE_BY_ID[id], doLine: DAILY_DO[(h >>> 8) % DAILY_DO.length] };
  }

  function dimFull(id) { return (DIM_BY_ID[id] || { full: id }).full; }

  /* ============================ 浏览器界面层 ============================ */
  var UI = { inited: false, lastStep: -1, curStepId: '', revealed: false, revealSig: '', modalRes: null, modalFrom: 'review', sayTimer: null, sayToken: 0, daily: null, dailyIso: '', dailyRevealed: false };

  var AVA_SVG = '<svg viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="M36 3 L56 26 Q36 21 16 26 Z" fill="#5b3f9e"/>' +
    '<path d="M9 27 Q36 19 63 27 Q36 34 9 27 Z" fill="#7152bd"/>' +
    '<circle cx="36" cy="7" r="3.2" fill="#ffd166"/>' +
    '<ellipse cx="36" cy="42" rx="19" ry="17" fill="#fff2f5" stroke="#eed3da" stroke-width="1.1"/>' +
    '<path d="M17 41 Q19 25 36 25 Q53 25 55 41 Q48 31 37 32 Q25 31 17 41 Z" fill="#ffb3c7"/>' +
    '<ellipse class="o-eye" cx="29" cy="43" rx="3.4" ry="4.2" fill="#3b2a4a"/>' +
    '<ellipse class="o-eye" cx="43" cy="43" rx="3.4" ry="4.2" fill="#3b2a4a"/>' +
    '<circle cx="30.3" cy="41.4" r="1.25" fill="#fff"/><circle cx="44.3" cy="41.4" r="1.25" fill="#fff"/>' +
    '<ellipse cx="24" cy="49" rx="3" ry="1.6" fill="#ff9fb6" opacity=".55"/><ellipse cx="48" cy="49" rx="3" ry="1.6" fill="#ff9fb6" opacity=".55"/>' +
    '<path class="o-mouth" d="M32.5 50 Q36 53 39.5 50" fill="none" stroke="#a05a6e" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M58 30 l1.5 3.2 3.5 .5 -2.5 2.5 .6 3.5 -3.1 -1.6 -3.1 1.6 .6 -3.5 -2.5 -2.5 3.5 -.5Z" fill="#ffd166"/>' +
    '</svg>';

  function byId(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function setText(id, text) { var el = byId(id); if (el) el.textContent = text; }
  function logEvent(kind, detail) { try { if (window.SAIG33 && window.SAIG33.log) window.SAIG33.log(kind, detail || ''); } catch (e) {} }

  /* ---------- 小印说话（打字机） ---------- */
  function say(text, mood) {
    var el = byId('oracleSay'); if (!el) return;
    var line = byId('oracleLine');
    mood = mood || 'normal';
    if (line) { line.setAttribute('data-mood', mood); line.classList.remove('pop'); void line.offsetWidth; line.classList.add('pop'); }
    var mEl = byId('oracleMood'); if (mEl) mEl.textContent = MOOD_ICON[mood] || MOOD_ICON.normal;
    el.setAttribute('data-line', text);
    var token = ++UI.sayToken;
    var reduce = false;
    try { reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    if (reduce || text.length > 90) { el.textContent = text; return; }
    el.textContent = '';
    var i = 0;
    (function tick() {
      if (token !== UI.sayToken) return;
      i++; el.textContent = text.slice(0, i);
      if (i < text.length) setTimeout(tick, 20);
    })();
  }

  /* ---------- 写信页：灵力条 / 签语种子 ---------- */
  function renderMana(ans) {
    var n = 0; CORE.forEach(function (k) { if (String(ans[k] || '').trim()) n++; });
    var pct = n * 25;
    var fill = byId('oracleManaFill'); if (fill) fill.style.width = pct + '%';
    var txt = byId('oracleManaTxt'); if (txt) txt.textContent = pct + '%';
    var row = byId('oracleMana'); if (row) { row.setAttribute('data-pct', String(pct)); row.classList.toggle('full', pct === 100); }
  }
  function syncSeed(current) {
    var list = byId('oracleSeedsList'); if (!list) return;
    var cur = String(current || '').trim();
    var anyOn = false;
    Array.prototype.forEach.call(list.querySelectorAll('.seed-chip'), function (b) {
      var i = Number(b.getAttribute('data-seed')); var seed = (SEEDS[UI.curStepId] || [])[i];
      var on = !!seed && seed.t === cur;
      if (on) anyOn = true;
      b.classList.toggle('on', on);
      b.classList.toggle('used', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var note = byId('oracleSeedsNote');
    if (note) note.textContent = cur && !anyOn ? '✍ 这句是你自己的话' : (anyOn ? '✎ 借你一句开头，不合意就改' : '');
  }
  function renderSeeds(id, current) {
    UI.curStepId = id;
    var box = byId('oracleSeeds'), list = byId('oracleSeedsList');
    var seeds = SEEDS[id] || [];
    if (!box || !list) return;
    box.hidden = !seeds.length;
    list.innerHTML = seeds.map(function (s, i) {
      return '<button type="button" class="seed-chip" data-seed="' + i + '" aria-pressed="false"><b>' + '甲乙丙丁'.charAt(i) + '</b><span>' + esc(s.t) + '</span></button>';
    }).join('');
    syncSeed(current);
  }
  function onSeedClick(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('.seed-chip') : null;
    if (!b || !UI.curStepId) return;
    var seed = (SEEDS[UI.curStepId] || [])[Number(b.getAttribute('data-seed'))];
    var inp = byId('chatInput'); if (!inp || !seed) return;
    inp.value = seed.t;
    try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    try { inp.focus(); inp.setSelectionRange(seed.t.length, seed.t.length); } catch (e) {}
    syncSeed(seed.t);
    var line = byId('oracleLine');
    if (line) { line.classList.remove('pop'); void line.offsetWidth; line.classList.add('pop'); }
  }

  /* ---------- 写信页：每答一句，小印接一句 ---------- */
  function onChat() {
    if (!hasDoc) return; ensureInit();
    var S = window.SAIG33, C = window.CapsuleCore; if (!S || !C) return;
    var st = S.state(); var step = Math.max(0, Math.min(4, st.step | 0));
    var sid = C.STEPS[step].id;
    var ans = S.answers() || {};
    var prevJust = (UI.lastStep >= 0 && step === UI.lastStep + 1);
    UI.lastStep = step;
    var exBox = byId('chatExBox'); if (exBox) exBox.hidden = true;
    renderSeeds(sid, ans[sid] || '');
    renderMana(ans);
    var intro = INTRO[sid] || '';
    clearTimeout(UI.sayTimer);
    if (prevJust) {
      var pid = C.STEPS[step - 1].id; var pt = String(ans[pid] || '').trim();
      var r = pt ? react(pid, pt) : { line: pick(NEUTRAL.skip, pid + '|'), expr: 'think' };
      say(r.line, r.expr);
      UI.sayTimer = setTimeout(function () {
        var cur = S.state(); if (cur.view === 'chat' && (cur.step | 0) === step) say(intro, step === 4 ? 'happy' : 'normal');
      }, 2300);
    } else {
      say(intro, step === 4 ? 'happy' : 'normal');
    }
  }

  /* ---------- 审核页：解签入口 + 已翻开的签 ---------- */
  function miniHTML(res) {
    var t = res.type;
    var curTheme = (window.SAIG33 && window.SAIG33.state) ? window.SAIG33.state().theme : '';
    return '<div class="om-top"><span class="om-glyph">' + esc(t.glyph) + '</span><div class="om-id"><b class="om-name">' + esc(t.name) + '</b><span class="om-code">' + esc(t.code) + '</span><span class="om-ess">' + esc(t.essence) + '</span></div></div>' +
      '<p class="om-poem">' + esc(t.poem[0]) + '<br>' + esc(t.poem[1]) + '</p>' +
      '<p class="om-keys">' + t.keys.map(function (k) { return '<span>#' + esc(k) + '</span>'; }).join('') + '</p>' +
      '<div class="om-acts"><button class="btn btn-line btn-sm" type="button" id="btnOracleReopen">重看签面与推演依据 →</button>' +
      (curTheme && curTheme !== t.theme ? '<button class="linklike" type="button" id="btnMiniTheme">用这支签的画当卡面 →</button>' : '') + '</div>';
  }
  function onReview() {
    if (!hasDoc) return; ensureInit();
    var S = window.SAIG33; if (!S) return;
    var block = byId('oracleBlock'); if (!block) return;
    var a = S.answers() || {}; var sig = signature(a);
    if (UI.revealed && UI.revealSig !== sig) UI.revealed = false;
    var teaser = byId('oracleTeaser'), mini = byId('oracleMini');
    if (!teaser || !mini) return;
    if (!UI.revealed) {
      teaser.hidden = false; mini.hidden = true;
      var filled = CORE.filter(function (k) { return String(a[k] || '').trim(); }).length;
      var tEl = byId('oracleTeaserText');
      if (tEl) tEl.textContent = filled === 0
        ? '四句都留白了也没关系——小印会给你一支「留白签」。'
        : (filled < 4 ? '还差 ' + (4 - filled) + ' 句就能摇一支完整的签；现在也可以先摇。' : '五句已经写完。摇一支时空签，看看十年后的你，是哪一种人。');
      return;
    }
    var res = analyze(a); UI.modalRes = res;
    teaser.hidden = true; mini.hidden = false;
    mini.innerHTML = miniHTML(res);
    var btn = byId('btnOracleReopen'); if (btn) btn.onclick = function () { openSign({ reveal: true, from: 'review' }); };
    var tb = byId('btnMiniTheme'); if (tb) tb.onclick = function () { useTheme(res.type.theme); };
  }

  /* ---------- 结果页：解签小条 ---------- */
  function onResult() {
    if (!hasDoc) return; ensureInit();
    var S = window.SAIG33; if (!S) return;
    var box = byId('oracleResult'); if (!box) return;
    var a = S.resultAnswers ? S.resultAnswers() : null; if (!a) a = S.answers() || {};
    var res = analyze(a); var t = res.type;
    box.hidden = false;
    box.innerHTML = '<div class="or-head"><span class="or-tag">🔮 小印的解签</span><b class="or-name">' + esc(t.name) + '</b><span class="or-code">' + esc(t.code) + '</span></div>' +
      '<p class="or-ess">' + esc(t.essence) + '</p>' +
      '<p class="or-line">「' + esc(t.poem[0]) + '」</p>' +
      '<button class="linklike" type="button" id="orResultOpen">重看签面与推演依据 →</button>';
    var btn = byId('orResultOpen'); if (btn) btn.onclick = function () { openSign({ reveal: true, from: 'result' }); };
  }

  /* ---------- 开签 / 翻签 ---------- */
  function fillSign(res) {
    var t = res.type;
    setText('sfGlyph', '?'); setText('sbGlyph', t.glyph); setText('sbName', t.name); setText('sbCode', t.code); setText('sbEssence', t.essence);
    setText('oracleHeadline', t.name + ' · ' + t.code);
    setText('oraclePoem', t.poem.join('\n'));
    setText('oracleRead', t.read);
    var keys = byId('oracleKeys'); if (keys) keys.innerHTML = t.keys.map(function (k) { return '<span>#' + esc(k) + '</span>'; }).join('');
    setText('oracleTen', '十年后：' + t.ten);
    var bonus = byId('oracleBonus'); if (bonus) { bonus.hidden = !res.full; bonus.textContent = res.full ? t.bonus : ''; }
    var dims = byId('oracleDims');
    if (dims) dims.innerHTML = res.dims.map(function (d) { return '<li><b>' + esc(d.full) + '</b><span class="dbar"><i style="width:' + d.value + '%"></i></span><em>' + d.value + '</em></li>'; }).join('');
    var basis = byId('oracleBasisBody'); if (basis) basis.innerHTML = basisHTML(res);
    var tb = byId('btnSignTheme');
    if (tb) {
      var view = window.SAIG33.state().view;
      tb.hidden = !(view === 'review' && window.SAIG33.state().theme !== t.theme);
      tb.disabled = false;
      tb.textContent = '用这支签的画当卡面 →';
    }
  }
  function basisHTML(res) {
    if (res.mode === 'blank') return '<p>四句都留白了，所以小印没有算任何一维——这支签只属于“还没写”的你。</p>';
    if (res.mode === 'hash') return '<p>你写的字没有命中词表里的词，小印改用你这段话的“指纹”抽签：同一段话，永远得到同一支签；五维数值也由这串指纹展开。纯本地计算，换个词就会变。</p>';
    var html = '<p>词表命中 ' + res.totalHits + ' 处；每处按权重加分，五维 = 30 + 权重×7（封顶 100）。分最高的一维，就是你的签。</p>';
    if (res.evidence.length) {
      html += '<ul class="basis-list">' + res.evidence.slice(0, 16).map(function (ev) {
        return '<li><b>' + esc(dimFull(ev.dim)) + ' +' + ev.w + '</b><span>「' + esc(ev.word) + '」</span><em>' + esc(STEP_LABEL[ev.step] || '') + '：' + esc(ev.snippet) + '</em></li>';
      }).join('') + '</ul>';
      if (res.evidence.length > 16) html += '<p>其余 ' + (res.evidence.length - 16) + ' 处已计入，这里只展示权重最高的 16 条。</p>';
    }
    return html;
  }
  function drawRadar(res) {
    var cv = byId('oracleRadar'); if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d'); var W = cv.width, H = cv.height, cx = W / 2, cy = H / 2 + 8, R = Math.min(W, H) * 0.34;
    ctx.clearRect(0, 0, W, H);
    var ang = function (i) { return -Math.PI / 2 + i * 2 * Math.PI / 5; };
    var ring, i, x, y, r;
    for (ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      for (i = 0; i < 5; i++) { r = R * ring / 4; x = cx + Math.cos(ang(i)) * r; y = cy + Math.sin(ang(i)) * r; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.closePath();
      ctx.strokeStyle = ring === 4 ? 'rgba(123,92,196,.55)' : 'rgba(123,92,196,.18)'; ctx.lineWidth = ring === 4 ? 3 : 2; ctx.stroke();
    }
    for (i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang(i)) * R, cy + Math.sin(ang(i)) * R);
      ctx.strokeStyle = 'rgba(123,92,196,.22)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.beginPath();
    res.dims.forEach(function (d, k) { var rr = R * Math.max(0, Math.min(100, d.value)) / 100; var px = cx + Math.cos(ang(k)) * rr, py = cy + Math.sin(ang(k)) * rr; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.closePath();
    ctx.fillStyle = 'rgba(123,92,196,.26)'; ctx.fill();
    ctx.strokeStyle = '#7b5cc4'; ctx.lineWidth = 5; ctx.join = 'round'; ctx.stroke();
    res.dims.forEach(function (d, k) {
      var rr = R * Math.max(0, Math.min(100, d.value)) / 100;
      ctx.beginPath(); ctx.arc(cx + Math.cos(ang(k)) * rr, cy + Math.sin(ang(k)) * rr, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#7b5cc4'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    });
    ctx.font = '700 34px "Noto Sans SC","Microsoft YaHei","PingFang SC",sans-serif';
    ctx.textBaseline = 'middle';
    res.dims.forEach(function (d, k) {
      var lx = cx + Math.cos(ang(k)) * (R + 50), ly = cy + Math.sin(ang(k)) * (R + 44);
      var ca = Math.cos(ang(k));
      ctx.textAlign = Math.abs(ca) < 0.15 ? 'center' : (ca > 0 ? 'left' : 'right');
      ctx.fillStyle = '#4a3a6b';
      ctx.fillText(d.label + ' ' + d.value, lx, ly);
    });
  }
  function revealInfo(res) {
    var info = byId('oracleInfo'); if (info) info.hidden = false;
    var more = byId('oracleMore'); if (more) more.hidden = false;
    var tip = byId('oracleFlipTip'); if (tip) tip.hidden = true;
    var flip = byId('signFlip'); if (flip) { flip.disabled = true; flip.setAttribute('aria-label', '时空签已翻开'); }
    drawRadar(res);
    UI.revealed = true; UI.revealSig = res.sig;
    logEvent('翻开时空签', res.type.name + ' · ' + res.type.code);
    try { if (window.SAIG33.state().view === 'review') onReview(); } catch (e) {}
  }
  function flipSign() {
    var flip = byId('signFlip'); if (!flip || flip.classList.contains('flipped')) return;
    var res = UI.modalRes; if (!res) return;
    flip.classList.add('flipped'); flip.disabled = true;
    var tip = byId('oracleFlipTip'); if (tip) tip.textContent = '……';
    logEvent('摇签', '翻开');
    setTimeout(function () {
      var m = byId('oracleModal'); if (!m || m.hidden) return;
      revealInfo(res);
    }, 640);
  }
  function openSign(opts) {
    opts = opts || {};
    if (!hasDoc) return; ensureInit();
    var S = window.SAIG33; if (!S) return;
    var from = opts.from || (S.state().view === 'result' ? 'result' : 'review');
    var a = (from === 'result' && S.resultAnswers) ? (S.resultAnswers() || S.answers() || {}) : (S.answers() || {});
    var res = analyze(a);
    UI.modalRes = res; UI.modalFrom = from;
    fillSign(res);
    var modal = byId('oracleModal'); if (!modal) return;
    modal.hidden = false;
    document.documentElement.classList.add('oracle-modal-open');
    var flip = byId('signFlip');
    if (flip) { flip.classList.remove('flipped'); flip.disabled = false; flip.setAttribute('aria-label', '翻开时空签'); }
    var info = byId('oracleInfo'); if (info) info.hidden = true;
    var more = byId('oracleMore'); if (more) more.hidden = true;
    var tip = byId('oracleFlipTip'); if (tip) { tip.hidden = false; tip.textContent = '摇一摇 —— 点一下签面'; }
    if (opts.reveal) {
      if (flip) { flip.classList.add('flipped'); flip.disabled = true; }
      revealInfo(res);
    } else {
      logEvent('开签筒', '已写 ' + res.filled + ' / 4 句');
      try { if (flip) flip.focus(); } catch (e) {}
    }
    modal.scrollTop = 0;
  }
  function closeSign() {
    var modal = byId('oracleModal'); if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.documentElement.classList.remove('oracle-modal-open');
    try { if (window.SAIG33 && window.SAIG33.state().view === 'review') onReview(); } catch (e) {}
  }
  function useTheme(id) {
    var S = window.SAIG33; if (!S || !S.setTheme) return;
    if (!S.setTheme(id)) return;
    var tb = byId('btnSignTheme'); if (tb) { tb.textContent = '已换成这支签的画 ✓'; tb.disabled = true; tb.hidden = false; }
    var mb = byId('btnMiniTheme'); if (mb) mb.hidden = true;
    logEvent('换卡面', id);
  }
  function downloadSignPng() {
    var res = UI.modalRes; if (!res) return;
    var D = window.CapsuleCard; if (!D || !D.drawSignCard) return;
    var S = window.SAIG33;
    var a = (UI.modalFrom === 'result' && S.resultAnswers) ? (S.resultAnswers() || {}) : (S.answers() || {});
    var created = (window.CapsuleCore && window.CapsuleCore.todayISO) ? window.CapsuleCore.todayISO() : '';
    var cv = document.createElement('canvas');
    var data = { res: res, createdAt: created, sign: normText(a.sign) || '此刻的我', sample: !!(S.state && S.state().sample) };
    try { D.drawSignCard(cv, data, { scale: 2 }); } catch (e) { return; }
    cv.toBlob(function (blob) {
      if (!blob) return;
      window.__lastSignBlob = blob;
      var name = '时空人格签-' + res.type.name + '-' + String(created).replace(/-/g, '') + '.png';
      var link = document.createElement('a'); var u = URL.createObjectURL(blob); link.href = u; link.download = name;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 2000);
      logEvent('下载签卡', res.type.name + ' · ' + res.type.code + ' · 1800×2520');
    }, 'image/png');
  }

  /* ---------- 首页：今日时空签 ---------- */
  function paintDaily() {
    var d = UI.daily; if (!d) return;
    var txt = byId('oracleDailyText'), btn = byId('oracleDailyDraw'), poem = byId('oracleDailyPoem');
    if (!txt) return;
    if (!UI.dailyRevealed) {
      txt.textContent = '小印每天替你抽一支签——同一天、同一台设备，签不变。';
      if (btn) btn.textContent = '看今天的签 →';
      if (poem) poem.hidden = true;
    } else {
      txt.innerHTML = '今天是 <b>' + esc(d.type.name) + '</b>——' + esc(d.type.essence) + '。' + esc(d.doLine);
      if (btn) btn.hidden = true;
      if (poem) { poem.hidden = false; poem.textContent = '「' + d.type.poem[0] + '」「' + d.type.poem[1] + '」'; }
    }
  }
  function renderDaily() {
    if (!byId('oracleDaily')) return;
    var iso = (window.CapsuleCore && window.CapsuleCore.todayISO) ? window.CapsuleCore.todayISO() : '';
    UI.daily = dailySign(iso); UI.dailyIso = iso;
    var today = ''; try { today = localStorage.getItem('saig33.oracle.daily') || ''; } catch (e) {}
    UI.dailyRevealed = !!iso && today === iso;
    paintDaily();
  }

  /* ---------- 绑定（幂等，可在任意入口首次调用） ---------- */
  function ensureInit() {
    if (!hasDoc || UI.inited) return;
    if (!document.body) return;
    UI.inited = true;
    var on = function (id, fn) { var el = byId(id); if (el) el.addEventListener('click', fn); };
    on('signFlip', flipSign);
    on('oracleClose', closeSign);
    on('btnOracleOpen', function () { openSign({ reveal: false, from: 'review' }); });
    on('btnOracleReopen', function () { openSign({ reveal: true, from: 'review' }); });
    on('btnSignPng', downloadSignPng);
    on('btnSignTheme', function () { useTheme(UI.modalRes ? UI.modalRes.type.theme : ''); });
    on('btnOracleUse', closeSign);
    on('oracleDailyDraw', function () {
      if (UI.dailyRevealed || !UI.daily) return;
      UI.dailyRevealed = true;
      try { localStorage.setItem('saig33.oracle.daily', UI.dailyIso); } catch (e) {}
      paintDaily();
      logEvent('今日时空签', UI.daily.type.name);
    });
    var list = byId('oracleSeedsList'); if (list) list.addEventListener('click', onSeedClick);
    var modal = byId('oracleModal'); if (modal) modal.addEventListener('click', function (ev) { if (ev.target === modal) closeSign(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' || ev.key === 'Esc') { var m = byId('oracleModal'); if (m && !m.hidden) closeSign(); }
    });
    var ava = byId('oracleAva'); if (ava) ava.innerHTML = AVA_SVG;
    renderDaily();
  }

  function initDom() {
    var run = function () { try { ensureInit(); } catch (e) { if (window.console) console.error('[oracle] init', e); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }

  var api = {
    version: '1.0.0',
    DIM_DEFS: DIM_DEFS, TYPES: TYPE_BY_ID, TYPE_ORDER: TYPE_ORDER, SEEDS: SEEDS, DAILY_DO: DAILY_DO,
    analyze: analyze, react: react, dailySign: dailySign, hashStr: hashStr, signature: signature, normalize: normalize
  };
  if (hasDoc) {
    api.onChat = onChat; api.onReview = onReview; api.onResult = onResult;
    api.openSign = openSign; api.closeSign = closeSign; api.dailySignNow = function () { return UI.daily; };
    try { initDom(); } catch (e) { if (window.console) console.error('[oracle] boot', e); }
  }
  return api;
});
