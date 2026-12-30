import { cookies } from 'next/headers';
import { Suspense } from 'react';
import { LoginForm } from '@/components/login-form';
import {
  LoadingPanel,
  PanelShell,
  type PanelState,
} from '@/components/panel-shell';
import { apiUrl } from '@/lib/api-url';
import type { DashboardOverview } from '@/lib/dashboard';
import { loadAdministration } from '@/lib/load-administration';
import { SESSION_COOKIE } from '@/lib/session';
import './paneles.css';
import './administracion.css';

export const dynamic = 'force-dynamic';

export default function PanelsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense fallback={<LoadingPanel />}>
      <Session>{children}</Session>
    </Suspense>
  );
}

/** Pide los datos una sola vez: el layout no se vuelve a ejecutar al cambiar de panel. */
async function Session({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return <LoginForm />;
  const state = await loadState(token);
  // No se puede borrar la cookie al renderizar: se muestra la entrada y el nuevo acceso la sustituye.
  if (state === 'sesion-caducada')
    return <LoginForm notice="Tu sesión ya no es válida. Vuelve a entrar." />;
  return <PanelShell state={state}>{children}</PanelShell>;
}

async function loadState(
  token: string,
): Promise<PanelState | 'sesion-caducada'> {
  try {
    const response = await fetch(apiUrl('/demo-dashboard/overview'), {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (response.status === 401) return 'sesion-caducada';
    // La API responde 403 cuando la cuenta no tiene locales asignados.
    // Quien administra una organización sin paneles todavía puede prepararla.
    if (response.status === 403) {
      const administration = await loadAdministration();
      return {
        kind: 'sin-acceso',
        canAdminister: typeof administration === 'object',
        canDeleteClients:
          typeof administration === 'object' && administration.canDeleteClients,
      };
    }
    if (!response.ok)
      return {
        kind: 'error',
        message: `La API respondió con estado ${response.status}.`,
      };
    const overview = (await response.json()) as DashboardOverview;
    return overview.venues.length
      ? { kind: 'listo', overview, loadedAt: Date.now() }
      : {
          kind: 'sin-acceso',
          canAdminister: overview.canAdminister,
          canDeleteClients: overview.canDeleteClients,
          withoutSales: overview.withoutSales,
        };
  } catch {
    return {
      kind: 'error',
      message:
        'No se pudo conectar con la API. Comprueba que el servicio esté disponible.',
    };
  }
}
