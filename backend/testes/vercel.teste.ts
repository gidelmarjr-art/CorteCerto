/* A Vercel não deixa o servidor abrir a porta: ela troca o "listen" do Node, guarda o servidor e só manda pedidos quando index.ts termina de carregar.
   O "npm start" não passa por isso, então este arquivo liga o servidor do jeito dela. Fica separado porque troca o "listen" do processo inteiro. */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

test('na Vercel, o servidor termina de ligar e responde', async () => {
  Object.assign(process.env, { VERCEL: '1', CHAVE_DO_SITE: 'chave-so-do-teste' });
  const abrir = http.Server.prototype.listen, { promise: guardado, resolve: guardar } = Promise.withResolvers<http.Server>();
  http.Server.prototype.listen = function (this: http.Server) { http.Server.prototype.listen = abrir; guardar(this); return this; } as typeof abrir;
  const prazo = <T>(p: Promise<T>, frase: string) => Promise.race([p, new Promise<never>((_, falha) => setTimeout(falha, 8000, new Error(frase)).unref())]);

  await prazo(import('../index.ts'), 'index.ts não termina de carregar: alguém está esperando o "listen"');
  const servidor = await prazo(guardado, 'index.ts terminou sem chamar o "listen"');
  const porta = http.createServer((req, res) => void servidor.emit('request', req, res));
  await new Promise<void>((pronto) => void porta.listen(0, '127.0.0.1', pronto));
  try {
    const pedir = (rota: string) => fetch(`http://127.0.0.1:${(porta.address() as AddressInfo).port}${rota}`, { headers: { connection: 'close' }, signal: AbortSignal.timeout(8000) });
    const saude = await pedir('/saude');
    assert.deepEqual([saude.status, await saude.json()], [200, { ok: true }]);
    assert.equal((await pedir('/docs')).status, 404); // na internet, a página das rotas não abre
  } finally { porta.close(); }
});
