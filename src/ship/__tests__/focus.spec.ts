import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, nextTick, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import PageWords from '../../components/PageWords.vue';
import { flight } from '../../content';
import { latestJob } from '../../site/lookup';
import type { Route } from '../../site/routes';
import { createSite, siteKey } from '../../site/site';
import type { Renderer } from '../gl/renderer';
import { ShipEngine, type Deck } from '../ship';

// The brief for this site: the keyboard works everywhere. The words lie behind the ship, so the
// ship has to show which of them has the focus, on the glass or by name.

const gameLink = flight.open(latestJob.name);
let app: App | undefined;
/** Every rectangle outlined on the glass since the last look. Only the ring of focus is one. */
let rings: number[][] = [];

/** A canvas to write on, because a test has none. Letters are half as wide as they are high. */
const pen = {
  font: '',
  measureText(this: { font: string }, text: string) {
    return { width: (text.length * Number(/(\d+)px/.exec(this.font)?.[1])) / 2 };
  },
  strokeRect: (...ring: number[]) => rings.push(ring),
  ...Object.fromEntries(
    ['arc', 'beginPath', 'clearRect', 'clip', 'closePath', 'drawImage', 'fill', 'fillRect']
      .concat(['fillText', 'lineTo', 'moveTo', 'rect', 'restore', 'save', 'setLineDash', 'stroke'])
      .concat(['roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'translate', 'scale', 'rotate'])
      .map((name) => [name, () => undefined]),
  ),
};

/** The words of a page and the ship before them, as at a first address or on the way from home. */
async function visit(route: Route, direct: boolean) {
  const start: Route = direct ? route : { page: 'home' };
  document.body.innerHTML = '<div></div>';
  const root = document.body.firstElementChild!;
  root.innerHTML = await renderToString(
    createSSRApp(PageWords).provide(siteKey, createSite(start)),
  );
  const site = createSite(start);
  app = createSSRApp(PageWords).provide(siteKey, site);
  app.mount(root);

  const planets = { prepare: () => 0, paintSome: () => 0, ball: () => undefined };
  const renderer = { planets, draw: () => 0, loadGlass: () => 0, prepareExample: () => 0 };
  const canvas = document.createElement('canvas');
  Object.defineProperties(canvas, { clientWidth: { value: 1280 }, clientHeight: { value: 800 } });
  const nothing = () => undefined;
  const deck: Deck = {
    ...{ canvas, prompt: document.createElement('input'), isStacked: () => false },
    ...{ placeNotes: nothing, lightNote: nothing, moveMarker: nothing, tint: nothing },
    xrayLine: () => 50,
  };
  const ship = new ShipEngine(site, renderer as unknown as Renderer, deck, false);
  site.board(ship);
  if (!direct) site.open(route);
  await nextTick();

  /** What shows the focus once the page has settled. */
  const shown = async () => {
    await nextTick();
    for (let frame = 0; frame < 20; frame++) ship.frame(0.2, 1);
    rings = [];
    ship.repaint();
    ship.frame(0.2, 1);
    return { rings, name: site.state.focusName };
  };
  return { site, ship, shown };
}

const control = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('.words a, .words button')].find((item) =>
    item.textContent.trim().startsWith(name),
  )!;

beforeEach(() => {
  history.replaceState(null, '', '/');
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    pen as unknown as RenderingContext,
  );
});

afterEach(() => {
  app?.unmount();
  vi.restoreAllMocks();
});

describe('a control in the words that has the focus', () => {
  it.each([
    ['Kohana', { page: 'job', job: 'courseco' }, true],
    ['Kohana', { page: 'job', job: 'courseco' }, false],
    [gameLink, { page: 'fly' }, true],
    [gameLink, { page: 'fly' }, false],
    ['Jetpack Boost', { page: 'job', job: 'automattic' }, true],
  ] as [string, Route, boolean][])(
    'is shown: %s on %j, opened directly: %s',
    async (name, route, direct) => {
      const { shown } = await visit(route, direct);
      control(name).focus();
      const onGlass = name === 'Jetpack Boost';
      expect(await shown()).toEqual({
        rings: onGlass ? [expect.any(Array)] : [],
        name: onGlass ? '' : name,
      });
    },
  );

  it('stays shown when its page is laid out again, comes closer or moves away', async () => {
    const { site, ship, shown } = await visit({ page: 'job', job: 'wp-engine' }, true);
    const button = control('Show my part');
    button.focus();
    const before = await shown();
    expect(before.rings).toHaveLength(1);

    button.click();
    ship.relayout();
    const after = await shown();
    expect(site.state.showMyPart).toBe(true);
    // The button on the glass has other words now, so its ring has another width.
    expect(after.rings).toHaveLength(1);
    expect(after.rings).not.toEqual(before.rings);

    site.state.near = false;
    expect(await shown()).toEqual({ rings: [], name: button.textContent.trim() });
    site.state.near = true;
    expect(await shown()).toEqual(after);
  });

  it('is followed to the next page, where the same link leads somewhere else', async () => {
    const { site, shown } = await visit({ page: 'job', job: 'mackessy' }, true);
    const link = control('WP Engine ›');
    link.focus();
    expect((await shown()).rings).toHaveLength(1);
    link.click();
    expect(site.state.route).toEqual({ page: 'job', job: 'wp-engine' });
    const { rings: ring, name } = await shown();
    expect(document.activeElement).toBe(link);
    expect(link.textContent).toBe('Automattic ›');
    expect(name).toBe('');
    expect(ring).toHaveLength(1);
  });

  it('is no longer shown once the focus has left it', async () => {
    const { shown } = await visit({ page: 'job', job: 'courseco' }, true);
    control('Kohana').focus();
    await shown();
    control('Kohana').blur();
    expect(await shown()).toEqual({ rings: [], name: '' });
  });
});
