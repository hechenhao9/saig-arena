// 连点测试：填好样例后快速双击「生成店铺页并上线」，统计 POST /api/publish 次数与最终视图
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const BASE = process.argv[2] || 'http://127.0.0.1:8765';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = await launch({ width: 1440, height: 900, port: 9364 });
let result;
try {
  await page.goto(BASE + '/?fill=sample-xiaoman');
  await page.eval(`(() => {
    window.__posts = 0;
    const orig = window.fetch.bind(window);
    window.fetch = function (u, o) { if (String(u).includes('/api/publish')) window.__posts++; return orig(u, o); };
    return true;
  })()`);
  await page.eval(`(() => { const b = document.querySelector('#btnPublish'); b.click(); b.click(); return true; })()`);
  await sleep(1200);
  result = await page.eval(`({ posts: window.__posts, view: document.querySelector('.view.active')?.id, title: document.querySelector('#shopTitle').textContent.trim(), url: document.querySelector('#shareUrl').textContent.trim() })`);
  console.log('DOUBLECLICK', JSON.stringify(result));
  writeFileSync(join(ROOT, 'scripts', 'test-doubleclick-result.json'), JSON.stringify(result, null, 2));
} finally { await page.close(); }
process.exit(result && result.posts <= 1 && result.view === 'view-shop' ? 0 : 1);
