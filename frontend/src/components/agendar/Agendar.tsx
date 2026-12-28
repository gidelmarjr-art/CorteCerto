'use client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { buscarHorarios, criarAgendamento, ouvirAgenda } from '@/lib/api';
import { barbeiros, diasAbertos, servicos } from '@/lib/dados';
import { agora, dataLonga, diaDaSemana, ehData, expediente, falaDia, falaDuracao, falaHora, mesCurto, nomeDoDia, numeroDoDia, paraMin, reais, somaDias } from '@/lib/tempo';
import { ErroApi, type Agendamento } from '@/lib/tipos';
import { Confirmado } from './Confirmado';
import { Opcoes } from './Opcoes';

const QUALQUER = 'qualquer';
const TURNOS = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1440]] as const;
/** hora -> quem pode atender nela */
type Vagas = Record<string, string>;

const mascara = (t: string) => {
  const d = t.replace(/\D/g, '').slice(0, 11), corte = d.length > 10 ? 7 : 6;
  if (d.length < 3) return d;
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}${d.length > corte ? `-${d.slice(corte)}` : ''}`;
};

export function Agendar() {
  const url = useSearchParams();
  const [servicoId, setServico] = useState(() => servicos.find((s) => s.id === url.get('servico'))?.id);
  const [barbeiroId, setBarbeiro] = useState(() => barbeiros.find((b) => b.id === url.get('barbeiro'))?.id ?? QUALQUER);
  const [hoje, setHoje] = useState('');
  const [data, setData] = useState('');
  const [hora, setHora] = useState<string | undefined>(() => (paraMin(url.get('hora')) === undefined ? undefined : url.get('hora') ?? undefined));
  const [vagas, setVagas] = useState<{ chave: string; v: Vagas; todas: string[] }>();
  const [aviso, setAviso] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erros, setErros] = useState<{ servico?: string; hora?: string; nome?: string; telefone?: string; geral?: string }>({});
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<Agendamento>();
  const pedido = useRef(0), secaoServico = useRef<HTMLElement>(null), secaoHora = useRef<HTMLElement>(null), campoNome = useRef<HTMLInputElement>(null), campoTel = useRef<HTMLInputElement>(null);

  const servico = servicos.find((s) => s.id === servicoId), barbeiro = barbeiros.find((b) => b.id === barbeiroId);
  const chave = `${barbeiroId}|${data}|${servicoId ?? ''}`, atual = vagas?.chave === chave ? vagas : undefined;
  const aberto = useCallback((d: string) => !!expediente(d) && barbeiro?.folga !== diaDaSemana(d), [barbeiro]);
  const dias = useMemo(() => (hoje ? Array.from({ length: diasAbertos }, (_, i) => somaDias(hoje, i)) : []), [hoje]);

  // o dia vem do link ou é o primeiro em que ainda dá para ser atendido
  useEffect(() => {
    const { data: h, min } = agora(), pedida = url.get('data');
    setHoje(h);
    const lista = Array.from({ length: diasAbertos }, (_, i) => somaDias(h, i));
    setData(ehData(pedida) && lista.includes(pedida) && expediente(pedida) ? pedida : lista.find((d) => { const f = expediente(d); return f && (d !== h || min < f[1] - 60); }) ?? h);
  }, [url]);

  // folga do barbeiro escolhido: passa para o próximo dia dele
  useEffect(() => {
    if (!data || aberto(data)) return;
    const novo = dias.find((d) => d > data && aberto(d)) ?? dias.find(aberto);
    if (novo && barbeiro) { setData(novo); setHora(undefined); setAviso(`${barbeiro.nome} folga na ${nomeDoDia(barbeiro.folga)}. Passamos para ${falaDia(novo)}, dia ${numeroDoDia(novo)}.`); }
  }, [aberto, barbeiro, data, dias]);

  const carregar = useCallback(async () => {
    if (!data || !servicoId) return;
    const n = ++pedido.current, quem = barbeiroId === QUALQUER ? barbeiros.map((b) => b.id) : [barbeiroId];
    try {
      const listas = await Promise.all(quem.map(async (id) => ({ id, hs: await buscarHorarios(id, data, servicoId) })));
      if (n !== pedido.current) return;
      const v: Vagas = {}, todas = new Set<string>();
      for (const { id, hs } of listas) for (const h of hs) { todas.add(h.hora); if (h.livre) v[h.hora] ??= id; }
      setVagas({ chave: `${barbeiroId}|${data}|${servicoId}`, v, todas: [...todas].sort() });
      setErros((e) => ({ ...e, geral: undefined }));
    } catch { if (n === pedido.current) setErros((e) => ({ ...e, geral: 'Não deu para carregar os horários. Tente de novo em instantes.' })); }
  }, [barbeiroId, data, servicoId]);
  useEffect(() => { void carregar(); return ouvirAgenda(() => void carregar()); }, [carregar]);

  // o horário escolhido pode não caber no serviço ou ter sido preenchido
  useEffect(() => {
    if (!atual || !hora || atual.v[hora] || !servico) return;
    setHora(undefined);
    setAviso(`${falaHora(paraMin(hora) ?? 0)} não está livre para ${servico.nome.toLowerCase()}, que leva ${falaDuracao(servico.duracao)}. Escolha outro horário.`);
  }, [atual, hora, servico]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const digitos = telefone.replace(/\D/g, '').length, novo: typeof erros = {};
    if (!servico) novo.servico = 'Escolha um serviço.';
    if (servico && !hora) novo.hora = 'Escolha um horário.';
    if (nome.trim().length < 2) novo.nome = 'Escreva o seu nome.';
    if (digitos < 10) novo.telefone = 'Escreva o número com DDD.';
    setErros(novo);
    const vai = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'start' });
    if (novo.servico) return vai(secaoServico.current);
    if (novo.hora) return vai(secaoHora.current);
    if (novo.nome) return campoNome.current?.focus();
    if (novo.telefone) return campoTel.current?.focus();
    const quem = hora && atual?.v[hora];
    if (!servico || !hora || !quem) return;
    setEnviando(true);
    try {
      setFeito(await criarAgendamento({ barbeiroId: quem, servicoId: servico.id, cliente: nome, telefone, observacao: observacao.trim() || undefined, inicio: `${data}T${hora}` }));
      scrollTo({ top: 0, behavior: 'instant' });
    } catch (x) {
      if (x instanceof ErroApi && x.status === 409) { setHora(undefined); setAviso(''); setErros({ hora: 'Alguém acabou de reservar esse horário. Atualizamos a lista, escolha outro.' }); void carregar(); vai(secaoHora.current); }
      else setErros({ geral: x instanceof ErroApi ? x.message : 'Não deu para reservar agora. Tente de novo em instantes.' });
    } finally { setEnviando(false); }
  };

  if (feito) return <Confirmado agendamento={feito} aoRecomecar={() => { setFeito(undefined); setHora(undefined); setAviso(''); }} />;

  const quemAtende = barbeiros.find((b) => b.id === (hora && atual?.v[hora])) ?? barbeiro;
  const min = paraMin(hora), quando = data && min !== undefined ? `${falaDia(data)}, ${numeroDoDia(data)} de ${mesCurto(data)}` : undefined;
  const livres = atual ? Object.keys(atual.v).length : 0;

  return (
    <form onSubmit={enviar} noValidate className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-x-[clamp(32px,5vw,88px)] px-margem pt-[clamp(32px,4vw,64px)] pb-36 md:grid-cols-[minmax(0,1fr)_23rem] md:pb-24">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-[clamp(44px,5vw,72px)]">
        <h1 className="text-[clamp(2.5rem,5.6vw,5rem)] leading-[0.95]">Reserve a cadeira</h1>

        <section ref={secaoServico} aria-labelledby="t-servico" className="scroll-mt-6">
          <h2 id="t-servico" className="text-h3">Serviço</h2>
          {erros.servico && <p role="alert" className="mt-2 font-semibold text-erro">{erros.servico}</p>}
          <Opcoes rotulo="Serviço" valor={servicoId} aoEscolher={(id) => { setServico(id); setAviso(''); setErros((e) => ({ ...e, servico: undefined })); }} itens={servicos} className="mt-5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3" classeItem="escolha group flex flex-col justify-between gap-1 overflow-clip px-5 py-4 text-left sm:min-h-40 sm:gap-3 sm:py-5"
            desenha={(id) => { const s = servicos.find((x) => x.id === id); return s && <>
              <span className="flex w-full items-baseline justify-between gap-4 font-semibold"><span className="text-lead">{s.nome}</span><span className="shrink-0 tabular-nums">{reais(s.preco)}</span></span>
              <span className="flex w-full items-end justify-between gap-4"><span className="shrink-0">{falaDuracao(s.duracao)}</span><img src={`/img/${s.ferramenta}.webp`} alt="" width={1500} height={520} className="-mr-2 h-auto w-36 sm:w-[62%] sm:max-w-52 transition-transform duration-500 ease-saida group-hover:-translate-x-1 group-aria-checked:-translate-x-1 group-aria-checked:-rotate-4" /></span>
            </>; }} />
        </section>

        <section aria-labelledby="t-barbeiro">
          <h2 id="t-barbeiro" className="text-h3">Barbeiro</h2>
          <Opcoes rotulo="Barbeiro" valor={barbeiroId} aoEscolher={(id) => { setBarbeiro(id); setAviso(''); }} itens={[{ id: QUALQUER }, ...barbeiros]} className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-[1.5fr_1fr_1fr_1.15fr_1.15fr]" classeItem="escolha flex min-h-22 flex-col justify-center px-5 py-3 text-left first:max-sm:col-span-2"
            desenha={(id) => { const b = barbeiros.find((x) => x.id === id); return <><span className="text-lead font-semibold">{b?.nome ?? 'Quem estiver livre'}</span><span className="text-peq">{b?.especialidade ?? 'Mais horários'}</span></>; }} />
        </section>

        <section ref={secaoHora} aria-labelledby="t-hora" className="scroll-mt-6">
          <h2 id="t-hora" className="text-h3">Dia e hora</h2>
          <Opcoes rotulo="Dia" valor={data} aoEscolher={(d) => { setData(d); setHora(undefined); setAviso(''); }} itens={dias.map((d) => ({ id: d, fechado: !aberto(d), dito: `${dataLonga(d)}${aberto(d) ? '' : expediente(d) ? ', folga' : ', fechado'}` }))}
            className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2" classeItem="escolha flex min-h-16 flex-col items-center justify-center max-sm:rounded-2xl sm:min-h-20"
            desenha={(d) => <><span className="text-peq max-sm:hidden">{falaDia(d, hoje)}</span><span className="text-[0.8125rem] sm:hidden">{nomeDoDia(diaDaSemana(d)).slice(0, 3)}</span><span className="text-[1.25rem] leading-tight font-semibold tabular-nums sm:text-[1.5rem]">{numeroDoDia(d)}</span></>} />
          <div aria-live="polite">
            {aviso && <p className="mt-5 rounded-2xl bg-azul3 px-5 py-4 font-medium">{aviso}</p>}
            {erros.hora && <p role="alert" className="mt-5 font-semibold text-erro">{erros.hora}</p>}
          </div>
          {!servico ? <p className="mt-6 text-lead">Escolha um serviço para ver os horários. Cada um ocupa a cadeira por um tempo diferente.</p>
            : atual && !livres ? <p className="mt-6 text-lead">Sem vaga nesse dia para {servico.nome.toLowerCase()}. Tente outro dia{barbeiro ? ' ou a opção Quem estiver livre' : ''}.</p>
            : (
              <div className="mt-7 grid min-h-48 content-start gap-6" aria-busy={!atual}>
                {atual ? TURNOS.map(([t, de, ate]) => {
                  const hs = atual.todas.filter((h) => { const m = paraMin(h) ?? 0; return m >= de && m < ate && atual.v[h]; });
                  return hs.length > 0 && (
                    <div key={t} className="grid gap-x-6 gap-y-2.5 sm:grid-cols-[5rem_1fr]">
                      <p className="pt-2.5 font-semibold">{t}</p>
                      <Opcoes rotulo={`Horários, ${t.toLowerCase()}`} valor={hora} aoEscolher={(h) => { setHora(h); setAviso(''); setErros((e) => ({ ...e, hora: undefined })); }} itens={hs.map((id) => ({ id }))} className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2" classeItem="hora hora-livre" desenha={(h) => falaHora(paraMin(h) ?? 0)} />
                    </div>
                  );
                }) : <div className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2 sm:ml-26">{Array.from({ length: 12 }, (_, i) => <span key={i} className="hora bg-gelo2" />)}</div>}
              </div>
            )}
        </section>

        <section aria-labelledby="t-dados">
          <h2 id="t-dados" className="text-h3">Seus dados</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="nome" className="mb-2 block font-semibold">Nome</label>
              <input ref={campoNome} id="nome" className="campo" autoComplete="name" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} aria-invalid={!!erros.nome} aria-describedby={erros.nome ? 'erro-nome' : undefined} />
              {erros.nome && <p id="erro-nome" className="mt-2 font-semibold text-erro">{erros.nome}</p>}
            </div>
            <div>
              <label htmlFor="telefone" className="mb-2 block font-semibold">WhatsApp</label>
              <input ref={campoTel} id="telefone" className="campo tabular-nums" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" value={telefone} onChange={(e) => setTelefone(mascara(e.target.value))} aria-invalid={!!erros.telefone} aria-describedby={erros.telefone ? 'erro-telefone' : undefined} />
              {erros.telefone && <p id="erro-telefone" className="mt-2 font-semibold text-erro">{erros.telefone}</p>}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="observacao" className="mb-2 block font-semibold">Observação <span className="font-normal text-cinza">(opcional)</span></label>
              <textarea id="observacao" className="campo min-h-24 resize-y py-4" maxLength={200} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </div>
          </div>
        </section>
      </div>

      {/* a comanda acompanha a rolagem; no celular vira a barra do rodapé */}
      <aside aria-label="Resumo da reserva" className="reserva escuro max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:bg-tinta max-md:px-margem max-md:py-3 md:pt-2">
        <div className="text-white max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 md:sticky md:top-6 md:rounded-painel md:bg-tinta md:p-7">
          <dl className="grid gap-5 max-md:hidden">
            {([['Serviço', servico ? `${servico.nome}, ${falaDuracao(servico.duracao)}` : undefined], ['Com', servico || barbeiro ? quemAtende?.nome ?? 'Quem estiver livre' : undefined], ['Quando', quando && min !== undefined ? servico ? `${quando}, das ${falaHora(min)} às ${falaHora(min + servico.duracao)}` : `${quando}, às ${falaHora(min)}` : undefined]] as const).map(([t, v]) => (
              <div key={t}><dt className="text-cinza2">{t}</dt><dd className={`min-h-[1.35em] text-lead font-semibold first-letter:uppercase ${v ? '' : 'text-cinza2'}`}>{v ?? 'A escolher'}</dd></div>
            ))}
          </dl>
          <p className="min-w-0 leading-tight md:hidden"><span className="block truncate font-semibold">{servico?.nome ?? 'Escolha o serviço'}</span><span className="block truncate text-peq text-cinza2">{quando && min !== undefined ? `${falaDia(data)}, ${falaHora(min)}${quemAtende ? ` com ${quemAtende.nome}` : ''}` : servico ? 'Falta o horário' : 'e o horário'}</span></p>
          <p className="font-titulo font-bold tracking-[-0.04em] tabular-nums max-md:hidden md:mt-7 md:text-[3.5rem] md:leading-none">{servico && reais(servico.preco)}</p>
          <p className="mt-2 text-cinza2 max-md:hidden">{servico ? 'Pagamento na barbearia' : 'O valor aparece com o serviço'}</p>
          <div className="shrink-0 md:mt-7">
            <button type="submit" disabled={enviando} className="botao botao-1 w-full max-md:min-h-12 max-md:px-6">{enviando ? 'Reservando' : <>Reservar<span className="md:hidden">{servico ? ` ${reais(servico.preco)}` : ''}</span></>}</button>
          </div>
          {erros.geral && <p role="alert" className="font-semibold text-azul2 max-md:absolute max-md:inset-x-0 max-md:bottom-full max-md:bg-tinta max-md:px-margem max-md:pt-3 md:mt-4">{erros.geral}</p>}
        </div>
      </aside>
    </form>
  );
}
