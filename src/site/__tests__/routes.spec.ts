import { describe, expect, it } from 'vitest';
import { allRoutes, pathOf, routeOf } from '../routes';

// The brief for this site: each page has its own address, and old addresses still work.

describe('addresses', () => {
  it.each(allRoutes().map((route) => [pathOf(route), route] as const))(
    '%s opens its own page',
    (path, route) => {
      expect(routeOf(path)).toEqual(route);
      expect(path).toMatch(/^\/([a-z0-9-]+\/)*$/);
    },
  );

  it('are never shared by two pages', () => {
    const paths = allRoutes().map(pathOf);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it.each([
    '/nowhere/',
    '/automattic/nothing/',
    '/tools/cobol/',
    '/compare/college/college/',
    '/a/b/c/d/',
  ])('%s says there is no such page', (path) =>
    expect(routeOf(path)).toEqual({ page: 'unknown', typed: '' }),
  );

  it('keep what was typed when nothing was found', () => {
    const route = { page: 'unknown', typed: 'tea & cake' } as const;
    const { pathname, search } = new URL(pathOf(route), 'https://example.com');
    expect(routeOf(pathname, search)).toEqual(route);
  });
});
