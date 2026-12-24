import { expect, test, type Page } from '@playwright/test';
import { jobs, otherTools } from '../src/content';
import { poseOf, project, screenOf, SCREEN_HALF, viewOf } from '../src/ship/camera';
import { plot } from '../src/ship/glass/course';
import { MARGIN } from '../src/ship/glass/page';
import type { Vec3 } from '../src/ship/maths';
import { allTools, latestJob } from '../src/site/lookup';
import { destinations } from './destinations';
import { goTo } from './goTo';

// Without a graphics chip each page takes seconds to draw, and some tests open three.
test.describe.configure({ timeout: 120_000 });

// The brief for this site: mouse, touch and keyboard all work the ship, the opening plays on a first
// visit only and can be skipped, a first visit loads at most 350 KB, less motion means no flights and
// no game, and the plain page is there for whoever wants it.

const FIRST_VISIT_LIMIT = 350_000;

/** Opens a page with the ship drawn, also by a browser without a graphics chip. */
async function openShip(page: Page, path: string) {
  await page.goto(path);
  const drawing = page.locator('.site.drawing');
  const anyway = page.getByRole('button', { name: 'Show it anyway' });
  await expect(drawing.or(anyway)).toBeVisible();
  if (await anyway.isVisible()) await anyway.click();
  await expect(drawing).toBeVisible({ timeout: 40_000 });
  await firstPicture(page);
}

/**
 * The first picture takes seconds to draw without a graphics chip, and nothing on the page changes
 * before it is done. The frame after it comes only then.
 */
const firstPicture = (page: Page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
  });

/** Looks once, because the opening ends by itself and waiting would hide it. */
const isOpening = async (page: Page) => (await page.locator('.site.opening').count()) > 0;

const visited = (page: Page) => page.addInitScript(() => localStorage.setItem('visited', 'yes'));

/**
 * Lets a browser that draws with the processor say that it has a graphics chip. The site only offers
 * the ship to one without, and starts it in the lowest detail.
 */
const claimGraphicsChip = (page: Page) =>
  page.addInitScript(() => {
    const UNMASKED_RENDERER = 0x9246;
    const { prototype } = WebGL2RenderingContext;
    prototype.getParameter = new Proxy(Reflect.get(prototype, 'getParameter'), {
      apply: (real, gl, [name]) =>
        name === UNMASKED_RENDERER ? 'A graphics chip' : Reflect.apply(real, gl, [name]),
    });
  });

/**
 * Whether a flight began while `go` ran. The small ship on the timeline shows one, but only between
 * two of the timeline's own stops, so not on the way from home or a tool.
 */
async function sawFlight(page: Page, go: () => Promise<unknown>) {
  const marker = page.locator('.timeline-ship');
  await marker.evaluate(async (ship: SVGElement) => {
    // A changed wish for less motion reaches the page with its next frame.
    await new Promise(requestAnimationFrame);
    delete ship.dataset.flew;
    new MutationObserver(() => {
      if (ship.style.opacity === '1') ship.dataset.flew = 'yes';
    }).observe(ship, { attributes: true, attributeFilter: ['style'] });
  });
  await go();
  // A flight starts with the next frame, and these are more than enough of them.
  await page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
  });
  return (await marker.getAttribute('data-flew')) === 'yes';
}

/** Where a place on the glass, in its own units, is in the window. The ship's slow drift is left out. */
function inWindow(
  box: { x: number; y: number; width: number; height: number },
  x: number,
  y: number,
) {
  const aspect = box.width / box.height;
  const { at, up } = screenOf(1, 0);
  const across = ((x / 2200) * 2 - 1) * SCREEN_HALF[0];
  const above = (1 - (y / 1200) * 2) * SCREEN_HALF[1];
  let pointer: [number, number] = [0, 0];
  // The view leans a little towards the pointer, so where it is changes where the glass is.
  for (let round = 0; round < 4; round++) {
    const rest = { now: 0, apart: 0, layers: 0, game: 0, across: 0, lean: 0, shake: 0 };
    const view = { still: true, near: 1, turn: 0, tilt: 0, journey: 9, flightLean: 1, aspect };
    const pose = poseOf({ ...rest, ...view, pointer });
    const place = [at[0] + across, at[1] + above * up[1], at[2] + above * up[2]];
    const away = place.map((value, axis) => value - pose.eye[axis]!) as Vec3;
    const [right, top] = project(away, viewOf(pose), aspect);
    pointer = [right, -top];
  }
  const [left, down] = pointer.map((share) => (share + 1) / 2) as [number, number];
  return [box.x + left * box.width, box.y + down * box.height] as const;
}

