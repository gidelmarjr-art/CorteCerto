'use client';
import { createContext, use, type ReactNode } from 'react';
import type { Cadastro } from '@/lib/tipos';

const Contexto = createContext<Cadastro | null>(null);

export function ComCadastro({ cadastro, children }: { cadastro: Cadastro; children: ReactNode }) { return <Contexto value={cadastro}>{children}</Contexto>; }
/** Serviços, barbeiros, produtos e horário da casa, em qualquer tela. */
export function useCadastro(): Cadastro {
  const c = use(Contexto);
  if (!c) throw new Error('useCadastro precisa estar dentro de ComCadastro.');
  return c;
}
