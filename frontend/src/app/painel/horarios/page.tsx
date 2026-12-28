import type { Metadata } from 'next';
import { TelaHorarios } from '@/components/painel/TelaHorarios';

export const metadata: Metadata = { title: 'Horários' };

export default function Pagina() { return <TelaHorarios />; }
