import * as words from '../../content';
import { sceneOf } from '../../site/example';
import { needsOf } from '../../site/commands';
import {
  allTools,
  differences,
  fileHref,
  infoRows,
  jobBy,
  latestJob,
  pairWith,
  projectLinks,
  usedAt,
  workBy,
  years,
} from '../../site/lookup';
import { quizLine, quizPages, quizTime } from '../../site/quiz';
import type { Route } from '../../site/routes';
import type { Site } from '../../site/site';
import { jobScenes, wordsOnly } from '../scenes';
import { stops } from '../worlds';
import { column, columnAt, drawChart, ROW, rowAt } from './chart';
import { drawCourse, plot, spacing, type BallPainter } from './course';
import { drawExampleWords } from './exampleWords';
import { jobLayouts } from './jobLayouts';
import { GlassPage, HEIGHT, MARGIN, TEXT_WIDTH } from './page';
import { toAddress, toPage, toRun, type Press } from './press';
import { drawQuiz, pictureOnGlass, quizFrame } from './quizPage';

export interface PageMaker {
  pen: CanvasRenderingContext2D;
  site: Site;
  ball: BallPainter;
  /** The words are under the ship, as on a phone. */
  stacked: boolean;
  sincePick: () => number;
}

type On<Name extends Route['page']> = Extract<Route, { page: Name }>;

/** Lays out what the ship's screen shows for an address. */
export function makePage(maker: PageMaker, route: Route): GlassPage {
  const page = new GlassPage(maker.pen);
  switch (route.page) {
    case 'home':
    case 'follow':
      homePage(page, maker, route);
      break;
    case 'job':
      jobPage(page, maker, route);
      break;
    case 'work':
      workPage(page, maker, route);
      return page;
    case 'next':
      nextPage(page, maker);
      break;
    case 'tools':
      toolsPage(page, maker);
      break;
    case 'tool':
      toolPage(page, maker, route);
      break;
    case 'compare':
      comparePage(page, maker, route);
      break;
    case 'match':
      matchPage(page, maker);
      break;
    case 'quiz':
      quizPage(page, maker);
      return page;
    case 'help':
      helpPage(page, maker);
      break;
    case 'info':
      infoPage(page, maker);
      break;
    case 'projects':
      page.heading(words.projects.title, words.projects.about);
      linkRows(page, maker, projectLinks);
      break;
    case 'links':
      page.heading(words.linksPage.title, words.linksPage.about);
      linkRows(page, maker, words.links);
      break;
    case 'ship': {
      const job = route.job ? jobBy(route.job) : undefined;
      if (job) page.heading(job.name, `${words.ship.jobAbout} ${years(job)}`);
      else page.heading(words.ship.title, words.ship.about);
      page.rules = [446];
      break;
    }
    case 'fly':
      if (maker.site.state.still) stillPage(page, maker);
      break;
    case 'unknown':
      page.heading(words.unknown.title, words.unknown.about(route.typed));
      page.write(`› ${words.unknown.help}`, 4, 540, 50, {
        lit: true,
        press: toPage(maker.site, { page: 'help' }),
      });
      page.rules = [446];
      break;
    case 'plain':
  }
  if (maker.stacked) page.keepOnly(1);
  return page;
}

