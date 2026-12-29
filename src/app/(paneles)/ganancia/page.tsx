import type { Metadata } from 'next';
import { ProfitPanel } from '@/components/paneles/ganancia';

export const metadata: Metadata = { title: 'Ganancia | StarboardSilver' };

export default function Page() {
  return <ProfitPanel />;
}
