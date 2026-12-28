import { buscarHorarios, listarBarbeiros } from './api';
import { diasAbertos, type Barbeiro } from './dados';
import { agora, falaDia, falaHora, paraMin, somaDias } from './tempo';

export interface Vaga { barbeiro: Barbeiro; data: string; hora: string }

/** A primeira vaga da casa, em qualquer cadeira. */
export async function primeiraVaga(): Promise<Vaga | undefined> {
  const todos = await listarBarbeiros(), { data: hoje } = agora();
  for (let i = 0; i <= diasAbertos; i++) {
    const data = somaDias(hoje, i), dia = await Promise.all(todos.map(async (barbeiro) => ({ barbeiro, hora: (await buscarHorarios(barbeiro.id, data)).find((h) => h.livre)?.hora })));
    const vaga = dia.filter((x): x is { barbeiro: Barbeiro; hora: string } => !!x.hora).sort((a, b) => a.hora.localeCompare(b.hora))[0];
    if (vaga) return { ...vaga, data };
  }
  return undefined;
}
export const linkVaga = (v: { barbeiro: { id: string }; data: string; hora: string }) => `/agendar?barbeiro=${v.barbeiro.id}&data=${v.data}&hora=${v.hora}`;
export const falaVaga = (v: Vaga) => `${falaDia(v.data)}, ${falaHora(paraMin(v.hora) ?? 0)} com ${v.barbeiro.nome}`;
