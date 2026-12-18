/* Mark印 时间胶囊 · card.js — 900×1260 卡片绘制（UMD: window.CapsuleCard / module.exports） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CapsuleCard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var W = 900, H = 1260;

  var PALETTES = {
    stars: { bg: ['#0c1124', '#1d1736', '#3a2d5c'], ink: '#f7f0dd', sub: '#c8bda6', accent: '#e0b46e', seal: '#e08a6a' },
    sea: { bg: ['#071b28', '#0d3a47', '#1a6470'], ink: '#f4eedf', sub: '#b9c9c6', accent: '#e6c88a', seal: '#e08a6a' },
    dawn: { bg: ['#fae5cb', '#f0b488', '#d67c50'], ink: '#33211a', sub: '#6b4332', accent: '#8a3d1c', seal: '#a63e28' },
    mountain: { bg: ['#f0f3ea', '#d5e0d3', '#aabfad'], ink: '#1d3029', sub: '#4c655b', accent: '#3f6353', seal: '#9a3d2c' },
    field: { bg: ['#f9edcb', '#ebd293', '#cda560'], ink: '#352915', sub: '#6b552a', accent: '#7a5c1c', seal: '#9a3d2c' }
  };

  function palOf(theme) { return PALETTES[theme] || PALETTES.stars; }
  function serif(weight, size) { return weight + ' ' + size + 'px "Noto Serif SC","Songti SC","STSong","SimSun",serif'; }
  function sans(weight, size) { return weight + ' ' + size + 'px "Noto Sans SC","Microsoft YaHei","PingFang SC","Segoe UI",sans-serif'; }

  function hashSeed(str) {
    var h = 2166136261; str = String(str || '');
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
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }

  /* ---------- 背景 ---------- */
  function drawStars(c, pal, rnd) {
    c.save();
    var i;
    for (i = 0; i < 150; i++) {
      var x = rnd() * W, y = rnd() * 760, r = 0.5 + rnd() * 1.7;
      c.globalAlpha = 0.15 + rnd() * 0.6;
      c.fillStyle = i % 9 === 0 ? pal.accent : '#ffffff';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 0.22; c.strokeStyle = pal.accent; c.lineWidth = 1.2;
    for (i = 0; i < 3; i++) { c.beginPath(); c.arc(650, 310, 120 + i * 78, Math.PI * 0.85, Math.PI * 1.95); c.stroke(); }
    // 一弯月
    c.globalAlpha = 0.9; c.fillStyle = '#f3e6c4';
    c.beginPath(); c.arc(716, 238, 46, 0.5, Math.PI * 2 - 0.4); c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.arc(736, 220, 42, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function drawSea(c, pal, rnd) {
    c.save();
    var g = c.createRadialGradient(700, 330, 20, 700, 330, 300);
    g.addColorStop(0, 'rgba(244,238,223,.34)'); g.addColorStop(1, 'rgba(244,238,223,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, 820);
    c.globalAlpha = 0.85; c.fillStyle = '#f0e7cf';
    c.beginPath(); c.arc(716, 300, 66, 0, Math.PI * 2); c.fill();
    var shades = ['rgba(45,138,134,.34)', 'rgba(20,96,104,.42)', 'rgba(10,60,74,.5)', 'rgba(5,30,44,.6)', 'rgba(3,20,30,.72)'];
    for (var k = 0; k < 5; k++) {
      var base = 820 + k * 78, amp = 16 + k * 4, ph = rnd() * 6.2;
      c.beginPath(); c.moveTo(0, base + 60);
      for (var x = 0; x <= W; x += 12) {
        var y = base + Math.sin(x / 92 + ph) * amp + Math.sin(x / 37 + ph * 2) * amp * 0.35;
        c.lineTo(x, y);
      }
      c.lineTo(W, H); c.lineTo(0, H); c.closePath();
      c.fillStyle = shades[k]; c.fill();
    }
    c.restore();
  }

  function drawDawn(c, pal, rnd) {
    c.save();
    var g = c.createRadialGradient(650, 520, 40, 650, 520, 460);
    g.addColorStop(0, 'rgba(255,240,205,.95)'); g.addColorStop(0.42, 'rgba(255,214,160,.55)'); g.addColorStop(1, 'rgba(255,214,160,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.92; c.fillStyle = '#f7d7a6';
    c.beginPath(); c.arc(640, 470, 148, 0, Math.PI * 2); c.fill();
    var cols = ['rgba(170,84,44,.26)', 'rgba(140,64,32,.32)', 'rgba(104,46,26,.4)'];
    for (var k = 0; k < 3; k++) {
      var base = 790 + k * 70;
      c.beginPath(); c.moveTo(0, base);
      c.bezierCurveTo(180, base - 90 - k * 30, 360, base + 20, 520, base - 60 - k * 26);
      c.bezierCurveTo(680, base - 130, 800, base - 30, W, base - 70);
      c.lineTo(W, H); c.lineTo(0, H); c.closePath();
      c.fillStyle = cols[k]; c.fill();
    }
    c.restore();
  }

  function drawMountain(c, pal, rnd) {
    c.save();
    c.globalAlpha = 0.5; c.fillStyle = '#fdfbf3';
    c.beginPath(); c.arc(680, 280, 88, 0, Math.PI * 2); c.fill();
    var cols = ['rgba(120,146,132,.35)', 'rgba(86,114,102,.45)', 'rgba(54,82,71,.55)', 'rgba(31,55,47,.66)'];
    for (var k = 0; k < 4; k++) {
      var base = 760 + k * 66;
      c.beginPath(); c.moveTo(0, base + 90);
      c.lineTo(0, base + 20); c.lineTo(150 - k * 20, base - 70 - k * 16);
      c.lineTo(300, base + 20); c.lineTo(430, base - 120 + k * 12); c.lineTo(560, base + 10);
      c.lineTo(700, base - 60); c.lineTo(W, base + 30); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
      c.fillStyle = cols[k]; c.fill();
      // 雾气
      c.globalAlpha = 0.16; c.fillStyle = '#f7faf3';
      c.fillRect(0, base + 34, W, 24); c.globalAlpha = 1;
    }
    c.restore();
  }

  function drawField(c, pal, rnd) {
    c.save();
    var g = c.createRadialGradient(180, 300, 10, 180, 300, 300);
    g.addColorStop(0, 'rgba(255,246,214,.95)'); g.addColorStop(1, 'rgba(255,246,214,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, 700);
    c.globalAlpha = 0.9; c.fillStyle = '#f6dfa0';
    c.beginPath(); c.arc(186, 286, 66, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
    for (var k = 0; k < 3; k++) {
      var base = 800 + k * 72;
      c.beginPath(); c.moveTo(0, base + 20);
      c.bezierCurveTo(240, base - 40, 620, base - 20, W, base + 30);
      c.lineTo(W, H); c.lineTo(0, H); c.closePath();
      c.fillStyle = ['rgba(190,150,72,.32)', 'rgba(160,116,44,.42)', 'rgba(118,82,28,.55)'][k];
      c.fill();
    }
    // 麦穗
    c.globalAlpha = 0.5; c.strokeStyle = '#6b511c'; c.lineWidth = 2;
    for (var i = 0; i < 26; i++) {
      var x = 24 + i * 34 + rnd() * 12, y0 = H - 20, y1 = 900 + rnd() * 120;
      c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + 10 + rnd() * 16, (y0 + y1) / 2, x + 16 + rnd() * 26, y1); c.stroke();
      c.save(); c.translate(x + 18 + rnd() * 22, y1 + 10); c.rotate(-0.5 + rnd() * 0.5);
      c.beginPath(); c.ellipse(0, 0, 4, 12, 0, 0, Math.PI * 2); c.fillStyle = '#7a5c20'; c.fill(); c.restore();
    }
    c.restore();
  }

  /* ---------- 文字排版 ---------- */
  function wrapLines(c, text, maxWidth) {
    var lines = [], cur = '', i, ch, test;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      test = cur + ch;
      if (cur && c.measureText(test).width > maxWidth) {
        if (/[，。、；：？！）》」』”’…]/.test(ch)) { lines.push(test); cur = ''; }
        else { lines.push(cur); cur = ch; }
      } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function fitQuote(c, text, maxWidth, maxLines) {
    var sizes = [50, 46, 42, 38, 34, 30, 27], best = null;
    for (var i = 0; i < sizes.length; i++) {
      c.font = serif(500, sizes[i]);
      var ls = wrapLines(c, text, maxWidth);
      best = { size: sizes[i], lines: ls };
      if (ls.length <= maxLines) return best;
    }
    // 极端长句：保留前 maxLines 行并加省略（用户原句截断，卡片放不下全文）
    var cut = best.lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].slice(0, -1) + '…';
    best.lines = cut;
    return best;
  }

  function fitSign(c, text, maxWidth, startSize) {
    var size = startSize || 36;
    while (size > 20) {
      c.font = serif(600, size);
      if (c.measureText(text).width <= maxWidth) return size;
      size -= 2;
    }
    return 20;
  }

  function spaced(c, text, x, y, gap) {
    var cx = x, i;
    for (i = 0; i < text.length; i++) { c.fillText(text[i], cx, y); cx += c.measureText(text[i]).width + gap; }
    return cx;
  }

  function drawBorder(c, pal) {
    c.save();
    c.strokeStyle = pal.ink; c.globalAlpha = 0.34; c.lineWidth = 1.6;
    c.strokeRect(34, 34, W - 68, H - 68);
    c.globalAlpha = 0.16; c.lineWidth = 1;
    c.strokeRect(44, 44, W - 88, H - 88);
    // 四角小标记
    c.globalAlpha = 0.5; c.lineWidth = 2; c.strokeStyle = pal.accent;
    [[54, 54, 1, 1], [W - 54, 54, -1, 1], [54, H - 54, 1, -1], [W - 54, H - 54, -1, -1]].forEach(function (p) {
      c.beginPath(); c.moveTo(p[0] + 18 * p[2], p[1]); c.lineTo(p[0], p[1]); c.lineTo(p[0], p[1] + 18 * p[3]); c.stroke();
    });
    c.restore();
  }

  function drawSeal(c, pal, cx, cy, r) {
    c.save();
    c.translate(cx, cy); c.rotate(-0.11);
    c.strokeStyle = pal.seal; c.fillStyle = pal.seal;
    c.globalAlpha = 0.92; c.lineWidth = 3.4;
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 1.4; c.globalAlpha = 0.75;
    c.beginPath(); c.arc(0, 0, r - 7, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.95;
    c.font = serif(900, 46); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('封', 0, 3);
    c.font = sans(600, 11);
    c.fillText('MARK 印', 0, -r + 21);
    c.fillText('时间胶囊', 0, r - 19);
    c.restore();
  }

  /* 主绘制：canvas 逻辑尺寸 900×1260；opts.scale 可放大导出 */
  function drawCard(canvas, data, opts) {
    data = data || {}; opts = opts || {};
    var scale = opts.scale || 1;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    var c = canvas.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    var pal = palOf(data.theme);
    var rnd = mulberry32(hashSeed([data.theme, data.quote, data.sign, data.createdAt].join('|')));

    /* 背景 */
    var g = c.createLinearGradient(0, 0, W * 0.35, H);
    g.addColorStop(0, pal.bg[0]); g.addColorStop(0.55, pal.bg[1]); g.addColorStop(1, pal.bg[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    if (data.theme === 'sea') drawSea(c, pal, rnd);
    else if (data.theme === 'dawn') drawDawn(c, pal, rnd);
    else if (data.theme === 'mountain') drawMountain(c, pal, rnd);
    else if (data.theme === 'field') drawField(c, pal, rnd);
    else drawStars(c, pal, rnd);

    /* 顶部 */
    c.save();
    c.fillStyle = pal.ink; c.globalAlpha = 0.86;
    c.font = sans(600, 20);
    spaced(c, 'MARK 印 · 时间胶囊', 78, 98, 2.2);
    c.font = sans(500, 20); c.globalAlpha = 0.7; c.textAlign = 'right';
    var y0 = (data.createdAt || '').slice(0, 4), y1 = (data.openDate || '').slice(0, 4);
    c.fillText(y0 + '  →  ' + y1, 822, 98);
    c.textAlign = 'left';
    c.globalAlpha = 0.28; c.strokeStyle = pal.ink; c.lineWidth = 1;
    c.beginPath(); c.moveTo(78, 126); c.lineTo(822, 126); c.stroke();
    c.restore();

    /* 标题 */
    c.save();
    c.fillStyle = pal.ink;
    c.globalAlpha = 0.72; c.font = sans(500, 25);
    spaced(c, '写给', 80, 226, 3);
    c.globalAlpha = 1; c.fillStyle = pal.ink; c.font = serif(900, 88);
    c.fillText('十年后的自己', 74, 326);
    c.restore();

    /* 引言块：只放用户自己的第 4 句 */
    var quote = data.quote || '';
    var qx = 84, qMax = 736, qTop = 404;
    c.save();
    // 左侧竖线
    var fit = fitQuote(c, quote, qMax, 6);
    var lh = Math.round(fit.size * 1.5);
    var qBottom = qTop + fit.lines.length * lh + 8;
    c.globalAlpha = 0.55; c.strokeStyle = pal.accent; c.lineWidth = 3;
    c.beginPath(); c.moveTo(60, qTop + 6); c.lineTo(60, qBottom); c.stroke();
    c.globalAlpha = 1; c.fillStyle = pal.ink; c.font = serif(500, fit.size);
    fit.lines.forEach(function (ln, i) { c.fillText(ln, qx, qTop + fit.size + i * lh); });
    c.restore();

    /* 落款与日期 */
    var dividerY = Math.max(qBottom + 26, 876);
    c.save();
    c.globalAlpha = 0.26; c.strokeStyle = pal.ink; c.lineWidth = 1;
    c.beginPath(); c.moveTo(78, dividerY); c.lineTo(822, dividerY); c.stroke();

    c.fillStyle = pal.ink; c.globalAlpha = 0.62; c.font = sans(600, 19);
    spaced(c, '落款', 80, dividerY + 46, 3);
    var sign = data.sign || '此刻的我';
    var sSize = fitSign(c, sign, 500, 36);
    c.globalAlpha = 1; c.font = serif(600, sSize);
    var shown = sign;
    if (c.measureText(shown).width > 500) { while (shown.length > 4 && c.measureText(shown + '…').width > 500) shown = shown.slice(0, -1); shown += '…'; }
    c.fillText(shown, 80, dividerY + 94);

    c.globalAlpha = 0.8; c.font = sans(500, 23); c.fillStyle = pal.ink;
    var l1 = '封存　' + (data.createdAt ? data.createdAt.replace(/-/g, '.') : '');
    var l2 = '启封　' + (data.openDate ? data.openDate.replace(/-/g, '.') : '');
    c.fillText(l1, 80, dividerY + 152);
    c.fillText(l2, 80, dividerY + 190);
    c.restore();

    /* 封章 */
    drawSeal(c, pal, 742, dividerY + 108, 64);

    /* 页脚 */
    c.save();
    c.globalAlpha = 0.24; c.strokeStyle = pal.ink; c.lineWidth = 1;
    c.beginPath(); c.moveTo(78, 1156); c.lineTo(822, 1156); c.stroke();
    c.globalAlpha = 0.62; c.fillStyle = pal.ink; c.font = sans(500, 18);
    c.fillText('本人确认后封存 · 内容仅本人可见', 80, 1192);
    if (data.sample) {
      c.globalAlpha = 0.8; c.fillStyle = pal.accent; c.font = sans(700, 18); c.textAlign = 'right';
      c.fillText('示例 · 虚构演示', 822, 1192);
    }
    c.restore();

    drawBorder(c, pal);
    return { width: W, height: H, scale: scale, quoteSize: fit.size, quoteLines: fit.lines.length, quoteBottom: qBottom, dividerY: dividerY };
  }


  /* 时空人格签：canvas 逻辑尺寸 900×1260；data = { res, createdAt, sign, sample }；opts.scale 放大导出 */
  function drawSignCard(canvas, data, opts) {
    data = data || {}; opts = opts || {};
    var res = data.res || {}; var t = res.type || {};
    var scale = opts.scale || 1;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    var c = canvas.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    var pal = palOf(t.theme);
    var rnd = mulberry32(hashSeed([t.code, data.sign, data.createdAt, res.sig].join('|')));

    /* 背景 */
    var g = c.createLinearGradient(0, 0, W * 0.3, H);
    g.addColorStop(0, pal.bg[0]); g.addColorStop(0.55, pal.bg[1]); g.addColorStop(1, pal.bg[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    var hex = pal.bg[0].replace('#', '');
    var lum = parseInt(hex.slice(0, 2), 16) * 0.299 + parseInt(hex.slice(2, 4), 16) * 0.587 + parseInt(hex.slice(4, 6), 16) * 0.114;
    var dark = lum < 128;
    c.save();
    if (dark) {
      for (var i = 0; i < 130; i++) {
        var sx = rnd() * W, sy = rnd() * 780, sr = 0.5 + rnd() * 1.6;
        c.globalAlpha = 0.12 + rnd() * 0.55; c.fillStyle = i % 9 === 0 ? pal.accent : '#ffffff';
        c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill();
      }
    } else {
      c.strokeStyle = pal.accent; c.lineWidth = 2;
      for (var k = 0; k < 4; k++) { c.globalAlpha = 0.12; c.beginPath(); c.arc(760, 200, 140 + k * 74, Math.PI * 0.82, Math.PI * 1.92); c.stroke(); }
    }
    c.restore();

    /* 顶部 */
    c.save();
    c.fillStyle = pal.ink; c.globalAlpha = 0.86; c.font = sans(600, 20);
    spaced(c, 'MARK 印 · 时空人格签', 78, 98, 2.2);
    c.font = sans(500, 20); c.globalAlpha = 0.7; c.textAlign = 'right';
    c.fillText(data.createdAt || '', 822, 98);
    c.textAlign = 'left'; c.globalAlpha = 0.28; c.strokeStyle = pal.ink; c.lineWidth = 1;
    c.beginPath(); c.moveTo(78, 126); c.lineTo(822, 126); c.stroke();
    c.restore();

    /* 签心：双环 + 大字 */
    var cx = 450, cy = 258, R0 = 88;
    c.save();
    c.strokeStyle = pal.accent; c.fillStyle = pal.accent;
    c.globalAlpha = 0.5; c.lineWidth = 1.6; c.setLineDash([3, 9]);
    c.beginPath(); c.arc(cx, cy, R0 + 18, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 0.1; c.beginPath(); c.arc(cx, cy, R0, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 0.85; c.lineWidth = 2.6;
    c.beginPath(); c.arc(cx, cy, R0, 0, Math.PI * 2); c.stroke();
    for (var m = 0; m < 5; m++) {
      var ma = -Math.PI / 2 + m * 2 * Math.PI / 5;
      c.beginPath(); c.moveTo(cx + Math.cos(ma) * (R0 + 8), cy + Math.sin(ma) * (R0 + 8));
      c.lineTo(cx + Math.cos(ma) * (R0 + 17), cy + Math.sin(ma) * (R0 + 17)); c.stroke();
    }
    c.globalAlpha = 0.95; c.fillStyle = dark ? pal.accent : pal.accent;
    c.font = serif(900, 102); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(t.glyph || '?', cx, cy + 5);
    c.restore();

    /* 小印封 */
    c.save();
    c.translate(cx + 92, cy + 66); c.rotate(-0.12);
    c.fillStyle = pal.seal; c.globalAlpha = 0.94;
    roundRect(c, -19, -27, 38, 54, 7); c.fill();
    c.globalAlpha = 1; c.fillStyle = '#fdf6e7'; c.font = serif(900, 18); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('小', 0, -9); c.fillText('印', 0, 12);
    c.restore();

    /* 名字 / 代号 / 一句话 */
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    var name = t.name || '';
    var nSize = fitSign(c, name, 700, 78);
    c.fillStyle = pal.ink; c.font = serif(900, nSize);
    c.fillText(name, cx, 452);
    var code = t.code || '';
    c.fillStyle = pal.accent; c.font = sans(700, 20);
    var cw = 0, ci;
    for (ci = 0; ci < code.length; ci++) cw += c.measureText(code[ci]).width + 6;
    cw -= 6;
    spaced(c, code, cx - cw / 2, 496, 6);

    c.fillStyle = pal.ink; c.globalAlpha = 0.86; c.font = serif(500, 27);
    var essLines = wrapLines(c, t.essence || '', 640).slice(0, 2);
    var elh = 40, ey = 548;
    essLines.forEach(function (ln, i) { c.fillText(ln, cx, ey + i * elh); });

    c.restore();

    /* 分隔花饰 */
    var ornY = 548 + (Math.max(essLines.length, 1) - 1) * elh + 30;
    c.save();
    c.strokeStyle = pal.accent; c.fillStyle = pal.accent; c.globalAlpha = 0.55; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(150, ornY); c.lineTo(420, ornY); c.stroke();
    c.beginPath(); c.moveTo(480, ornY); c.lineTo(750, ornY); c.stroke();
    c.globalAlpha = 0.9;
    c.beginPath(); c.moveTo(450, ornY - 9); c.lineTo(459, ornY); c.lineTo(450, ornY + 9); c.lineTo(441, ornY); c.closePath(); c.fill();
    c.restore();

    /* 签诗四行 */
    c.save();
    c.textAlign = 'center'; c.fillStyle = pal.ink; c.font = serif(500, 29);
    var poem = (t.poem || []).slice(0, 4);
    var plh = 46, py = ornY + 56;
    poem.forEach(function (ln, i) { c.fillText(ln, cx, py + i * plh); });
    c.restore();

    /* 五维命盘 */
    var dims = res.dims || [];
    var radarCy = py + (Math.max(poem.length, 1) - 1) * plh + 196;
    if (dims.length === 5) {
      var R = 84, n = 5, i2;
      var pt = function (i, v) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v, radarCy + Math.sin(a) * R * v]; };
      c.save();
      c.strokeStyle = pal.ink; c.lineWidth = 1.2;
      for (var ring = 4; ring >= 1; ring--) {
        c.globalAlpha = 0.16; c.beginPath();
        for (i2 = 0; i2 < n; i2++) { var q = pt(i2, ring / 4); i2 ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }
        c.closePath(); c.stroke();
      }
      for (i2 = 0; i2 < n; i2++) { var e = pt(i2, 1); c.globalAlpha = 0.16; c.beginPath(); c.moveTo(cx, radarCy); c.lineTo(e[0], e[1]); c.stroke(); }
      c.beginPath();
      dims.forEach(function (d, i) { var p = pt(i, Math.max(0.18, Math.min(1, d.value / 100))); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); });
      c.closePath();
      c.globalAlpha = 0.24; c.fillStyle = pal.accent; c.fill();
      c.globalAlpha = 0.95; c.strokeStyle = pal.accent; c.lineWidth = 3; c.stroke();
      dims.forEach(function (d, i) {
        var p = pt(i, Math.max(0.18, Math.min(1, d.value / 100)));
        c.beginPath(); c.arc(p[0], p[1], 4.2, 0, Math.PI * 2); c.fillStyle = pal.accent; c.fill();
      });
      // 轴标签：字 + 分值
      dims.forEach(function (d, i) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / n, cosv = Math.cos(a), sinv = Math.sin(a);
        var lx = cx + cosv * (R + 34), ly = radarCy + sinv * (R + 34);
        c.textAlign = cosv > 0.3 ? 'left' : (cosv < -0.3 ? 'right' : 'center');
        var dy = cosv > 0.3 || cosv < -0.3 ? 0 : (sinv < 0 ? -22 : 10);
        c.globalAlpha = 0.96; c.fillStyle = pal.ink; c.font = serif(700, 25);
        c.fillText(String(d.full || d.label || '').charAt(0), lx, ly + dy);
        c.globalAlpha = 0.9; c.fillStyle = pal.accent; c.font = sans(700, 16);
        c.fillText(String(d.value), lx, ly + dy + 20);
      });
      c.restore();
    }

    /* 页脚 */
    c.save();
    c.globalAlpha = 0.24; c.strokeStyle = pal.ink; c.lineWidth = 1;
    c.beginPath(); c.moveTo(78, 1200 - 54); c.lineTo(822, 1200 - 54); c.stroke();
    c.globalAlpha = 0.68; c.fillStyle = pal.ink; c.font = sans(500, 18);
    var sign = data.sign || '此刻的我';
    while (sign.length > 3 && c.measureText('落款　' + sign).width > 430) sign = sign.slice(0, -1);
    if (sign !== (data.sign || '此刻的我')) sign += '…';
    c.fillText('落款　' + sign, 80, 1178);
    c.font = sans(600, 18); c.textAlign = 'right';
    if (data.sample) { c.fillStyle = pal.accent; c.fillText('示例 · 虚构演示', 822, 1178); }
    else { c.globalAlpha = 0.62; c.fillStyle = pal.ink; c.fillText('小印 封 · 仅供娱乐', 822, 1178); }
    c.restore();

    drawBorder(c, pal);
    return { width: W, height: H, scale: scale, theme: t.theme || 'stars', name: t.name || '', radarCy: radarCy, poemBottom: py + (Math.max(poem.length, 1) - 1) * plh };
  }

  function cardDataURL(data, opts) {
    var cv = document.createElement('canvas');
    drawCard(cv, data, opts || {});
    return cv.toDataURL('image/png');
  }

  return { W: W, H: H, PALETTES: PALETTES, drawCard: drawCard, drawSignCard: drawSignCard, cardDataURL: cardDataURL, wrapLines: wrapLines, palOf: palOf };
});
