/* Mark印 时间胶囊 · envelope.js — 可带走的「启封信封」(.html) 与日历提醒 (.ics)
 *
 * 解决的真实痛点：原来封存只存进当前浏览器的 localStorage，十年后换手机/清缓存就没了；
 * 「加密链接」要本机服务一直开着，换网络即失效。这里把整封信装进一个独立的 .html 文件：
 *   - 不联网、不依赖服务器/账号/这个网站，十年后在任意电脑或手机的浏览器里双击就能读；
 *   - 可以存进自己的邮箱、网盘、U 盘，也可以拷给任何一台设备；
 *   - 可选：用一句口令（PBKDF2-SHA256 210k 轮 + AES-GCM 256）再包一层，文件泄露也打不开；
 *   - 同一份数据还能导出 .ics，手机日历会在启封日提醒「去打开时间信封」。
 *
 * UMD：window.CapsuleEnvelope / module.exports
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CapsuleEnvelope = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ITER = 210000;

  var THEMES = {
    stars: { bg: '#0e1327', bg2: '#241b3c', ink: '#f7f0dd', acc: '#e3b877', soft: 'rgba(247,240,221,.64)', line: 'rgba(247,240,221,.2)' },
    dawn: { bg: '#f6dcc0', bg2: '#e7a47a', ink: '#33211a', acc: '#a8481f', soft: 'rgba(51,33,26,.68)', line: 'rgba(51,33,26,.18)' },
    sea: { bg: '#0a2433', bg2: '#134d5b', ink: '#f4eedf', acc: '#8fd0c6', soft: 'rgba(244,238,223,.64)', line: 'rgba(244,238,223,.2)' },
    mountain: { bg: '#e3e9df', bg2: '#b3c5b8', ink: '#1d3029', acc: '#4f6a5e', soft: 'rgba(29,48,41,.68)', line: 'rgba(29,48,41,.18)' },
    field: { bg: '#f5e6bf', bg2: '#dcc07f', ink: '#352915', acc: '#8a6f34', soft: 'rgba(53,41,21,.68)', line: 'rgba(53,41,21,.18)' }
  };

  /* ============ 小工具 ============ */
  function b64uEnc(bytes) {
    var s = '', i, chunk = 0x8000;
    for (i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function safeName(s) {
    return String(s == null ? '' : s).replace(/[\\/:*?"<>|\r\n]/g, '_').replace(/\s+/g, '').trim().slice(0, 18) || '此刻的我';
  }
  function fileName(capsule) {
    var c = capsule || {};
    return '时间信封-' + String(c.openDate || '').replace(/-/g, '') + '启封-' + safeName(c.sign) + '.html';
  }
  function icsName(capsule) {
    var c = capsule || {};
    return '启封提醒-' + String(c.openDate || '').replace(/-/g, '') + '-' + safeName(c.sign) + '.ics';
  }
  function triggerDownload(blob, name) {
    var a = document.createElement('a');
    var u = URL.createObjectURL(blob);
    a.href = u; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 2000);
  }

  /* ============ 口令加密：PBKDF2-SHA256 → AES-GCM 256 ============ */
  async function encryptPayload(content, passphrase) {
    var sub = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!sub) throw new Error('这个浏览器不支持本地加密（WebCrypto）');
    var enc = new TextEncoder();
    var salt = new Uint8Array(16), iv = new Uint8Array(12);
    crypto.getRandomValues(salt); crypto.getRandomValues(iv);
    var base = await sub.importKey('raw', enc.encode(String(passphrase)), 'PBKDF2', false, ['deriveKey']);
    var key = await sub.deriveKey({ name: 'PBKDF2', salt: salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    var ct = await sub.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(content)));
    return { salt: b64uEnc(salt), iv: b64uEnc(iv), ct: b64uEnc(new Uint8Array(ct)), iter: ITER };
  }

  /* 日期归一到 YYYY-MM-DD：兼容 ISO 字符串与毫秒时间戳（旧胶囊/手写数据） */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(v) {
    if (typeof v === 'number' || /^\d{10,}$/.test(String(v || ''))) {
      var d = new Date(Number(v));
      if (!isNaN(d.getTime())) return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    }
    var s = String(v || ''); var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[0] : s;
  }

  /* ============ 数据打包 ============ */
  function contentOf(capsule) {
    var c = capsule || {};
    var L = (c.letter && c.letter.lines) ? c.letter.lines : [];
    return {
      salutation: (c.letter && c.letter.salutation) || '给十年后的自己：',
      lines: L.map(function (l) { return (l && typeof l === 'object') ? String(l.text || '') : String(l || ''); }),
      sign: c.sign || '此刻的我',
      signLabel: '落款：',
      dateLine: (c.letter && c.letter.dateLine) || ymd(c.createdAt).replace(/-/g, '.')
    };
  }

  async function buildData(capsule, opts) {
    opts = opts || {};
    var pass = String(opts.passphrase || '');
    var meta = {
      created: ymd(capsule.createdAt),
      open: ymd(capsule.openDate || capsule.createdAt),
      theme: THEMES[capsule.theme] ? capsule.theme : 'stars',
      sample: !!capsule.sample
    };
    if (pass) {
      var hint = String(opts.hint || '').trim().slice(0, 60);
      if (hint) meta.hint = hint;
      return { v: 1, t: 'enc', meta: meta, enc: await encryptPayload(contentOf(capsule), pass) };
    }
    return { v: 1, t: 'plain', meta: meta, c: contentOf(capsule) };
  }

  function jsonForScript(obj) {
    return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  }

  /* ============ 信封阅读器模板（完全独立、零外链、十年后仍可在浏览器里打开） ============ */
  var READER = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="generator" content="Mark印 时间胶囊 · 启封信封">
<title>时间信封 · 给十年后的自己</title>
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    --bg: #0e1327; --bg2: #241b3c; --ink: #f7f0dd; --acc: #e3b877;
    --soft: rgba(247,240,221,.64); --line: rgba(247,240,221,.2);
    min-height: 100vh; color: var(--ink);
    background: radial-gradient(120% 90% at 80% 0%, var(--bg2) 0%, var(--bg) 62%) fixed;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased; line-height: 1.7;
  }
  body[data-theme="dawn"] { --bg:#f6dcc0; --bg2:#e7a47a; --ink:#33211a; --acc:#a8481f; --soft:rgba(51,33,26,.68); --line:rgba(51,33,26,.18); }
  body[data-theme="sea"] { --bg:#0a2433; --bg2:#134d5b; --ink:#f4eedf; --acc:#8fd0c6; --soft:rgba(244,238,223,.64); --line:rgba(244,238,223,.2); }
  body[data-theme="mountain"] { --bg:#e3e9df; --bg2:#b3c5b8; --ink:#1d3029; --acc:#4f6a5e; --soft:rgba(29,48,41,.68); --line:rgba(29,48,41,.18); }
  body[data-theme="field"] { --bg:#f5e6bf; --bg2:#dcc07f; --ink:#352915; --acc:#8a6f34; --soft:rgba(53,41,21,.68); --line:rgba(53,41,21,.18); }
  .wrap { max-width: 760px; margin: 0 auto; padding: 40px 22px 46px; }
  .cover { text-align: center; padding-top: 4vh; }
  .kicker { font-size: 12px; letter-spacing: .28em; text-transform: uppercase; color: var(--soft); }
  .seal {
    width: 86px; height: 86px; margin: 30px auto 18px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    border: 2px solid var(--acc); color: var(--acc); font-size: 36px; font-weight: 700;
    font-family: "Songti SC", "Noto Serif SC", "SimSun", serif;
    box-shadow: 0 0 0 6px rgba(255,255,255,.04) inset;
  }
  h1 { font-family: "Songti SC", "Noto Serif SC", "SimSun", Georgia, serif; font-size: 46px; letter-spacing: .18em; margin: 6px 0 14px; font-weight: 600; }
  .lead { font-size: 16px; color: var(--soft); margin: 0 auto 10px; max-width: 30em; }
  .lead b { color: var(--ink); font-weight: 600; }
  .count { font-size: 14px; color: var(--acc); letter-spacing: .04em; margin: 6px 0 26px; }
  .btn {
    appearance: none; border: 0; cursor: pointer; padding: 13px 30px; border-radius: 999px;
    background: var(--acc); color: #1a1410; font-size: 15px; font-weight: 700; letter-spacing: .06em;
    font-family: inherit; transition: transform .15s ease, opacity .15s ease;
  }
  .btn:hover { transform: translateY(-1px); }
  .btn:disabled { opacity: .55; cursor: default; transform: none; }
  .pwbox { margin: 0 auto; max-width: 340px; text-align: left; }
  .pwbox p.pwlab { font-size: 13px; color: var(--soft); margin: 0 0 8px; }
  .pwbox input {
    width: 100%; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--line);
    background: rgba(255,255,255,.06); color: var(--ink); font-size: 16px; font-family: inherit; margin-bottom: 10px; outline: none;
  }
  body[data-theme="dawn"] .pwbox input, body[data-theme="mountain"] .pwbox input, body[data-theme="field"] .pwbox input { background: rgba(255,255,255,.35); }
  .pwbox input:focus { border-color: var(--acc); }
  .pwbox .btn { width: 100%; }
  .pwbox .err { color: #ff9c8a; font-size: 13px; min-height: 1.2em; margin: 8px 0 0; }
  .pwbox .hint { color: var(--soft); font-size: 12.5px; margin: 4px 0 0; }
  .note { max-width: 30em; margin: 30px auto 0; font-size: 12px; color: var(--soft); line-height: 1.8; }
  .sample { display: inline-block; margin-top: 14px; font-size: 11px; padding: 2px 10px; border-radius: 999px; border: 1px solid var(--acc); color: var(--acc); }
  .paper {
    background: rgba(255,255,255,.06); border: 1px solid var(--line); border-radius: 18px;
    padding: 34px 34px 28px; box-shadow: 0 22px 60px rgba(0,0,0,.18);
  }
  body[data-theme="dawn"] .paper, body[data-theme="mountain"] .paper, body[data-theme="field"] .paper { background: rgba(255,255,255,.42); }
  .ph { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-size: 11px; letter-spacing: .12em; color: var(--soft); border-bottom: 1px solid var(--line); padding-bottom: 12px; margin-bottom: 24px; text-transform: uppercase; }
  .paper h2 { font-family: "Songti SC", "Noto Serif SC", "SimSun", "STSong", Georgia, serif; font-size: 24px; font-weight: 600; margin: 0 0 20px; }
  .ln { font-family: "Songti SC", "Noto Serif SC", "SimSun", "STSong", Georgia, serif; font-size: 19px; line-height: 2; margin: 0 0 14px; white-space: pre-wrap; word-break: break-word; }
  .sig { font-family: "Songti SC", "Noto Serif SC", "SimSun", Georgia, serif; font-size: 17px; text-align: right; margin-top: 30px; }
  .date { font-family: "Songti SC", "Noto Serif SC", "SimSun", Georgia, serif; font-size: 13px; text-align: right; color: var(--soft); margin-top: 6px; }
  .acts { display: flex; gap: 10px; justify-content: center; margin-top: 22px; flex-wrap: wrap; }
  .btn2 { appearance: none; cursor: pointer; font-family: inherit; font-size: 13px; padding: 9px 18px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--ink); }
  .btn2:hover { border-color: var(--acc); color: var(--acc); }
  footer { text-align: center; font-size: 11px; color: var(--soft); margin-top: 34px; letter-spacing: .04em; }
  [hidden] { display: none !important; }
  @media (max-width: 560px) {
    .wrap { padding: 26px 16px 36px; }
    h1 { font-size: 34px; }
    .paper { padding: 24px 20px 22px; border-radius: 14px; }
    .ln { font-size: 17px; }
    .seal { width: 70px; height: 70px; font-size: 30px; margin-top: 18px; }
  }
  @media print {
    body { background: #fff !important; color: #111 !important; }
    .cover, .acts, footer { display: none !important; }
    .wrap { max-width: none; padding: 0; }
    .paper { border: 0; box-shadow: none; background: transparent !important; padding: 0; }
    .ph, .date { color: #555 !important; }
  }
</style>
</head>
<body data-theme="__THEME__">
<div class="wrap">
  <section class="cover" id="cover">
    <div class="kicker">MARK 印 · 时间胶囊 · TIME ENVELOPE</div>
    <div class="seal" aria-hidden="true">封</div>
    <h1>时间信封</h1>
    <p class="lead">这封信封存于 <b id="envCreated"></b>，<br>约定在 <b id="envOpen"></b> 启封。</p>
    <p class="count" id="envCount"></p>
    <div id="plainBox" hidden>
      <button class="btn" id="btnOpen" type="button">启封这封信</button>
    </div>
    <form id="pwBox" class="pwbox" hidden>
      <p class="pwlab">这封信上了一把口令锁。输入你当年设的那句话：</p>
      <input id="pw" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="口令">
      <button class="btn" id="btnUnlock" type="submit">用口令启封</button>
      <p class="err" id="pwErr" role="alert"></p>
      <p class="hint" id="pwHint" hidden></p>
    </form>
    <p class="note">这个文件本身就是你的时间胶囊：不用联网、不用账号、不靠任何网站。存进自己的邮箱、网盘或 U 盘，十年后在任意一台电脑或手机的浏览器里打开它。</p>
    <p class="sample" id="sampleMark" hidden>示例 · 虚构演示</p>
  </section>

  <article id="letter" hidden>
    <div class="paper">
      <div class="ph"><span>MARK 印 · 时间胶囊</span><span id="envHeadDate"></span></div>
      <h2 id="envSalute"></h2>
      <div id="envLines"></div>
      <div class="sig" id="envSig"></div>
      <div class="date" id="envDate"></div>
    </div>
    <div class="acts">
      <button class="btn2" id="btnPrint" type="button">打印 / 存成 PDF</button>
      <button class="btn2" id="btnBack" type="button">合上信封</button>
    </div>
  </article>

  <footer>Mark印 · 时间胶囊 — 封存于 <span id="footCreated"></span> · 本文件自带全部内容，离线可读</footer>
</div>

<script id="env-data" type="application/json">__DATA_JSON__<\/script>
<script>
(function () {
  'use strict';
  var D = null;
  try { D = JSON.parse(document.getElementById('env-data').textContent); } catch (e) { D = null; }
  var $ = function (id) { return document.getElementById(id); };
  function txt(id, s) { var el = $(id); if (el) el.textContent = s; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function cnDate(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return String(iso || '');
    return p[0] + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日';
  }
  function parseISO(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return null;
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  if (!D || !D.meta) {
    document.body.innerHTML = '<div class="wrap"><p style="padding:40px 0">这个信封文件不完整，无法读取。请换取一份完好的副本。</p></div>';
    return;
  }
  var M = D.meta;
  document.body.setAttribute('data-theme', M.theme || 'stars');
  txt('envCreated', cnDate(M.created));
  txt('envOpen', cnDate(M.open));
  txt('footCreated', cnDate(M.created));
  if (M.sample) { var sm = $('sampleMark'); if (sm) sm.hidden = false; }

  /* 倒计时：只是提醒，不是锁 */
  (function () {
    var d = parseISO(M.open); if (!d) return;
    var now = new Date(); var a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.ceil((d - a) / 86400000);
    var s;
    if (days > 0) s = days > 365 ? ('距离启封还有 ' + days + ' 天（约 ' + (days / 365).toFixed(1) + ' 年）') : ('距离启封还有 ' + days + ' 天');
    else s = '启封日已经到了。现在打开它吧。';
    txt('envCount', s);
  })();

  function reveal(c) {
    if (!c) return;
    txt('envSalute', c.salutation || '给十年后的自己：');
    var box = $('envLines'); box.innerHTML = '';
    (c.lines || []).forEach(function (line) {
      var p = document.createElement('p'); p.className = 'ln'; p.textContent = line; box.appendChild(p);
    });
    txt('envSig', (c.signLabel || '落款：') + (c.sign || ''));
    txt('envDate', c.dateLine || '');
    txt('envHeadDate', '封存于 ' + cnDate(M.created));
    $('cover').hidden = true; $('letter').hidden = false;
    try { document.title = '时间信封 · 启封于 ' + cnDate(M.open); } catch (e) {}
    window.scrollTo(0, 0);
  }
  function tryReveal() {
    var d = parseISO(M.open);
    if (d && d.getTime() > Date.now()) {
      var ok = true;
      try { ok = window.confirm('约定的启封日是 ' + cnDate(M.open) + '。\\n现在就要提前打开吗？'); } catch (e) { ok = true; }
      if (!ok) return;
    }
    reveal(D.c);
  }
  if ($('btnOpen')) $('btnOpen').addEventListener('click', tryReveal);
  if ($('btnPrint')) $('btnPrint').addEventListener('click', function () { try { window.print(); } catch (e) {} });
  if ($('btnBack')) $('btnBack').addEventListener('click', function () { $('letter').hidden = true; $('cover').hidden = false; window.scrollTo(0, 0); });

  /* ---- 口令解锁（PBKDF2-SHA256 + AES-GCM 256） ---- */
  function b64u(s) {
    s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var b = atob(s), a = new Uint8Array(b.length), i;
    for (i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  function subtle() {
    var c = (typeof crypto !== 'undefined') ? crypto : null;
    if (!c || !c.subtle) throw new Error('这个浏览器太旧，不支持 AES 解密；请换较新的浏览器（Chrome / Edge / Safari / Firefox）');
    return c.subtle;
  }
  function decrypt(pass, enc) {
    var sub = subtle();
    var e = new TextEncoder();
    return sub.importKey('raw', e.encode(String(pass)), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return sub.deriveKey({ name: 'PBKDF2', salt: b64u(enc.salt), iterations: enc.iter || 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (key) {
      return sub.decrypt({ name: 'AES-GCM', iv: b64u(enc.iv) }, key, b64u(enc.ct));
    }).then(function (buf) {
      return JSON.parse(new TextDecoder().decode(buf));
    });
  }
  if (D.t === 'enc') {
    if ($('plainBox')) $('plainBox').hidden = true;
    if ($('pwBox')) $('pwBox').hidden = false;
    if (M.hint) { var h = $('pwHint'); if (h) { h.hidden = false; h.textContent = '口令提示：' + M.hint; } }
    if ($('pwBox')) $('pwBox').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var pw = $('pw').value; var err = $('pwErr'); var btn = $('btnUnlock');
      if (!pw) { if (err) err.textContent = '请先输入口令。'; return; }
      if (err) err.textContent = '';
      if (btn) { btn.disabled = true; btn.textContent = '正在开锁…'; }
      decrypt(pw, D.enc).then(function (c) {
        reveal(c);
      }).catch(function () {
        if (err) err.textContent = '口令不对，或这个文件被改过。再想想当年写的那句话。';
        if (btn) { btn.disabled = false; btn.textContent = '用口令启封'; }
      });
    });
  } else {
    if ($('plainBox')) $('plainBox').hidden = false;
  }
})();
<\/script>
</body>
</html>`;

  async function build(capsule, opts) {
    var data = await buildData(capsule || {}, opts || {});
    var th = THEMES[(data.meta && data.meta.theme) || 'stars'] || THEMES.stars;
    var html = READER;
    html = html.replace('__THEME__', function () { return (data.meta && data.meta.theme) || 'stars'; });
    html = html.replace('__DATA_JSON__', function () { return jsonForScript(data); });
    return html;
  }

  async function download(capsule, opts) {
    var html = await build(capsule, opts);
    var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    var name = fileName(capsule);
    triggerDownload(blob, name);
    return { name: name, size: blob.size, html: html };
  }

  /* ============ 日历提醒（.ics，RFC 5545） ============ */
  function icsEscape(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function fold(line) {
    var out = [], cur = '', curBytes = 0, i = 0;
    var enc = (typeof TextEncoder !== 'undefined') ? new TextEncoder() : null;
    while (i < line.length) {
      var ch = line.charAt(i); var step = 1;
      var code = line.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < line.length) { ch = line.substr(i, 2); step = 2; }
      i += step;
      var b = enc ? enc.encode(ch).length : ch.length;
      if (cur && curBytes + b > 74) { out.push(cur); cur = ' '; curBytes = 1; }
      cur += ch; curBytes += b;
    }
    out.push(cur);
    return out.join('\r\n');
  }
  function icsDate(iso) { return String(iso || '').replace(/-/g, ''); }
  function nextDay(iso) {
    var p = String(iso || '').split('-'); if (p.length !== 3) return '';
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + 1);
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ics(capsule, opts) {
    opts = opts || {};
    var c = capsule || {};
    var open = c.openDate || c.createdAt || '1970-01-01';
    var fn = fileName(c);
    var now = new Date();
    var stamp = now.getUTCFullYear() + pad2(now.getUTCMonth() + 1) + pad2(now.getUTCDate()) + 'T' + pad2(now.getUTCHours()) + pad2(now.getUTCMinutes()) + pad2(now.getUTCSeconds()) + 'Z';
    var title = '启封时间信封：写给 ' + (c.openYears || 10) + ' 年后的自己';
    var desc = [
      '十年之约到期了。',
      '找到你当年保存的「' + fn + '」，双击用浏览器打开它（不用联网、不用这个网站）。',
      '如果你把它存进了自己的邮箱 / 网盘 / U 盘，去那里搜「时间信封」就能找到。',
      '信封里也可能有一句只有你记得的口令。',
      '',
      '—— Mark印 · 时间胶囊（封存于 ' + (c.createdAt || '') + '，落款：' + (c.sign || '此刻的我') + '）'
    ].join('\n');
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//MarkYin//TimeCapsule//SAIG33//ZH',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + 'saig33-' + icsDate(open) + '-' + Math.random().toString(36).slice(2, 10) + '@markyin.local',
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + icsDate(open),
      'DTEND;VALUE=DATE:' + nextDay(open),
      'SUMMARY:' + icsEscape(title),
      'DESCRIPTION:' + icsEscape(desc),
      'LOCATION:' + icsEscape('你保存「时间信封」文件的地方（邮箱 / 网盘 / U 盘）'),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEscape('启封时间信封：去邮箱 / 网盘 / U 盘找到那个 .html 文件，双击打开。'),
      'TRIGGER;RELATED=START:PT9H',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  function downloadIcs(capsule) {
    var blob = new Blob([ics(capsule)], { type: 'text/calendar;charset=utf-8' });
    var name = icsName(capsule);
    triggerDownload(blob, name);
    return { name: name, size: blob.size };
  }

  return {
    VERSION: '1.0.0',
    ITER: ITER,
    THEMES: THEMES,
    build: build,
    buildData: buildData,
    download: download,
    fileName: fileName,
    icsName: icsName,
    ics: ics,
    downloadIcs: downloadIcs
  };
});
