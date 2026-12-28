'use client';
import { useEffect, useRef } from 'react';
import { agora } from '@/lib/tempo';

/** A rolagem escreve aqui quanto falta para a frase aparecer inteira (1 a 0): os ponteiros correm até a hora certa. */
export const relogio = { falta: 0 };
/** Minutos que os ponteiros percorrem enquanto a frase é descoberta. */
const VOLTAS = 170;

/** Relógio de parede com a hora de Brasília: o pente marca os minutos e o pincel, as horas. */
export function Relogio() {
  const raiz = useRef<HTMLDivElement>(null), minuto = useRef<HTMLImageElement>(null), hora = useRef<HTMLImageElement>(null), segundo = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const r = raiz.current, m = minuto.current, h = hora.current, s = segundo.current;
    if (!r || !m || !h || !s) return;
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let id = 0, vez = 0, base = 0, em = 0;
    const acerta = () => { const d = new Date(); em = d.getTime(); base = agora().min * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
    const desenha = () => {
      if (Date.now() - em > 60_000) acerta();
      const seg = base + (Date.now() - em) / 1000, min = seg / 60 - (parado ? 0 : relogio.falta * VOLTAS);
      m.style.transform = `rotate(${(min * 6 - 90).toFixed(3)}deg)`;
      h.style.transform = `rotate(${(min / 2 - 90).toFixed(3)}deg)`;
      s.style.transform = `rotate(${((parado ? 0 : seg % 60) * 6 - 90).toFixed(2)}deg)`;
    };
    const roda = () => { desenha(); id = requestAnimationFrame(roda); };
    desenha();
    if (parado) { s.style.visibility = 'hidden'; vez = window.setInterval(desenha, 10_000); return () => clearInterval(vez); }
    const olho = new IntersectionObserver(([e]) => { cancelAnimationFrame(id); if (e?.isIntersecting) roda(); });
    olho.observe(r);
    return () => { olho.disconnect(); cancelAnimationFrame(id); };
  }, []);
  const mao = (rabo: number, ponta: number) => ({ '--rabo': rabo, '--ponta': ponta }) as React.CSSProperties;
  return (
    <div ref={raiz} className="relogio" aria-hidden="true">
      <img src="/img/relogio.webp" alt="" width={1000} height={1000} />
      <svg viewBox="-50 -50 100 100">{Array.from({ length: 12 }, (_, i) => { const a = ((i + 1) * Math.PI) / 6; return <text key={i} x={(Math.sin(a) * 32.4).toFixed(2)} y={(-Math.cos(a) * 32.4).toFixed(2)}>{i + 1}</text>; })}</svg>
      <div className="ponteiro" style={mao(5, 21)}><img ref={hora} src="/img/pincel.webp" alt="" width={1500} height={551} style={{ transform: 'rotate(215deg)' }} /></div>
      <div className="ponteiro" style={mao(8, 29)}><img ref={minuto} src="/img/pente.webp" alt="" width={1500} height={366} style={{ transform: 'rotate(-30deg)' }} /></div>
      <div className="ponteiro" style={mao(9, 34)}><span ref={segundo} className="h-[0.7%]! rounded-full bg-azul" style={{ transform: 'rotate(120deg)' }} /></div>
      <span className="pino" />
    </div>
  );
}
