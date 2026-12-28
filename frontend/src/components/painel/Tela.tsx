'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { mudarItem, ordenar, type Tabela } from '@/lib/api';
import { ErroApi } from '@/lib/tipos';
import { usePainel } from './Contexto';

interface Item { id: string; nome: string; ativo: boolean }

/** A lista de um lado e o formulário do outro. No celular, um de cada vez: tocar abre o formulário e "voltar" devolve a lista. */
export function Tela<T extends Item>({ tabela, titulo, novo, itens, linha, formulario }: {
  tabela: Tabela; titulo: string; novo: string; itens: readonly T[];
  linha: (x: T) => { foto: ReactNode; sub: string; valor?: string };
  formulario: (x: T | undefined, aoCriar: (id: string) => void) => ReactNode;
}) {
  const url = useSearchParams(), rota = useRouter(), { rascunhos } = usePainel();
  const criando = url.has('novo'), pedido = itens.find((x) => x.id === url.get('item')), ativos = itens.filter((x) => x.ativo), fora = itens.filter((x) => !x.ativo);
  const aberto = criando ? undefined : pedido ?? ativos[0], naLista = !criando && !pedido;

  const mostra = (x: T) => {
    const { foto, sub, valor } = linha(x), rascunho = `${tabela}:${x.id}` in rascunhos;
    return (
      <li key={x.id}>
        <Link href={`?item=${x.id}`} aria-current={x === aberto ? 'true' : undefined} className={`grid min-h-18 grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-2xl p-2 pr-4 hover:bg-gelo ${x === aberto ? 'lg:bg-gelo' : ''}`}>
          <span className={`flex h-14 w-18 items-center justify-center overflow-clip rounded-xl bg-gelo2 ${x.ativo ? '' : 'opacity-50 grayscale'}`}>{foto}</span>
          <span className="min-w-0"><span className="block truncate font-semibold">{x.nome}</span><span className="block truncate text-peq text-cinza">{rascunho ? 'Mudança não salva' : sub}</span></span>
          {valor && <span className="font-semibold tabular-nums">{valor}</span>}
        </Link>
      </li>
    );
  };
  return (
    <div className="grid items-start gap-x-8 lg:grid-cols-[clamp(20rem,29vw,25rem)_minmax(0,1fr)]">
      <div className={naLista ? '' : 'max-lg:hidden'}>
        <div className="flex min-h-12 items-center justify-between gap-4">
          <h1 className="text-[clamp(1.625rem,2.4vw,2.125rem)] leading-tight">{titulo}</h1>
          <Link href="?novo" className="botao botao-1 min-h-12 px-5 text-peq">{novo}</Link>
        </div>
        <ul className="-mx-2 mt-4 grid gap-1">{ativos.map(mostra)}</ul>
        {fora.length > 0 && <><h2 className="mt-8 font-corpo text-base font-semibold tracking-normal">Fora do site</h2><ul className="-mx-2 mt-2 grid gap-1">{fora.map(mostra)}</ul></>}
      </div>
      <div className={naLista ? 'max-lg:hidden' : ''}>
        <Link href="?" className="-mt-2 mb-2 inline-flex min-h-11 items-center gap-2 font-semibold lg:hidden"><svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4.5 6.5 10l5.500 5.500" /></svg>{titulo}</Link>
        <section key={aberto?.id ?? 'novo'} aria-label={aberto?.nome ?? novo} className="rounded-2xl bg-gelo px-5 pt-5 sm:px-6 sm:pt-6">
          {formulario(aberto, (id) => rota.replace(`?item=${id}`))}
        </section>
        {aberto && <Lugar key={`lugar-${aberto.id}`} tabela={tabela} item={aberto} ativos={ativos} />}
      </div>
    </div>
  );
}

/** A posição do item no site e a saída dele. Vale na hora, sem passar pelo botão de salvar. */
function Lugar({ tabela, item, ativos }: { tabela: Tabela; item: Item; ativos: readonly Item[] }) {
  const { gravar } = usePainel(), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false), i = ativos.findIndex((x) => x.id === item.id);
  const fazer = async (f: () => Promise<unknown>) => {
    setOcupado(true); setErro('');
    try { await gravar(f); } catch (e) { setErro(e instanceof ErroApi ? e.message : 'Não deu para mudar agora. Tente de novo.'); } finally { setOcupado(false); }
  };
  const mover = (passo: 1 | -1) => { const ids = ativos.map((x) => x.id), [este = item.id] = ids.splice(i, 1); ids.splice(i + passo, 0, este); void fazer(() => ordenar(tabela, ids)); };
  return (
    <div className="mt-5 px-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        {item.ativo ? <>
          <p className="mr-2 tabular-nums" aria-live="polite">{i + 1}º de {ativos.length} no site</p>
          <button type="button" disabled={ocupado || i === 0} onClick={() => mover(-1)} className="botao botao-2 min-h-11 px-4 text-peq">Subir</button>
          <button type="button" disabled={ocupado || i === ativos.length - 1} onClick={() => mover(1)} className="botao botao-2 min-h-11 px-4 text-peq">Descer</button>
          <button type="button" disabled={ocupado} onClick={() => void fazer(() => mudarItem(tabela, item.id, { ativo: false }))} className="botao botao-2 min-h-11 px-4 text-peq sm:ml-auto">Tirar do site</button>
        </> : <>
          <p className="mr-2 min-w-0 flex-1 basis-60">Está fora do site. O histórico de atendimentos continua guardado.</p>
          <button type="button" disabled={ocupado} onClick={() => void fazer(() => mudarItem(tabela, item.id, { ativo: true }))} className="botao botao-1 min-h-11 px-5 text-peq">Voltar para o site</button>
        </>}
      </div>
      <p role="alert" className="mt-3 font-semibold text-erro">{erro}</p>
    </div>
  );
}
