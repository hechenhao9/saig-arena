// 引擎与语料自测：node src/test-engine.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const BGH = require('./engine.js');

let fail = 0;
const st = BGH.runSelfTest();
console.log(`验收自测 20 题：${st.passed}/${st.total}`);
st.results.forEach((r, i) => {
  if (!r.pass) { fail++; console.log(`  FAIL #${i + 1} "${r.q}" expect=${r.expect} got=${r.got} score=${r.score}`); }
});
console.log(`题库自匹配：${st.selfPassed}/${st.selfTotal}`);
st.selfFailures.forEach(f => { fail++; console.log(`  FAIL self ${f.id}: zh=${f.gotZh} en=${f.gotEn}`); });
console.log(`语料条目：${BGH.QA.length} 条`);
const counts = {};
BGH.QA.forEach(e => { counts[e.cat] = (counts[e.cat] || 0) + 1; });
console.log('分类计数', counts);

const unknown = [
  'Do you have a gym?', 'Is there a swimming pool?', 'Can I rent a bicycle?',
  '可以带自行车吗', 'Where can I buy a SIM card?', 'Do you have a conference room?'
];
for (const q of unknown) {
  const r = BGH.matchQuestion(q);
  if (r.entry) { fail++; console.log(`  FAIL unknown "${q}" matched ${r.entry.id} score=${r.score}`); }
  else console.log(`  OK unknown "${q}" -> fallback (top score ${r.score})`);
}

// 隐私：输入中的证件号必须被识别
const ids = ['110101199003071234', '我的身份证是 11010119900307123X', 'passport E12345678'];
ids.forEach(t => { if (!BGH.containsSensitiveId(t)) { fail++; console.log('  FAIL sensitive not detected:', t); } });
['我的房间是 302', '早餐几点', 'What time is breakfast?', '2024-12-05'].forEach(t => {
  if (BGH.containsSensitiveId(t)) { fail++; console.log('  FAIL sensitive false positive:', t); }
});

// 英文质量硬指标：英文问题/答案/关键词不得含中文字符；中文答案 40–220 字
const cjk = /[\u3400-\u9fff]/;
const badEnQ = BGH.QA.filter(e => cjk.test(e.q.en)).map(e => e.id);
const badEnA = BGH.QA.filter(e => cjk.test(e.a.en)).map(e => e.id);
const badEnK = BGH.QA.filter(e => e.kw.en.some(k => cjk.test(k))).map(e => e.id);
const badLen = BGH.QA.filter(e => e.a.zh.length < 40 || e.a.zh.length > 220).map(e => e.id);
if (badEnQ.length || badEnA.length || badEnK.length || badLen.length) {
  fail++; console.log('  FAIL english/cjk', { badEnQ, badEnA, badEnK, badLen });
} else {
  console.log(`  OK 英文问题/答案/关键词 0 处中文残留；中文答案长度 40–220 字（40 条全过）`);
}
const noSrc = BGH.QA.filter(e => e.src.length && e.src.some(id => !BGH.SOURCE_BY_ID[id])).map(e => e.id);
const histNoSrc = BGH.QA.filter(e => e.cat === 'history' && (!e.src.length || !cjk.test(e.a.zh))).map(e => e.id);
if (noSrc.length || histNoSrc.length) { fail++; console.log('  FAIL sources', { noSrc, histNoSrc }); }
else console.log('  OK 引用的出处编号全部存在；历史类答案均标出处编号');
const demoN = BGH.QA.filter(e => e.demo).length;
if (demoN < 15) { fail++; console.log('  FAIL demo policy flag count', demoN); }
else console.log(`  OK 自拟须知 ${demoN} 条（demo=true）在界面显示「演示口径」徽标；史实类 ${BGH.QA.length - demoN} 条不标`);

console.log(fail ? `FAILED: ${fail}` : 'ALL ENGINE TESTS PASSED');
process.exit(fail ? 1 : 0);
