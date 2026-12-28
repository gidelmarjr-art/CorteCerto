'use client';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Entra } from '@/components/ui/Movimento';
import { FotoProduto } from '@/components/produtos/FotoProduto';
import { Separar } from '@/components/produtos/Separar';
import { Carrossel } from '@/components/produtos/Carrossel';
import { useCadastro } from '@/components/ui/Cadastro';
import { enderecoFoto } from '@/lib/fotos';
import { reais } from '@/lib/tempo';
import { juntar } from '@/lib/texto';
import type { Barbeiro, Produto } from '@/lib/tipos';

/** A foto de conjunto só vale para estes quatro, nesta ordem. Trocou um favorito, cada produto passa a ter a sua. */
const DA_FOTO = ['po-modelador', 'spray-de-sal', 'balm-de-barba', 'creme-para-cachos'].map((id) => `${id} /img/${id}.webp`).join();
const COR = { azul: 'bg-azul', claro: 'bg-gelo2', escuro: 'bg-tinta' } as const;

/** Cada coluna de texto fica embaixo do seu produto. No celular é um carrossel, um por vez. */
export function Favoritos() {
  const { barbeiros, produtos } = useCadastro(), favoritos: { produto: Produto; de: Barbeiro[] }[] = [];
  // duas pessoas podem ter o mesmo favorito: ele aparece uma vez, com os dois nomes
  for (const b of barbeiros) {
    const produto = produtos.find((p) => p.id === b.favorito.produto), ja = favoritos.find((f) => f.produto === produto);
    if (ja) ja.de.push(b); else if (produto) favoritos.push({ produto, de: [b] });
  }
  if (!favoritos.length) return null;
  const nomes = (de: Barbeiro[]) => juntar(de.map((b) => b.nome)), conjunto = favoritos.map(({ produto: p }) => `${p.id} ${p.foto}`).join() === DA_FOTO, colunas = favoritos.length > 4 ? Math.min(4, Math.ceil(favoritos.length / 2)) : favoritos.length;
  return (
    <section id="favoritos" className="overflow-clip md:pt-secao md:pb-[clamp(56px,6vw,96px)]">
      <Carrossel titulo={<h2 className="carrossel-titulo">O favorito de <br />cada barbeiro</h2>} itens={favoritos.map(({ de, produto }) => ({ produto, frase: `Favorito de ${nomes(de)}. ${produto.frase}` }))} extra={() => <Link href="/produtos" className="elo-simples">Ver todos os produtos</Link>} />
      <Entra className="max-md:hidden grid items-end justify-between gap-x-[clamp(32px,5vw,64px)] gap-y-6 px-margem md:grid-cols-[max-content_minmax(0,24rem)]">
        <h2>O favorito de <br />cada barbeiro</h2>
        <div>
          <p className="text-lead">O que fica ao alcance da mão em cada cadeira. Separe o seu aqui, retire e pague na barbearia.</p>
          <Link href="/produtos" className="botao botao-2 mt-5">Ver todos os produtos</Link>
        </div>
      </Entra>
      <div className="mt-[clamp(40px,5vw,80px)] max-md:hidden">
        {conjunto && (
          <div className="overflow-clip bg-azul">
            <motion.img src="/img/favoritos.webp" alt="Pó modelador, spray de sal, balm de barba e creme para cachos CorteCerto lado a lado, com uma mecha ondulada e uma cacheada" width={1680} height={709} loading="lazy" className="block h-auto w-full"
              initial={{ transform: 'scale(1.07)' }} whileInView={{ transform: 'scale(1)' }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 1.4, ease: [0.23, 1, 0.32, 1] }} />
          </div>
        )}
        <ul className="grid gap-y-14" style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}>
          {favoritos.map(({ de, produto: p }, i) => (
            <li key={p.id} className="flex flex-col">
              {!conjunto && (
                <div className={`h-[clamp(280px,33vw,540px)] overflow-clip ${COR[p.fundo]}`}>
                  {p.solo ? <img src={enderecoFoto(p.solo)} alt={p.imagem} loading="lazy" className="size-full object-contain p-[clamp(20px,3vw,48px)]" /> : <FotoProduto produto={p} alt={p.imagem} />}
                </div>
              )}
              <div className="flex flex-1 flex-col pt-6 pr-[clamp(12px,1.6vw,28px)] pl-margem">
                <Entra atraso={(i % 4) * 0.07} className="flex flex-1 flex-col items-start">
                  <h3 className="text-[clamp(1.5rem,2.1vw,2.125rem)] leading-[1.02]">{p.nome}</h3>
                  <p className="mt-2 font-semibold">Favorito de {nomes(de)}</p>
                  <p className="mt-2 mb-5 max-w-[26rem] text-pretty">{de[0]?.favorito.motivo}</p>
                  <p className="mt-auto mb-3 font-semibold tabular-nums">{reais(p.preco)}, {p.medida}</p>
                  <Separar produto={p} />
                </Entra>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
