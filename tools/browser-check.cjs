// 本地验收驱动：发送真实 CDP 输入；read 仅供只读观察，不修改游戏状态。
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.FIRELINE_QA_OUT ? path.resolve(process.env.FIRELINE_QA_OUT) : path.join(__dirname, 'shots', 'debug-teams-respawn');
const QA_PORT = Number(process.env.FIRELINE_QA_PORT || 8187);
const CDP_PORT = Number(process.env.FIRELINE_CDP_PORT || 9487);
const KEYS = { Escape: [27, 'Escape'], Tab: [9, 'Tab'], Space: [32, ' '], ShiftLeft: [16, 'Shift'], ControlLeft: [17, 'Control'], Enter: [13, 'Enter'], Backspace: [8, 'Backspace'], ArrowUp: [38, 'ArrowUp'], ArrowDown: [40, 'ArrowDown'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'], F2: [113, 'F2'], Home: [36, 'Home'], End: [35, 'End'] };
function keyInfo(code) {
  if (KEYS[code]) return KEYS[code];
  if (/^Key[A-Z]$/.test(code)) return [code.charCodeAt(3), code.slice(3).toLowerCase()];
  if (/^Digit[0-9]$/.test(code)) return [code.charCodeAt(5), code.slice(5)];
  throw Error('不支持的按键：' + code);
}
if (process.argv.includes('--self-test')) {
  const assert = require('node:assert/strict');
  assert.deepEqual(keyInfo('F2'), [113, 'F2']);
  assert.deepEqual(keyInfo('KeyW'), [87, 'w']);
  assert.deepEqual(keyInfo('Digit1'), [49, '1']);
  assert.throws(() => keyInfo('bad'));
  console.log('浏览器驱动按键自检：4/4 通过');
} else main().catch(e => { console.error(e); process.exitCode = 1; });

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'fireline-debug-qa-'));
  let ws, chrome, seq = 0, mouse = { x: 640, y: 400 }, closing = false;
  const pending = new Map(), errors = [];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const record = (type, data) => fs.appendFileSync(path.join(OUT, 'browser.jsonl'), JSON.stringify({ at: new Date().toISOString(), type, data }) + '\n');
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP 超时：' + method)); }, 15000);
      pending.set(id, m => { clearTimeout(timer); m.error ? reject(Error(JSON.stringify(m.error))) : resolve(m.result); });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async function read(expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  async function action(a) {
    if (a.type === 'read') return read(a.expression);
    if (a.type === 'key') {
      const [vk, key] = keyInfo(a.code);
      return send('Input.dispatchKeyEvent', { type: a.down === false ? 'keyUp' : 'keyDown', code: a.code, key, windowsVirtualKeyCode: vk, modifiers: a.modifiers || 0 });
    }
    if (a.type === 'press') { await action({ ...a, type: 'key' }); await sleep(60); return action({ ...a, type: 'key', down: false }); }
    if (a.type === 'text') return send('Input.insertText', { text: String(a.text) });
    if (a.type === 'mouse') {
      mouse = { x: a.x ?? mouse.x + (a.dx || 0), y: a.y ?? mouse.y + (a.dy || 0) };
      return send('Input.dispatchMouseEvent', { type: a.event || 'mouseMoved', ...mouse, button: a.button || 'none', buttons: a.buttons || 0, clickCount: a.event && a.event !== 'mouseMoved' ? 1 : undefined });
    }
    if (a.type === 'click') {
      let { x, y } = a;
      if (a.selector) {
        const p = await read(`(()=>{const e=document.querySelector(${JSON.stringify(a.selector)});if(!e)throw Error('找不到控件');const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;if(r.width<=0||r.height<=0||!e.contains(document.elementFromPoint(x,y)))throw Error('控件不可见或被遮挡');return {x,y}})()`);
        ({ x, y } = p);
      }
      await action({ type: 'mouse', x, y });
      await action({ type: 'mouse', x, y, event: 'mousePressed', button: a.button || 'left', buttons: a.button === 'right' ? 2 : 1 });
      await sleep(50);
      return action({ type: 'mouse', x, y, event: 'mouseReleased', button: a.button || 'left' });
    }
    if (a.type === 'wheel') return send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: a.x || 640, y: a.y || 400, deltaX: 0, deltaY: a.deltaY });
    if (a.type === 'wait') { await sleep(Math.min(15000, Math.max(0, a.ms))); return { waited: a.ms }; }
    if (a.type === 'viewport') return send('Emulation.setDeviceMetricsOverride', { width: a.width, height: a.height, deviceScaleFactor: 1, mobile: false });
    if (a.type === 'nativeViewport') return send('Emulation.clearDeviceMetricsOverride');
    if (a.type === 'reload') return send('Page.reload');
    if (a.type === 'errors') return errors;
    if (a.type === 'shot') {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(OUT, a.name.replace(/[^a-z0-9_-]/gi, '') + '.png');
      fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file;
    }
    throw Error('未知操作');
  }
  const server = http.createServer(async (req, res) => {
    try {
      if (req.url === '/__qa' && req.method === 'POST') {
        let data = ''; for await (const c of req) { data += c; if (data.length > 100000) throw Error('请求过大'); }
        const actions = JSON.parse(data), out = [];
        for (const a of Array.isArray(actions) ? actions : [actions]) { record('action', a); const result = await action(a); record('result', { type: a.type, result }); out.push(result); }
        res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(out)); return;
      }
      const local = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = path.resolve(ROOT, '.' + (local === '/' ? '/index.html' : local));
      if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
      res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html;charset=utf-8' : 'application/octet-stream'); res.end(fs.readFileSync(file));
    } catch (e) { record('driverError', e.message); res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: e.message })); }
  });
  async function close() {
    if (closing) return; closing = true;
    if (ws) ws.close(); if (chrome) chrome.kill(); server.close();
    await sleep(500); fs.rmSync(profile, { recursive: true, force: true });
  }
  process.on('SIGTERM', () => close().then(() => process.exit()));
  process.on('SIGINT', () => close().then(() => process.exit()));
  try {
    await new Promise((r, j) => { server.once('error', j); server.listen(QA_PORT, '127.0.0.1', r); });
    chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [...(process.argv.includes('--visible') ? [] : ['--headless=new']), '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1280,800', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=' + CDP_PORT, '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
    for (let i = 0; i < 60 && !ws; i++) {
      await sleep(100);
      try {
        const pages = await (await fetch('http://127.0.0.1:' + CDP_PORT + '/json')).json();
        const page = pages.find(p => p.type === 'page');
        if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); }); }
      } catch { ws = null; }
    }
    if (!ws) throw Error('Chrome 未启动');
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { const cb = pending.get(m.id); pending.delete(m.id); cb(m); }
      else if (['Runtime.exceptionThrown', 'Runtime.consoleAPICalled', 'Log.entryAdded'].includes(m.method)) {
        record(m.method, m.params);
        if (m.method === 'Runtime.exceptionThrown' || m.params.type === 'error' || m.params.entry?.level === 'error') errors.push({ method: m.method, data: m.params });
      }
    });
    await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
    // Chrome's emulated root document rejects pointer lock; visible input QA uses its native viewport.
    if (!process.argv.includes('--visible') && !process.argv.includes('--native-viewport')) await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + QA_PORT + '/'  });
    console.log('验收驱动已启动：http://127.0.0.1:' + QA_PORT + '/__qa；证据目录：' + OUT);
  } catch (e) { await close(); throw e; }
}
