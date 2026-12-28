import { Rodape } from '@/components/layout/Rodape';
import { Topo } from '@/components/layout/Topo';
import { Abertura } from '@/components/secoes/Abertura';
import { Agenda } from '@/components/secoes/Agenda';
import { Barbeiros } from '@/components/secoes/Barbeiros';
import { Casa } from '@/components/secoes/Casa';
import { Convite } from '@/components/secoes/Convite';
import { Duvidas } from '@/components/secoes/Duvidas';
import { Favoritos } from '@/components/secoes/Favoritos';
import { Onde } from '@/components/secoes/Onde';
import { Servicos } from '@/components/secoes/Servicos';

export default function Inicio() {
  return (
    <>
      <Topo />
      <main id="conteudo">
        <Abertura />
        <Servicos />
        <Agenda />
        <Barbeiros />
        <Favoritos />
        <Casa />
        <Onde />
        <Duvidas />
        <Convite />
      </main>
      <Rodape />
    </>
  );
}
