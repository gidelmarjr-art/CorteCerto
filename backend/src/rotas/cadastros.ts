/* Barbeiros, serviços e produtos têm as mesmas cinco rotas. Listar é público; o resto é do dono.
   Tirar não apaga: some do site e continua no histórico dos atendimentos. */
import { Type as T, type TObject } from 'typebox';
import { transacao, type Consulta } from '../banco.ts';
import type { Rotas } from '../contexto.ts';
import { codigoDoBanco, ErroApi, REPETIDO, SEM_PAR } from '../erros.ts';
import { Barbeiro, CadastroDoDono, Erro, Id, MudaBarbeiro, MudaProduto, MudaServico, NovoBarbeiro, NovoProduto, NovoServico, Produto, Servico, Vazio } from '../esquemas.ts';
import { paraHora } from '../tempo.ts';
import { lerFuncionamento } from './agenda.ts';
import { soDono } from './sessao.ts';

type Corpo = Record<string, unknown>;
interface Cadastro {
  tabela: 'barbeiros' | 'servicos' | 'produtos'; nome: string; um: string;
  /** o que o select devolve, já no formato do site */
  campos: string;
  /** do corpo do pedido para as colunas; sem isto, os nomes são iguais */
  colunas?: (c: Corpo) => Corpo;
  saida: TObject; novo: TObject; muda: TObject;
  antesDeTirar: (t: Consulta, id: string) => Promise<void>;
  /** confere o que acabou de ser gravado; um erro aqui desfaz tudo */
  aoSalvar?: (t: Consulta, id: string) => Promise<void>;
}

/** Os barbeiros do site que apontam para este serviço ou produto. */
async function quemUsa(t: Consulta, coluna: 'corte_servico' | 'favorito_produto', id: string): Promise<string> {
  const { rows } = await t.query<{ nome: string }>(`select nome from barbeiros where ativo and ${coluna} = $1 order by ordem, nome`, [id]);
  return rows.map((b) => b.nome).join(', ').replace(/, ([^,]*)$/, ' e $1');
}

const cadastros: readonly Cadastro[] = [
  {
    tabela: 'servicos', nome: 'Serviços', um: 'Serviço', campos: 'id, nome, frase, duracao, preco, ferramenta', saida: Servico, novo: NovoServico, muda: MudaServico,
    antesDeTirar: async (t, id) => { const quem = await quemUsa(t, 'corte_servico', id); if (quem) throw new ErroApi(409, `É o serviço do corte de ${quem} na página inicial. Troque na tela de barbeiros antes de tirar.`); },
  },
  {
    tabela: 'produtos', nome: 'Produtos', um: 'Produto', campos: 'id, nome, curto, fundo, deitado, frase, uso, medida, preco, fios, imagem, foto, solo', saida: Produto, novo: NovoProduto, muda: MudaProduto,
    antesDeTirar: async (t, id) => { const quem = await quemUsa(t, 'favorito_produto', id); if (quem) throw new ErroApi(409, `É o favorito de ${quem}. Escolha outro favorito na tela de barbeiros antes de tirar.`); },
  },
  {
    tabela: 'barbeiros', nome: 'Barbeiros', um: 'Barbeiro', saida: Barbeiro, novo: NovoBarbeiro, muda: MudaBarbeiro,
    campos: `id, nome, especialidade, folga, (extract(epoch from almoco) / 60)::int as almoco, foto, recorte,
      json_build_object('nome', corte_nome, 'detalhe', corte_detalhe, 'imagem', corte_imagem, 'servico', corte_servico) as corte, json_build_object('produto', favorito_produto, 'motivo', favorito_motivo) as favorito`,
    colunas: ({ corte, favorito, almoco, ...resto }) => ({
      ...resto,
      ...(almoco === undefined ? {} : { almoco: paraHora(almoco as number) }),
      ...Object.fromEntries(Object.entries((corte ?? {}) as Corpo).map(([k, v]) => [`corte_${k}`, v])),
      ...Object.fromEntries(Object.entries((favorito ?? {}) as Corpo).map(([k, v]) => [`favorito_${k}`, v])),
    }),
    // quem já tem hora marcada com essa pessoa ficaria sem atendimento
    antesDeTirar: async (t, id) => {
      const { rows: [r] } = await t.query<{ n: number }>("select count(*)::int as n from agendamentos where barbeiro_id = $1 and status = 'confirmado' and fim > now()", [id]);
      if (r?.n) throw new ErroApi(409, `Ainda há ${r.n} ${r.n === 1 ? 'horário marcado' : 'horários marcados'} com essa pessoa. Cancele ou conclua antes de tirar.`);
    },
    // o corte e o favorito aparecem na página inicial com botão: precisam estar à venda
    aoSalvar: async (t, id) => {
      const { rows: [b] } = await t.query<{ ativo: boolean; servico: boolean; produto: boolean }>('select b.ativo, s.ativo as servico, p.ativo as produto from barbeiros b join servicos s on s.id = b.corte_servico join produtos p on p.id = b.favorito_produto where b.id = $1', [id]);
      if (b?.ativo && !b.servico) throw new ErroApi(422, 'O serviço do corte saiu do site. Escolha outro.');
      if (b?.ativo && !b.produto) throw new ErroApi(422, 'O produto favorito saiu do site. Escolha outro.');
    },
  },
];

function traduz(e: unknown, um: string): never {
  const c = codigoDoBanco(e);
  if (c === REPETIDO) throw new ErroApi(409, `${um} já existe com esse id.`);
  if (c === SEM_PAR) throw new ErroApi(422, 'O serviço ou o produto citado não existe.');
  throw e;
}
/** Espaço sobrando no começo ou no fim de um texto nunca é de propósito. */
const apara = (v: unknown): unknown => (typeof v === 'string' ? v.trim() : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, apara(x)])) : v);
/** "Barba e Bigode" -> "barba-e-bigode" */
const paraId = (nome: string) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 34).replace(/^-+|-+$/g, '') || 'item';

