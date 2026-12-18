/* Mark印 时间胶囊 · core.js — UMD: window.CapsuleCore / module.exports */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CapsuleCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.0.0';

  /* 五个问题：每一句都由用户自己写；这里只提供问题、提示与示例（示例不会自动填进答案） */
  var STEPS = [
    {
      id: 'now', n: '01', tag: '此刻', kind: 'statement',
      q: '此刻的你，正在忙什么？',
      hint: '用一句完整的话写，十年后的自己也能看懂。不用担心文笔。',
      why: '先让十年后的你，知道这封信是从哪一天、哪一件小事开始的。',
      ex: '此刻，我正在准备一场考试。',
      ph: '此刻，我正在……', max: 120
    },
    {
      id: 'memory', n: '02', tag: '记得', kind: 'statement',
      q: '最近有哪件小事，你想让十年后的自己还记得？',
      hint: '越具体越好：一个味道、一句对话、一个傍晚。',
      why: '宏大叙事会被忘掉，具体的细节会把人带回那一天。',
      ex: '我想记住楼下那家面包店，每到傍晚就飘出黄油香。',
      ph: '我想记住……', max: 120
    },
    {
      id: 'question', n: '03', tag: '想问', kind: 'question',
      q: '你想问十年后的自己一个什么问题？',
      hint: '写一个你真的想知道答案的问题；没有标准问题。',
      why: '问题不用有答案，它只是替现在的你，向未来递一句话。',
      ex: '十年后的你，还会为一首歌高兴一整个下午吗？',
      ph: '十年后的你，……？', max: 120
    },
    {
      id: 'wish', n: '04', tag: '想说', kind: 'statement',
      q: '如果只能说一句，你想对十年后的自己说什么？',
      hint: '叮嘱、原谅、或者祝福都可以。这一句也会印在卡片上。',
      why: '这一句最像你；写你此刻最想说的，不必写得“正确”。',
      ex: '别急着成为谁，先好好吃饭。',
      ph: '我想对你说……', max: 120
    },
    {
      id: 'sign', n: '05', tag: '落款', kind: 'sign',
      q: '最后，这封信怎么署名？',
      hint: '名字、昵称，或只是“此刻的我”。留空就用“此刻的我”。',
      why: '落款之后，这封信就只差你点头封存了。',
      ex: '此刻的我',
      ph: '此刻的我', max: 24, optional: true, fallback: '此刻的我'
    }
  ];

  var THEMES = [
    { id: 'stars', name: '星野', note: '夜紫 · 星轨', sw: ['#0e1327', '#241b3c', '#4a3768'], ink: '#f7f0dd' },
    { id: 'dawn', name: '晨光', note: '橙粉 · 日出', sw: ['#f6dcc0', '#e7a47a', '#b1552c'], ink: '#33211a' },
    { id: 'sea', name: '深海', note: '靛蓝 · 潮汐', sw: ['#0a2433', '#134d5b', '#2d8a86'], ink: '#f4eedf' },
    { id: 'mountain', name: '山岚', note: '雾绿 · 远山', sw: ['#e3e9df', '#b3c5b8', '#647f72'], ink: '#1d3029' },
    { id: 'field', name: '麦田', note: '赭黄 · 麦浪', sw: ['#f5e6bf', '#dcc07f', '#a08648'], ink: '#352915' }
  ];

  var FIXED = {
    salutation: '给十年后的自己：',
    signLabel: '落款：',
    signFallback: '此刻的我',
    openYears: 10
  };

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseISO(iso) { if (!iso) return null; var p = String(iso).split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }
  function addYears(iso, years) {
    var d = parseISO(iso); if (!d) return iso;
    var y = d.getFullYear() + Number(years || 0), m = d.getMonth(), day = d.getDate();
    var last = new Date(y, m + 1, 0).getDate();
    return y + '-' + pad2(m + 1) + '-' + pad2(Math.min(day, last));
  }
  function formatCnDate(iso) { var d = parseISO(iso); return d ? (d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日') : ''; }
  function formatDotDate(iso) { var d = parseISO(iso); return d ? (d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate())) : ''; }
  function daysUntil(iso, now) { var d = parseISO(iso); var t = now ? new Date(now) : new Date(); var a = new Date(t.getFullYear(), t.getMonth(), t.getDate()); return Math.ceil((d - a) / 86400000); }

  function cleanAnswer(s, max) {
    var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    if (max && t.length > max) t = t.slice(0, max);
    return t;
  }
  function normalizeAnswers(a) {
    a = a || {};
    var out = {};
    STEPS.forEach(function (st) {
      var v = cleanAnswer(a[st.id], st.max);
      if (st.id === 'sign') v = cleanAnswer(v.replace(/^落款[：:]\s*/, ''), st.max);
      out[st.id] = v;
    });
    return out;
  }
  function terminal(text, kind) {
    var t = String(text || '').trim();
    if (!t) return '';
    // 只补句末标点，不改动用户的字
    if (/[。！？!?…\.”"」』）)]$/.test(t)) return t;
    return t + (kind === 'question' ? '？' : '。');
  }
  function hasContent(answers) {
    var a = normalizeAnswers(answers);
    return ['now', 'memory', 'question', 'wish'].some(function (k) { return !!a[k]; });
  }

  /* 只把用户写的句子按顺序排成信；除此之外只有称呼、落款、日期三个固定部分 */
  function composeLetter(answers, meta) {
    meta = meta || {};
    var a = normalizeAnswers(answers);
    var lines = [];
    ['now', 'memory', 'question', 'wish'].forEach(function (k) {
      if (a[k]) lines.push({ id: k, text: terminal(a[k], k === 'question' ? 'question' : 'statement') });
    });
    var sign = a.sign || FIXED.signFallback;
    var createdAt = meta.createdAt || todayISO();
    var dateLine = formatCnDate(createdAt);
    var text = '';
    if (lines.length) {
      text = FIXED.salutation + '\n\n' + lines.map(function (l) { return l.text; }).join('\n') + '\n\n' + FIXED.signLabel + sign + '\n' + dateLine;
    }
    return {
      salutation: FIXED.salutation,
      lines: lines,
      sign: sign,
      createdAt: createdAt,
      dateLine: dateLine,
      text: text,
      answered: lines.length,
      skipped: ['now', 'memory', 'question', 'wish'].filter(function (k) { return !a[k]; }),
      charCount: text.replace(/\s/g, '').length
    };
  }

  function themeById(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i]; return THEMES[0]; }
  function stepById(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return STEPS[i]; return null; }
  function stepIndex(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return -1; }

  function hashSeed(str) {
    var h = 2166136261;
    str = String(str == null ? '' : str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* 3 个虚构示例（不是真实用户来稿）：页面与卡片均标注“示例 · 虚构演示” */
  var RAW_SAMPLES = [
    {
      id: 'acheng', sample: true, sign: '阿澄 · 2026 年冬', theme: 'sea', blurb: '在厦门找工作的第一年',
      elapsedSec: 128, createdAt: '2026-12-18',
      answers: {
        now: '此刻，我正在厦门一间小出租屋里改第三版简历，窗外刚下过雨。',
        memory: '我想记住楼下沙茶面摊的阿姨，每次都多给我加一勺花生酱。',
        question: '十年后的你，还会在考试前紧张得睡不着吗？',
        wish: '如果还没成为很厉害的大人，也没关系。先平安，再开心。',
        sign: '阿澄 · 2026 年冬'
      }
    },
    {
      id: 'xiaoman', sample: true, sign: '小满', theme: 'stars', blurb: '在医院走廊里等妈妈复查的那个下午',
      elapsedSec: 151, createdAt: '2026-12-18',
      answers: {
        now: '此刻，我正坐在医院走廊的长椅上，等妈妈复查。',
        memory: '我想记住那天她攥着一颗橘子，说等我下班一起吃。',
        question: '你现在，已经能坦然地说出“我累了”吗？',
        wish: '别把“来得及”当成必须，能回家吃顿晚饭就好。',
        sign: '小满'
      }
    },
    {
      id: 'laozhou', sample: true, sign: '老周', theme: 'field', blurb: '县城早餐店老板，女儿刚上小学',
      elapsedSec: 163, createdAt: '2026-12-18',
      answers: {
        now: '此刻，我正在县城的小店门口收摊，手上全是面粉。',
        memory: '我想记住闺女第一次踮着脚给我系围裙的那个早上。',
        question: '十年后的你，还能一口气爬上店后面的小山吗？',
        wish: '少抽点烟，多听她说话。',
        sign: '老周'
      }
    }
  ];

  function buildSample(raw) {
    var answers = normalizeAnswers(raw.answers);
    var letter = composeLetter(answers, { createdAt: raw.createdAt });
    var quote = answers.wish ? terminal(answers.wish, 'statement') : ((letter.lines[0] && letter.lines[0].text) || '');
    return {
      id: raw.id, sample: true, sign: letter.sign, theme: raw.theme, blurb: raw.blurb,
      createdAt: raw.createdAt, openDate: raw.createdAt, elapsedSec: raw.elapsedSec,
      answers: answers, letter: letter, quote: quote
    };
  }
  var SAMPLES = RAW_SAMPLES.map(buildSample);
  function getSample(id) { for (var i = 0; i < SAMPLES.length; i++) if (SAMPLES[i].id === id) return SAMPLES[i]; return null; }
  function sampleCapsule(id) {
    var s = getSample(id); if (!s) return null;
    var openDate = addYears(s.createdAt, FIXED.openYears);
    return {
      v: 1, sample: true, createdAt: s.createdAt, openDate: openDate, sign: s.sign, theme: s.theme,
      answers: s.answers, letter: s.letter, elapsedSec: s.elapsedSec, quote: s.quote,
      letterText: s.letter.text, id: 'sample-' + id, blurb: s.blurb
    };
  }

  /* 把任意一组 answers + meta 变成可加密的胶囊内容（不包含样品标记） */
  function makeCapsule(answers, meta) {
    meta = meta || {};
    var a = normalizeAnswers(answers);
    var createdAt = meta.createdAt || todayISO();
    var letter = composeLetter(a, { createdAt: createdAt });
    var openYears = Number(meta.openYears || FIXED.openYears);
    var openDate = meta.openDate || addYears(createdAt, openYears);
    var quote = a.wish ? terminal(a.wish, 'statement') : ((letter.lines[0] && letter.lines[0].text) || '');
    return {
      v: 1, createdAt: createdAt, openDate: openDate, openYears: openYears,
      sign: letter.sign, theme: meta.theme || 'stars', answers: a, letter: letter,
      quote: quote, letterText: letter.text, elapsedSec: Math.max(0, Math.round(meta.elapsedSec || 0))
    };
  }

  return {
    VERSION: VERSION, STEPS: STEPS, THEMES: THEMES, FIXED: FIXED, SAMPLES: SAMPLES,
    normalizeAnswers: normalizeAnswers, hasContent: hasContent, cleanAnswer: cleanAnswer, terminal: terminal,
    composeLetter: composeLetter, makeCapsule: makeCapsule, getSample: getSample, sampleCapsule: sampleCapsule,
    themeById: themeById, stepById: stepById, stepIndex: stepIndex,
    hashSeed: hashSeed, mulberry32: mulberry32,
    todayISO: todayISO, parseISO: parseISO, addYears: addYears, formatCnDate: formatCnDate, formatDotDate: formatDotDate,
    daysUntil: daysUntil
  };
});
