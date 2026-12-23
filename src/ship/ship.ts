import { info, jobs, ship as shipWords } from '../content';
import { focusedControl } from '../site/focus';
import { jobBy, usedAt } from '../site/lookup';
import type { Route } from '../site/routes';
import { tracedJob, type Ship, type Site } from '../site/site';
import * as camera from './camera';
import { advance, COURSE, FAR, newFlight, paddedRocks, rocksAhead, steerTo } from './flight';
import type { Flight } from './flight';
import { placeOf } from './glass/exampleWords';
import { Glass, REVEAL } from './glass/glass';
import { HEIGHT, WIDTH, type Hit } from './glass/page';
import { makePage } from './glass/pages';
import type { ExamplePicture, Renderer } from './gl/renderer';
import { keyNumber, NO_KEY } from './gl/textures';
import { clamp, cssColour, dot, ease, mix, mix3, scatter, type Vec2 } from './maths';
import { pulseAt } from './request';
import { stops, worldOf, worlds, type World } from './worlds';

/** Where one note goes, and the line from it to its layer. */
export interface NotePlace {
  move: string;
  line: string;
}

export interface MarkerMove {
  from: string;
  to: string;
  share: number;
}

/** The parts of the page the ship moves or reads as it draws. */
export interface Deck {
  canvas: HTMLCanvasElement;
  prompt: HTMLInputElement;
  /** The words sit under the ship, not on it. */
  isStacked: () => boolean;
  /** Lays a note beside each of the ship's layers. */
  placeNotes: (places: NotePlace[] | null) => void;
  lightNote: (layer: number | null) => void;
  /** Moves the small ship along the timeline, between two stops. */
  moveMarker: (move: MarkerMove | null) => void;
  /** Where the visitor has put the line between maths and picture, from 0 to 100. */
  xrayLine: () => number;
  /** Gives the page's own links and buttons the planet's colour. */
  tint: (colour: string) => void;
}

// How long the opening shows its typed word before the first page, in seconds.
const TYPING_STARTS = 1.5;
const OPENING = 2.2;
/** How long a flight to another planet takes, in seconds. */
const JOURNEY = 2.7;
/** How long the example page's picture takes to load, with Boost off and on. */
const LOAD_TIMES = [4.4, 2.2];
const LONG_AGO = -99;

/** Where each layer's line ends on the ship. */
const LAYER_ENDS: [number, number, number][] = [
  [1.62, 1.4, -0.3],
  [1.02, 0.09, 0.35],
  [1.3, -1.1, 0.95],
  [1, -1.64, 0.6],
  [1.62, -2.09, 0.3],
];

const NO_PULSE = [0, 0, 0, 0];

export class ShipEngine implements Ship {
  now = 0;
  readonly glass = new Glass();
  /** The pointer over the canvas, from -1 to 1. */
  pointer: Vec2 = [0, 0];
  hovered: Hit | null = null;
  /** The twin on the glass of the control with the keyboard's focus. */
  private focused: Hit | null = null;
  lastKeyAt = LONG_AGO;

  private key = NO_KEY;
  private world: World;
  private lastWorld: World;
  /** 1 or more once the ship has arrived. */
  private journey = 9;
  private arrivedAt = 0;
  private stepAt = LONG_AGO;
  private loadAt = 0;
  private shownStep: number;
  private flight: Flight | null = null;
  private request: { at: number; slow: boolean; again: boolean } | null = null;
  /** Shares from 0 to 1, each moving smoothly to where it should be. */
  private near = 0;
  private apart = 0;
  private layers = 0;
  private inside = 1;
  private xray = 0;
  private clear = 0;
  private drain = 0;
  private game = 0;
  /** Falls back to 0 after the game, while the ship turns round. */
  private leavingGame = 0;
  private turn = 0;
  private tilt = 0;
  /** Where a drag has turned the ship to. */
  private turnTo = 0;
  private tiltTo = 0;
  private needsPaint = true;
  private paintedAt = LONG_AGO;
  private pose: camera.Pose = { eye: [0, 0, 5], target: [0, 0, 0], roll: 0 };
  private screen: camera.Screen = { at: [0, 0, 0], up: [0, 1, 0] };

