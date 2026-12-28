/* Os textos fixos da CorteCerto: contato, tipos de fio e dúvidas. São de exemplo até a casa confirmar.
   Serviços, barbeiros, produtos e horário de funcionamento ficam no banco e chegam por lib/cadastro.ts. */
import type { Fio } from './tipos';

export const contato = {
  // Só números, com DDI e DDD. Ex.: '5511999998888'.
  // Vazio: o WhatsApp abre com a mensagem pronta e a pessoa escolhe o contato.
  whatsapp: '',
  telefone: '(00) 00000-0000',
  instagram: 'cortecerto',
  endereco: ['Rua do Corte, 100', 'Centro, sua cidade'],
} as const;

/** Tipo de fio. A foto da mecha é public/img/fio-<id>.webp; "para" completa a frase "5 produtos para cabelo liso". */
export const fios: readonly { id: Fio; nome: string; para: string }[] = [
  { id: 'liso', nome: 'Liso', para: 'cabelo liso' }, { id: 'ondulado', nome: 'Ondulado', para: 'cabelo ondulado' }, { id: 'cacheado', nome: 'Cacheado', para: 'cabelo cacheado' },
  { id: 'crespo', nome: 'Crespo', para: 'cabelo crespo' }, { id: 'barba', nome: 'Barba', para: 'a barba' },
];

export const duvidas: readonly { p: string; r: string }[] = [
  { p: 'Preciso pagar para agendar?', r: 'Não. O pagamento é feito na barbearia, depois do atendimento, em dinheiro, Pix ou cartão.' },
  { p: 'E se eu me atrasar?', r: 'Seguramos a cadeira por 10 minutos. Passando disso, encaixamos você no próximo horário livre do dia.' },
  { p: 'Como cancelo ou troco o horário?', r: 'Na tela de confirmação há um botão para cancelar. Se já fechou a página, mande uma mensagem no WhatsApp.' },
  { p: 'Atendem sem hora marcada?', r: 'Sim, quando há cadeira livre. Quem tem horário marcado é sempre atendido primeiro.' },
  { p: 'Cortam cabelo de criança?', r: 'Sim, a partir de 3 anos. Escolha o serviço Degradê ou Corte na tesoura e avise a idade na observação.' },
];
