/* T06 二次元增强层 · SAIG31-diagnosis · 原创自绘吉祥物（小诊）· 点我换台词 / 简洁模式一键关 */
(function () {
  'use strict';
  var CFG = {"key":"saig31","svg":"<svg class=\"anime-svg\" viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n  <rect x=\"24\" y=\"32\" width=\"52\" height=\"46\" rx=\"15\" fill=\"#eaf7f1\" stroke=\"#1c8a6b\" stroke-width=\"2.5\"/>\n  <rect x=\"34\" y=\"44\" width=\"12\" height=\"12\" rx=\"4\" fill=\"#1c8a6b\" class=\"anime-pupil\"/>\n  <rect x=\"54\" y=\"44\" width=\"12\" height=\"12\" rx=\"4\" fill=\"#1c8a6b\" class=\"anime-pupil\"/>\n  <path d=\"M40 64 q10 8 20 0\" fill=\"none\" stroke=\"#1c8a6b\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>\n  <line x1=\"50\" y1=\"32\" x2=\"50\" y2=\"20\" stroke=\"#1c8a6b\" stroke-width=\"2.5\"/>\n  <circle cx=\"50\" cy=\"15\" r=\"5\" fill=\"#ffd166\" class=\"anime-star\"/>\n  <circle cx=\"76\" cy=\"62\" r=\"11\" fill=\"none\" stroke=\"#ff8fb1\" stroke-width=\"3\" class=\"anime-star\"/>\n  <line x1=\"84\" y1=\"70\" x2=\"93\" y2=\"81\" stroke=\"#ff8fb1\" stroke-width=\"3.5\" stroke-linecap=\"round\"/>\n  <rect x=\"18\" y=\"82\" width=\"20\" height=\"6\" rx=\"3\" fill=\"#a4dcc8\"/>\n  <rect x=\"62\" y=\"82\" width=\"20\" height=\"6\" rx=\"3\" fill=\"#a4dcc8\"/>\n</svg>","who":"小诊","sticker":"诊","lines":["我是小诊，点我换一句提示～","10 个问题、20 分钟，诊断报告就在本机算出来。","企业多？DIY 里导入 CSV / Excel / JSON，一键整包 ZIP 全带走。","按 ? 看功能地图，数字键 1–6 切页。","价格区间、人天、预算闸门都能在 DIY 里改成你自己的口径。","报告可下载 Markdown，也可直接打印成 PDF。"]};
  var KEY = CFG.key + '.anime.v1';
  var st = { simple: false, idx: 0 };
  try { st.simple = localStorage.getItem(KEY) === 'off'; } catch (e) {}

  function isEn() { return document.documentElement.getAttribute('data-lang') === 'en'; }
  function lineAt(i) {
    var l = CFG.lines[((i % CFG.lines.length) + CFG.lines.length) % CFG.lines.length];
    return (l && typeof l === 'object') ? (isEn() ? l.en : l.zh) : l;
  }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }

  function mount() {
    if (document.getElementById('animeDock')) return;
    var dock = el('<div id="animeDock" role="complementary" aria-label="二次元助手">' +
      '<button type="button" id="animeToggle" class="anime-toggle" title="一键关掉动效与气泡（简洁模式）">🍃 简洁模式</button>' +
      '<div class="anime-bubble" id="animeBubble" hidden><span id="animeLine"></span></div>' +
      '<div class="anime-dock-wrap"><button type="button" id="animeMascot" class="anime-mascot" title="小诊：点我换一句台词" aria-label="原创吉祥物 小诊，点我换一句台词">' +
      CFG.svg + '</button><span class="anime-sticker" id="animeSticker">诊</span></div>' +
      '</div>');
    document.body.appendChild(dock);
    var bubble = document.getElementById('animeBubble'), lineEl = document.getElementById('animeLine');

    function paint() {
      document.documentElement.setAttribute('data-anime', st.simple ? 'off' : 'on');
      var b = document.getElementById('animeToggle');
      if (b) b.textContent = st.simple ? '🌸 开启动效' : '🍃 简洁模式';
      bubble.hidden = st.simple;
    }
    function say() {
      if (st.simple) return;
      lineEl.textContent = lineAt(st.idx); st.idx++;
      bubble.hidden = false;
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    }
    document.getElementById('animeMascot').addEventListener('click', function () { if (!st.simple) say(); });
    document.getElementById('animeToggle').addEventListener('click', function () {
      st.simple = !st.simple;
      try { localStorage.setItem(KEY, st.simple ? 'off' : 'on'); } catch (e) {}
      paint();
      if (!st.simple) say();
    });
    paint();
    setTimeout(say, 400);
    document.addEventListener('keydown', function (ev) {
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName || '')) return;
      if (ev.key === 't' || ev.key === 'T') {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        var btn = document.getElementById('animeToggle');
        if (btn) btn.click();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  window.__ANIME__ = {
    state: function () { return { simple: st.simple, who: CFG.who, lines: CFG.lines.length, idx: st.idx }; },
    toggle: function () { var b = document.getElementById('animeToggle'); if (b) b.click(); },
    say: function () { var m = document.getElementById('animeMascot'); if (m) m.click(); }
  };
})();
