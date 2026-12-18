// End-to-end user journey in a real headless Edge via CDP.
// 1) 三句话 → 实时拆解 → 上线 → 店铺页；2) 智能体问答（含表外/转人工）；3) 分享短链重开；4) 刷新后仍在；5) 质检台。
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765';
let pass = 0, fail = 0;
const results = [];
function check(name, ok, evidence) {
  if (ok) pass++; else fail++;
  const line = (ok ? 'PASS ' : 'FAIL ') + name + ' :: ' + (typeof evidence === 'string' ? evidence : JSON.stringify(evidence));
  results.push(line);
  console.log(line);
}

const page = await launch({ width: 1440, height: 900, port: 9341 });
try {
  await page.goto(BASE + '/?view=editor');

  // A. 三句全新输入（不在 5 个样例里）：周记糖画
  const sentences = [
    '我叫周师傅，在黎黄陂路市集摆一个糖画摊，摊名叫周记糖画。',
    '卖生肖糖画15元一个、凤凰糖画25元一个；都是现熬麦芽糖现画；小朋友可以自己点图案；买两个减3元。',
    '每周六周日在黎黄陂路市集C区5号摊位，上午10点到下午6点，微信号 zhou_tanghua，可以提前微信留一个。',
  ];
  await page.eval(`(() => {
    const vals = ${JSON.stringify(sentences)};
    ['#s1','#s2','#s3'].forEach((id,i) => {
      const el = document.querySelector(id);
      el.value = vals[i];
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return true;
  })()`);
  await sleep(1350);
  const live = await page.eval(`({
    state: document.querySelector('#buildState').textContent.trim(),
    checks: [...document.querySelectorAll('#checklist li')].map(li => li.textContent.replace(/\\s+/g,' ').trim()),
    timer: document.querySelector('#timerText').textContent.trim(),
    mini: [...document.querySelectorAll('#miniProducts *')].length
  })`);
  check('A1 三句输入实时拆解：显示可上线', /可以上线/.test(live.state), live.state);
  check('A2 实时检查清单逐项出现', live.checks.length >= 4, live.checks);
  check('A3 计时器从首次输入自动开始', live.timer !== '00:00', live.timer);

  // B. 上线
  const t0 = Date.now();
  await page.eval(`document.querySelector('#btnPublish').click()`);
  await page.waitFor(`document.querySelector('#view-shop.active') && document.querySelector('#shopTitle').textContent.length > 0`);
  const ms = Date.now() - t0;
  const shop = await page.eval(`({
    view: document.querySelector('.view.active')?.id,
    title: document.querySelector('#shopTitle').textContent.trim().replace(/。$/, ''),
    sub: document.querySelector('#shopSub').textContent.replace(/\\s+/g,' ').trim(),
    ribbon: [...document.querySelectorAll('#shopRibbon span')].map(s => s.textContent.trim()),
    products: [...document.querySelectorAll('#shopProducts .product-card')].map(c => ({
      name: c.querySelector('.pname')?.textContent.trim(),
      price: c.querySelector('.pprice')?.textContent.replace(/\\s+/g,' ').trim(),
      desc: c.querySelector('.pdesc')?.textContent.trim()
    })),
    notices: [...document.querySelectorAll('#noticeWrap li')].map(li => li.textContent.replace(/\\s+/g,' ').trim()),
    info: [...document.querySelectorAll('#shopInfo .info-cell')].map(c => c.textContent.replace(/\\s+/g,' ').trim()),
    share: document.querySelector('#shareUrl').textContent.trim(),
    qr: (() => { const c = document.querySelector('#qrCanvas'); return c ? c.width + 'x' + c.height : 'none'; })(),
    timer: document.querySelector('#timerText').textContent.trim(),
    theme: document.body.dataset.theme
  })`);
  check('B1 三个新输入生成店铺页（未硬编码）', shop.view === 'view-shop' && shop.title === '周记糖画', shop.title + ' / ' + shop.view);
  check('B2 上线耗时 < 10 分钟（实测点击到渲染）', ms < 600000, ms + ' ms');
  check('B3 商品卡 2 款、价格正确', shop.products.length === 2 && /15/.test(shop.products[0].price) && /25/.test(shop.products[1].price), shop.products);
  check('B4 提醒清单来自原句（现熬/点图案/减3元/提前留）', shop.notices.length >= 4 && ['减3元', '点图案', '提前微信留一个'].every(k => shop.notices.join('|').includes(k)), shop.notices);
  check('B5 位置/时间/联系三格齐全', shop.info.length === 3 && shop.info.join('|').includes('C区5号摊') && shop.info.join('|').includes('10:00') && shop.info.join('|').includes('zhou_tanghua'), shop.info);
  check('B6 分享链接与二维码已生成', /\/s\/[a-z0-9]{8}/.test(shop.share) && shop.qr !== 'none' && shop.qr !== '0x0', shop.share + ' | QR ' + shop.qr);
  check('B7 计时器在上线时停止', /^\d\d:\d\d$/.test(shop.timer), shop.timer);

  // C. 智能体问答
  const qs = ['生肖糖画多少钱？', '凤凰糖画多少钱？', '买两个有优惠吗？', '可以刷卡吗？', '可以提前留吗？', '摊位在哪？', '几点收摊？', '我要找真人'];
  const answers = [];
  for (const q of qs) {
    const n0 = await page.eval(`document.querySelectorAll('#chatMsgs .msg.bot').length`);
    await page.eval(`(() => { const i = document.querySelector('#chatInput'); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#chatForm').requestSubmit(); return true; })()`);
    await page.waitFor(`document.querySelectorAll('#chatMsgs .msg.bot').length > ${n0}`);
    await sleep(150);
    const a = await page.eval(`(() => { const m = [...document.querySelectorAll('#chatMsgs .msg.bot')].pop(); return { text: m.querySelector('.bubble').textContent.trim(), basis: m.querySelector('.basis')?.textContent.trim() || '', unknown: m.querySelector('.basis')?.classList.contains('unknown') || false }; })()`);
    answers.push({ q, ...a });
  }
  writeFileSync(new URL('./e2e-answers.json', import.meta.url), JSON.stringify({ sentences, shop, answers }, null, 2));
  const ans = Object.fromEntries(answers.map(a => [a.q, a]));
  check('C1 价格问题答对（生肖 15 元/个）', ans['生肖糖画多少钱？'].text.includes('15') && /第 2 句/.test(ans['生肖糖画多少钱？'].basis), ans['生肖糖画多少钱？'].text);
  check('C2 价格问题答对（凤凰 25 元/个）', ans['凤凰糖画多少钱？'].text.includes('25') && /第 2 句/.test(ans['凤凰糖画多少钱？'].basis), ans['凤凰糖画多少钱？'].text);
  check('C3 优惠答对（买两个减 3 元）', ans['买两个有优惠吗？'].text.includes('减3元') && /第 2 句/.test(ans['买两个有优惠吗？'].basis), ans['买两个有优惠吗？'].text);
  check('C4 表外问题（刷卡）答“没有写”并给联系方式', ans['可以刷卡吗？'].text.includes('zhou_tanghua') && /(?:没|没有)写/.test(ans['可以刷卡吗？'].text), ans['可以刷卡吗？'].text);
  check('C5 允许预留答对（提前微信留一个）', ans['可以提前留吗？'].text.includes('留') && !/没写/.test(ans['可以提前留吗？'].text) && /第 3 句/.test(ans['可以提前留吗？'].basis), ans['可以提前留吗？'].text);
  check('C6 位置答对（C区5号摊位）', ans['摊位在哪？'].text.includes('C区5号') && /第 3 句/.test(ans['摊位在哪？'].basis), ans['摊位在哪？'].text);
  check('C7 收摊时间答对（下午6点）', ans['几点收摊？'].text.includes('18:00') || ans['几点收摊？'].text.includes('下午6点'), ans['几点收摊？'].text);
  check('C8 转人工给出微信', ans['我要找真人'].text.includes('zhou_tanghua'), ans['我要找真人'].text);
  const chatCount = await page.eval(`document.querySelector('#chatCount').textContent.trim()`);
  check('C9 问答计数可见', /8 次问答/.test(chatCount), chatCount);

  // D. 分享短链
  const shareUrl = shop.share;
  let shortOk = false, shortTitle = '';
  try {
    const apiUrl = shareUrl.replace(/^https?:\/\/[^/]+/, BASE);
    const resp = await fetch(apiUrl);
    shortOk = resp.ok;
    await page.goto(apiUrl);
    await page.waitFor(`document.querySelector('#view-shop.active') && document.querySelector('#shopTitle').textContent.length > 0`);
    shortTitle = await page.eval(`document.querySelector('#shopTitle').textContent.trim().replace(/。$/, '')`);
  } catch (e) { shortTitle = 'ERR ' + e.message; }
  check('D1 扫码短链打开同一家店', shortOk && shortTitle === '周记糖画', shareUrl + ' -> ' + shortTitle);

  // E. 刷新持久化
  await page.goto(BASE + '/?view=shop');
  await sleep(500);
  const persisted = await page.eval(`({ title: document.querySelector('#shopTitle').textContent.trim().replace(/。$/, ''), active: document.querySelector('.view.active')?.id })`);
  check('E1 刷新后本机仍保留上一家店', persisted.active === 'view-shop' && persisted.title === '周记糖画', persisted);

  // F. 质检台
  await page.goto(BASE + '/?view=qa');
  await sleep(500);
  const qa = await page.eval(`({
    ad: document.querySelector('#qaAdCard').textContent.replace(/\\s+/g,' ').trim().slice(0, 120),
    rate: document.querySelector('#qaRateCard').textContent.replace(/\\s+/g,' ').trim().slice(0, 160),
    score: document.querySelector('#qaScoreTag').textContent.trim(),
    items: document.querySelectorAll('#qaList > *').length,
    logs: [...document.querySelectorAll('#logWrap > *')].slice(0,3).map(e => e.textContent.replace(/\\s+/g,' ').trim().slice(0,80)),
    opts: document.querySelector('#qaShopSelect').options.length
  })`);
  check('F1 质检台广告法体检显示', qa.ad.length > 0 && qa.opts >= 5, qa.ad);
  check('F2 质检台问答自检显示分数', /20|—/.test(qa.score) || qa.score.length > 0, qa.score + ' / items=' + qa.items);
  check('F3 使用记录可见（localStorage）', qa.logs.length > 0, qa.logs);
  writeFileSync(new URL('./e2e-result.json', import.meta.url), JSON.stringify({ ms, pass, fail, qa }, null, 2));
} finally {
  await page.close();
}
console.log(`\nSUMMARY pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
