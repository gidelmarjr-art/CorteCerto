/* Tudo o que muda no dia a dia da CorteCerto fica neste arquivo:
   contato, horários, serviços, barbeiros e dúvidas. Os textos e valores são de exemplo até a casa confirmar. */

export const contato = {
  // Só números, com DDI e DDD. Ex.: '5511999998888'.
  // Vazio: o WhatsApp abre com a mensagem pronta e a pessoa escolhe o contato.
  whatsapp: '',
  telefone: '(00) 00000-0000',
  instagram: 'cortecerto',
  endereco: ['Rua do Corte, 100', 'Centro, sua cidade'],
} as const;

/** 0 = domingo. Horas em minutos desde a meia-noite. null = fechado. */
export type Faixa = readonly [abre: number, fecha: number] | null;
const h = (hora: number, minuto = 0) => hora * 60 + minuto;
export const horarios: Record<number, Faixa> = {
  0: null, 1: [h(9), h(20)], 2: [h(9), h(20)], 3: [h(9), h(20)], 4: [h(9), h(20)], 5: [h(9), h(20)], 6: [h(8), h(18)],
};
/** Feriados e dias em que a casa não abre. */
export const fechados: readonly string[] = ['2026-12-25', '2027-01-01'];
/** De quantos em quantos minutos um atendimento pode começar. */
export const passo = 30;
/** Quantos dias à frente dá para agendar. */
export const diasAbertos = 14;
/** Antecedência mínima, em minutos. */
export const antecedencia = 20;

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
export const servicos: readonly Servico[] = [
  { id: 'degrade', nome: 'Degradê', frase: 'Máquina do zero ao topo, com a transição conferida no espelho.', duracao: 45, preco: 55, ferramenta: 'maquina' },
  { id: 'tesoura', nome: 'Corte na tesoura', frase: 'Para comprimento médio e longo. Inclui lavagem e finalização.', duracao: 60, preco: 65, ferramenta: 'tesoura' },
  { id: 'navalha', nome: 'Barba na navalha', frase: 'Contorno marcado e pescoço limpo, com lâmina nova.', duracao: 30, preco: 40, ferramenta: 'navalha' },
  { id: 'toalha', nome: 'Barba e toalha quente', frase: 'Espuma no pincel, duas toalhas e óleo no fim.', duracao: 45, preco: 50, ferramenta: 'pincel' },
  { id: 'pezinho', nome: 'Pezinho', frase: 'Nuca, costeleta e contorno, para segurar o corte até o próximo.', duracao: 15, preco: 20, ferramenta: 'pente' },
  { id: 'completo', nome: 'Corte e barba', frase: 'O corte que você escolher e a barba na mesma cadeira.', duracao: 90, preco: 90, ferramenta: 'tesoura' },
];

export interface Barbeiro {
  id: string;
  nome: string;
  especialidade: string;
  frase: string;
  /** dia de folga na semana (0 = domingo) */
  folga: number;
  /** início do almoço, em minutos; dura uma hora */
  almoco: number;
}
export const barbeiros: readonly Barbeiro[] = [
  { id: 'rafa', nome: 'Rafa', especialidade: 'Degradê', frase: 'Transição limpa, do zero ao topo.', folga: 2, almoco: h(12) },
  { id: 'teo', nome: 'Téo', especialidade: 'Tesoura', frase: 'Comprimento médio e longo.', folga: 1, almoco: h(13) },
  { id: 'duda', nome: 'Duda', especialidade: 'Barba e navalha', frase: 'Contorno, desenho e toalha quente.', folga: 3, almoco: h(12) },
  { id: 'nando', nome: 'Nando', especialidade: 'Cachos e crespos', frase: 'Volume e definição, sem perder a forma.', folga: 4, almoco: h(13) },
];

export const duvidas: readonly { p: string; r: string }[] = [
  { p: 'Preciso pagar para agendar?', r: 'Não. O pagamento é feito na barbearia, depois do atendimento, em dinheiro, Pix ou cartão.' },
  { p: 'E se eu me atrasar?', r: 'Seguramos a cadeira por 10 minutos. Passando disso, encaixamos você no próximo horário livre do dia.' },
  { p: 'Como cancelo ou troco o horário?', r: 'Na tela de confirmação há um botão para cancelar. Se já fechou a página, mande uma mensagem no WhatsApp.' },
  { p: 'Atendem sem hora marcada?', r: 'Sim, quando há cadeira livre. Quem tem horário marcado é sempre atendido primeiro.' },
  { p: 'Cortam cabelo de criança?', r: 'Sim, a partir de 3 anos. Escolha o serviço Degradê ou Corte na tesoura e avise a idade na observação.' },
];
