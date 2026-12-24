import { describe, expect, it } from 'vitest';
import {
  chartTools,
  home,
  jobs,
  layers,
  quiz,
  sideProjects,
  subjects,
  type Work,
} from '../content';
import { jobLayouts } from '../ship/glass/jobLayouts';
import { scenes } from '../ship/scenes';
import { toolsOf, workBy } from '../site/lookup';

// The brief for this site: anyone can add a job to `content.ts`, and a test fails if it is incomplete.

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const everyWork = jobs.flatMap((job) =>
  job.work.map((work): [string, Work] => [`${job.name}, ${work.name}`, work]),
);

const words: unknown = expect.any(String);
const emptyWords = (value: unknown, path = ''): string[] => {
  if (typeof value === 'string') return value.trim() ? [] : [path];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, item]) => emptyWords(item, `${path}/${key}`));
};

describe.each(jobs.map((job) => [job.name, job] as const))('%s', (_, job) => {
  it('has every part of a job', () => {
    expect(emptyWords(job)).toEqual([]);
    expect(job).toMatchObject({ name: words, role: words, tour: words });
    expect(job.slug).toMatch(SLUG);
    expect(job.tools.length).toBeGreaterThan(0);
    expect(job.work.length).toBeGreaterThan(0);
    expect(job.from).toSatisfy(Number.isInteger);
    if (job !== jobs.at(-1)) {
      expect(job.to).toSatisfy(Number.isInteger);
      expect(job.to).toBeGreaterThanOrEqual(job.from);
    }
    expect(Object.keys(jobLayouts)).toContain(job.layout);
  });

  it('lists each tool once', () => {
    expect(new Set(toolsOf(job)).size).toBe(toolsOf(job).length);
  });
});

describe.each(everyWork)('%s', (_, work) => {
  it('has an address, points and working links', () => {
    expect(work).toMatchObject({ name: words, summary: words });
    expect(work.slug).toMatch(SLUG);
    expect(work.points.length).toBeGreaterThan(0);
    for (const link of work.links ?? []) expect(link.href).toMatch(/^(https:\/\/|\/)/);
  });

  it.runIf(work.example)('has a caption for each step, and a name for each label', () => {
    const { scene, controls, captions, labels = {} } = work.example!;
    const steps = controls.flatMap((control) => ('step' in control ? [control.step] : []));
    if (controls.length) expect(captions.length).toBeGreaterThan(0);
    if (captions.length > 1) expect(captions.length).toBeGreaterThan(Math.max(0, ...steps));
    expect(Object.keys(labels)).toEqual(
      expect.arrayContaining(Object.keys(scenes[scene].labels ?? {})),
    );
  });
});

describe('the jobs together', () => {
  it('run from the oldest to where I work now', () => {
    expect(jobs.map((job) => job.from)).toEqual(jobs.map((job) => job.from).sort((a, b) => a - b));
    expect(jobs.filter((job) => job.to === null)).toEqual([jobs.at(-1)]);
  });

  it('each have their own address', () => {
    const slugs = jobs.map((job) => job.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const job of jobs) {
      expect(new Set(job.work.map((work) => work.slug)).size).toBe(job.work.length);
    }
  });

  it('are what the first page, the quiz, the subjects, the chart and the layers name', () => {
    const used = new Set([...jobs.flatMap(toolsOf), ...sideProjects.flatMap((side) => side.tools)]);
    const named = [home.leadWork, quiz.leadsTo, ...subjects.flatMap(({ work }) => work)];
    for (const [job, slug] of named) expect(workBy(job, slug)?.slug).toBe(slug);
    for (const tool of [...chartTools, ...layers.flatMap((layer) => layer.tools)]) {
      expect(used).toContain(tool);
    }
  });
});
