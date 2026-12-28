'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Marca } from '@/components/ui/Marca';
import { Poste, giro } from '@/components/ui/Poste';
import { Relogio, relogio } from '@/components/ui/Relogio';
import { useCadastro } from '@/components/ui/Cadastro';
import { falaVaga, linkVaga, primeiraVaga, type Vaga } from '@/lib/proximo';

const limita = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
const trecho = (v: number, a: number, b: number) => limita((v - a) / (b - a));
const saida = (t: number) => 1 - (1 - t) ** 3;
const meio = (t: number) => t * t * (3 - 2 * t);

/* Entrada, em segundos: a marca aparece e some, a tesoura corta a cortina de baixo para cima
   em um golpe só e sai por cima, e as metades abrem enquanto ela ainda passa. Os postes já
   aparecem girando, e as letras saem de trás deles. */
const SURGE = 0.05, SOME = 1.1, CORTA = 1.22, ABRE = 1.58, PASSOU = 1.92, FIM = 2.5;
/** Do pino à ponta da lâmina, em larguras da tesoura. */
const LAMINA = 0.44;
let jaEntrou = false; // ao voltar de outra página do site, a abertura já está pronta

/** Borda de cada metade da cortina, da ponta do corte (y, em %) até o chão. */
function rasgo(y: number, abre: number, lado: 1 | -1) {
  const pts: string[] = [];
  for (let i = 0; i <= 12; i++) pts.push(`${(50 + lado * abre * (i / 12) ** 1.6 - lado * 0.06).toFixed(3)}% ${(y + ((100 - y) * i) / 12).toFixed(2)}%`);
  return pts;
}

/* Cada palavra tem o seu poste no lugar da haste do T; a barra do T é desenhada (.te). */
const LINHAS = [['Cor', 'e'], ['Cer', 'o']] as const;
/** Parte da rolagem presa em que as metades saem; no resto, a frase fica parada para ser lida. */
const SAI = 0.8;
type Peca = 'cortina' | 'm1' | 'm2' | 'selo' | 'tes' | 'a' | 'b' | 'c1' | 'c2';

function Palavra({ n }: { n: 0 | 1 }) {
  return (
    <span aria-hidden="true" className={`linha linha-${n + 1}`}>
      <span className="lado esq"><span>{LINHAS[n][0]}</span></span>
      <span className="te" />
      <span className="lado dir"><span>{LINHAS[n][1]}</span></span>
    </span>
  );
}

