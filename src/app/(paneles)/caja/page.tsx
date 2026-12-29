import type { Metadata } from 'next';
import { CashPanel } from '@/components/paneles/caja';

export const metadata: Metadata = { title: 'Caja y gastos | StarboardSilver' };

export default function Page() {
  return <CashPanel />;
}
