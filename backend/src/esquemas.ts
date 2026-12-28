/* O formato de tudo o que entra e sai. Daqui vêm a conferência dos pedidos, os tipos do código e a página /docs. */
import { Type as T, type Static } from 'typebox';

const fechado = { additionalProperties: false } as const;
export const Id = T.String({ pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', maxLength: 40, description: 'Letras minúsculas, números e hífen. Também é o nome da foto no site.' });
export const Data = T.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'Ex.: 2026-12-28' });
const Nome = T.String({ minLength: 2, maxLength: 60 }), Texto = T.String({ minLength: 1, maxLength: 300 }), Preco = T.Number({ minimum: 0, maximum: 99999, multipleOf: 0.01, description: 'Em reais' });
const Extras = { ordem: T.Optional(T.Integer({ minimum: 0, maximum: 999, description: 'Posição na lista. Sem ela, vai para o fim.' })) };

const servico = { nome: Nome, frase: Texto, duracao: T.Integer({ minimum: 5, maximum: 480, description: 'Em minutos' }), preco: Preco, ferramenta: T.Enum(['maquina', 'tesoura', 'navalha', 'pincel', 'pente']) };
export const Servico = T.Object({ id: Id, ...servico });

const produto = {
  nome: Nome, curto: T.String({ minLength: 1, maxLength: 10, description: 'Uma palavra, para o nome gigante no celular' }), fundo: T.Enum(['azul', 'claro', 'escuro']), deitado: T.Boolean({ description: 'Embalagem mais larga que alta' }),
  frase: Texto, uso: Texto, medida: T.String({ minLength: 1, maxLength: 20 }), preco: Preco, fios: T.Array(T.Enum(['liso', 'ondulado', 'cacheado', 'crespo', 'barba']), { uniqueItems: true }), imagem: Texto,
};
export const Produto = T.Object({ id: Id, ...produto });

const barbeiro = {
  nome: Nome, especialidade: Nome, folga: T.Integer({ minimum: 0, maximum: 6, description: 'Dia da semana; 0 = domingo' }), almoco: T.Integer({ minimum: 0, maximum: 1380, description: 'Início do almoço, em minutos desde a meia-noite. Dura uma hora.' }),
  corte: T.Object({ nome: Nome, detalhe: Texto, imagem: Texto, servico: Id }, fechado), favorito: T.Object({ produto: Id, motivo: Texto }, fechado),
};
export const Barbeiro = T.Object({ id: Id, ...barbeiro });

const mudanca = { ...Extras, ativo: T.Optional(T.Boolean({ description: 'false tira do site sem apagar o histórico' })) };
export const NovoServico = T.Object({ id: Id, ...servico, ...Extras }, fechado), MudaServico = T.Object({ ...T.Partial(T.Object(servico)).properties, ...mudanca }, fechado);
export const NovoProduto = T.Object({ id: Id, ...produto, ...Extras }, fechado), MudaProduto = T.Object({ ...T.Partial(T.Object(produto)).properties, ...mudanca }, fechado);
export const NovoBarbeiro = T.Object({ id: Id, ...barbeiro, ...Extras }, fechado), MudaBarbeiro = T.Object({ ...T.Partial(T.Object(barbeiro)).properties, ...mudanca }, fechado);

export const Funcionamento = T.Object({
  horarios: T.Record(T.String(), T.Union([T.Tuple([T.Integer(), T.Integer()]), T.Null()]), { description: 'Dia da semana (0 = domingo) e a faixa em minutos; null = fechado' }),
  fechados: T.Array(Data), passo: T.Integer(), diasAbertos: T.Integer(), antecedencia: T.Integer(),
});
export const ListaDeHorarios = T.Array(T.Object({ hora: T.String(), livre: T.Boolean() }));
export const Vagas = T.Record(T.String(), T.Record(T.String(), T.String()), { description: 'data > hora > id de quem pode atender' });

export const Status = T.Enum(['confirmado', 'concluido', 'faltou', 'cancelado']);
export const NovoAgendamento = T.Object({
  barbeiroId: Id, servicoId: Id, cliente: T.String({ maxLength: 60 }), telefone: T.String({ maxLength: 25 }), observacao: T.Optional(T.String({ maxLength: 200 })),
  inicio: T.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}T([01]\\d|2[0-3]):[0-5]\\d$', description: 'Ex.: 2026-12-28T14:30, no horário de Brasília' }),
  produtos: T.Optional(T.Array(T.Object({ id: Id, quantidade: T.Integer({ minimum: 1, maximum: 9 }) }, fechado), { maxItems: 50, description: 'Para retirar no dia do horário' })),
}, fechado);
export const Agendamento = T.Object({
  id: T.String({ format: 'uuid' }), barbeiroId: Id, servicoId: Id, servico: T.String(), duracao: T.Integer(), preco: T.Number(), cliente: T.String(), telefone: T.String({ description: 'Só números' }),
  observacao: T.Union([T.String(), T.Null()]), inicio: T.String(), status: Status, produtos: T.Array(T.Object({ id: Id, nome: T.String(), quantidade: T.Integer(), preco: T.Number() })),
});
export const Reservado = T.Object({ ...Agendamento.properties, codigo: T.String({ description: 'Deixa quem reservou cancelar. Só aparece nesta resposta.' }) });
export type Agendamento = Static<typeof Agendamento>;

export const Erro = T.Object({ erro: T.String() });
export const Vazio = T.Null({ description: 'Sem corpo' });
