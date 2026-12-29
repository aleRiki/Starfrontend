'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  ViewTransition,
} from 'react';
import {
  VENUE_TYPES,
  type DashboardOverview,
  type DashboardVenue,
} from '@/lib/dashboard';
import { dailySeries, periodName, selectVenues, totalsOf } from '@/lib/metrics';
import { PANELS, viewsFor, type PanelId, type ViewId } from '@/lib/panels';
import { useLogoutMutation } from '@/store/web-api';
import { ButtonGroup } from './controls';
import { LogoIcon } from './icons';
import { Landscape } from './landscape';

export type PanelState =
  | { kind: 'listo'; overview: DashboardOverview; loadedAt: number }
  | { kind: 'sin-acceso' }
  | { kind: 'error'; message: string };

interface PanelData {
  allVenues: DashboardVenue[];
  venues: DashboardVenue[];
  days: ReturnType<typeof dailySeries>;
  totals: ReturnType<typeof totalsOf>;
  period: DashboardOverview['period'];
  month: string;
  slug: string | null;
  /** Paneles que se muestran: los de la cuenta, o los de la vista elegida. */
  panels: ReadonlyArray<(typeof PANELS)[number]>;
  /** Vistas de rol que esta cuenta puede probar; vacío si solo tiene la suya. */
  views: ReturnType<typeof viewsFor>;
  view: ViewId;
  canEditGoals: boolean;
  /** Cuándo pidió la web estos datos. */
  loadedAt: number;
}

const PanelContext = createContext<PanelData | null>(null);

export function usePanel(): PanelData {
  const data = useContext(PanelContext);
  if (!data) throw new Error('usePanel necesita un PanelShell con datos.');
  return data;
}

export const shortName = (venue: DashboardVenue) =>
  venue.name.replace(/^APIWord /, '');

/** Conserva el local y la vista elegidos al pasar de un panel a otro. */
export function usePanelHref() {
  const current = useSearchParams();
  return (href: string, changes: { local?: string; vista?: string } = {}) => {
    const next = new URLSearchParams();
    for (const key of ['local', 'vista'] as const) {
      const value = changes[key] ?? current.get(key);
      if (value) next.set(key, value);
    }
    return next.size ? `${href}?${next}` : href;
  };
}

const REFRESH_SECONDS = 60;

/** Vuelve a pedir los datos cada minuto mientras la página está a la vista. */
function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, REFRESH_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

export function PanelShell({
  state,
  children,
}: {
  state: PanelState;
  children: React.ReactNode;
}) {
  if (state.kind === 'listo')
    return (
      <ReadyShell overview={state.overview} loadedAt={state.loadedAt}>
        {children}
      </ReadyShell>
    );
  return (
    <Frame>
      {state.kind === 'error' && <AutoRefresh />}
      <section
        className="portada estado"
        data-p="resumen"
        role={state.kind === 'error' ? 'alert' : undefined}
      >
        <div>
          {state.kind === 'error' ? (
            <>
              <h1>No se pudieron cargar las métricas</h1>
              <p className="frase">{state.message}</p>
              <button
                type="button"
                className="accion"
                onClick={() => window.location.reload()}
              >
                Volver a cargar
              </button>{' '}
              <LogoutButton />
            </>
          ) : (
            <>
              <h1>No hay locales disponibles</h1>
              <p className="frase">
                Tu cuenta todavía no tiene locales asignados. Pide al
                administrador que revise tu acceso.
              </p>
              <LogoutButton />
            </>
          )}
        </div>
        <Landscape panel="resumen" />
      </section>
    </Frame>
  );
}

