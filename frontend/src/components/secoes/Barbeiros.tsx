'use client';
import Link from 'next/link';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Entra } from '@/components/ui/Movimento';
import { useCadastro } from '@/components/ui/Cadastro';
import { linkVaga, primeiraVaga, quandoVaga, type Vaga } from '@/lib/proximo';
import { enderecoFoto } from '@/lib/fotos';
import { naSemana } from '@/lib/tempo';
import { queCabe } from '@/lib/texto';

/* Fundo de cada painel, em xadrez. O busto branco fica no azul e o azul, nos claros. */
const FUNDO = ['sobre-azul bg-azul', 'bg-gelo2', 'bg-white', 'sobre-azul bg-azul'] as const;
const POR_EXTENSO = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];

/** O cartaz de cortes da parede: um busto por barbeiro, com o corte que é a marca de cada um. */
export function Barbeiros() {
  const { barbeiros } = useCadastro();
  const [vagas, setVagas] = useState<Record<string, Vaga | undefined>>();
  useEffect(() => {
    let vivo = true;
    Promise.all(barbeiros.map(async (b) => [b.id, await primeiraVaga(barbeiros, b.id)] as const)).then((v) => { if (vivo) setVagas(Object.fromEntries(v)); }).catch(() => {});
    return () => { vivo = false; };
  }, [barbeiros]);
  const n = barbeiros.length;
  return (
    <section id="barbeiros" className="scroll-mt-14">
      <Entra className="grid items-end justify-between gap-x-[clamp(32px,5vw,64px)] gap-y-6 px-margem md:grid-cols-[max-content_minmax(0,24rem)]">
        <h2>Cada corte tem <br />o seu barbeiro</h2>
        <p className="text-lead">{n > 1 ? `São ${POR_EXTENSO[n] ?? n} cadeiras, cada uma com a sua especialidade. Ache o corte mais perto do seu e vá direto para a agenda de quem faz.` : 'Conheça a especialidade da casa e vá direto para a agenda.'}</p>
      </Entra>
      <ul className="mt-[clamp(40px,5vw,80px)] grid grid-cols-[minmax(0,1fr)] md:grid-cols-[repeat(2,minmax(0,1fr))]">
        {barbeiros.map((b, i) => {
          // em número ímpar, o último painel ocupa a linha inteira e não repete a cor de quem está em cima
          const vaga = vagas?.[b.id], direita = i % 2 === 1, largo = !direita && i === n - 1, fundo = largo && i % 4 === 0 ? 'bg-gelo2' : FUNDO[i % 4];
          const entra = { initial: { opacity: 0, transform: `translateX(${direita ? 9 : -9}%)` }, whileInView: { opacity: 1, transform: 'translateX(0%)' }, viewport: { once: true, margin: '0px 0px -12% 0px' }, transition: { duration: 0.9, ease: [0.23, 1, 0.32, 1] } } as const;
          return (
            <li key={b.id} className={`barbeiro ${direita ? 'barbeiro-dir' : ''} ${largo ? 'barbeiro-largo' : ''} ${b.foto ? '' : 'barbeiro-sem'} ${fundo}`}>
              {b.foto && (b.recorte
                ? <motion.img src={enderecoFoto(b.foto)} alt={b.corte.imagem} width={1000} height={933} loading="lazy" className="barbeiro-busto" {...entra} />
                : <div className="barbeiro-foto"><motion.img src={enderecoFoto(b.foto)} alt={b.corte.imagem} loading="lazy" className="size-full object-cover" initial={{ transform: 'scale(1.08)' }} whileInView={{ transform: 'scale(1)' }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 1.2, ease: [0.23, 1, 0.32, 1] }} /></div>)}
              <Entra atraso={0.1} className="barbeiro-texto @container">
                <h3 className="leading-[0.9]" style={queCabe(b.nome, 'clamp(3.25rem, 6.2vw, 6.5rem)')}>{b.nome}</h3>
                <p className="mt-3 text-lead font-semibold">{b.especialidade}</p>
                <p className="mt-[clamp(18px,2vw,32px)] font-semibold text-balance">{b.corte.nome}</p>
                <p className="mt-1.5 text-pretty">{b.corte.detalhe}</p>
                <p className="mt-[clamp(18px,2vw,32px)]">{b.folga !== null && <>Folga {naSemana(b.folga)}.<br /></>}Próxima vaga: {vaga ? <Link href={linkVaga(vaga)} className="font-semibold whitespace-nowrap underline decoration-2 underline-offset-4">{quandoVaga(vaga)}</Link> : vagas ? 'agenda cheia' : ''}</p>
                <Link href={`/agendar?barbeiro=${b.id}&servico=${b.corte.servico}`} className="botao botao-1 mt-5 px-5 lg:px-7">Agendar com {b.nome}</Link>
              </Entra>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
