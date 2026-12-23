import { beforeAll, describe, expect, it } from 'vitest';
import { help, jobs } from '../content';
import { renderPages } from '../entry-server';
import { interpret } from '../site/commands';
import { pathOf } from '../site/routes';

// The brief for this site: every word is in the HTML before scripts run, and every command has a
// button. These read what `renderPages` makes, which `scripts/prerender.js` then writes into files.

const pages = new Map<string, Document>();
const heads: { title: string; description: string }[] = [];

const wordsOf = (page: Document | undefined, part: string) =>
  page?.querySelector(part)?.textContent.replace(/\s+/g, ' ') ?? '';

beforeAll(async () => {
  for (const { path, html, title, description } of await renderPages()) {
    pages.set(path, new DOMParser().parseFromString(html, 'text/html'));
    heads.push({ title, description });
  }
});

describe('the rendered pages', () => {
  it.each(jobs.flatMap((job) => job.work.map((work) => [job.name, work.name, job, work] as const)))(
    'hold the words of %s, %s',
    (_, __, job, work) => {
      const page = wordsOf(pages.get(`/${job.slug}/${work.slug}/`), 'main');
      const jobPage = wordsOf(pages.get(`/${job.slug}/`), 'main');
      const plain = wordsOf(pages.get('/plain/'), '.plain');
      for (const point of work.points) {
        expect(page).toContain(point);
        expect(plain).toContain(point);
      }
      expect(jobPage).toContain(work.name);
      if (!work.result) return;
      for (const words of [page, plain]) {
        expect(words).toContain(`${work.result.figure} ${work.result.meaning}`);
      }
    },
  );

  it('have a title of their own and a description', () => {
    expect(new Set(heads.map((head) => head.title)).size).toBe(heads.length);
    expect(heads.filter((head) => head.description.length < 20)).toEqual([]);
  });

  it('lead to each other from the first one, so no page has to be typed', () => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    const pressed = (typed: string) => {
      const command = interpret(typed);
      return command && 'go' in command ? [pathOf(command.go)] : [];
    };
    const buttons = new Map([
      ['/help/', help.rows.flatMap(([word]) => pressed(word))],
      ...jobs.flatMap((job) =>
        job.work.map((work): [string, string[]] => [
          pathOf({ page: 'work', job: job.slug, work: work.slug }),
          (work.example?.controls ?? []).flatMap((item) =>
            'command' in item ? pressed(item.command) : [],
          ),
        ]),
      ),
    ]);
    const reached = new Set(['/']);
    for (const path of reached) {
      const links = [...(pages.get(path)?.querySelectorAll('a') ?? [])];
      for (const link of links) reached.add(link.getAttribute('href')!.replace(base, ''));
      for (const to of buttons.get(path) ?? []) reached.add(to);
    }
    expect([...pages.keys()].filter((path) => !reached.has(path))).toEqual([]);
  });

  it('have a button for every command', () => {
    const buttons = [...pages.get('/help/')!.querySelectorAll('main button')];
    expect(buttons.map((button) => button.firstChild?.textContent?.trim())).toEqual(
      help.rows.map(([word]) => word),
    );
  });

  it('link to every project, and to everywhere else it can be found', () => {
    const projects = [
      'https://github.com/LiamSarsfield/liamsarsfielddev',
      'https://www.claimlink.net',
      'https://auxion.net',
      'https://github.com/LiamSarsfield/checkers-bot',
      'https://discord.gg/RnAv9ZwPMY',
      'https://github.com/LiamSarsfield/Web-Project',
    ];
    for (const path of ['/projects/', '/plain/']) {
      const links = [...pages.get(path)!.querySelectorAll('main a[target="_blank"]')];
      expect(links.map((link) => link.getAttribute('href'))).toEqual(
        expect.arrayContaining(projects),
      );
    }
  });
});
