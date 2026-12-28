'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Marca } from '@/components/ui/Marca';
import { atualizarSite } from '@/lib/acoes';
import { entrar, lerCadastro, listarForaDoHorario, sair } from '@/lib/api';
import { ErroApi, type Agendamento, type CadastroDoDono } from '@/lib/tipos';
import { Contexto, type ContextoPainel } from './Contexto';
import { Moldura } from './Moldura';

/** Mostra o painel só para quem entrou. A proteção de verdade está no back end, que não entrega nada sem a sessão. */
export function Porta({ children }: { children: ReactNode }) {
  const [lugar, setLugar] = useState<'vendo' | 'fora' | 'dentro' | 'sem-resposta'>('vendo');
  const [dados, setDados] = useState<{ cadastro: CadastroDoDono; fora: readonly Agendamento[] }>();
  const [rascunhos, setRascunhos] = useState<Record<string, unknown>>({}), [salvo, marcarSalvo] = useState<string>();

  const recarregar = useCallback(async () => { const [cadastro, fora] = await Promise.all([lerCadastro(), listarForaDoHorario()]); setDados({ cadastro, fora }); return fora; }, []);
  const abrir = useCallback(() => recarregar().then(() => setLugar('dentro'), (e: unknown) => setLugar(e instanceof ErroApi && e.status === 401 ? 'fora' : 'sem-resposta')), [recarregar]);
  useEffect(() => { void abrir(); }, [abrir]);

  const comRascunho = Object.keys(rascunhos).length > 0;
  useEffect(() => {
    if (!comRascunho) return;
    const segura = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', segura);
    return () => removeEventListener('beforeunload', segura);
  }, [comRascunho]);

  const contexto = useMemo<ContextoPainel | undefined>(() => dados && {
    ...dados, recarregar, rascunhos, salvo, marcarSalvo,
    gravar: async (f) => {
      try {
        const resposta = await f(), [fora] = await Promise.all([recarregar(), atualizarSite().catch(() => {})]); // sem este aviso, o site se atualiza sozinho em um minuto
        return { resposta, fora };
      } catch (e) { if (e instanceof ErroApi && e.status === 401) setLugar('fora'); throw e; }
    },
    aoExpirar: () => setLugar('fora'),
    sair: () => { void sair().then(() => setLugar('fora'), () => setLugar('sem-resposta')); },
    guardar: (chave, f) => setRascunhos((r) => { const novo = f(r[chave]); if (novo === r[chave]) return r; const { [chave]: _, ...resto } = r; return novo === undefined ? resto : { ...resto, [chave]: novo }; }),
  }, [dados, rascunhos, recarregar, salvo]);

  if (lugar === 'dentro' && contexto) return <Contexto value={contexto}><Moldura>{children}</Moldura></Contexto>;
  return (
    <main id="conteudo" className="grid min-h-svh content-center justify-items-center gap-8 bg-gelo px-margem py-16">
      <Link href="/" aria-label="CorteCerto, início" className="flex items-center gap-2.5 rounded-full"><Marca className="size-8 text-azul" /><span className="font-titulo text-[1.5rem] font-bold tracking-[-0.03em]">CorteCerto</span></Link>
      {lugar === 'fora' ? <Entrar aoEntrar={abrir} /> : (
        <div className="min-h-[24rem] text-center" aria-live="polite">{lugar !== 'sem-resposta' ? <p className="text-cinza">Abrindo o painel.</p> : <><p className="font-semibold text-erro">O painel não respondeu.</p><button type="button" onClick={() => { setLugar('vendo'); void abrir(); }} className="botao botao-1 mt-5">Tentar de novo</button></>}</div>
      )}
    </main>
  );
}

function Entrar({ aoEntrar }: { aoEntrar: () => Promise<void> }) {
  const [email, setEmail] = useState(''), [senha, setSenha] = useState(''), [erro, setErro] = useState(''), [enviando, setEnviando] = useState(false);
  const campoSenha = useRef<HTMLInputElement>(null);
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (!email.trim() || !senha) return setErro('Escreva o e-mail e a senha.');
    setEnviando(true); setErro('');
    try { await entrar(email, senha); await aoEntrar(); } catch (x) {
      setErro(x instanceof ErroApi ? x.message : 'Não deu para entrar agora. Tente de novo.'); setSenha(''); setEnviando(false); campoSenha.current?.focus();
    }
  };
  return (
    <form onSubmit={enviar} noValidate className="min-h-[24rem] w-full max-w-[25rem] rounded-painel bg-white p-[clamp(22px,2.4vw,34px)]">
      <h1 className="text-h3">Entrar no painel</h1>
      <label htmlFor="email" className="mt-6 mb-2 block font-semibold">E-mail</label>
      <input id="email" type="email" className="campo" autoComplete="username" autoCapitalize="none" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={erro ? 'erro-entrar' : undefined} />
      <label htmlFor="senha" className="mt-5 mb-2 block font-semibold">Senha</label>
      <input ref={campoSenha} id="senha" type="password" className="campo" autoComplete="current-password" maxLength={200} value={senha} onChange={(e) => setSenha(e.target.value)} aria-describedby={erro ? 'erro-entrar' : undefined} />
      {erro && <p id="erro-entrar" role="alert" className="mt-4 font-semibold text-erro">{erro}</p>}
      <button type="submit" disabled={enviando} className="botao botao-1 mt-7 w-full">{enviando ? 'Entrando' : 'Entrar'}</button>
    </form>
  );
}
