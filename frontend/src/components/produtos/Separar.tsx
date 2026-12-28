'use client';
import { useRef } from 'react';
import type { Produto } from '@/lib/dados';
import { separar, useSacola } from '@/lib/sacola';

/** "Separar" vira um contador depois do primeiro toque, sem mudar de tamanho. */
export function Separar({ produto: { id, nome } }: { produto: Produto }) {
  const { sacola } = useSacola(), n = sacola[id] ?? 0, caixa = useRef<HTMLDivElement>(null);
  // o botão tocado some na troca: o foco passa para o que ficou no lugar
  const muda = (quantos: number) => {
    separar(id, quantos);
    if ((n === 0) !== (quantos === 0)) requestAnimationFrame(() => caixa.current?.querySelector<HTMLElement>('[data-foco]')?.focus({ preventScroll: true }));
  };
  return (
    <div ref={caixa} className="w-full max-w-[13rem]">
      {n === 0 ? <button type="button" data-foco aria-label={`Separar ${nome}`} onClick={() => muda(1)} className="botao botao-1 w-full px-4">Separar</button> : (
        <div role="group" aria-label={`${nome}, quantidade`} className="contador flex min-h-13 items-center justify-between rounded-full bg-tinta p-1 text-white">
          <button type="button" aria-label={n === 1 ? `Tirar ${nome}` : 'Menos um'} onClick={() => muda(n - 1)} className="conta"><Sinal /></button>
          <span aria-live="polite" className="font-semibold tabular-nums">{n}<span className="sr-only"> na sacola</span></span>
          <button type="button" data-foco aria-label="Mais um" disabled={n >= 9} onClick={() => muda(n + 1)} className="conta"><Sinal mais /></button>
        </div>
      )}
    </div>
  );
}
const Sinal = ({ mais = false }) => <svg viewBox="0 0 24 24" className="size-5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d={mais ? 'M5 12h14M12 5v14' : 'M5 12h14'} /></svg>;
