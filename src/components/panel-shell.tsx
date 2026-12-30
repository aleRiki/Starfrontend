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
import { alertsOf } from '@/lib/goals';
import {
  dailySeries,
  periodName,
  selectVenues,
  shortDate,
  totalsOf,
  venuesFor,
} from '@/lib/metrics';
import {
  NEEDS,
  PANELS,
  viewsFor,
  type PanelId,
  type ViewId,
} from '@/lib/panels';
import { useLogoutMutation } from '@/store/web-api';
import { ButtonGroup } from './controls';
import { LineIcon, LogoIcon, type LineIconName } from './icons';
import { Landscape } from './landscape';

export type PanelState =
  | { kind: 'listo'; overview: DashboardOverview; loadedAt: number }
  | {
      kind: 'sin-acceso';
      canAdminister?: boolean;
      canDeleteClients?: boolean;
      /** Locales que esta cuenta ve, pero sin ventas cargadas. */
      withoutSales?: string[];
    }
  | {
      kind: 'error';
      message: string;
      /** La administración puede responder aunque fallen los paneles. */
      canAdminister?: boolean;
      canDeleteClients?: boolean;
    };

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
  canAdminister: boolean;
  canDeleteClients: boolean;
  /** Locales sin lo que este panel necesita: no entran en sus cifras. */
  left: DashboardVenue[];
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
  const pathname = usePathname();
  if (state.kind === 'listo')
    return (
      <ReadyShell overview={state.overview} loadedAt={state.loadedAt}>
        {children}
      </ReadyShell>
    );
  const admin = state.canAdminister === true;
  // Con todos los locales cerrados, quien administra debe poder reabrirlos.
  const clients = state.canDeleteClients;
  if (admin && ADMIN_PAGES.some(({ href }) => href === pathname))
    return (
      <Frame admin clients={clients}>
        {children}
      </Frame>
    );
  const waiting = (state.kind === 'sin-acceso' && state.withoutSales) || [];
  return (
    <Frame admin={admin} clients={clients}>
      {(state.kind === 'error' || waiting.length > 0) && <AutoRefresh />}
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
          ) : waiting.length > 0 ? (
            <>
              <h1>Todavía no hay ventas cargadas</h1>
              <p className="frase">
                Los paneles aparecerán cuando lleguen las primeras ventas de{' '}
                {listOf(waiting)}.
              </p>
              <LogoutButton />
            </>
          ) : (
            <>
              <h1>No hay locales disponibles</h1>
              <p className="frase">
                {admin
                  ? 'No hay ningún local abierto. Créalo o reábrelo desde Locales.'
                  : 'Tu cuenta todavía no tiene locales asignados. Pide al administrador que revise tu acceso.'}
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
    const chosen = selectVenues(overview.venues, requested);
    const panel = PANELS.find(({ href }) => href === pathname)?.id;
    const venues = venuesFor(chosen, panel);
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
      canAdminister: Boolean(overview.canAdminister) && view?.id === 'ceo',
      canDeleteClients:
        Boolean(overview.canDeleteClients) && view?.id === 'ceo',
      left: chosen.filter((venue) => !venues.includes(venue)),
      loadedAt,
    };
  }, [overview, loadedAt, requested, requestedView, pathname]);
  const outside =
    PANELS.some(({ href }) => href === pathname) &&
    !data.panels.some(({ href }) => href === pathname);
  return (
    <PanelContext value={data}>
      <AutoRefresh />
      <Frame nav admin={data.canAdminister} clients={data.canDeleteClients}>
        {outside ? (
          <OutsideView />
        ) : (
          <>
            <MissingNotice overview={overview} />
            {data.venues.length ? children : <NoDataView />}
          </>
        )}
      </Frame>
    </PanelContext>
  );
}

const listOf = (names: string[]) =>
  new Intl.ListFormat('es-UY', { type: 'conjunction' }).format(names);

