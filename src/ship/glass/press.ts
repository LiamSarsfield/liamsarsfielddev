import { pathOf, type Route } from '../../site/routes';
import type { Site } from '../../site/site';

/** Something on the glass that can be pressed. */
export interface Press {
  /** The same key as its link or button in the page's own words. */
  key: string;
  run: () => void;
  /** Part of a drawing, such as a planet, rather than text. */
  drawn?: boolean;
}

export const toPage = (site: Site, route: Route): Press => ({
  key: pathOf(route),
  run: () => site.open(route),
});

export const toRun = (site: Site, typed: string): Press => ({
  key: `run:${typed}`,
  run: () => site.run(typed),
});

export const toAddress = (href: string, address: string): Press => ({
  key: href,
  run: () => {
    if (href.startsWith('/')) location.assign(address);
    else window.open(address, '_blank', 'noopener');
  },
});