function homePage(page: GlassPage, { site, ball }: PageMaker, route: On<'home' | 'follow'>) {
  const { home, next, subjects } = words;
  const subject =
    route.page === 'follow' ? subjects.find((item) => item.slug === route.subject) : undefined;
  const [before, linked, after] = home.lead as [string, string, string];
  const [job, work] = home.leadWork;

  page.write(words.site.name.toUpperCase(), -4, 262, 232, { big: true, spacing: 4 });
  page.write(home.intro, 4, 350, 42);
  let x = page.write(before, 4, 420, 42);
  x = page.write(linked, x, 420, 42, {
    lit: true,
    press: toPage(site, { page: 'work', job, work }),
  });
  page.write(after, x, 420, 42);
  page.write(home.follow, 4, 520, 42, { opacity: 0.75 });
  x = 560;
  for (const item of subjects) {
    // Pressing the one that is on turns it off.
    const to: Route = item === subject ? { page: 'home' } : { page: 'follow', subject: item.slug };
    x = page.tag(item.name, x, 520, toPage(site, to), () => item === subject);
  }

  const fit = Math.min(1, spacing / 324);
  const isNamed = (stop?: string) =>
    stop !== undefined && (!subject || subject.work.some(([slug]) => slug === stop));
  const presses = stops.map((stop, index): Press => {
    const { x, y, radius } = plot(index);
    const job = jobBy(stop);
    const center = (
      text: string,
      size: number,
      down: number,
      options?: Parameters<GlassPage['write']>[4],
    ) => {
      const isBesideName = isNamed(stops[index - 1]) || isNamed(stops[index + 1]);
      const room = isBesideName ? spacing - 36 : Infinity;
      const fitted = size * fit * Math.min(1, room / page.measure(text, size * fit));
      const left = x - page.measure(text, fitted) / 2 - MARGIN;
      page.write(text, left, y + radius + down, fitted, options);
    };
    const chosen = subject?.work.filter(([slug]) => slug === stop);
    if (!chosen || chosen.length) center(job?.name ?? next.name, 46, 76, { lit: true });
    if (chosen) {
      chosen.forEach(([job, work], line) => {
        const to: Route = { page: 'work', job, work };
        center(workBy(job, work)!.name, 34, 128 + line * 46, {
          lit: true,
          press: toPage(site, to),
        });
      });
    } else center(job ? years(job) : '?', 34, 126, { opacity: 0.75 });

    const to: Route = job ? { page: 'job', job: stop } : { page: 'next' };
    const press = { ...toPage(site, to), drawn: true };
    page.hits.push({
      ...{ x: x - spacing / 2 + 12, y: y - radius - 20, width: spacing - 24 },
      height: radius * 2 + 170,
      press,
      shows: 'itself',
    });
    return press;
  });
  page.drawings.push(drawCourse({ ball, subject, presses }));
}

function jobPage(page: GlassPage, { site, stacked }: PageMaker, route: On<'job'>) {
  const { jobs, next, ui } = words;
  const job = jobBy(route.job)!;
  const at = jobs.indexOf(job);
  const before = jobs[at - 1];
  const after = jobs[at + 1];
  const { layout } = job;

  page.heading(job.name, job.role, years(job) + (job.note ? `. ${job.note}` : ''));
  page.waysOn([
    before && [`‹ ${before.name}`, toPage(site, { page: 'job', job: before.slug })],
    after
      ? [`${after.name} ›`, toPage(site, { page: 'job', job: after.slug })]
      : [`${next.title} ›`, toPage(site, { page: 'next' })],
  ]);
  page.rules = [446];
  const firstSheetEnds = jobLayouts[layout]({ page, job, site });
  if (layout !== 'field') {
    page.write(ui.toolsUsed, 4, 1018, 34, { lit: true });
    let x = 200;
    for (const tool of job.tools) {
      x = page.tag(tool, x, 1018, toPage(site, { page: 'tool', tool }));
    }
    if (job.otherTools.length) {
      page.tag(`+${job.otherTools.length}`, x, 1018, toPage(site, { page: 'tools' }));
    }
    page.rules.push(948);
  }
  page.sheets = [430 / HEIGHT, firstSheetEnds / HEIGHT, 944 / HEIGHT];
  page.scene = jobScenes[layout];
  if (stacked) {
    page.scene ??= job.work.map(sceneOf).find(Boolean);
    page.drawings = [];
  }
}

