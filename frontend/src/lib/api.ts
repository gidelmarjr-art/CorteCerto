/* Por aqui as telas consultam e gravam agendamentos. Cada função é uma rota do backend que vem depois:
   para ligar, troque o corpo por fetch e mantenha os nomes e os tipos.
   Serviços e barbeiros as telas ainda leem direto de dados.ts. */
import * as agenda from './agenda';
import { barbeiros, servicos, type Barbeiro, type Servico } from './dados';
import type { Agendamento, Horario, NovoAgendamento, Status, Vagas } from './tipos';

/** O tempo de uma ida ao servidor, para as telas de carregamento serem usadas desde já. */
const viagem = () => new Promise((ok) => setTimeout(ok, 160));

/** GET /servicos */
export async function listarServicos(): Promise<readonly Servico[]> { await viagem(); return servicos; }

/** GET /barbeiros */
export async function listarBarbeiros(): Promise<readonly Barbeiro[]> { await viagem(); return barbeiros; }

/** GET /barbeiros/{id}/horarios?data=2026-12-28&servico=degrade */
export async function buscarHorarios(barbeiroId: string, data: string, servicoId?: string): Promise<Horario[]> { await viagem(); return agenda.horariosDe(barbeiroId, data, servicoId); }

/** GET /vagas?servico=degrade&barbeiro=rafa. O calendário inteiro em um pedido só: o que está livre em cada dia aberto.
    Sem barbeiro, o backend escolhe quem atende em cada hora. */
export async function buscarVagas(servicoId?: string, barbeiroId?: string): Promise<Vagas> { await viagem(); return agenda.vagas(servicoId, barbeiroId); }

/** POST /agendamentos. Responde 409 se o horário foi preenchido por outra pessoa. */
export async function criarAgendamento(novo: NovoAgendamento): Promise<Agendamento> { await viagem(); return agenda.criar(novo); }

/** GET /agendamentos/{barbeiro_id}?data=2026-12-28 */
export async function listarAgendamentos(barbeiroId: string, data: string): Promise<Agendamento[]> { await viagem(); return agenda.agendamentos(barbeiroId, data); }

/** PATCH /agendamentos/{id} */
export async function mudarStatus(id: string, status: Status): Promise<void> { await viagem(); agenda.mudar(id, status); }

/** Avisa quando a agenda muda em outra aba. Com o backend, vira uma nova consulta de tempos em tempos. */
export function ouvirAgenda(avisar: () => void) {
  const f = (e: StorageEvent) => { if (e.key === agenda.CHAVE) avisar(); };
  addEventListener('storage', f);
  return () => removeEventListener('storage', f);
}
