'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Marca } from '@/components/ui/Marca';
import { diaDaSemana, falaHora, mesCurto, nomeDoDia, numeroDoDia, paraMin } from '@/lib/tempo';
import { usePainel } from './Contexto';

const TELAS = [['/painel', 'Agenda'], ['/painel/servicos', 'Serviços'], ['/painel/barbeiros', 'Barbeiros'], ['/painel/produtos', 'Produtos'], ['/painel/horarios', 'Horários']] as const;

/** O que não muda de uma tela para outra: marca, telas e o aviso de quem ficou sem atendimento. */
export function Moldura({ children }: { children: ReactNode }) {
  const aqui = usePathname(), { sair } = usePainel(), telas = useRef<HTMLElement>(null);
  // em telas muito estreitas as abas correm de lado: a atual fica à vista
  useEffect(() => { const nav = telas.current, aba = nav?.querySelector<HTMLElement>('[aria-current]'); if (nav && aba) nav.scrollLeft = aba.offsetLeft - nav.offsetLeft - (nav.clientWidth - aba.offsetWidth) / 2; }, [aqui]);
  return (
    <div className="min-h-svh bg-white">
      <header className="flex flex-wrap items-center justify-between gap-x-6 bg-gelo px-margem lg:h-16">
        <div className="flex h-14 items-center gap-2.5"><Marca className="size-6" /><span className="font-titulo text-[1.1875rem] font-bold tracking-[-0.03em]">CorteCerto</span><span className="text-peq text-cinza max-[359px]:hidden">Painel</span></div>
        <nav ref={telas} aria-label="Telas do painel" className="-mx-1 flex gap-0.5 overflow-x-auto max-[420px]:gap-0 py-1 [scrollbar-width:none] max-lg:order-last max-lg:w-[calc(100%+0.5rem)] max-lg:justify-between max-lg:pb-2.5">
          {TELAS.map(([href, nome]) => <Link key={href} href={href} aria-current={aqui === href ? 'page' : undefined} className="flex h-11 shrink-0 items-center rounded-full px-2.5 text-peq font-medium hover:bg-gelo2 aria-[current]:bg-tinta aria-[current]:text-white max-[420px]:px-1.5 max-[420px]:text-[0.84rem] sm:px-4">{nome}</Link>)}
        </nav>
        <div className="flex gap-5 text-peq font-medium"><Link href="/" className="py-2.5 underline-offset-4 hover:underline">Ver o site</Link><button type="button" onClick={sair} className="py-2.5 underline-offset-4 hover:underline">Sair</button></div>
      </header>
      <main id="conteudo" className="px-margem pt-7 pb-16">
        <ForaDoHorario />
        {children}
      </main>
    </div>
  );
}

/** Some sozinho quando cada um for cancelado, ou quando o horário voltar a servir. */
function ForaDoHorario() {
  const { cadastro, fora } = usePainel(), n = fora.length;
  if (!n) return null;
  const link = (a: (typeof fora)[number]) => {
    const [data = '', hora = ''] = a.inicio.split('T'), dia = nomeDoDia(diaDaSemana(data));
    return <li key={a.id}><Link href={`/painel?data=${data}&ver=${a.id}`} className="flex min-h-11 flex-wrap items-center gap-x-2 rounded-xl bg-white px-4 py-2 text-peq hover:bg-gelo"><span className="font-semibold">{a.cliente}</span><span>{dia}, {numeroDoDia(data)} {mesCurto(data)}, {falaHora(paraMin(hora) ?? 0)} com {cadastro.barbeiros.find((b) => b.id === a.barbeiroId)?.nome}</span></Link></li>;
  };
  return (
    <section aria-labelledby="t-fora" className="mb-7 rounded-2xl bg-azul3 p-5">
      <h2 id="t-fora" className="font-corpo text-base font-semibold tracking-normal">{n === 1 ? 'Um cliente já tinha marcado em um horário que não atende mais' : `${n} clientes já tinham marcado em horários que não atendem mais`}</h2>
      <p className="mt-1">Avise e cancele, ou volte atrás na mudança de horário.</p>
      <ul className="mt-3 flex flex-wrap gap-2">{fora.slice(0, 4).map(link)}</ul>
      {n > 4 && <details className="mt-2"><summary className="w-fit cursor-pointer py-2 font-semibold">Ver mais {n - 4}</summary><ul className="mt-1 flex flex-wrap gap-2">{fora.slice(4).map(link)}</ul></details>}
    </section>
  );
}
