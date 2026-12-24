import { jobs, subjects, toolAliases } from '../content';
import { allTools, latestJob } from './lookup';
import type { Route } from './routes';

/** Things the ship does without going to another page. */
export type Deed = 'xray' | 'request' | 'trace' | 'apart' | 'out' | 'play' | 'boostOff' | 'boostOn';

export type Command =
  | { go: Route }
  | { do: Deed }
  /** A job advert or a list of tools, to compare with mine. */
  | { match: string };

const page = (name: 'home' | 'help' | 'next' | 'tools' | 'info' | 'projects' | 'links') => ({
  go: { page: name } satisfies Route,
});

const table: [string, Command][] = [
  ['home whoami ls clear cd back', page('home')],
  ['help ?', page('help')],
  ['next blackhole future', page('next')],
  ['tools skills', page('tools')],
  ['info neofetch about', page('info')],
  ['projects side sideprojects', page('projects')],
  ['links cv github linkedin contact', page('links')],
  ['biggest findthebiggest', { go: { page: 'quiz' } }],
  ['ship stack openship site', { go: { page: 'ship' } }],
  ['plain text print off', { go: { page: 'plain' } }],
  [
    'fly dodge f1 race flyit flyityourself game rocks asteroids invaders spaceinvaders shoot',
    { go: { page: 'fly' } },
  ],
  ['shops', { go: { page: 'follow', subject: 'online-shops' } }],
  ['play tour', { do: 'play' }],
  ['xray maths', { do: 'xray' }],
  ['request send', { do: 'request' }],
  ['trace', { do: 'trace' }],
  ['apart takeapart sudo', { do: 'apart' }],
  ['out exit space', { do: 'out' }],
  ['boostoff', { do: 'boostOff' }],
  ['boost booston', { do: 'boostOn' }],
];

const squash = (text: string) => text.toLowerCase().replace(/[ .,_-]/g, '');

const commands = new Map<string, Command>([
  ...subjects.map(({ slug, name }): [string, Command] => [
    squash(name),
    { go: { page: 'follow', subject: slug } },
  ]),
  ...table.flatMap(([names, command]) =>
    names.split(' ').map((name): [string, Command] => [name, command]),
  ),
]);

export const findJob = (typed: string) => {
  const name = squash(typed);
  return jobs.find(
    (job) =>
      squash(job.name) === name ||
      job.alsoTyped?.includes(name) ||
      (name.length > 2 && squash(job.name).startsWith(name)),
  );
};

const findTool = (typed: string) =>
  allTools.find((tool) =>
    [tool, ...(toolAliases[tool] ?? [])].some((name) => squash(name) === typed),
  );

const everyWork = jobs.flatMap((job) =>
  job.work.map((work) => ({
    route: { page: 'work', job: job.slug, work: work.slug } satisfies Route,
    name: squash(work.name),
    words: [...work.name.split(' '), ...(work.alsoTyped ?? [])].map(squash),
  })),
);

function findWork(typed: string): Route | undefined {
  if (typed.length < 2) return undefined;
  const found =
    everyWork.find((work) => work.name === typed) ??
    everyWork.find(
      (work) =>
        work.name.startsWith(typed) ||
        work.words.some((word) => word === typed || (typed.length > 3 && word.startsWith(typed))),
    );
  return found?.route;
}

/** What a typed line cannot do without: the drawn ship, and the visitor's leave to move it. */
export function needsOf(line: string): { ship: boolean; motion: boolean } {
  const command = interpret(line);
  const isGame = command !== undefined && 'go' in command && command.go.page === 'fly';
  return { ship: isGame || (command !== undefined && 'do' in command), motion: isGame };
}

/** Works out what a typed line means. An empty line means nothing. */
export function interpret(line: string): Command | undefined {
  const text = line.trim();
  if (!text) return undefined;

  const [, verb, rest = ''] = text.match(/^(match|diff)\b\s*(.*)/i) ?? [];
  if (verb?.toLowerCase() === 'match') return { match: rest };
  if (verb) {
    const [from, to] = rest.split(/[ ,]+/).map(findJob);
    return {
      go:
        from && to && from !== to
          ? { page: 'compare', from: from.slug, to: to.slug }
          : { page: 'compare', from: (jobs[1] ?? jobs[0]!).slug, to: latestJob.slug },
    };
  }

  const typed = squash(text.replace(/^(cd|open|cat|ls) +/i, ''));
  const job = findJob(typed);
  if (job) return { go: { page: 'job', job: job.slug } };
  const command = commands.get(typed);
  if (command) return command;
  const tool = findTool(typed);
  if (tool) return { go: { page: 'tool', tool } };
  const work = findWork(typed);
  if (work) return { go: work };
  return { go: { page: 'unknown', typed: text.slice(0, 24) } };
}
