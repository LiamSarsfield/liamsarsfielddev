# liamsarsfield.dev

https://liamsarsfield.dev

My website, as a laptop-shaped ship in space. Each job is a planet, and each piece of work has a
small working example. Without WebGL, or on the plain page, it is the same words on paper.

It is built with [Vue 3](https://vuejs.org), TypeScript and [Vite](https://vite.dev). The ship is
drawn by shaders with no 3D library and no 3D model.

## Change the words

Every word is in [`src/content.ts`](src/content.ts). To add a job or a piece of work, add it there.
[AGENTS.md](AGENTS.md) has the steps, so you can also ask a coding agent to do it. `yarn test` fails
if a job is incomplete.

## Development

It needs Node 20.19 or later and Yarn 1.

```bash
yarn install
yarn dev            # a server that reloads as you edit
yarn typecheck
yarn lint
yarn test           # unit tests, in about two seconds
yarn build          # writes every page to dist/spa
yarn preview        # serves dist/spa
yarn test:browser   # tries dist/spa in Chrome, Firefox and WebKit
```

The browser tests need their browsers once: `yarn playwright install chromium firefox webkit`.

## How it is published

`.github/workflows/deploy.yml` runs on each push to `main`. It builds the site with Node 20 and
publishes `dist/spa` to GitHub Pages. `.github/workflows/check.yml` runs the tests on each pull
request.

The site is built for the folder `/liamsarsfielddev/` unless `PUBLIC_PATH` says otherwise. The
site's own domain needs `PUBLIC_PATH=/`, which the deploy workflow reads from a variable of the
`github-pages` environment.

## Licences

The fonts are Azeret Mono, B612 Mono and Big Shoulders Display, cut down to the letters the site
uses. All three have the SIL Open Font License, in [`public/licences`](public/licences).