function workPage(page: GlassPage, maker: PageMaker, route: On<'work'>) {
  const { site, stacked } = maker;
  const job = jobBy(route.job)!;
  const work = workBy(route.job, route.work)!;
  const scene = sceneOf(work);
  const at = job.work.indexOf(work);
  const before = job.work[at - 1];
  const after = job.work[at + 1];
  const { title, points, result, controls } = scene ?? wordsOnly;
  page.scene = scene;
  drawExampleWords(page, work, site.state, stacked);

  if (stacked) {
    page.title(work.title ?? work.name, -4, 170, 150);
    return;
  }
  page.title(work.title ?? work.name, ...title.at, title.size, title.width);
  let y = points.at[1];
  for (const point of work.points) {
    y = page.wrap(point, points.at[0], y, 40, { width: points.width, line: 54 }) + 18;
  }
  if (work.result && result) {
    page.write(work.result.figure, ...result, 150, { big: true, lit: true });
    page.write(work.result.meaning, result[0] + 6, result[1] + 58, 38, { opacity: 0.8 });
  }

  let [x, line] = controls[0]!;
  const { state } = site;
  (work.example?.controls ?? []).forEach((control, index) => {
    if (controls[index]) [x, line] = controls[index];
    const isOn = () => {
      if ('step' in control) return state.step === control.step;
      return 'level' in control && Math.abs(state.levelGoal - control.level) < 0.04;
    };
    const press = { key: `control:${index}`, run: () => site.press(control) };
    x = page.tag(control.label, x, line, press, isOn);
  });
  for (const link of work.links ?? []) {
    x = page.tag(`${link.name} ›`, x, line, toAddress(link.href, link.href));
  }
  const to = (slug: string) => toPage(site, { page: 'work', job: job.slug, work: slug });
  page.waysOn([
    before && [`‹ ${before.name}`, to(before.slug)],
    [`${words.ui.allOf} ${job.name}`, toPage(site, { page: 'job', job: job.slug })],
    after && [`${after.name} ›`, to(after.slug)],
  ]);
}

function linkRows(page: GlassPage, { site }: PageMaker, list: words.Link[]) {
  page.rows(
    list.map((link) => [
      `› ${link.name}`,
      link.about,
      toAddress(link.href, fileHref(link.href, site.base)),
    ]),
    { y: 550, gap: Math.min(104, 460 / (list.length - 1)), x: 600 },
  );
  page.rules = [446];
}

function nextPage(page: GlassPage, { site }: PageMaker) {
  const { links, match, next, ui } = words;
  page.heading(next.title, next.question);
  page.waysOn([[`‹ ${latestJob.name}`, toPage(site, { page: 'job', job: latestJob.slug })]]);
  page.rows(
    links.map((link) => [
      `› ${link.name}`,
      link.about,
      toAddress(link.href, fileHref(link.href, site.base)),
    ]),
    { y: 530, gap: 80, x: 560 },
  );
  page.rows(
    [
      [`› ${match.title}`, next.match, toPage(site, { page: 'match' })],
      [`› ${ui.plain}`, next.plain, toPage(site, { page: 'plain' })],
    ],
    { y: 850, gap: 80, x: 560 },
  );
  page.rules = [446, 772];
}

function toolsPage(page: GlassPage, { site, stacked }: PageMaker) {
  const { chartTools, jobs, tools } = words;
  page.write(tools.title.toUpperCase(), -4, 246, 216, { big: true, spacing: 4 });
  tools.hint.forEach((line, index) => {
    page.write(line, 540, 150 + index * 50, 36, { opacity: 0.75 });
  });
  jobs.forEach((job, index) => {
    const size = 36 * Math.min(1, (column - 28) / page.measure(job.name, 36));
    const x = columnAt(index) - page.measure(job.name, size) / 2;
    page.write(job.name, x, 306, size, {
      lit: true,
      press: toPage(site, { page: 'job', job: job.slug }),
    });
  });
  let x = page.write(tools.more, 1000, 110, 36, { opacity: 0.75 }) + 30;
  const lines: [tool: string, x: number][][] = [[]];
  for (const tool of allTools.filter((item) => !chartTools.includes(item))) {
    const width = page.measure(tool, 36);
    if (x + width > TEXT_WIDTH) {
      x = 1000;
      lines.push([]);
    }
    lines[lines.length - 1]!.push([tool, x]);
    x += width + 38;
  }
  // The last line stays above the names of the columns.
  const gap = Math.min(58, 152 / Math.max(1, lines.length - 1));
  lines.forEach((line, index) => {
    for (const [tool, x] of line) {
      const press = toPage(site, { page: 'tool', tool });
      page.write(tool, x, 110 + index * gap, 36, { lit: true, press });
    }
  });
  const presses = chartTools.map((tool, index) => {
    const press = toPage(site, { page: 'tool', tool });
    page.write(tool, 4, rowAt(index), Math.min(36, ROW - 10), { press, shows: 'band' });
    const hit = page.hits[page.hits.length - 1]!;
    Object.assign(hit, { width: 2000, y: rowAt(index) - 34, height: ROW });
    return press;
  });
  page.rules = [330];
  if (stacked) return;
  page.drawings.push(drawChart(presses));
  page.movesFor = 6;
}

