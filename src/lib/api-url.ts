/** Dirección del backend (repositorio `api`). Solo la conoce el servidor de la web. */
export const apiUrl = (path: `/${string}`) =>
  `${(process.env.API_BASE_URL || 'http://localhost:3100').replace(/\/+$/, '')}${path}`;