  constructor(
    private readonly site: Site,
    private readonly renderer: Renderer,
    private readonly deck: Deck,
    opening: boolean,
  ) {
    const { state } = site;
    this.world = this.lastWorld = worldOf(state.route) ?? worlds.home!;
    this.shownStep = state.step;
    this.deck.tint(this.accent());
    state.opening = opening && !state.still;
    if (!state.opening) {
      this.arrivedAt = LONG_AGO;
      this.near = state.near ? 1 : 0;
      this.drain = state.route.page === 'plain' ? 1 : 0;
      this.pageChanged(state.route);
      this.glass.shownAt = LONG_AGO;
    }
  }

  // What the site tells the ship

  pageChanged(before: Route) {
    const { state } = this.site;
    const { route } = state;
    if (state.opening) this.wake();
    const target = worldOf(route);
    if (target) this.flyTo(target);
    if (state.near) this.faceForward();
    if (route.page === 'ship' && before.page !== 'ship') this.inside = route.job ? 1 : 0;
    this.shownStep = state.step;
    this.stopWhatMoves();
    if (route.page === 'fly' && !state.still) this.startFlight();
    if (route.page === 'plain') {
      if (state.still) this.drain = 1;
    } else if (state.still) this.drain = 0;

    this.loadAt = this.now + 1;
    this.hovered = null;
    this.glass.show(this.newPage(), this.now);
    const { scene } = this.glass.page;
    if (scene) this.renderer.prepareExample(scene.id);
    this.stepAt = scene?.waits ? LONG_AGO : this.now + 1;
    // Turning a subject on or off changes the same page, so its letters stay where they are.
    const sameMap = [before.page, route.page].every((page) => page === 'home' || page === 'follow');
    if (sameMap && before !== route) this.glass.shownAt = LONG_AGO;
    this.needsPaint = true;
  }

  stepChanged(before: number) {
    const { still, step } = this.site.state;
    // Leaving the wide view, the example page needs a moment to come closer before it loads.
    this.loadAt = this.now + (before || still ? 0.1 : 1);
    this.stepAt = this.now + 0.1;
    if (still) this.shownStep = step;
    this.needsPaint = true;
  }

  playedAgain() {
    this.stepAt = this.now;
    this.needsPaint = true;
  }

  picturePicked() {
    this.loadAt = this.now;
    this.glass.swap(this.newPage());
    this.glass.shownAt = LONG_AGO;
    this.hovered = this.twinOf(this.hovered?.press.key);
    this.needsPaint = true;
  }

  motionChanged() {
    const { state } = this.site;
    const { route, still } = state;
    if (state.opening) return this.endOpening();
    this.stopWhatMoves();
    if (still) {
      this.journey = 9;
      this.game = this.leavingGame = 0;
      this.shownStep = state.step;
    } else if (route.page === 'fly') this.startFlight();
    this.relayout();
  }

  /** Ends a request on its way, and the game. */
  private stopWhatMoves() {
    this.request = null;
    this.deck.lightNote(null);
    this.flight = null;
    this.site.state.flight.phase = 'off';
  }

  sendRequest(slow: boolean) {
    const isOpen = this.site.state.route.page === 'ship' && this.layers > 0.8;
    this.request = { at: this.now + (isOpen ? 0.1 : 1.4), slow, again: false };
  }

  /** Back to the front, by the shortest way round. */
  faceForward() {
    const circle = Math.PI * 2;
    this.turn -= Math.round(this.turn / circle) * circle;
    this.turnTo = this.tiltTo = 0;
  }

  steer(lane: number) {
    if (this.flight && this.journey >= 1) steerTo(this.flight, lane);
  }

  nudge(direction: -1 | 1) {
    if (this.flight) this.steer(this.flight.lane + direction);
  }

  // What the visitor does to the ship

  repaint() {
    this.needsPaint = true;
  }

  typeKey(character: string) {
    this.key = keyNumber(character);
    this.lastKeyAt = this.now;
    this.needsPaint = true;
  }

  drag(from: Vec2, moved: Vec2) {
    this.turnTo = from[0] - moved[0] * 0.006;
    this.tiltTo = clamp(from[1] + moved[1] * 0.005, -0.35, 0.9);
  }

  get dragged(): Vec2 {
    return [this.turnTo, this.tiltTo];
  }

  get isFlying() {
    return this.flight !== null;
  }

  get isReadable() {
    return this.near > 0.6 || this.apart > 0.6;
  }

