'use client';
import { useState, type FormEvent } from 'react';
import { fecharDias, mudarFuncionamento, reabrirDias } from '@/lib/api';
import { feriadosEntre } from '@/lib/feriados';
import { agora, diaDaSemana, ehData, falaDuracao, falaHora, mesCurto, nomeDoDia, numeroDoDia, somaDias } from '@/lib/tempo';
import { ErroApi, type DiaFechado, type Faixa } from '@/lib/tipos';
import { usePainel } from './Contexto';
import { Barra, Lista, Texto, useFormulario } from './formulario';

const SEMANA = [1, 2, 3, 4, 5, 6, 0], HORAS = Array.from({ length: 48 }, (_, i) => i * 30);
const com = (lista: readonly number[], atual: number) => [...new Set([...lista, atual])].sort((a, b) => a - b);
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function TelaHorarios() {
  return (
    <>
      <h1 className="text-[clamp(1.625rem,2.4vw,2.125rem)] leading-tight">Horários</h1>
      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><Casa /><Fechados /></div>
    </>
  );
}

function Casa() {
  const { cadastro: { funcionamento: { horarios, passo, diasAbertos, antecedencia } }, gravar, marcarSalvo } = usePainel();
  const f = useFormulario({
    chave: 'horarios',
    inicial: { semana: Object.fromEntries(SEMANA.map((d) => [d, horarios[d] ?? null])) as Record<number, Faixa>, passo: String(passo), diasAbertos: String(diasAbertos), antecedencia: String(antecedencia) },
    conferir: (v) => {
      const abertos = SEMANA.filter((d) => v.semana[d]), errado = abertos.find((d) => { const x = v.semana[d]; return x && x[1] <= x[0]; });
      return errado !== undefined ? { semana: `${maiuscula(nomeDoDia(errado))}: a hora de fechar precisa vir depois da hora de abrir.` } : abertos.length ? {} : { semana: 'A casa precisa abrir ao menos um dia.' };
    },
    salvar: async (v) => { await gravar(() => mudarFuncionamento({ horarios: v.semana, passo: Number(v.passo), diasAbertos: Number(v.diasAbertos), antecedencia: Number(v.antecedencia) })); marcarSalvo('horarios'); },
  }), { v, muda, erros } = f;
  const dia = (d: number, x: Faixa) => muda({ semana: { ...v.semana, [d]: x } });
  // ao reabrir um dia, ele volta com o horário de antes ou com o de um dia que já abre
  const padrao = (d: number): Faixa => horarios[d] ?? SEMANA.map((x) => v.semana[x]).find(Boolean) ?? [540, 1200];
  return (
    <form ref={f.form} onSubmit={f.enviar} noValidate className="rounded-2xl bg-gelo px-5 pt-5 sm:px-6 sm:pt-6">
      <h2 className="text-[1.375rem] leading-none">Quando a casa abre</h2>
      <ul className="mt-4 grid gap-2">
        {SEMANA.map((d) => {
          const x = v.semana[d], nome = nomeDoDia(d);
          return (
            <li key={d} className="grid min-h-14 grid-cols-[52px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 sm:grid-cols-[52px_5rem_minmax(0,1fr)]">
              <input id={`abre-${d}`} type="checkbox" role="switch" className="chave" checked={!!x} onChange={(e) => dia(d, e.target.checked ? padrao(d) : null)} aria-label={`Abre ${nome}`} />
              <label htmlFor={`abre-${d}`} className="cursor-pointer font-semibold first-letter:uppercase">{nome}</label>
              {x ? (
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 max-sm:col-span-2">
                  {([0, 1] as const).map((k) => [k === 1 && <span key="as">às</span>, <select key={k} aria-label={`${maiuscula(nome)}, ${k ? 'fecha' : 'abre'} às`} aria-invalid={!!erros.semana && x[1] <= x[0]} value={x[k]} onChange={(e) => dia(d, k ? [x[0], Number(e.target.value)] : [Number(e.target.value), x[1]])} className="campo tabular-nums">{com(HORAS, x[k]).map((m) => <option key={m} value={m}>{falaHora(m)}</option>)}</select>])}
                </div>
              ) : <p className="text-cinza max-sm:col-start-2 max-sm:-mt-2">Fechado</p>}
            </li>
          );
        })}
      </ul>
      {erros.semana && <p role="alert" className="mt-3 font-semibold text-erro">{erros.semana}</p>}
      <h2 className="mt-9 text-[1.375rem] leading-none">Reservas pelo site</h2>
      <div className="mt-4 grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <Lista rotulo="Um horário a cada" valor={v.passo} aoMudar={(x) => muda({ passo: x })} opcoes={com([15, 20, 30, 45, 60], passo).map((n) => [String(n), falaDuracao(n)])} />
        <Lista rotulo="Agenda aberta para os próximos" valor={v.diasAbertos} aoMudar={(x) => muda({ diasAbertos: x })} opcoes={com([7, 15, 30, 45, 60, 90, 120], diasAbertos).map((n) => [String(n), `${n} dias`])} />
        <Lista rotulo="Antecedência para reservar" valor={v.antecedencia} aoMudar={(x) => muda({ antecedencia: x })} opcoes={com([0, 15, 30, 60, 120, 240, 720, 1440], antecedencia).map((n) => [String(n), n ? falaDuracao(n) : 'Nenhuma'])} />
      </div>
      <div className="h-6" />
      <Barra f={f} />
    </form>
  );
}

interface Periodo { data: string; ate: string; motivo: string }
/** Dias seguidos com o mesmo motivo viram uma linha só. */
function juntarDias(dias: readonly DiaFechado[]): Periodo[] {
  const lista: Periodo[] = [];
  for (const d of dias) { const u = lista.at(-1); if (u && u.motivo === d.motivo && somaDias(u.ate, 1) === d.data) u.ate = d.data; else lista.push({ data: d.data, ate: d.data, motivo: d.motivo }); }
  return lista;
}
const dataCurta = (d: string) => `${numeroDoDia(d)} ${mesCurto(d)}`;

