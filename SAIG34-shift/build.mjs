// 构建单文件 index.html：把样式、引擎、交互逻辑内联进模板
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = (name) => readFileSync(join(root, 'src', name), 'utf8');

const template = src('index.template.html');
const files = {
  '/*__INLINE_CSS__*/': ['styles.css', 'css'],
  '/*__INLINE_ENGINE__*/': ['engine.js', 'js'],
  '/*__INLINE_APP__*/': ['app.js', 'js']
};

let html = template;
let missing = 0;
for (const [ph, [file, kind]] of Object.entries(files)) {
  if (!html.includes(ph)) { console.error('missing placeholder: ' + ph); missing++; continue; }
  const code = src(file);
  if (kind === 'js' && /<\/script/i.test(code)) {
    console.error('inline JS must not contain </script: ' + file);
    process.exit(1);
  }
  html = html.replace(ph, () => code);
  console.log('inlined ' + file + ': ' + Buffer.byteLength(code, 'utf8') + ' bytes');
}
if (missing) process.exit(1);

const checks = [
  [/<script\s+src=/i, '<script src='],
  [/<link\b[^>]*\bhref=/i, '<link href='],
  [/@import\b/i, '@import'],
  [/url\(\s*['"]?https?:/i, 'url(http...)']
];
for (const [re, label] of checks) {
  if (re.test(html)) { console.error('external resource found: ' + label); process.exit(1); }
}
if (!existsSync(join(root, 'src', 'engine.js'))) { console.error('engine.js missing'); process.exit(1); }

// T06 二次元增强层（原创 SVG 吉祥物 + 气泡台词 + 贴纸；右下角「简洁模式」一键关）
// 注意：app.js 内部也可能含 '</head>' / '</body>' 字符串，只改文档最后出现的那一处
{
  const hi = html.lastIndexOf('</head>');
  html = html.slice(0, hi) + '<style>\n' + src('anime.css') + '\n</style>\n' + html.slice(hi);
  const bi = html.lastIndexOf('</body>');
  html = html.slice(0, bi) + '<script>\n' + src('anime.js') + '\n</script>\n' + html.slice(bi);
}

const out = join(root, 'index.html');
writeFileSync(out, html, 'utf8');
console.log('built index.html ' + Buffer.byteLength(html, 'utf8') + ' bytes');
