/**
 * Pages are addressed by the URL hash so the phone's back button works without a router library:
 *   #/                  home (hub)                #/paste             paste details or add a file
 *   #/templates         details templates          #/clients           your saved work
 *   #/guide, #/guide/sole, #/guide/company        plain-language guides
 *   #/client/<id>       a client; #/client/<id>/print opens it at the printouts
 *   #/settings, #/settings/import, #/settings/calibrate
 */
export type GuideTopic = 'start' | 'sole' | 'company';

export type Route =
  | { page: 'home' }
  | { page: 'paste' }
  | { page: 'templates' }
  | { page: 'clients' }
  | { page: 'guide'; topic: GuideTopic }
  | { page: 'client'; id: string; print?: boolean }
  | { page: 'settings' }
  | { page: 'import' }
  | { page: 'calibrate' };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  switch (parts[0]) {
    case 'paste': return { page: 'paste' };
    case 'templates': return { page: 'templates' };
    case 'clients': return { page: 'clients' };
    case 'guide': return { page: 'guide', topic: parts[1] === 'sole' || parts[1] === 'company' ? parts[1] : 'start' };
    case 'client':
      if (parts[1]) return { page: 'client', id: decodeURIComponent(parts[1]), ...(parts[2] === 'print' ? { print: true } : {}) };
      return { page: 'home' };
    case 'settings':
      if (parts[1] === 'import') return { page: 'import' };
      if (parts[1] === 'calibrate') return { page: 'calibrate' };
      return { page: 'settings' };
    default: return { page: 'home' };
  }
}

export const href = (r: Route): string => {
  switch (r.page) {
    case 'paste': return '#/paste';
    case 'templates': return '#/templates';
    case 'clients': return '#/clients';
    case 'guide': return r.topic === 'start' ? '#/guide' : `#/guide/${r.topic}`;
    case 'client': return `#/client/${encodeURIComponent(r.id)}${r.print ? '/print' : ''}`;
    case 'settings': return '#/settings';
    case 'import': return '#/settings/import';
    case 'calibrate': return '#/settings/calibrate';
    default: return '#/';
  }
};

export const go = (r: Route) => { window.location.hash = href(r); };
