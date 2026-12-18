/* T06 二次元增强层 · SAIG34-shift · 原创自绘吉祥物（小频）· 点我换台词 / 简洁模式一键关 */
(function () {
  'use strict';
  var CFG = {"key":"saig34","svg":"<svg class=\"anime-svg\" viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n  <circle cx=\"26\" cy=\"35\" r=\"12\" fill=\"#ffd6e2\" stroke=\"#ff8fb1\" stroke-width=\"2.5\"/>\n  <circle cx=\"74\" cy=\"35\" r=\"12\" fill=\"#ffd6e2\" stroke=\"#ff8fb1\" stroke-width=\"2.5\"/>\n  <ellipse cx=\"50\" cy=\"60\" rx=\"28\" ry=\"25\" fill=\"#fff6fa\" stroke=\"#ff8fb1\" stroke-width=\"2.5\"/>\n  <path d=\"M10 46 q40 -34 80 0\" fill=\"none\" stroke=\"#7bd0ff\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n  <rect x=\"6\" y=\"44\" width=\"12\" height=\"20\" rx=\"6\" fill=\"#7bd0ff\"/>\n  <rect x=\"82\" y=\"44\" width=\"12\" height=\"20\" rx=\"6\" fill=\"#7bd0ff\"/>\n  <ellipse class=\"anime-pupil\" cx=\"40\" cy=\"58\" rx=\"3.6\" ry=\"4.6\" fill=\"#3b2a33\"/>\n  <ellipse class=\"anime-pupil\" cx=\"60\" cy=\"58\" rx=\"3.6\" ry=\"4.6\" fill=\"#3b2a33\"/>\n  <circle cx=\"50\" cy=\"66\" r=\"3.4\" fill=\"#ff8fb1\"/>\n  <path d=\"M44 72 q6 4 12 0\" fill=\"none\" stroke=\"#3b2a33\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n  <circle cx=\"16\" cy=\"86\" r=\"3\" fill=\"#ffe07a\" class=\"anime-star\"/>\n</svg>","who":"小频","sticker":"频","lines":["我是小频，点我换一句提示～","上岗前先看排班，点「一键整包」能把排班、考勤、结算合成一份文件下载。","按 ? 开快捷键地图，数字键 1–7 直达各页。","单位名、主色和问候语都在「设置」里改，刷新还在。","排班表填 CSV 导入，改完就按新的一周写。","连续使用天数会记在本机，别忘了今天也来一下～"]};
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
      '<div class="anime-dock-wrap"><button type="button" id="animeMascot" class="anime-mascot" title="小频：点我换一句台词" aria-label="原创吉祥物 小频，点我换一句台词">' +
      CFG.svg + '</button><span class="anime-sticker" id="animeSticker">频</span></div>' +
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
