/* SAIG33 · 小印占卜层端到端验收（真实 Edge headless，桌面 1440 + 手机 390） */
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = resolve(ROOT, 'screenshots');
const BASE = 'http://127.0.0.1:8766/';
const results = []; let pass = 0, fail = 0;
function ck(name, cond, detail) {
  if (cond) { pass++; results.push({ name, ok: true }); console.log('PASS', name, detail === undefined ? '' : ':: ' + String(detail).slice(0, 220)); }
  else { fail++; results.push({ name, ok: false, detail: detail === undefined ? '' : String(detail).slice(0, 500) }); console.log('FAIL', name, '::', detail); }
}
const ERRCATCH = `window.__errs=[];addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));addEventListener('unhandledrejection',e=>window.__errs.push('rej '+String(e.reason)));const _ce=console.error;console.error=function(){window.__errs.push('console '+Array.from(arguments).join(' '));_ce.apply(console,arguments)};`;
const OVERFLOW = `(function(){var d=document.documentElement;return {sw:d.scrollWidth,cw:d.clientWidth,iw:innerWidth};})()`;

async function clickSeed(page, i) {
  await page.eval(`(function(){var b=document.querySelectorAll('#oracleSeedsList .seed-chip')[${i}]; if(b) b.click();})()`);
  await sleep(160);
  return page.eval(`document.getElementById('chatInput').value`);
}
async function submit(page) {
  await page.eval(`document.getElementById('chatNext').click()`);
  await sleep(320);
}
async function typeAnswer(page, text) {
  await page.eval(`(function(){var inp=document.getElementById('chatInput'); inp.value=${JSON.stringify(text)}; inp.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('chatNext').click();})()`);
  await sleep(320);
}

/* ============================ A: 桌面首页 今日签 ============================ */
const p = await launch({ width: 1440, height: 900, port: 9381 });
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
await p.goto(BASE, 900);
const d0 = await p.eval(`(function(){var e=document.getElementById('oracleDaily'); var r=e.getBoundingClientRect(); return {visible:!e.hidden && r.height>20, text:document.getElementById('oracleDailyText').textContent, btn:document.getElementById('oracleDailyDraw').textContent, poemHidden:document.getElementById('oracleDailyPoem').hidden};})()`);
ck('A1 首页有今日时空签', d0.visible && /小印/.test(d0.text) && /今天/.test(d0.btn), JSON.stringify(d0));
await p.eval(`document.getElementById('oracleDailyDraw').click()`); await sleep(250);
const d1 = await p.eval(`(function(){return {poem:document.getElementById('oracleDailyPoem').textContent, hidden:document.getElementById('oracleDailyPoem').hidden, ls:localStorage.getItem('saig33.oracle.daily'), log:SAIG33.state().logs};})()`);
ck('A2 点开今日签：出签诗 + 记下今天', d1.hidden === false && d1.poem.length > 12 && /^\d{4}-\d{2}-\d{2}$/.test(d1.ls || ''), JSON.stringify(d1));
await p.screenshot(resolve(SHOTS, '23-home-daily.png'));

/* ============================ B: 写信页 小印 / 灵力 / 签语 ============================ */
await p.eval(`document.getElementById('btnStart').click()`); await sleep(320);
const b0 = await p.eval(`(function(){var line=document.getElementById('oracleLine'); var say=document.getElementById('oracleSay'); return {view:SAIG33.state().view, lineVisible:!!line && !line.hidden && line.getBoundingClientRect().height>30, say:say.textContent, mood:line.getAttribute('data-mood'), chips:document.querySelectorAll('#oracleSeedsList .seed-chip').length, chip0:document.querySelector('#oracleSeedsList .seed-chip span').textContent, mana:document.getElementById('oracleManaTxt').textContent, ava:document.getElementById('oracleAva').querySelectorAll('svg').length, exHidden:document.getElementById('chatExBox').hidden};})()`);
ck('B1 写信页出现小印占卜师', b0.view === 'view-chat' && b0.lineVisible && b0.say.length > 5 && b0.ava === 1, JSON.stringify({ say: b0.say, mood: b0.mood }));
ck('B2 四句签语种子可点 + 示例已让位', b0.chips === 4 && b0.chip0.length > 6 && b0.exHidden === true, b0.chip0);
ck('B3 灵力从 0% 起', b0.mana === '0%', b0.mana);
await p.screenshot(resolve(SHOTS, '24-chat-oracle.png'));

