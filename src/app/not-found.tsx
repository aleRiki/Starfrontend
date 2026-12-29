import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Página no encontrada | StarboardSilver',
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-start justify-center gap-4 bg-[#22586b] p-6 text-white sm:p-12">
      <h1 className="text-3xl font-semibold">Esta página no existe</h1>
      <p>
        Puede que la dirección esté mal escrita o que el panel haya cambiado de
        sitio.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-white px-4 font-semibold text-[#22586b]"
      >
        Ir a Resumen
      </Link>
    </main>
  );
}
