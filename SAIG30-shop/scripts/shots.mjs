// 用 CDP 驱动 Edge 截取关键页面；滚动/提问都走真实页面行为。
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8765';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'screenshots');
mkdirSync(OUT, { recursive: true });
const enc = s => encodeURIComponent(s);

const asks = ['带自带杯有优惠吗？', '可以刷信用卡吗？', '怎么联系摊主？'].map(enc).join('|');

async function desktopShot(name, url, { ask, scroll, wait = 900 } = {}) {
  const page = await launch({ width: 1440, height: 900, port: 9351 });
  try {
    await page.goto(BASE + url, wait);
    if (ask) {
      for (const q of ask) {
        await page.eval(`(() => { const i = document.querySelector('#chatInput'); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#chatForm').requestSubmit(); return true; })()`);
        await sleep(280);
      }
    }
    if (scroll) { await page.eval(`window.scrollTo(0, ${scroll})`); await sleep(350); }
    await page.screenshot(join(OUT, name));
    console.log('shot', name);
  } finally { await page.close(); }
}

async function mobileShot(name, url, { scroll, wait = 900 } = {}) {
  const page = await launch({ width: 390, height: 844, port: 9352 });
  try {
    await page.goto(BASE + url, wait);
    if (scroll) { await page.eval(`window.scrollTo(0, ${scroll})`); await sleep(350); }
    await page.screenshot(join(OUT, name));
    console.log('shot', name);
  } finally { await page.close(); }
}

await desktopShot('01-editor-empty.png', '/?view=editor');
await desktopShot('02-editor-filled.png', '/?fill=sample-xiaoman&timer=37');
await desktopShot('03-shop-xiaoman.png', '/?sample=sample-xiaoman');
await desktopShot('04-shop-chat.png', '/?sample=sample-xiaoman', { ask: ['带自带杯有优惠吗？', '可以刷信用卡吗？', '怎么联系摊主？'], scroll: 372 });
await desktopShot('05-gallery.png', '/?view=gallery');
await desktopShot('06-qa.png', '/?view=qa');
await desktopShot('07-guide.png', '/?view=guide');
await desktopShot('08-share-qr.png', '/?sample=sample-achuan', { ask: ['可以刻名字吗？', '多久能取？'], scroll: 1800 });
await mobileShot('09-mobile-editor.png', '/?view=editor');
await mobileShot('10-mobile-shop.png', '/?sample=sample-mumu');
await mobileShot('11-mobile-chat.png', '/?sample=sample-mumu', { scroll: 1100 });
console.log('ALL SHOTS DONE');
