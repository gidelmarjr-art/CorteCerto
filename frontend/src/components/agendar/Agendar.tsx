'use client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { buscarVagas, criarAgendamento, ouvirAgenda } from '@/lib/api';
import { FotoProduto } from '@/components/produtos/FotoProduto';
import { useCadastro } from '@/components/ui/Cadastro';
import { mascaraTelefone } from '@/lib/contato';
import { agora, dataLonga, diaDaSemana, ehData, expediente, falaDia, falaDuracao, falaHora, mesCurto, naSemana, numeroDoDia, paraMin, reais, somaDias } from '@/lib/tempo';
import { esvaziar, separar, useSacola } from '@/lib/sacola';
import { ErroApi, type Reserva, type Vagas } from '@/lib/tipos';
import { Calendario } from './Calendario';
import { Confirmado } from './Confirmado';
import { Opcoes } from './Opcoes';

const QUALQUER = 'qualquer';
const TURNOS = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1440]] as const;

export function Agendar() {
  const { barbeiros, funcionamento, servicos } = useCadastro(), { diasAbertos } = funcionamento;
  const url = useSearchParams();
  const [servicoId, setServico] = useState(() => servicos.find((s) => s.id === url.get('servico'))?.id);
  const [barbeiroId, setBarbeiro] = useState(() => barbeiros.find((b) => b.id === url.get('barbeiro'))?.id ?? QUALQUER);
  const [hoje, setHoje] = useState('');
  const [data, setData] = useState('');
  const [hora, setHora] = useState<string | undefined>(() => (paraMin(url.get('hora')) === undefined ? undefined : url.get('hora') ?? undefined));
  const [vagas, setVagas] = useState<{ chave: string; v: Vagas }>();
  const [aviso, setAviso] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erros, setErros] = useState<{ servico?: string; hora?: string; nome?: string; telefone?: string; geral?: string }>({});
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<Reserva>();
  const { itens: separados, total: totalSeparado } = useSacola();
  const pedido = useRef(0), secaoServico = useRef<HTMLElement>(null), secaoHora = useRef<HTMLElement>(null), painelDia = useRef<HTMLDivElement>(null), campoNome = useRef<HTMLInputElement>(null), campoTel = useRef<HTMLInputElement>(null);

  const servico = servicos.find((s) => s.id === servicoId), barbeiro = barbeiros.find((b) => b.id === barbeiroId);
  const chave = `${barbeiroId}|${servicoId ?? ''}`, livresPorDia = vagas?.chave === chave ? vagas.v : undefined, doDia = livresPorDia && (livresPorDia[data] ?? {});
  const aberto = useCallback((d: string) => !!expediente(d, funcionamento) && barbeiro?.folga !== diaDaSemana(d), [barbeiro, funcionamento]);
  const dias = useMemo(() => (hoje ? Array.from({ length: diasAbertos + 1 }, (_, i) => somaDias(hoje, i)) : []), [diasAbertos, hoje]);

  // o dia vem do link ou é o primeiro em que ainda dá para ser atendido
  useEffect(() => {
    const { data: h, min } = agora(), pedida = url.get('data');
    setHoje(h);
    const lista = Array.from({ length: diasAbertos + 1 }, (_, i) => somaDias(h, i));
    setData(ehData(pedida) && lista.includes(pedida) && expediente(pedida, funcionamento) ? pedida : lista.find((d) => { const f = expediente(d, funcionamento); return f && (d !== h || min < f[1] - 60); }) ?? h);
  }, [diasAbertos, funcionamento, url]);

  // folga do barbeiro escolhido: passa para o próximo dia dele
  useEffect(() => {
    if (!data || aberto(data)) return;
    const novo = dias.find((d) => d > data && aberto(d)) ?? dias.find(aberto);
    if (novo && barbeiro) { setData(novo); setHora(undefined); setAviso(`${barbeiro.nome} folga ${naSemana(barbeiro.folga ?? 0)}. Passamos para ${falaDia(novo)}, dia ${numeroDoDia(novo)}.`); }
  }, [aberto, barbeiro, data, dias]);

  // o calendário inteiro vem de uma vez: trocar de dia ou de mês não espera nada
  const carregar = useCallback(async () => {
    const n = ++pedido.current;
    try {
      const v = await buscarVagas(servicoId, barbeiroId === QUALQUER ? undefined : barbeiroId);
      if (n !== pedido.current) return;
      setVagas({ chave: `${barbeiroId}|${servicoId ?? ''}`, v });
      setErros((e) => ({ ...e, geral: undefined }));
    } catch { if (n === pedido.current) setErros((e) => ({ ...e, geral: 'Não deu para carregar os horários. Tente de novo em instantes.' })); }
  }, [barbeiroId, servicoId]);
  useEffect(() => { void carregar(); return ouvirAgenda(() => void carregar()); }, [carregar]);

  // o horário escolhido pode não caber no serviço ou ter sido preenchido
  useEffect(() => {
    if (!doDia || !hora || doDia[hora]) return;
    setHora(undefined);
    setAviso(`${falaHora(paraMin(hora) ?? 0)} não está livre${servico ? ` para ${servico.nome.toLowerCase()}, que leva ${falaDuracao(servico.duracao)}` : ''}. Escolha outro horário.`);
  }, [doDia, hora, servico]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const digitos = telefone.replace(/\D/g, '').length, novo: typeof erros = {};
    if (!servico) novo.servico = 'Escolha um serviço.';
    if (!hora) novo.hora = 'Escolha um horário.';
    if (nome.trim().length < 2) novo.nome = 'Escreva o seu nome.';
    if (digitos < 10) novo.telefone = 'Escreva o número com DDD.';
    setErros(novo);
    const vai = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'start' });
    if (novo.servico) return vai(secaoServico.current);
    if (novo.hora) return vai(secaoHora.current);
    if (novo.nome) return campoNome.current?.focus();
    if (novo.telefone) return campoTel.current?.focus();
    const quem = hora && doDia?.[hora];
    if (!servico || !hora || !quem) return;
    setEnviando(true);
    try {
      setFeito(await criarAgendamento({ barbeiroId: quem, servicoId: servico.id, cliente: nome, telefone, observacao: observacao.trim() || undefined, produtos: separados.map((i) => ({ id: i.produto.id, quantidade: i.quantos })), inicio: `${data}T${hora}` }));
      esvaziar();
      scrollTo({ top: 0, behavior: 'instant' });
    } catch (x) {
      if (x instanceof ErroApi && x.status === 409) { setHora(undefined); setAviso(''); setErros({ hora: 'Alguém acabou de reservar esse horário. Atualizamos a lista, escolha outro.' }); void carregar(); vai(secaoHora.current); }
      else setErros({ geral: x instanceof ErroApi ? x.message : 'Não deu para reservar agora. Tente de novo em instantes.' });
    } finally { setEnviando(false); }
  };

  if (feito) return <Confirmado reserva={feito} aoRecomecar={() => { setFeito(undefined); setHora(undefined); setAviso(''); }} />;

  const quemAtende = barbeiros.find((b) => b.id === (hora && doDia?.[hora])) ?? barbeiro;
  const min = paraMin(hora), quando = data && min !== undefined ? `${falaDia(data)}, ${numeroDoDia(data)} de ${mesCurto(data)}` : undefined;
  const horas = Object.keys(doDia ?? {}), livres = horas.length;
  const proximoDia = doDia && !livres ? dias.find((d) => d > data && Object.keys(livresPorDia?.[d] ?? {}).length > 0) : undefined;
  const escolheDia = (d: string, clique: boolean) => {
    if (d !== data) { setData(d); setHora(undefined); setAviso(''); }
    // com o painel embaixo do calendário, mostra os horários do dia tocado
    if (clique && !matchMedia('(min-width: 1280px)').matches) requestAnimationFrame(() => painelDia.current?.scrollIntoView({ block: 'nearest' }));
  };

  return (
    <form onSubmit={enviar} noValidate className="mx-auto max-w-[1680px] px-margem pt-[clamp(32px,4vw,64px)] pb-44">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-[clamp(44px,5vw,72px)]">
        <h1 className="text-[clamp(2.5rem,5.6vw,5rem)] leading-[0.95]">Reserve a cadeira</h1>

        <section ref={secaoServico} aria-labelledby="t-servico" className="scroll-mt-6">
          <h2 id="t-servico" className="text-h3">Serviço</h2>
          {erros.servico && <p role="alert" className="mt-2 font-semibold text-erro">{erros.servico}</p>}
          <Opcoes rotulo="Serviço" valor={servicoId} aoEscolher={(id) => { setServico(id); setAviso(''); setErros((e) => ({ ...e, servico: undefined })); }} itens={servicos} className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" classeItem="escolha group flex flex-col justify-between gap-1 overflow-clip px-5 py-4 text-left sm:min-h-40 sm:gap-3 sm:py-5"
            desenha={(id) => { const s = servicos.find((x) => x.id === id); return s && <>
              <span className="flex w-full items-baseline justify-between gap-4 font-semibold"><span className="text-lead">{s.nome}</span><span className="shrink-0 tabular-nums">{reais(s.preco)}</span></span>
              <span className="flex w-full items-end justify-between gap-4"><span className="shrink-0">{falaDuracao(s.duracao)}</span><img src={`/img/${s.ferramenta}.webp`} alt="" width={1500} height={520} className="-mr-2 h-auto w-36 sm:w-[62%] sm:max-w-52 transition-transform duration-500 ease-saida group-hover:-translate-x-1 group-aria-checked:-translate-x-1 group-aria-checked:-rotate-4" /></span>
            </>; }} />
        </section>

        <section aria-labelledby="t-barbeiro">
          <h2 id="t-barbeiro" className="text-h3">Barbeiro</h2>
          <Opcoes rotulo="Barbeiro" valor={barbeiroId} aoEscolher={(id) => { setBarbeiro(id); setAviso(''); }} itens={[{ id: QUALQUER }, ...barbeiros]} className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]" classeItem="escolha flex min-h-22 flex-col justify-center px-5 py-3 text-left first:max-sm:col-span-2"
            desenha={(id) => { const b = barbeiros.find((x) => x.id === id); return <><span className="text-lead font-semibold">{b?.nome ?? 'Quem estiver livre'}</span><span className="text-peq">{b?.especialidade ?? 'Mais horários'}</span></>; }} />
        </section>

        <section ref={secaoHora} aria-labelledby="t-hora" className="scroll-mt-6">
          <h2 id="t-hora" className="text-h3">Dia e hora</h2>
          <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
            {data ? <Calendario hoje={hoje} data={data} vagas={livresPorDia} aberto={aberto} aoEscolher={escolheDia} legenda={servico || barbeiro ? `Vagas${servico ? ` para ${servico.nome.toLowerCase()}` : ''} com ${barbeiro?.nome ?? 'quem estiver livre'}` : 'Vagas de todos os barbeiros'} /> : <div className="h-[44rem] rounded-painel bg-white" />}
            <div ref={painelDia} className="rounded-painel bg-gelo2 p-[clamp(18px,1.8vw,28px)] xl:sticky xl:top-6 xl:min-h-[34rem]">
              <h3 className="text-[1.625rem] leading-[1.05] first-letter:uppercase">{data && dataLonga(data)}</h3>
              <p aria-live="polite" className="mt-2 min-h-[1.5em]">{doDia && (livres ? `${livres} ${livres > 1 ? 'horários livres' : 'horário livre'}${servico ? ` para ${servico.nome.toLowerCase()}` : ''}` : `Sem vaga nesse dia${servico ? ` para ${servico.nome.toLowerCase()}` : ''}${barbeiro ? ` com ${barbeiro.nome}` : ''}.`)}</p>
              {proximoDia && <button type="button" onClick={() => escolheDia(proximoDia, true)} className="botao mt-5 bg-tinta px-6 text-white hover:bg-tinta3">Ver {falaDia(proximoDia, hoje)}, dia {numeroDoDia(proximoDia)}</button>}
              <div aria-live="polite">
                {aviso && <p className="mt-4 rounded-2xl bg-azul3 px-4 py-3 font-medium">{aviso}</p>}
                {erros.hora && <p role="alert" className="mt-4 font-semibold text-erro">{erros.hora}</p>}
              </div>
              <div className="mt-5 grid gap-5 sm:max-xl:grid-cols-3" aria-busy={!doDia}>
                {doDia ? TURNOS.map(([t, de, ate]) => {
                  const hs = horas.filter((h) => { const m = paraMin(h) ?? 0; return m >= de && m < ate; });
                  return hs.length > 0 && (
                    <div key={t}>
                      <p className="mb-2 font-semibold">{t}</p>
                      <Opcoes rotulo={`Horários, ${t.toLowerCase()}`} valor={hora} aoEscolher={(h) => { setHora(h); setAviso(''); setErros((e) => ({ ...e, hora: undefined })); }} itens={hs.map((id) => ({ id }))} className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2" classeItem="hora hora-livre" desenha={(h) => falaHora(paraMin(h) ?? 0)} />
                    </div>
                  );
                }) : <div className="grid grid-cols-3 gap-2 sm:max-xl:col-span-3 sm:max-xl:grid-cols-6">{Array.from({ length: 12 }, (_, i) => <span key={i} className="hora bg-gelo3/60" />)}</div>}
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="t-dados">
          <h2 id="t-dados" className="text-h3">Seus dados</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr]">
            <div>
              <label htmlFor="nome" className="mb-2 block font-semibold">Nome</label>
              <input ref={campoNome} id="nome" className="campo" autoComplete="name" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} aria-invalid={!!erros.nome} aria-describedby={erros.nome ? 'erro-nome' : undefined} />
              {erros.nome && <p id="erro-nome" className="mt-2 font-semibold text-erro">{erros.nome}</p>}
            </div>
            <div>
              <label htmlFor="telefone" className="mb-2 block font-semibold">WhatsApp</label>
              <input ref={campoTel} id="telefone" className="campo tabular-nums" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" value={telefone} onChange={(e) => setTelefone(mascaraTelefone(e.target.value))} aria-invalid={!!erros.telefone} aria-describedby={erros.telefone ? 'erro-telefone' : undefined} />
              {erros.telefone && <p id="erro-telefone" className="mt-2 font-semibold text-erro">{erros.telefone}</p>}
            </div>
            <div className="sm:max-lg:col-span-2">
              <label htmlFor="observacao" className="mb-2 block font-semibold">Observação <span className="font-normal text-cinza">(opcional)</span></label>
              <textarea id="observacao" rows={1} className="campo block resize-y py-4 leading-6" maxLength={200} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </div>
          </div>
        </section>

        {separados.length > 0 && (
          <section aria-labelledby="t-produtos">
            <h2 id="t-produtos" className="text-h3">Produtos para retirar</h2>
            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {separados.map(({ produto: p, quantos }) => (
                <li key={p.id} className="flex items-center gap-4 rounded-[20px] bg-white p-2.5 pr-3">
                  <span className="h-20 w-16 shrink-0 overflow-clip rounded-xl bg-gelo2"><FotoProduto produto={p} /></span>
                  <p className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{p.nome}</span>{quantos > 1 && `${quantos} por `}{reais(quantos * p.preco)}</p>
                  <button type="button" aria-label={`Tirar ${p.nome}`} onClick={() => separar(p.id, 0)} className="botao botao-2 min-h-11 px-4 text-peq">Tirar</button>
                </li>
              ))}
            </ul>
            <p className="mt-3">Deixamos na bancada para o dia do seu horário. São {reais(totalSeparado)}, pagos na barbearia junto com o serviço.</p>
          </section>
        )}
      </div>

      {/* a comanda fica sempre à vista no rodapé */}
      <aside aria-label="Resumo da reserva" className="reserva escuro fixed inset-x-0 bottom-0 z-40 bg-tinta text-white">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-x-[clamp(16px,3vw,48px)] px-margem py-3 md:py-4">
          <dl className="grid min-w-0 flex-1 grid-cols-[1.2fr_1fr_1.7fr] gap-x-[clamp(16px,2.4vw,40px)] max-md:hidden">
            {([['Serviço', servico ? `${servico.nome}, ${falaDuracao(servico.duracao)}` : undefined], ['Com', quemAtende?.nome ?? (servico ? 'Quem estiver livre' : undefined)], ['Quando', quando && min !== undefined ? servico ? `${quando}, das ${falaHora(min)} às ${falaHora(min + servico.duracao)}` : `${quando}, às ${falaHora(min)}` : undefined]] as const).map(([t, v]) => (
              <div key={t} className="min-w-0"><dt className="text-peq text-cinza2">{t}</dt><dd className={`font-semibold first-letter:uppercase ${v ? '' : 'text-cinza2'}`}>{v ?? 'A escolher'}</dd></div>
            ))}
          </dl>
          <p className="min-w-0 leading-tight md:hidden"><span className="block truncate font-semibold">{servico?.nome ?? 'Escolha o serviço'}</span><span className="block truncate text-peq text-cinza2">{quando && min !== undefined ? `${falaDia(data)}, ${falaHora(min)}${quemAtende ? ` com ${quemAtende.nome}` : ''}` : servico ? 'Falta o horário' : 'e o horário'}</span></p>
          <div className="text-right max-md:hidden">
            <p className="min-h-9 font-titulo text-[2.25rem] leading-none font-bold tracking-[-0.04em] whitespace-nowrap tabular-nums">{servico && reais(servico.preco)}</p>
            {servico && <p className="mt-0.5 text-peq text-cinza2 max-lg:hidden">na barbearia</p>}
          </div>
          <button type="submit" disabled={enviando} className="botao botao-1 shrink-0 gap-1.5 max-md:min-h-12 max-md:px-6 md:px-9">{enviando ? 'Reservando' : <>Reservar<span className="md:hidden">{servico ? reais(servico.preco) : ''}</span></>}</button>
        </div>
        {erros.geral && <p role="alert" className="absolute inset-x-0 bottom-full bg-tinta px-margem pt-3 font-semibold text-azul2">{erros.geral}</p>}
      </aside>
    </form>
  );
}
