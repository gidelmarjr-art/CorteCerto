'use client';
import { createContext, use } from 'react';
import type { Agendamento, CadastroDoDono } from '@/lib/tipos';

export interface ContextoPainel {
  cadastro: CadastroDoDono;
  /** quem já marcou e ficou fora do horário da casa ou do barbeiro */
  fora: readonly Agendamento[];
  /** Faz uma mudança, lê o cadastro de novo e atualiza o site. O erro volta para quem chamou mostrar. */
  gravar: <T>(f: () => Promise<T>) => Promise<{ resposta: T; fora: readonly Agendamento[] }>;
  recarregar: () => Promise<readonly Agendamento[]>;
  aoExpirar: () => void;
  sair: () => void;
  /** O que foi digitado e ainda não foi salvo. Trocar de tela ou ter que entrar de novo não apaga. */
  rascunhos: Readonly<Record<string, unknown>>;
  guardar: (chave: string, f: (atual: unknown) => unknown) => void;
  /** o último formulário salvo */
  salvo: string | undefined;
  marcarSalvo: (chave: string | undefined) => void;
}
export const Contexto = createContext<ContextoPainel | null>(null);
export function usePainel(): ContextoPainel {
  const c = use(Contexto);
  if (!c) throw new Error('usePainel precisa estar dentro do painel.');
  return c;
}