  /** The part of the screen under a point in the window, in the glass's own units. */
  pointAt(at: Vec2): Vec2 | null {
    const { canvas } = this.deck;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const sheets = this.glass.page.sheets;
    const found = camera.pointOnGlass(at, aspect, this.pose, this.screen, this.apart, sheets);
    return found && [found[0] * WIDTH, found[1] * HEIGHT];
  }

  hitAt(point: Vec2 | null): Hit | null {
    if (!point || !this.isReadable) return null;
    const [x, y] = point;
    const inside = (hit: Hit) =>
      x > hit.x && x < hit.x + hit.width && y > hit.y && y < hit.y + hit.height;
    return this.glass.page.hits.find(inside) ?? null;
  }

  /** The share of an example's slider at a point on the glass, or nothing away from it. */
  sliderAt([x, y]: Vec2): number | null {
    const { page } = this.glass;
    const slider = page.scene?.slider;
    if (!slider || !page.scene) return null;
    const place = placeOf(page.scene, { stacked: this.deck.isStacked(), onWork: true });
    if (Math.abs(x - place[0]) > 806 * place[2]) return null;
    const axis = slider.axis === 'x' ? 0 : 1;
    const { at } = page.scene;
    const onGlass = (value: number) => place[axis] + ((value - at[axis]) * place[2]) / at[2];
    const from = onGlass(slider.from);
    return clamp(([x, y][axis]! - from) / (onGlass(slider.to) - from));
  }

  private twinOf(key: string | undefined): Hit | null {
    return this.glass.page.hits.find((hit) => hit.press.key === key) ?? null;
  }

  /**
   * Shows what has the keyboard's focus, on the glass or by name. Looked up for each frame, because
   * the page, its layout and the way to it all change while the focus stays where it is.
   */
  private followFocus() {
    const control = focusedControl();
    const twin = control && this.isReadable ? this.twinOf(control.key) : null;
    this.site.state.focusName = control && !twin ? control.name : '';
    if (twin === this.focused) return;
    this.focused = twin;
    this.needsPaint = true;
  }

  endOpening() {
    const { state } = this.site;
    if (!state.opening) return;
    this.wake();
    this.pageChanged(state.route);
  }

  private wake() {
    this.site.state.opening = false;
    this.arrivedAt = this.now + LONG_AGO;
  }

  // Drawing

  frame(seconds: number, detail: number) {
    this.now += seconds;
    const { state } = this.site;
    if (state.opening && this.now - this.arrivedAt > OPENING) this.endOpening();
    this.settle(seconds);
    this.advanceFlight(seconds);
    this.advanceExample(seconds);
    this.followFocus();
    this.drawFrame(detail);
  }

  private flyTo(world: World) {
    if (world === this.world) {
      if (this.journey < 1) this.journey = 1;
      return;
    }
    this.lastWorld = this.world;
    this.world = world;
    this.deck.tint(this.accent());
    this.journey = this.site.state.still ? 9 : 0;
    this.renderer.planets.prepare(world, this.lastWorld);
  }

  private newPage() {
    const { deck, glass, renderer, site } = this;
    return makePage(
      {
        pen: glass.pen,
        site,
        ball: (stop, radius) => renderer.planets.ball(worlds[stop]!, radius),
        stacked: deck.isStacked(),
        sincePick: () => (site.state.still ? 99 : this.now - this.loadAt),
      },
      site.state.route,
    );
  }

  /** Lays the same page out again, for a window of another shape. */
  relayout() {
    if (this.site.state.opening) return;
    this.glass.swap(this.newPage());
    this.hovered = this.twinOf(this.hovered?.press.key);
    this.needsPaint = true;
  }

  private startFlight() {
    this.flight = newFlight();
    this.site.state.near = false;
    this.turnTo = this.tiltTo = 0;
  }

