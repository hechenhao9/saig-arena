// Screenshots for SAIG #31 (Edge headless via CDP). Usage: node scripts/shots.mjs
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = join(ROOT, 'screenshots');
mkdirSync(SHOTS, { recursive: true });
const BASE = pathToFileURL(join(ROOT, 'index.html')).href;

const secJs = n => `(function(){var s=Array.prototype.filter.call(document.querySelectorAll('#reportBody .rep-sec'),function(e){return e.querySelector('.rs-num')&&e.querySelector('.rs-num').textContent.trim()==='${n}';})[0];if(!s)throw new Error('no sec ${n}');s.scrollIntoView({block:'start'});window.scrollBy(0,-84);})()`;

async function shot(page, url, file, js) {
  await page.goto(url, 700);
  if (js) { await page.eval(js); await sleep(400); }
  await page.screenshot(join(SHOTS, file));
  const dims = await page.eval("document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight + ' view=' + document.body.getAttribute('data-view')");
  console.log('shot', file, dims);
}

// desktop 1440x900
{
  const page = await launch({ width: 1440, height: 900, port: 9361 });
  try {
    await shot(page, BASE, '01-home.png');
    await shot(page, BASE + '?demo=chat&sample=huachen&step=0&elapsed=0', '02-chat-start.png');
    await shot(page, BASE + '?demo=chat&sample=huachen&step=6&elapsed=61', '03-chat-mid.png');
    await shot(page, BASE + '?demo=report&sample=huachen', '04-report-huachen-top.png');
    await shot(page, BASE + '?demo=report&sample=huachen', '05-report-agents.png', secJs('02'));
    await shot(page, BASE + '?demo=report&sample=huachen', '06-report-price.png', secJs('03'));
    await shot(page, BASE + '?demo=report&sample=qinghe', '07-report-qinghe-top.png');
    await shot(page, BASE + '?demo=samples', '08-samples.png');
    await shot(page, BASE + '?demo=price', '09-price.png');
    await shot(page, BASE + '?demo=guide', '10-guide.png');
  } finally { await page.close(); }
}

// mobile 390x844
{
  const page = await launch({ width: 390, height: 844, port: 9362 });
  try {
    await shot(page, BASE + '?demo=chat&sample=qian&step=4&elapsed=47', '11-mobile-chat.png');
    await shot(page, BASE + '?demo=report&sample=qian', '12-mobile-report.png');
  } finally { await page.close(); }
}
