import type { Page } from '@playwright/test';

/** Goes there as the back button would, which is quicker than loading each page again. */
export async function goTo(page: Page, path: string) {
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
