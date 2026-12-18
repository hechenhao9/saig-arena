// 把 一页使用说明.md 转成独立样式的 使用说明.html（仅支持本文件用到的 Markdown 子集）
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const md = readFileSync(resolve(root, '一页使用说明.md'), 'utf-8').replace(/\r\n/g, '\n');

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function inline(s) {
  let x = esc(s);
  x = x.replace(/`([^`]+)`/g, '<code>$1</code>');
  x = x.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  x = x.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return x;
}

const lines = md.split('\n');
let html = '';
let i = 0;
let title = '';
while (i < lines.length) {
  const line = lines[i];
  if (/^\s*$/.test(line)) { i++; continue; }
  if (/^### /.test(line)) { html += `<h3>${inline(line.slice(4))}</h3>\n`; i++; continue; }
  if (/^## /.test(line)) { html += `<h2>${inline(line.slice(3))}</h2>\n`; i++; continue; }
  if (/^# /.test(line)) { title = line.slice(2).trim(); html += `<h1>${inline(title)}</h1>\n`; i++; continue; }
  if (/^> /.test(line)) { html += `<p class="lead">${inline(line.slice(2))}</p>\n`; i++; continue; }
  if (/^\|/.test(line)) {
    const rows = [];
    while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
    const cells = r => r.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim());
    const body = rows.filter(r => !/^\|[\s:|-]+\|?\s*$/.test(r));
    let t = '<table>\n';
    body.forEach((r, idx) => {
      const tag = idx === 0 ? 'th' : 'td';
      t += '<tr>' + cells(r).map(c => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>\n';
    });
    html += t + '</table>\n';
    continue;
  }
  if (/^[-*] /.test(line)) {
    html += '<ul>\n';
    while (i < lines.length && /^[-*] /.test(lines[i])) {
      let text = lines[i].slice(2), j = i + 1;
      while (j < lines.length && /^\s{2,}\S/.test(lines[j])) { text += ' ' + lines[j].trim(); j++; }
      html += `<li>${inline(text)}</li>\n`; i = j;
    }
    html += '</ul>\n';
    continue;
  }
  if (/^\d+\. /.test(line)) {
    html += '<ol>\n';
    while (i < lines.length && /^\d+\. /.test(lines[i])) {
      html += `<li>${inline(lines[i].replace(/^\d+\. /, ''))}</li>\n`; i++;
    }
    html += '</ol>\n';
    continue;
  }
  // paragraph
  let text = line, j = i + 1;
  while (j < lines.length && !/^\s*$/.test(lines[j]) && !/^#{1,3} |^\||^[-*] |^\d+\. |^> /.test(lines[j])) { text += ' ' + lines[j]; j++; }
  html += `<p>${inline(text)}</p>\n`; i = j;
}

const shots = [
  ['01-home-desktop.png', '首屏：双语主标题、今日四条、今天的新发现'],
  ['02-history-zh.png', '中文历史问答：答案 + S1/S2/S5 出处芯片'],
  ['03-checkin-en.png', '英文入住问答'],
  ['04-frontdesk-handoff.png', '一键转前台：转接单生成成功'],
  ['05-desk-console.png', '前台工作台：转接单、提问记录、现场自检'],
  ['08-diy-config.png', 'DIY 配置：品牌与参数、换数据、一键功能'],
  ['09-mobile-checkin-en.png', '手机 390×844 英文问答'],
];
const shotHtml = shots.map(([f, cap]) => `<figure class="shot"><a href="screenshots/${f}" target="_blank"><img src="screenshots/${f}" alt="${esc(cap)}" loading="lazy"></a><figcaption>${esc(cap)}</figcaption></figure>`).join('\n');

const out = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="#32 巴公房子中英文住客助手：40 组中英问答、6 条可点出处、一键转前台、不收集证件信息">
<title>#32 巴公房子中英文住客助手 · 一页使用说明</title>
<style>
  :root{--ink:#231a15;--muted:#6d5f55;--line:#e4d8c6;--accent:#9b3a2b;--bg:#f6efe2;--paper:#fffdf8}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:"Noto Serif SC","Songti SC","STSong","Microsoft YaHei",serif;line-height:1.8}
  .page{max-width:940px;margin:28px auto;background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:34px 42px 30px;box-shadow:0 10px 30px rgba(64,45,20,.06)}
  .top{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:6px;font-family:"Noto Sans SC","Microsoft YaHei",sans-serif}
  .top a{font-size:13px;color:var(--accent);text-decoration:none}
  .top a:hover{text-decoration:underline}
  h1{font-size:25px;margin:6px 0 14px;line-height:1.45;letter-spacing:.3px}
  h2{font-size:17px;margin:26px 0 8px;padding-bottom:6px;border-bottom:2px solid var(--line)}
  h3{font-size:15px;margin:18px 0 6px}
  p{margin:8px 0}
  .lead{background:#f7edda;border-left:4px solid var(--accent);padding:10px 14px;border-radius:0 8px 8px 0}
  ul,ol{margin:8px 0 8px;padding-left:22px}
  li{margin:4px 0}
  code{background:#f3ecdf;border:1px solid #e4d8bf;border-radius:4px;padding:1px 5px;font-size:13px;font-family:ui-monospace,Consolas,Menlo,monospace;word-break:break-all}
  table{border-collapse:collapse;width:100%;margin:8px 0;font-size:13.5px}
  th,td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top}
  th{background:#f4ead7}
  .shots{margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .shot{border:1px solid var(--line);border-radius:8px;overflow:hidden;margin:0;background:var(--paper)}
  .shot img{display:block;width:100%;height:auto}
  .shot figcaption{font-size:13px;color:var(--muted);padding:6px 10px;background:#faf6ec}
  .note{margin-top:18px;padding:12px 14px;border:1px dashed #d8c8a8;border-radius:8px;background:#fbf6ea;font-size:13.5px;color:var(--muted)}
  footer{margin-top:24px;font-size:12.5px;color:var(--muted)}
  @media (max-width:640px){.page{margin:0;border:0;border-radius:0;padding:20px 16px}.shots{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="page">
  <div class="top">
    <a href="../">← 作品站首页</a>
    <span><a href="./">打开住客助手</a> · <a href="?demo=1">看中文历史问答</a> · <a href="?lang=en&demo=2">看英文入住问答</a> · <a href="一页使用说明.md" download>下载 Markdown</a></span>
  </div>
${html}
  <div class="note"><strong>在线演示说明：</strong>GitHub Pages 提供同一份单文件 <code>index.html</code>，离线问答、转接单、工作台、DIY、一键演示都可直接用。页面里的住宿政策为演示口径，前台电话与 WiFi 密码为占位；实际以酒店确认为准。演示直达：<code>?demo=1…6</code>、<code>?lang=en</code>。</div>

  <h2>附件 · 关键截图</h2>
  <div class="shots">
${shotHtml}
  </div>

  <footer>SAIG32 巴公房子中英文住客助手 · 交付包内另有 README.md / demo-script.md / 规格.md / 检查标准.md / 验收自查.md / 来源与许可.md / 交付说明.md</footer>
</div>
</body>
</html>
`;
writeFileSync(resolve(root, '使用说明.html'), out, 'utf-8');
console.log('wrote 使用说明.html', out.length, 'chars');