  /** Moves every share towards where it should be. */
  private settle(seconds: number) {
    const { state } = this.site;
    const { still, route } = state;
    const towards = (from: number, to: number, rate: number) =>
      from + (to - from) * (still ? 1 : 1 - Math.exp(-seconds * rate));
    const share = (on: boolean) => (on ? 1 : 0);
    this.near = towards(this.near, share(state.near && !state.opening), 2.6);
    this.apart = towards(this.apart, share(state.apart), 2.4);
    this.layers = towards(this.layers, share(route.page === 'ship'), 2.2);
    this.inside = towards(this.inside, share(route.page !== 'ship' || Boolean(route.job)), 3);
    this.xray = towards(this.xray, share(state.xray), 1.8);
    this.clear = towards(this.clear, share(route.page === 'next' && this.journey > 0.8), 3);
    this.turn = towards(this.turn, this.turnTo, 6);
    this.tilt = towards(this.tilt, this.tiltTo, 6);
    this.journey += seconds / JOURNEY;

    if (route.page === 'plain') {
      this.drain = still ? 1 : Math.min(1, this.drain + seconds / 1.9);
      if (this.drain === 1) state.gone = true;
    } else this.drain = still ? 0 : Math.max(0, this.drain - seconds / 1.2);
  }

  private advanceFlight(seconds: number) {
    const { flight } = this;
    const { state } = this.site;
    if (flight && state.flight.phase === 'off') {
      // The course begins as the ship turns towards the new planet, and skips the rest of the trip.
      this.journey = Math.min(this.journey, camera.TURNING_POINT);
      if (this.journey >= camera.TURNING_POINT || this.lastWorld === this.world) {
        this.journey = 9;
        this.leavingGame = 1;
        state.flight.phase = 'waiting';
      }
    }
    const isOn = flight !== null && state.flight.phase !== 'off';
    this.game += (Number(isOn) - this.game) * (1 - Math.exp(-seconds * 2.6));
    if (!isOn) {
      this.leavingGame *= Math.exp(-seconds * 3);
      if (this.leavingGame < 0.004) this.leavingGame = 0;
      return;
    }
    advance(flight, seconds);
    const stop = Math.min(jobs.length - 1, Math.floor((flight.distance / COURSE) * jobs.length));
    const job = jobs[stop]!;
    Object.assign(state.flight, {
      phase: flight.phase,
      dodged: flight.passed - flight.hits,
      place: `${job.from}: ${job.name}`,
    });
  }

  private advanceExample(seconds: number) {
    const { state } = this.site;
    const { still } = state;
    if (this.now - this.glass.shownAt < 0.7 && !still) return;
    const reach = 1.5 * seconds;
    this.shownStep += clamp(state.step - this.shownStep, -reach, reach);
    if (state.level !== state.levelGoal) {
      const change = clamp(state.levelGoal - state.level, -0.3 * seconds, 0.3 * seconds);
      state.level =
        Math.abs(state.levelGoal - state.level) < 0.001 ? state.levelGoal : state.level + change;
      this.needsPaint = true;
    }
  }

  private accent() {
    // Light enough to read on dark glass, whatever the planet's own colour.
    return cssColour(this.world.middle, (channel) =>
      Math.min(255, Math.round(channel * 0.72 + 78)),
    );
  }

  private paintGlass() {
    const { glass, now } = this;
    const { state } = this.site;
    const { page } = glass;
    const age = now - glass.shownAt;
    const moving =
      age < REVEAL + 0.1 ||
      state.opening ||
      (page.movesFor > 0 && now - Math.max(glass.shownAt, this.loadAt) < page.movesFor);
    // Twice a second or more, for the prompt that blinks.
    if (!this.needsPaint && !moving && now - this.paintedAt < 0.3) return;
    this.needsPaint = false;
    this.paintedAt = now;
    if (state.opening) {
      glass.paintOpening(now - this.arrivedAt - TYPING_STARTS, now, this.accent());
    } else {
      glass.paint({
        now,
        still: state.still,
        lit: this.accent(),
        hovered: this.hovered ?? this.focused,
        focused: this.focused,
        typed: state.typed,
        lastKeyAt: this.lastKeyAt,
        onWork: state.route.page === 'work',
        apart: state.apart,
      });
    }
    this.renderer.loadGlass(glass.canvas);
  }

