'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { buscarHorarios, listarAgendamentos, mudarStatus, ouvirAgenda } from '@/lib/api';
import { mascaraTelefone } from '@/lib/contato';
import { listar } from '@/lib/sacola';
import { linkVaga } from '@/lib/proximo';
import { agora, dataLonga, diaDaSemana, ehData, expediente, falaDia, falaDuracao, falaHora, naSemana, paraMin, reais, somaDias } from '@/lib/tempo';
import { usePainel } from './Contexto';
import { ErroApi, type Agendamento, type Horario, type Status } from '@/lib/tipos';

const PX = 1.5; // altura de um minuto na grade
const NOME_STATUS: Record<Status, string> = { confirmado: 'Confirmado', concluido: 'Concluído', faltou: 'Faltou', cancelado: 'Cancelado' };

interface Dia { data: string; porBarbeiro: Record<string, { lista: Agendamento[]; vagas: Horario[] }> }
const inicioDe = (a: Agendamento) => paraMin(a.inicio.slice(11)) ?? 0;
const fimDe = (a: Agendamento) => inicioDe(a) + a.duracao;

/** A agenda de um dia, uma coluna por barbeiro. */
export function Dia() {
  const { aoExpirar, cadastro: { barbeiros: equipe, diasFechados, funcionamento }, recarregar } = usePainel(), { passo } = funcionamento, url = useSearchParams(), pedida = url.get('data'), ver = url.get('ver') ?? undefined;
  const nomeBarbeiro = (id: string) => equipe.find((b) => b.id === id)?.nome ?? '';
  const [relogio, setRelogio] = useState<ReturnType<typeof agora>>();
  const [data, setData] = useState('');
  const [dia, setDia] = useState<Dia>();
  const [erro, setErro] = useState('');
  const [aberto, setAberto] = useState<string>();
  const [quem, setQuem] = useState(equipe.find((b) => b.ativo)?.id ?? '');
  const [salvando, setSalvando] = useState(false);
  const pedido = useRef(0);

  // começa em hoje ou, se a casa está fechada, no próximo dia de trabalho
  useEffect(() => {
    const a = agora();
    setRelogio(a);
    let d = a.data;
    for (let i = 0; i < 14 && !expediente(d, funcionamento); i++) d = somaDias(d, 1);
    setData((x) => x || d);
    const id = setInterval(() => setRelogio(agora()), 30_000);
    return () => clearInterval(id);
  }, [funcionamento]);

  // o aviso de quem ficou fora do horário traz direto para o dia e o atendimento
  useEffect(() => { if (ehData(pedida)) { setData(pedida); setAberto(ver); } }, [pedida, ver]);

  const carregar = useCallback(async () => {
    if (!data) return;
    const n = ++pedido.current;
    try {
      const partes = await Promise.all(equipe.map(async (b) => { const [lista, vagas] = await Promise.all([listarAgendamentos(b.id, data), b.ativo ? buscarHorarios(b.id, data) : []]); return [b.id, { lista, vagas }] as const; }));
      if (n === pedido.current) { setDia({ data, porBarbeiro: Object.fromEntries(partes) }); setErro(''); }
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) aoExpirar();
      else if (n === pedido.current) setErro('Não deu para carregar a agenda deste dia.');
    }
  }, [aoExpirar, data, equipe]);
  useEffect(() => { void carregar(); return ouvirAgenda(() => void carregar()); }, [carregar]);

  const atual = dia?.data === data ? dia : undefined, casa = data ? expediente(data, funcionamento) : null;
  const todos = useMemo(() => (atual ? Object.values(atual.porBarbeiro).flatMap((x) => x.lista).filter((a) => a.status !== 'cancelado').sort((a, b) => a.inicio.localeCompare(b.inicio)) : []), [atual]);
  // quem já saiu da equipe continua nos dias em que atendeu
  const barbeiros = equipe.filter((b) => b.ativo || atual?.porBarbeiro[b.id]?.lista.some((a) => a.status !== 'cancelado'));
  // se alguém está marcado fora do expediente, a grade cresce até caber
  const pontas = [...(casa ?? []), ...todos.flatMap((a) => [Math.floor(inicioDe(a) / 60) * 60, Math.ceil(fimDe(a) / 60) * 60])], faixa = pontas.length ? [Math.min(...pontas), Math.max(...pontas)] as const : null;
  const motivo = diasFechados.find((d) => d.data === data)?.motivo;
  const ehHoje = !!relogio && data === relogio.data, min = ehHoje ? relogio.min : undefined;
  const confirmados = todos.filter((a) => a.status === 'confirmado'), concluidos = todos.filter((a) => a.status === 'concluido'), faltas = todos.filter((a) => a.status === 'faltou').length;
  const soma = (l: Agendamento[]) => l.reduce((t, a) => t + a.preco, 0);
  const vagas = atual ? Object.values(atual.porBarbeiro).reduce((t, x) => t + x.vagas.filter((v) => v.livre).length, 0) : 0;
  const fila = confirmados.filter((a) => min === undefined || fimDe(a) > min);
  const escolhido = todos.find((a) => a.id === aberto);
  // no celular a grade mostra um barbeiro por vez: abre no de quem foi escolhido
  const doEscolhido = escolhido?.barbeiroId;
  useEffect(() => { if (doEscolhido) setQuem(doEscolhido); }, [doEscolhido]);

  const mudar = async (a: Agendamento, status: Status) => {
    setSalvando(true);
    try { await mudarStatus(a.id, status); if (status === 'cancelado') setAberto(undefined); await Promise.all([carregar(), recarregar()]); } catch (e) { if (e instanceof ErroApi && e.status === 401) aoExpirar(); else setErro(e instanceof ErroApi && e.status === 409 ? e.message : 'Não deu para salvar a mudança. Tente de novo.'); } finally { setSalvando(false); }
  };

  const primeiro = fila[0];
  const achado = !atual ? '' : !casa ? `Casa fechada${motivo ? `: ${motivo}` : ' neste dia'}.${fila.length ? ` ${fila.length === 1 ? 'Um cliente ainda está marcado' : `${fila.length} clientes ainda estão marcados`}.` : ''}` : primeiro
    ? `${min !== undefined && inicioDe(primeiro) <= min ? 'Na cadeira' : 'Próximo'}: ${primeiro.cliente}, ${falaHora(inicioDe(primeiro))}, com ${nomeBarbeiro(primeiro.barbeiroId)}.`
    : 'Nenhum atendimento pela frente neste dia.';
  const horas = faixa ? Array.from({ length: Math.floor((faixa[1] - faixa[0]) / 60) + 1 }, (_, i) => faixa[0] + i * 60) : [];

  return (
    <>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0">
            <h1 className="min-h-[1.15em] text-[clamp(1.625rem,2.4vw,2.125rem)] leading-tight first-letter:uppercase">{data && dataLonga(data)}</h1>
            <p className="mt-1 min-h-[1.5em]" aria-live="polite">{achado}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            <div className="flex items-center gap-1 rounded-full bg-gelo p-1 max-sm:w-full" role="group" aria-label="Mudar o dia">
              <button type="button" aria-label="Dia anterior" onClick={() => setData(somaDias(data, -1))} className="grid size-10 place-items-center rounded-full hover:bg-gelo2"><Seta /></button>
              <button type="button" disabled={ehHoje} onClick={() => relogio && setData(relogio.data)} className="h-10 min-w-22 rounded-full px-4 max-sm:flex-1 text-peq font-semibold hover:bg-gelo2 disabled:text-cinza disabled:hover:bg-transparent">{ehHoje ? 'Hoje' : 'Ir para hoje'}</button>
              <button type="button" aria-label="Próximo dia" onClick={() => setData(somaDias(data, 1))} className="grid size-10 place-items-center rounded-full hover:bg-gelo2"><Seta vira /></button>
            </div>
            <Link href={data && relogio && data >= relogio.data ? `/agendar?data=${data}` : '/agendar'} className="botao botao-1 min-h-12 px-5 text-peq max-sm:w-full">Novo agendamento</Link>
          </div>
        </div>
        {erro && <p role="alert" className="mt-5 font-semibold text-erro">{erro} <button type="button" onClick={() => void carregar()} className="underline underline-offset-4">Tentar de novo</button></p>}

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl bg-gelo px-5 py-4 md:grid-cols-4">
          {([['Pela frente', String(fila.length), fila.length === 1 ? 'atendimento' : 'atendimentos'], ['Concluídos', String(concluidos.length), faltas ? `e ${faltas} ${faltas === 1 ? 'falta' : 'faltas'}` : 'sem faltas'], ['Recebido', reais(soma(concluidos)), `de ${reais(soma(concluidos) + soma(confirmados))} no dia`], [`Vagas de ${falaDuracao(passo)}`, String(vagas), 'para preencher']] as const).map(([t, v, u]) => (
            <div key={t}><dt className="text-peq text-cinza">{t}</dt><dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[1.5rem] leading-tight font-semibold tabular-nums">{atual ? v : '–'}<span className="text-peq font-normal text-cinza">{atual && u}</span></dd></div>
          ))}
        </dl>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-label="Grade do dia" className="min-w-0">
            <div role="group" aria-label="Barbeiro" style={{ gridTemplateColumns: `repeat(${barbeiros.length}, minmax(4.75rem, 1fr))` }} className="mb-4 grid gap-1 overflow-x-auto rounded-full bg-gelo p-1 [scrollbar-width:none] md:hidden">
              {barbeiros.map((b) => <button key={b.id} type="button" aria-pressed={b.id === quem} onClick={() => setQuem(b.id)} className={`h-11 truncate rounded-full px-2 text-peq font-semibold ${b.id === quem ? 'bg-tinta text-white' : ''}`}>{b.nome}</button>)}
            </div>
            {!faixa ? data && <p className="rounded-2xl bg-gelo px-6 py-14 text-center">{motivo ?? `A casa não abre ${naSemana(diaDaSemana(data))}`}. Use as setas para ver outro dia.</p> : (
              <div style={{ '--cadeiras': barbeiros.length } as CSSProperties} className="grid grid-cols-[3rem_minmax(0,1fr)] md:grid-cols-[3rem_repeat(var(--cadeiras),minmax(0,1fr))]">
                <span />
                {barbeiros.map((b) => {
                  const n = atual?.porBarbeiro[b.id]?.lista.filter((a) => a.status !== 'cancelado').length ?? 0;
                  return <div key={b.id} className={`px-1.5 pb-3 ${b.id === quem ? '' : 'max-md:hidden'}`}><h2 className="truncate font-corpo text-base font-semibold tracking-normal">{b.nome}</h2><p className="truncate text-peq text-cinza">{b.folga === diaDaSemana(data) && !n ? 'Folga' : `${n} ${n === 1 ? 'horário' : 'horários'}`}</p></div>;
                })}
                <div className="relative" style={{ height: (faixa[1] - faixa[0]) * PX }}>
                  {horas.map((h) => <span key={h} className="absolute -translate-y-1/2 text-[0.8125rem] text-cinza tabular-nums first:translate-y-0 last:-translate-y-full" style={{ top: (h - faixa[0]) * PX }}>{falaHora(h)}</span>)}
                </div>
                {barbeiros.map((b) => {
                  const x = atual?.porBarbeiro[b.id], folga = b.folga === diaDaSemana(data);
                  return (
                    <div key={b.id} className={`relative ${b.id === quem ? '' : 'max-md:hidden'}`} style={{ height: (faixa[1] - faixa[0]) * PX, backgroundImage: `repeating-linear-gradient(var(--color-gelo2) 0 1px, transparent 1px ${60 * PX}px)` }}>
                      {folga || !casa ? <p className="absolute inset-x-1.5 inset-y-0 grid place-items-center rounded-xl bg-gelo text-peq text-cinza">{casa ? 'Folga' : 'Fechado'}</p>
                        : <p className="absolute inset-x-1.5 flex items-center rounded-lg bg-gelo px-3 text-peq text-cinza" style={{ top: (b.almoco - faixa[0]) * PX + 2, height: 60 * PX - 3 }}>Almoço</p>}
                        {x?.vagas.filter((v) => v.livre).map((v) => <Link key={v.hora} href={linkVaga({ barbeiro: b, data, hora: v.hora })} aria-label={`Agendar ${falaHora(paraMin(v.hora) ?? 0)} com ${b.nome}`} className="absolute inset-x-1.5 flex items-center rounded-lg px-3 text-peq font-medium text-transparent transition-colors duration-150 hover:bg-gelo hover:text-tinta focus-visible:bg-gelo focus-visible:text-tinta" style={{ top: ((paraMin(v.hora) ?? 0) - faixa[0]) * PX + 2, height: passo * PX - 3 }}>Agendar {falaHora(paraMin(v.hora) ?? 0)}</Link>)}
                        {x?.lista.filter((a) => a.status !== 'cancelado').map((a) => {
                          const ini = inicioDe(a), alt = a.duracao * PX - 3, agoraMesmo = a.status === 'confirmado' && min !== undefined && ini <= min && fimDe(a) > min;
                          const cor = a.status === 'faltou' ? 'falta text-cinza' : a.status === 'concluido' ? 'bg-gelo2 text-cinza' : agoraMesmo ? 'bg-azul' : 'bg-azul3';
                          return (
                            <button key={a.id} type="button" aria-pressed={a.id === aberto} onClick={() => setAberto(a.id === aberto ? undefined : a.id)} aria-label={`${a.cliente}, ${a.servico}, ${falaHora(ini)}, ${NOME_STATUS[a.status]}`} title={`${a.cliente}, ${a.servico}`}
                              className={`absolute inset-x-1.5 overflow-hidden rounded-lg px-3 text-left leading-tight ${alt < 30 ? 'flex items-center gap-2 text-[0.75rem]' : 'text-peq'} ${alt >= 30 && alt < 46 ? 'flex items-center gap-2' : alt >= 46 ? 'flex flex-col justify-start py-1.5' : ''} ${cor} ${a.id === aberto ? 'outline-3 -outline-offset-1 outline-tinta' : ''}`} style={{ top: (ini - faixa[0]) * PX + 2, height: alt }}>
                              <span className={`block max-w-full truncate font-semibold ${a.status === 'faltou' ? 'w-fit bg-white px-1' : ''}`}>{a.cliente}</span>
                              <span className={`block max-w-full truncate ${alt < 46 ? 'shrink-0' : ''}`}>{alt < 46 ? falaHora(ini) : `${falaHora(ini)}, ${a.servico.toLowerCase()}`}</span>
                            </button>
                          );
                        })}
                      {min !== undefined && min >= faixa[0] && min <= faixa[1] && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-0.5 bg-tinta" style={{ top: (min - faixa[0]) * PX }} />}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="grid gap-6 max-lg:order-first lg:sticky lg:top-6">
            {escolhido && (
              <section aria-label="Atendimento escolhido" className="rounded-2xl bg-tinta p-5 text-white">
                <div className="escuro">
                  <div className="flex items-start justify-between gap-4"><h2 className="text-[1.375rem] leading-tight">{escolhido.cliente}</h2><button type="button" aria-label="Fechar" onClick={() => setAberto(undefined)} className="-mt-1.5 -mr-1.5 grid size-10 shrink-0 place-items-center rounded-full hover:bg-tinta3"><svg viewBox="0 0 20 20" className="size-4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg></button></div>
                  <p className="mt-1 text-cinza2">{escolhido.servico}, {falaDuracao(escolhido.duracao)}, {reais(escolhido.preco)}</p>
                  <p className="mt-3">{falaHora(inicioDe(escolhido))} às {falaHora(fimDe(escolhido))}, com {nomeBarbeiro(escolhido.barbeiroId)}</p>
                  <p>{mascaraTelefone(escolhido.telefone)}</p>
                  {escolhido.produtos.length > 0 && <p className="mt-3 rounded-xl bg-tinta2 px-4 py-3">Separar: {listar(escolhido.produtos)} <span className="whitespace-nowrap">({reais(escolhido.produtos.reduce((t, p) => t + p.quantidade * p.preco, 0))})</span></p>}
                  {escolhido.observacao && <p className="mt-3 rounded-xl bg-tinta2 px-4 py-3">{escolhido.observacao}</p>}
                  <p className="mt-4 font-semibold">{NOME_STATUS[escolhido.status]}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {escolhido.status === 'confirmado' ? <>
                      <button type="button" disabled={salvando} onClick={() => mudar(escolhido, 'concluido')} className="botao botao-1 col-span-2 min-h-11 px-4 text-peq">Concluir</button>
                      <button type="button" disabled={salvando} onClick={() => mudar(escolhido, 'faltou')} className="botao botao-2 min-h-11 px-4 text-peq">Faltou</button>
                      <button type="button" disabled={salvando} onClick={() => mudar(escolhido, 'cancelado')} className="botao botao-2 min-h-11 px-4 text-peq">Cancelar</button>
                    </> : <button type="button" disabled={salvando} onClick={() => mudar(escolhido, 'confirmado')} className="botao botao-2 col-span-2 min-h-11 px-4 text-peq">Voltar para confirmado</button>}
                  </div>
                </div>
              </section>
            )}
            <section aria-labelledby="t-fila" className="rounded-2xl bg-gelo p-5">
              <h2 id="t-fila" className="font-corpo text-base font-semibold tracking-normal">{ehHoje ? 'Quem vem agora' : 'Primeiros do dia'}</h2>
              {fila.length ? (
                <ol className="mt-2">
                  {fila.slice(0, 6).map((a) => (
                    <li key={a.id}><button type="button" onClick={() => { setAberto(a.id); setQuem(a.barbeiroId); }} className="-mx-2 grid w-[calc(100%+1rem)] grid-cols-[4rem_1fr] items-baseline rounded-xl px-2 py-2 text-left hover:bg-gelo2"><span className="font-semibold tabular-nums">{falaHora(inicioDe(a))}</span><span className="min-w-0"><span className="block truncate font-medium">{a.cliente}</span><span className="block truncate text-peq text-cinza">{a.servico}, com {nomeBarbeiro(a.barbeiroId)}</span></span></button></li>
                  ))}
                </ol>
              ) : <p className="mt-2 text-peq text-cinza">{atual ? `Ninguém na fila ${falaDia(data) === 'hoje' ? 'até o fim do dia' : 'neste dia'}.` : 'Carregando a agenda.'}</p>}
              {fila.length > 6 && <p className="mt-2 text-peq text-cinza">e mais {fila.length - 6} depois</p>}
            </section>
          </aside>
        </div>
    </>
  );
}

function Seta({ vira = false }: { vira?: boolean }) {
  return <svg viewBox="0 0 20 20" className={`size-5 ${vira ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4.5 6.5 10l5.500 5.500" /></svg>;
}
