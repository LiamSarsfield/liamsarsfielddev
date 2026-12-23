import { inject, reactive, type InjectionKey } from 'vue';
import * as words from '../content';
import type { Control } from '../content';
import { interpret, type Deed } from './commands';
import { startOf, type ExampleState } from './example';
import { jobBy, latestJob, workBy } from './lookup';
import { matchTools, type MatchResult } from './match';
import { largestOnScreen, quizPages, type QuizState } from './quiz';
import { pathOf, routeOf, type Route } from './routes';

/** What the drawn ship does when something happens on the site. The words work without it. */
export interface Ship {
  pageChanged(before: Route): void;
  stepChanged(before: number): void;
  playedAgain(): void;
  picturePicked(): void;
  /** The device now asks for less motion, or no longer does. */
  motionChanged(): void;
  sendRequest(slow: boolean): void;
  faceForward(): void;
  steer(lane: number): void;
  nudge(direction: -1 | 1): void;
}

export interface SiteState extends ExampleState {
  route: Route;
  /** Close enough to the screen to read it. */
  near: boolean;
  /** A job's page is spread into sheets of glass. */
  apart: boolean;
  xray: boolean;
  /** The level the slider is moving to. */
  levelGoal: number;
  /** On a page of results, show what I did instead of what each was. */
  showMyPart: boolean;
  /** For a page laid out as a field of tools: how many stops on to look. */
  since: number;
  caption: string;
  match: MatchResult | null;
  quiz: QuizState;
  touring: boolean;
  flight: { phase: 'off' | 'waiting' | 'flying' | 'done'; dodged: number; place: string };
  typed: string;
  /**
   * The link, button or slider with the keyboard's focus. Its twin on the glass has the same key,
   * and the ship lights that twin and sets `onGlass`. Without a twin its label is shown instead.
   */
  focused: { key: string; label: string; onGlass: boolean } | null;
  /** The device asks for less motion. */
  still: boolean;
  opening: boolean;
  /** Set once the ship is drawing. */
  drawing: boolean;
  /** The ship has finished leaving, so only the plain page is on screen. */
  gone: boolean;
  speed: string;
}

const newQuiz = (): QuizState => ({ page: 0, right: 0, picked: -1, milliseconds: 0 });

const isPlain = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export type Site = ReturnType<typeof createSite>;

