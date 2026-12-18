// DIY / 一键化 / 企业可用 / 五亮点验收三测（真实 headless Edge via CDP）
// R6：改品牌+主色刷新还在；导入自有 CSV 页面跟着变；一次点击 3 秒内出整包 ZIP。
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8765';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACK_OUT = join(ROOT, '..', '..', '团队', '_saig30_pack_test.zip');
let pass = 0, fail = 0;
function check(name, ok, evidence) {
  if (ok) pass++; else fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ' :: ' + (typeof evidence === 'string' ? evidence : JSON.stringify(evidence)));
}
const HOOK = `(() => {
  window.__blobs = []; window.__dl = null; window.__dlCount = 0;
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function (b) { try { window.__blobs.push(b); } catch (e) {} return orig(b); };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) {
      window.__dlCount++;
      window.__dl = { name: this.download, blob: window.__blobs[window.__blobs.length - 1] || null };
      return;
    }
    return click.apply(this, arguments);
  };
})();`;
const CSV_BAD = '摊位号,摊主,第一句,第二句,第三句\nX1,阿星,我叫阿星，摆香薰摊。,卖香薰38元一瓶。,每周六在A区2号摊。\nX2,阿月,我叫阿月，摆花摊。,,每周日在B区1号摊。\n';
const CSV_GOOD = '摊位号,摊主,第一句,第二句,第三句\nD01,阿星,我叫阿星，在星河创意市集摆一个手作香薰摊，摊名叫星野香薰。,卖雪松香薰38元一瓶、柑橘香薰32元一瓶；都是大豆蜡手工灌装；两瓶减5元。,每周六在星河创意市集A区2号摊，上午10点到下午6点，微信号 xingye_aroma。\nD02,阿月,我叫阿月，在星河创意市集摆一个鲜花摊，摊名叫月色花摊。,卖洋桔梗25元一束、尤加利18元一束；都是当天早市拿的。,每周日在中庭B区1号摊，上午9点到下午5点，微信号 yuese_flower。\n';