/* ============================ C: 用签语聊完五句 ============================ */
const intro1 = b0.say;
const s1 = await clickSeed(p, 0);
const chipUsed = await p.eval(`document.querySelectorAll('#oracleSeedsList .seed-chip.used').length`);
ck('C1 点签语→填入输入框且标已用', s1.includes('想完成的事') && chipUsed === 1, s1);
const s1b = await clickSeed(p, 3);
ck('C2 换点另一条→覆盖为新句', s1b.includes('宇宙') && s1b !== s1, s1b);
const s1c = await clickSeed(p, 0);
ck('C3 再点回来仍可用', s1c === s1, s1c);
await submit(p);
const r1 = await p.eval(`(function(){return {say:document.getElementById('oracleSay').textContent, line:document.getElementById('oracleSay').dataset.line, mood:document.getElementById('oracleLine').getAttribute('data-mood'), mana:document.getElementById('oracleManaTxt').textContent, fill:document.getElementById('oracleManaFill').style.width, step:SAIG33.state().step};})()`);
ck('C4 答完第一句：小印接话（不是开场白）', r1.step === 1 && r1.line !== intro1 && r1.line.length > 5, r1.line);
ck('C5 灵力 +25%', r1.mana === '25%' && r1.fill === '25%', r1.mana + ' ' + r1.fill);
await sleep(2500);
const intro2 = await p.eval(`document.getElementById('oracleSay').textContent`);
ck('C6 接话后回到第二题开场白', intro2 !== r1.line && intro2.length > 4, intro2);
await p.screenshot(resolve(SHOTS, '25-chat-reaction.png'));

const seedsLog = [s1];
const stepSeeds = await p.eval(`(function(){var out=[]; document.querySelectorAll('#oracleSeedsList .seed-chip').forEach(function(b){out.push(b.querySelector('span').textContent);}); return out;})()`);
ck('C7 第二题换了一批签语', seedsLog[0] !== stepSeeds[0] && stepSeeds.length === 4, stepSeeds[0]);
await clickSeed(p, 0); await submit(p);
await clickSeed(p, 0); await submit(p);
const r3 = await p.eval(`(function(){return {mana:document.getElementById('oracleManaTxt').textContent, say:document.getElementById('oracleSay').textContent, step:SAIG33.state().step};})()`);
ck('C8 答到第三句：灵力 75%', r3.mana === '75%' && r3.step === 3, r3.mana);
await clickSeed(p, 0); await submit(p);
const step5 = await p.eval(`(function(){return {mana:document.getElementById('oracleManaTxt').textContent, seeds:Array.prototype.map.call(document.querySelectorAll('#oracleSeedsList .seed-chip span'),function(s){return s.textContent;}), q:document.getElementById('chatQuestion').textContent};})()`);
ck('C9 第五句（落款）→ 灵力 100% + 落款种子', step5.mana === '100%' && step5.seeds.length === 4 && /落款/.test(step5.q), step5.mana + ' ' + step5.seeds.join('/'));
await p.screenshot(resolve(SHOTS, '26-chat-sign-step.png'));
await clickSeed(p, 2);
await p.eval(`document.getElementById('chatNext').click()`); await sleep(450);
ck('C10 五句答完进入审核页', (await p.eval(`SAIG33.state().view`)) === 'view-review');

