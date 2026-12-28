/* Os formatos que o back end devolve. A descrição completa de cada rota está em /docs, no endereço dele. */
export interface Servico {
  id: string;
  nome: string;
  frase: string;
  /** minutos */
  duracao: number;
  /** reais */
  preco: number;
  /** imagem em public/img/<ferramenta>.webp */
  ferramenta: 'maquina' | 'tesoura' | 'navalha' | 'pincel' | 'pente';
}
export interface Barbeiro {
  id: string;
  nome: string;
  especialidade: string;
  /** null = sem foto. O endereço para a página vem de enderecoFoto */
  foto: string | null;
  /** a foto tem fundo transparente */
  recorte: boolean;
  /** o corte que é a marca da pessoa; "imagem" descreve a foto para quem não a vê */
  corte: { nome: string; detalhe: string; imagem: string; servico: string };
  /** o produto que essa pessoa mais usa e por quê; aparece na página inicial, logo depois dos barbeiros */
  favorito: { produto: string; motivo: string };
  /** dia de folga na semana (0 = domingo); null = sem folga fixa */
  folga: number | null;
  /** início do almoço, em minutos; dura uma hora */
  almoco: number;
}
export type Fio = 'liso' | 'ondulado' | 'cacheado' | 'crespo' | 'barba';
export interface Produto {
  id: string;
  /** null = sem foto. O endereço para a página vem de enderecoFoto */
  foto: string | null;
  /** a embalagem sem fundo, para o carrossel do celular */
  solo: string | null;
  nome: string;
  /** uma palavra, para o nome gigante do carrossel no celular */
  curto: string;
  /** cor da tela quando o produto está no centro do carrossel */
  fundo: 'azul' | 'claro' | 'escuro';
  /** embalagem mais larga que alta */
  deitado: boolean;
  frase: string;
  uso: string;
  medida: string;
  /** reais */
  preco: number;
  fios: readonly Fio[];
  /** descrição da foto para quem não a vê */
  imagem: string;
}
/** Das quantas às quantas a casa abre, em minutos desde a meia-noite. null = fechado. */
export type Faixa = readonly [abre: number, fecha: number] | null;
export interface Funcionamento {
  /** 0 = domingo */
  horarios: Record<number, Faixa>;
  /** feriados e dias em que a casa não abre */
  fechados: readonly string[];
  /** de quantos em quantos minutos um atendimento pode começar */
  passo: number;
  /** quantos dias à frente dá para agendar */
  diasAbertos: number;
  /** antecedência mínima, em minutos */
  antecedencia: number;
}
export interface DiaFechado { data: string; motivo: string }
/** O que o painel edita: tudo do site mais o que já saiu dele. */
export interface CadastroDoDono {
  servicos: (Servico & { ativo: boolean })[]; barbeiros: (Barbeiro & { ativo: boolean })[]; produtos: (Produto & { ativo: boolean })[];
  funcionamento: Funcionamento; diasFechados: DiaFechado[];
}
export interface Cadastro { servicos: readonly Servico[]; barbeiros: readonly Barbeiro[]; produtos: readonly Produto[]; funcionamento: Funcionamento }

export type Status = 'confirmado' | 'concluido' | 'faltou' | 'cancelado';
export interface NovoAgendamento {
  barbeiroId: string;
  servicoId: string;
  cliente: string;
  telefone: string;
  observacao?: string;
  /** "2026-12-28T14:30", no horário de Brasília */
  inicio: string;
  /** para retirar no dia do horário */
  produtos?: { id: string; quantidade: number }[];
}
/** Nome, duração e preço são os do dia da reserva: mudar o cadastro não muda o que já foi marcado. */
export interface Agendamento {
  id: string;
  barbeiroId: string;
  servicoId: string;
  servico: string;
  duracao: number;
  preco: number;
  cliente: string;
  /** só números */
  telefone: string;
  observacao: string | null;
  inicio: string;
  status: Status;
  produtos: { id: string; nome: string; quantidade: number; preco: number }[];
}
/** O código só vem na resposta da reserva e deixa a própria pessoa cancelar. */
export interface Reserva extends Agendamento { codigo: string }
/** data -> hora -> quem pode atender. Ex.: vagas['2026-12-28']['14:30'] = 'rafa' */
export type Vagas = Record<string, Record<string, string>>;
export interface Horario { hora: string; livre: boolean }

export class ErroApi extends Error {
  constructor(readonly status: number, mensagem: string) { super(mensagem); }
}
