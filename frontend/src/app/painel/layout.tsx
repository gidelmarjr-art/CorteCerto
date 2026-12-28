import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { Porta } from '@/components/painel/Porta';

export const metadata: Metadata = { title: { default: 'Painel', template: '%s | Painel CorteCerto' }, robots: { index: false, follow: false } };

export default function LayoutPainel({ children }: { children: ReactNode }) { return <Suspense><Porta>{children}</Porta></Suspense>; }
