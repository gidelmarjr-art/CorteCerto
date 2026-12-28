import type { Metadata } from 'next';
import { TelaServicos } from '@/components/painel/TelaServicos';

export const metadata: Metadata = { title: 'Serviços' };

export default function Pagina() { return <TelaServicos />; }
