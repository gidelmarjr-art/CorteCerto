'use client';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Entra } from '@/components/ui/Movimento';
import { Separar } from '@/components/produtos/Separar';
import { Carrossel } from '@/components/produtos/Carrossel';
import { useCadastro } from '@/components/ui/Cadastro';
import { reais } from '@/lib/tempo';

/** Uma foto só com os quatro favoritos; cada coluna de texto fica embaixo do seu produto. No celular é um carrossel, um por vez. */
export function Favoritos() {
  const { barbeiros, produtos } = useCadastro();
  const favoritos = barbeiros.flatMap((b) => { const produto = produtos.find((p) => p.id === b.favorito.produto); return produto ? [{ b, produto }] : []; });
  return (
    <section id="favoritos" className="overflow-clip md:pt-secao md:pb-[clamp(56px,6vw,96px)]">
      <Carrossel titulo={<h2 className="carrossel-titulo">O favorito de <br />cada barbeiro</h2>} itens={favoritos.map(({ b, produto }) => ({ produto, frase: `Favorito de ${b.nome}. ${produto.frase}` }))} extra={() => <Link href="/produtos" className="elo-simples">Ver todos os produtos</Link>} />
      <Entra className="max-md:hidden grid items-end justify-between gap-x-[clamp(32px,5vw,64px)] gap-y-6 px-margem md:grid-cols-[max-content_minmax(0,24rem)]">
        <h2>O favorito de <br />cada barbeiro</h2>
        <div>
          <p className="text-lead">O que fica ao alcance da mão em cada cadeira. Separe o seu aqui, retire e pague na barbearia.</p>
          <Link href="/produtos" className="botao botao-2 mt-5">Ver todos os produtos</Link>
        </div>
      </Entra>
      <div className="mt-[clamp(40px,5vw,80px)] max-md:hidden">
          <div className="overflow-clip bg-azul">
            <motion.img src="/img/favoritos.webp" alt="Pó modelador, spray de sal, balm de barba e creme para cachos CorteCerto lado a lado, com uma mecha ondulada e uma cacheada" width={1680} height={709} loading="lazy" className="block h-auto w-full"
              initial={{ transform: 'scale(1.07)' }} whileInView={{ transform: 'scale(1)' }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 1.4, ease: [0.23, 1, 0.32, 1] }} />
          </div>
          <ul className="grid grid-cols-4">
            {favoritos.map(({ b, produto: p }, i) => (
                <li key={b.id} className="flex flex-col pt-6 pr-[clamp(12px,1.6vw,28px)] pl-margem">
                  <Entra atraso={i * 0.07} className="flex flex-1 flex-col items-start">
                    <h3 className="text-[clamp(1.5rem,2.1vw,2.125rem)] leading-[1.02]">{p.nome}</h3>
                    <p className="mt-2 font-semibold">Favorito de {b.nome}</p>
                    <p className="mt-2 mb-5 text-pretty">{b.favorito.motivo}</p>
                    <p className="mt-auto mb-3 font-semibold tabular-nums">{reais(p.preco)}, {p.medida}</p>
                    <Separar produto={p} />
                  </Entra>
                </li>
            ))}
          </ul>
      </div>
    </section>
  );
}
