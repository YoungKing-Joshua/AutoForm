import { describe, expect, it } from 'vitest';
import { href, parseRoute, type Route } from './route';

describe('screen addresses', () => {
  it('reads every screen from the URL hash, defaulting to home', () => {
    expect(parseRoute('')).toEqual({ page: 'home' });
    expect(parseRoute('#/')).toEqual({ page: 'home' });
    expect(parseRoute('#/nonsense')).toEqual({ page: 'home' });
    expect(parseRoute('#/client')).toEqual({ page: 'home' });
    expect(parseRoute('#/paste')).toEqual({ page: 'paste' });
    expect(parseRoute('#/settings')).toEqual({ page: 'settings' });
    expect(parseRoute('#/settings/import')).toEqual({ page: 'import' });
    expect(parseRoute('#/settings/calibrate')).toEqual({ page: 'calibrate' });
  });

  it('round-trips every route, including client ids that need escaping', () => {
    const routes: Route[] = [
      { page: 'home' }, { page: 'paste' }, { page: 'settings' }, { page: 'import' }, { page: 'calibrate' },
      { page: 'client', id: 'sample-co' }, { page: 'client', id: 'a/b c' },
    ];
    for (const r of routes) expect(parseRoute(href(r))).toEqual(r);
  });
});
