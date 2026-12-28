import type { Metadata } from 'next';
import { Painel } from '@/components/painel/Painel';

// Ainda sem login: a proteção desta rota entra junto com o backend.
export const metadata: Metadata = { title: 'Painel', robots: { index: false, follow: false } };

export default function PaginaPainel() { return <Painel />; }
