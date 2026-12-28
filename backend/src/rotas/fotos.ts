/* As fotos que o dono envia pelo painel. Ficam no banco, junto do cadastro: valem em qualquer hospedagem e entram na mesma cópia de segurança.
   O painel já manda a foto reduzida; aqui só entra imagem de verdade e dentro do limite. */
import { createHash } from 'node:crypto';
import { Type as T } from 'typebox';
import type { Rotas } from '../contexto.ts';
import { ErroApi } from '../erros.ts';
import { Erro } from '../esquemas.ts';
import { soDono } from './sessao.ts';

const LIMITE = 2_000_000;
/** O tipo vem dos primeiros bytes, não do que o pedido diz ser. */
function tipoDe(b: Buffer): string | undefined {
  const texto = (de: number, ate: number) => b.toString('latin1', de, ate);
  if (texto(0, 4) === 'RIFF' && texto(8, 12) === 'WEBP') return 'image/webp';
  if (texto(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (texto(0, 3) === '\xff\xd8\xff') return 'image/jpeg';
  return undefined;
}

export const rotasFotos: Rotas = async (app, { banco }) => {
  const tags = ['Fotos'];
  app.addContentTypeParser(['image/webp', 'image/jpeg', 'image/png'], { parseAs: 'buffer', bodyLimit: LIMITE }, (_, corpo, pronto) => pronto(null, corpo));

  app.post('/fotos', {
    onRequest: soDono(banco), bodyLimit: LIMITE,
    schema: { tags, summary: 'Guardar uma foto', description: 'O corpo é a própria imagem, em WebP, JPEG ou PNG. A resposta é o endereço para usar em "foto".', consumes: ['image/webp', 'image/jpeg', 'image/png'], response: { 201: T.Object({ foto: T.String() }), 401: Erro, 413: Erro, 422: Erro } },
  }, async (req, res) => {
    const dados = req.body, tipo = Buffer.isBuffer(dados) ? tipoDe(dados) : undefined;
    if (!Buffer.isBuffer(dados) || !tipo) throw new ErroApi(422, 'Esse arquivo não é uma foto. Use JPG, PNG ou WebP.');
    const id = createHash('sha256').update(dados).digest('hex').slice(0, 32);
    await banco.query('insert into fotos (id, tipo, dados) values ($1, $2, $3) on conflict (id) do update set enviada_em = now()', [id, tipo, dados]);
    // some com o que foi enviado há mais de uma semana e ninguém usa
    await banco.query(`delete from fotos f where enviada_em < now() - interval '7 days'
      and not exists (select from barbeiros where foto = '/fotos/' || f.id) and not exists (select from produtos where foto = '/fotos/' || f.id or solo = '/fotos/' || f.id)`);
    return res.code(201).send({ foto: `/fotos/${id}` });
  });

  app.get('/fotos/:id', { schema: { tags, summary: 'Ver uma foto', params: T.Object({ id: T.String({ pattern: '^[0-9a-f]{32}$' }) }) } }, async (req, res) => {
    const { rows: [f] } = await banco.query<{ tipo: string; dados: Buffer }>('select tipo, dados from fotos where id = $1', [(req.params as { id: string }).id]);
    if (!f) throw new ErroApi(404, 'Foto não encontrada.');
    // o endereço muda junto com o conteúdo: quem já baixou não precisa pedir de novo, e a hospedagem guarda uma cópia perto de quem acessa (s-maxage)
    return res.type(f.tipo).header('cache-control', 'public, max-age=31536000, s-maxage=31536000, immutable').header('x-content-type-options', 'nosniff').send(f.dados);
  });
};
