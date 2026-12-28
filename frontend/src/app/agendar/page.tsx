import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Agendar } from '@/components/agendar/Agendar';
import { Marca } from '@/components/ui/Marca';

export const metadata: Metadata = { title: 'Agendar horário', description: 'Escolha o serviço, o barbeiro e o horário. A reserva sai na hora.' };

export default function PaginaAgendar() {
  return (
    <>
      <header className="escuro bg-tinta text-white">
        <div className="flex h-18 items-center justify-between px-margem">
          <Link href="/" aria-label="CorteCerto, início" className="flex items-center gap-2.5 rounded-full">
            <Marca className="size-7 text-azul" />
            <span className="font-titulo text-[1.375rem] font-bold tracking-[-0.03em]">CorteCerto</span>
          </Link>
          <Link href="/#servicos" className="font-medium transition-colors duration-150 hover:text-azul">Voltar ao site</Link>
        </div>
      </header>
      <main id="conteudo"><Suspense fallback={<div className="min-h-svh" />}><Agendar /></Suspense></main>
    </>
  );
}
