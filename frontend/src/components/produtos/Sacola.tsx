'use client';
import Link from 'next/link';
import { linkWhatsApp } from '@/lib/contato';
import { listar, useSacola } from '@/lib/sacola';
import { reais } from '@/lib/tempo';

/** A barra de baixo com o que foi separado. Só aparece quando há algo nela. */
export function Sacola() {
  const { itens, unidades, total } = useSacola();
  if (!unidades) return null;
  const lista = listar(itens.map((i) => ({ nome: i.produto.nome, quantidade: i.quantos })));
  const pedido = linkWhatsApp(`Oi, CorteCerto! Quero separar para retirar: ${lista}. Total: ${reais(total)}.`);
  return (
    <>
      <div className="h-24 bg-tinta" aria-hidden="true" />
      <aside aria-label="Produtos separados" className="reserva sacola escuro fixed inset-x-0 bottom-0 z-40 bg-tinta text-white">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-x-[clamp(12px,2.4vw,40px)] px-margem py-3 md:py-4">
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-semibold whitespace-nowrap tabular-nums">{unidades} {unidades > 1 ? 'produtos' : 'produto'}, {reais(total)}</p>
            <p className="truncate text-peq text-cinza2 max-md:hidden">{lista}</p>
            <a href={pedido} target="_blank" rel="noreferrer" className="-mb-2 inline-flex min-h-8 items-center text-peq whitespace-nowrap text-azul2 underline underline-offset-4 md:hidden">Pedir no WhatsApp</a>
          </div>
          <a href={pedido} target="_blank" rel="noreferrer" className="botao botao-2 shrink-0 max-md:hidden">Pedir no WhatsApp</a>
          <Link href="/agendar" className="botao botao-1 shrink-0 max-md:min-h-12 max-md:px-5">Retirar no corte</Link>
        </div>
      </aside>
    </>
  );
}
