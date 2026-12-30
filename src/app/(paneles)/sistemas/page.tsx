import type { Metadata } from 'next';
import { SystemsAdmin } from '@/components/administracion/sistemas';
import { loadSystems } from '@/lib/load-administration';

export const metadata: Metadata = {
  title: 'Personas y sistemas | StarboardSilver',
};

export default async function Page() {
  return <SystemsAdmin state={await loadSystems()} />;
}
