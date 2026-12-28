'use client';
import { useEffect, useState } from 'react';
import { semana, situacao } from '@/lib/tempo';
import { useCadastro } from './Cadastro';

/** Calculado só no navegador: a página é gerada antes e não sabe que horas são para quem lê. */
function useSituacao() {
  const { funcionamento } = useCadastro();
  const [s, setS] = useState<ReturnType<typeof situacao>>();
  useEffect(() => {
    const ler = () => setS(situacao(funcionamento));
    ler();
    const id = setInterval(ler, 60_000);
    return () => clearInterval(id);
  }, [funcionamento]);
  return s;
}

export function Situacao({ className = '' }: { className?: string }) {
  const s = useSituacao();
  return <p className={`min-h-[1.5em] font-semibold ${className}`}>{s?.texto}</p>;
}

export function Horarios() {
  const s = useSituacao(), { funcionamento } = useCadastro();
  return (
    <table className="w-full text-lead tabular-nums">
      <caption className="sr-only">Horário de funcionamento</caption>
      <tbody>
        {semana(funcionamento).map((d) => (
          <tr key={d.dia} className={d.dia === s?.dia ? 'font-bold' : 'text-cinza'}>
            <th scope="row" className="py-1.5 text-left [font-weight:inherit] first-letter:uppercase">{d.nome}{d.dia === s?.dia ? ', hoje' : ''}</th>
            <td className="py-1.5 text-right">{d.texto}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
