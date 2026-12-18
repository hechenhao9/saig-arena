// 时间胶囊 crypto 单测：node src/test-crypto.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const X = require('./crypto.js');

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), m + ' → ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b)); }

const bytes = new Uint8Array([0, 1, 2, 250, 251, 255, 62, 63]);
eq(Array.from(X.b64uDecode(X.b64uEncode(bytes))), Array.from(bytes), 'b64u roundtrip');
ok(!/[+/=]/.test(X.b64uEncode(bytes)), 'b64u url safe');

const k1 = X.randomKey(), k2 = X.randomKey();
eq(X.b64uDecode(k1).length, 32, 'key 32 bytes');
ok(k1 !== k2 && k1.length >= 42 && k1.length <= 44, 'keys random/url');

const msg = '给十年后的自己：\n此刻，我正在厦门。\n落款：阿澄';
const p1 = await X.encryptText(msg, k1);
eq(p1.v, 1, 'pack v');
ok(p1.iv && p1.ct && !/[+/=]/.test(p1.iv) && !/[+/=]/.test(p1.ct), 'pack iv/ct b64url');
ok(p1.ct.length > 20, 'ct not empty');
eq(await X.decryptText(p1, k1), msg, 'roundtrip');
const p2 = await X.encryptText(msg, k1);
ok(p2.iv !== p1.iv && p2.ct !== p1.ct, 'fresh iv each time');

let wrongKey = false;
try { await X.decryptText(p1, k2); } catch (e) { wrongKey = true; }
ok(wrongKey, 'wrong key rejected');

const bad = { v: 1, iv: p1.iv, ct: p1.ct.slice(0, -2) + (p1.ct.slice(-2) === 'AA' ? 'AB' : 'AA') };
let badCt = false;
try { await X.decryptText(bad, k1); } catch (e) { badCt = true; }
ok(badCt, 'tampered ct rejected');

const obj = { v: 1, sign: '小满', answers: { now: '此刻' }, quote: '先平安，再开心。' };
const pj = await X.encryptJSON(obj, k1);
eq(await X.decryptJSON(pj, k1), obj, 'json roundtrip');

// 中文 / emoji / 长文本
const long = '写给十年后的自己。'.repeat(120) + ' 🌙';
const pl = await X.encryptText(long, k1);
eq(await X.decryptText(pl, k1), long, 'long text roundtrip');

let badInput = false;
try { await X.decryptText({ v: 1, iv: 'abc', ct: '!!!' }, k1); } catch (e) { badInput = true; }
ok(badInput, 'malformed rejected');

console.log((fail ? 'FAIL' : 'OK') + ' pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
