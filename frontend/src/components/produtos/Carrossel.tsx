'use client';
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue, type PanInfo } from 'motion/react';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { enderecoFoto } from '@/lib/fotos';
import type { Produto } from '@/lib/tipos';
import { reais } from '@/lib/tempo';
import { Separar } from './Separar';

/** Distância até o vizinho, em parte da largura da tela. A mesma medida está em --passo, no globals.css. */
const PASSO = 0.48, PASSO_MAX = 380;
const CLASSE = { azul: 'sobre-azul', claro: '', escuro: 'escuro' } as const;
const resto = (v: number, n: number) => ((v % n) + n) % n;
/** quantos passos o item está do centro, pelo lado mais curto da roda */
const longe = (i: number, pos: number, n: number) => resto(i - pos + n / 2, n) - n / 2;

/** Celular: um produto por vez, com o nome atrás e os vizinhos aparecendo dos lados. Passa com o dedo, com as setas ou tocando no vizinho, e dá a volta. */
export function Carrossel({ titulo, itens, extra }: { titulo: ReactNode; itens: readonly { produto: Produto; frase: string }[]; extra: (p: Produto) => ReactNode }) {
  const n = itens.length, pos = useMotionValue(0), calmo = useReducedMotion();
  const [atual, setAtual] = useState(0);
  const destino = useRef(0), inicio = useRef(0), arrastou = useRef(false), deLado = useRef<boolean>(undefined), mola = useRef<AnimationPlaybackControls>(undefined);
  useMotionValueEvent(pos, 'change', (v) => setAtual(resto(Math.round(v), n)));

  const ir = (alvo: number, velocity = 0) => {
    destino.current = alvo;
    mola.current?.stop();
    mola.current = animate(pos, alvo, calmo ? { duration: 0 } : { type: 'spring', stiffness: 230, damping: 30, velocity });
  };
  const passoPx = () => Math.min(innerWidth * PASSO, PASSO_MAX);
  const comeca = () => { mola.current?.stop(); inicio.current = pos.get(); arrastou.current = true; deLado.current = undefined; };
  // o primeiro movimento decide: de lado passa o produto, para cima ou para baixo é rolagem da página
  const anda = (_: unknown, { offset: o }: PanInfo) => { deLado.current ??= Math.abs(o.x) > Math.abs(o.y); if (deLado.current) pos.set(inicio.current - o.x / passoPx()); };
  const solta = (_: unknown, { velocity }: PanInfo) => {
    const v = deLado.current ? -velocity.x / passoPx() : 0, de = Math.round(inicio.current);
    // um gesto rápido passa um produto, mesmo curto; arrastar devagar para no mais perto
    const alvo = Math.abs(v) > 0.7 && Math.round(pos.get()) === de ? de + Math.sign(v) : Math.round(pos.get());
    ir(alvo, v);
    setTimeout(() => { arrastou.current = false; });
  };
  const tecla = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); ir(destino.current + d); } };

  const ativo = itens[atual] ?? itens[0];
  if (!ativo) return null;
  const { produto: p, frase } = ativo;
  return (
    <div role="group" aria-roledescription="carrossel" aria-label="Produtos" className={`carrossel md:hidden ${CLASSE[p.fundo]}`} data-cor={p.fundo} onKeyDown={tecla}>
      {titulo}
      <motion.div className="palco-produto" aria-hidden="true" {...(n > 1 && { onPanStart: comeca, onPan: anda, onPanEnd: solta })}>
        {itens.map(({ produto }, i) => <Peca key={produto.id} produto={produto} i={i} n={n} pos={pos} aoTocar={() => { if (!arrastou.current) ir(destino.current + Math.round(longe(i, destino.current, n))); }} />)}
      </motion.div>
      <p className="sr-only" aria-live="polite">{p.nome}, {atual + 1} de {n}</p>
      <div className="carrossel-texto">
        <button type="button" aria-label="Produto anterior" disabled={n < 2} onClick={() => ir(destino.current - 1)} className="seta"><Seta /></button>
        <motion.div key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className="min-w-0 flex-1 text-center">
          <h3 className="text-[clamp(1.25rem,5.7vw,1.875rem)] leading-[1.1]">{p.nome}, <span className="whitespace-nowrap">{reais(p.preco)}</span></h3>
          <p className="mx-auto mt-2 max-w-[19rem] text-balance">{frase}</p>
        </motion.div>
        <button type="button" aria-label="Próximo produto" disabled={n < 2} onClick={() => ir(destino.current + 1)} className="seta"><Seta vai /></button>
      </div>
      <div className="mt-5 flex flex-col items-center px-margem"><Separar key={p.id} produto={p} />{extra(p)}</div>
    </div>
  );
}

function Peca({ produto: p, i, n, pos, aoTocar }: { produto: Produto; i: number; n: number; pos: MotionValue<number>; aoTocar: () => void }) {
  const lugar = useTransform(pos, (v) => { const d = longe(i, v, n); return `translateX(calc(${d.toFixed(4)} * var(--passo))) scale(${(1 - 0.42 * Math.min(1, Math.abs(d))).toFixed(4)})`; });
  const some = useTransform(pos, (v) => Math.min(1, Math.max(0, (1.75 - Math.abs(longe(i, v, n))) * 2.5)));
  const camada = useTransform(pos, (v) => 3 - Math.round(Math.abs(longe(i, v, n)) * 2));
  const nomeLugar = useTransform(pos, (v) => `translateX(${(longe(i, v, n) * 45).toFixed(2)}vw)`);
  const nomeSome = useTransform(pos, (v) => Math.max(0, 1 - Math.abs(longe(i, v, n)) * 2.2));
  return (
    <motion.div className="peca" style={{ zIndex: camada }}>
      <motion.span className={`peca-nome ${/[^a-z]/i.test(p.curto) ? 'peca-acento' : ''}`} style={{ transform: nomeLugar, opacity: nomeSome, '--letras': p.curto.length } as never}>{p.curto}</motion.span>
      <motion.div className={`peca-foto ${p.foto ? '' : 'peca-vazia'}`} style={{ transform: lugar, opacity: some }} onClick={aoTocar}>
        {p.solo ? <img src={enderecoFoto(p.solo)} alt="" loading="lazy" draggable={false} className={p.deitado ? 'peca-larga' : 'peca-alta'} />
          : p.foto && <img src={enderecoFoto(p.foto)} alt="" loading="lazy" draggable={false} className="peca-cartao" />}
      </motion.div>
    </motion.div>
  );
}
const Seta = ({ vai = false }) => <svg viewBox="0 0 24 24" className={`size-7 ${vai ? '' : '-scale-x-100'}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16M13.5 5.5 20 12l-6.5 6.5" /></svg>;