export function Abertura() {
  const { barbeiros } = useCadastro();
  const secao = useRef<HTMLElement>(null), palco = useRef<HTMLDivElement>(null);
  const el = useRef<Partial<Record<Peca, HTMLElement | null>>>({});
  const guarda = (k: Peca) => (n: HTMLElement | null) => { el.current[k] = n; };
  const [cortina] = useState(!jaEntrou);
  const [vaga, setVaga] = useState<Vaga | null>();

  useEffect(() => { let vivo = true; primeiraVaga(barbeiros).then((v) => vivo && setVaga(v ?? null), () => vivo && setVaga(null)); return () => { vivo = false; }; }, [barbeiros]);

  useEffect(() => {
    const s = palco.current, { cortina: c, m1, m2, selo, tes, a, b } = el.current;
    if (!s || !c || !m1 || !m2 || !selo || !tes || !a || !b) return;
    const letras = [...selo.querySelectorAll<HTMLElement>('.letra > span')], linhas = [...s.querySelectorAll('.linha')].map((l) => [...l.querySelectorAll<HTMLElement>('.lado > span, .te')]);
    let id = 0, antes = 0, te = 0, ritmo = 1, pronta = false, vivo = true;

    const fecha = () => {
      jaEntrou = true;
      giro.impulso = 0;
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
      const L = s.offsetWidth, A = s.offsetHeight, T = tes.offsetWidth;

      letras.forEach((l, i) => {
        const vem = saida(trecho(te, SURGE + i * 0.025, SURGE + 0.55 + i * 0.025)), vai = trecho(te, SOME + i * 0.009, SOME + 0.26 + i * 0.009) ** 2.2;
        l.style.transform = `translate3d(0, ${(1 - vem) * 112 - vai * 112}%, 0) rotate(${(1 - vem) * 8 - vai * 6}deg)`;
      });
      selo.style.setProperty('--risca', (1 - meio(trecho(te, 0, 0.55))).toFixed(3));
      selo.style.setProperty('--vai', (trecho(te, SOME, SOME + 0.26) ** 2.2).toFixed(3));

      // um golpe: a tesoura sobe fechando, da borda de baixo até sair por cima
      const u = trecho(te, CORTA, PASSOU), sobe = mistura(u, meio(u), 0.55), y = mistura(A + LAMINA * T, -0.55 * T, sobe), angulo = mistura(17, 3, meio(sobe));
      tes.style.visibility = u > 0 && u < 1 ? 'visible' : 'hidden';
      tes.style.transform = `translate3d(${L / 2 - T / 2}px, calc(-50% + ${y - A / 2}px), 0) rotate(-90deg)`;
      a.style.transform = `rotate(${angulo}deg)`;
      b.style.transform = `rotate(${-angulo}deg)`;

      // as metades abrem atrás dela
      const frente = Math.min(A, y - LAMINA * T * mistura(0.15, 0.9, sobe * sobe)), abriu = meio(trecho(te, ABRE, ABRE + 0.72));
      const largo = ((T * mistura(0.17, 0.36, abriu)) / L) * 100 * limita((A - frente) / A), py = (frente / A) * 100;
      // acima do corte as metades sobram uma sobre a outra, para o vão não aparecer antes da tesoura
      const vai = abriu * 52, e1 = 50.6 + vai, e2 = 49.4 - vai, yc = Math.max(-90, py);
      m1.style.clipPath = `polygon(0 -90%, ${e1}% -90%, ${e1}% ${yc}%, ${rasgo(py, largo, -1).join(', ')}, 0 100%)`;
      m2.style.clipPath = `polygon(100% -90%, ${e2}% -90%, ${e2}% ${yc}%, ${rasgo(py, largo, 1).join(', ')}, 100% 100%)`;
      m1.style.transform = `translate3d(${(-vai).toFixed(2)}%, 0, 0)`;
      m2.style.transform = `translate3d(${vai.toFixed(2)}%, 0, 0)`;
      if (te > ABRE) c.style.pointerEvents = 'none';
      if (te > ABRE + 0.25) c.dataset.abriu = ''; // o cabeçalho desce

      // os postes giram forte enquanto a cortina abre e as letras saem de trás deles; os textos chegam no fim
      giro.impulso = te > CORTA && te < ABRE + 0.4 ? 2.6 : 0;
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
    return () => { vivo = false; giro.impulso = 0; cancelAnimationFrame(id); for (const g of gestos) removeEventListener(g, acelera); };
  }, []);

  // ao rolar, a metade de cima sai para a esquerda e a de baixo para a direita, com as palavras e os postes
  useEffect(() => {
    const s = secao.current, p = palco.current;
    if (!s || !p || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const metades = ([[1, -1], [2, 1]] as const).map(([n, lado]) => ({ lado, pecas: [...p.querySelectorAll<HTMLElement>(`.fundo-${n}, .grupo-${n}`)], frase: p.querySelector<HTMLElement>(`.promessa h2 span:nth-of-type(${n})`) }));
    let id = 0, antes = 0, x = -1;
    const move = (t: number) => {
      const alvo = limita(scrollY / Math.max(1, (s.offsetHeight - p.offsetHeight) * SAI));
      // segue a rolagem com um leve atraso, para a roda do mouse não andar aos saltos
      x = x < 0 ? alvo : alvo + (x - alvo) * Math.exp(-(antes ? Math.min(t - antes, 50) : 16) / 80);
      if (Math.abs(x - alvo) < 0.0004) x = alvo;
      antes = t;
      const vai = mistura(x, meio(x), 0.5);
      relogio.falta = 1 - vai;
      for (const { lado, pecas, frase } of metades) {
        for (const n of pecas) { n.style.transform = vai ? `translate3d(${(lado * vai * 100).toFixed(3)}%, 0, 0)` : ''; n.style.visibility = vai >= 1 ? 'hidden' : ''; }
        if (frase) frase.style.transform = `translate3d(${(-lado * (1 - vai) * 12).toFixed(3)}vw, 0, 0)`;
      }
      id = x === alvo ? 0 : requestAnimationFrame(move);
      if (!id) antes = 0;
    };
    const pede = () => { id ||= requestAnimationFrame(move); };
    pede();
    addEventListener('scroll', pede, { passive: true });
    addEventListener('resize', pede);
    return () => { relogio.falta = 0; cancelAnimationFrame(id); removeEventListener('scroll', pede); removeEventListener('resize', pede); };
  }, []);

  return (
    <section ref={secao} id="inicio" className="abertura">
      <h1 className="sr-only">CorteCerto, barbearia com hora marcada</h1>
      <div ref={palco} className="palco">
        <div className="vista escuro">
          <div className="fundo-1" />
          <div className="fundo-2" />
          <div className="grupo grupo-1">
            <Palavra n={0} />
            <Poste sentido={-1} className="poste-1" />
            <div ref={guarda('c1')} className="canto-1">
              <p className="text-lead font-medium">Barbearia com hora marcada. <span className="so-largo">Veja a agenda de cada barbeiro e reserve</span><span className="so-estreito">Reserve</span> a sua cadeira em menos de um minuto.</p>
            </div>
          </div>
          <div className="grupo grupo-2">
            <Palavra n={1} />
            <Poste sentido={1} className="poste-2" />
            <div ref={guarda('c2')} className="canto-2">
              <p className="text-cinza2">Próxima vaga</p>
              <p className="mt-0.5 min-h-[1.3em] text-lead font-semibold first-letter:uppercase">{vaga ? <Link href={linkVaga(vaga)} className="underline decoration-azul decoration-2 underline-offset-6 hover:text-azul">{falaVaga(vaga)}</Link> : vaga === null ? 'agenda cheia por agora' : ''}</p>
              <Link href="/agendar" className="botao botao-1 mt-5 max-md:w-full">Agendar horário</Link>
            </div>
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
        </div>
        <div className="promessa sobre-azul">
          <Relogio />
          <div className="promessa-texto">
            <h2><span>Hora marcada</span> <span>é hora cumprida</span></h2>
            <p className="text-lead">Quem escolhe o barbeiro e o minuto é você. O horário fica no seu nome e a cadeira espera pronta.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
