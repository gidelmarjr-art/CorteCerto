'use server';
import { updateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { CADASTRO } from './cadastro';
import { API } from './endereco';

/** Depois de uma mudança no painel, o site lê o cadastro de novo na hora, sem esperar o minuto de costume. Só para quem entrou. */
export async function atualizarSite(): Promise<void> {
  const r = await fetch(`${API}/sessao`, { headers: { cookie: (await cookies()).toString() }, cache: 'no-store' });
  if (r.ok) updateTag(CADASTRO);
}