function toolPage(page: GlassPage, { site }: PageMaker, { tool }: On<'tool'>) {
  const { jobs, sideProjects, tools } = words;
  const used = jobs.filter((job) => usedAt(job, tool)).reverse();
  const sides = sideProjects.filter((side) => side.tools.includes(tool));
  page.heading(tool, used.length ? tools.used(used.length, jobs.length) : tools.sideOnly);
  page.write(`‹ ${tools.all}`, 1610, 150, 40, {
    lit: true,
    press: toPage(site, { page: 'tools' }),
  });
  const gap = Math.min(84, 420 / Math.max(1, used.length));
  used.forEach((job, index) => {
    const y = 550 + index * gap;
    page.write(`› ${job.name}`, 4, y, 50, {
      lit: true,
      press: toPage(site, { page: 'job', job: job.slug }),
    });
    page.write(years(job), 520, y, 42, { opacity: 0.75 });
    page.write(job.role.split(',')[0]!, 940, y, 42, { opacity: 0.75 });
  });
  if (sides.length) {
    const list = `${tools.side} ${sides.map((side) => side.name).join(', ')}`;
    page.wrap(list, 4, 570 + used.length * gap, 38, { width: 1900, line: 50, opacity: 0.75 });
  }
  page.rules = [446];
}

function comparePage(page: GlassPage, { site }: PageMaker, route: On<'compare'>) {
  const { compare, jobs } = words;
  const from = jobBy(route.from)!;
  const to = jobBy(route.to)!;
  page.heading(words.ui.span(from.name, to.name), compare.about);
  const letters = jobs.reduce((sum, job) => sum + page.measure(job.name, 42), 0);
  const size = 42 * Math.min(1, (TEXT_WIDTH - 160 - jobs.length * 78) / letters);
  (['from', 'to'] as const).forEach((side, row) => {
    page.write(compare[side], 4, 526 + row * 80, 42, { opacity: 0.75 });
    let x = 160;
    for (const job of jobs) {
      const other: Route = { page: 'compare', ...pairWith(route, side, job.slug) };
      const press = { ...toPage(site, other), key: `${side}:${job.slug}` };
      x = page.tag(job.name, x, 526 + row * 80, press, () => job.slug === route[side], size);
    }
  });
  let y = 716;
  differences(from, to).forEach(({ name, tools }, index) => {
    const lit = index === 0;
    page.write(name, 4, y, 44, { lit, opacity: lit ? 1 : 0.75 });
    const list = tools.join(', ') || compare.none;
    y = page.wrap(list, 420, y, 40, { width: 1540, line: 52, opacity: lit ? 1 : 0.75 }) + 36;
  });
  page.rules = [446, 648];
}

/** Narrower than other headings, because the form lies over the glass on their right. */
function matchHeading(page: GlassPage, title: string, about: string) {
  page.heading(title);
  page.wrap(about, 4, 328, 46, { width: 900, line: 58 });
}

function matchPage(page: GlassPage, { site }: PageMaker) {
  const { jobs, match } = words;
  const result = site.state.match;
  page.rules = [446];
  if (!result || !(result.yes.length + result.no.length)) {
    matchHeading(page, match.title, result ? match.noneFound : match.private);
    page.rows([[`› ${match.example}`, match.exampleAbout, toRun(site, match.example)]], {
      ...{ y: 550, gap: 90, x: 760 },
    });
    return;
  }
  const { yes, no } = result;
  matchHeading(page, match.score(yes.length, yes.length + no.length), match.about);
  const shown = yes.length > 7 ? yes.slice(0, 6) : yes;
  let y = 540;
  for (const tool of shown) {
    const used = jobs.filter((job) => usedAt(job, tool));
    const where = used.map((job) => job.name);
    const span = where.length > 1 ? words.ui.span(where[0]!, where[where.length - 1]!) : where[0];
    page.write(`› ${tool}`, 4, y, 44, { lit: true, press: toPage(site, { page: 'tool', tool }) });
    page.write(span ?? match.side, 470, y, 38, { opacity: 0.8 });
    y += 72;
  }
  if (shown.length < yes.length) {
    const rest = `${match.also} ${yes.slice(shown.length).join(', ')}`;
    page.wrap(rest, 4, y, 36, { width: 1100, line: 48, opacity: 0.8 });
  }
  if (no.length) {
    page.write(match.missing, 1300, 540, 40, { lit: true });
    page.wrap(no.slice(0, 24).join(', '), 1300, 610, 38, { width: 640, line: 54, opacity: 0.8 });
  }
}

