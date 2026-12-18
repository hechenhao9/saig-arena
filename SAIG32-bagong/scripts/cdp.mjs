// Minimal zero-dependency CDP driver for headless Edge (Node 22+ global WebSocket).
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE_CANDIDATES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
];
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function launch({ width = 1440, height = 900, port = 9333 } = {}) {
  const exe = EDGE_CANDIDATES.find(p => existsSync(p));
  if (!exe) throw new Error('Edge not found');
  const dir = mkdtempSync(join(tmpdir(), 'saig32-cdp-'));
  const proc = spawn(exe, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--hide-scrollbars',
    '--force-device-scale-factor=1', `--window-size=${width},${height}`,
    `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, 'about:blank',
  ], { stdio: 'ignore' });

  let list = null;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (r.ok) { list = await r.json(); if (list.length) break; }
    } catch { /* retry */ }
    await sleep(150);
  }
  if (!list || !list.length) throw new Error('CDP endpoint not ready');
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map();
  const listeners = [];
  const requests = [];
  ws.onmessage = e => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method) {
      if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
      listeners.forEach(fn => fn(msg));
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });

  const waitEvent = (method, timeout = 8000) => new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout waiting ' + method)), timeout);
    const fn = msg => { if (msg.method === method) { clearTimeout(t); listeners.splice(listeners.indexOf(fn), 1); resolve(msg.params); } };
    listeners.push(fn);
  });

  const page = {
    proc, dir, send, requests,
    async goto(url, wait = 700) {
      const loaded = waitEvent('Page.loadEventFired');
      await send('Page.navigate', { url });
      await loaded;
      await sleep(wait);
    },
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('page exception: ' + JSON.stringify(r.exceptionDetails).slice(0, 800));
      return r.result.value;
    },
    async waitFor(expression, timeout = 8000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        if (await this.eval(`!!(${expression})`)) return true;
        await sleep(120);
      }
      throw new Error('waitFor timeout: ' + expression);
    },
    async click(selector) {
      return this.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('no element ' + ${JSON.stringify(selector)}); el.click(); return true; })()`);
    },
    async resize(width, height) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
      await sleep(250);
    },
    async screenshot(path, { fullPage = false } = {}) {
      const params = { format: 'png' };
      if (fullPage) {
        const m = await send('Page.getLayoutMetrics');
        params.clip = { x: 0, y: 0, width: m.cssContentSize.width, height: m.cssContentSize.height, scale: 1 };
        params.captureBeyondViewport = true;
      }
      const r = await send('Page.captureScreenshot', params);
      writeFileSync(path, Buffer.from(r.data, 'base64'));
    },
    async close() {
      try { await send('Browser.close'); } catch { /* ignore */ }
      try { proc.kill(); } catch { /* ignore */ }
      await sleep(300);
      try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
    },
  };
  return page;
}
