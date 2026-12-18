/* SAIG33 · 小印占卜层纯逻辑验收（Node，无需浏览器） */
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const O = require(resolve(ROOT, 'src/oracle.js'));
const C = require(resolve(ROOT, 'src/core.js'));

let pass = 0, fail = 0;
function ck(name, cond, detail) {
  if (cond) { pass++; console.log('PASS', name, detail === undefined ? '' : ':: ' + String(detail).slice(0, 180)); }
  else { fail++; console.log('FAIL', name, '::', String(detail).slice(0, 400)); }
}

/* ---- 常量与结构 ---- */
ck('O1 五个维度', O.DIM_DEFS.length === 5 && O.DIM_DEFS.map(d => d.id).join(',') === 'star,tide,light,stone,field', O.DIM_DEFS.map(d => d.full).join(' '));
ck('O2 五正签 + 留白签', O.TYPE_ORDER.join(',') === 'star,tide,light,stone,field' && !!O.TYPES.blank && Object.keys(O.TYPES).length === 6);
ck('O3 每签四行诗、三关键词', Object.keys(O.TYPES).every(id => { const t = O.TYPES[id]; return t.poem.length === 4 && t.keys.length === 3 && t.name && t.code && t.essence && t.read && t.ten && t.glyph; }));
ck('O4 签的主题与维度对应', ['star', 'tide', 'light', 'stone', 'field'].every(id => O.TYPES[id].theme === ({ star: 'stars', tide: 'sea', light: 'dawn', stone: 'mountain', field: 'field' })[id]));

/* ---- 种子 → 预期维度 ---- */
const want = { now: ['stone', 'tide', 'light', 'star'], memory: ['tide', 'tide', 'field', 'star'], question: ['light', 'tide', 'star', 'field'], wish: ['stone', 'tide', 'light', 'field'] };
let seedOk = 0, seedAll = 0; const seedBad = [];
['now', 'memory', 'question', 'wish'].forEach(k => {
  O.SEEDS[k].forEach((s, i) => {
    seedAll++;
    const r = O.analyze({ [k]: s.t });
    if (r.type.id === want[k][i]) seedOk++; else seedBad.push(k + '#' + i + '→' + r.type.id);
  });
});
ck('O5 16 条签语种子各归其位', seedOk === seedAll, seedOk + '/' + seedAll + ' ' + seedBad.join(','));
ck('O6 落款种子 4 条', O.SEEDS.sign.length === 4 && O.SEEDS.sign.every(s => s.t && s.t.length <= 24));

/* ---- 分析逻辑 ---- */
const blank = O.analyze({});
ck('O7 四句全空 → 留白签', blank.mode === 'blank' && blank.type.id === 'blank' && blank.dims.every(d => d.value === 18), blank.type.name);
ck('O8 留白签也有完整签文', blank.type.poem.length === 4 && blank.type.essence.length > 0);
const skipSign = O.analyze({ now: '', memory: '', question: '', wish: '', sign: '路人' });
ck('O9 落款不算正文', skipSign.mode === 'blank');

const a1 = { now: '此刻，我正在赶一件想完成的事。', memory: '我想记住楼下早餐店阿姨多给我加了一个蛋。', question: '十年后的你，还会紧张吗？', wish: '别急，一步一步来。' };
const r1 = O.analyze(a1);
ck('O10 有命中 → 词表模式 + 有依据', r1.mode === 'lex' && r1.evidence.length >= 3 && r1.totalHits >= r1.evidence.length, r1.mode + ' ' + r1.evidence.length);
ck('O11 每维 18..100 整数', r1.dims.every(d => Number.isInteger(d.value) && d.value >= 18 && d.value <= 100), r1.dims.map(d => d.value).join(','));
ck('O12 最高维 = 签', (function () { const top = r1.dims.reduce((a, b) => (b.value > a.value ? b : a)); const first = r1.dims.find(d => d.value === top.value); return r1.type.id === first.id; })());
ck('O13 同答案同签（确定性）', O.analyze(a1).type.id === r1.type.id && O.analyze(a1).sig === r1.sig);
ck('O14 改一句 → 签名变', O.signature(a1) !== O.signature(Object.assign({}, a1, { wish: '去看看海吧。' })));

