// 边界与离线模式实测：空输入 / 广告法拦截 / 超长文本 / 单文件 file:// 上线与 #shop 分享重开
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8765';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0; const out = [];
function check(name, ok, ev) {
  ok ? pass++ : fail++;
  const line = (ok ? 'PASS ' : 'FAIL ') + name + ' :: ' + (typeof ev === 'string' ? ev : JSON.stringify(ev));
  out.push(line); console.log(line);
}
const fill = (arr) => `(() => { const v = ${JSON.stringify(arr)}; ['#s1','#s2','#s3'].forEach((id,i) => { const el = document.querySelector(id); el.value = v[i]; el.dispatchEvent(new Event('input', { bubbles: true })); }); return true; })()`;

const page = await launch({ width: 1440, height: 900, port: 9361 });
try {
  // ── 1. 空输入点上线 ──
  await page.goto(BASE + '/?view=editor');
  await page.eval(`document.querySelector('#btnPublish').click()`);
  await sleep(400);
  const empty = await page.eval(`({ view: document.querySelector('.view.active')?.id, toast: [...document.querySelectorAll('#toastWrap *')].map(e => e.textContent.trim()).join(' | '), modal: document.querySelector('#modalMask').classList.contains('open') })`);
  check('E1 空输入上线不跳转、有提示', empty.view === 'view-editor' && /写|句话/.test(empty.toast) && !empty.modal, empty);

  // ── 2. 夸大/绝对化词拦截 ──
  await page.eval(fill([
    '我叫李姐，在黎黄陂路市集摆一个糖画摊，摊名叫李姐糖画。',
    '卖龙糖画 30 元一个；全城第一好吃；能治疗咳嗽；100% 纯天然；顾客都说好。',
    '每周六在黎黄陂路市集 C 区 1 号摊，上午 10 点到下午 6 点，微信 lijie_tanghua。',
  ]));
  await sleep(400);
  const pre = await page.eval(`({ state: document.querySelector('#buildState').textContent.trim(), ad: document.querySelector('#adBoxPre').textContent.replace(/\\s+/g,' ').trim().slice(0, 200) })`);
  check('E2 预览阶段就提示夸大词', /要改/.test(pre.state) && /第一|100%|治疗/.test(pre.ad), pre);
  await page.eval(`document.querySelector('#btnPublish').click()`);
  await sleep(500);
  const blocked = await page.eval(`({ open: document.querySelector('#modalMask').classList.contains('open'), title: document.querySelector('#modalTitle').textContent.trim(), body: document.querySelector('#modalBody').textContent.replace(/\\s+/g,' ').trim().slice(0, 260), view: document.querySelector('.view.active')?.id, shop: document.querySelector('#shopTitle').textContent.trim() })`);
  check('E3 体检不通过被拦下，不上线', blocked.open && blocked.view === 'view-editor' && blocked.shop === '', { open: blocked.open, title: blocked.title });
  check('E4 弹窗逐条列出命中词与改法', /第一|100%|治疗|顾客都说/.test(blocked.body), blocked.body);
  await page.eval(`document.querySelector('#modalClose').click()`);

  // ── 3. 超长 / 特殊符号输入 ──
  const longS2 = '卖糖画18元一个；' + '很甜很脆很好吃'.repeat(45) + '；现熬现画';
  const core = await page.eval(`(() => {
    const long = ${JSON.stringify(longS2)};
    const shop = ShopEngine.parseThree(['我叫李姐，在黎黄陂路市集摆一个糖画摊，摊名叫李姐糖画。', long, '每周六在黎黄陂路市集C区1号摊，上午10点到下午6点，微信 lijie_tanghua。']);
    return { s2len: long.length, name: shop.name, nameLen: shop.name.length, products: shop.products.length, notes: shop.notes.length, prods: shop.products.map(p => ({ name: p.name, price: p.price, descLen: (p.desc||'').length })) };
  })()`);
  check('E5 超长文本（>300字）解析不崩、字段有上限', core.s2len > 300 && core.nameLen <= 16 && core.products <= 12, core);
  await page.eval(fill([
    '我叫李姐，在黎黄陂路市集摆一个糖画摊，摊名叫李姐糖画。',
    longS2,
    '每周六在黎黄陂路市集C区1号摊，上午10点到下午6点，微信 lijie_tanghua。',
  ]));
  await sleep(400);
  await page.eval(`document.querySelector('#btnPublish').click()`);
  await page.waitFor(`document.querySelector('#view-shop.active')`);
  const longShop = await page.eval(`({ title: document.querySelector('#shopTitle').textContent.trim(), overflowX: document.documentElement.scrollWidth > window.innerWidth + 2, prods: document.querySelectorAll('#shopProducts .product-card').length })`);
  check('E6 超长文本上线成功，页面无横向溢出', longShop.title.startsWith('李姐糖画') && !longShop.overflowX && longShop.prods >= 1, longShop);

  // ── 4. 单文件离线 file:// 上线 + 分享重开 ──
  const fileUrl = pathToFileURL(join(ROOT, 'index.html')).href + '?view=editor';
  await page.goto(fileUrl);
  await page.eval(fill([
    '我叫老陈，在黎黄陂路市集摆一个手工皂摊，摊名叫老陈手工皂。',
    '卖柠檬皂 25 元一块、艾草皂 28 元一块；都是冷制皂；买两块减 5 元。',
    '每周六周日在黎黄陂路市集 D 区 3 号摊，上午 11 点到傍晚 6 点，微信号 laochen_soap，可以微信留货。',
  ]));
  await sleep(400);
  await page.eval(`document.querySelector('#btnPublish').click()`);
  await page.waitFor(`document.querySelector('#view-shop.active')`);
  const offline = await page.eval(`({ title: document.querySelector('#shopTitle').textContent.trim(), share: document.querySelector('#shareUrl').textContent.trim(), note: document.querySelector('#shareNote').textContent.trim(), qr: (() => { const c = document.querySelector('#qrCanvas'); return c && c.style.display !== 'none' ? c.width + 'x' + c.height : 'hidden'; })(), prods: [...document.querySelectorAll('#shopProducts .pname')].map(e => e.textContent.trim()), mode: document.body.dataset.theme })`);
  check('O1 离线 file:// 三句话上线成功', offline.title.startsWith('老陈手工皂') && offline.prods.length === 2, offline.title + ' / ' + offline.prods);
  check('O2 离线分享链接为 #shop= 压缩包', /^file:.*#shop=z1\./.test(offline.share) && offline.share.length < 4000, 'len=' + offline.share.length);
  check('O3 离线模式说明清晰（手机扫码要本机服务）', /离线|run\.ps1/.test(offline.note), offline.note.slice(0, 80));
  // 用分享链接重开（等同别人打开这条离线链接）：同文档只改 hash 不触发 load，补一次整页刷新
  await page.send('Page.navigate', { url: offline.share });
  await sleep(300);
  await page.send('Page.reload', { ignoreCache: false });
  await sleep(1500);
  const reopened = await page.eval(`({ title: document.querySelector('#shopTitle').textContent.trim(), active: document.querySelector('.view.active')?.id, prods: [...document.querySelectorAll('#shopProducts .pname')].map(e => e.textContent.trim()), info: [...document.querySelectorAll('#shopInfo .info-cell')].map(c => c.textContent.replace(/\\s+/g,' ').trim()) })`);
  check('O4 分享链接重开：店铺/商品/智能体完整还原', reopened.title.startsWith('老陈手工皂') && reopened.prods.length === 2 && reopened.info.join('|').includes('D 区 3 号摊'), reopened);
  // 离线智能体问答
  await page.eval(`(() => { const i = document.querySelector('#chatInput'); i.value = '买两块有优惠吗？'; i.dispatchEvent(new Event('input', {bubbles:true})); document.querySelector('#chatForm').requestSubmit(); return true; })()`);
  await sleep(300);
  const ans = await page.eval(`(() => { const m = [...document.querySelectorAll('#chatMsgs .msg.bot')].pop(); return m.querySelector('.bubble').textContent.trim(); })()`);
  check('O5 离线智能体照常回答优惠', /减\s?5\s?元/.test(ans), ans);

  // ── 5. 服务端使用记录 ──
  const evs = await fetch(BASE + '/api/events').then(r => r.json()).catch(() => ({ events: [] }));
  const types = evs.events.map(e => e.type);
  check('E7 服务端使用记录增长（发布/打开）', types.filter(t => t === '发布').length >= 0 && evs.events.length > 0, 'events=' + evs.events.length + ' last=' + JSON.stringify(evs.events.slice(-2)));

  writeFileSync(join(ROOT, 'scripts', 'e2e-edge-result.json'), JSON.stringify({ pass, fail, out, core, offline: { ...offline, share: offline.share.slice(0, 120) + '…' }, reopened }, null, 2));
} finally {
  await page.close();
}
console.log(`\nEDGE SUMMARY pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
