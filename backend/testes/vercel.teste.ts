/* Na Vercel ninguém abre porta: ela carrega o index.ts e chama a função dele a cada pedido. Aqui o servidor liga desse mesmo jeito. */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

test('na Vercel, a entrada carrega na hora, não abre porta e responde', async () => {
  const banco = process.env.DATABASE_URL;
  Object.assign(process.env, { VERCEL: '1', CHAVE_DO_SITE: 'chave-so-do-teste' });
  const abrir = http.Server.prototype.listen;
  http.Server.prototype.listen = () => { throw new Error('a entrada da Vercel não pode abrir porta'); };
  const { default: atender } = await Promise.race([import('../index.ts'), new Promise<never>((_, falha) => setTimeout(falha, 8000, new Error('index.ts não termina de carregar')).unref())]);

  const visitante = `198.51.100.${Math.ceil(Math.random() * 250)}`; // sorteado, para testes seguidos não esbarrarem no limite de tentativas
  const vercel = http.createServer((req, res) => void atender(req, res));
  http.Server.prototype.listen = abrir;
  await new Promise<void>((pronto) => void vercel.listen(0, '127.0.0.1', pronto));
  const pedir = async (rota: string, corpo?: object) => {
    const r = await fetch(`http://127.0.0.1:${(vercel.address() as AddressInfo).port}${rota}`, { method: corpo ? 'POST' : 'GET', body: corpo && JSON.stringify(corpo), headers: { connection: 'close', 'content-type': 'application/json', 'x-cortecerto-chave': 'chave-so-do-teste', 'x-cortecerto-visitante': visitante }, signal: AbortSignal.timeout(8000) });
    return [r.status, await r.json()] as [number, { erro?: string }];
  };
  try {
    // sem uma variável, avisa em vez de deixar esperando, e se recupera quando ela aparece
    delete process.env.DATABASE_URL;
    assert.deepEqual(await pedir('/saude'), [500, { erro: 'O servidor não ligou. O motivo está no log.' }]);
    process.env.DATABASE_URL = banco;
    assert.deepEqual(await pedir('/saude'), [200, { ok: true }]);
    assert.equal((await pedir('/docs'))[0], 404); // na internet, a página das rotas não abre
    assert.equal((await pedir('/sessao', { email: 'ninguem@teste.test', senha: 'nao-e-essa' }))[0], 401); // o corpo do pedido chega inteiro
  } finally { vercel.close(); }
});
