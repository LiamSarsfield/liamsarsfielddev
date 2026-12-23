// Writes every page as its own HTML file, so its words are there before any script runs.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderNotFound, renderPages, shareAlt, url } from '../dist/server/entry-server.js';

const out = fileURLToPath(new URL('../dist/spa/', import.meta.url));
const template = await readFile(join(out, 'index.html'), 'utf8');
const manifest = JSON.parse(await readFile(join(out, '.vite/manifest.json'), 'utf8'));
const base = template.match(/href="(.*)favicon\.svg"/)[1];

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const fonts = Object.values(manifest)
  .flatMap((chunk) => chunk.assets ?? [])
  .concat(Object.values(manifest).map((chunk) => chunk.file))
  .filter((file) => file.endsWith('.woff2'));
const preloads = [...new Set(fonts)].map(
  (file) => `<link rel="preload" href="${base}${file}" as="font" type="font/woff2" crossorigin />`,
);
// The ship is only fetched where it can be drawn, so this waits for the check in the page's head.
const ship = base + manifest['src/ship/start.ts'].file;
const preloadShip = `<script>
if (document.documentElement.classList.contains('ship')) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: '${ship}' }));
}
</script>`;

function fill({ path, title, description, html }, { listed }) {
  const address = url + path;
  const head = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    listed
      ? `<link rel="canonical" href="${address}" />`
      : '<meta name="robots" content="noindex" />',
    '<meta property="og:type" content="website" />',
    `<meta property="og:url" content="${address}" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:image" content="${url}/share.jpg" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${escape(shareAlt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    ...preloads,
  ];
  return template
    .replace('<!--head-->', () => head.join('\n    '))
    .replace('</head>', () => `${preloadShip}\n  </head>`)
    .replace('<div id="app"><!--app-->', () => `<div id="app" data-path="${path}">${html}`);
}

async function write(file, text) {
  const target = join(out, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, text);
}

const pages = await renderPages();
for (const page of pages) await write(`${page.path}index.html`, fill(page, { listed: true }));
await write('404.html', fill(await renderNotFound(), { listed: false }));
await write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(({ path }) => `  <url><loc>${url}${path}</loc></url>`).join('\n')}
</urlset>
`,
);
await rm(join(out, '.vite'), { recursive: true });
console.log(`${pages.length} pages written`);
