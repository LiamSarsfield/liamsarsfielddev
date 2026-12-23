import { expect, test, type Page } from '@playwright/test';

// The brief for this site: mouse, touch and keyboard all work the ship, the opening plays on a first
// visit only and can be skipped, less motion means no flights and no game, and the plain page is
// there for whoever wants it.

/** Opens a page with the ship drawn, also by a browser without a graphics chip. */
async function openShip(page: Page, path: string) {
  await page.goto(path);
  const drawing = page.locator('.site.drawing');
  const anyway = page.getByRole('button', { name: 'Show it anyway' });
  await expect(drawing.or(anyway)).toBeVisible();
  if (await anyway.isVisible()) await anyway.click();
  await expect(drawing).toBeVisible({ timeout: 40_000 });
}

const visited = (page: Page) => page.addInitScript(() => localStorage.setItem('visited', 'yes'));

test('plays the opening on a first visit only, and a key skips it', async ({ page }) => {
  await openShip(page, './');
  const skip = page.getByText('Click or press a key to skip');
  await expect(skip).toHaveClass(/\bon\b/);
  await page.keyboard.press('Space');
  await expect(page.locator('.site.opening')).toHaveCount(0);

  await openShip(page, './');
  await expect(page.locator('.site.opening')).toHaveCount(0);
});

test('goes where a visitor types', async ({ page }) => {
  await visited(page);
  await openShip(page, './');
  await page.keyboard.type('php');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/tools\/php\/$/);
  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/\/tools\/php\/$/);
});

test('opens a planet on the glass with a click', async ({ page }) => {
  await visited(page);
  await openShip(page, './');
  const { width, height } = (await page.locator('canvas').boundingBox())!;
  const pointer = async () => page.locator('canvas').evaluate((canvas) => canvas.style.cursor);
  // The ship moves in to the screen first, then the planet is under the mouse.
  await expect
    .poll(async () => {
      await page.mouse.move(width * 0.646, height * 0.48);
      await page.mouse.move(width * 0.648, height * 0.482);
      return pointer();
    })
    .toBe('pointer');
  await page.mouse.click(width * 0.648, height * 0.482);
  await expect(page).toHaveURL(/\/automattic\/$/);
});

test('starts the game when the visitor steers', async ({ page }) => {
  await visited(page);
  await openShip(page, './fly/');
  await expect(page.getByText('The first rock waits for you')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText(/of 20 dodged/)).toBeVisible();
});

test('leaves for the plain page and comes back', async ({ page }) => {
  await visited(page);
  await openShip(page, './mackessy/');
  await page.getByRole('link', { name: 'plain' }).click();
  await expect(page.locator('.plain h1')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Bring the ship back' }).click();
  await expect(page).toHaveURL(/\/mackessy\/$/);
  await expect(page.locator('.plain')).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('has the words under the ship, worked by touch', async ({ page }) => {
    await visited(page);
    await openShip(page, './');
    await page.locator('#words').getByText('Mackessy').tap();
    await expect(page).toHaveURL(/\/mackessy\/$/);
    await expect(page.locator('#words h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('has no opening, no flights and no game', async ({ page }) => {
    await openShip(page, './');
    await expect(page.locator('.site.opening')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'fly it yourself' })).toBeHidden();
    await openShip(page, './fly/');
    await expect(page.getByText('This game is off')).toBeAttached();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.site.flying')).toHaveCount(0);
  });
});
