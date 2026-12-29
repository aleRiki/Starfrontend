import {
  createApi,
  fetchBaseQuery,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import type { SerializedError } from '@reduxjs/toolkit';

export interface GoalsInput {
  venueId: number;
  sales: number;
  purchasesPer100: number;
  staffPer100: number;
}

/**
 * Peticiones del navegador a las rutas `/api` de esta web, que las pasan al backend con la sesión.
 * La entrada no está aquí a propósito: Redux guardaría la contraseña en sus acciones.
 */
export const webApi = createApi({
  reducerPath: 'webApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api/' }),
  endpoints: (build) => ({
    saveGoals: build.mutation<{ ok: true }, GoalsInput>({
      query: (body) => ({ url: 'goals', method: 'PUT', body }),
    }),
    logout: build.mutation<{ ok: true }, void>({
      query: () => ({ url: 'logout', method: 'POST' }),
    }),
  }),
});

export const { useSaveGoalsMutation, useLogoutMutation } = webApi;

/** El motivo que dio el servidor; sin conexión no hay ninguno. */
export function messageOf(
  error: FetchBaseQueryError | SerializedError,
  fallback: string,
) {
  const data = 'data' in error ? error.data : null;
  return data &&
    typeof data === 'object' &&
    'message' in data &&
    typeof data.message === 'string'
    ? data.message
    : fallback;
}