function ReadyShell({
  overview,
  loadedAt,
  children,
}: {
  overview: DashboardOverview;
  loadedAt: number;
  children: React.ReactNode;
}) {
  const search = useSearchParams();
  const requested = search.get('local');
  const requestedView = search.get('vista');
  const pathname = usePathname();
  const data = useMemo<PanelData>(() => {
    const venues = selectVenues(overview.venues, requested);
    const views = viewsFor(overview.panels);
    const view = views.find(({ id }) => id === requestedView) ?? views[0];
    const visible: readonly PanelId[] = view?.panels ?? overview.panels;
    return {
      allVenues: overview.venues,
      venues,
      days: dailySeries(venues, overview.period),
      totals: totalsOf(venues),
      period: overview.period,
      month: periodName(overview.period),
      slug: overview.venues.some((venue) => venue.slug === requested)
        ? requested
        : null,
      panels: PANELS.filter(({ id }) => visible.includes(id)),
      views,
      view: view?.id ?? 'ceo',
      canEditGoals: Boolean(overview.canEditGoals) && view?.id === 'ceo',
      loadedAt,
    };
  }, [overview, loadedAt, requested, requestedView]);
  const outside =
    PANELS.some(({ href }) => href === pathname) &&
    !data.panels.some(({ href }) => href === pathname);
  return (
    <PanelContext value={data}>
      <AutoRefresh />
      <Frame nav>{outside ? <OutsideView /> : children}</Frame>
    </PanelContext>
  );
}

/** El panel existe, pero no es de este rol. */
function OutsideView() {
  const hrefFor = usePanelHref();
  return (
    <section className="portada estado" data-p="resumen">
      <div>
        <h1>Este panel no está en tu vista</h1>
        <p className="frase">
          Cada rol ve los paneles de su trabajo. Elige otro en el menú o vuelve
          al resumen.
        </p>
        <Link className="accion" href={hrefFor('/')}>
          Ir a Resumen
        </Link>
      </div>
      <Landscape panel="resumen" />
    </section>
  );
}

function Frame({
  nav = false,
  children,
}: {
  nav?: boolean;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="paneles">
      <a className="saltar" href="#contenido">
        Ir al contenido
      </a>
      <header className="menu" style={{ viewTransitionName: 'menu' }}>
        <div className="tope">
          <Brand />
          <span className="demo">Datos demo</span>
          {nav && (
            <button
              type="button"
              className="abrir"
              aria-haspopup="dialog"
              onClick={() => dialog.current?.showModal()}
            >
              Paneles
            </button>
          )}
        </div>
        <div className="franjas" aria-hidden="true" />
        {nav && (
          <nav className="lateral" aria-label="Paneles">
            <PanelList />
          </nav>
        )}
        <LogoutButton />
      </header>
      <main id="contenido" tabIndex={-1}>
        {children}
        {nav && <Neighbours />}
        <footer className="pie">
          <p>Entorno local de prueba. Las cifras son inventadas.</p>
        </footer>
      </main>
      {nav && (
        <dialog ref={dialog} aria-label="Paneles">
          <div className="cab">
            <h2>Paneles</h2>
            <span className="demo">Datos demo</span>
            <button type="button" onClick={() => dialog.current?.close()}>
              Cerrar
            </button>
          </div>
          <nav aria-label="Paneles">
            <PanelList onNavigate={() => dialog.current?.close()} />
          </nav>
          <LogoutButton />
        </dialog>
      )}
    </div>
  );
}

/** Logotipo y nombre. La estrella da un cuarto de vuelta con cada panel. */
function Brand() {
  const pathname = usePathname();
  const index = Math.max(
    0,
    PANELS.findIndex(({ href }) => href === pathname),
  );
  return (
    <>
      <LogoIcon className="logo" turn={index * 90} />
      <span className="marca">
        Starboard
        <wbr />
        <span>Silver</span>
      </span>
    </>
  );
}