/** Clicks the first of these places on the glass that can be pressed, once the ship is near. */
async function clickGlass(page: Page, places: [x: number, y: number][]) {
  const box = (await page.locator('canvas').boundingBox())!;
  // Few questions to the page, and no `hover`: each waits for a frame, and those are slow to draw on
  // a computer without a graphics chip.
  await expect(async () => {
    for (const [x, y] of places) {
      const at = inWindow(box, x, y);
      await page.mouse.move(...at);
      const cursor = await page.evaluate(() => document.querySelector('canvas')!.style.cursor);
      if (cursor !== 'pointer') continue;
      return page.mouse.click(...at);
    }
    throw new Error('Nothing here can be pressed.');
  }).toPass({ timeout: 30_000 });
}

test('plays the opening on a first visit only, and a key skips it', async ({ page }) => {
  await openShip(page, './');
  const skip = page.getByText('Click or press a key to skip');
  await expect(skip).toHaveClass(/\bon\b/);
  await page.keyboard.press('Space');
  await expect(page.locator('.site.opening')).toHaveCount(0);

  await openShip(page, './');
  expect(await isOpening(page)).toBe(false);
});

// Here and not with the pages, because the ship is most of it, and Firefox cannot draw the ship on a
// machine without a graphics chip.
test('loads no more than 350 KB on a first visit', async ({ page }) => {
  const sizes = new Map<string, Promise<number>>();
  page.on('response', (response) => {
    sizes.set(
      response.url(),
      response.body().then((body) => body.length),
    );
  });
  await openShip(page, './');
  await page.waitForLoadState('networkidle');
  expect([...sizes.keys()].join()).toMatch(/\/start-[^/]*\.js/);
  const total = (await Promise.all(sizes.values())).reduce((sum, size) => sum + size, 0);
  expect(total).toBeLessThanOrEqual(FIRST_VISIT_LIMIT);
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
  const { x, y } = plot(jobs.length - 1);
  await clickGlass(page, [[x, y]]);
  await expect(page).toHaveURL(new RegExp(`/${latestJob.slug}/$`));
});

test('starts the game when the visitor steers', async ({ page }) => {
  await visited(page);
  await openShip(page, './fly/');
  await expect(page.getByText('The first rock waits for you')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText(/of 20 dodged/)).toBeVisible();
});

