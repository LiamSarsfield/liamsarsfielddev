import { beforeEach, describe, expect, it } from 'vitest';
import { jobs } from '../../../content';
import { allTools } from '../../../site/lookup';
import { pathOf, type Route } from '../../../site/routes';
import { createSite, type Site } from '../../../site/site';
import { makePage } from '../pages';

// The brief for this site: typing is optional, so whatever can be typed can also be pressed on the
// glass, and less motion means no game.

/** Letters half as wide as they are high, because a test has no canvas to measure them on. */
const pen = {
  font: '',
  measureText(this: { font: string }, text: string) {
    return { width: (text.length * Number(/(\d+)px/.exec(this.font)?.[1])) / 2 };
  },
} as unknown as CanvasRenderingContext2D;

const pressesOn = (site: Site, route: Route) =>
  makePage(
    { pen, site, ball: () => undefined, stacked: false, sincePick: () => 0 },
    route,
  ).hits.map((hit) => hit.press);

beforeEach(() => history.replaceState(null, '', '/'));

describe('the glass', () => {
  it('has every tool to press on the tools page', () => {
    const keys = pressesOn(createSite({ page: 'tools' }), { page: 'tools' }).map(({ key }) => key);
    expect(keys).toEqual(
      expect.arrayContaining(allTools.map((tool) => pathOf({ page: 'tool', tool }))),
    );
  });

  it('can compare any two jobs, by picking one and then the other', () => {
    for (const from of jobs) {
      for (const to of jobs.filter((job) => job !== from)) {
        const site = createSite({ page: 'compare', from: 'courseco', to: 'automattic' });
        for (const key of [`from:${from.slug}`, `to:${to.slug}`]) {
          pressesOn(site, site.state.route)
            .find((press) => press.key === key)!
            .run();
        }
        expect(site.state.route).toEqual({ page: 'compare', from: from.slug, to: to.slug });
      }
    }
  });

  it.each(['help', 'info'] as const)('offers the game on the %s page only with motion', (page) => {
    const site = createSite({ page });
    const opensGame = () =>
      pressesOn(site, { page }).some(({ key }) => ['run:fly', '/fly/'].includes(key));
    expect(opensGame()).toBe(true);
    site.setStill(true);
    expect(opensGame()).toBe(false);
  });
});
