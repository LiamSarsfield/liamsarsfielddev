import { beforeAll, describe, expect, it } from 'vitest';
import { help, jobs } from '../content';
import { renderPages } from '../entry-server';
import { interpret } from '../site/commands';
import { pathOf } from '../site/routes';

// The brief for this site: every word is in the HTML before scripts run, and every command has a
// button. These read the HTML as it is served.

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

describe('the served pages', () => {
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

  it('lead to each other, so no page has to be typed', () => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    const linked = [...pages.values()].flatMap((page) =>
      [...page.querySelectorAll('a')].map((link) => link.getAttribute('href')),
    );
    const pressed = jobs
      .flatMap((job) => job.work.flatMap((work) => work.example?.controls ?? []))
      .map((control) => ('command' in control ? interpret(control.command) : undefined))
      .map((command) => command && 'go' in command && base + pathOf(command.go));
    const reached = new Set<unknown>([...linked, ...pressed]);
    const unreached = [...pages.keys()].filter((path) => !reached.has(base + path));
    // Any two jobs can be compared by typing. The button on the help page compares two of them.
    expect(unreached.filter((path) => !path.startsWith('/compare/'))).toEqual([]);
  });

  it('have a button for every command', () => {
    const buttons = [...pages.get('/help/')!.querySelectorAll('main button')];
    expect(buttons.map((button) => button.firstChild?.textContent?.trim())).toEqual(
      help.rows.map(([word]) => word),
    );
  });
});
