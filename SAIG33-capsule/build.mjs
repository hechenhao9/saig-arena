// Mark印 · 时间胶囊 — 把 CSS / 二维码库 / core / card / crypto / app 内联进单文件 index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
const tpl = read('src/index.template.html');

const parts = [
  ['CSS', 'src/styles.css'],
  ['EXTCSS', 'src/ext.css'],
  ['VENDOR', 'src/vendor/qrcode.browser.js'],
  ['CORE', 'src/core.js'],
  ['CARD', 'src/card.js'],
  ['CRYPTO', 'src/crypto.js'],
  ['ENVELOPE', 'src/envelope.js'],
  ['APP', 'src/app.js'],
  ['ORACLE', 'src/oracle.js'],
  ['EXT', 'src/ext.js']
];

let out = tpl;
for (const [key, rel] of parts) {
  const ph = `/*__INLINE_${key}__*/`;
  if (!out.includes(ph)) { console.error('缺少占位符 ' + ph); process.exit(1); }
  const code = read(rel);
  if (code.includes('</script')) { console.error(rel + ' 含有 </script，不能直接内联'); process.exit(1); }
  out = out.replace(ph, () => code);
}
if (/<script\s+src=|<link\s+[^>]*href=|@import\s|url\(\s*['"]?https?:/i.test(out)) {
  console.error('产物里存在外部资源引用，拒绝构建'); process.exit(1);
}
const left = out.match(/\/\*__INLINE_[A-Z]+__\*\//g);
if (left) { console.error('还有未替换占位符: ' + left.join(',')); process.exit(1); }
// T06 二次元增强层（原创 SVG 吉祥物 + 气泡台词 + 贴纸；右下角「简洁模式」一键关）
// 注意：app.js 内部也可能含 '</head>' / '</body>' 字符串，只改文档最后出现的那一处
{
  const hi = out.indexOf('<!--__HEAD_END__-->');
  if (hi < 0) { console.error('缺少 __HEAD_END__ 注入点'); process.exit(1); }
  out = out.slice(0, hi) + '<style>\n' + read('src/oracle.css') + '\n' + read('src/anime.css') + '\n</style>\n' + out.slice(hi);
  const bi = out.indexOf('<!--__BODY_END__-->');
  if (bi < 0) { console.error('缺少 __BODY_END__ 注入点'); process.exit(1); }
  out = out.slice(0, bi) + '<script>\n' + read('src/anime.js') + '\n</script>\n' + out.slice(bi);
}
fs.writeFileSync(path.join(dir, 'index.html'), out, 'utf8');
console.log('built index.html ' + Buffer.byteLength(out, 'utf8') + ' bytes');
