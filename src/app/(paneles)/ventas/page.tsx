import type { Metadata } from 'next';
import { SalesPanel } from '@/components/paneles/ventas';

export const metadata: Metadata = { title: 'Ventas | StarboardSilver' };

export default function Page() {
  return <SalesPanel />;
}
