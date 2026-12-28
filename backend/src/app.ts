import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import Fastify, { type FastifyError } from 'fastify';
import type { Banco } from './banco.ts';
import { chaveDoSite, producao } from './config.ts';
import { ErroApi } from './erros.ts';
import { conferirSite, contagemNoBanco, quemPede } from './limites.ts';
import { rotasAgenda } from './rotas/agenda.ts';
import { rotasAgendamentos } from './rotas/agendamentos.ts';
import { rotasCadastros } from './rotas/cadastros.ts';
import { rotasFotos } from './rotas/fotos.ts';
import { rotasSessao } from './rotas/sessao.ts';
import { agora as agoraDeVerdade, type Momento } from './tempo.ts';

export async function criarApp({ banco, agora = agoraDeVerdade, limites = true, log = true }: { banco: Banco; agora?: () => Momento; limites?: boolean; log?: boolean }) {
  chaveDoSite(); // em produção, sem ela, nem sobe
  const app = Fastify({
    logger: log && { level: producao ? 'info' : 'warn' },
    bodyLimit: 32 * 1024,
    // campo a mais ou tipo errado é erro de quem chamou, não algo para consertar em silêncio
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false, multipleOfPrecision: 6 } }, // sem a precisão, 19,99 não passaria como múltiplo de 0,01
  }).withTypeProvider<TypeBoxTypeProvider>();

  app.setErrorHandler((e: FastifyError | ErroApi, req, res) => {
    if (e instanceof ErroApi) return res.code(e.status).send({ erro: e.message });
    if (e.validation) return res.code(422).send({ erro: `Confira os dados enviados: ${e.message}.` });
    if (e.statusCode === 429) return res.code(429).send({ erro: 'Muitas tentativas seguidas. Espere um pouco e tente de novo.' });
    if (e.statusCode === 413) return res.code(413).send({ erro: 'O arquivo é grande demais.' });
    if (e.statusCode && e.statusCode < 500) return res.code(e.statusCode).send({ erro: 'Pedido inválido.' });
    req.log.error(e);
    return res.code(500).send({ erro: 'Algo deu errado do nosso lado. Tente de novo em instantes.' });
  });
  app.setNotFoundHandler((_, res) => res.code(404).send({ erro: 'Essa rota não existe.' }));
  // a agenda muda a toda hora e o painel tem dados de clientes: ninguém no caminho guarda cópia
  app.addHook('onSend', async (_, res) => { if (!res.hasHeader('cache-control')) res.header('cache-control', 'no-store'); });

  app.addHook('onRequest', conferirSite);

  await app.register(cookie);
  if (limites) await app.register(rateLimit, { global: false, store: contagemNoBanco(banco), keyGenerator: quemPede });
  if (!producao) {
    await app.register(swagger, { openapi: { info: { title: 'CorteCerto', version: '0.1.0', description: 'As rotas da barbearia. Para testar as do dono, use antes "Entrar no painel".' } } });
    await app.register(swaggerUi, { routePrefix: '/docs' });
  }

  const contexto = { banco, agora };
  await app.register(rotasCadastros, contexto);
  await app.register(rotasAgenda, contexto);
  await app.register(rotasAgendamentos, contexto);
  await app.register(rotasFotos, contexto);
  await app.register(rotasSessao, contexto);
  app.get('/saude', { schema: { hide: true } }, async () => { await banco.query('select 1'); return { ok: true }; });
  return app;
}
