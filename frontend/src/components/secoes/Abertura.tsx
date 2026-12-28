'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Marca } from '@/components/ui/Marca';
import { Poste, giro } from '@/components/ui/Poste';
import { falaVaga, linkVaga, primeiraVaga, type Vaga } from '@/lib/proximo';

const limita = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
const trecho = (v: number, a: number, b: number) => limita((v - a) / (b - a));
const saida = (t: number) => 1 - (1 - t) ** 3;
const meio = (t: number) => t * t * (3 - 2 * t);

/* Entrada, em segundos: a marca aparece e some, a tesoura corta a cortina de baixo para cima
   em um golpe só e sai por cima, e as metades abrem enquanto ela ainda passa. O corte é no eixo do poste,
   que já aparece girando; as letras saem de trás dele. */
const SURGE = 0.05, SOME = 1.1, CORTA = 1.22, ABRE = 1.58, PASSOU = 1.92, FIM = 2.5;
/** Do pino à ponta da lâmina, em larguras da tesoura. */
const LAMINA = 0.44;
let jaEntrou = false; // ao voltar de outra página do site, a abertura já está pronta

/** Borda de cada metade da cortina, da ponta do corte (y, em %) até o chão; x é o eixo do corte, em %. */
function rasgo(x: number, y: number, abre: number, lado: 1 | -1) {
  const pts: string[] = [];
  for (let i = 0; i <= 12; i++) pts.push(`${(x + lado * abre * (i / 12) ** 1.6 - lado * 0.06).toFixed(3)}% ${(y + ((100 - y) * i) / 12).toFixed(2)}%`);
  return pts;
}

/* As duas palavras dividem o T: a haste é o poste, a barra é desenhada (.te). */
const LINHAS = [['Cor', 'e'], ['Cer', 'o']] as const;
type Peca = 'cortina' | 'm1' | 'm2' | 'selo' | 'tes' | 'a' | 'b' | 'c1' | 'c2';

