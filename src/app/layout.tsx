import type { Metadata } from 'next';
import { StoreProvider } from '@/store/provider';
import './globals.css';

export const metadata: Metadata = {
  title: 'StarboardSilver',
  description: 'Ventas, compras, ganancia y caja de tus locales, día por día',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
