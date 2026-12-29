import type { Metadata } from 'next';
import { FloorPanel } from '@/components/paneles/salon';

export const metadata: Metadata = { title: 'Salón | StarboardSilver' };

export default function Page() {
  return <FloorPanel />;
}