/* ============================ D: 审核页解签 + 翻牌 ============================ */
const rev0 = await p.eval(`(function(){var blk=document.getElementById('oracleBlock'); var r=blk.getBoundingClientRect(); return {block:!blk.hidden && r.height>40, teaser:document.getElementById('oracleTeaser').hidden, btn:document.getElementById('btnOracleOpen').textContent, miniHidden:document.getElementById('oracleMini').hidden, theme:SAIG33.state().theme};})()`);
ck('D1 审核页出现「小印的解签」+ 摇签按钮', rev0.block && rev0.teaser === false && /摇/.test(rev0.btn) && rev0.miniHidden === true, rev0.btn);
await p.screenshot(resolve(SHOTS, '27-review-oracle.png'));
await p.eval(`document.getElementById('btnOracleOpen').click()`); await sleep(260);
const m0 = await p.eval(`(function(){var m=document.getElementById('oracleModal'); var f=document.getElementById('signFlip'); return {open:!m.hidden, flipped:f.classList.contains('flipped'), info:document.getElementById('oracleInfo').hidden, more:document.getElementById('oracleMore').hidden, cls:document.documentElement.className};})()`);
ck('D2 弹层打开：签面朝上、解读未出', m0.open && m0.flipped === false && m0.info === true && m0.more === true && /oracle-modal-open/.test(m0.cls), JSON.stringify(m0));
await p.screenshot(resolve(SHOTS, '28-sign-front.png'));
await p.eval(`document.getElementById('signFlip').click()`); await sleep(1150);
const m1 = await p.eval(`(function(){var cv=document.getElementById('oracleRadar'); var ctx=cv.getContext('2d'); var d=ctx.getImageData(0,0,cv.width,cv.height).data; var n=0; for(var i=3;i<d.length;i+=4){ if(d[i]>0) n++; } var t=window.CapsuleOracle.analyze(SAIG33.answers()); return {flipped:document.getElementById('signFlip').classList.contains('flipped'), info:document.getElementById('oracleInfo').hidden, more:document.getElementById('oracleMore').hidden, name:document.getElementById('sbName').textContent, code:document.getElementById('sbCode').textContent, head:document.getElementById('oracleHeadline').textContent, poem:document.getElementById('oraclePoem').textContent.split('\\n').length, read:document.getElementById('oracleRead').textContent.length, keys:document.querySelectorAll('#oracleKeys span').length, ten:document.getElementById('oracleTen').textContent, bonus:document.getElementById('oracleBonus').hidden, dims:document.querySelectorAll('#oracleDims li').length, basis:document.getElementById('oracleBasisBody').textContent.length, radarPx:n, themeBtn:document.getElementById('btnSignTheme').hidden, theme:SAIG33.state().theme, typeId:t.type.id, typeName:t.type.name, typeTheme:t.type.theme, sbGlyph:document.getElementById('sbGlyph').textContent};})()`);
ck('D3 翻开：解读/签诗/关键词/十年后齐出', m1.flipped && m1.info === false && m1.more === false && m1.name === m1.typeName && m1.poem === 4 && m1.read > 30 && m1.keys === 3 && /^十年后：/.test(m1.ten) && m1.bonus === false, m1.name + ' / ' + m1.code);
ck('D4 五维星盘与依据可复核', m1.dims === 5 && m1.radarPx > 3000 && m1.basis > 60 && m1.basis.includes('词表命中'), 'dims=' + m1.dims + ' px=' + m1.radarPx + ' basis=' + m1.basis);
ck('D5 签与卡面主题不同→出现换卡面按钮', m1.theme !== m1.typeTheme && m1.themeBtn === false, m1.theme + ' / ' + m1.typeTheme);
await p.screenshot(resolve(SHOTS, '29-sign-back.png'));

/* 下载签卡 PNG */
await p.eval(`(function(){window.__lastSignBlob=null;window.__dl=[];URL.createObjectURL=function(b){window.__lastSignBlob=b;return 'blob:x';};HTMLAnchorElement.prototype.click=function(){window.__dl.push({download:this.download});};})()`);
await p.eval(`document.getElementById('btnSignPng').click()`);
await p.waitFor(`!!window.__lastSignBlob`, 5000);
const png = await p.eval(`(async function(){var b=window.__lastSignBlob; var ab=new Uint8Array(await b.arrayBuffer()); var url=await new Promise(function(res){var fr=new FileReader(); fr.onload=function(){res(fr.result);}; fr.readAsDataURL(b);}); return {size:b.size,type:b.type,magic:Array.from(ab.slice(0,4)),dl:window.__dl,url:url};})()`);
const pngBuf = Buffer.from(png.url.split(',')[1], 'base64');
writeFileSync(resolve(SHOTS, '30-sign-card.png'), pngBuf);
ck('D6 下载签卡 PNG 有效（900×1260 的 2 倍图）', png.type === 'image/png' && png.size > 60000 && png.magic.join(',') === '137,80,78,71' && /时空人格签-.+-\d{8}\.png/.test(png.dl[0].download), JSON.stringify({ size: png.size, dl: png.dl }));
ck('D7 下载后用同一签文（无副作用）', (await p.eval(`document.getElementById('sbName').textContent`)) === m1.typeName);

