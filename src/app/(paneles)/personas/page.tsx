import type { Metadata } from 'next';
import { PeopleAdmin } from '@/components/administracion/personas';
import { loadAdministration } from '@/lib/load-administration';

export const metadata: Metadata = { title: 'Personas | StarboardSilver' };

export default async function Page() {
  return <PeopleAdmin state={await loadAdministration()} />;
}
