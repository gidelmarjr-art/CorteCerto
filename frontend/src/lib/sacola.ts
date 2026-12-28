/* Os produtos que a pessoa separou. Ficam no aparelho dela até o agendamento ou a mensagem no WhatsApp:
   nada é cobrado no site, o pagamento é na barbearia. */
import { useSyncExternalStore } from 'react';
import { useCadastro } from '@/components/ui/Cadastro';
import type { Produto } from './tipos';

const CHAVE = 'cortecerto.sacola', MAXIMO = 9;
type Sacola = Readonly<Record<string, number>>;
export interface Item { produto: Produto; quantos: number }

const VAZIA: Sacola = {};
let atual: Sacola | undefined;
const ouvintes = new Set<() => void>();

function ler(): Sacola {
  try {
    const cru: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '{}');
    if (!cru || typeof cru !== 'object') return VAZIA;
    return Object.fromEntries(Object.entries(cru).filter(([, n]) => Number.isInteger(n) && n > 0 && n <= MAXIMO)) as Sacola;
  } catch { return VAZIA; }
}
function gravar(nova: Sacola) {
  atual = nova;
  try { localStorage.setItem(CHAVE, JSON.stringify(nova)); } catch { /* sem armazenamento, vale até fechar a página */ }
  ouvintes.forEach((f) => f());
}
const outraAba = (e: StorageEvent) => { if (e.key === CHAVE || e.key === null) { atual = ler(); ouvintes.forEach((f) => f()); } };
function assinar(f: () => void) {
  if (!ouvintes.size) addEventListener('storage', outraAba);
  ouvintes.add(f);
  return () => { ouvintes.delete(f); if (!ouvintes.size) removeEventListener('storage', outraAba); };
}

/** Muda a quantidade de um produto; zero tira da sacola. */
export function separar(id: string, quantos: number) {
  const { [id]: _, ...resto } = (atual ??= ler()), n = Math.min(MAXIMO, Math.max(0, quantos));
  gravar(n ? { ...resto, [id]: n } : resto);
}
export const esvaziar = () => gravar(VAZIA);

export function useSacola() {
  const { produtos } = useCadastro();
  const sacola = useSyncExternalStore(assinar, () => (atual ??= ler()), () => VAZIA);
  // só o que ainda está à venda
  const itens: Item[] = produtos.flatMap((produto) => (sacola[produto.id] ? [{ produto, quantos: sacola[produto.id] ?? 0 }] : []));
  return { sacola, itens, unidades: itens.reduce((t, i) => t + i.quantos, 0), total: itens.reduce((t, i) => t + i.quantos * i.produto.preco, 0) };
}
/** "2 Pó modelador, 1 Balm de barba" */
export const listar = (itens: readonly { nome: string; quantidade: number }[]) => itens.map((i) => `${i.quantidade} ${i.nome}`).join(', ');