export function Abertura() {
  const palco = useRef<HTMLElement>(null), nome = useRef<HTMLHeadingElement>(null);
  const el = useRef<Partial<Record<Peca, HTMLElement | null>>>({});
  const guarda = (k: Peca) => (n: HTMLElement | null) => { el.current[k] = n; };
  const [cortina] = useState(!jaEntrou);
  const [vaga, setVaga] = useState<Vaga | null>();

  useEffect(() => { let vivo = true; primeiraVaga().then((v) => vivo && setVaga(v ?? null)); return () => { vivo = false; }; }, []);

  useEffect(() => {
    const s = palco.current, h = nome.current, poste = s?.querySelector<HTMLElement>('.poste'), { cortina: c, m1, m2, selo, tes, a, b } = el.current;
    if (!s || !h || !poste || !c || !m1 || !m2 || !selo || !tes || !a || !b) return;
    const letras = [...selo.querySelectorAll<HTMLElement>('.letra > span')], linhas = [...h.children].map((l) => [...l.querySelectorAll<HTMLElement>('.lado > span, .te')]);
    let id = 0, antes = 0, te = 0, ritmo = 1, pronta = false, vivo = true;

    const fecha = () => {
      jaEntrou = true;
      c.dataset.abriu = '';
      c.style.display = 'none';
      for (const n of [...linhas.flat(), el.current.c1, el.current.c2]) if (n) { n.style.transform = ''; n.style.opacity = ''; }
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || scrollY > innerHeight * 0.2 || location.hash.length > 1) return fecha();

    const desenha = (t: number) => {
      // um engasgo atrasa a entrada, mas não a corta; sem a tesoura pronta, a marca espera na tela
      te = Math.min(pronta ? FIM : SOME, te + ((antes ? Math.min(t - antes, 34) : 0) / 1000) * ritmo);
      antes = t;
      if (te >= FIM || scrollY > innerHeight * 0.9) return fecha();
      const L = s.offsetWidth, A = s.offsetHeight, T = tes.offsetWidth, X = poste.offsetLeft, x = (X / L) * 100;

      letras.forEach((l, i) => {
        const vem = saida(trecho(te, SURGE + i * 0.025, SURGE + 0.55 + i * 0.025)), vai = trecho(te, SOME + i * 0.009, SOME + 0.26 + i * 0.009) ** 2.2;
        l.style.transform = `translate3d(0, ${(1 - vem) * 112 - vai * 112}%, 0) rotate(${(1 - vem) * 8 - vai * 6}deg)`;
      });
      selo.style.setProperty('--risca', (1 - meio(trecho(te, 0, 0.55))).toFixed(3));
      selo.style.setProperty('--vai', (trecho(te, SOME, SOME + 0.26) ** 2.2).toFixed(3));

      // um golpe: a tesoura sobe fechando, da borda de baixo até sair por cima
      const u = trecho(te, CORTA, PASSOU), sobe = mistura(u, meio(u), 0.55), y = mistura(A + LAMINA * T, -0.55 * T, sobe), angulo = mistura(17, 3, meio(sobe));
      tes.style.visibility = u > 0 && u < 1 ? 'visible' : 'hidden';
      tes.style.transform = `translate3d(${X - T / 2}px, calc(-50% + ${y - A / 2}px), 0) rotate(-90deg)`;
      a.style.transform = `rotate(${angulo}deg)`;
      b.style.transform = `rotate(${-angulo}deg)`;

      // as metades abrem atrás dela
      const frente = Math.min(A, y - LAMINA * T * mistura(0.15, 0.9, sobe * sobe)), abriu = meio(trecho(te, ABRE, ABRE + 0.72));
      const largo = ((T * mistura(0.17, 0.36, abriu)) / L) * 100 * limita((A - frente) / A), py = (frente / A) * 100;
      // acima do corte as metades sobram uma sobre a outra, para o vão não aparecer antes da tesoura
      const vai1 = abriu * (x + 2), vai2 = abriu * (102 - x), e1 = x + 0.6 + vai1, e2 = x - 0.6 - vai2, yc = Math.max(-90, py);
      m1.style.clipPath = `polygon(0 -90%, ${e1}% -90%, ${e1}% ${yc}%, ${rasgo(x, py, largo, -1).join(', ')}, 0 100%)`;
      m2.style.clipPath = `polygon(100% -90%, ${e2}% -90%, ${e2}% ${yc}%, ${rasgo(x, py, largo, 1).join(', ')}, 100% 100%)`;
      m1.style.transform = `translate3d(${(-vai1).toFixed(2)}%, 0, 0)`;
      m2.style.transform = `translate3d(${vai2.toFixed(2)}%, 0, 0)`;
      if (te > ABRE) c.style.pointerEvents = 'none';
      if (te > ABRE + 0.25) c.dataset.abriu = ''; // o cabeçalho desce

      // o poste gira forte enquanto a cortina abre e as letras saem de trás dele; os textos chegam no fim
      if (te > CORTA && te < ABRE + 0.4) giro.v = 2.6;
      linhas.forEach(([esq, barra, dir], i) => {
        const f = 1 - saida(trecho(te, ABRE + 0.02 + i * 0.07, ABRE + 0.8 + i * 0.07));
        if (esq) esq.style.transform = `translate3d(calc(${f.toFixed(4)} * (100% + 0.32em)), 0, 0)`;
        if (barra) barra.style.transform = `scaleX(${(1 - f).toFixed(4)})`;
        if (dir) dir.style.transform = `translate3d(calc(${(-f).toFixed(4)} * (100% + 0.32em)), 0, 0)`;
      });
      const texto = saida(trecho(te, ABRE + 0.35, FIM));
      for (const k of ['c1', 'c2'] as const) { const n = el.current[k]; if (n) { n.style.transform = `translate3d(0, ${((1 - texto) * 20).toFixed(2)}px, 0)`; n.style.opacity = texto.toFixed(3); } }
      id = requestAnimationFrame(desenha);
    };

    // quem já quer navegar não espera: rolar, tocar ou teclar acelera a entrada
    const acelera = () => { ritmo = 2.4; }, gestos = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;
    for (const g of gestos) addEventListener(g, acelera, { passive: true });
    c.style.animation = 'none'; // a queda de emergência do CSS só vale sem este código
    const luz = new Image();
    luz.src = '/img/poste.webp';
    void Promise.all([a as HTMLImageElement, b as HTMLImageElement, luz].map((n) => n.decode().catch(() => {}))).then(() => { pronta = true; });
    void document.fonts.ready.then(() => { if (vivo) id = requestAnimationFrame(desenha); });
    return () => { vivo = false; cancelAnimationFrame(id); for (const g of gestos) removeEventListener(g, acelera); };
  }, []);

  return (
    <section ref={palco} id="inicio" className="abertura escuro">
      <h1 ref={nome} aria-label="CorteCerto, barbearia com hora marcada">
        {LINHAS.map(([antes, depois], i) => (
          <span key={i} aria-hidden="true" className={`linha linha-${i + 1}`}>
            <span className="lado esq"><span>{antes}</span></span>
            <span className="te" />
            <span className="lado dir"><span>{depois}</span></span>
          </span>
        ))}
      </h1>
      <Poste />
      <div ref={guarda('c1')} className="canto-1">
        <p className="text-lead font-medium">Barbearia com hora marcada. Reserve a sua cadeira em menos de um minuto<span className="so-largo">, com o barbeiro que você escolher</span>.</p>
      </div>
      <div ref={guarda('c2')} className="canto-2">
        <p className="text-cinza2">Próxima vaga</p>
        <p className="mt-0.5 min-h-[1.3em] text-lead font-semibold first-letter:uppercase">{vaga ? <Link href={linkVaga(vaga)} className="underline decoration-azul decoration-2 underline-offset-6 hover:text-azul">{falaVaga(vaga)}</Link> : vaga === null ? 'agenda cheia por agora' : ''}</p>
        <Link href="/agendar" className="botao botao-1 mt-5 max-md:w-full">Agendar horário</Link>
      </div>
      {cortina && (
        <div ref={guarda('cortina')} className="cortina" aria-hidden="true">
          <div ref={guarda('m1')} className="metade" />
          <div ref={guarda('m2')} className="metade" />
          <div ref={guarda('selo')} className="selo">
            <Marca className="simbolo" animada />
            <span className="flex">{[...'CorteCerto'].map((l, i) => <span key={i} className="letra"><span>{l}</span></span>)}</span>
          </div>
          <div ref={guarda('tes')} className="tesoura">
            <img ref={guarda('a')} src="/img/tesoura-a.webp" alt="" width={1800} height={573} fetchPriority="high" />
            <img ref={guarda('b')} src="/img/tesoura-b.webp" alt="" width={1800} height={573} fetchPriority="high" />
          </div>
        </div>
      )}
    </section>
  );
}
