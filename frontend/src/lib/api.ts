/* Por aqui as telas consultam e gravam agendamentos. Cada função é uma rota do back end, repassada pelo site em /api.
   Serviços, barbeiros, produtos e horário da casa vêm antes, em lib/cadastro.ts. */
import { ErroApi, type Agendamento, type Horario, type NovoAgendamento, type Reserva, type Status, type Vagas } from './tipos';

async function pedir<T>(rota: string, metodo = 'GET', corpo?: object): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api${rota}`, { method: metodo, cache: 'no-store', ...(corpo && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }) }); }
  catch { throw new ErroApi(0, 'Sem conexão com a barbearia. Confira a internet e tente de novo.'); }
  if (r.status === 204) return undefined as T;
  const dados: unknown = await r.json().catch(() => undefined);
  if (r.ok) return dados as T;
  const { erro } = (dados ?? {}) as { erro?: string };
  throw new ErroApi(r.status, erro ?? 'Algo deu errado do nosso lado. Tente de novo em instantes.');
}
const filtros = (f: Record<string, string | undefined>) => { const p = new URLSearchParams(Object.entries(f).filter((x): x is [string, string] => !!x[1])).toString(); return p && `?${p}`; };

export const buscarHorarios = (barbeiroId: string, data: string, servico?: string) => pedir<Horario[]>(`/barbeiros/${barbeiroId}/horarios${filtros({ data, servico })}`);
/** O calendário inteiro em um pedido só: o que está livre em cada dia aberto. Sem barbeiro, o back end escolhe quem atende em cada hora. */
export const buscarVagas = (servico?: string, barbeiro?: string) => pedir<Vagas>(`/vagas${filtros({ servico, barbeiro })}`);
/** Responde 409 se o horário foi preenchido por outra pessoa. */
export const criarAgendamento = (novo: NovoAgendamento) => pedir<Reserva>('/agendamentos', 'POST', novo);
export const cancelarReserva = ({ id, codigo }: Reserva) => pedir<void>(`/agendamentos/${id}/cancelar`, 'POST', { codigo });

/* Só para quem entrou no painel. Sem sessão, respondem 401. */
export const listarAgendamentos = (barbeiroId: string, data: string) => pedir<Agendamento[]>(`/agendamentos/${barbeiroId}${filtros({ data })}`);
export const mudarStatus = (id: string, status: Status) => pedir<void>(`/agendamentos/${id}`, 'PATCH', { status });
export const quemEntrou = () => pedir<{ email: string }>('/sessao');
export const entrar = (email: string, senha: string) => pedir<{ email: string }>('/sessao', 'POST', { email, senha });
export const sair = () => pedir<void>('/sessao', 'DELETE');

/** Chama de novo de meio em meio minuto e quando a pessoa volta para a aba: outra pessoa pode ter reservado. */
export function ouvirAgenda(avisar: () => void) {
  const f = () => { if (document.visibilityState === 'visible') avisar(); }, id = setInterval(f, 30_000);
  document.addEventListener('visibilitychange', f);
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); };
}
