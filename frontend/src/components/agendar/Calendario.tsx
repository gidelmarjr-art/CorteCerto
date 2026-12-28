'use client';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useCadastro } from '@/components/ui/Cadastro';
import { dataLonga, diaDaSemana, expediente, falaHora, mesCurto, mesDe, nomeDoDia, nomeDoMes, numeroDoDia, paraMin, semanasDoMes, somaDias, somaMeses } from '@/lib/tempo';
import type { Vagas } from '@/lib/tipos';

const PASSOS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -28, PageDown: 28 };

/** O mês em tela cheia: cada dia mostra a primeira vaga e quantas ainda há. Em telas estreitas, viram pontos. */
export function Calendario({ hoje, data, vagas, legenda, aberto, aoEscolher }: {
  hoje: string;
  data: string;
  /** undefined enquanto carrega */
  vagas: Vagas | undefined;
  legenda: string;
  /** a casa abre e o barbeiro escolhido trabalha */
  aberto: (data: string) => boolean;
  aoEscolher: (data: string, clique: boolean) => void;
}) {
  const { barbeiros, funcionamento } = useCadastro(), { diasAbertos } = funcionamento;
  const nomeDe = (id: string | undefined) => barbeiros.find((b) => b.id === id)?.nome ?? '';
  const ultimo = somaDias(hoje, diasAbertos), primeiroMes = mesDe(hoje), ultimoMes = mesDe(ultimo);
  // no fim do mês, a semana atual já aparece no mês seguinte: abre nele, que tem mais dias para escolher
  const vista = (d: string) => { const m = mesDe(somaDias(d, 6 - diaDaSemana(d))); return m > ultimoMes ? ultimoMes : m; };
  const [mes, setMes] = useState(() => vista(data));
  const [foco, setFoco] = useState('');
  const grade = useRef<HTMLDivElement>(null), levar = useRef(false);
  const semanas = useMemo(() => semanasDoMes(mes), [mes]), naTela = semanas.flat();
  const livre = (d: string) => d >= hoje && d <= ultimo && aberto(d);
  const entrada = [foco, data].find((d) => d && naTela.includes(d) && livre(d)) ?? naTela.find(livre);

  // a data também muda de fora: folga do barbeiro ou o botão Hoje
  useEffect(() => { setFoco(''); setMes((m) => (semanasDoMes(m).flat().includes(data) ? m : vista(data))); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (levar.current) { levar.current = false; grade.current?.querySelector<HTMLElement>(`[data-dia="${foco}"]`)?.focus(); } }, [foco, mes]);

  const tecla = (e: KeyboardEvent) => {
    const de = (e.target as HTMLElement).dataset.dia, passo = PASSOS[e.key];
    if (!de || (!passo && e.key !== 'Home' && e.key !== 'End')) return;
    e.preventDefault();
    const dia = diaDaSemana(de), sentido = passo ? Math.sign(passo) : e.key === 'Home' ? 1 : -1;
    let novo = somaDias(de, passo ?? (e.key === 'Home' ? -dia : 6 - dia));
    // pula os dias fechados sem sair do período aberto
    while (novo >= hoje && novo <= ultimo && !aberto(novo)) novo = somaDias(novo, Math.abs(passo ?? 1) === 7 ? sentido * 7 : sentido);
    if (!livre(novo)) return;
    levar.current = true;
    setFoco(novo);
    if (!naTela.includes(novo)) setMes(mesDe(novo));
  };

  const seta = (n: 1 | -1, rotulo: string, parou: boolean) => (
    <button type="button" aria-label={rotulo} disabled={parou} onClick={() => setMes(somaMeses(mes, n))} className="grid size-12 place-items-center rounded-full transition-colors duration-150 not-disabled:hover:bg-gelo3 disabled:opacity-35">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={n < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>
    </button>
  );

  return (
    <div className="calendario @container/calendario overflow-clip rounded-painel bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-[clamp(14px,1.6vw,24px)]">
        <div className="flex items-center gap-4">
          <p className="w-16 shrink-0 overflow-clip rounded-2xl bg-tinta p-1 text-center leading-none text-white">
            <span className="sr-only">Hoje é {dataLonga(hoje)}</span>
            <span aria-hidden="true" className="block pt-1 pb-1.5 text-[0.8125rem] font-semibold first-letter:uppercase">{mesCurto(hoje)}</span>
            <span aria-hidden="true" className="block rounded-xl bg-white py-1.5 text-[1.375rem] font-bold text-tinta tabular-nums">{numeroDoDia(hoje)}</span>
          </p>
          <div>
            <h3 id="t-mes" aria-live="polite" className="text-[clamp(1.5rem,2.3vw,2.25rem)] first-letter:uppercase">{nomeDoMes(mes)}</h3>
            <p className="mt-1.5 text-peq text-cinza">{legenda}</p>
          </div>
        </div>
        <div className="flex items-center rounded-full bg-gelo2">
          {seta(-1, 'Mês anterior', mes <= primeiroMes)}
          <button type="button" onClick={() => { const d = [...Array(diasAbertos + 1).keys()].map((i) => somaDias(hoje, i)).find((x) => aberto(x) && (!vagas || Object.keys(vagas[x] ?? {}).length > 0)) ?? hoje; setMes(vista(d)); aoEscolher(d, false); }} className="h-12 rounded-full px-4 font-semibold transition-colors duration-150 hover:bg-gelo3">Hoje</button>
          {seta(1, 'Próximo mês', mes >= ultimoMes)}
        </div>
      </div>
      <div ref={grade} role="grid" aria-labelledby="t-mes" onKeyDown={tecla}>
        <div role="row" className="grid grid-cols-7 border-t border-gelo3">
          {[0, 1, 2, 3, 4, 5, 6].map((d) => <div key={d} role="columnheader" className="py-2.5 text-center text-peq font-semibold first-letter:uppercase"><span className="sr-only">{nomeDoDia(d)}</span><span aria-hidden="true" className="inline-block first-letter:uppercase">{nomeDoDia(d).slice(0, 3)}</span></div>)}
        </div>
        {semanas.map((semana) => (
          <div key={semana[0]} role="row" className="grid grid-cols-7 border-t border-gelo3">
            {semana.map((d) => {
              const pode = livre(d), horas = Object.keys(vagas?.[d] ?? {}), primeira = horas[0], hora = falaHora(paraMin(primeira) ?? 0), quem = nomeDe(vagas?.[d]?.[primeira ?? '']), n = horas.length, noPrazo = d >= hoje && d <= ultimo;
              const motivo = !noPrazo ? '' : !expediente(d, funcionamento) ? 'Fechado' : !pode ? 'Folga' : vagas && !n ? 'Lotado' : '';
              const dito = `${dataLonga(d)}${!noPrazo ? ', fora do período' : motivo ? `, ${motivo.toLowerCase()}` : n ? `, ${n} ${n > 1 ? 'horários livres' : 'horário livre'}, o primeiro às ${hora} com ${quem}` : ''}`;
              return (
                <div key={d} role="gridcell" aria-selected={d === data} className="min-h-14 border-gelo3 not-first:border-l @min-[560px]/calendario:min-h-18 @min-[760px]/calendario:min-h-[clamp(104px,13.4svh,136px)]">
                  <button type="button" data-dia={d} disabled={!pode} aria-label={dito} aria-current={d === hoje ? 'date' : undefined} tabIndex={d === entrada ? 0 : -1} onClick={() => aoEscolher(d, true)} className="dia">
                    <span className="flex items-center gap-0.5 @min-[760px]/calendario:gap-1.5"><span className="dia-n">{numeroDoDia(d)}</span>{mesDe(d) !== mes && <span className={`text-[0.6875rem] @min-[760px]/calendario:inline @min-[760px]/calendario:text-peq ${d === naTela[0] || numeroDoDia(d) === 1 ? '' : 'hidden'}`}>{mesCurto(d)}</span>}</span>
                    {motivo ? <span className="hidden px-0.5 text-peq @min-[760px]/calendario:block">{motivo}</span> : pode && (
                      <>
                        <span className="hidden w-full @min-[760px]/calendario:block">
                          <span className={`dia-vaga block ${primeira ? '' : 'invisible'}`}><span className="block font-semibold tabular-nums">{hora}</span><span className="block truncate text-[0.8125rem]">com {quem}</span></span>
                          <span className="mt-1 block px-0.5 text-[0.8125rem] whitespace-nowrap">{n > 1 ? `+ ${n - 1} ${n > 2 ? 'horários' : 'horário'}` : '\u00a0'}</span>
                        </span>
                        <span className="flex h-1.5 gap-0.5 @min-[760px]/calendario:hidden">{Array.from({ length: n > 10 ? 3 : n > 4 ? 2 : n ? 1 : 0 }, (_, i) => <span key={i} className="dia-ponto" />)}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
