import type { Metadata } from 'next';
import { VenuesAdmin } from '@/components/administracion/locales';
import { loadAdministration } from '@/lib/load-administration';

export const metadata: Metadata = { title: 'Locales | StarboardSilver' };

export default async function Page() {
  return <VenuesAdmin state={await loadAdministration()} />;
}