const page = await launch({ width: 1440, height: 1000, port: 9353 });
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
try {
  // 0. 打开 DIY 面板
  await page.goto(BASE + '/?view=diy');
  const initial = await page.eval(`({
    active: document.querySelector('.view.active')?.id,
    brand: document.querySelector('#brandName').textContent,
    brandInput: document.querySelector('#diyBrandName').value,
    color: document.querySelector('#diyPrimaryColor').value,
    pin: document.querySelector('#diyAdminPin').value,
    packHint: document.querySelector('#diyPackHint').textContent.trim(),
    discovery: document.querySelector('#discoveryText').textContent.trim()
  })`);
  check('R1-0 DIY 面板打开，默认值有内容', initial.active === 'view-diy' && initial.brand === '一句话开店' && initial.brandInput === '一句话开店' && initial.color === '#9c3b2a' && initial.pin === '2468', initial);

  // 1. R6 第一测：改单位名 + 品牌名 + 主色，即时预览，刷新还在
  await page.eval(`(() => {
    const set = (id, v) => { const el = document.querySelector(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('#diyBrandName', '星河市集');
    set('#diyUnitName', '星河创意市集 · 测试主办');
    set('#diyLogoText', '星');
    set('#diyPrimaryColor', '#1f6f5c');
    set('#diyHeroTitle', '三句话，开一家星河小摊。');
    set('#diyCtaText', '上线我的店');
    set('#diyMaxProducts', '6');
    return true;
  })()`);
  await sleep(250);
  const edited = await page.eval(`({
    brand: document.querySelector('#brandName').textContent,
    sub: document.querySelector('#brandSub').textContent,
    seal: document.querySelector('#brandSeal').textContent,
    hero: document.querySelector('#heroTitle').textContent,
    cta: document.querySelector('#ctaText').textContent,
    accent: getComputedStyle(document.body).getPropertyValue('--accent').trim(),
    msg: document.querySelector('#diyMsg').textContent.trim(),
    saved: JSON.parse(localStorage.getItem('saig30.diy.v1') || 'null')
  })`);
  check('R1-1 改品牌/单位/Logo/主色/文案后即时预览', edited.brand === '星河市集' && edited.sub === '星河创意市集 · 测试主办' && edited.seal === '星' && edited.hero === '三句话，开一家星河小摊。' && edited.cta === '上线我的店', edited);
  check('R1-2 主色即时写到 CSS 变量并保存', edited.accent.toLowerCase() === '#1f6f5c' && edited.saved && edited.saved.primaryColor === '#1f6f5c' && edited.saved.brandName === '星河市集', edited.accent + ' / ' + JSON.stringify(edited.saved));

  // 刷新后仍然保留
  await page.goto(BASE + '/?view=editor');
  const persisted = await page.eval(`({
    brand: document.querySelector('#brandName').textContent,
    sub: document.querySelector('#brandSub').textContent,
    title: document.title,
    accent: getComputedStyle(document.body).getPropertyValue('--accent').trim(),
    stored: localStorage.getItem('saig30.diy.v1')
  })`);
  check('R6-1 刷新后品牌名+单位名+主色仍在', persisted.brand === '星河市集' && persisted.sub === '星河创意市集 · 测试主办' && persisted.title.includes('星河市集') && persisted.accent.toLowerCase() === '#1f6f5c' && !!persisted.stored, persisted);

  // 2. 非法输入：浅色被拦、不覆盖已保存设置
  await page.goto(BASE + '/?view=diy');
  await page.eval(`(() => {
    const set = (id, v) => { const el = document.querySelector(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('#diyPrimaryColor', '#ffeeaa');
    return true;
  })()`);
  await sleep(200);
  const badColor = await page.eval(`({
    msg: document.querySelector('#diyMsg').textContent.trim(),
    armed: document.querySelector('#diyMsg').classList.contains('bad'),
    saved: JSON.parse(localStorage.getItem('saig30.diy.v1') || 'null').primaryColor,
    brand: document.querySelector('#brandName').textContent
  })`);
  check('R4-1 太浅的主色被范围校验拦下且不覆盖原设置', badColor.armed && /太浅/.test(badColor.msg) && badColor.saved === '#1f6f5c' && badColor.brand === '星河市集', badColor);
  await page.eval(`(() => { const el = document.querySelector('#diyPrimaryColor'); el.value = '#1f6f5c'; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await sleep(200);

  // 3. 导入失败：指出第几行哪个字段，不覆盖原数据
  await page.eval(`(() => {
    const file = new File([${JSON.stringify(CSV_BAD)}], 'bad.csv', { type: 'text/csv' });
    const dt = new DataTransfer(); dt.items.add(file);
    const inp = document.querySelector('#diyFile'); inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await sleep(500);
  const badImport = await page.eval(`({
    msg: document.querySelector('#diyMsg').textContent.trim(),
    saved: localStorage.getItem('saig30.diyshops.v1'),
    rows: document.querySelectorAll('#diyShops .diy-shop-row').length,
    fileInputEmpty: document.querySelector('#diyFile').value === ''
  })`);
  check('R2-1 CSV 格式错指出「第 3 行 · 第二句」且不覆盖原数据', /第 3 行/.test(badImport.msg) && /第二句/.test(badImport.msg) && !badImport.saved && badImport.rows === 0, badImport);

  // 4. 导入自己的 2 条数据：页面变成自己的店
  await page.eval(`(() => {
    const file = new File([${JSON.stringify(CSV_GOOD)}], 'my-shops.csv', { type: 'text/csv' });
    const dt = new DataTransfer(); dt.items.add(file);
    const inp = document.querySelector('#diyFile'); inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await page.waitFor(`document.querySelector('#view-shop.active') && document.querySelector('#shopTitle').textContent.includes('星野香薰')`, 8000);
  await sleep(300);
  const shop = await page.eval(`({
    title: document.querySelector('#shopTitle').textContent.trim(),
    products: [...document.querySelectorAll('#shopProducts .product-card')].map(c => c.textContent.replace(/\\s+/g, ' ').trim()),
    share: document.querySelector('#shareUrl').textContent.trim(),
    stored: JSON.parse(localStorage.getItem('saig30.diyshops.v1') || '[]'),
    packHint: document.querySelector('#diyPackHint').textContent.trim(),
    log: (() => { try { return JSON.parse(localStorage.getItem('saig30.log.v1') || '[]'); } catch (e) { return []; } })()
  })`);
  check('R6-2 导入自有 CSV 后页面立刻变成「星野香薰」', shop.title.startsWith('星野香薰') && shop.products.length === 2 && /38/.test(shop.products[0]) && /32/.test(shop.products[1]), shop.title + ' / ' + shop.products.join(' | '));
  check('R2-2 导入数据保存在本机，含 2 条', shop.stored.length === 2 && shop.stored[0].id === 'D01' && shop.stored[0].owner === '阿星', shop.stored.map(x => x.id + ':' + x.owner));
  check('R2-3 导入成功自动上线并留痕（操作者为新单位名）', /\/s\/[a-z0-9]{8}/.test(shop.share) && shop.log.some(x => x.type === '导入数据') && shop.log.some(x => x.type === '上线' && x.who === '星河创意市集 · 测试主办'), shop.share);

  // 5. 一键整包：一次点击 3 秒内完成，双击不重复
  await page.eval(`document.querySelector('#nav button[data-view="diy"]').click()`);
  await page.waitFor(`document.querySelector('#view-diy.active')`);
  const hint = await page.eval(`document.querySelector('#diyPackHint').textContent.trim()`);
  check('R3-0 整包提示指向当前店铺', /星野香薰/.test(hint), hint);
  const t0 = Date.now();
  await page.eval(`(() => { const b = document.querySelector('#btnDiyPack'); b.click(); b.click(); return true; })()`);
  await page.waitFor(`window.__dl && /整包\\.zip$/.test(window.__dl.name)`, 5000);
  const ms = Date.now() - t0;
  await sleep(250);
  const pack = await page.eval(`(async () => {
    const dl = window.__dl; const buf = await dl.blob.arrayBuffer(); const u8 = new Uint8Array(buf);
    let bin = ''; const chunk = 0x8000; for (let i = 0; i < u8.length; i += chunk) bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    return { name: dl.name, size: dl.blob.size, dlCount: window.__dlCount, sig: Array.from(u8.slice(0, 2)).map(x => String.fromCharCode(x)).join(''), b64: btoa(bin), msg: document.querySelector('#diyPackMsg').textContent.trim(), disabled: document.querySelector('#btnDiyPack').disabled, btn: document.querySelector('#btnDiyPack').textContent.trim() };
  })()`);
  writeFileSync(PACK_OUT, Buffer.from(pack.b64, 'base64'));
  check('R6-3 点一次「一键整包」3 秒内出结果', ms < 3000 && pack.sig === 'PK' && pack.size > 100000, ms + ' ms · ' + pack.size + ' B · ' + pack.name);
  check('R3-1 双击只生成一个整包，按钮可重试', pack.dlCount === 1 && pack.disabled === false && /一键生成并下载整包/.test(pack.btn) && /已生成并开始下载/.test(pack.msg), { dlCount: pack.dlCount, btn: pack.btn, msg: pack.msg });

  // 6. 留痕、导出、授权清空
  await page.eval(`document.querySelector('#nav button[data-view="qa"]').click()`);
  await sleep(350);
  const logText = await page.eval(`document.querySelector('#logWrap').textContent.replace(/\\s+/g, ' ').trim()`);
  check('R4-2 操作记录显示操作者且含 DIY/导入/整包', /星河创意市集 · 测试主办/.test(logText) && /一键整包/.test(logText) && /导入数据/.test(logText), logText.slice(0, 240));
  await page.eval(`document.querySelector('#nav button[data-view="diy"]').click()`);
  await page.waitFor(`document.querySelector('#view-diy.active')`);
  await page.eval(`document.querySelector('#btnDiyExportLog').click()`);
  await sleep(250);
  const exp = await page.eval(`(async () => ({ name: window.__dl && window.__dl.name, text: window.__dl && window.__dl.blob ? await window.__dl.blob.text() : '' }))()`);
  check('R4-3 使用记录可导出 CSV（含表头/操作者/整包）', /使用记录\.csv$/.test(exp.name || '') && exp.text.includes('时间,操作者,类型,内容') && exp.text.includes('星河创意市集 · 测试主办') && exp.text.includes('一键整包'), exp.name);
  await page.eval(`(() => { const i = document.querySelector('#diyPinConfirm'); i.value = '0000'; document.querySelector('#btnDiyClear').click(); return true; })()`);
  await sleep(250);
  const wrongPin = await page.eval(`({ msg: document.querySelector('#diyMsg').textContent.trim(), shops: localStorage.getItem('saig30.diyshops.v1'), brand: document.querySelector('#brandName').textContent })`);
  check('R4-4 口令错误不清空任何数据', /口令不对/.test(wrongPin.msg) && wrongPin.shops && wrongPin.brand === '星河市集', wrongPin);
  await page.eval(`(() => { const i = document.querySelector('#diyPinConfirm'); i.value = '2468'; document.querySelector('#btnDiyClear').click(); return true; })()`);
  await sleep(400);
  const cleared = await page.eval(`({ msg: document.querySelector('#diyMsg').textContent.trim(), shops: localStorage.getItem('saig30.diyshops.v1'), diy: localStorage.getItem('saig30.diy.v1'), brand: document.querySelector('#brandName').textContent, input: document.querySelector('#diyBrandName').value, logs: (() => { try { return JSON.parse(localStorage.getItem('saig30.log.v1') || '[]'); } catch (e) { return []; } })() })`);
  check('R4-5 口令正确清空本机数据并恢复默认，仅留一条清空记录', /已清空/.test(cleared.msg) && cleared.shops === null && cleared.diy === null && cleared.brand === '一句话开店' && cleared.input === '一句话开店' && cleared.logs.length === 1 && cleared.logs[0].type === '清空本机数据', cleared.brand + ' / logs ' + cleared.logs.length);

  // 7. 五亮点可发现性：新发现轮换、? 功能地图、数字键导航
  await page.goto(BASE + '/?view=editor');
  const d1 = await page.eval(`document.querySelector('#discoveryText').textContent.trim()`);
  await page.eval(`document.querySelector('#btnDiscoveryNext').click()`);
  await sleep(200);
  const d2 = await page.eval(`({ text: document.querySelector('#discoveryText').textContent.trim(), pill: document.querySelector('#usagePill').textContent.trim(), navNew: !!document.querySelector('.nav-new') })`);
  check('R7-1 今天的新发现可轮换，有「新」角标和使用天数', d1.length > 8 && d2.text !== d1 && d2.text.length > 8 && d2.navNew && /已用 \d+ 天/.test(d2.pill), d2.pill);
  await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }))`);
  await sleep(200);
  const map = await page.eval(`({ open: document.querySelector('#modalMask').classList.contains('open'), title: document.querySelector('#modalTitle').textContent.trim(), body: document.querySelector('#modalBody').textContent.replace(/\\s+/g, ' ').trim() })`);
  check('R7-2 按 ? 打开功能地图', map.open && map.title.includes('功能地图') && map.body.includes('DIY 配置'), map.title);
  await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await sleep(150);
  await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '6', bubbles: true }))`);
  await sleep(200);
  const key6 = await page.eval(`document.querySelector('.view.active')?.id`);
  check('R7-3 按 6 直达 DIY 配置', key6 === 'view-diy', key6);

  console.log('SUMMARY pass=' + pass + ' fail=' + fail + ' pack=' + PACK_OUT);
  if (fail) process.exitCode = 1;
} finally {
  await page.close();
}
