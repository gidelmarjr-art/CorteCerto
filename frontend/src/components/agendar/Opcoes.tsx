'use client';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';

/** Grupo de escolha única: Tab entra uma vez, as setas andam, como num rádio de verdade. */
export function Opcoes<T extends string>({ rotulo, valor, itens, aoEscolher, className, classeItem, desenha }: {
  rotulo: string;
  valor: T | undefined;
  itens: readonly { id: T; fechado?: boolean; dito?: string }[];
  aoEscolher: (id: T) => void;
  className: string;
  classeItem: string;
  desenha: (id: T) => ReactNode;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const abertos = itens.filter((i) => !i.fechado), entrada = abertos.some((i) => i.id === valor) ? valor : abertos[0]?.id;
  const tecla = (e: KeyboardEvent) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const de = abertos.findIndex((i) => i.id === (document.activeElement as HTMLElement | null)?.dataset.id), novo = abertos[(de + passo + abertos.length) % abertos.length];
    if (!novo) return;
    aoEscolher(novo.id);
    caixa.current?.querySelector<HTMLElement>(`[data-id="${novo.id}"]`)?.focus();
  };
  return (
    <div ref={caixa} role="radiogroup" aria-label={rotulo} className={className} onKeyDown={tecla}>
      {itens.map((i) => (
        <button key={i.id} type="button" role="radio" data-id={i.id} aria-checked={i.id === valor} aria-label={i.dito} disabled={i.fechado} tabIndex={i.id === entrada ? 0 : -1} onClick={() => aoEscolher(i.id)} className={classeItem}>
          {desenha(i.id)}
        </button>
      ))}
    </div>
  );
}
