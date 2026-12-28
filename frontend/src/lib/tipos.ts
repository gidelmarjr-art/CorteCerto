export type Status = 'confirmado' | 'concluido' | 'faltou' | 'cancelado';

export interface NovoAgendamento {
  barbeiroId: string;
  servicoId: string;
  cliente: string;
  telefone: string;
  observacao?: string;
  /** "2026-12-28T14:30", no horário de Brasília */
  inicio: string;
}
export interface Agendamento extends NovoAgendamento { id: string; status: Status }
export interface Horario { hora: string; livre: boolean }

export class ErroApi extends Error {
  constructor(readonly status: number, mensagem: string) { super(mensagem); }
}
