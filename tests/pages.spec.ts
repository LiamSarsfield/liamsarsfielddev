import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { destinations } from './destinations';

// The brief for this site: each page has its own address and the back button works, nothing scrolls
// sideways from 320 to 1920 pixels, contrast is at least 4.5 to 1, a first visit loads at most
// 350 KB, and every word is there without scripts or graphics.

const FIRST_VISIT_LIMIT = 350_000;

/** Every page's address, relative to where the site is published. */
async function everyPath(page: Page) {
  const map = await (await page.request.get('sitemap.xml')).text();
  return [...map.matchAll(/<loc>https:\/\/[^/]+\/(.*?)<\/loc>/g)].map(([, path = '']) => path);
}

/** Goes there as the back button would, which is quicker than loading each page again. */
async function goTo(page: Page, path: string) {
  await page.evaluate(
    async (to) => {
      history.pushState(null, '', to);
      dispatchEvent(new PopStateEvent('popstate'));
      await new Promise(requestAnimationFrame);
    },
    new URL(path, new URL(page.url()).origin + basePath(page)).href,
  );
}
const basePath = (page: Page) =>
  new URL(page.url()).pathname.startsWith('/liamsarsfielddev/') ? '/liamsarsfielddev/' : '/';

test('has an address for each page, and the back button follows them', async ({ page }) => {
  await page.goto('./#/');
  const heading = page.locator('#words h1');
  await expect(heading).toHaveText('Liam Sarsfield');

  // The words can be under the ship, so the links are followed with the keyboard.
  await page.getByRole('navigation', { name: 'My work' }).getByText('WP Engine').press('Enter');
  await expect(page).toHaveURL(/\/wp-engine\/$/);
  await expect(page).toHaveTitle('WP Engine · Liam Sarsfield');
  await page.locator('#words').getByText('Lower latency').first().press('Enter');
  await expect(page).toHaveURL(/\/wp-engine\/lower-latency\/$/);
  await expect(heading).toHaveText('Lower latency');

  await page.goBack();
  await expect(heading).toHaveText('WP Engine');
  await page.goBack();
  await expect(heading).toHaveText('Liam Sarsfield');
  await page.goForward();
  await page.reload();
  await expect(heading).toHaveText('WP Engine');
});

test('never scrolls sideways', async ({ page }) => {
  await page.goto('./');
  const paths = await everyPath(page);
  expect(paths.length).toBeGreaterThan(60);
  for (const path of paths) {
    await goTo(page, path);
    for (const width of [320, 390, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 700 });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wide, `${path || 'home'} at ${width} pixels`).toBeLessThanOrEqual(0);
    }
  }
});

test('has enough contrast, and names for its links and buttons', async ({ page }) => {
  await page.goto('./plain/');
  const paths = [
    'plain/',
    '',
    'automattic/',
    'mackessy/weather-lookup/',
    'tools/',
    'match/',
    'help/',
  ];
  for (const path of [...paths, 'ship/wp-engine/', 'find-the-biggest/', 'next/', 'info/']) {
    await goTo(page, path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]),
      path || 'home',
    ).toEqual([]);
  }
});

test('loads no more than 350 KB on a first visit', async ({ page }) => {
  const sizes = new Map<string, Promise<number>>();
  page.on('response', (response) => {
    sizes.set(
      response.url(),
      response.body().then((body) => body.length),
    );
  });
  const ship = page.waitForResponse(/\/start-.*\.js$/);
  await page.goto('./');
  // The ship is part of a first visit, also in a browser that waits to be asked for it.
  const anyway = page.getByRole('button', { name: 'Show it anyway' });
  if (await anyway.isVisible()) await anyway.click();
  await ship;
  await page.waitForLoadState('networkidle');
  const total = (await Promise.all(sizes.values())).reduce((sum, size) => sum + size, 0);
  expect(total).toBeLessThanOrEqual(FIRST_VISIT_LIMIT);
});

test('has a real picture to share, a CV and an icon', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /Jetpack Boost/,
  );
  for (const [file, type] of [
    ['share.jpg', 'image/jpeg'],
    ['cv/sarsfield-liam-cv.pdf', 'application/pdf'],
    ['favicon.svg', 'image/svg+xml'],
  ] as const) {
    const answer = await page.request.get(file);
    expect(answer.headers()['content-type']).toBe(type);
  }
});

test('opens its links to other sites in a new tab, and the CV', async ({ page, context }) => {
  await context.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.fulfill({ body: 'Elsewhere' }),
  );
  const pages = { 'plain/': Object.values(destinations).flat(), ...destinations };
  for (const [path, addresses] of Object.entries(pages)) {
    await page.goto(path);
    const words = page.locator('main:visible');
    const found = await words
      .locator('a[href^="http"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(found.sort(), path).toEqual([...addresses].sort());
    for (const address of addresses) {
      const [opened] = await Promise.all([
        context.waitForEvent('page'),
        words.locator(`a[href="${address}"]`).press('Enter'),
      ]);
      await expect(opened).toHaveURL(new URL(address).href);
      await opened.close();
    }
  }
  await page.goto('./plain/');
  const cv = page.waitForRequest(/\/cv\/sarsfield-liam-cv\.pdf$/);
  await page.getByRole('link', { name: 'CV' }).press('Enter');
  expect((await page.request.get((await cv).url())).status()).toBe(200);
});

test.describe('without WebGL, on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('offers only what works without the ship', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto('./help/');
    const button = (name: RegExp) => page.getByRole('button', { name });
    await expect(button(/^tools/)).toBeVisible();
    for (const name of [/^type$/, /^out/, /^xray/, /^request/, /^trace/, /^apart/, /^fly/]) {
      await expect(button(name)).toHaveCount(0);
    }
  });
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the words of a page', async ({ page }) => {
    await page.goto('./automattic/lcp-images/');
    await expect(page.getByText('up to 50% lower LCP time').first()).toBeVisible();
    await expect(page.getByText('Led the feature and built the system').first()).toBeVisible();
  });
});
