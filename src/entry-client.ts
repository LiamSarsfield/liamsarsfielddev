import './styles/base.css';
import './styles/words.css';
import './styles/plain.css';
import './styles/ship.css';
import { createSSRApp } from 'vue';
import SiteApp from './components/SiteApp.vue';
import { routeOf } from './site/routes';
import { createSite, siteKey } from './site/site';

const root = document.getElementById('app')!;

// The old site kept its one page behind a `#`.
if (location.hash.startsWith('#/')) history.replaceState(null, '', location.pathname);

// The first draw has to match the served page. `SiteApp` then follows the real address.
const site = createSite(routeOf(root.dataset.path ?? '/'), import.meta.env.BASE_URL);
createSSRApp(SiteApp).provide(siteKey, site).mount(root);
