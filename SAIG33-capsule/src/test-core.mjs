// Mark印 时间胶囊 · core 单测（无浏览器）：node src/test-core.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('./core.js');

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('FAIL ' + msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' → got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }

/* 1. 五步结构 */
eq(C.STEPS.map(s => s.id), ['now', 'memory', 'question', 'wish', 'sign'], 'steps order');
eq(C.STEPS.map(s => s.n), ['01', '02', '03', '04', '05'], 'steps numbers');
C.STEPS.forEach(s => {
  ok(s.q && s.q.length > 4, 'q ' + s.id);
  ok(s.hint && s.hint.length > 6, 'hint ' + s.id);
  ok(s.ex && s.ex.length > 2, 'example ' + s.id);
  ok(s.ph && s.max > 0, 'ph/max ' + s.id);
  ok(!/[。？！]$/.test(s.q) || /[？?]$/.test(s.q) || s.id === 'now' || s.id === 'wish' || s.id === 'memory' || s.id === 'sign', 'question punctuation ' + s.id);
});
ok(C.STEPS[4].optional === true && C.STEPS[4].fallback === '此刻的我', 'sign optional/fallback');
ok(C.THEMES.length === 5 && C.THEMES[0].id === 'stars', 'themes default stars');

/* 2. 答案清洗 */
eq(C.normalizeAnswers({ now: '  我 正在\t加班  ', sign: '落款：小满', wish: '' }), { now: '我 正在 加班', memory: '', question: '', wish: '', sign: '小满' }, 'normalize trim/collapse/sign prefix');
eq(C.normalizeAnswers({ now: 'a'.repeat(200) }).now.length, 120, 'now truncate 120');
eq(C.normalizeAnswers({ sign: 'x'.repeat(50) }).sign.length, 24, 'sign truncate 24');

/* 3. 句末标点：只补不改 */
eq(C.terminal('我很好', 'statement'), '我很好。', 'add period');
eq(C.terminal('你好吗', 'question'), '你好吗？', 'add question mark');
eq(C.terminal('我很好！', 'statement'), '我很好！', 'keep exclamation');
eq(C.terminal('你好吗？', 'question'), '你好吗？', 'keep question');
eq(C.terminal('他说“好。”', 'statement'), '他说“好。”', 'keep closing quote punct');
eq(C.terminal('', 'statement'), '', 'empty stays empty');

/* 4. 信件只由用户句子 + 固定三部分构成 */
const empty = C.composeLetter({}, { createdAt: '2026-12-18' });
eq(empty.text, '', 'empty letter text');
eq(empty.lines, [], 'empty lines');
eq(empty.sign, '此刻的我', 'fallback sign');
eq(empty.skipped, ['now', 'memory', 'question', 'wish'], 'empty skipped');
ok(C.hasContent({}) === false && C.hasContent({ wish: '平安' }) === true, 'hasContent');

const a = { now: '我正在加班', memory: '楼下面包店的黄油香', question: '你还快乐吗', wish: '先平安，再开心', sign: '小满' };
const L = C.composeLetter(a, { createdAt: '2026-12-18' });
eq(L.lines.map(l => l.text), ['我正在加班。', '楼下面包店的黄油香。', '你还快乐吗？', '先平安，再开心。'], 'lines = answers + punct only');
eq(L.sign, '小满', 'sign');
eq(L.dateLine, '2026 年 12 月 18 日', 'date line');
eq(L.text, '给十年后的自己：\n\n我正在加班。\n楼下面包店的黄油香。\n你还快乐吗？\n先平安，再开心。\n\n落款：小满\n2026 年 12 月 18 日', 'full text exact');
eq(L.answered, 4, 'answered');
eq(L.skipped, [], 'skipped none');
ok(L.text.indexOf('先平安') >= 0 && L.text.indexOf('加油') < 0, 'no extra content');

const P = C.composeLetter({ now: '只写了第一句', wish: '还有一句' }, { createdAt: '2026-12-18' });
eq(P.lines.length, 2, 'partial lines');
eq(P.skipped, ['memory', 'question'], 'partial skipped');
ok(P.text.indexOf('等待') < 0 && P.text.indexOf('空白') < 0, 'partial no filler');

/* 5. makeCapsule */
const cap = C.makeCapsule(a, { elapsedSec: 93.6, theme: 'sea' });
eq(cap.v, 1, 'capsule v');
eq(cap.theme, 'sea', 'capsule theme');
eq(cap.openDate, '2036-12-18', 'openDate +10y');
eq(cap.openYears, 10, 'openYears');
eq(cap.quote, '先平安，再开心。', 'quote = wish terminal');
eq(cap.letterText, L.text, 'letterText equals composeLetter');
eq(cap.elapsedSec, 94, 'elapsed rounded');
eq(cap.answers, { now: '我正在加班', memory: '楼下面包店的黄油香', question: '你还快乐吗', wish: '先平安，再开心', sign: '小满' }, 'capsule answers normalized');
eq(C.makeCapsule(a, { elapsedSec: 1, openYears: 3 }).openDate, '2029-12-18', 'openYears 3');
eq(C.makeCapsule(a, { elapsedSec: 1, createdAt: '2026-12-18', openYears: 3, openDate: '2030-01-01' }).openDate, '2030-01-01', 'explicit openDate wins');

/* 6. 样例：全部虚构、句子与信一致 */
eq(C.SAMPLES.length, 3, 'three samples');
eq(C.SAMPLES.map(s => s.id), ['acheng', 'xiaoman', 'laozhou'], 'sample ids');
C.SAMPLES.forEach(s => {
  ok(s.sample === true, 'sample flag ' + s.id);
  ok(s.elapsedSec > 60 && s.elapsedSec <= 180, 'elapsed within 3min ' + s.id);
  ok(C.THEMES.some(t => t.id === s.theme), 'theme valid ' + s.id);
  eq(s.letter.lines.length, 4, 'sample 4 lines ' + s.id);
  eq(s.quote, C.terminal(s.answers.wish, 'statement'), 'sample quote ' + s.id);
  const parts = s.letter.text.split('\n').filter(Boolean);
  eq(parts[0], '给十年后的自己：', 'sample salutation ' + s.id);
  eq(parts[parts.length - 1], C.formatCnDate('2026-12-18'), 'sample date ' + s.id);
  eq(parts[parts.length - 2], '落款：' + s.sign, 'sample sign line ' + s.id);
  ok(parts.length === 7, 'sample text parts 7 ' + s.id);
});
const sc = C.sampleCapsule('acheng');
eq(sc.id, 'sample-acheng', 'sampleCapsule id');
eq(sc.openDate, '2036-12-18', 'sampleCapsule openDate');
eq(sc.sample, true, 'sampleCapsule sample');
ok(sc.letterText.indexOf('沙茶面') >= 0 && sc.letterText.indexOf('阿澄') >= 0, 'sample content');
eq(C.sampleCapsule('nope'), null, 'unknown sample null');
eq(C.getSample('xiaoman').theme, 'stars', 'getSample');

/* 7. 日期 */
eq(C.todayISO(new Date(2026, 11, 18)), '2026-12-18', 'todayISO');
eq(C.addYears('2026-12-18', 10), '2036-12-18', 'addYears 10');
eq(C.addYears('2024-02-29', 1), '2025-02-28', 'leap clamp +1');
eq(C.addYears('2024-02-29', 4), '2028-02-29', 'leap clamp +4 stays leap');
eq(C.addYears('2026-12-31', 1), '2027-12-31', 'year end');
eq(C.formatCnDate('2026-12-18'), '2026 年 12 月 18 日', 'formatCnDate');
eq(C.formatDotDate('2026-12-18'), '2026.12.18', 'formatDotDate');
eq(C.daysUntil('2036-12-18', new Date(2026, 11, 18)), 3653, 'daysUntil ten years');
eq(C.daysUntil('2026-12-18', new Date(2026, 11, 18)), 0, 'daysUntil today');

/* 8. 种子随机 */
eq(C.hashSeed('abc'), C.hashSeed('abc'), 'hash deterministic');
ok(C.hashSeed('abc') !== C.hashSeed('abd'), 'hash differs');
const r1 = C.mulberry32(42), r2 = C.mulberry32(42);
const seq1 = [r1(), r1(), r1()], seq2 = [r2(), r2(), r2()];
eq(seq1, seq2, 'prng deterministic');
seq1.forEach(v => ok(v >= 0 && v < 1, 'prng range'));

/* 9. 每个样例的每句正文都能在原答案里找到（或加句末标点后） */
C.SAMPLES.forEach(s => {
  s.letter.lines.forEach(l => {
    const src = C.normalizeAnswers(s.answers)[l.id];
    ok(l.text === C.terminal(src, l.id === 'question' ? 'question' : 'statement'), 'line from answer ' + s.id + '/' + l.id);
  });
});

console.log((fail ? 'FAIL' : 'OK') + ' pass=' + pass + ' fail=' + fail + ' samples=' + C.SAMPLES.length);
process.exit(fail ? 1 : 0);
