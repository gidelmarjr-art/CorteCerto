import type { Metadata } from 'next';
import { TelaBarbeiros } from '@/components/painel/TelaBarbeiros';

export const metadata: Metadata = { title: 'Barbeiros' };

export default function Pagina() { return <TelaBarbeiros />; }
