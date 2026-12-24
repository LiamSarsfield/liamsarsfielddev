# Repository Guidelines

## What this is

A portfolio as a laptop-shaped ship in space. Vue 3 renders the words, and WebGL2 shaders draw the
ship. Every page is written to its own HTML file at build time, so its words are there before any
script runs.

## Change the words

Every word on the site lives in `src/content.ts`. Never write a word a visitor reads anywhere else.
Only add facts that Liam gave: ask when a number, a date or a tool is missing.

### Add a job

1. Add an object to the end of `jobs` in `src/content.ts`. The `Job` type says what each field is.
   For `layout`, `ledger` is ready-made and fits any job.
2. Give the job that was the latest its end year in `to`. Only the last job has `to: null`.
3. Give each piece of work a `slug`, `name`, `summary` and `points`. `result`, `links` and `example`
   are optional. Without an `example` its page shows the words alone.
4. Update what else names the latest job: `site`, `home`, `info`, and `subjects` if it fits one.
5. If a tool is new, add it to a layer in `layers`, and to `chartTools` if it belongs in the chart.
   Add other spellings of it to `toolAliases`. Remove it from `otherTools` if it is there.
6. Run `yarn test`. It fails if a part of the job is missing.
7. Run `yarn build && yarn preview`, and look at the job's pages.

The timeline, addresses, plain page, tools pages and "play my career" follow by themselves. A new
job gets a ready-made planet. To design one, add it to `drawn` in `src/ship/worlds.ts`.

### Add an example

A piece of work can use a drawing from `src/ship/scenes.ts`: `example.scene` is its name. A new
drawing needs three things: a name and place in `scenes.ts`, a branch with its `id` in
`src/ship/shaders/examples.glsl`, and its captions in `content.ts`.

## Project structure

- `src/content.ts`: the words.
- `src/site`: addresses, typed commands and what the visitor has done. No drawing, no DOM.
- `src/components`: the page. `words/` has one component for each kind of page.
- `src/ship`: the drawn ship. `start.ts` begins it, `ship.ts` decides each frame, `glass/` writes
  its screen, `gl/` talks to WebGL and `shaders/` draws.
- `src/styles`: `ship.css` needs the ship, `plain.css` is the plain page.
- `scripts`: `prerender.js` writes the pages, `glsl.ts` packs the shaders.
- `public`: copied as it is. `tests`: browser tests.

## Keep these true

- `vue` is the only dependency that is sent to visitors. A first visit loads at most 350,000 bytes
  before compression, and a browser test measures it.
- The site works without the ship. `SiteState` in `src/site/site.ts` holds everything, and the ship
  only draws it.
- Every command that can be typed has a button, and typing is never needed.
- With reduced motion there are no flights and no game, also when a visitor turns it on halfway.
  Read `state.still`, and change it with `setStill`.
- What needs the ship or motion is hidden without it, with the classes `needs-ship` and
  `needs-motion`.
- On a wide window the words lie hidden behind the ship. A control there needs a `data-key` with a
  twin on the glass, which gets a ring while the control has the focus. Without a twin its name is
  shown over the ship. `src/ship/focus.ts` reads the control anew for each frame.
- Text keeps a contrast of at least 4.5 to 1.
- In a shader, keep `dFdx`, `dFdy` and `fwidth` outside branches. A shader has to compile in a
  fraction of a second, so give a new drawing its own `id` and it is compiled only when needed.

## Commands

`yarn dev`, `yarn typecheck`, `yarn lint`, `yarn test`, `yarn build`, `yarn test:browser` (needs a
build) and `yarn format`. Development packages have to install on Node 20, which publishes the site.
`package.json` therefore holds `@axe-core/playwright` and `@vue/test-utils` below their newest
versions. After a change to `yarn.lock`, run `yarn install --frozen-lockfile` with Node 20.

## Coding style

Prettier and ESLint decide the style. Components are PascalCase, with template, script, then style.
Name things in plain words. Write a comment only for what the code cannot show, such as a unit, an
order that matters or a browser's fault.

## Testing

Unit tests are in `__tests__` beside their source. Browser tests are in `tests`, and run against the
built site. A machine without a graphics chip is offered the words first, so those tests press "Show
it anyway".

## Commits and pull requests

Use short, action-first subjects with a capital and no full stop, such as "Fix chip behaviour and
styling". A pull request says what changes for visitors, with pictures of any page that looks
different. A push to `main` publishes the site.
