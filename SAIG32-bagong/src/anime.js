/* T06 二次元增强层 · SAIG32-bagong · 原创自绘吉祥物（小巴狐）· 点我换台词 / 简洁模式一键关 */
(function () {
  'use strict';
  var CFG = {"key":"saig32","svg":"<svg class=\"anime-svg\" viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n  <path d=\"M16 31 L50 5 L84 31 Z\" fill=\"#b3402f\"/>\n  <path d=\"M22 30 h56 v5 h-56 z\" fill=\"#8a2e22\"/>\n  <path d=\"M26 47 L20 25 L41 35 Z\" fill=\"#ffb26b\"/>\n  <path d=\"M74 47 L80 25 L59 35 Z\" fill=\"#ffb26b\"/>\n  <ellipse cx=\"50\" cy=\"60\" rx=\"27\" ry=\"24\" fill=\"#fff2e0\" stroke=\"#d9853a\" stroke-width=\"2.5\"/>\n  <ellipse class=\"anime-pupil\" cx=\"40\" cy=\"58\" rx=\"3.6\" ry=\"4.6\" fill=\"#3b2a33\"/>\n  <ellipse class=\"anime-pupil\" cx=\"60\" cy=\"58\" rx=\"3.6\" ry=\"4.6\" fill=\"#3b2a33\"/>\n  <circle cx=\"50\" cy=\"66\" r=\"3\" fill=\"#3b2a33\"/>\n  <path d=\"M42 72 q8 6 16 0\" fill=\"none\" stroke=\"#3b2a33\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n  <path d=\"M50 12 v12 M45 17 h10\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n  <circle cx=\"86\" cy=\"74\" r=\"3\" fill=\"#ffd166\" class=\"anime-star\"/>\n</svg>","who":"小巴狐","sticker":"巴","lines":[{"zh":"我是小巴狐，点我换一句提示～","en":"I'm Xiaoba the fox — tap me for another tip~"},{"zh":"问「几点早餐」「Wi-Fi 密码」，中英文都行。","en":"Ask about breakfast or the Wi-Fi password, in Chinese or English."},{"zh":"按 ? 看快捷键；DIY 里可改公告与配色。","en":"Press ? for the shortcut map; DIY lets you edit the notice and colours."},{"zh":"拿不准的问题不会被瞎编，会直接转给前台。","en":"Unknown questions are never invented — they go straight to the front desk."},{"zh":"新的一天，记得看「今天的新发现」。","en":"A new day, a new discovery — check the daily tip."}]};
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
      '<div class="anime-dock-wrap"><button type="button" id="animeMascot" class="anime-mascot" title="小巴狐：点我换一句台词" aria-label="原创吉祥物 小巴狐，点我换一句台词">' +
      CFG.svg + '</button><span class="anime-sticker" id="animeSticker">巴</span></div>' +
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
