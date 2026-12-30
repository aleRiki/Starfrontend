import type { Metadata } from 'next';
import { ClientsAdmin } from '@/components/administracion/clientes';
import { loadClients } from '@/lib/load-administration';

export const metadata: Metadata = { title: 'Clientes | StarboardSilver' };

export default async function Page() {
  return <ClientsAdmin state={await loadClients()} />;
}