  /** The example for this page, once its words are in. */
  private examplePicture(): ExamplePicture | undefined {
    const { scene } = this.glass.page;
    const { route, still, level } = this.site.state;
    if (!scene || this.journey <= 0.8) return undefined;
    const shown =
      clamp((this.now - this.glass.shownAt - 0.3) / 0.7) * ease(this.near) * (1 - ease(this.apart));
    if (!shown && !still) return undefined;
    const onWork = route.page === 'work';
    const [x, y, size] = placeOf(scene, { stacked: this.deck.isStacked(), onWork });
    const isPages = scene.id === PAGES;
    return {
      id: scene.id,
      step: isPages ? Math.min(1, this.shownStep) : this.shownStep,
      level: isPages ? this.pageLoaded() : level,
      since: still ? 99 : Math.max(0, this.now - this.stepAt),
      place: [((x / WIDTH) * 2 - 1) * 1.77 - 0.018, -((y / HEIGHT) * 2 - 1) * 0.968 - 0.018, size],
      shown: still ? 1 : shown,
      pointer: still ? [0, 0] : this.pointer,
    };
  }

  /** How much of the example page's picture has arrived. */
  private pageLoaded() {
    const { step, still } = this.site.state;
    if (!step || still) return 1;
    return clamp((this.now - this.loadAt) / LOAD_TIMES[step - 1]!);
  }

  private lightsOn() {
    const { route } = this.site.state;
    return jobs.reduce((bits, job, index) => {
      const on =
        ('job' in route && route.job === job.slug) ||
        (route.page === 'tool' && usedAt(job, route.tool));
      return on ? bits | (1 << index) : bits;
    }, 0);
  }

  private requestPulse(): { head: number[]; tail: number[] } {
    const { request } = this;
    const { state } = this.site;
    const seconds = request ? this.now - request.at : -1;
    if (!request || seconds < 0) return { head: NO_PULSE, tail: NO_PULSE };
    const pulse = pulseAt(seconds, request.slow && !request.again);
    if (pulse.over) {
      if (request.slow && !request.again) {
        this.request = { at: this.now, slow: true, again: true };
      } else {
        const { route } = state;
        const job = route.page === 'ship' && route.job ? jobBy(route.job) : undefined;
        state.caption = request.slow
          ? shipWords.traceDone(tracedJob.name)
          : shipWords.requestDone(job?.name ?? shipWords.title);
        this.request = null;
        this.deck.lightNote(null);
      }
      return { head: NO_PULSE, tail: NO_PULSE };
    }
    const [layer, line] = shipWords.request[pulse.leg]!;
    this.deck.lightNote(layer);
    if (!request.slow) state.caption = line;
    else if (request.again) state.caption = shipWords.traceAfter;
    else state.caption = pulse.leg < 2 ? shipWords.traceStart : shipWords.traceSlow;
    return { head: [...pulse.head, pulse.brightness], tail: [...pulse.tail, 0] };
  }

  private drawFrame(detail: number) {
    const { deck, flight, now, renderer, world } = this;
    const { state } = this.site;
    const { still, route } = state;
    const { canvas } = deck;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const pixels: Vec2 = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
      [canvas.width, canvas.height] = pixels;
    }

    const aspect = width / height;
    const journey = clamp(this.journey);
    const middle = camera.swell(journey);
    const leaving = journey < camera.TURNING_POINT;
    const shownWorld = leaving ? this.lastWorld : world;
    const hurt = flight !== null && flight.sinceHit < 0.4;
    const parts = this.movingParts(journey);
    this.pose = camera.poseOf({
      ...{ now, still, near: this.near, apart: this.apart, layers: this.layers, game: this.game },
      across: flight?.across ?? 0,
      lean: flight?.lean ?? 0,
      shake: hurt ? 0.05 * Math.sin(now * 50) : 0,
      turn: this.turn,
      tilt: this.tilt,
      pointer: this.pointer,
      journey,
      flightLean: Math.sign(world.at[0]),
      aspect,
    });
    this.screen = camera.screenOf(parts.lid, this.layers);
    const view = camera.viewOf(this.pose);
    const planetAt = camera.planetAt({
      world: shownWorld,
      journey,
      apart: this.apart,
      game: this.game,
      distance: flight ? FAR * (1 - flight.distance / COURSE) : 0,
      narrow: aspect < 1.2,
    });
    const holeInView = world === worlds.next && dot(planetAt, view.forward) > 0;

    this.paintGlass();
    if (journey > 0.06) renderer.planets.paintSome(world);
    if (now - this.lastKeyAt > 0.13) this.key = NO_KEY;
    const example = this.examplePicture();
    const pulse = this.requestPulse();
    const flying = flight?.phase === 'flying' ? 0.75 : 0;
    const sinceArrival = now - this.arrivedAt;
    const flicker = sinceArrival < TYPING_STARTS ? 0.3 * Math.sin(now * 60) : 0;