/* 换卡面 */
await p.eval(`document.getElementById('btnSignTheme').click()`); await sleep(350);
const th = await p.eval(`(function(){return {theme:SAIG33.state().theme, typeTheme:window.CapsuleOracle.analyze(SAIG33.answers()).type.theme, btnHidden:document.getElementById('btnSignTheme').hidden, flipped:document.getElementById('signFlip').classList.contains('flipped'), mini:document.getElementById('oracleMini').hidden};})()`);
ck('D8 一键换卡面：主题跟着签走、弹层不塌', th.theme === th.typeTheme && th.flipped === true && th.mini === false, JSON.stringify(th));
await p.eval(`document.getElementById('oracleClose').click()`); await sleep(300);
const rev1 = await p.eval(`(function(){var mini=document.getElementById('oracleMini'); return {open:!document.getElementById('oracleModal').hidden, mini:mini.hidden, text:mini.textContent, teaser:document.getElementById('oracleTeaser').hidden, btnTheme:!!document.getElementById('btnMiniTheme'), cls:document.documentElement.className};})()`);
ck('D9 关弹层：审核页显示已开签面（可重看）', rev1.open === false && rev1.mini === false && rev1.teaser === true && rev1.text.includes(m1.typeName) && !/oracle-modal-open/.test(rev1.cls), rev1.text.slice(0, 60));
await p.screenshot(resolve(SHOTS, '31-review-sign-mini.png'));
await p.eval(`document.getElementById('btnOracleReopen').click()`); await sleep(300);
const m2 = await p.eval(`(function(){return {open:!document.getElementById('oracleModal').hidden, flipped:document.getElementById('signFlip').classList.contains('flipped'), info:document.getElementById('oracleInfo').hidden, themeBtn:document.getElementById('btnSignTheme').hidden};})()`);
ck('D10 重看签面：直接翻开、无换卡面按钮', m2.open && m2.flipped && m2.info === false && m2.themeBtn === true, JSON.stringify(m2));
await p.eval(`document.getElementById('oracleClose').click()`); await sleep(250);

/* ============================ E: 封存 → 结果页 ============================ */
await p.eval(`document.getElementById('saveModeLocal').click()`); await sleep(120);
await p.eval(`document.getElementById('confirmOwn').click()`); await sleep(150);
await p.eval(`document.getElementById('btnSeal').click()`);
await p.waitFor(`SAIG33.state().view === 'result' && SAIG33.state().hasResult`, 6000);
await sleep(400);
const res0 = await p.eval(`(function(){var b=document.getElementById('oracleResult'); return {hidden:b.hidden, text:b.textContent, name:document.getElementById('resTitle').textContent, letter:document.getElementById('resLetter').textContent, theme:SAIG33.state().theme, errs:window.__errs};})()`);
ck('E1 结果页带解签条（名字/一句签诗）', res0.hidden === false && res0.text.includes(m1.typeName) && res0.text.includes('小印的解签'), res0.text.slice(0, 80));
ck('E2 信里只有用户原话（小印没乱改）', res0.letter.includes('想完成的事') && !res0.letter.includes('小印') && !res0.letter.includes(m1.typeName), res0.letter.replace(/\n/g, ' | ').slice(0, 80));
ck('E3 全程无 JS 错误', res0.errs.length === 0, JSON.stringify(res0.errs));
await p.screenshot(resolve(SHOTS, '32-result-oracle.png'));
await p.eval(`document.getElementById('orResultOpen').click()`); await sleep(350);
const rOpen = await p.eval(`(function(){return {open:!document.getElementById('oracleModal').hidden, flipped:document.getElementById('signFlip').classList.contains('flipped'), info:document.getElementById('oracleInfo').hidden};})()`);
ck('E4 结果页重看签面直接翻开', rOpen.open && rOpen.flipped && rOpen.info === false, JSON.stringify(rOpen));
await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await sleep(300);
ck('E5 Esc 关闭解签弹层', (await p.eval(`document.getElementById('oracleModal').hidden`)) === true);
await p.close();

