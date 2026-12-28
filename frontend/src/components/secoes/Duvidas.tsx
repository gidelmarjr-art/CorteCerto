'use client';
import { useState } from 'react';
import { Entra } from '@/components/ui/Movimento';
import { duvidas } from '@/lib/dados';

export function Duvidas() {
  const [aberta, setAberta] = useState(0);
  return (
    <section id="duvidas" className="px-margem py-secao">
      <div className="grid gap-x-[6vw] gap-y-10 md:grid-cols-2">
        <Entra className="flex flex-col justify-between gap-10 overflow-clip">
          <h2>Antes de <br />sentar</h2>
          <img src="/img/pente.webp" alt="" width={1500} height={366} loading="lazy" className="w-full -rotate-6 py-6 max-md:hidden" />
        </Entra>
        <Entra atraso={0.08}>
          <ul className="grid gap-2">
            {duvidas.map((d, i) => (
              <li key={d.p} className="rounded-[20px] bg-gelo2">
                <h3 className="font-corpo text-lead tracking-normal">
                  <button type="button" aria-expanded={aberta === i} aria-controls={`duvida-${i}`} onClick={() => setAberta(aberta === i ? -1 : i)} className="flex w-full items-center justify-between gap-6 rounded-[20px] px-6 py-5 text-left font-semibold">
                    {d.p}
                    <svg viewBox="0 0 20 20" className={`size-5 shrink-0 transition-transform duration-300 ease-saida ${aberta === i ? 'rotate-45' : ''}`} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M10 3v14M3 10h14" /></svg>
                  </button>
                </h3>
                <div id={`duvida-${i}`} className={`dobra ${aberta === i ? 'aberta' : ''}`}><div><p className="max-w-[36rem] px-6 pb-6">{d.r}</p></div></div>
              </li>
            ))}
          </ul>
        </Entra>
      </div>
    </section>
  );
}
