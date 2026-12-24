import {
  compare,
  info,
  jobs,
  layers,
  sideProjects,
  tools,
  ui,
  type Job,
  type Link,
  type Work,
} from '../content';

export const latestJob = jobs[jobs.length - 1]!;

export const jobBy = (slug: string): Job | undefined => jobs.find((job) => job.slug === slug);

export const workBy = (job: string, work: string): Work | undefined =>
  jobBy(job)?.work.find((item) => item.slug === work);

export const years = (job: Job) => ui.span(job.from, job.to ?? ui.now);

export const toolsOf = (job: Job) => [...job.tools, ...job.otherTools];

export const usedAt = (job: Job, tool: string) => toolsOf(job).includes(tool);

export const jobTools = [...new Set(jobs.flatMap(toolsOf))];

/** Every tool with a page of its own. */
export const allTools = [...new Set([...jobTools, ...sideProjects.flatMap((side) => side.tools)])];

/** Each side project's links, one after the other. */
export const projectLinks: Link[] = sideProjects.flatMap(({ links = [], ...project }) => [
  project,
  ...links,
]);

export const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const resultLine = (work: Work) =>
  work.result ? `${work.result.figure} ${work.result.meaning}` : '';

/** An address that starts with `/` is a file of this site, which may be published in a folder. */
export const fileHref = (href: string, base: string) =>
  href.startsWith('/') ? base.replace(/\/$/, '') + href : href;

/** What changed in the listed tools from one job to another. */
export const differences = (from: Job, to: Job) => [
  { name: compare.added, tools: toolsOf(to).filter((tool) => !usedAt(from, tool)) },
  { name: compare.kept, tools: toolsOf(to).filter((tool) => usedAt(from, tool)) },
  { name: compare.dropped, tools: toolsOf(from).filter((tool) => !usedAt(to, tool)) },
];

/** Two jobs to compare, once one of them is changed. Picking the other one swaps the two. */
export const pairWith = (
  { from, to }: { from: string; to: string },
  side: 'from' | 'to',
  job: string,
) => {
  if (side === 'from') return { from: job, to: job === to ? from : to };
  return { from: job === from ? to : from, to: job };
};

export const infoRows = (speed: string) =>
  Object.entries(info.rows).map(([key, [name = '', value = '']]) => ({
    key,
    name,
    value:
      key === 'tools' ? `${allTools.length} ${value}` : key === 'page' && speed ? speed : value,
  }));

export interface ShownLayer {
  name: string;
  about: string;
  tools: string[];
  /** Nothing to show here, so it is drawn faint. */
  empty: boolean;
}

/** What is inside the ship: this website, or the tools of one job. */
export const layersOf = (job?: Job): ShownLayer[] =>
  layers.map((layer) => {
    if (!job) {
      const [name = '', about = ''] = layer.site;
      return { name, about, tools: [], empty: about.startsWith('None') };
    }
    const used = layer.tools.filter((tool) => usedAt(job, tool));
    return {
      name: layer.name,
      about: used.length ? layer.about : tools.noneInLayer,
      tools: used,
      empty: !used.length,
    };
  });
