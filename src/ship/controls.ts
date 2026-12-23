import type { Vec2 } from './maths';
import type { Deck, ShipEngine } from './ship';
import type { Site } from '../site/site';

/** A press shorter than this, in pixels, is a click and not a drag. */
const DRAG = 6;
/** Pasted text longer than this is a job advert, not something to run. */
const LONG_PASTE = 24;
const SHORT_LIST = 60;

const STEERING: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 };

/** Connects the mouse, touch and keyboard to the ship. Returns how to disconnect them. */
export function connect(ship: ShipEngine, site: Site, { canvas, prompt }: Deck): () => void {
  const { state } = site;
  const stop = new AbortController();
  const options = { signal: stop.signal };
  let press: { at: Vec2; turned: Vec2; dragged: boolean; slides: boolean } | null = null;
  const typedBefore: string[] = [];
  let recalled = 0;

  const placeOf = (event: PointerEvent): Vec2 => {
    const box = canvas.getBoundingClientRect();
    return [
      ((event.clientX - box.left) / box.width) * 2 - 1,
      ((event.clientY - box.top) / box.height) * 2 - 1,
    ];
  };
  const onGlass = (event: PointerEvent) => {
    const [x, y] = placeOf(event);
    return ship.pointAt([x, -y]);
  };
  // Touch would bring up its keyboard, so only a mouse or pen puts the visitor at the prompt.
  const focusPrompt = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') prompt.focus({ preventScroll: true });
  };
  const steerTo = ([x]: Vec2) => ship.steer(x < -0.3 ? -1 : x > 0.3 ? 1 : 0);

  function slide(point: Vec2 | null) {
    const share = point && ship.sliderAt(point);
    if (share !== null) site.slideTo(share);
    ship.repaint();
  }

  canvas.addEventListener(
    'pointermove',
    (event) => {
      ship.pointer = placeOf(event);
      if (ship.isFlying) return steerTo(ship.pointer);
      if (press?.slides) return slide(onGlass(event));
      if (press) {
        const moved: Vec2 = [event.clientX - press.at[0], event.clientY - press.at[1]];
        press.dragged ||= Math.hypot(...moved) > DRAG;
        if (press.dragged) ship.drag(press.turned, moved);
        return;
      }
      const point = onGlass(event);
      const hit = ship.hitAt(point);
      if (hit !== ship.hovered && event.pointerType !== 'touch') {
        ship.hovered = hit;
        ship.repaint();
      }
      canvas.style.cursor = hit || (point && !ship.isReadable) ? 'pointer' : 'grab';
    },
    options,
  );

  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button) return;
      ship.pointer = placeOf(event);
      if (ship.isFlying) {
        steerTo(ship.pointer);
        event.preventDefault();
        return focusPrompt(event);
      }
      const point = onGlass(event);
      const slides =
        point !== null && ship.isReadable && !ship.hitAt(point) && ship.sliderAt(point) !== null;
      press = {
        at: [event.clientX, event.clientY],
        turned: ship.dragged,
        dragged: slides,
        slides,
      };
      if (slides) slide(point);
      canvas.setPointerCapture(event.pointerId);
    },
    options,
  );

  canvas.addEventListener(
    'pointerup',
    (event) => {
      const ended = press;
      press = null;
      if (!ended) return;
      focusPrompt(event);
      if (!ended.dragged) click(onGlass(event));
      if (state.near && !state.apart) ship.faceForward();
    },
    options,
  );

  function click(point: Vec2 | null) {
    if (state.opening) return ship.endOpening();
    const hit = ship.hitAt(point);
    if (hit) hit.press.run();
    else if (!ship.isReadable) state.near = true;
    else if (!point && !state.apart) state.near = false;
  }

  canvas.addEventListener('pointercancel', () => (press = null), options);
  canvas.addEventListener(
    'pointerleave',
    () => {
      if (!press) ship.pointer = [0, 0];
    },
    options,
  );

  function moveExample(direction: -1 | 1) {
    const { route } = state;
    if (route.page !== 'work') return;
    const slider = ship.glass.page.scene?.slider;
    if (slider) return site.slideTo(state.level + direction * 0.04);
    site.stepBy(direction);
  }

  function recall(direction: -1 | 1) {
    recalled = Math.max(0, Math.min(typedBefore.length, recalled + direction));
    state.typed = typedBefore[recalled] ?? '';
  }

  function runTyped() {
    if (state.typed) typedBefore.push(state.typed);
    recalled = typedBefore.length;
    const line = state.typed;
    state.typed = '';
    site.run(line);
  }

  function goBack() {
    state.typed = '';
    const { route } = state;
    if (state.near && route.page === 'home') state.near = false;
    else site.open(route.page === 'work' ? { page: 'job', job: route.job } : { page: 'home' });
  }

  document.addEventListener(
    'keydown',
    (event) => {
      const { key, target } = event;
      if (event.metaKey || event.ctrlKey || event.altKey || state.gone) return;
      const onControl = target instanceof HTMLElement && target.matches('a, button');
      if (state.opening) {
        // Tab goes on to do its own work, and so does a key on a link or a button.
        if (key !== 'Tab' && !onControl) event.preventDefault();
        return ship.endOpening();
      }
      if (key === 'Tab') return;
      const steering = STEERING[key];
      if (ship.isFlying && steering && state.flight.phase !== 'done') {
        event.preventDefault();
        if (!event.repeat) site.nudge(steering);
        return;
      }
      const atPrompt = target === prompt;
      const inField = target instanceof HTMLElement && target.matches('input, textarea');
      if (inField && !atPrompt) return;

      if (key.length === 1) {
        // Space and a letter mean something else on a link or a button.
        if (onControl && key === ' ') return;
        ship.typeKey(key);
        if (!atPrompt) prompt.focus({ preventScroll: true });
      } else if (key === 'Escape') {
        ship.typeKey('\u001b');
        goBack();
      } else if (onControl) return;
      else if (key === 'Enter') {
        event.preventDefault();
        ship.typeKey('\n');
        if (ship.isFlying) site.finishFlight();
        else runTyped();
      } else if (key === 'ArrowUp' || key === 'ArrowDown') {
        if (!atPrompt) return;
        event.preventDefault();
        recall(key === 'ArrowUp' ? -1 : 1);
      } else if (steering && !state.typed) {
        event.preventDefault();
        moveExample(steering);
      }
      ship.repaint();
    },
    options,
  );

  prompt.addEventListener(
    'input',
    () => {
      state.near = true;
      ship.repaint();
    },
    options,
  );

  prompt.addEventListener(
    'paste',
    (event) => {
      const text = event.clipboardData?.getData('text') ?? '';
      if (text.length <= LONG_PASTE && state.route.page !== 'match') return;
      event.preventDefault();
      site.compareTools(text, text.length < SHORT_LIST);
    },
    options,
  );

  return () => stop.abort();
}
