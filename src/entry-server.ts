import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import SiteApp from './components/SiteApp.vue';
import { site as about } from './content';
import { allRoutes, descriptionOf, pathOf, titleOf, type Route } from './site/routes';
import { createSite, siteKey } from './site/site';

export interface Page {
  path: string;
  title: string;
  description: string;
  html: string;
}

const NOT_FOUND: Route = { page: 'unknown', typed: '' };

async function pageOf(route: Route, path: string): Promise<Page> {
  const site = createSite(route, import.meta.env.BASE_URL);
  const html = await renderToString(createSSRApp(SiteApp).provide(siteKey, site));
  return { path, title: titleOf(route), description: descriptionOf(route), html };
}

export const { url, shareAlt } = about;

export const renderPages = () =>
  Promise.all(allRoutes().map((route) => pageOf(route, pathOf(route))));

export const renderNotFound = () => pageOf(NOT_FOUND, '/404/');
