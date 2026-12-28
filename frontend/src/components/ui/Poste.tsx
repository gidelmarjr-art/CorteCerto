'use client';
import { useEffect, useRef } from 'react';

/** Voltas por segundo quando ninguém mexe na página. */
export const CALMO = 0.14;
/** Enquanto for maior que zero, segura os postes nessa velocidade, em voltas por segundo (usado na entrada). */
export const giro = { impulso: 0 };
const MAX = 3;

/* As faixas são uma hélice vista de frente: girar o cilindro é o mesmo que deslizar o desenho na vertical.
   Medidas em centésimos da largura do cilindro; cada volta tem 204. O metal, a sombra e o brilho ficam em poste.webp. */
const VOLTA = 204, VOLTAS = 9;
const faixa = (de: number, ate: number) => {
  const lado = (f: number) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - 0.5) * Math.PI; return `${(50 + 50 * Math.sin(a)).toFixed(2)} ${(VOLTA * (f + a / (2 * Math.PI))).toFixed(2)}`; });
  return `M${[...lado(de), ...lado(ate).reverse()].join('L')}Z`;
};
const AZUL = faixa(0, 0.3), TINTA = faixa(0.5, 0.8);

/** sentido 1: as faixas sobem ao descer a página; -1: elas descem. */
export function Poste({ sentido = 1, className = '' }: { sentido?: 1 | -1; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null), faixas = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const c = caixa.current, f = faixas.current;
    if (!c || !f || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const calmo = CALMO * sentido;
    let id = 0, antes = 0, fase = 0, y = scrollY, v = calmo;
    const gira = (t: number) => {
      const dt = antes ? Math.min(t - antes, 50) / 1000 : 0;
      antes = t;
      v = giro.impulso ? giro.impulso * sentido : calmo + (v - calmo) * Math.exp(-dt / 0.55);
      fase = (((fase + v * dt) % 1) + 1) % 1;
      f.style.transform = `translate3d(0, ${(-(fase * 100) / VOLTAS).toFixed(4)}%, 0)`;
      id = requestAnimationFrame(gira);
    };
    // descer a página acelera o poste; subir faz ele girar ao contrário
    const rola = () => { v = Math.min(MAX, Math.max(-MAX, v + (scrollY - y) * 0.009 * sentido)); y = scrollY; };
    const visto = new IntersectionObserver(([e]) => { cancelAnimationFrame(id); antes = 0; if (e?.isIntersecting) id = requestAnimationFrame(gira); });
    visto.observe(c);
    addEventListener('scroll', rola, { passive: true });
    return () => { cancelAnimationFrame(id); visto.disconnect(); removeEventListener('scroll', rola); };
  }, [sentido]);

  return (
    <div ref={caixa} className={`poste ${className}`} aria-hidden="true">
      <div className="poste-cano">
        <svg ref={faixas} viewBox={`0 0 100 ${VOLTA * VOLTAS}`}>
          {Array.from({ length: VOLTAS + 1 }, (_, i) => (
            <g key={i} transform={`translate(0 ${(i - 0.25) * VOLTA})`}>
              <path d={AZUL} fill="var(--color-azul)" />
              <path d={TINTA} fill="var(--color-tinta)" />
            </g>
          ))}
        </svg>
      </div>
      <div className="poste-luz" />
    </div>
  );
}
