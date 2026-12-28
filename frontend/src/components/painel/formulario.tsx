'use client';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { enviarFoto } from '@/lib/api';
import { prepararFoto } from '@/lib/imagem';
import { ErroApi } from '@/lib/tipos';
import { usePainel } from './Contexto';

export type Erros<F> = Partial<Record<keyof F, string>>;
const mensagem = (e: unknown, padrao: string) => (e instanceof ErroApi || (e instanceof Error && e.constructor === Error) ? e.message : padrao);

/** O estado de um formulário do painel. O que foi digitado fica guardado como rascunho até salvar ou descartar. */
export function useFormulario<F extends object>({ chave, inicial, conferir, salvar }: { chave: string; inicial: F; conferir: (v: F) => Erros<F>; salvar: (v: F) => Promise<void> }) {
  const { guardar, marcarSalvo, rascunhos, salvo } = usePainel();
  const rascunho = rascunhos[chave] as F | undefined, v = rascunho ?? inicial;
  const [erros, setErros] = useState<Erros<F>>({}), [falha, setFalha] = useState(''), [enviando, setEnviando] = useState(false), form = useRef<HTMLFormElement>(null);

  const muda = (parte: Partial<F>) => {
    guardar(chave, (atual) => { const novo = { ...((atual as F | undefined) ?? inicial), ...parte }; return JSON.stringify(novo) === JSON.stringify(inicial) ? undefined : novo; });
    setErros((e) => ({ ...e, ...Object.fromEntries(Object.keys(parte).map((k) => [k, undefined])) })); setFalha(''); marcarSalvo(undefined);
  };
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const novos = conferir(v);
    setErros(novos); setFalha('');
    if (Object.values(novos).some(Boolean)) return requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    setEnviando(true);
    try { await salvar(v); guardar(chave, (atual) => (atual === rascunho ? undefined : atual)); } catch (x) { setFalha(mensagem(x, 'Não deu para salvar agora. Tente de novo.')); } finally { setEnviando(false); }
  };
  return { v, muda, erros, enviando, falha, sujo: !!rascunho, salvo: salvo === chave, form, enviar, descartar: () => { guardar(chave, () => undefined); setErros({}); setFalha(''); } };
}

/** Os botões do formulário, presos ao pé da tela enquanto há algo para salvar. */
export function Barra({ f, criar }: { f: { sujo: boolean; enviando: boolean; falha: string; salvo: boolean; descartar: () => void }; criar?: string }) {
  return (
    <div className={`${f.sujo || f.enviando || criar ? 'sticky bottom-0 z-10' : ''} -mx-5 flex min-h-19 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-2xl bg-gelo px-5 py-3 sm:-mx-6 sm:px-6`}>
      <button type="submit" disabled={f.enviando || (!criar && !f.sujo)} className="botao botao-1 min-h-12 px-6">{f.enviando ? 'Salvando' : criar ?? 'Salvar'}</button>
      {f.sujo && !f.enviando && <button type="button" onClick={f.descartar} className="min-h-11 font-semibold underline decoration-2 underline-offset-4">Descartar</button>}
      <p aria-live="polite" className={`min-w-0 flex-1 basis-60 ${f.falha ? 'font-semibold text-erro' : 'text-cinza'}`}>{f.falha || (f.salvo && !f.sujo ? 'Salvo. Já está no site.' : '')}</p>
    </div>
  );
}

/** Rótulo, campo, ajuda e erro, ligados entre si para o leitor de tela. */
function Moldura({ rotulo, ajuda, erro, className = '', children }: { rotulo: string; ajuda?: ReactNode; erro?: string; className?: string; children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode }) {
  const id = useId(), ditos = [erro && `${id}-erro`, ajuda && `${id}-ajuda`].filter(Boolean).join(' ');
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{rotulo}</label>
      {children({ id, 'aria-invalid': !!erro, 'aria-describedby': ditos || undefined })}
      {erro && <p id={`${id}-erro`} className="mt-1.5 text-peq font-semibold text-erro">{erro}</p>}
      {ajuda && <p id={`${id}-ajuda`} className="mt-1.5 text-peq text-cinza">{ajuda}</p>}
    </div>
  );
}
interface Comum { rotulo: string; ajuda?: ReactNode; erro?: string; className?: string }

