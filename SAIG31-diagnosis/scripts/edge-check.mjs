// Boundary checks on input handling (Edge headless via CDP). Usage: node scripts/edge-check.mjs
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = pathToFileURL(join(ROOT, 'index.html')).href;
const page = await launch({ width: 1440, height: 900, port: 9364 });
try {
  await page.goto(BASE + '?demo=chat&sample=huachen&step=0', 700);
  const empty = await page.eval(`(function(){var i=document.getElementById('chatInput');i.value='';document.getElementById('chatSend').click();return {err:(document.getElementById('chatErr')||{}).innerText||'',q:window.SAIG31.state().qIndex};})()`);
  const longText = await page.eval(`(function(){var i=document.getElementById('chatInput');i.value='卖'.repeat(400);document.getElementById('chatSend').click();return {err:(document.getElementById('chatErr')||{}).innerText||'',q:window.SAIG31.state().qIndex,maxLen:i.maxLength,view:window.SAIG31.state().view};})()`);
  // empty company name: start a fresh chat without a name, answer first question, check title uses fallback
  const anon = await page.eval(`(function(){document.getElementById('brandBtn').click();var c=document.getElementById('companyInput');c.value='';document.getElementById('btnStart').click();var opt=document.querySelector('#chatAsk .opt');if(opt)opt.click();return {name:window.SAIG31.state().name,title:(document.getElementById('chatTitle')||{}).innerText||'',view:window.SAIG31.state().view};})()`);
  await sleep(200);
  const errs = await page.eval('Array.isArray(window.__errs)?window.__errs.slice():[]');
  console.log(JSON.stringify({ empty, longText, anon, pageErrors: errs }, null, 2));
} finally { await page.close(); }
