'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Opcoes } from '@/components/agendar/Opcoes';
import { Carrossel } from '@/components/produtos/Carrossel';
import { FotoProduto } from '@/components/produtos/FotoProduto';
import { Separar } from '@/components/produtos/Separar';
import { useCadastro } from '@/components/ui/Cadastro';
import { fios } from '@/lib/dados';
import type { Fio } from '@/lib/tipos';
import { reais } from '@/lib/tempo';
import { juntar } from '@/lib/texto';

const SAIDA = [0.23, 1, 0.32, 1] as const;

/** A pessoa escolhe a mecha parecida com a dela e a vitrine mostra só o que serve. */
export function Vitrine() {
  const { barbeiros, produtos } = useCadastro();
  const [fio, setFio] = useState<Fio | 'todos'>('todos');
  const [uso, setUso] = useState(false);
  // um tipo de fio sem nenhum produto não vira botão
  const comProduto = fios.filter((f) => produtos.some((p) => p.fios.includes(f.id)));
  const lista = produtos.filter((p) => fio === 'todos' || p.fios.includes(fio)), escolhido = fios.find((f) => f.id === fio), titulo = escolhido ? `${lista.length} ${lista.length === 1 ? 'produto' : 'produtos'} para ${escolhido.para}` : 'A linha completa';
  return (
    <>
      <section aria-labelledby="t-fio" className="px-margem pt-[clamp(56px,7vw,112px)]">
        <h2 id="t-fio">Qual é o seu fio?</h2>
        <Opcoes<Fio | 'todos'> rotulo="Tipo de fio" valor={fio} aoEscolher={setFio} itens={[{ id: 'todos' }, ...comProduto]} className="fios" classeItem="escolha fio group"
          desenha={(id) => {
            const f = fios.find((x) => x.id === id);
            return f
              ? <><img src={`/img/fio-${f.id}.webp`} alt="" className={`fio-mecha fio-${f.id}`} /><span>{f.nome}</span></>
              : <><span className="font-titulo text-[clamp(3.5rem,7.6vw,8rem)] leading-[0.8] font-bold tracking-[-0.05em]" aria-hidden="true">{produtos.length}</span><span>Todos</span></>;
          }} />
      </section>
      {/* celular: um por vez. Trocar o fio recomeça do primeiro */}
      <section aria-label="Produtos" className="mt-7 overflow-clip md:hidden">
        <Carrossel key={fio} titulo={<h2 className="carrossel-titulo">{titulo}</h2>} itens={lista.map((produto) => ({ produto, frase: `${produto.frase} ${produto.medida}.` }))}
          extra={(p) => <><button type="button" aria-expanded={uso} onClick={() => setUso(!uso)} className="elo-simples">Como usar</button>{uso && <p className="max-w-[21rem] text-center text-balance">{p.uso}</p>}</>} />
      </section>
      <section aria-labelledby="t-lista" className="max-md:hidden px-margem pt-[clamp(48px,5vw,80px)] pb-secao">
        <h2 id="t-lista" aria-live="polite" className="text-h3">{titulo}</h2>
        <ul className="mt-6 grid grid-cols-3 gap-x-4 gap-y-14 xl:grid-cols-4">
          <AnimatePresence mode="popLayout" initial={false}>
            {lista.map((p) => {
              const deQuem = juntar(barbeiros.filter((b) => b.favorito.produto === p.id).map((b) => b.nome));
              return (
                <motion.li key={p.id} layout="position" id={p.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.35, ease: SAIDA }} className="produto group flex min-w-0 flex-col">
                  <div className="aspect-4/5 overflow-clip rounded-painel bg-gelo2"><FotoProduto produto={p} alt={p.imagem} className="produto-foto" /></div>
                  <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="text-[clamp(1.25rem,1.7vw,1.75rem)] leading-[1.05]">{p.nome}</h3>
                    <p className="font-semibold tabular-nums">{reais(p.preco)}</p>
                  </div>
                  <p className="mt-2 font-medium text-pretty">{p.frase}</p>
                  <p className="mt-2 text-pretty text-cinza">{p.uso}</p>
                  <p className="mt-2 mb-4 text-cinza">{p.medida}{deQuem && `. Favorito de ${deQuem}`}</p>
                  <div className="mt-auto"><Separar produto={p} /></div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </section>
    </>
  );
}
