import type { Metadata } from 'next';
import { OverviewPanel } from '@/components/paneles/resumen';

export const metadata: Metadata = { title: 'Resumen | StarboardSilver' };

export default function Page() {
  return <OverviewPanel />;
}
