import { Type as T } from 'typebox';
import { lerAgenda, type Cadeira } from '../agenda.ts';
import { transacao, type Consulta } from '../banco.ts';
import type { Rotas } from '../contexto.ts';
import { ErroApi } from '../erros.ts';
import { Data, Erro, FecharDias, Funcionamento, Id, ListaDeHorarios, MudaFuncionamento, Vagas, Vazio } from '../esquemas.ts';
import { diasEntre, ehData, paraHora, paraMin, somaDias } from '../tempo.ts';
import { soDono } from './sessao.ts';

const CADEIRA = 'select id, folga, (extract(epoch from almoco) / 60)::int as almoco from barbeiros where ativo';
async function cadeira(db: Consulta, id: string): Promise<Cadeira> {
  const { rows: [c] } = await db.query<Cadeira>(`${CADEIRA} and id = $1`, [id]);
  if (!c) throw new ErroApi(404, 'Barbeiro não encontrado.');
  return c;
}
async function duracao(db: Consulta, servico: string | undefined): Promise<number | undefined> {
  if (!servico) return undefined;
  const { rows: [s] } = await db.query<{ duracao: number }>('select duracao from servicos where ativo and id = $1', [servico]);
  if (!s) throw new ErroApi(404, 'Serviço não encontrado.');
  return s.duracao;
}

/** O horário da casa, as regras de reserva e os dias fechados a partir de uma data. */
export async function lerFuncionamento(db: Consulta, desde: string) {
  const [semana, fechados, regras] = await Promise.all([
    db.query<{ dia: number; abre: string; fecha: string }>('select dia, abre::text, fecha::text from funcionamento'),
    db.query<{ data: string }>('select data::text from dias_fechados where data >= $1 order by data', [desde]),
    db.query<{ passo: number; diasAbertos: number; antecedencia: number }>('select passo, dias_abertos as "diasAbertos", antecedencia from regras'),
  ]);
  const faixas = new Map(semana.rows.map((s) => [s.dia, [paraMin(s.abre), paraMin(s.fecha)] as [number, number]])), r = regras.rows[0];
  if (!r) throw new Error('A tabela regras está vazia. Rode "npm run preparar".');
  return { horarios: Object.fromEntries(Array.from({ length: 7 }, (_, d) => [d, faixas.get(d) ?? null])), fechados: fechados.rows.map((f) => f.data), ...r };
}

export const rotasAgenda: Rotas = async (app, { banco, agora }) => {
  const tags = ['Horários'], onRequest = soDono(banco);

  app.get('/funcionamento', { schema: { tags, summary: 'Quando a casa abre e as regras de reserva', response: { 200: Funcionamento } } }, () => lerFuncionamento(banco, agora().data));

  app.put('/funcionamento', { onRequest, schema: { tags, summary: 'Mudar o horário da casa e as regras de reserva', description: 'Vale para reservas novas. Quem já marcou continua marcado: veja /agendamentos/fora-do-horario.', body: MudaFuncionamento, response: { 204: Vazio, 401: Erro, 422: Erro } } }, async (req, res) => {
    const { horarios, passo, diasAbertos, antecedencia } = req.body, dias = Object.entries(horarios).flatMap(([dia, f]) => (f ? [{ dia: Number(dia), abre: f[0], fecha: f[1] }] : []));
    if (!dias.length) throw new ErroApi(422, 'A casa precisa abrir ao menos um dia da semana.');
    if (dias.some((d) => d.fecha <= d.abre)) throw new ErroApi(422, 'A hora de fechar precisa vir depois da hora de abrir.');
    await transacao(banco, async (t) => {
      await t.query('update regras set passo = $1, dias_abertos = $2, antecedencia = $3', [passo, diasAbertos, antecedencia]);
      await t.query('delete from funcionamento');
      for (const d of dias) await t.query('insert into funcionamento (dia, abre, fecha) values ($1, $2, $3)', [d.dia, paraHora(d.abre), paraHora(d.fecha)]);
    });
    return res.code(204).send(null);
  });

  app.post('/dias-fechados', { onRequest, schema: { tags, summary: 'Fechar um dia ou um período', body: FecharDias, response: { 204: Vazio, 401: Erro, 422: Erro } } }, async (req, res) => {
    const { data, ate = data } = req.body;
    if (!ehData(data) || !ehData(ate)) throw new ErroApi(422, 'Essa data não existe.');
    if (data < agora().data) throw new ErroApi(422, 'Esse dia já passou.');
    const n = diasEntre(data, ate) + 1;
    if (n < 1) throw new ErroApi(422, 'O último dia precisa vir depois do primeiro.');
    if (n > 90) throw new ErroApi(422, 'Feche no máximo 90 dias por vez.');
    await banco.query('insert into dias_fechados (data, motivo) select $1::date + i, $3 from generate_series(0, $2::int - 1) as i on conflict (data) do update set motivo = excluded.motivo', [data, n, req.body.motivo.trim()]);
    return res.code(204).send(null);
  });

  app.delete('/dias-fechados/:data', { onRequest, schema: { tags, summary: 'Voltar a abrir um dia ou um período', params: T.Object({ data: Data }), querystring: T.Object({ ate: T.Optional(Data) }), response: { 204: Vazio, 401: Erro, 404: Erro, 422: Erro } } }, async (req, res) => {
    const { data } = req.params, { ate = data } = req.query;
    if (!ehData(data) || !ehData(ate)) throw new ErroApi(422, 'Essa data não existe.');
    const { rowCount } = await banco.query('delete from dias_fechados where data between $1 and $2', [data, ate]);
    if (!rowCount) throw new ErroApi(404, 'Esse dia não estava fechado.');
    return res.code(204).send(null);
  });

  app.get('/barbeiros/:id/horarios', {
    schema: { tags, summary: 'Os horários de um barbeiro em um dia', params: T.Object({ id: Id }), querystring: T.Object({ data: Data, servico: T.Optional(Id) }), response: { 200: ListaDeHorarios, 404: Erro, 422: Erro } },
  }, async (req) => {
    const { data, servico } = req.query;
    if (!ehData(data)) throw new ErroApi(422, 'Essa data não existe.');
    const [c, dura, a] = await Promise.all([cadeira(banco, req.params.id), duracao(banco, servico), lerAgenda(banco, agora(), data, data)]);
    return a.de(c, data, dura);
  });

  app.get('/vagas', {
    schema: { tags, summary: 'Tudo o que está livre, de hoje ao último dia aberto', description: 'Sem barbeiro, cada hora traz uma pessoa livre, e cada dia começa por uma cadeira diferente.', querystring: T.Object({ servico: T.Optional(Id), barbeiro: T.Optional(Id) }), response: { 200: Vagas, 404: Erro } },
  }, async (req) => {
    const { servico, barbeiro } = req.query;
    const [quem, dura, a] = await Promise.all([barbeiro ? cadeira(banco, barbeiro).then((c) => [c]) : banco.query<Cadeira>(`${CADEIRA} order by ordem, nome`).then((r) => r.rows), duracao(banco, servico), lerAgenda(banco, agora())]);
    return Object.fromEntries(Array.from({ length: a.regras.diasAbertos + 1 }, (_, i) => {
      const data = somaDias(a.agora.data, i), vez = i % (quem.length || 1), dia: Record<string, string> = {};
      for (const c of [...quem.slice(vez), ...quem.slice(0, vez)]) for (const h of a.de(c, data, dura)) if (h.livre) dia[h.hora] ??= c.id;
      return [data, Object.fromEntries(Object.entries(dia).sort(([x], [y]) => x.localeCompare(y)))];
    }));
  });
};
