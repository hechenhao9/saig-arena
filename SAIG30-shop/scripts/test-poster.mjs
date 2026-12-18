// 验证「下载摊位立牌 PNG」：拦截 <a download> 点击 + 留住 Blob，确认生成了真实 PNG（不落盘到用户目录）
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8765';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = await launch({ width: 1440, height: 900, port: 9363 });
let result;
try {
  await page.goto(BASE + '/?sample=sample-xiaoman');
  await page.eval(`(() => {
    window.__dl = null; window.__lastBlob = null;
    const origCreate = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (b) { window.__lastBlob = b; return origCreate(b); };
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) { window.__dl = { name: this.download }; return; }
      return orig.apply(this, arguments);
    };
    return true;
  })()`);
  await page.eval(`document.querySelector('#btnPoster').click()`);
  await sleep(1500);
  const info = await page.eval(`(async () => {
    const dl = window.__dl, b = window.__lastBlob;
    if (!dl || !b) return { dl, blob: !!b };
    const buf = new Uint8Array(await b.slice(0, 8).arrayBuffer());
    return { name: dl.name, size: b.size, type: b.type, magic: String.fromCharCode(...buf.slice(1, 4)) };
  })()`);
  const toast = await page.eval(`document.querySelector('#toastWrap')?.textContent.trim() || ''`);
  // 顺手把立牌 PNG 存一份作为交付截图素材
  const dataUrl = await page.eval(`(async () => { const b = window.__lastBlob; if (!b) return ''; const fr = new FileReader(); return await new Promise(r => { fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); })()`);
  if (dataUrl && dataUrl.startsWith('data:image/png;base64,')) writeFileSync(join(ROOT, 'screenshots', '12-poster-xiaoman.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
  result = { pass: !!(info.name && info.name.startsWith('摊位立牌-') && info.size > 20000 && info.magic === 'PNG'), info, toast };
  console.log('POSTER', JSON.stringify(result));
  writeFileSync(join(ROOT, 'scripts', 'test-poster-result.json'), JSON.stringify(result, null, 2));
} finally {
  await page.close();
}
process.exit(result && result.pass ? 0 : 1);
