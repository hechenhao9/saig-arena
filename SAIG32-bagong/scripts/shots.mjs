// 生成 SAIG32 关键截图（无头 Edge，1440×900 + 390×844）
import { launch, sleep } from './cdp.mjs';
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, statSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const out = resolve(root, 'screenshots');
mkdirSync(out, { recursive: true });
const base = pathToFileURL(resolve(root, 'index.html')).href;

const shots = [
  ['01-home-desktop.png', base, 900],
  ['02-history-zh.png', base + '?demo=1', 1600],
  ['03-checkin-en.png', base + '?demo=2', 1600],
  ['04-frontdesk-handoff.png', base + '?demo=3', 2600],
  ['05-desk-console.png', base + '?demo=6', 1000],
  ['06-qa-library.png', base + '?demo=4', 1000],
  ['07-sources.png', base + '?demo=5', 1000],
];

const page = await launch({ width: 1440, height: 900, port: 9352 });
const report = [];
try {
  for (const [name, url, wait] of shots) {
    await page.goto(url, wait);
    await page.eval(`(() => { const panel = document.querySelector('.panel:not([hidden])'); const el = /panel-chat/.test(panel.id) ? (document.querySelector('#panel-chat .thread') || panel) : panel; if (location.search.indexOf('demo=') >= 0) { const y = el.getBoundingClientRect().top + window.scrollY - 84; window.scrollTo(0, Math.max(0, y)); } else window.scrollTo(0, 0); return true; })()`);
    await sleep(250);
    const path = resolve(out, name);
    await page.screenshot(path);
    report.push([name, statSync(path).size]);
  }

  // 08 DIY 配置
  await page.goto(base, 700);
  await page.click('#tab-diy');
  await sleep(350);
  await page.eval(`(() => { const el = document.querySelector('#panel-diy'); window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 84)); return true; })()`);
  let path = resolve(out, '08-diy-config.png');
  await page.screenshot(path);
  report.push(['08-diy-config.png', statSync(path).size]);

  // 09 手机端英文入住问答
  await page.resize(390, 844);
  await page.goto(base + '?demo=2', 1700);
  await page.eval(`(() => { const el = document.querySelector('.thread'); if (el) window.scrollTo(0, Math.max(0, (el.getBoundingClientRect().top + window.scrollY) - 76)); return true; })()`);
  await sleep(250);
  path = resolve(out, '09-mobile-checkin-en.png');
  await page.screenshot(path);
  report.push(['09-mobile-checkin-en.png', statSync(path).size]);

  for (const [n, s] of report) console.log(n.padEnd(28), String(s).padStart(8), 'bytes');
  console.log('SHOTS DONE', report.length);
} finally {
  await page.close();
}