/** Lo que falta se dice: una cifra incompleta no debe parecer el total. */
function MissingNotice({ overview }: { overview: DashboardOverview }) {
  const { venues, left, panels } = usePanel();
  const pathname = usePathname();
  const here = PANELS.find(({ href }) => href === pathname)?.id;
  if (!here) return null;
  const sees = (panel: PanelId) => panels.some(({ id }) => id === panel);
  const lacking = [...venues, ...left];
  const names = (data: 'costos' | 'saldos') =>
    lacking
      .filter(({ missing }) => missing?.includes(data))
      .map((venue) => shortName(venue));
  const relevant = (data: 'costos' | 'saldos') =>
    here === 'resumen'
      ? PANELS.some(({ id }) => sees(id) && NEEDS[id]?.includes(data))
      : Boolean(NEEDS[here]?.includes(data));
  const without = overview.withoutSales ?? [];
  const lines = [
    without.length > 0 &&
      `${listOf(without)} no ${without.length === 1 ? 'tiene' : 'tienen'} ventas cargadas y no ${without.length === 1 ? 'cuenta' : 'cuentan'} aquí.`,
    ...(['costos', 'saldos'] as const).map((data) => {
      const short = relevant(data) ? names(data) : [];
      return (
        short.length > 0 &&
        `Faltan los ${data} de ${listOf(short)}: ${short.length === 1 ? 'ese local queda' : 'esos locales quedan'} fuera de las cifras que los necesitan.`
      );
    }),
    Boolean(overview.otherCurrencies?.length) &&
      `Hay importes en ${listOf(overview.otherCurrencies!)} que no se suman: estas cifras son solo en pesos.`,
  ].filter((line) => line !== false);
  if (!lines.length) return null;
  return (
    <div className="faltan" role="note" aria-label="Datos que faltan">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

/** El local elegido no tiene lo que este panel necesita. */
function NoDataView() {
  const { allVenues, slug } = usePanel();
  const pathname = usePathname();
  const hrefFor = usePanelHref();
  return (
    <section className="portada estado" data-p="resumen">
      <div>
        <h1>Sin datos todavía</h1>
        <p className="frase">
          Este panel aparecerá cuando lleguen los datos que faltan.
        </p>
        {slug && allVenues.length > 1 && (
          <Link className="accion" href={hrefFor(pathname, { local: '' })}>
            Ver todos los locales
          </Link>
        )}
      </div>
      <Landscape panel="resumen" />
    </section>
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
  admin = false,
  clients = false,
  children,
}: {
  nav?: boolean;
  /** Muestra también las páginas de administración. */
  admin?: boolean;
  /** Y las del super admin: Clientes y Sistemas. */
  clients?: boolean;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const hasMenu = nav || admin;
  return (
    <div className="paneles">
      <a className="saltar" href="#contenido">
        Ir al contenido
      </a>
      <header className="menu" style={{ viewTransitionName: 'menu' }}>
        <div className="tope">
          <Brand />
          <span className="demo">Datos demo</span>
          {hasMenu && (
            <button
              type="button"
              className="abrir"
              aria-haspopup="dialog"
              onClick={() => dialog.current?.showModal()}
            >
              {admin ? 'Menú' : 'Paneles'}
            </button>
          )}
        </div>
        <div className="franjas" aria-hidden="true" />
        {hasMenu && (
          <div className="lateral">
            {nav && (
              <nav aria-label="Paneles">
                <PanelList />
              </nav>
            )}
            {admin && <AdminList clients={clients} />}
          </div>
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
      {hasMenu && (
        <dialog ref={dialog} aria-label={admin ? 'Menú' : 'Paneles'}>
          <div className="cab">
            <h2>{admin ? 'Menú' : 'Paneles'}</h2>
            <span className="demo">Datos demo</span>
            <button type="button" onClick={close}>
              Cerrar
            </button>
          </div>
          <div className="secciones">
            {nav && (
              <nav aria-label="Paneles">
                <PanelList onNavigate={close} />
              </nav>
            )}
            {admin && <AdminList clients={clients} onNavigate={close} />}
          </div>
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

const ADMIN_PAGES = [
  { name: 'Locales', href: '/locales' },
  { name: 'Personas', href: '/personas' },
  { name: 'Clientes', href: '/clientes', superAdmin: true },
  { name: 'Sistemas', href: '/sistemas', superAdmin: true },
] as const;

function AdminList({
  clients,
  onNavigate,
}: {
  clients: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const hrefFor = usePanelHref();
  return (
    <nav aria-label="Administración">
      <p className="rotulo">Administración</p>
      <ul>
        {ADMIN_PAGES.filter((page) => clients || !('superAdmin' in page)).map(
          ({ name, href }) => (
            <li key={href} className="admin">
              <Link
                href={hrefFor(href)}
                onClick={onNavigate}
                aria-current={pathname === href ? 'page' : undefined}
              >
                {name}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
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

/** Primera sección de cada panel. Comparte nombre entre páginas para que una se transforme en la otra. */
export function Stage({
  panel,
  className = 'portada',
  leaving = false,
  children,
}: {
  panel: PanelId;
  className?: string;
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
      <section className={className} data-p={panel}>
        <div>{children}</div>
        <Landscape panel={panel} />
      </section>
    </ViewTransition>
  );
}

/** Portada de color con la cifra del panel en grande. */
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
  return (
    <Stage panel={panel} leaving={leaving}>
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
    </Stage>
  );
}

export interface Kpi {
  name: string;
  value: React.ReactNode;
  note: string;
  icon: LineIconName;
  /** Lo que entra o queda va en verde; lo que sale, en ocre. */
  tone?: 'entra' | 'sale';
  /** La cifra que responde a la pregunta del panel. */
  main?: boolean;
}

/** Tablero claro: cifras arriba, gráficas en tarjetas y una columna de apoyo. */
export function Board({
  panel,
  title,
  lead,
  status,
  kpis,
  side,
  foot,
  note,
  children,
}: {
  panel: PanelId;
  title: string;
  lead: string;
  status?: { text: string; good: boolean };
  kpis: readonly Kpi[];
  side: React.ReactNode;
  /** Tarjeta que cierra el tablero a todo el ancho. */
  foot: React.ReactNode;
  note: React.ReactNode;
  children: React.ReactNode;
}) {
  const { period } = usePanel();
  return (
    <Stage panel={panel} className="portada tablero">
      <div className="cabeza">
        <div>
          <div className="titular">
            <h1>{title}</h1>
            {status && (
              <span className="sello" data-mal={status.good ? undefined : ''}>
                {status.text}
              </span>
            )}
          </div>
          <p className="frase">{lead}</p>
        </div>
        <div className="barra-op">
          <p className="periodo">
            <LineIcon name="calendario" />
            {shortDate(period.start)} al {shortDate(period.end)}
          </p>
          <VenueFilter />
        </div>
      </div>
      <dl className="kpis">
        {kpis.map(({ name, value, note: detail, icon, tone, main }) => (
          <div
            key={name}
            data-tono={tone}
            data-principal={main ? '' : undefined}
          >
            <dt>
              <LineIcon name={icon} />
              {name}
            </dt>
            <dd data-testid={main ? 'cifra' : undefined}>{value}</dd>
            <dd>{detail}</dd>
          </div>
        ))}
      </dl>
      <div className="piezas">
        <div>{children}</div>
        <div>{side}</div>
      </div>
      {foot}
      <p className="nota">{note}</p>
    </Stage>
  );
}

/** Tarjeta blanca de un tablero. */
export function Card({
  title,
  sub,
  wide = false,
  children,
}: {
  title: string;
  sub?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={wide ? 'tarjeta entera' : 'tarjeta'}>
      <h2>{title}</h2>
      {sub && <p className="sub">{sub}</p>}
      {children}
    </section>
  );
}

/** Lo que conviene revisar sobre el tema de este tablero. */
export function BoardAlerts({ about }: { about: readonly PanelId[] }) {
  const { venues, panels, month } = usePanel();
  const hrefFor = usePanelHref();
  const { shown } = alertsOf(
    venues,
    panels.map(({ id }) => id).filter((id) => about.includes(id)),
    month,
  );
  return (
    <Card title="Avisos">
      {shown.length === 0 ? (
        <p>Nada que revisar en {month}.</p>
      ) : (
        <ul className="avisos-t">
          {shown.map(({ venue, kind, panel, what, why }) => (
            <li key={`${venue.id}-${kind}`}>
              <Link
                href={hrefFor(PANELS.find(({ id }) => id === panel)!.href, {
                  local: venue.slug,
                })}
              >
                <LineIcon name="aviso" />
                <strong>
                  {shortName(venue)}: {what[0].toLowerCase() + what.slice(1)}
                </strong>
                <span>{why}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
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
