/* O que o dono muda no cadastro. É lido no servidor, junto com a página, e conferido de novo a cada minuto. */
import { API } from './endereco';
import type { Barbeiro, Cadastro, Funcionamento, Produto, Servico } from './tipos';

/** A marca que o painel usa para mandar o site ler tudo de novo depois de uma mudança. */
export const CADASTRO = 'cadastro';

async function ler<T>(rota: string): Promise<T> {
  const r = await fetch(`${API}${rota}`, { next: { revalidate: 60, tags: [CADASTRO] }, signal: AbortSignal.timeout(15_000) }).catch((e: unknown) => { throw new Error(`O back end não respondeu em ${API}. Suba-o antes do site ou confira API_URL.`, { cause: e }); });
  if (!r.ok) throw new Error(`O back end respondeu ${r.status} em ${rota}.`);
  return r.json() as Promise<T>;
}
export async function carregarCadastro(): Promise<Cadastro> {
  const [servicos, barbeiros, produtos, funcionamento] = await Promise.all([ler<Servico[]>('/servicos'), ler<Barbeiro[]>('/barbeiros'), ler<Produto[]>('/produtos'), ler<Funcionamento>('/funcionamento')]);
  return { servicos, barbeiros, produtos, funcionamento };
}