    renderer.draw({
      ...{ width, height, detail, parts, planetAt, hurt, example },
      now: still ? 3 : now,
      pose: this.pose,
      screen: this.screen,
      world: shownWorld,
      sun: mix3(this.lastWorld.sun, world.sun, ease((journey - 0.2) / 0.6)),
      glow: mix3(this.lastWorld.glow, world.glow, ease(journey)),
      accent: world.middle,
      screenLight: still ? 1 : clamp((sinceArrival - TYPING_STARTS + 0.5) / 0.4) * (1 + flicker),
      speed: still ? 0 : Math.max(middle * (1 - this.game), this.game * flying),
      blur: example?.id === PAGES && route.page === 'work' ? (1 - example.level) * 6 : 0,
      layers: ease(this.layers),
      inside: this.inside,
      xrayAt: this.xray < 0.004 ? -9 : mix(-1, deck.xrayLine() / 50 - 1, this.xray),
      pulse: pulse.head,
      pulseTail: pulse.tail,
      rocks: paddedRocks(
        flight && this.game > 0 && state.flight.phase !== 'off' ? rocksAhead(flight, scatter) : [],
      ),
      key: this.key,
      lights: this.lightsOn(),
      lightCount: jobs.length,
      apart: ease(this.apart),
      sheets: this.glass.page.sheets,
      drain: this.drain,
      clear: this.clear,
      holeAt: holeInView ? camera.project(planetAt, view, aspect) : [0, 0],
    });
    this.placeNotes(view, aspect, width, height);
    this.moveMarker();
  }

  private movingParts(journey: number): camera.Parts {
    const { flight, leavingGame } = this;
    const { still } = this.site.state;
    const parts = camera.partsOf(journey, this.now - this.arrivedAt, still);
    if (!leavingGame) return parts;
    parts.lid *= 1 - leavingGame;
    parts.wings = Math.max(parts.wings, leavingGame);
    parts.spin = Math.PI * (flight ? 1 : 2 - leavingGame);
    parts.burn = flight ? (flight.phase === 'done' ? 0.15 : 0.75) : 0;
    parts.jets = flight ? clamp(flight.lean * 8, -1, 1) : 0;
    return parts;
  }

  private placeNotes(view: camera.View, aspect: number, width: number, height: number) {
    const shown = ease(this.layers) > 0.75 && this.site.state.route.page === 'ship';
    if (!shown || this.deck.isStacked()) return this.deck.placeNotes(null);
    const left = width * 0.665;
    this.deck.placeNotes(
      LAYER_ENDS.map((end, index) => {
        const away = end.map((v, i) => v - this.pose.eye[i]!) as typeof end;
        const [x, y] = camera.project(away, view, aspect);
        const top = height * (0.13 + index * 0.16);
        const point = `${((x + 1) * width) / 2} ${((1 - y) * height) / 2}`;
        return {
          move: `translate(${left}px, ${top}px)`,
          line: `M${left - 12} ${top + 11}H${left - 40}L${point}`,
        };
      }),
    );
  }

  private moveMarker() {
    const { flight, site } = this;
    if (flight && site.state.flight.phase !== 'off') {
      const along = (flight.distance / COURSE) * (jobs.length - 1.001);
      const at = Math.min(jobs.length - 2, Math.floor(along));
      const [from, to] = [stops[Math.max(0, at)]!, stops[at + 1]!];
      return this.deck.moveMarker({ from, to, share: along - at });
    }
    const nameOf = (world: World) => stops.find((stop) => worlds[stop] === world);
    const from = nameOf(this.lastWorld);
    const to = nameOf(this.world);
    const onTheWay = this.journey < 1 && from && to;
    this.deck.moveMarker(onTheWay ? { from, to, share: ease(this.journey) } : null);
  }

  /** What the info page says about this site's own speed. */
  reportSpeed(largestPaint: number, frameTime: number) {
    const seconds = largestPaint ? (largestPaint / 1000).toFixed(1) : null;
    const speed = info.speed(seconds, Math.round(1000 / frameTime));
    if (speed === this.site.state.speed) return;
    this.site.state.speed = speed;
    if (this.site.state.route.page === 'info') this.relayout();
  }
}

/** The number the examples' shader knows the web page example by. */
const PAGES = 1;
