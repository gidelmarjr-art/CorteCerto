import type { Metadata } from 'next';
import { TelaProdutos } from '@/components/painel/TelaProdutos';

export const metadata: Metadata = { title: 'Produtos' };

export default function Pagina() { return <TelaProdutos />; }
