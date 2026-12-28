'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Entra } from '@/components/ui/Movimento';
import { buscarHorarios, ouvirAgenda } from '@/lib/api';
import { useCadastro } from '@/components/ui/Cadastro';
import { linkVaga } from '@/lib/proximo';
import { agora, diaDaSemana, expediente, falaDia, falaHora, naSemana, numeroDoDia, paraMin, somaDias } from '@/lib/tempo';
import { queCabe } from '@/lib/texto';
import type { Horario } from '@/lib/tipos';

type Grade = Record<string, Horario[]>;

/** A agenda de verdade, na página: cada vaga leva direto para a reserva. */
export function Agenda() {
  const { barbeiros, funcionamento } = useCadastro();
  const [dias, setDias] = useState<string[]>();
  const [dia, setDia] = useState('');
  const [grade, setGrade] = useState<{ dia: string; g: Grade }>();
  const [erro, setErro] = useState(false);
  const pedido = useRef(0);

  // os próximos seis dias em que a casa abre; hoje sai da lista quando já não há vaga
  useEffect(() => {
    const { data, min } = agora(), lista: string[] = [];
    for (let i = 0; lista.length < 6 && i <= funcionamento.diasAbertos; i++) { const d = somaDias(data, i), f = expediente(d, funcionamento); if (f && (i > 0 || min < f[1] - 60)) lista.push(d); }
    setDias(lista);
    setDia(lista[0] ?? '');
  }, [funcionamento]);

  useEffect(() => {
    if (!dia) return;
    const ler = () => {
      const n = ++pedido.current;
      setErro(false);
      Promise.all(barbeiros.map(async (b) => [b.id, await buscarHorarios(b.id, dia)] as const))
        .then((g) => { if (n === pedido.current) setGrade({ dia, g: Object.fromEntries(g) }); })
        .catch(() => { if (n === pedido.current) setErro(true); });
    };
    ler();
    return ouvirAgenda(ler);
  }, [barbeiros, dia]);

  const pronta = grade?.dia === dia ? grade.g : undefined;
  return (
    <section id="agenda" className="px-margem py-secao">
      <Entra className="grid items-end gap-x-16 gap-y-6 md:grid-cols-[1fr_24rem]">
        <h2>A agenda <br />está aberta</h2>
        <p className="text-lead">Estas são as cadeiras de verdade, com o que ainda está livre. Toque em um horário para reservar.</p>
      </Entra>
      <div role="group" aria-label="Dia" className="mt-[clamp(36px,4.5vw,72px)] flex flex-wrap gap-2 max-md:grid max-md:grid-cols-3">
        {(dias ?? Array.from({ length: 6 }, () => '')).map((d, i) => (
          <button key={d || i} type="button" disabled={!d} aria-pressed={d === dia && !!d} onClick={() => setDia(d)} className={`botao min-h-12 px-3 md:min-w-36 md:px-6 ${d && d === dia ? 'bg-tinta text-white' : 'botao-2'}`}>
            <span className="first-letter:uppercase">{d && `${falaDia(d)}, ${numeroDoDia(d)}`}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite" className="sr-only">{pronta && `Horários de ${falaDia(dia)} carregados.`}</div>
      {erro && <p role="alert" className="mt-8 font-semibold text-erro">Não deu para carregar a agenda. Vamos tentar de novo em instantes.</p>}
      {dias?.length === 0 && <p className="text-lead">A casa está em recesso e ainda não abriu novos dias para reserva.</p>}
      <ul className="mt-10 grid gap-3">
        {dias?.length !== 0 && barbeiros.map((b, i) => {
          const hs = pronta?.[b.id], livres = hs?.filter((h) => h.livre).length ?? 0, folga = !!dia && diaDaSemana(dia) === b.folga;
          return (
            <li key={b.id}>
              <Entra atraso={i * 0.06}>
                <div className="grid items-center gap-x-10 gap-y-5 rounded-painel bg-gelo2 p-[clamp(18px,2vw,32px)] md:grid-cols-[17rem_1fr]">
                  <div className="@container min-w-0">
                    <h3 style={queCabe(b.nome, 'clamp(2.25rem, 4vw, 3.75rem)')}>{b.nome}</h3>
                    <p className="mt-2 font-semibold">{b.especialidade}</p>
                  </div>
                  <div className="min-h-26">
                    {folga ? <p className="flex min-h-26 items-center text-lead">Folga {naSemana(b.folga ?? 0)}. Escolha outro dia para cortar com {b.nome}.</p>
                      : hs && !livres ? <p className="flex min-h-26 items-center text-lead">Dia completo. O próximo com vaga está nos botões acima.</p>
                      : (
                        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-10">
                          {(hs ?? Array.from({ length: 20 }, (_, k) => ({ hora: String(k), livre: undefined }))).map((h) => {
                            const t = falaHora(paraMin(h.hora) ?? 0);
                            return (
                              <li key={h.hora} className={h.livre === false ? 'max-sm:hidden' : ''}>
                                {h.livre === undefined ? <span className="hora w-full bg-gelo3/50" />
                                  : h.livre ? <Link href={linkVaga({ barbeiro: b, data: dia, hora: h.hora })} aria-label={`Reservar ${falaDia(dia)} às ${t} com ${b.nome}`} className="hora hora-livre w-full">{t}</Link>
                                  : <span className="hora hora-cheia w-full"><span className="sr-only">Ocupado: </span>{t}</span>}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                  </div>
                </div>
              </Entra>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
