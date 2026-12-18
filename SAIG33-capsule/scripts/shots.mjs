/* SAIG33 关键截图：HTML 单文件离线页（http 服务下可演示分享/二维码） */
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:8766/';
const ERRCATCH = `window.confirm=function(){return true;};window.__errs=[];addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));addEventListener('unhandledrejection',e=>window.__errs.push('rej '+String(e.reason)));HTMLAnchorElement.prototype.click=(function(){var c=HTMLAnchorElement.prototype.click;return function(){if(this.download){window.__lastDL=this.download;return;}return c.apply(this,arguments);};})();`;

const d = await launch({ width: 1440, height: 900, port: 9371 });
await d.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
const info = [];
async function shot(page, name, file, wait = 500) {
  await sleep(wait);
  await page.screenshot(resolve(ROOT, 'screenshots', file));
  const m = await page.eval(`(function(){var v=document.querySelector('.view.on');return {view:v?v.id:'', sw:document.documentElement.scrollWidth, y:Math.round(scrollY), h:document.documentElement.scrollHeight, errs:(window.__errs||[]).length}})()`);
  info.push({ file, ...m });
  console.log('shot', file, JSON.stringify(m));
}

await d.goto(BASE, 1100);
await shot(d, '01-home', '01-home.png', 1000);

await d.goto(BASE + '?demo=chat&sample=acheng&step=2&elapsed=41', 1100);
await shot(d, '02-chat', '02-chat.png', 900);

await d.goto(BASE + '?demo=review&sample=acheng&elapsed=128', 1100);
await d.eval(`window.scrollTo(0, 300)`);
await shot(d, '03-review', '03-review.png', 700);

await d.goto(BASE + '?demo=capsule&sample=acheng&share=1', 1300);
await d.waitFor(`SAIG33.state().save && SAIG33.state().save.mode === 'share' && !document.getElementById('nfcPanel').hidden`, 6000);
await d.waitFor(`document.getElementById('nfcQr').toDataURL().length > 2000`, 5000);
await d.eval(`document.getElementById('nfcPanel').scrollIntoView(); window.scrollBy(0, -88);`);
await shot(d, '13-share-nfc', '13-share-nfc.png', 700);

/* 06-list / 08-guide：在页面里现场写一封本机胶囊 */
await d.goto(BASE, 1000);
await d.eval(`document.getElementById('btnStart').click()`); await sleep(200);
async function answer(txt) {
  await d.eval(`(function(){var inp=document.getElementById('chatInput'); inp.value=${JSON.stringify(txt)}; inp.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('chatNext').click();})()`);
  await sleep(140);
}
await answer('此刻，我在县城的小店门口收摊，手上全是面粉。');
await answer('我想记住闺女第一次踮着脚给我系围裙的那个早上。');
await answer('十年后的你，还能一口气爬上店后面的小山吗？');
await answer('少抽点烟，多听她说话。');
await answer('老周');
await sleep(450);
await d.eval(`document.querySelector('#themePicker [data-theme="field"]').click()`); await sleep(300);
await d.eval(`document.getElementById('confirmOwn').click()`); await sleep(150);
await d.eval(`document.getElementById('btnSeal').click()`);
await d.waitFor(`SAIG33.state().view === 'result' && SAIG33.state().hasResult`, 5000);
await sleep(400);
await shot(d, '04-result', '04-result.png', 500);
/* 信封阅读页：把同一封信的启封信封生成到临时文件，再用 file:// 打开截图 */
{
  const envHtml = await d.eval(`(function(){var c=CapsuleCore.makeCapsule({now:'此刻，我在县城的小店门口收摊，手上全是面粉。',memory:'我想记住闺女第一次踮着脚给我系围裙的那个早上。',question:'十年后的你，还能一口气爬上店后面的小山吗？',wish:'少抽点烟，多听她说话。',sign:'老周'},{createdAt:CapsuleCore.todayISO(),elapsedSec:128,theme:'field',openYears:10}); return CapsuleEnvelope.build(c);})()`);
  writeFileSync(resolve(ROOT, 'scripts/_tmp/shot-envelope.html'), envHtml, 'utf8');
  const pe = await launch({ width: 1200, height: 900, port: 9373 });
  await pe.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
  await pe.goto(pathToFileURL(resolve(ROOT, 'scripts/_tmp/shot-envelope.html')).href, 800);
  await pe.eval(`document.getElementById('btnOpen').click()`);
  await sleep(700);
  await pe.screenshot(resolve(ROOT, 'screenshots', '05-envelope.png'));
  await pe.close();
}
await d.eval(`document.querySelector('#nav [data-go="list"]').click()`);
await d.waitFor(`document.querySelectorAll('#capsuleList .cap-item').length > 0 && document.querySelector('#capsuleList .cap-name') && document.querySelector('#capsuleList .cap-name').textContent !== '正在解密…'`, 5000);
await shot(d, '06-list', '06-list.png', 500);

await d.goto(BASE + '?demo=samples', 1000);
await shot(d, '07-samples', '07-samples.png', 700);

/* 从 list 状态回到 guide（同一个文档，用导航点过去，保留本机记录） */
await d.eval(`document.querySelector('#nav [data-go="guide"]').click()`);
await sleep(500);
await shot(d, '08-guide', '08-guide.png', 500);

const derrs = await d.eval('window.__errs');
await d.close();

const m = await launch({ width: 390, height: 844, port: 9372 });
await m.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
await m.goto(BASE, 1100);
await shot(m, '09-mobile-home', '09-mobile-home.png', 900);
await m.goto(BASE + '?demo=chat&sample=acheng&step=3&elapsed=84', 1100);
await shot(m, '10-mobile-chat', '10-mobile-chat.png', 800);
await m.goto(BASE + '?demo=review&sample=xiaoman&elapsed=151', 1100);
await m.eval(`window.scrollTo(0, 300)`);
await shot(m, '11-mobile-review', '11-mobile-review.png', 700);
await m.goto(BASE + '?demo=capsule&sample=acheng', 1100);
await shot(m, '12-mobile-result', '12-mobile-result.png', 800);
const merrs = await m.eval('window.__errs');
await m.close();

writeFileSync(resolve(ROOT, 'scripts', 'shots-result.json'), JSON.stringify({ shots: info, desktopErrs: derrs, mobileErrs: merrs }, null, 2));
console.log('desktopErrs', JSON.stringify(derrs), 'mobileErrs', JSON.stringify(merrs));
