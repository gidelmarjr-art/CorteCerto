/* node render.mjs item[,item] [largura] [amostras] [segundos]  ->  saida/<item>.png
   Abre o Chrome sem janela, um item por vez, e fecha ao terminar. */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const raiz = import.meta.dirname, [lista = 'tesoura', w = 1200, spp = 0, seg = 50] = process.argv.slice(2);
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
mkdirSync(join(raiz, 'saida'), { recursive: true });
let fim;
const srv = createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/salvar') {
    const p = []; req.on('data', (d) => p.push(d)).on('end', () => {
      res.end(); const item = u.searchParams.get('item').replace(/[^a-z-]/g, ''), erro = u.searchParams.get('erro');
      if (erro) console.log(`${item}: ERRO ${erro}`); else { writeFileSync(join(raiz, 'saida', `${item}.png`), Buffer.concat(p)); console.log(`${item}: ${u.searchParams.get('info')}`); }
      fim?.();
    }); return;
  }
  const f = join(raiz, normalize(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!f.startsWith(raiz) || !existsSync(f)) { if (!f.endsWith('.ico')) console.log('404', u.pathname); return res.writeHead(404).end(); }
  res.writeHead(200, { 'content-type': tipos[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.on('listening', ok));
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
for (const item of lista.split(',')) {
  const perfil = mkdtempSync(join(tmpdir(), 'estudio-'));
  const c = spawn(chrome, ['--headless=new', `--user-data-dir=${perfil}`, '--no-first-run', '--enable-gpu', '--use-angle=d3d11', '--enable-unsafe-webgpu', '--enable-features=WebGPU', '--force_high_performance_gpu', '--ignore-gpu-blocklist', `http://127.0.0.1:${srv.address().port}/?item=${item}&w=${w}&spp=${spp}&seg=${seg}`], { stdio: 'ignore' });
  const ok = await Promise.race([new Promise((r) => (fim = () => r(true))), new Promise((r) => setTimeout(() => r(false), (+seg + 25) * 1000))]);
  if (!ok) console.log(`${item}: passou do tempo`);
  const saiu = new Promise((r) => c.on('exit', r)); c.kill(); await saiu;
  try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
}
srv.close(); process.exit();
