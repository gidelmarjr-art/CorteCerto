import { criarApp } from './app.ts';
import { criarBanco } from './banco.ts';
import { naVercel, porta, producao, urlDoBanco } from './config.ts';
import { migrar } from './tarefas/migrar.ts';

const banco = criarBanco(urlDoBanco());
// na Vercel isso acontece ao publicar (veja vercel.json), para não repetir a cada cópia que liga
if (!naVercel) await migrar(banco);
const app = await criarApp({ banco });
// sem "await": a Vercel guarda o servidor em vez de abrir a porta, e só segue quando este arquivo termina. Esperar aqui trava tudo.
void app.listen({ port: porta, host: producao ? '0.0.0.0' : 'localhost' }).then(() => console.log(`CorteCerto no ar em http://localhost:${porta}${producao ? '' : ', rotas em /docs'}`));

// termina os pedidos em andamento antes de sair
for (const sinal of ['SIGINT', 'SIGTERM'] as const) process.once(sinal, () => { void app.close().then(() => banco.end()).then(() => process.exit(0)); });
