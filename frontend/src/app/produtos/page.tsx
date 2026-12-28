import type { Metadata } from 'next';
import { Rodape } from '@/components/layout/Rodape';
import { Topo } from '@/components/layout/Topo';
import { Sacola } from '@/components/produtos/Sacola';
import { Vitrine } from '@/components/produtos/Vitrine';
import { Convite } from '@/components/secoes/Convite';

export const metadata: Metadata = { title: 'Produtos', description: 'A linha CorteCerto para cabelo e barba. Escolha pelo seu tipo de fio, separe no site e retire na barbearia.' };

export default function PaginaProdutos() {
  return (
    <>
      <Topo claro />
      <main id="conteudo">
        <section id="produtos" className="linha-toda">
          <div className="linha-texto grid items-end justify-between gap-x-[clamp(32px,5vw,64px)] gap-y-5 px-margem md:grid-cols-[max-content_minmax(0,24rem)]">
            <h1 className="text-h2">O corte continua <br />em casa</h1>
            <p className="text-lead">Os produtos de cabelo e barba que usamos na cadeira. Separe aqui, retire e pague na barbearia.</p>
          </div>
          <img src="/img/linha.webp" alt="A linha CorteCerto: duas pomadas, shampoo, pó modelador, spray de sal, óleo e balm de barba e creme para cachos" width={1680} height={945} fetchPriority="high" className="linha-foto" />
        </section>
        <Vitrine />
        <Convite />
      </main>
      <Rodape />
      <Sacola />
    </>
  );
}
