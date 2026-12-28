/* node compartilhar.mjs [endereço]  ->  ../public/img/compartilhar.jpg (1200 x 630)
   Fotografa a abertura do site no ar, sem o topo e sem os textos, com o nome no centro. */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const url = process.argv[2] ?? 'http://localhost:3200/', espera = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', perfil = mkdtempSync(join(tmpdir(), 'compartilhar-'));
const c = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
try {
  let porta;
  for (let i = 0; i < 100 && !porta; i++) { await espera(100); try { porta = readFileSync(join(perfil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  const aba = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(aba.webSocketDebuggerUrl), respostas = new Map();
  await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = erro; });
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); respostas.get(m.id)?.(m); };
  let n = 0;
  const manda = (method, params = {}) => new Promise((ok, erro) => { const id = ++n; respostas.set(id, (m) => (m.error ? erro(new Error(m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params })); });
  await manda('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
  const { errorText } = await manda('Page.navigate', { url });
  if (errorText) throw new Error(`${url}: ${errorText}`);
  await espera(5000); // a entrada (logo e cortina) leva cerca de 2,5 s
  await manda('Runtime.evaluate', { expression: `document.head.insertAdjacentHTML('beforeend','<style>.topo,.canto-1,.canto-2,nextjs-portal{display:none!important}.abertura{--letra:300px!important;--eixo:795px!important;--meio:50%!important;--alto:596px!important}::-webkit-scrollbar{display:none}</style>')` });
  await espera(300);
  const { data } = await manda('Page.captureScreenshot', { format: 'png' });
  const i = await sharp(Buffer.from(data, 'base64')).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile(join(import.meta.dirname, '..', 'public', 'img', 'compartilhar.jpg'));
  console.log(`compartilhar.jpg ${i.width}x${i.height}, ${Math.round(i.size / 1024)} kB`);
} finally {
  const saiu = new Promise((r) => c.on('exit', r)); c.kill(); await saiu;
  try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
}
process.exit();
