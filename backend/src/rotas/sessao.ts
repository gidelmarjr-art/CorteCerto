import type { FastifyReply, FastifyRequest } from 'fastify';
import { Type as T } from 'typebox';
import type { Banco } from '../banco.ts';
import { producao } from '../config.ts';
import type { Rotas } from '../contexto.ts';
import { ErroApi } from '../erros.ts';
import { Erro, Vazio } from '../esquemas.ts';
import { confereSenha, novoCodigo, resumo } from '../senha.ts';

const COOKIE = 'cortecerto_sessao', DIAS = 7;
// strict: outro site não consegue usar a sessão de quem está logado
const opcoes = { httpOnly: true, sameSite: 'strict', secure: producao, path: '/' } as const;

async function dono(banco: Banco, req: FastifyRequest): Promise<string | undefined> {
  const cookie = req.cookies[COOKIE];
  if (!cookie) return undefined;
  const { rows } = await banco.query<{ email: string }>('select u.email from sessoes s join usuarios u on u.id = s.usuario_id where s.token_hash = $1 and s.expira_em > now()', [resumo(cookie)]);
  return rows[0]?.email;
}
/** Para as rotas que só o painel usa. */
export const soDono = (banco: Banco) => async (req: FastifyRequest, _: FastifyReply) => { if (!(await dono(banco, req))) throw new ErroApi(401, 'Entre no painel para continuar.'); };

export const rotasSessao: Rotas = async (app, { banco }) => {
  const quem = T.Object({ email: T.String() });

  app.post('/sessao', {
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    schema: { tags: ['Sessão'], summary: 'Entrar no painel', body: T.Object({ email: T.String({ maxLength: 120 }), senha: T.String({ maxLength: 200 }) }, { additionalProperties: false }), response: { 200: quem, 401: Erro, 429: Erro } },
  }, async (req, res) => {
    const email = req.body.email.trim().toLowerCase(), { rows: [u] } = await banco.query<{ id: string; senha: string }>('select id, senha from usuarios where email = $1', [email]);
    if (!(await confereSenha(req.body.senha, u?.senha)) || !u) throw new ErroApi(401, 'E-mail ou senha não conferem.');
    const token = novoCodigo();
    await banco.query('delete from sessoes where expira_em <= now()');
    await banco.query("insert into sessoes (token_hash, usuario_id, expira_em) values ($1, $2, now() + make_interval(days => $3))", [resumo(token), u.id, DIAS]);
    res.setCookie(COOKIE, token, { ...opcoes, maxAge: DIAS * 86400 });
    return { email };
  });

  app.get('/sessao', { schema: { tags: ['Sessão'], summary: 'Quem está no painel', response: { 200: quem, 401: Erro } } }, async (req) => {
    const email = await dono(banco, req);
    if (!email) throw new ErroApi(401, 'Entre no painel para continuar.');
    return { email };
  });

  app.delete('/sessao', { schema: { tags: ['Sessão'], summary: 'Sair', response: { 204: Vazio } } }, async (req, res) => {
    const cookie = req.cookies[COOKIE];
    if (cookie) await banco.query('delete from sessoes where token_hash = $1', [resumo(cookie)]);
    return res.clearCookie(COOKIE, opcoes).code(204).send(null);
  });
};
