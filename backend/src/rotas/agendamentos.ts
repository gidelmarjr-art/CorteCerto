import { Type as T } from 'typebox';
import { lerAgenda, type Cadeira } from '../agenda.ts';
import { transacao, type Consulta } from '../banco.ts';
import type { Rotas } from '../contexto.ts';
import { codigoDoBanco, ErroApi, SOBREPOSTO } from '../erros.ts';
import { Agendamento, Data, Erro, Id, NovoAgendamento, Reservado, Status, Vazio, type Agendamento as Marcado } from '../esquemas.ts';
import { novoCodigo, resumo } from '../senha.ts';
import { ehData, FUSO, paraHora, paraMin } from '../tempo.ts';
import { soDono } from './sessao.ts';

const OCUPADO = 'Esse horário acabou de ser preenchido.';
const LER = `select a.id, a.barbeiro_id as "barbeiroId", a.servico_id as "servicoId", s.nome as servico, (extract(epoch from a.fim - a.inicio) / 60)::int as duracao, a.preco,
    a.cliente, a.telefone, a.observacao, to_char(a.inicio at time zone '${FUSO}', 'YYYY-MM-DD"T"HH24:MI') as inicio, a.status,
    coalesce((select json_agg(json_build_object('id', p.id, 'nome', p.nome, 'quantidade', x.quantidade, 'preco', x.preco) order by p.ordem, p.nome) from agendamento_produtos x join produtos p on p.id = x.produto_id where x.agendamento_id = a.id), '[]') as produtos
  from agendamentos a join servicos s on s.id = a.servico_id`;

async function guardarProdutos(t: Consulta, agendamento: string, produtos: readonly { id: string; quantidade: number }[]) {
  if (!produtos.length) return;
  const juntos = new Map<string, number>();
  for (const p of produtos) juntos.set(p.id, Math.min(9, (juntos.get(p.id) ?? 0) + p.quantidade));
  // o preço é o do cadastro, nunca o que o pedido disser
  const { rowCount } = await t.query('insert into agendamento_produtos (agendamento_id, produto_id, quantidade, preco) select $1, p.id, q.quantidade, p.preco from unnest($2::text[], $3::int[]) as q (id, quantidade) join produtos p on p.id = q.id and p.ativo', [agendamento, [...juntos.keys()], [...juntos.values()]]);
  if (rowCount !== juntos.size) throw new ErroApi(422, 'Um dos produtos separados não está mais à venda. Tire-o da lista e tente de novo.');
}

