// DIY 面板与一键整包结果截图（真实 headless Edge via CDP）
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8765';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'screenshots');
mkdirSync(OUT, { recursive: true });

const CSV = '摊位号,摊主,第一句,第二句,第三句\nD01,阿星,我叫阿星，在星河创意市集摆一个手作香薰摊，摊名叫星野香薰。,卖雪松香薰38元一瓶、柑橘香薰32元一瓶；都是大豆蜡手工灌装；两瓶减5元。,每周六在星河创意市集A区2号摊，上午10点到下午6点，微信号 xingye_aroma。\nD02,阿月,我叫阿月，在星河创意市集摆一个鲜花摊，摊名叫月色花摊。,卖洋桔梗25元一束、尤加利18元一束；都是当天早市拿的。,每周日在中庭B区1号摊，上午9点到下午5点，微信号 yuese_flower。\n';

const HOOK = `(() => {
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) return;
    return click.apply(this, arguments);
  };
})();`;

const page = await launch({ width: 1440, height: 1000, port: 9354 });
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
try {
  await page.goto(BASE + '/?view=diy', 800);
  await page.eval(`(() => {
    const set = (id, v) => { const el = document.querySelector(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('#diyBrandName', '星河市集');
    set('#diyUnitName', '星河创意市集 · 主办');
    set('#diyLogoText', '星');
    set('#diyPrimaryColor', '#1f6f5c');
    set('#diyHeroTitle', '三句话，开一家星河小摊。');
    set('#diyCtaText', '上线我的店');
    set('#diyMaxProducts', '6');
    return true;
  })()`);
  await sleep(250);
  await page.eval(`(() => { const file = new File([${JSON.stringify(CSV)}], 'my-shops.csv', { type: 'text/csv' }); const dt = new DataTransfer(); dt.items.add(file); const inp = document.querySelector('#diyFile'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await page.waitFor(`document.querySelector('#view-shop.active') && document.querySelector('#shopTitle').textContent.includes('星野香薰')`, 8000);
  await page.eval(`document.querySelector('#nav button[data-view="diy"]').click()`);
  await page.waitFor(`document.querySelector('#view-diy.active')`);
  await sleep(300);
  await page.screenshot(join(OUT, '13-diy-panel.png'));
  console.log('shot 13-diy-panel.png');

  await page.eval(`document.querySelector('#btnDiyPack').scrollIntoView({ block: 'center' })`);
  await sleep(200);
  await page.eval(`document.querySelector('#btnDiyPack').click()`);
  await page.waitFor(`/已生成并开始下载/.test(document.querySelector('#diyPackMsg').textContent)`, 5000);
  await sleep(250);
  await page.screenshot(join(OUT, '14-diy-pack-result.png'));
  console.log('shot 14-diy-pack-result.png');

  await page.eval(`document.querySelector('#nav button[data-view="editor"]').click()`);
  await page.waitFor(`document.querySelector('#view-editor.active')`);
  await page.eval(`window.scrollTo(0, 0)`);
  await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }))`);
  await page.waitFor(`document.querySelector('#modalMask').classList.contains('show')`);
  await sleep(250);
  await page.screenshot(join(OUT, '15-shortcut-map.png'));
  console.log('shot 15-shortcut-map.png');
} finally {
  await page.close();
}
console.log('DIY SHOTS DONE');