/* ============================ F: 手机 390×844 ============================ */
const m = await launch({ width: 390, height: 844, port: 9382 });
await m.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
await m.goto(BASE + '?demo=chat&sample=acheng&step=1&elapsed=40', 1100);
const mc = await m.eval(`(function(){var ov=${OVERFLOW}; var inp=document.getElementById('chatInput').getBoundingClientRect(); var seeds=document.getElementById('oracleSeedsList'); var r=seeds.getBoundingClientRect(); return {ov:ov, inputTop:Math.round(inp.top), ih:innerHeight, seedsScroll:seeds.scrollWidth>seeds.clientWidth, seedsH:Math.round(r.height), chips:document.querySelectorAll('#oracleSeedsList .seed-chip').length, say:document.getElementById('oracleSay').textContent, errs:window.__errs};})()`);
ck('F1 手机写信页：不横向溢出、输入框在首屏', mc.ov.sw <= mc.ov.cw + 1 && mc.inputTop < mc.ih && mc.errs.length === 0, JSON.stringify(mc));
ck('F2 手机签语：横滑一行、4 条', mc.chips === 4 && mc.seedsH < 90, 'h=' + mc.seedsH + ' scroll=' + mc.seedsScroll);
await m.screenshot(resolve(SHOTS, '33-mobile-chat-oracle.png'));
await m.eval(`document.querySelectorAll('#oracleSeedsList .seed-chip')[0].click()`); await sleep(200);
await submit(m);
const mr = await m.eval(`(function(){var ov=${OVERFLOW}; return {ov:ov, say:document.getElementById('oracleSay').dataset.line, mana:document.getElementById('oracleManaTxt').textContent, mood:document.getElementById('oracleLine').getAttribute('data-mood')};})()`);
ck('F3 手机点签语即答：小印接话 + 灵力 25%', mr.ov.sw <= mr.ov.cw + 1 && mr.say.length > 5 && mr.mana === '25%', JSON.stringify({ mana: mr.mana, say: mr.say }));
await m.screenshot(resolve(SHOTS, '34-mobile-chat-reaction.png'));
await m.goto(BASE + '?demo=review&sample=xiaoman&elapsed=151', 1000);
const mrv = await m.eval(`(function(){var ov=${OVERFLOW}; var b=document.getElementById('btnOracleOpen'); var r=b.getBoundingClientRect(); return {ov:ov, btn:r.width>60 && r.height>20, text:b.textContent};})()`);
ck('F4 手机审核页有解签入口', mrv.ov.sw <= mrv.ov.cw + 1 && mrv.btn, JSON.stringify(mrv));
await m.eval(`document.getElementById('btnOracleOpen').click()`); await sleep(300);
await m.screenshot(resolve(SHOTS, '35-mobile-sign-front.png'));
await m.eval(`document.getElementById('signFlip').click()`); await sleep(1150);
const mm = await m.eval(`(function(){var ov=${OVERFLOW}; var d=document.getElementById('oracleDims').getBoundingClientRect(); var v=document.getElementById('oracleMore').getBoundingClientRect(); return {ov:ov, flipped:document.getElementById('signFlip').classList.contains('flipped'), info:document.getElementById('oracleInfo').hidden, name:document.getElementById('sbName').textContent, dims:d.height, moreW:v.width, cardW:document.querySelector('.oracle-card').getBoundingClientRect().width, errs:window.__errs};})()`);
ck('F5 手机翻签：解读与星盘可见、不溢出', mm.ov.sw <= mm.ov.cw + 1 && mm.flipped && mm.info === false && mm.moreW <= mm.ov.cw && mm.errs.length === 0, JSON.stringify(mm));
await m.eval(`document.getElementById('oracleInfo').scrollIntoView({block:'start'})`); await sleep(250);
await m.screenshot(resolve(SHOTS, '36-mobile-sign-info.png'));
await m.eval(`document.getElementById('oracleClose').click()`); await sleep(250);
await m.goto(BASE + '?demo=capsule&sample=acheng', 1000);
const mres = await m.eval(`(function(){var ov=${OVERFLOW}; var b=document.getElementById('oracleResult'); return {ov:ov, hidden:b.hidden, text:b.textContent.slice(0,60)};})()`);
ck('F6 手机结果页带解签条、不溢出', mres.ov.sw <= mres.ov.cw + 1 && mres.hidden === false && mres.text.length > 10, JSON.stringify(mres));
await m.eval(`document.getElementById('oracleResult').scrollIntoView({block:'center'})`); await sleep(250);
await m.screenshot(resolve(SHOTS, '37-mobile-result-oracle.png'));
await m.close();

const summary = { ts: new Date().toISOString(), pass, fail, results };
writeFileSync(resolve(ROOT, 'scripts', 'e2e-oracle-result.json'), JSON.stringify(summary, null, 2));
console.log(`RESULT oracle-e2e pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
