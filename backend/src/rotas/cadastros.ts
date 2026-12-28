/* Barbeiros, serviços e produtos têm as mesmas quatro rotas. Listar é público; o resto é do dono.
   Tirar não apaga: some do site e continua no histórico dos atendimentos. */
import { Type as T, type TObject } from 'typebox';
import { transacao, type Consulta } from '../banco.ts';
import type { Rotas } from '../contexto.ts';
import { codigoDoBanco, ErroApi, REPETIDO, SEM_PAR } from '../erros.ts';
import { Barbeiro, Erro, Id, MudaBarbeiro, MudaProduto, MudaServico, NovoBarbeiro, NovoProduto, NovoServico, Produto, Servico, Vazio } from '../esquemas.ts';
import { paraHora } from '../tempo.ts';
import { soDono } from './sessao.ts';

type Corpo = Record<string, unknown>;
interface Cadastro {
  tabela: 'barbeiros' | 'servicos' | 'produtos'; nome: string; um: string;
  /** o que o select devolve, já no formato do site */
  campos: string;
  /** do corpo do pedido para as colunas; sem isto, os nomes são iguais */
  colunas?: (c: Corpo) => Corpo;
  saida: TObject; novo: TObject; muda: TObject;
  antesDeTirar?: (t: Consulta, id: string) => Promise<void>;
}

const cadastros: readonly Cadastro[] = [
  { tabela: 'servicos', nome: 'Serviços', um: 'Serviço', campos: 'id, nome, frase, duracao, preco, ferramenta', saida: Servico, novo: NovoServico, muda: MudaServico },
  { tabela: 'produtos', nome: 'Produtos', um: 'Produto', campos: 'id, nome, curto, fundo, deitado, frase, uso, medida, preco, fios, imagem', saida: Produto, novo: NovoProduto, muda: MudaProduto },
  {
    tabela: 'barbeiros', nome: 'Barbeiros', um: 'Barbeiro', saida: Barbeiro, novo: NovoBarbeiro, muda: MudaBarbeiro,
    campos: `id, nome, especialidade, folga, (extract(epoch from almoco) / 60)::int as almoco,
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
  },
];

function traduz(e: unknown, um: string): never {
  const c = codigoDoBanco(e);
  if (c === REPETIDO) throw new ErroApi(409, `${um} já existe com esse id.`);
  if (c === SEM_PAR) throw new ErroApi(422, 'O serviço ou o produto citado não existe.');
  throw e;
}

export const rotasCadastros: Rotas = async (app, { banco }) => {
  const onRequest = soDono(banco), params = T.Object({ id: Id });
  // Os nomes das colunas vêm dos esquemas, que recusam qualquer campo a mais. Os valores vão sempre por parâmetro.

  for (const { tabela, nome, um, campos, colunas = (c: Corpo) => c, saida, novo, muda, antesDeTirar } of cadastros) {
    const comum = { tags: [nome] };

    app.get(`/${tabela}`, { schema: { ...comum, summary: 'Listar', response: { 200: T.Array(saida) } } }, async () => (await banco.query(`select ${campos} from ${tabela} where ativo order by ordem, nome`)).rows);

    app.post(`/${tabela}`, { onRequest, schema: { ...comum, summary: 'Criar', body: novo, response: { 201: saida, 401: Erro, 409: Erro, 422: Erro } } }, async (req, res) => {
      const { ordem, ...c } = colunas(req.body as Corpo), nomes = Object.keys(c), valores = Object.values(c);
      const { rows } = await banco.query(`insert into ${tabela} (${nomes.join(', ')}, ordem) values (${nomes.map((_, i) => `$${i + 1}`).join(', ')}, coalesce($${nomes.length + 1}, (select max(ordem) + 1 from ${tabela}), 0)) returning ${campos}`, [...valores, ordem ?? null]).catch((e: unknown) => traduz(e, um));
      return res.code(201).send(rows[0]);
    });

    app.patch(`/${tabela}/:id`, { onRequest, schema: { ...comum, summary: 'Mudar só o que for enviado', params, body: muda, response: { 200: saida, 401: Erro, 404: Erro, 409: Erro, 422: Erro } } }, async (req) => {
      const { id } = req.params as { id: string }, c = colunas(req.body as Corpo), nomes = Object.keys(c);
      if (!nomes.length) throw new ErroApi(422, 'Envie ao menos um campo para mudar.');
      return transacao(banco, async (t) => {
        const { rows } = await t.query(`update ${tabela} set ${nomes.map((n, i) => `${n} = $${i + 2}`).join(', ')} where id = $1 returning ${campos}`, [id, ...Object.values(c)]);
        if (!rows[0]) throw new ErroApi(404, `${um} não encontrado.`);
        if (c.ativo === false) await antesDeTirar?.(t, id);
        return rows[0];
      }).catch((e: unknown) => traduz(e, um));
    });

    app.delete(`/${tabela}/:id`, { onRequest, schema: { ...comum, summary: 'Tirar do site, sem apagar o histórico', params, response: { 204: Vazio, 401: Erro, 404: Erro, 409: Erro } } }, async (req, res) => {
      const { id } = req.params as { id: string };
      await transacao(banco, async (t) => {
        // trava a linha antes de contar: uma reserva chegando agora espera e já encontra a pessoa fora
        const { rowCount } = await t.query(`select 1 from ${tabela} where id = $1 and ativo for no key update`, [id]);
        if (!rowCount) throw new ErroApi(404, `${um} não encontrado.`);
        await antesDeTirar?.(t, id);
        await t.query(`update ${tabela} set ativo = false where id = $1`, [id]);
      });
      return res.code(204).send(null);
    });
  }
};
