// 巴公房子 · 中英文住客助手 —— 构建脚本：把 CSS / 插画 / 引擎 / 应用内联成单文件 index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = p => fs.readFileSync(path.join(here, p), 'utf8');

const tpl = read('src/index.template.html');
const parts = {
  '/*__STYLES__*/': read('src/styles.css'),
  '<!--__HERO_SVG__-->': read('src/hero.svg.txt'),
  '/*__ENGINE__*/': read('src/engine.js'),
  '/*__APP__*/': read('src/app.js')
};
let html = tpl;
for (const [token, code] of Object.entries(parts)) {
  if (!html.includes(token)) throw new Error('模板缺少占位符 ' + token);
  if (token !== '<!--__HERO_SVG__-->' && code.includes('</script')) throw new Error('内联脚本含 </script> 序列，需转义');
  html = html.replace(token, () => code);
}
if (/<script[^>]+src=|<link[^>]+href=|@import|url\(\s*['"]?https?:/i.test(html)) {
  throw new Error('构建产物疑似包含外链资源');
}
// T06 二次元增强层（原创 SVG 吉祥物 + 气泡台词 + 贴纸；右下角「简洁模式」一键关）
// 注意：app.js 内部也可能含 '</head>' / '</body>' 字符串，必须只改文档最后出现的那一处
{
  const hi = html.lastIndexOf('</head>');
  html = html.slice(0, hi) + '<style>\n' + read('src/anime.css') + '\n</style>\n' + html.slice(hi);
  const bi = html.lastIndexOf('</body>');
  html = html.slice(0, bi) + '<script>\n' + read('src/anime.js') + '\n</script>\n' + html.slice(bi);
}
fs.writeFileSync(path.join(here, 'index.html'), html, 'utf8');
console.log('built index.html', Buffer.byteLength(html), 'bytes');
