/** El navegador indica desde dónde sale la petición; si es de otra web, se rechaza. */
export function fromAnotherSite(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  return site !== null && site !== 'same-origin';
}
