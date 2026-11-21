/**
 * Screens are addressed by the URL hash (#/, #/paste, #/client/<id>, #/settings, #/settings/import, #/settings/calibrate)
 * so the phone's back button works without a router library.
 */
export type Route =
  | { page: 'home' }
  | { page: 'paste' }
  | { page: 'client'; id: string }
  | { page: 'settings' }
  | { page: 'import' }
  | { page: 'calibrate' };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'paste') return { page: 'paste' };
  if (parts[0] === 'client' && parts[1]) return { page: 'client', id: decodeURIComponent(parts[1]) };
  if (parts[0] === 'settings') {
    if (parts[1] === 'import') return { page: 'import' };
    if (parts[1] === 'calibrate') return { page: 'calibrate' };
    return { page: 'settings' };
  }
  return { page: 'home' };
}

export const href = (r: Route): string =>
  r.page === 'paste' ? '#/paste'
  : r.page === 'client' ? `#/client/${encodeURIComponent(r.id)}`
  : r.page === 'settings' ? '#/settings'
  : r.page === 'import' ? '#/settings/import'
  : r.page === 'calibrate' ? '#/settings/calibrate'
  : '#/';

export const go = (r: Route) => { window.location.hash = href(r); };
