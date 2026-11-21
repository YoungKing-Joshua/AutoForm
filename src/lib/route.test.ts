import { describe, expect, it } from 'vitest';
import { href, parseRoute, type Route } from './route';

describe('screen addresses', () => {
  it('reads every screen from the URL hash, defaulting to home', () => {
    expect(parseRoute('')).toEqual({ page: 'home' });
    expect(parseRoute('#/')).toEqual({ page: 'home' });
    expect(parseRoute('#/nonsense')).toEqual({ page: 'home' });
    expect(parseRoute('#/client')).toEqual({ page: 'home' });
    expect(parseRoute('#/paste')).toEqual({ page: 'paste' });
    expect(parseRoute('#/templates')).toEqual({ page: 'templates' });
    expect(parseRoute('#/clients')).toEqual({ page: 'clients' });
    expect(parseRoute('#/guide')).toEqual({ page: 'guide', topic: 'start' });
    expect(parseRoute('#/guide/company')).toEqual({ page: 'guide', topic: 'company' });
    expect(parseRoute('#/guide/unknown')).toEqual({ page: 'guide', topic: 'start' });
    expect(parseRoute('#/client/abc/print')).toEqual({ page: 'client', id: 'abc', print: true });
    expect(parseRoute('#/settings')).toEqual({ page: 'settings' });
    expect(parseRoute('#/settings/import')).toEqual({ page: 'import' });
    expect(parseRoute('#/settings/calibrate')).toEqual({ page: 'calibrate' });
  });

  it('round-trips every route, including client ids that need escaping', () => {
    const routes: Route[] = [
      { page: 'home' }, { page: 'paste' }, { page: 'templates' }, { page: 'clients' },
      { page: 'guide', topic: 'start' }, { page: 'guide', topic: 'sole' }, { page: 'guide', topic: 'company' },
      { page: 'settings' }, { page: 'import' }, { page: 'calibrate' },
      { page: 'client', id: 'sample-co' }, { page: 'client', id: 'a/b c' }, { page: 'client', id: 'x', print: true },
    ];
    for (const r of routes) expect(parseRoute(href(r))).toEqual(r);
  });
});
