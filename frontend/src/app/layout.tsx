import type { Metadata, Viewport } from 'next';
import { Stack_Sans_Notch, Stack_Sans_Text } from 'next/font/google';
import type { ReactNode } from 'react';
import { ComCadastro } from '@/components/ui/Cadastro';
import { Movimento } from '@/components/ui/Movimento';
import { carregarCadastro } from '@/lib/cadastro';
import './globals.css';

const titulo = Stack_Sans_Notch({ subsets: ['latin'], variable: '--fonte-titulo', adjustFontFallback: false });
const corpo = Stack_Sans_Text({ subsets: ['latin'], variable: '--fonte-corpo', adjustFontFallback: false });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'CorteCerto | Barbearia com hora marcada', template: '%s | CorteCerto' },
  description: 'Veja a agenda de cada barbeiro, escolha o serviço e reserve o seu horário em menos de um minuto.',
  openGraph: { type: 'website', locale: 'pt_BR', siteName: 'CorteCerto', images: [{ url: '/img/compartilhar.jpg', width: 1200, height: 630 }] },
};
export const viewport: Viewport = { themeColor: '#0b0f12' };

export default async function Layout({ children }: { children: ReactNode }) {
  const cadastro = await carregarCadastro();
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${corpo.variable}`} data-scroll-behavior="smooth">
      <body>
        <a href="#conteudo" className="fixed top-3 left-3 z-60 -translate-y-24 rounded-full bg-azul px-5 py-3 font-semibold text-tinta focus:translate-y-0">Pular para o conteúdo</a>
        <ComCadastro cadastro={cadastro}><Movimento>{children}</Movimento></ComCadastro>
      </body>
    </html>
  );
}