const lex = Object.entries ? null : null;
const r1b = O.analyze({ now: 'qwerty uiop zxcv' });
ck('O15 无命中 → 指纹抽签，且确定', r1b.mode === 'hash' && O.analyze({ now: 'qwerty uiop zxcv' }).type.id === r1b.type.id, r1b.type.id);
const r1c = O.analyze({ now: '十年后' });
ck('O16 只有“十年后”（每题都有）不产生命中', r1c.mode === 'hash' && r1c.evidence.length === 0);
ck('O17 跳过两句也能算', (function () { const r = O.analyze({ now: '', memory: '', question: '还在为同一个问题失眠吗？', wish: '' }); return r.filled === 1 && r.type.id === 'star' && r.full === false; })());
ck('O18 满签 full=true 才送彩蛋句', r1.full === true && O.analyze({ now: '', memory: '', question: '还在为同一个问题失眠吗？', wish: '' }).full === false);
ck('O19 超长/怪异输入不崩', (function () { try { const r = O.analyze({ now: '啊'.repeat(5000), memory: '<script>alert(1)</script>', question: 'emoji 😀🎉', wish: '   ' }); return r.dims.length === 5; } catch (e) { return false; } })());
ck('O20 normalize 去掉首尾空白且只留四句', (function () { const n = O.normalize({ now: '  你好  ', memory: 'x', sign: '落款' }); return n.now === '你好' && n.memory === 'x' && n.sign === '落款' && O.signature({ sign: '落款' }) === O.signature({}); })());

/* ---- 每个原型的文案完整 ---- */
ck('O21 六个原型读者不重复', new Set(Object.keys(O.TYPES).map(id => O.TYPES[id].read)).size === 6);
ck('O22 六个原型签诗不重复', new Set(Object.keys(O.TYPES).map(id => O.TYPES[id].poem.join(''))).size === 6);

/* ---- 小印接话 ---- */
ck('O23 每步都有话接', ['now', 'memory', 'question', 'wish'].every(k => typeof O.react(k, '').line === 'string' && O.react(k, '').line.length > 4));
ck('O24 接话随内容变化', O.react('now', '我家猫今天趴在窗边晒太阳').line !== O.react('now', '我在准备考研').line || O.react('now', '我家猫今天趴在窗边晒太阳').expr !== O.react('now', '我在准备考研').expr);
ck('O25 猫 → 开心表情', O.react('now', '我家猫今天趴在窗边晒太阳').expr === 'happy', O.react('now', '我家猫今天趴在窗边晒太阳').expr);
ck('O26 接话确定且对空安全', O.react('wish', '别急').line === O.react('wish', '别急').line && O.react('wish', null).line.length > 4);
ck('O27 接话不写进信里（无副作用）', (function () { const a = { now: '猫' }; const s = JSON.stringify(a); O.react('now', '猫'); return JSON.stringify(a) === s; })());

/* ---- 今日签 ---- */
ck('O28 日期 → 今日签确定', O.dailySign('2026-12-18').type.id === O.dailySign('2026-12-18').type.id && O.dailySign('2026-12-18').doLine.length > 6);
ck('O29 30 天内 ≥3 种签（会轮换）', (function () { const s = new Set(); for (let i = 0; i < 30; i++) { const d = new Date(Date.UTC(2026, 10, 1 + i)); s.add(O.dailySign(d.toISOString().slice(0, 10)).type.id); } return s.size >= 3; })());
ck('O30 今日签只用 5 个正签（不出留白）', (function () { for (let i = 0; i < 400; i++) { const d = new Date(Date.UTC(2026, 0, 1 + i)); if (O.dailySign(d.toISOString().slice(0, 10)).type.id === 'blank') return false; } return true; })());

/* ---- 示例回放 ---- */
const samples = ['acheng', 'xiaoman', 'laozhou'].filter(id => typeof C.getSample === 'function');
if (samples.length) {
  const rs = samples.map(id => { const s = C.getSample(id); return { id, sign: s.sign, r: O.analyze(s.answers) }; });
  ck('O31 三个示例都能算出签', rs.every(x => x.r && x.r.type && x.r.type.poem.length === 4), rs.map(x => x.sign + '→' + x.r.type.name).join(' | '));
  ck('O32 示例各有依据（非留白）', rs.every(x => x.r.mode !== 'blank' && x.r.evidence.length > 0));
}

console.log('\nRESULT oracle: pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
