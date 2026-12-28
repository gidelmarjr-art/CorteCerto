import { Type as T } from 'typebox';
import { lerAgenda, type Cadeira } from '../agenda.ts';
import type { Consulta } from '../banco.ts';
import type { Rotas } from '../contexto.ts';
import { ErroApi } from '../erros.ts';
import { Data, Erro, Funcionamento, Id, ListaDeHorarios, Vagas } from '../esquemas.ts';
import { ehData, paraMin, somaDias } from '../tempo.ts';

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

export const rotasAgenda: Rotas = async (app, { banco, agora }) => {
  const tags = ['Horários'];

  app.get('/funcionamento', { schema: { tags, summary: 'Quando a casa abre e as regras de reserva', response: { 200: Funcionamento } } }, async () => {
    const [semana, fechados, regras] = await Promise.all([
      banco.query<{ dia: number; abre: string; fecha: string }>('select dia, abre::text, fecha::text from funcionamento'),
      banco.query<{ data: string }>('select data::text from dias_fechados where data >= $1 order by data', [agora().data]),
      banco.query<{ passo: number; diasAbertos: number; antecedencia: number }>('select passo, dias_abertos as "diasAbertos", antecedencia from regras'),
    ]);
    const faixas = new Map(semana.rows.map((s) => [s.dia, [paraMin(s.abre), paraMin(s.fecha)] as [number, number]])), r = regras.rows[0];
    if (!r) throw new Error('A tabela regras está vazia. Rode "npm run preparar".');
    return { horarios: Object.fromEntries(Array.from({ length: 7 }, (_, d) => [d, faixas.get(d) ?? null])), fechados: fechados.rows.map((f) => f.data), ...r };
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
