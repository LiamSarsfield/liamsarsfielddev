import * as words from '../content';
import { allTools, jobBy, latestJob, slugOf, workBy, years } from './lookup';

export type Route =
  | { page: 'home' }
  | { page: 'job'; job: string }
  | { page: 'work'; job: string; work: string }
  | { page: 'next' }
  | { page: 'tools' }
  | { page: 'tool'; tool: string }
  | { page: 'compare'; from: string; to: string }
  | { page: 'projects' }
  | { page: 'info' }
  | { page: 'links' }
  | { page: 'help' }
  /** The ship taken apart: this website, or one job's tools. */
  | { page: 'ship'; job?: string }
  | { page: 'follow'; subject: string }
  | { page: 'match' }
  | { page: 'quiz' }
  | { page: 'fly' }
  | { page: 'plain' }
  | { page: 'unknown'; typed: string };

export type PageName = Route['page'];

const single = {
  home: '/',
  next: '/next/',
  tools: '/tools/',
  projects: '/projects/',
  info: '/info/',
  links: '/links/',
  help: '/help/',
  match: '/match/',
  quiz: '/find-the-biggest/',
  fly: '/fly/',
  plain: '/plain/',
} satisfies Partial<Record<PageName, string>>;

type SinglePage = keyof typeof single;

export function pathOf(route: Route): string {
  switch (route.page) {
    case 'job':
      return `/${route.job}/`;
    case 'work':
      return `/${route.job}/${route.work}/`;
    case 'tool':
      return `/tools/${slugOf(route.tool)}/`;
    case 'compare':
      return `/compare/${route.from}/${route.to}/`;
    case 'ship':
      return route.job ? `/ship/${route.job}/` : '/ship/';
    case 'follow':
      return `/follow/${route.subject}/`;
    case 'unknown':
      return `/help/?typed=${encodeURIComponent(route.typed)}`;
    default:
      return single[route.page];
  }
}

/** Reads an address inside the site, without the folder the site is published in. */
export function routeOf(path: string, search = ''): Route {
  const typed = new URLSearchParams(search).get('typed');
  const [first = '', second = '', third = '', ...rest] = path.split('/').filter(Boolean);
  const unknown: Route = { page: 'unknown', typed: '' };
  if (rest.length) return unknown;
  if (first === 'help' && !second && typed) return { page: 'unknown', typed: typed.slice(0, 24) };

  if (!second) {
    const page = (Object.keys(single) as SinglePage[]).find(
      (name) => single[name] === (first ? `/${first}/` : '/'),
    );
    if (page) return { page };
    if (first === 'ship') return { page: 'ship' };
    return jobBy(first) ? { page: 'job', job: first } : unknown;
  }
  if (first === 'compare') {
    return jobBy(second) && jobBy(third) && second !== third
      ? { page: 'compare', from: second, to: third }
      : unknown;
  }
  if (third) return unknown;
  if (first === 'tools') {
    const tool = allTools.find((name) => slugOf(name) === second);
    return tool ? { page: 'tool', tool } : unknown;
  }
  if (first === 'ship') return jobBy(second) ? { page: 'ship', job: second } : unknown;
  if (first === 'follow') {
    return words.subjects.some((subject) => subject.slug === second)
      ? { page: 'follow', subject: second }
      : unknown;
  }
  return workBy(first, second) ? { page: 'work', job: first, work: second } : unknown;
}

export function allRoutes(): Route[] {
  const slugs = words.jobs.map((job) => job.slug);
  return [
    ...(Object.keys(single) as SinglePage[]).map((page): Route => ({ page })),
    ...slugs.map((job): Route => ({ page: 'job', job })),
    ...words.jobs.flatMap((job) =>
      job.work.map((work): Route => ({ page: 'work', job: job.slug, work: work.slug })),
    ),
    ...allTools.map((tool): Route => ({ page: 'tool', tool })),
    { page: 'ship' },
    ...slugs.map((job): Route => ({ page: 'ship', job })),
    ...words.subjects.map((subject): Route => ({ page: 'follow', subject: subject.slug })),
    ...slugs.flatMap((from) =>
      slugs.filter((to) => to !== from).map((to): Route => ({ page: 'compare', from, to })),
    ),
  ];
}

export function headingOf(route: Route): string {
  switch (route.page) {
    case 'home':
    case 'plain':
      return words.site.name;
    case 'job':
      return jobBy(route.job)!.name;
    case 'work': {
      const work = workBy(route.job, route.work)!;
      return work.title ?? work.name;
    }
    case 'next':
      return words.next.title;
    case 'tools':
      return words.tools.title;
    case 'tool':
      return route.tool;
    case 'compare':
      return words.ui.span(jobBy(route.from)!.name, jobBy(route.to)!.name);
    case 'projects':
      return words.projects.title;
    case 'info':
      return words.info.title;
    case 'links':
      return words.linksPage.title;
    case 'help':
      return words.help.title;
    case 'ship':
      return route.job ? jobBy(route.job)!.name : words.ship.title;
    case 'follow':
      return words.subjects.find((subject) => subject.slug === route.subject)!.name;
    case 'match':
      return words.match.title;
    case 'quiz':
      return words.quiz.title.join(' ');
    case 'fly':
      return words.flight.title;
    case 'unknown':
      return words.unknown.title;
  }
}

export function titleOf(route: Route): string {
  if (route.page === 'home') return words.site.title;
  let heading = route.page === 'plain' ? words.about.plain : headingOf(route);
  if (route.page === 'work') heading = words.about.at(heading, jobBy(route.job)!.name);
  if (route.page === 'ship' && route.job) heading = words.about.shipJob(heading);
  return words.about.title(heading);
}

export function descriptionOf(route: Route): string {
  switch (route.page) {
    case 'job': {
      const job = jobBy(route.job)!;
      return `${job.role}, ${years(job)}. ${job.work.map((work) => work.name).join(', ')}.`;
    }
    case 'work':
      return workBy(route.job, route.work)!.points.join(' ');
    case 'tool':
      return words.about.tool(route.tool);
    case 'tools':
      return words.about.tools;
    case 'ship':
      return route.job ? words.about.shipJobAbout(jobBy(route.job)!.name) : words.about.ship;
    case 'fly':
      return words.flight.about;
    case 'quiz':
      return words.quiz.about;
    case 'match':
      return `${words.match.ask} ${words.match.private}`;
    case 'projects':
      return words.sideProjects.map((side) => `${side.name}: ${side.about}.`).join(' ');
    default:
      return words.site.description;
  }
}

/** The stop on the timeline a page belongs to, or nothing when it belongs to none. */
export function stopOf(route: Route): string | undefined {
  switch (route.page) {
    case 'job':
    case 'work':
      return route.job;
    case 'home':
    case 'next':
      return route.page;
    case 'quiz':
    case 'fly':
      return latestJob.slug;
    default:
      return undefined;
  }
}