function Fechados() {
  const { cadastro: { diasFechados, funcionamento }, gravar } = usePainel(), [{ data: hoje }] = useState(agora);
  const [novo, setNovo] = useState({ data: '', ate: '', motivo: '' }), [erro, setErro] = useState(''), [recado, setRecado] = useState(''), [ocupado, setOcupado] = useState(''), fechados = new Set(diasFechados.map((d) => d.data));
  const abreNoDia = (d: string) => !!funcionamento.horarios[diaDaSemana(d)];
  // feriado que cai em dia que a casa já não abre não pede decisão nenhuma
  const feriados = feriadosEntre(hoje, somaDias(hoje, 365)).filter((f) => !fechados.has(f.data) && !fechados.has(f.ate) && (abreNoDia(f.data) || abreNoDia(f.ate)));
  const linhas = [...juntarDias(diasFechados).map((p) => ({ ...p, fechado: true })), ...feriados.map((f) => ({ data: f.data, ate: f.ate, motivo: f.nome, fechado: false }))].sort((a, b) => a.data.localeCompare(b.data));

  const fazer = async (chave: string, f: () => Promise<void>, periodo?: Periodo) => {
    setOcupado(chave); setErro(''); setRecado('');
    try {
      const { fora } = await gravar(f), n = periodo ? fora.filter((a) => a.inicio.slice(0, 10) >= periodo.data && a.inicio.slice(0, 10) <= periodo.ate).length : 0;
      setRecado(!periodo ? 'Dia reaberto.' : n ? `Fechado. ${n === 1 ? 'Um cliente já tinha marcado' : `${n} clientes já tinham marcado`}: veja no alto da tela.` : 'Fechado. Ninguém tinha marcado.');
      return true;
    } catch (e) { setErro(e instanceof ErroApi ? e.message : 'Não deu para mudar agora. Tente de novo.'); return false; } finally { setOcupado(''); }
  };
  const fechar = async (e: FormEvent) => {
    e.preventDefault();
    const { data, motivo } = novo, ate = novo.ate || data;
    if (!ehData(data)) return setErro('Escolha o dia.');
    if (ate < data) return setErro('O último dia precisa vir depois do primeiro.');
    if (motivo.trim().length < 2) return setErro('Escreva o motivo.');
    if (await fazer('novo', () => fecharDias(data, ate, motivo), { data, ate, motivo })) setNovo({ data: '', ate: '', motivo: '' });
  };
  return (
    <section aria-labelledby="t-fechados">
      <h2 id="t-fechados" className="text-[1.375rem] leading-none sm:pt-6">Feriados e dias fechados</h2>
      <p className="mt-3">A casa abre nos feriados, a não ser nos que você fechar.</p>
      <ul className="mt-4 grid gap-1.5">
        {linhas.map((l) => {
          const chave = `${l.data} ${l.motivo}`, dias = l.ate === l.data ? nomeDoDia(diaDaSemana(l.data)) : `até ${dataCurta(l.ate)}`;
          return (
            <li key={chave} className={`grid min-h-15 grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-2xl py-2 pr-2 pl-4 ${l.fechado ? 'bg-gelo2' : 'bg-gelo'}`}>
              <span className="leading-tight tabular-nums"><span className="block font-semibold">{dataCurta(l.data)}</span><span className="block text-peq text-cinza">{dias}</span></span>
              <span className="min-w-0 leading-tight"><span className="block break-words">{l.motivo}</span><span className={`block text-peq ${l.fechado ? 'font-semibold' : 'text-cinza'}`}>{l.fechado ? 'Fechado' : 'Abre normalmente'}</span></span>
              <button type="button" disabled={!!ocupado} aria-label={`${l.fechado ? 'Reabrir' : 'Fechar'} ${dataCurta(l.data)}, ${l.motivo}`} onClick={() => void fazer(chave, () => (l.fechado ? reabrirDias(l.data, l.ate) : fecharDias(l.data, l.ate, l.motivo)), l.fechado ? undefined : l)} className={`botao min-h-11 min-w-24 px-4 text-peq ${l.fechado ? 'bg-white' : 'botao-2'}`}>{ocupado === chave ? 'Salvando' : l.fechado ? 'Reabrir' : 'Fechar'}</button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={fechar} noValidate className="mt-6 rounded-2xl bg-gelo p-5 sm:p-6">
        <h3 className="text-[1.375rem] leading-none">Fechar outro dia</h3>
        <div className="mt-4 grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Texto rotulo="Dia" tipo="date" min={hoje} valor={novo.data} aoMudar={(data) => { setNovo({ ...novo, data }); setErro(''); }} />
          <Texto rotulo="Até o dia (opcional)" tipo="date" min={novo.data || hoje} valor={novo.ate} aoMudar={(ate) => { setNovo({ ...novo, ate }); setErro(''); }} />
          <Texto rotulo="Motivo" valor={novo.motivo} aoMudar={(motivo) => { setNovo({ ...novo, motivo }); setErro(''); }} max={60} ajuda="Só você vê." className="sm:col-span-2" />
        </div>
        <button type="submit" disabled={!!ocupado} className="botao botao-1 mt-5 min-h-12 px-6">{ocupado === 'novo' ? 'Fechando' : 'Fechar a casa'}</button>
      </form>
      <p aria-live="polite" className={`mt-3 min-h-[1.5em] ${erro ? 'font-semibold text-erro' : ''}`}>{erro || recado}</p>
    </section>
  );
}
