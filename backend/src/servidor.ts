/* O servidor do computador e de hospedagens comuns: abre uma porta e fica ligado. Na Vercel, a entrada é o index.ts. */
import { criarApp } from './aplicacao.ts';
import { criarBanco } from './banco.ts';
import { porta, producao, urlDoBanco } from './config.ts';
import { migrar } from './tarefas/migrar.ts';

const banco = criarBanco(urlDoBanco());
await migrar(banco);
const app = await criarApp({ banco });
await app.listen({ port: porta, host: producao ? '0.0.0.0' : 'localhost' });
console.log(`CorteCerto no ar em http://localhost:${porta}${producao ? '' : ', rotas em /docs'}`);

// termina os pedidos em andamento antes de sair
for (const sinal of ['SIGINT', 'SIGTERM'] as const) process.once(sinal, () => { void app.close().then(() => banco.end()).then(() => process.exit(0)); });