export function Texto({ valor, aoMudar, max, linhas, tipo = 'text', modo, antes, min, ...m }: Comum & { valor: string; aoMudar: (v: string) => void; max?: number; linhas?: number; tipo?: 'text' | 'date'; modo?: 'decimal' | 'numeric'; antes?: string; min?: string }) {
  return <Moldura {...m}>{(p) => {
    const comum = { ...p, value: valor, maxLength: max, onChange: (e: { target: { value: string } }) => aoMudar(e.target.value) };
    if (linhas) return <textarea {...comum} rows={linhas} className="campo" />;
    if (!antes) return <input {...comum} type={tipo} inputMode={modo} min={min} autoComplete="off" className="campo" />;
    return <div className="relative"><span aria-hidden="true" className="absolute inset-y-0 left-5 flex items-center text-cinza">{antes}</span><input {...comum} inputMode={modo} autoComplete="off" className="campo pl-13 tabular-nums" /></div>;
  }}</Moldura>;
}

export function Lista({ valor, aoMudar, opcoes, ...m }: Comum & { valor: string; aoMudar: (v: string) => void; opcoes: readonly (readonly [valor: string, nome: string])[] }) {
  return <Moldura {...m}>{(p) => <select {...p} value={valor} onChange={(e) => aoMudar(e.target.value)} className="campo">{!opcoes.some(([o]) => o === valor) && <option value={valor} disabled>Escolha</option>}{opcoes.map(([o, nome]) => <option key={o} value={o}>{nome}</option>)}</select>}</Moldura>;
}

export function Grupo({ titulo, children }: { titulo?: string; children: ReactNode }) {
  if (!titulo) return <div className="mt-6 grid gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>;
  return <fieldset className="mt-9 min-w-0"><legend className="mb-4 font-titulo text-[1.375rem] leading-none font-bold tracking-[-0.03em]">{titulo}</legend><div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div></fieldset>;
}

/** Escolhe, reduz e envia a foto. Ela só aparece no site depois de salvar o formulário. */
export function BotaoFoto({ tem, aoTrocar, aoTirar }: { tem: boolean; aoTrocar: (f: { foto: string; recorte: boolean; deitado: boolean }) => void; aoTirar: () => void }) {
  const [estado, setEstado] = useState<'parado' | 'enviando'>('parado'), [erro, setErro] = useState(''), { aoExpirar } = usePainel(), id = useId();
  const escolher = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setEstado('enviando'); setErro('');
    try { const { arquivo: pronto, recorte, deitado } = await prepararFoto(arquivo); aoTrocar({ foto: await enviarFoto(pronto), recorte, deitado }); }
    catch (e) { if (e instanceof ErroApi && e.status === 401) aoExpirar(); setErro(mensagem(e, 'Não deu para enviar a foto. Tente de novo.')); } finally { setEstado('parado'); }
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <input id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={estado === 'enviando'} aria-describedby={`${id}-ajuda`} onChange={(e) => { const alvo = e.target; void escolher(alvo.files?.[0]).finally(() => { alvo.value = ''; }); }} className="peer sr-only" />
        <label htmlFor={id} className={`botao botao-2 min-h-11 cursor-pointer px-5 text-peq peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-tinta ${estado === 'enviando' ? 'opacity-50' : ''}`}>{estado === 'enviando' ? 'Enviando a foto' : tem ? 'Trocar a foto' : 'Escolher uma foto'}</label>
        {tem && estado === 'parado' && <button type="button" onClick={aoTirar} className="min-h-11 text-peq font-semibold underline decoration-2 underline-offset-4">Ficar sem foto</button>}
      </div>
      <p id={`${id}-ajuda`} className="mt-1.5 text-peq text-cinza">JPG, PNG ou WebP. Com o fundo transparente, ela aparece recortada.</p>
      <p role="alert" className="text-peq font-semibold text-erro">{erro}</p>
    </div>
  );
}

/** "49,90", "R$ 49.9" ou "1.290,00" -> número; undefined se não for um preço */
export function lerPreco(t: string): number | undefined {
  const cru = t.replace(/[R$\s]/g, ''), n = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(cru) ? Number(cru.replaceAll('.', '').replace(',', '.')) : /^\d+\.\d{1,2}$/.test(cru) ? Number(cru) : NaN;
  return Number.isFinite(n) && n <= 99999 ? n : undefined;
}
export const escreverPreco = (n: number) => n.toLocaleString('pt-BR', { useGrouping: false, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
/** Confere os campos de texto que não podem ficar vazios. */
export const faltando = <F extends object>(v: F, campos: Partial<Record<keyof F, string>>) => Object.fromEntries(Object.entries(campos).filter(([k]) => String(v[k as keyof F]).trim().length < 2)) as Erros<F>;