function quizPage(page: GlassPage, { site, stacked, ball, sincePick }: PageMaker) {
  const { quiz } = words;
  const [job, work] = quiz.leadsTo;
  const state = site.state.quiz;
  const pictures = quizPages[state.page];
  if (!pictures) {
    page.heading(quiz.score(state.right, quizPages.length), quizTime(state));
    page.write(quiz.about, 4, 560, 44);
    const again = { key: 'quiz:again', run: () => site.open({ page: 'quiz' }) };
    page.rows(
      [
        [`› ${quiz.again}`, '', again],
        [`› ${quiz.work}`, '', toPage(site, { page: 'work', job, work })],
      ],
      { y: 700, gap: 90 },
    );
    page.rules = [446];
    if (stacked) page.keepOnly(1);
    return;
  }

  const frame = quizFrame(stacked);
  const picked = state.picked >= 0;
  const presses = pictures.map((_, index): Press => ({
    key: `picture:${index}`,
    run: () => site.pickPicture(index),
    drawn: true,
  }));
  quiz.title.forEach((line, index) => {
    page.write(line.toUpperCase(), -4, 210 + index * 140, 130, { big: true, spacing: 3 });
  });
  page.write(quiz.page(state.page + 1, quizPages.length), 4, 440, 38, { opacity: 0.75 });
  const y = page.wrap(quizLine(state), 4, 560, 42, { width: 720, line: 60 }) + 50;
  if (picked) {
    const more = state.page < quizPages.length - 1 ? quiz.next : quiz.finish;
    page.write(`› ${more}`, 4, y, 50, {
      lit: true,
      press: { key: 'quiz:next', run: site.nextPicture },
    });
  } else {
    pictures.forEach((picture, index) => {
      page.hits.push({
        ...pictureOnGlass(picture, frame),
        press: presses[index]!,
        shows: 'itself',
      });
    });
  }
  if (stacked) page.keepOnly(0);
  page.drawings.push(drawQuiz({ state: { ...state }, frame, ball, presses, sincePick }));
  page.movesFor = 6;
}

function helpPage(page: GlassPage, { site }: PageMaker) {
  const { help } = words;
  page.heading(help.title);
  const rows = help.rows.filter(([word]) => !(site.state.still && needsOf(word).motion));
  const gap = 740 / rows.length;
  page.rows(
    rows.map(([word, about]) => [word, about, toRun(site, word)]),
    { y: 340, gap, size: Math.min(46, gap - 6) },
  );
  page.rules = [290];
}

function infoPage(page: GlassPage, { site }: PageMaker) {
  const { info } = words;
  const ways: Record<string, Press> = {
    tools: toPage(site, { page: 'tools' }),
  };
  if (!site.state.still) ways.offWork = toPage(site, { page: 'fly' });
  page.heading(info.title);
  page.rows(
    infoRows(site.state.speed).map(({ key, name, value }) => [name, value, ways[key]]),
    { y: 370, gap: 80, x: 420 },
  );
  page.rules = [290];
}

function stillPage(page: GlassPage, { site }: PageMaker) {
  const { flight } = words;
  page.heading(flight.title, flight.still);
  page.write(`› ${flight.open(latestJob.name)}`, 4, 560, 50, {
    lit: true,
    press: toPage(site, { page: 'job', job: latestJob.slug }),
  });
  page.rules = [446];
}
