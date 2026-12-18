// 一句话开店 · 构建脚本：把 CSS / 依赖 / 引擎 / 应用内联成单文件 index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = p => fs.readFileSync(path.join(here, p), 'utf8');

const tpl = read('src/index.template.html');
const parts = {
  '/*__INLINE_CSS__*/': read('src/styles.css'),
  '/*__INLINE_QR__*/': read('src/vendor/qrcode.browser.js'),
  '/*__INLINE_ENGINE__*/': read('src/engine.js'),
  '/*__INLINE_APP__*/': read('src/app.js')
};
let html = tpl;
for (const [token, code] of Object.entries(parts)) {
  if (!html.includes(token)) throw new Error('模板缺少占位符 ' + token);
  if (code.includes('</script')) throw new Error('内联脚本含 </script> 序列，需转义');
  html = html.replace(token, () => code);
}
fs.writeFileSync(path.join(here, 'index.html'), html, 'utf8');
console.log('built index.html', Buffer.byteLength(html), 'bytes');
