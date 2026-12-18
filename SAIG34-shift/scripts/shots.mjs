// 关键截图：桌面 1440×900 与手机 390×844，file:// 离线
import { launch, sleep } from './cdp.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('screenshots', { recursive: true });
const base = pathToFileURL(resolve('index.html')).href;
const ERRCATCH = `window.__errs=[];window.addEventListener('error',e=>window.__errs.push('ERR '+e.message));window.addEventListener('unhandledrejection',e=>window.__errs.push('REJ '+e.reason));const oe=console.error;console.error=function(){window.__errs.push('CON '+Array.from(arguments).join(' '));oe.apply(console,arguments);};`;
const result = { shots: [], desktopErrs: [], mobileErrs: [] };

const dp = await launch({ width: 1440, height: 900, port: 9395 });
try {
  await dp.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
  const url = base + '?date=2026-12-18&reset=1';
  const shot = async (name) => { await dp.screenshot('screenshots/' + name); result.shots.push(name); };
  const click = async (sel, wait = 180) => { await dp.eval(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(wait); };
  const nav = async (v) => { await click(`#nav [data-go="${v}"]`, 300); };
  await dp.goto(url, 1100);
  await shot('01-schedule.png');

  await click('[data-schedview="partner"]', 300);
  await shot('02-schedule-partner.png');
  await click('[data-schedview="slot"]', 200);

  await nav('clock');
  await click('#btnClockStart', 300);
  await sleep(3600);
  await shot('03-clock-live.png');
  await click('#btnClockStop', 300);

  await nav('training');
  await click('[data-course="service"]', 300);
  await sleep(3600);
  await shot('04-training.png');
  await click('#btnTrainStop', 300);
  await sleep(3600);

  await nav('settle');
  await shot('05-settle.png');
  await dp.eval(`(()=>{var p=document.querySelectorAll('#settleBody .panel')[1]; if(p){ var y=p.getBoundingClientRect().top + window.scrollY - 86; window.scrollTo(0,y); } })()`);
  await sleep(350);
  await shot('06-settle-detail.png');
  await dp.eval('window.scrollTo(0,0)'); await sleep(200);

  await nav('people');
  await shot('07-people.png');

  await nav('schedule');
  await click('#btnVoice', 400);
  await shot('08-voice.png');
  await click('#btnVoiceClose', 200);

  await nav('help');
  await shot('09-help.png');

  await nav('diy');
  await shot('13-diy.png');

  await nav('schedule');
  await dp.eval('document.dispatchEvent(new KeyboardEvent("keydown",{key:"?",bubbles:true}))');
  await sleep(350);
  await shot('14-keymap.png');
  await dp.eval('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
  result.desktopErrs = JSON.parse(await dp.eval('JSON.stringify(window.__errs)'));
} catch (e) {
  console.error('DESKTOP SHOT ERROR', e.message);
  result.desktopErrs.push('EXC ' + e.message);
  process.exitCode = 1;
} finally { await dp.close(); }

const mp = await launch({ width: 390, height: 844, port: 9396 });
try {
  await mp.send('Page.addScriptToEvaluateOnNewDocument', { source: ERRCATCH });
  const url = base + '?date=2026-12-18&reset=1';
  const mshot = async (name) => { await mp.screenshot('screenshots/' + name); result.shots.push(name); };
  const mclick = async (sel, wait = 250) => { await mp.eval(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(wait); };
  await mp.goto(url, 1100);
  await mshot('10-mobile-schedule.png');
  await mclick('#nav [data-go="clock"]', 350);
  await mclick('#btnClockStart', 300);
  await sleep(3600);
  await mshot('11-mobile-clock.png');
  await mclick('#btnClockStop', 300);
  await sleep(3600);
  await mclick('#nav [data-go="settle"]', 400);
  await mshot('12-mobile-settle.png');
  result.mobileErrs = JSON.parse(await mp.eval('JSON.stringify(window.__errs)'));
} catch (e) {
  console.error('MOBILE SHOT ERROR', e.message);
  result.mobileErrs.push('EXC ' + e.message);
  process.exitCode = 1;
} finally { await mp.close(); }

writeFileSync('scripts/shots-result.json', JSON.stringify(result, null, 2));
console.log('SHOTS ' + result.shots.length + ' desktopErrs=' + result.desktopErrs.length + ' mobileErrs=' + result.mobileErrs.length);
console.log(result.shots.join('\n'));
if (result.desktopErrs.length || result.mobileErrs.length) { console.log(JSON.stringify(result, null, 2)); process.exitCode = 1; }
