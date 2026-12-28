/* A entrada da Vercel: precisa ter este nome, ficar aqui, importar o fastify e ser a única assim (um src/app.ts, por exemplo, disputaria o lugar). Ela não abre porta: a Vercel chama esta função a cada pedido.
   Nada espera ao carregar o arquivo; se algo falhar ao ligar, o motivo vai para o log e quem pediu recebe um erro, em vez de ficar esperando. */
import 'fastify';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { criarApp } from './src/aplicacao.ts';
import { criarBanco } from './src/banco.ts';
import { urlDoBanco } from './src/config.ts';

async function ligar() {
  const app = await criarApp({ banco: criarBanco(urlDoBanco()) });
  await app.ready();
  return app;
}
let app: ReturnType<typeof ligar> | undefined;

export default async function atender(req: IncomingMessage, res: ServerResponse) {
  try {
    (await (app ??= ligar())).routing(req, res);
  } catch (e) {
    app = undefined; // o próximo pedido tenta ligar de novo
    console.error('O servidor não ligou:', e);
    res.writeHead(500, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify({ erro: 'O servidor não ligou. O motivo está no log.' }));
  }
}