function PanelList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const hrefFor = usePanelHref();
  const { panels } = usePanel();
  return (
    <ul>
      {panels.map(({ id, name, href }) => (
        <li key={id} data-p={id}>
          <Link
            href={hrefFor(href)}
            onClick={onNavigate}
            aria-current={pathname === href ? 'page' : undefined}
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Neighbours() {
  const pathname = usePathname();
  const hrefFor = usePanelHref();
  const { panels } = usePanel();
  const index = panels.findIndex(({ href }) => href === pathname);
  if (index < 0) return null;
  const previous = panels.at(index - 1)!;
  const next = panels[(index + 1) % panels.length];
  return (
    <nav className="seguir" aria-label="Panel anterior y siguiente">
      <Link href={hrefFor(previous.href)}>Anterior: {previous.name}</Link>
      <Link href={hrefFor(next.href)}>Siguiente: {next.name}</Link>
    </nav>
  );
}

function LogoutButton() {
  // Si falla, el botón vuelve a estar disponible para reintentar.
  const [logout, { isLoading, isSuccess }] = useLogoutMutation();
  const signingOut = isLoading || isSuccess;
  return (
    <button
      type="button"
      className="salir"
      onClick={async () => {
        // Recargar vacía también lo que guarda Redux.
        if (!(await logout()).error) window.location.reload();
      }}
      disabled={signingOut}
    >
      {signingOut ? 'Saliendo…' : 'Cerrar sesión'}
    </button>
  );
}

/** Portada de color de cada panel. Comparte nombre entre páginas para que una se transforme en la otra. */
export function Cover({
  panel,
  title,
  lead,
  figure,
  caption,
  tools,
  leaving = false,
  children,
}: {
  panel: PanelId;
  title: string;
  lead: string;
  figure: React.ReactNode;
  caption: string;
  tools?: React.ReactNode;
  leaving?: boolean;
  children: React.ReactNode;
}) {
  useLayoutEffect(() => {
    document.documentElement.dataset.p = panel;
  }, [panel]);
  return (
    <ViewTransition
      name={leaving ? 'portada-anterior' : 'portada'}
      share="portada"
      default="none"
    >
      <section className="portada" data-p={panel}>
        <div>
          <div className="cabeza">
            <div>
              <h1>{title}</h1>
              <p className="frase">{lead}</p>
            </div>
            <p className="cifra">
              <span data-testid="cifra">{figure}</span>
              <small>{caption}</small>
            </p>
          </div>
          <div className="barra-op">
            {tools}
            <VenueFilter />
          </div>
          {children}
        </div>
        <Landscape panel={panel} />
      </section>
    </ViewTransition>
  );
}

/** Pocos locales caben en botones; con más, una lista que también dice el tipo. */
const MAX_VENUE_BUTTONS = 3;

function VenueFilter() {
  const { allVenues, slug } = usePanel();
  const pathname = usePathname();
  const hrefFor = usePanelHref();
  if (allVenues.length < 2) return null;
  const choose = (local: string) =>
    window.history.replaceState(null, '', hrefFor(pathname, { local }));
  if (allVenues.length > MAX_VENUE_BUTTONS)
    return (
      <div className="elegir">
        <label htmlFor="local">Local</label>
        <select
          id="local"
          value={slug ?? ''}
          onChange={(event) => choose(event.target.value)}
        >
          <option value="">Todos los locales</option>
          {allVenues.map((venue) => (
            <option key={venue.id} value={venue.slug}>
              {shortName(venue)} ({VENUE_TYPES[venue.type].toLowerCase()})
            </option>
          ))}
        </select>
      </div>
    );
  return (
    <ButtonGroup
      label="Local"
      value={slug ?? ''}
      options={[
        ['', 'Todos'],
        ...allVenues.map((venue) => [venue.slug, shortName(venue)] as const),
      ]}
      onChange={choose}
    />
  );
}

/** Quien ve todo puede mirar la web como la vería cada rol. */
export function ViewPicker() {
  const { views, view } = usePanel();
  const pathname = usePathname();
  const hrefFor = usePanelHref();
  if (!views.length) return null;
  return (
    <div className="vista">
      <span aria-hidden="true">Ver como</span>
      <ButtonGroup
        label="Ver como"
        value={view}
        options={views.map(({ id, name }) => [id, name] as const)}
        onChange={(vista) =>
          window.history.replaceState(null, '', hrefFor(pathname, { vista }))
        }
      />
    </div>
  );
}

export function LoadingPanel() {
  return (
    <div className="paneles">
      <header className="menu">
        <div className="tope">
          <Brand />
          <span className="demo">Datos demo</span>
        </div>
        <div className="franjas" aria-hidden="true" />
      </header>
      <main>
        <section className="portada estado" data-p="resumen">
          <p role="status" className="frase">
            Cargando tus paneles…
          </p>
          <Landscape panel="resumen" />
        </section>
      </main>
    </div>
  );
}