export const rotasAgendamentos: Rotas = async (app, { banco, agora }) => {
  const tags = ['Agendamentos'], onRequest = soDono(banco), umId = T.Object({ id: T.String({ format: 'uuid' }) });

  app.post('/agendamentos', {
    config: { rateLimit: { max: 20, timeWindow: '10 minutes' } },
    schema: { tags, summary: 'Reservar um horário', body: NovoAgendamento, response: { 201: Reservado, 409: Erro, 422: Erro, 429: Erro } },
  }, async (req, res) => {
    const n = req.body, cliente = n.cliente.trim().replace(/\s+/g, ' '), telefone = n.telefone.replace(/\D/g, ''), [data = '', hora = ''] = n.inicio.split('T'), codigo = novoCodigo();
    if (cliente.length < 2 || telefone.length < 10 || telefone.length > 13) throw new ErroApi(422, 'Confira o nome e o telefone.');
    if (!ehData(data)) throw new ErroApi(422, 'Essa data não existe.');

    const feito = await transacao(banco, async (t) => {
      // Quem reserva com o mesmo barbeiro entra em fila aqui. O segundo só lê a agenda depois que o primeiro gravou.
      const { rows: [c] } = await t.query<Cadeira>('select id, folga, (extract(epoch from almoco) / 60)::int as almoco from barbeiros where ativo and id = $1 for no key update', [n.barbeiroId]);
      if (!c) throw new ErroApi(422, 'Barbeiro não encontrado.');
      const { rows: [s] } = await t.query<{ duracao: number; preco: number }>('select duracao, preco from servicos where ativo and id = $1', [n.servicoId]);
      if (!s) throw new ErroApi(422, 'Serviço não encontrado.');
      const vaga = (await lerAgenda(t, agora(), data, data)).de(c, data, s.duracao).find((h) => h.hora === hora);
      if (!vaga) throw new ErroApi(422, 'A casa não atende nesse dia e horário.');
      if (!vaga.livre) throw new ErroApi(409, OCUPADO);

      const { rows: [novo] } = await t.query<{ id: string }>(
        `insert into agendamentos (barbeiro_id, servico_id, cliente, telefone, observacao, inicio, fim, preco, codigo_hash)
         select $1, $2, $3, $4, $5, i, i + make_interval(mins => $7), $8, $9 from (select $6::timestamp at time zone '${FUSO}' as i) q returning id`,
        [n.barbeiroId, n.servicoId, cliente, telefone, n.observacao?.trim() || null, n.inicio, s.duracao, s.preco, resumo(codigo)]);
      if (!novo) throw new Error('O agendamento não foi gravado.');
      await guardarProdutos(t, novo.id, n.produtos ?? []);
      return (await t.query<Marcado>(`${LER} where a.id = $1`, [novo.id])).rows[0]!;
    }).catch((e: unknown) => { throw codigoDoBanco(e) === SOBREPOSTO ? new ErroApi(409, OCUPADO) : e; });
    return res.code(201).send({ ...feito, codigo });
  });

  app.post('/agendamentos/:id/cancelar', {
    schema: { tags, summary: 'Quem reservou cancela, com o código recebido', params: umId, body: T.Object({ codigo: T.String({ maxLength: 60 }) }, { additionalProperties: false }), response: { 204: Vazio, 404: Erro } },
  }, async (req, res) => {
    const { rowCount } = await banco.query("update agendamentos set status = 'cancelado' where id = $1 and codigo_hash = $2 and status in ('confirmado', 'cancelado')", [req.params.id, resumo(req.body.codigo)]);
    if (!rowCount) throw new ErroApi(404, 'Reserva não encontrada.');
    return res.code(204).send(null);
  });

  app.get('/agendamentos/fora-do-horario', {
    onRequest, schema: { tags, summary: 'Quem já marcou e ficou fora do horário da casa ou do barbeiro (painel)', description: 'Acontece quando o dono fecha um dia ou muda uma folga, um almoço ou o expediente depois da reserva.', response: { 200: T.Array(Agendamento), 401: Erro } },
  }, async () => {
    const hoje = agora(), a = await lerAgenda(banco, hoje, hoje.data, '9999-12-30');
    const cadeiras = new Map((await banco.query<Cadeira>('select id, folga, (extract(epoch from almoco) / 60)::int as almoco from barbeiros')).rows.map((c) => [c.id, c]));
    const { rows } = await banco.query<Marcado>(`${LER} where a.status = 'confirmado' and a.fim > $1::timestamp at time zone '${FUSO}' order by a.inicio, a.barbeiro_id`, [`${hoje.data} ${paraHora(hoje.min)}`]);
    return rows.filter((m) => { const c = cadeiras.get(m.barbeiroId), [data = '', hora = ''] = m.inicio.split('T'); return c && !a.cabe(c, data, paraMin(hora), m.duracao); });
  });

  app.get('/agendamentos/:barbeiro_id', {
    onRequest, schema: { tags, summary: 'A agenda de um barbeiro em um dia (painel)', params: T.Object({ barbeiro_id: Id }), querystring: T.Object({ data: Data }), response: { 200: T.Array(Agendamento), 401: Erro, 422: Erro } },
  }, async (req) => {
    const { data } = req.query;
    if (!ehData(data)) throw new ErroApi(422, 'Essa data não existe.');
    return (await banco.query<Marcado>(`${LER} where a.barbeiro_id = $1 and a.inicio >= $2::date::timestamp at time zone '${FUSO}' and a.inicio < ($2::date + 1)::timestamp at time zone '${FUSO}' order by a.inicio`, [req.params.barbeiro_id, data])).rows;
  });

  app.patch('/agendamentos/:id', {
    onRequest, schema: { tags, summary: 'Concluir, marcar falta, cancelar ou voltar atrás (painel)', params: umId, body: T.Object({ status: Status }, { additionalProperties: false }), response: { 204: Vazio, 401: Erro, 404: Erro, 409: Erro } },
  }, async (req, res) => {
    const { rowCount } = await banco.query('update agendamentos set status = $2 where id = $1', [req.params.id, req.body.status])
      .catch((e: unknown) => { throw codigoDoBanco(e) === SOBREPOSTO ? new ErroApi(409, 'Outra pessoa já reservou esse horário.') : e; });
    if (!rowCount) throw new ErroApi(404, 'Agendamento não encontrado.');
    return res.code(204).send(null);
  });
};
