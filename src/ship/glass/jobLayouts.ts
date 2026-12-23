import { jobs, tools, ui, type Job } from '../../content';
import { resultLine, toolsOf, usedAt } from '../../site/lookup';
import type { Site } from '../../site/site';
import type { JobLayoutName } from '../scenes';
import { DISPLAY, MARGIN, TEXT_WIDTH, type GlassPage } from './page';
import { toPage } from './press';

interface JobPage {
  page: GlassPage;
  job: Job;
  site: Site;
  /** Builds the page again, after a button on it changed what it shows. */
  rebuild: () => void;
}

/** Writes the middle of a job's page, and returns the height where its first sheet ends. */
type JobLayout = (job: JobPage) => number;

const toWork = ({ site, job }: JobPage, slug: string) =>
  toPage(site, { page: 'work', job: job.slug, work: slug });

/** The lead role first, then what sits inside it. */
const outline: JobLayout = (at) => {
  const { page, job } = at;
  const [first, ...rest] = [566, 730, 872].slice(0, Math.max(1, job.work.length));
  const gap = job.work.length > 3 ? 306 / (job.work.length - 1) : 0;
  job.work.forEach((work, index) => {
    const y = gap ? first! + index * gap : ([first, ...rest][index] ?? first!);
    const size = index ? Math.min(92, gap || 92) : 138;
    const x = index === 1 ? 150 : 4;
    const press = toWork(at, work.slug);
    page.write(work.headline ?? work.name, x, y, size, { big: true, lit: !index, press });
    page.write(work.summary, x + 4, y + 50, 36, { opacity: 0.7 });
    if (work.result) {
      page.write(work.result.figure, 1440, y, size, { big: true, lit: true });
      page.write(work.result.meaning, 1444, y + 50, 36, { opacity: 0.7 });
    }
  });
  page.rules.push(640, 800);
  return 640;
};

/** Every result, and then who did what. */
const ledger: JobLayout = (at) => {
  const { page, job, site, rebuild } = at;
  const { state } = site;
  if (job.work.some((work) => work.myPart)) {
    const press = {
      key: 'my-part',
      run: () => {
        state.showMyPart = !state.showMyPart;
        rebuild();
      },
    };
    page.tag(state.showMyPart ? ui.showTheWork : ui.showMyPart, 1560, 390, press);
  }
  const gap = Math.min(112, 448 / job.work.length);
  const small = gap / 112;
  job.work.forEach((work, index) => {
    const y = 530 + index * gap;
    if (work.result) {
      page.write(work.result.figure, 4, y + 8, 92 * small, { big: true, lit: true });
      page.write(work.result.meaning, 450, y + 6, 34 * small, { opacity: 0.7 });
    }
    const press = toWork(at, work.slug);
    page.write(`› ${work.name}`, 1080, y - 20 * small, 44 * small, {
      lit: true,
      press,
      shows: 'band',
    });
    Object.assign(page.hits[page.hits.length - 1]!, { width: 1000, height: 68 * small });
    const about = state.showMyPart ? (work.myPart ?? work.summary) : work.summary;
    page.write(about, 1124, y + 26 * small, 36 * small, { opacity: 0.85 });
    if (index) page.rules.push(y - 66 * small);
  });
  return 676;
};

/** One subject in the middle, and the work around it, each with a line to its part. */
const around: JobLayout = (at) => {
  const { page, job } = at;
  // Points on the drawn car: its nose, its far side, its middle and its boot.
  const parts: [number, number][] = [
    [834, 574],
    [1142, 462],
    [1142, 606],
    [1438, 694],
  ];
  const gap = 440 / Math.ceil(job.work.length / 2);
  job.work.forEach((work, index) => {
    const onRight = index % 2 === 1;
    const x = onRight ? 1500 : 4;
    const y = 550 + Math.floor(index / 2) * gap;
    const end = page.write(`› ${work.name}`, x, y, 44, {
      lit: true,
      press: toWork(at, work.slug),
    });
    page.wrap(work.summary, x + 44, y + 54, 36, { width: 430, line: 48, opacity: 0.75 });
    page.leads.push({
      from: [(onRight ? x - 20 : end + 20) + MARGIN, y - 15],
      to: parts[index % parts.length]!,
    });
  });
  return 716;
};

/** Side by side, under the drawing they share. */
const halves: JobLayout = (at) => {
  const { page, job } = at;
  const column = 2112 / job.work.length;
  job.work.forEach((work, index) => {
    const x = 4 + index * column;
    page.write(work.name, x, 792, 92, { big: true, lit: true, press: toWork(at, work.slug) });
    page.wrap(work.points[0] ?? work.summary, x + 4, 850, 36, {
      width: column - 96,
      line: 48,
      opacity: 0.8,
    });
  });
  return 720;
};

/** What I learned first, and what I still list at each stop since. */
const field: JobLayout = (at) => {
  const { page, job, site } = at;
  const { state } = site;
  const column = 2112 / job.work.length;
  job.work.forEach((work, index) => {
    const x = 4 + index * column;
    page.write(`› ${work.name}`, x, 536, 46, { lit: true, press: toWork(at, work.slug) });
    page.write(resultLine(work) || work.summary, x + 44, 592, 36, { opacity: 0.75 });
  });
  page.write(tools.sinceQuestion, 4, 716, 38);
  let x = 4;
  jobs.forEach((stop, index) => {
    const press = { key: `since:${index}`, run: () => void (state.since = index) };
    x = page.tag(stop.name, x, 788, press, () => state.since === index);
  });
  let y = 920;
  x = 4;
  const places = toolsOf(job).map((tool) => {
    const width = page.measure(tool, 100, true);
    if (x + width > TEXT_WIDTH) {
      x = 4;
      y += 104;
    }
    const place = { tool, x: x + MARGIN, y };
    page.hits.push({
      ...{ x: place.x, y: y - 90, width, height: 100 },
      press: toPage(site, { page: 'tool', tool }),
      shows: 'underline',
    });
    x += width + 80;
    return place;
  });
  page.drawings.push((pen, { age, lit }) => {
    if (age < 0.55) return;
    pen.font = `400 100px ${DISPLAY}`;
    for (const place of places) {
      const kept = jobs.slice(0, state.since + 1).every((stop) => usedAt(stop, place.tool));
      pen.globalAlpha = kept ? 1 : 0.5;
      pen.fillStyle = kept ? lit : '#f7f4ee';
      pen.fillText(place.tool, place.x, place.y);
      if (!kept) pen.fillRect(place.x - 6, place.y - 38, pen.measureText(place.tool).width + 12, 6);
    }
    pen.globalAlpha = 1;
  });
  page.rules.push(650);
  return 650;
};

export const jobLayouts: Record<JobLayoutName, JobLayout> = {
  outline,
  ledger,
  around,
  halves,
  field,
};
