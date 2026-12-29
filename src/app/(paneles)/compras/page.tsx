import type { Metadata } from 'next';
import { PurchasesPanel } from '@/components/paneles/compras';

export const metadata: Metadata = { title: 'Compras | StarboardSilver' };

export default function Page() {
  return <PurchasesPanel />;
}
