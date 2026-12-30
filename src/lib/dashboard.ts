import type { PanelId } from './panels';

export type ExpenseCategory = 'personal' | 'local' | 'comisiones' | 'otros';
export type VenueType =
  | 'restaurante'
  | 'ocio nocturno'
  | 'bar'
  | 'cafeteria'
  | 'fast casual'
  | 'pizzeria';

export const VENUE_TYPES: Record<VenueType, string> = {
  restaurante: 'Restaurante',
  'ocio nocturno': 'Discoteca',
  bar: 'Bar',
  cafeteria: 'Cafetería',
  'fast casual': 'Comida rápida',
  pizzeria: 'Pizzería',
};

export interface DashboardVenue {
  id: number;
  name: string;
  slug: string;
  type: VenueType;
  sales: number;
  /** La API solo envía las compras a quien tiene ese panel. */
  purchases?: number;
  tickets: number;
  averageTicket: number;
  capacity: {
    hasTerrace: boolean;
    interiorTables: number;
    interiorChairs: number;
    terraceTables: number;
    terraceChairs: number;
  };
  shifts: Array<{ name: string; startsAt: string; sales: number }>;
  daily: Array<{
    date: string;
    sales: number;
    purchases?: number;
    tickets: number;
    averageTicket: number;
  }>;
  /** La API solo envía el dinero a quien tiene esos paneles. */
  finance?: {
    expenses: Array<{ category: ExpenseCategory; amount: number }>;
    accounts: Array<{ name: string; balance: number }>;
    upcoming: Array<{
      concept: string;
      category: ExpenseCategory;
      amount: number;
      dueDate: string;
    }>;
  };
  /** Los topes son gasto por cada 100 vendidos. Falta si no tiene objetivos. */
  goals?: { sales: number; purchasesPer100?: number; staffPer100?: number };
  /** Lo que aún no ha llegado de este local: no es un 0. */
  missing?: MissingData[];
}

export type MissingData = 'costos' | 'saldos';

export interface DashboardOverview {
  dataMode: 'demo';
  currency: 'UYU';
  period: { start: string; end: string };
  /** Paneles que la API autoriza a esta cuenta. */
  panels: PanelId[];
  canEditGoals?: boolean;
  /** Puede crear locales e invitar a personas. */
  canAdminister?: boolean;
  /** Puede borrar los datos guardados de un cliente. */
  canDeleteClients?: boolean;
  /** Nombres de los locales sin ventas cargadas; no están en `venues`. */
  withoutSales?: string[];
  /** Monedas con importes que no se suman. */
  otherCurrencies?: string[];
  totals: {
    sales: number;
    purchases?: number;
    tickets: number;
    averageTicket: number;
  };
  venues: DashboardVenue[];
}

export function formatUYU(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat('es-UY', {
    style: 'currency',
    currency: 'UYU',
    maximumFractionDigits,
  }).format(value);
}