export function createSite(route: Route, base = '/') {
  const state: SiteState = reactive({
    ...startOf(route.page === 'work' ? workBy(route.job, route.work) : undefined),
    route,
    near: true,
    apart: false,
    xray: false,
    levelGoal: 0,
    showMyPart: false,
    since: 0,
    caption: route.page === 'ship' ? shipCaption(route, false) : '',
    match: null,
    quiz: newQuiz(),
    touring: false,
    flight: { phase: 'off', dodged: 0, place: '' },
    typed: '',
    focused: null,
    still: false,
    opening: false,
    drawing: false,
    gone: route.page === 'plain',
    speed: '',
  });
  state.levelGoal = state.level;

  let ship: Ship | undefined;
  let pictureShownAt = 0;
  let beforePlain: Route = { page: 'home' };
  let tourTimer: ReturnType<typeof setTimeout> | undefined;

  const hrefOf = (to: Route) => base.replace(/\/$/, '') + pathOf(to);

  function show(to: Route) {
    const before = state.route;
    state.route = to;
    if (to.page === 'plain' && before.page !== 'plain') beforePlain = before;
    const example = startOf(to.page === 'work' ? workBy(to.job, to.work) : undefined);
    Object.assign(state, example, { levelGoal: example.level, since: 0 });
    state.apart = state.apart && to.page === 'job';
    if (to.page !== 'ship') state.xray = false;
    // A ship in view flies off before the plain page is shown.
    state.gone = to.page === 'plain' && (state.still || !state.drawing);
    state.caption = to.page === 'ship' ? shipCaption(to, state.xray) : '';
    if (to.page === 'quiz') {
      state.quiz = newQuiz();
      // The flight there takes about a second, and does not count.
      pictureShownAt = performance.now() + (before.page === 'quiz' ? 0 : 1000);
    }
    ship?.pageChanged(before);
  }

  function endTour() {
    clearTimeout(tourTimer);
    if (state.touring) state.caption = '';
    state.touring = false;
  }

  function open(to: Route, { replace = false, near = true, tour = false } = {}) {
    if (!tour) endTour();
    if (hrefOf(to) !== location.pathname + location.search) {
      history[replace ? 'replaceState' : 'pushState'](null, '', hrefOf(to));
    }
    state.near = near;
    show(to);
  }

  /** Follows the browser's back and forward buttons, and the address the visitor arrived at. */
  function followAddress() {
    endTour();
    const path = location.pathname.startsWith(base)
      ? '/' + location.pathname.slice(base.length)
      : location.pathname;
    show(routeOf(path, location.search));
  }

  /** For a real link: a plain click stays on this page, and any other does what the browser does. */
  function follow(event: MouseEvent, to: Route) {
    if (!isPlain(event)) return;
    event.preventDefault();
    open(to);
  }

  function visit(stop: string) {
    open(
      stop === 'next'
        ? { page: 'next' }
        : jobBy(stop)
          ? { page: 'job', job: stop }
          : { page: 'home' },
    );
  }

  function play() {
    if (state.touring) return endTour();
    const stops: [Route, string][] = [
      ...words.jobs.map((job): [Route, string] => [{ page: 'job', job: job.slug }, job.tour]),
      [{ page: 'next' }, words.next.question],
    ];
    const visitStop = (index: number) => {
      const stop = stops[index];
      if (!stop) return endTour();
      state.touring = true;
      open(stop[0], { replace: index > 0, tour: true });
      state.caption = stop[1];
      tourTimer = setTimeout(() => visitStop(index + 1), state.still ? 4000 : 5000);
    };
    visitStop(0);
  }

  function takeApart() {
    if (state.apart) {
      state.apart = false;
      return;
    }
    const { route } = state;
    if (route.page === 'work') open({ page: 'job', job: route.job });
    else if (route.page !== 'job') open({ page: 'job', job: latestJob.slug });
    ship?.faceForward();
    state.apart = true;
  }

  function sendRequest(slow: boolean) {
    const { route } = state;
    // Any job can send a request, but the slow one tells of work done at one of them.
    if (route.page !== 'ship' || !route.job || (slow && route.job !== tracedJob.slug)) {
      open({ page: 'ship', job: tracedJob.slug });
    }
    state.xray = false;
    if (ship && !state.still) ship.sendRequest(slow);
    else state.caption = slow ? words.ship.traceStill(tracedJob.name) : words.ship.requestStill;
  }

  function showBoost(step: number) {
    const [job, work] = words.home.leadWork;
    const { route } = state;
    if (route.page !== 'work' || route.work !== work) open({ page: 'work', job, work });
    showStep(step);
  }

  const deeds: Record<Deed, () => void> = {
    play,
    apart: takeApart,
    request: () => sendRequest(false),
    trace: () => sendRequest(true),
    boostOff: () => showBoost(1),
    boostOn: () => showBoost(2),
    out() {
      state.near = false;
      state.apart = false;
    },
    xray() {
      if (state.route.page !== 'ship') open({ page: 'ship' });
      state.xray = !state.xray;
      state.caption = shipCaption(state.route, state.xray);
    },
  };

  function act(deed: Deed) {
    if (deed !== 'play') endTour();
    deeds[deed]();
  }

  /** Follows the device's wish for less motion, also when it changes during a flight or the game. */
  function setStill(still: boolean) {
    if (still === state.still) return;
    state.still = still;
    if (still) {
      state.level = state.levelGoal;
      if (state.route.page === 'fly') state.near = true;
      // A request on its way through the ship is dropped, and so is what it was saying.
      if (state.route.page === 'ship') state.caption = shipCaption(state.route, state.xray);
    }
    ship?.motionChanged();
  }

  function compareTools(text: string, short?: boolean) {
    state.match = text.trim() ? matchTools(text, short) : null;
    open({ page: 'match' });
  }

  /** Does what a typed line asks. */
  function run(line: string) {
    const command = interpret(line);
    if (!command) return;
    // Here a line that names no page of its own is the list the page asks for.
    const isList = 'go' in command && ['tool', 'unknown'].includes(command.go.page);
    if (state.route.page === 'match' && isList) compareTools(line, true);
    else if ('go' in command) open(command.go);
    else if ('do' in command) act(command.do);
    else compareTools(command.match, true);
  }

  function showStep(step: number) {
    const before = state.step;
    state.step = step;
    ship?.stepChanged(before);
  }

  function slideTo(level: number) {
    state.level = state.levelGoal = Math.max(0, Math.min(1, level));
  }

  function press(control: Control) {
    if ('command' in control) return run(control.command);
    if ('level' in control) {
      // Playing it through starts from the beginning. Without motion or a ship it is just there.
      if (control.level === 1) state.level = 0;
      state.levelGoal = control.level;
      if (state.still || !state.drawing) state.level = control.level;
    } else if ('again' in control) {
      if (control.adds) state.log.unshift(control.adds);
      ship?.playedAgain();
    } else showStep(control.step);
  }

  /** The example's next or last step, when there is one. */
  function stepBy(direction: -1 | 1) {
    const { route } = state;
    const example = route.page === 'work' && workBy(route.job, route.work)?.example;
    const step = state.step + direction;
    if (example && example.controls.some((item) => 'step' in item && item.step === step)) {
      showStep(step);
    }
  }

  function pickPicture(picture: number) {
    const { quiz } = state;
    const page = quizPages[quiz.page];
    if (!page || quiz.picked >= 0) return;
    quiz.milliseconds += Math.max(0, performance.now() - pictureShownAt);
    quiz.picked = picture;
    if (picture === largestOnScreen(page)) quiz.right++;
    ship?.picturePicked();
  }

  function nextPicture() {
    state.quiz.page++;
    state.quiz.picked = -1;
    pictureShownAt = performance.now();
    ship?.picturePicked();
  }

  return {
    state,
    base,
    hrefOf,
    open,
    follow,
    followAddress,
    visit,
    run,
    act,
    press,
    showStep,
    stepBy,
    slideTo,
    bringBack: () => open(beforePlain),
    compareTools,
    setStill,
    pickPicture,
    nextPicture,
    finishFlight() {
      if (state.flight.phase === 'done') open({ page: 'job', job: latestJob.slug });
    },
    steer: (lane: number) => ship?.steer(lane),
    nudge: (direction: -1 | 1) => ship?.nudge(direction),
    /** Hands the site its ship, or takes it away when it can no longer be drawn. */
    board(newShip: Ship | undefined) {
      ship = newShip;
      state.drawing = Boolean(newShip);
      if (newShip) return;
      state.opening = false;
      state.flight.phase = 'off';
      state.gone = state.route.page === 'plain';
    },
  };
}

/** The job where I traced slow requests. An ordinary one runs through it when no job is open. */
export const tracedJob =
  words.jobs.find((job) => job.work.some((work) => work.example?.scene === 'trace')) ?? latestJob;

function shipCaption(route: Route, xray: boolean) {
  if (xray) return words.ship.xray;
  const job = route.page === 'ship' && route.job ? jobBy(route.job) : undefined;
  return job ? words.ship.jobSay(job.name) : words.ship.say;
}

export const siteKey: InjectionKey<Site> = Symbol('site');

export function useSite(): Site {
  const site = inject(siteKey);
  if (!site) throw new Error('This component has to be inside the site.');
  return site;
}
