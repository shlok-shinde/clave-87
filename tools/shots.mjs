// Portfolio shots at 1600x1200 from a running local server: node tools/shots.mjs http://localhost:8787
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
const base = process.argv[2] || 'http://localhost:8787', W = 1600, H = 1200, port = 9333;
const chrome = spawn('chromium', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'shots-'))}`, '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; for (let i = 0; i < 40 && !ws; i++) { await sleep(250); try { const t = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const pg = t.find((x) => x.type === 'page'); if (pg) ws = pg.webSocketDebuggerUrl; } catch {} }
const sock = new WebSocket(ws); await new Promise((r) => (sock.onopen = r));
let id = 0; const pend = new Map(); sock.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); sock.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const ev = (expr) => send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true });
const shots = [
  ['01-hero', '/', ''],
  ['02-keystroke-actuation', '/', "const s=document.getElementById('keystroke'); scrollTo(0,s.offsetTop+innerHeight*1.02);"],
  ['03-keystroke-bottom-out', '/', "const s=document.getElementById('keystroke'); scrollTo(0,s.offsetTop+innerHeight*2.3);"],
  ['04-case-dimensions', '/', "const s=document.querySelector('.case'); scrollTo(0,s.offsetTop);"],
  ['05-exploded-assembly', '/', "const s=document.getElementById('stack'); scrollTo(0,s.offsetTop+innerHeight*2.9);"],
  ['06-details', '/', "const s=document.querySelector('.details'); scrollTo(0,s.offsetTop);"],
  ['07-clave-key', '/', "const s=document.getElementById('clave-key'); scrollTo(0,s.offsetTop); await new Promise(r=>setTimeout(r,900)); s.querySelector('[data-action=\"map-mic\"]').click(); await new Promise(r=>setTimeout(r,400)); s.querySelector('[data-action=\"press\"]').click();"],
  ['08-sound-lab', '/', "const s=document.getElementById('lab'); scrollTo(0,s.offsetTop); await new Promise(r=>setTimeout(r,900)); s.querySelector('[data-action=\"plate-brass\"]').click();"],
  ['09-pricing', '/', "const s=document.querySelector('.slip'); scrollTo(0,s.offsetTop);"],
  ['10-drawings-ga', '/drawings/', "const s=document.getElementById('sheet-01'); scrollTo(0,s.offsetTop-40);"],
  ['11-drawings-switch', '/drawings/', "const s=document.getElementById('sheet-02'); scrollTo(0,s.offsetTop-40);"],
  ['12-order', '/order/', ''],
];
for (const [name, path, js] of shots) {
  await send('Page.navigate', { url: base + path + '?shot=1' }); await sleep(3500);
  await ev("try{localStorage.setItem('motion','on')}catch(e){}; document.querySelector('.xhair')?.remove(); " + js); await sleep(3800);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`shots/${name}.png`, Buffer.from(data, 'base64')); console.log('shot', name);
}
sock.close(); chrome.kill();