export const rotasCadastros: Rotas = async (app, { banco, agora }) => {
  const onRequest = soDono(banco), params = T.Object({ id: Id });
  // Os nomes das colunas vêm dos esquemas, que recusam qualquer campo a mais. Os valores vão sempre por parâmetro.

  app.get('/cadastro', { onRequest, schema: { tags: ['Painel'], summary: 'Tudo o que o dono pode mudar, com o que já saiu do site', response: { 200: CadastroDoDono, 401: Erro } } }, async () => {
    const [servicos = [], produtos = [], barbeiros = []] = await Promise.all(cadastros.map(async ({ tabela, campos }) => (await banco.query(`select ${campos}, ativo from ${tabela} order by ordem, nome`)).rows));
    const diasFechados = (await banco.query('select data::text, motivo from dias_fechados where data >= $1 order by data', [agora().data])).rows;
    return { servicos, produtos, barbeiros, funcionamento: await lerFuncionamento(banco, '0001-01-01'), diasFechados };
  });

  for (const { tabela, nome, um, campos, colunas = (c: Corpo) => c, saida, novo, muda, antesDeTirar, aoSalvar } of cadastros) {
    const comum = { tags: [nome] };
    const tira = async (t: Consulta, id: string) => {
      const { rowCount } = await t.query(`select 1 from ${tabela} where ativo and id <> $1 limit 1`, [id]);
      if (!rowCount) throw new ErroApi(409, `É o único ${um.toLowerCase()} do site. Crie outro antes de tirar.`);
      await antesDeTirar(t, id);
    };

    app.get(`/${tabela}`, { schema: { ...comum, summary: 'Listar', response: { 200: T.Array(saida) } } }, async () => (await banco.query(`select ${campos} from ${tabela} where ativo order by ordem, nome`)).rows);

    app.post(`/${tabela}`, { onRequest, schema: { ...comum, summary: 'Criar', body: novo, response: { 201: saida, 401: Erro, 409: Erro, 422: Erro } } }, async (req, res) => {
      const { ordem, id: pedido, ...c } = colunas(apara(req.body) as Corpo) as Corpo & { id?: string; nome: string };
      const criado = await transacao(banco, async (t) => {
        let id = pedido;
        if (!id) {
          const base = paraId(c.nome), usados = new Set((await t.query<{ id: string }>(`select id from ${tabela} where id = $1 or id like $1 || '-%'`, [base])).rows.map((x) => x.id));
          id = base;
          for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
        }
        const nomes = Object.keys(c), valores = Object.values(c);
        const { rows } = await t.query(`insert into ${tabela} (id, ordem, ${nomes.join(', ')}) values ($1, coalesce($2, (select max(ordem) + 1 from ${tabela}), 0), ${nomes.map((_, i) => `$${i + 3}`).join(', ')}) returning ${campos}`, [id, ordem ?? null, ...valores]);
        await aoSalvar?.(t, id);
        return rows[0];
      }).catch((e: unknown) => traduz(e, um));
      return res.code(201).send(criado);
    });

    app.put(`/${tabela}/ordem`, { onRequest, schema: { ...comum, summary: 'Mudar a ordem no site', body: T.Object({ ids: T.Array(Id, { minItems: 1, maxItems: 500, uniqueItems: true }) }, { additionalProperties: false }), response: { 204: Vazio, 401: Erro, 422: Erro } } }, async (req, res) => {
      const { ids } = req.body as { ids: string[] };
      await banco.query(`update ${tabela} x set ordem = o.n - 1 from unnest($1::text[]) with ordinality as o (id, n) where x.id = o.id`, [ids]);
      return res.code(204).send(null);
    });

    app.patch(`/${tabela}/:id`, { onRequest, schema: { ...comum, summary: 'Mudar só o que for enviado', params, body: muda, response: { 200: saida, 401: Erro, 404: Erro, 409: Erro, 422: Erro } } }, async (req) => {
      const { id } = req.params as { id: string }, c = colunas(apara(req.body) as Corpo), nomes = Object.keys(c);
      if (!nomes.length) throw new ErroApi(422, 'Envie ao menos um campo para mudar.');
      return transacao(banco, async (t) => {
        const { rows } = await t.query(`update ${tabela} set ${nomes.map((n, i) => `${n} = $${i + 2}`).join(', ')} where id = $1 returning ${campos}`, [id, ...Object.values(c)]);
        if (!rows[0]) throw new ErroApi(404, `${um} não encontrado.`);
        if (c.ativo === false) await tira(t, id);
        await aoSalvar?.(t, id);
        return rows[0];
      }).catch((e: unknown) => traduz(e, um));
    });

    app.delete(`/${tabela}/:id`, { onRequest, schema: { ...comum, summary: 'Tirar do site, sem apagar o histórico', params, response: { 204: Vazio, 401: Erro, 404: Erro, 409: Erro } } }, async (req, res) => {
      const { id } = req.params as { id: string };
      await transacao(banco, async (t) => {
        // trava a linha antes de contar: uma reserva chegando agora espera e já encontra a pessoa fora
        const { rowCount } = await t.query(`select 1 from ${tabela} where id = $1 and ativo for no key update`, [id]);
        if (!rowCount) throw new ErroApi(404, `${um} não encontrado.`);
        await tira(t, id);
        await t.query(`update ${tabela} set ativo = false where id = $1`, [id]);
      });
      return res.code(204).send(null);
    });
  }
};
