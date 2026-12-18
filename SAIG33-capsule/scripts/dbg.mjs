import { launch, sleep } from './cdp.mjs';
const p = await launch({ width: 1440, height: 900, port: 9398 });
await p.goto('http://127.0.0.1:8766/', 800);
await p.eval(`document.getElementById('btnStart').click()`); await sleep(250);
const seeds=[[0,0,0,0],[1,0]]; // placeholder
for (const i of [0]) {
  await p.eval(`(function(){document.querySelectorAll('#oracleSeedsList .seed-chip')[0].click();})()`); await sleep(150);
  console.log('after chip, used class?', await p.eval(`(function(){var b=document.querySelectorAll('#oracleSeedsList .seed-chip')[0];return {cls:b.className, pressed:b.getAttribute('aria-pressed'), note:document.getElementById('oracleSeedsNote').textContent, val:document.getElementById('chatInput').value};})()`));
  await p.eval(`document.getElementById('chatNext').click()`); await sleep(300);
}
for (let k=0;k<3;k++){
  await p.eval(`(function(){document.querySelectorAll('#oracleSeedsList .seed-chip')[0].click();})()`); await sleep(150);
  await p.eval(`document.getElementById('chatNext').click()`); await sleep(300);
}
console.log('step', await p.eval(`SAIG33.state().step`), await p.eval(`document.getElementById('chatQuestion').textContent`));
await p.eval(`document.querySelectorAll('#oracleSeedsList .seed-chip')[2].click()`); await sleep(200);
console.log('inp', await p.eval(`document.getElementById('chatInput').value`), 'nextDisabled', await p.eval(`document.getElementById('chatNext').disabled`), 'nextText', await p.eval(`document.getElementById('chatNext').textContent`));
await p.eval(`document.getElementById('chatNext').click()`); await sleep(500);
console.log('view', await p.eval(`SAIG33.state().view`), 'step', await p.eval(`SAIG33.state().step`));
console.log('ava svg', await p.eval(`document.getElementById('oracleAva')?document.getElementById('oracleAva').innerHTML.slice(0,40):'-'`));
await p.close();
