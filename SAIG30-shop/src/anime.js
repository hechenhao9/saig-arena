/* T06 二次元增强层 · SAIG30-shop · 原创自绘吉祥物（小摊猫）· 点我换台词 / 简洁模式一键关 */
(function () {
  'use strict';
  var CFG = {"key":"saig30","svg":"<svg class=\"anime-svg\" viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n  <path d=\"M22 44 L28 26 L41 36 Z\" fill=\"#ffb7cc\"/>\n  <path d=\"M78 44 L72 26 L59 36 Z\" fill=\"#ffb7cc\"/>\n  <ellipse cx=\"50\" cy=\"60\" rx=\"29\" ry=\"25\" fill=\"#fff3f7\" stroke=\"#ff8fb1\" stroke-width=\"2.5\"/>\n  <path d=\"M18 38 h64 l-7 -11 h-50 z\" fill=\"#ff7aa8\"/>\n  <path d=\"M24 38 l5 7 l5 -7 l5 7 l5 -7 l5 7 l5 -7 l5 7 l5 -7 l5 7 l5 -7 l5 7 l5 -7\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2\"/>\n  <ellipse class=\"anime-pupil\" cx=\"39\" cy=\"60\" rx=\"4\" ry=\"5\" fill=\"#3b2a33\"/>\n  <ellipse class=\"anime-pupil\" cx=\"61\" cy=\"60\" rx=\"4\" ry=\"5\" fill=\"#3b2a33\"/>\n  <circle cx=\"33\" cy=\"68\" r=\"3.4\" fill=\"#ffd1dc\"/><circle cx=\"67\" cy=\"68\" r=\"3.4\" fill=\"#ffd1dc\"/>\n  <path d=\"M45 68 q5 6 10 0\" fill=\"none\" stroke=\"#3b2a33\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n  <circle cx=\"84\" cy=\"16\" r=\"3\" fill=\"#ffe07a\" class=\"anime-star\"/>\n</svg>","who":"小摊猫","sticker":"摊","lines":["摊主你好！我是小摊猫，点我一下换句台词喵～","商品写好，点「一键生成并下载整包（ZIP）」，8 个文件一次带走！","想要自己的店名和颜色？去 DIY 面板改，刷新也不会忘～","按 ? 看快捷键，数字键 1–6 切视图喵。","写不出来就先写一句「今天有新品」，剩下的我来接～","立牌、清单、问答样例我都替你备好啦，记得导出。"]};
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
      '<div class="anime-dock-wrap"><button type="button" id="animeMascot" class="anime-mascot" title="小摊猫：点我换一句台词" aria-label="原创吉祥物 小摊猫，点我换一句台词">' +
      CFG.svg + '</button><span class="anime-sticker" id="animeSticker">摊</span></div>' +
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
