import { watch } from 'vue';
import type { Site } from '../site/site';
import { connect } from './controls';
import { BODY, DISPLAY } from './glass/page';
import { Renderer } from './gl/renderer';
import { ShipEngine, type Deck } from './ship';
import { worldOf, worlds } from './worlds';

export interface StartOptions {
  opening: boolean;
  /** Draw it even without a graphics chip. */
  evenSlowly: boolean;
  /** The graphics chip has taken the picture away. */
  onLost: () => void;
}

const newContext = (canvas: HTMLCanvasElement, evenSlowly: boolean) =>
  canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: !evenSlowly,
  });

/** Chrome does not count drawing without a graphics chip as a caveat, so its name has to tell. */
function drawsInSoftware(gl: WebGL2RenderingContext) {
  // Firefox gives the name without the extension, and warns when it is used.
  const named = navigator.userAgent.includes('Firefox')
    ? null
    : gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(named?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/** Whether the browser can draw the ship at all, however slowly. */
export const canDraw = () => newContext(document.createElement('canvas'), true) !== null;

/**
 * Starts the ship, and returns how to stop it. Returns nothing when the browser has no graphics
 * chip to draw with, because the ship would then be too slow to enjoy.
 */
export async function startShip(site: Site, deck: Deck, options: StartOptions) {
  const { canvas } = deck;
  const gl = newContext(canvas, options.evenSlowly);
  if (!gl || (!options.evenSlowly && drawsInSoftware(gl))) return undefined;

  const fonts = [`400 40px ${BODY}`, `400 90px ${DISPLAY}`];
  const small = innerWidth <= 760;
  const [renderer] = await Promise.all([
    Renderer.create(gl, worldOf(site.state.route) ?? worlds.home!, small),
    // The letters are painted once, so a font that comes later would never be seen.
    ...fonts.map((font) => document.fonts.load(font)),
  ]);

  const ship = new ShipEngine(site, renderer, deck, options.opening);
  site.board(ship);
  const disconnect = connect(ship, site, deck);
  const { state } = site;
  const stopWatching = [
    watch(
      () => state.focused?.key,
      () => ship.focusChanged(),
    ),
    watch(deck.isStacked, () => ship.relayout()),
    watch(
      () => [
        state.typed,
        state.showMyPart,
        state.since,
        state.log.length,
        state.match,
        state.level,
      ],
      () => ship.repaint(),
    ),
    // These pages are laid out from what the visitor has chosen.
    watch(
      () => [state.showMyPart, state.since, state.match],
      () => ship.relayout(),
    ),
  ];

  const loop = startLoop(ship, site, canvas);
  const stop = () => {
    loop.stop();
    disconnect();
    for (const end of stopWatching) end();
    site.board(undefined);
  };
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      stop();
      options.onLost();
    },
    { once: true },
  );
  return stop;
}

// Frame times in milliseconds. A screen draws one every 16.7.
const TOO_SLOW = 24;
const FAST = 17.6;
const FRAMES_BETWEEN_CHANGES = 24;
// A tab that was hidden goes on from where it was. A slow computer still flies in real time.
const LONGEST_STEP = 0.25;
const LOWEST_DETAIL = 0.42;
const HIGHEST_DETAIL = 1.5;

/** Draws the ship again and again, in as much detail as this computer can keep up with. */
function startLoop(ship: ShipEngine, site: Site, canvas: HTMLCanvasElement) {
  let last = performance.now();
  let frameTime = 1000 / 60;
  let frames = 0;
  let request = 0;
  let isSeen = true;
  let limit = HIGHEST_DETAIL;
  // Starts at about a million pixels, which most computers can draw in time.
  let detail = Math.min(1, Math.sqrt(1e6 / (canvas.clientWidth * canvas.clientHeight || 1)));

  function adapt() {
    if (frameTime > TOO_SLOW && detail > LOWEST_DETAIL) {
      detail = Math.max(LOWEST_DETAIL, detail * 0.84);
      limit = Math.max(0.7, Math.min(limit, detail * 1.02));
    } else if (frameTime < FAST) {
      limit = Math.min(HIGHEST_DETAIL, limit * 1.006);
      detail = Math.min(detail * 1.06, limit, Math.max(detail, devicePixelRatio || 1));
    }
  }

  const draw = (time: number) => {
    request = requestAnimationFrame(draw);
    const passed = time - last;
    last = time;
    if (!isSeen || site.state.gone) return;
    frameTime += (passed - frameTime) * 0.08;
    frames++;
    if (frames > 40 && frames % FRAMES_BETWEEN_CHANGES === 0) adapt();
    if (frames % 60 === 0) ship.reportSpeed(largestPaint, frameTime);
    ship.frame(Math.min(LONGEST_STEP, Math.max(0, passed / 1000)), detail);
  };

  let largestPaint = 0;
  const paints = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) largestPaint = entry.startTime;
  });
  // Safari reports no largest paint before version 26.2, and the page then says nothing of it.
  paints.observe({ type: 'largest-contentful-paint', buffered: true });

  const view = new IntersectionObserver(([entry]) => {
    isSeen = entry?.isIntersecting ?? true;
  });
  view.observe(canvas);
  request = requestAnimationFrame(draw);

  return {
    stop() {
      cancelAnimationFrame(request);
      view.disconnect();
      paints.disconnect();
    },
  };
}
