import { buscarVagas } from './api';
import { falaDia, falaHora, paraMin } from './tempo';
import type { Barbeiro } from './tipos';

export interface Vaga { barbeiro: Barbeiro; data: string; hora: string }

/** A primeira vaga da casa, ou a de um barbeiro. */
export async function primeiraVaga(barbeiros: readonly Barbeiro[], barbeiroId?: string): Promise<Vaga | undefined> {
  for (const [data, dia] of Object.entries(await buscarVagas(undefined, barbeiroId))) {
    const [hora, id] = Object.entries(dia)[0] ?? [], barbeiro = barbeiros.find((b) => b.id === id);
    if (hora && barbeiro) return { barbeiro, data, hora };
  }
  return undefined;
}
export const linkVaga = (v: { barbeiro: { id: string }; data: string; hora: string }) => `/agendar?barbeiro=${v.barbeiro.id}&data=${v.data}&hora=${v.hora}`;
export const quandoVaga = (v: Vaga) => `${falaDia(v.data)}, ${falaHora(paraMin(v.hora) ?? 0)}`;
export const falaVaga = (v: Vaga) => `${quandoVaga(v)} com ${v.barbeiro.nome}`;
