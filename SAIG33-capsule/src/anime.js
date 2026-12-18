/* T06 二次元增强层 · SAIG33-capsule · 原创自绘吉祥物（小印）· 点我换台词 / 简洁模式一键关 */
(function () {
  'use strict';
  var CFG = {"key":"saig33","svg":"<svg class=\"anime-svg\" viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n  <path d=\"M8 54 L46 41 L37 66 Z\" fill=\"#ffb7cc\"/>\n  <path d=\"M92 48 L56 39 L64 66 Z\" fill=\"#ffc9d9\"/>\n  <ellipse cx=\"50\" cy=\"56\" rx=\"16\" ry=\"18\" fill=\"#fff3f7\" stroke=\"#ff8fb1\" stroke-width=\"2.5\"/>\n  <ellipse class=\"anime-pupil\" cx=\"43\" cy=\"54\" rx=\"2.8\" ry=\"3.6\" fill=\"#3b2a33\"/>\n  <ellipse class=\"anime-pupil\" cx=\"57\" cy=\"54\" rx=\"2.8\" ry=\"3.6\" fill=\"#3b2a33\"/>\n  <path d=\"M45 62 q5 4 10 0\" fill=\"none\" stroke=\"#3b2a33\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n  <path d=\"M55 30 q9 -10 19 0 q-10 10 -19 0 z\" fill=\"#c8b6ff\"/>\n  <path d=\"M50 74 v10\" stroke=\"#b57a2c\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>\n  <circle cx=\"86\" cy=\"16\" r=\"3.4\" fill=\"#ffe07a\" class=\"anime-star\"/>\n  <circle cx=\"14\" cy=\"20\" r=\"2.6\" fill=\"#c8b6ff\" class=\"anime-star\"/>\n  <path d=\"M78 88 h12 M84 82 v12\" stroke=\"#8fe3ff\" stroke-width=\"2.4\" stroke-linecap=\"round\" class=\"anime-star\"/>\n</svg>","who":"小印","sticker":"印","lines":["我是小印（时间精灵），点我换一句提示～","五句话、三分钟，一封只由你的原话组成的信。","想把品牌换成自己的？点「DIY 设置」，改完刷新还在。","封存前什么都不会保存；勾选「这封信写的是我自己的意思」才能封。","结果页能下载卡片 PNG；链接和密码只留在你手里。","按 ? 看快捷键，数字键 1–5 切页。"]};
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
      '<div class="anime-dock-wrap"><button type="button" id="animeMascot" class="anime-mascot" title="小印：点我换一句台词" aria-label="原创吉祥物 小印，点我换一句台词">' +
      CFG.svg + '</button><span class="anime-sticker" id="animeSticker">印</span></div>' +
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
