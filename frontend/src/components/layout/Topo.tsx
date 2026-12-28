'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Marca } from '@/components/ui/Marca';

/** [seção marcada, texto, endereço]. Produtos tem página própria; na inicial, acende na seção dos favoritos. */
const LINKS = [['servicos', 'Serviços', '/#servicos'], ['agenda', 'Agenda', '/#agenda'], ['barbeiros', 'Barbeiros', '/#barbeiros'], ['favoritos', 'Produtos', '/produtos'], ['casa', 'A casa', '/#casa'], ['onde', 'Onde fica', '/#onde'], ['duvidas', 'Dúvidas', '/#duvidas']] as const;

/** Sempre fixo: no alto ocupa a largura toda, transparente; ao descer, vira uma barra compacta que mostra a seção atual.
    claro: para páginas que começam com fundo claro. */
export function Topo({ claro = false }: { claro?: boolean }) {
  const emProdutos = usePathname() === '/produtos';
  const [rolou, setRolou] = useState(false);
  const [ativo, setAtivo] = useState('');
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let id = 0;
    const ler = () => {
      id = 0;
      setRolou(scrollY > 60);
      const meio = innerHeight * 0.45;
      setAtivo(LINKS.find(([secao]) => { const r = document.getElementById(secao)?.getBoundingClientRect(); return r && r.top <= meio && r.bottom > meio; })?.[0] ?? '');
    };
    const pede = () => { id ||= requestAnimationFrame(ler); };
    ler();
    addEventListener('scroll', pede, { passive: true });
    addEventListener('resize', pede);
    return () => { cancelAnimationFrame(id); removeEventListener('scroll', pede); removeEventListener('resize', pede); };
  }, []);
  // quem chega por um link como /#casa: a agenda muda de altura ao carregar, então a seção é posta no lugar de novo.
  // Para no primeiro toque da pessoa, ou em três segundos
  useEffect(() => {
    const secao = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (!secao) return;
    let antes = document.body.offsetHeight;
    const olho = new ResizeObserver(() => { const h = document.body.offsetHeight; if (h !== antes) { antes = h; secao.scrollIntoView({ behavior: 'instant' }); } });
    const sinais = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    const para = () => { olho.disconnect(); clearTimeout(fim); sinais.forEach((e) => removeEventListener(e, para)); };
    const fim = setTimeout(para, 3000);
    sinais.forEach((e) => addEventListener(e, para, { passive: true }));
    olho.observe(document.body);
    return para;
  }, []);
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); botao.current?.focus(); } };
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    addEventListener('keydown', tecla);
    addEventListener('pointerdown', fora);
    return () => { removeEventListener('keydown', tecla); removeEventListener('pointerdown', fora); };
  }, [aberto]);

  return (
    <header ref={raiz} className="topo" data-claro={claro || undefined} data-rolou={rolou || undefined} data-aberto={aberto || undefined}>
      <div className="barra">
        <Link href="/#inicio" aria-label="CorteCerto, início" className="flex items-center gap-1.5 rounded-full min-[400px]:gap-2.5 min-[400px]:pr-2">
          <Marca className="marca-topo size-7" />
          <span className="font-titulo text-[1.125rem] font-bold tracking-[-0.03em] min-[350px]:text-[1.25rem] min-[400px]:text-[1.375rem]">CorteCerto</span>
        </Link>
        <nav id="menu" aria-label="Principal" className="elos">
          {LINKS.map(([id, t, href]) => <Link key={id} href={href} aria-current={emProdutos && id === 'favoritos' ? 'page' : ativo === id ? 'location' : undefined} onClick={() => setAberto(false)}>{t}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/agendar" className="botao botao-1 min-h-11 px-3.5 text-peq min-[400px]:px-5">Agendar</Link>
          <button ref={botao} type="button" className="abre-menu md:hidden" aria-expanded={aberto} aria-controls="menu" aria-label={aberto ? 'Fechar menu' : 'Abrir menu'} onClick={() => setAberto(!aberto)}>
            <svg viewBox="0 0 24 24" className="size-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M4 8h16" className={`origin-center transition-transform duration-200 ease-saida ${aberto ? 'translate-y-1 rotate-45' : ''}`} />
              <path d="M4 16h16" className={`origin-center transition-transform duration-200 ease-saida ${aberto ? '-translate-y-1 -rotate-45' : ''}`} />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
