import type { Metadata } from 'next';
import { AcceptInvitation } from '@/components/administracion/invitacion';
import '../(paneles)/paneles.css';
import '../(paneles)/administracion.css';

export const metadata: Metadata = {
  title: 'Invitación | StarboardSilver',
  referrer: 'no-referrer',
  robots: { index: false },
};

export default function Page() {
  return <AcceptInvitation />;
}
