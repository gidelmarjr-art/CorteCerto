import { Rodape } from '@/components/layout/Rodape';
import { Topo } from '@/components/layout/Topo';
import { Abertura } from '@/components/secoes/Abertura';
import { Agenda } from '@/components/secoes/Agenda';
import { Casa } from '@/components/secoes/Casa';
import { Convite } from '@/components/secoes/Convite';
import { Duvidas } from '@/components/secoes/Duvidas';
import { Onde } from '@/components/secoes/Onde';
import { Promessa } from '@/components/secoes/Promessa';
import { Servicos } from '@/components/secoes/Servicos';

export default function Inicio() {
  return (
    <>
      <Topo />
      <main id="conteudo">
        <Abertura />
        <Promessa />
        <Servicos />
        <Agenda />
        <Casa />
        <Onde />
        <Duvidas />
        <Convite />
      </main>
      <Rodape />
    </>
  );
}
