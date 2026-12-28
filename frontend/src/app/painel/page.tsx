import type { Metadata } from 'next';
import { Porta } from '@/components/painel/Porta';

export const metadata: Metadata = { title: 'Painel', robots: { index: false, follow: false } };

export default function PaginaPainel() { return <Porta />; }