test('takes a job advert, and shows what has focus', async ({ page }) => {
  await visited(page);
  await openShip(page, './match/');
  const missing = otherTools.find((tool) => !allTools.includes(tool));
  await page.getByLabel('Paste a job advert here').fill(`We use React, Go and ${missing}.`);
  await page.getByRole('button', { name: 'Check it' }).click();
  await expect(page.locator('#words')).toContainText('2 of 3 tools on your list');
  await expect(page).toHaveURL(/\/match\/$/);

  // The words lie behind the ship here, so what they have in focus is named over it.
  await openShip(page, './automattic/lcp-images/');
  await page.getByRole('slider').focus();
  await expect(page.locator('.stage').getByText('LCP images: move it')).toBeVisible();
  await openShip(page, './courseco/');
  await page.locator('#words').getByRole('link', { name: 'Kohana' }).focus();
  await expect(page.locator('.stage').getByText('Kohana')).toBeVisible();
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

test('brings the ship to a visitor who came to the plain page first', async ({ page }) => {
  await visited(page);
  await claimGraphicsChip(page);
  await page.goto('./plain/');
  await page.getByRole('button', { name: 'Bring the ship back' }).click();
  await expect(page.locator('.site.drawing')).toBeVisible({ timeout: 40_000 });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('has the words under the ship, worked by touch', async ({ page }) => {
    await visited(page);
    await openShip(page, './');
    const ship = (await page.locator('canvas').boundingBox())!;
    const words = (await page.locator('#words').boundingBox())!;
    expect(words.y).toBeGreaterThanOrEqual(ship.y + ship.height);
    await page.locator('#words').getByText('Mackessy').tap();
    await expect(page).toHaveURL(/\/mackessy\/$/);
    await expect(page.locator('#words h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  /** Shows the line between maths and picture. Returns its middle, and how to touch the page. */
  async function showLine(page: Page) {
    await visited(page);
    await openShip(page, './ship/');
    await page.getByRole('button', { name: 'see how it is drawn' }).tap();
    await expect(page.getByRole('slider', { name: 'Move the line' })).toHaveValue('33');
    const line = (await page.locator('.grip').boundingBox())!;
    const y = line.y + line.height / 2;
    const devtools = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...places: number[]) =>
      devtools.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: places.map((x, id) => ({ x, y, id })),
      });
    const isLine = (x: number) =>
      page.evaluate((at) => document.elementFromPoint(...at)!.matches('.grip'), [x, y] as const);
    return { middle: line.x + line.width / 2, touch, isLine };
  }

  // The brief asks that zoom works, also while the line between maths and picture covers the ship.
  for (const { where, onLine } of [
    { where: 'beside the line', onLine: false },
    { where: 'on the line', onLine: true },
  ]) {
    test(`grows with a pinch that begins ${where} across the ship`, async ({ page }) => {
      const { middle, touch, isLine } = await showLine(page);
      const first = onLine ? middle : middle + 40;
      expect(await isLine(first)).toBe(onLine);
      await touch('touchStart', first);
      await touch('touchStart', first, first + 50);
      for (let apart = 10; apart <= 100; apart += 10) {
        await touch('touchMove', first - apart / 2, first + 50 + apart);
      }
      await touch('touchEnd');
      await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBeGreaterThan(1.5);
    });
  }

  // The brief asks that touch and keyboard both work each control.
  test('moves the line with one finger, and on from there with the arrow keys', async ({
    page,
  }) => {
    const { middle, touch } = await showLine(page);
    const line = page.getByRole('slider', { name: 'Move the line' });
    await touch('touchStart', middle);
    for (let x = middle + 20; x < 286; x += 20) await touch('touchMove', x);
    await touch('touchMove', 286);
    await touch('touchEnd');
    // The line's middle goes from 13 to 377 pixels, and 286 is three quarters of the way.
    await expect(line).toHaveValue('75');
    await page.keyboard.press('ArrowLeft');
    await expect(line).toHaveValue('74');
  });

  test('keeps the timeline clear of the game, from its start to its end', async ({ page }) => {
    await visited(page);
    await openShip(page, './fly/');
    const isClear = async () => {
      const game = (await page.locator('.flight').boundingBox())!;
      const timeline = (await page.locator('.timeline').boundingBox())!;
      return game.y + game.height <= timeline.y;
    };
    await expect(page.getByText('The first rock waits for you')).toBeVisible();
    expect(await isClear()).toBe(true);
    await page.getByRole('button', { name: 'Steer left' }).tap();
    await expect(page.getByText(/of 20 dodged/)).toBeVisible();
    expect(await isClear()).toBe(true);
    await expect(page.getByRole('button', { name: 'Fly again' })).toBeVisible({ timeout: 80_000 });
    expect(await isClear()).toBe(true);
    await page.locator('.timeline').getByText('Mackessy').tap();
    await expect(page).toHaveURL(/\/mackessy\/$/);
  });

  test('draws less when frames are slow, and nothing out of view', async ({ page }) => {
    await visited(page);
    await claimGraphicsChip(page);
    await page.addInitScript(() => {
      const drawn = { frames: 0, width: 0 };
      Object.assign(window, { drawn });
      const { prototype } = WebGL2RenderingContext;
      const spyOn = (name: 'viewport' | 'drawArrays', note: (values: number[]) => void) => {
        const spied = new Proxy(Reflect.get(prototype, name), {
          apply(real, gl: WebGL2RenderingContext, values: number[]) {
            // The last pass of a frame is the one that goes to the page, not to a texture.
            const isLast = !gl.getParameter(gl.FRAMEBUFFER_BINDING);
            if (name === 'viewport' || isLast) note(values);
            return Reflect.apply(real, gl, values) as unknown;
          },
        });
        Object.assign(prototype, { [name]: spied });
      };
      let sizes: number[] = [];
      spyOn('viewport', ([, , width]) => (sizes = [...sizes.slice(-1), width!]));
      spyOn('drawArrays', () => {
        drawn.frames++;
        // The scene is the pass before the last, in the detail this computer can keep up with.
        drawn.width = sizes[0]!;
      });
      // Each frame says that it came 60 milliseconds after the last, however fast this computer is.
      const next = requestAnimationFrame.bind(window);
      let time = performance.now();
      window.requestAnimationFrame = (draw) => next(() => draw((time += 60)));
    });
    const drawn = () =>
      page.evaluate(() => (window as unknown as { drawn: Record<string, number> }).drawn);
    await openShip(page, './help/');
    await expect.poll(async () => (await drawn()).frames).toBeGreaterThan(5);
    const first = (await drawn()).width!;
    await expect
      .poll(async () => (await drawn()).width, { timeout: 60_000 })
      .toBeLessThan(first / 2);

    const drawsOn = async () => {
      const { frames } = await drawn();
      await page.waitForTimeout(600);
      return (await drawn()).frames! > frames!;
    };
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(drawsOn).toBe(false);
    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(drawsOn).toBe(true);
  });
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('opens every link on the glass', async ({ page, context }) => {
    test.setTimeout(180_000);
    await context.route(
      (url) => url.hostname !== 'localhost',
      (route) => route.fulfill({ body: 'Elsewhere' }),
    );
    const opens = async (places: [number, number][], address: string) => {
      const [opened] = await Promise.all([context.waitForEvent('page'), clickGlass(page, places)]);
      await expect(opened).toHaveURL(new URL(address).href);
      await opened.close();
    };
    const inList = (y: number): [number, number][] => [[MARGIN + 60, y]];
    await openShip(page, './projects/');
    for (const [row, address] of destinations['projects/'].entries()) {
      await opens(inList(535 + row * 92), address);
    }
    await goTo(page, 'links/');
    for (const [row, address] of destinations['links/'].entries()) {
      await opens(inList(535 + row * 104), address);
    }

    // A piece of work has its link after its other buttons, so it is the first from the right.
    const fromTheRight = Array.from({ length: 14 }, (_, at): [number, number] => [
      2060 - at * 140,
      985,
    ]);
    for (const path of ['automattic/jetpack-boost/', 'automattic/lcp-images/'] as const) {
      await goTo(page, path);
      await opens(fromTheRight, destinations[path][0]!);
    }

    // Last, because the CV opens in place of the site.
    await goTo(page, 'links/');
    const cv = page.waitForRequest(/\/cv\/sarsfield-liam-cv\.pdf$/);
    await clickGlass(page, inList(743));
    await cv;
  });

  test('has no opening, no flights and no game', async ({ page }) => {
    await openShip(page, './');
    expect(await isOpening(page)).toBe(false);
    await expect(page.getByRole('link', { name: 'fly it yourself' })).toBeHidden();
    // The same way there and back, first without motion and then with it.
    await openShip(page, './mackessy/');
    const pressStop = (stop: string) => () =>
      page.locator('.timeline').getByText(stop).press('Enter');
    expect(await sawFlight(page, pressStop('CourseCo'))).toBe(false);
    await expect(page).toHaveURL(/\/courseco\/$/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await sawFlight(page, pressStop('Mackessy'))).toBe(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openShip(page, './fly/');
    await expect(page.getByText('This game is off')).toBeAttached();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.site.flying')).toHaveCount(0);
  });

  test('ends a game that is going on, and brings it back', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await visited(page);
    await openShip(page, './fly/');
    const start = page.getByText('The first rock waits for you');
    await expect(start).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByText(/of 20 dodged/)).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.site.flying')).toHaveCount(0);
    await expect(page.getByText('This game is off')).toBeAttached();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(start).toBeVisible();
  });
});
