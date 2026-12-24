import { clamp, cross, dot, ease, mix, mix3, normalize, scale, step, subtract } from './maths';
import type { Vec2, Vec3 } from './maths';
import { FAR } from './flight';
import { worlds, type World } from './worlds';

/** How strongly the view is zoomed. The shaders use the same number. */
export const ZOOM = 1.9;
/** Half the width and height of the glass, in the ship's own units. */
export const SCREEN_HALF: Vec2 = [1.5, 0.82];
/** How far apart the sheets of glass spread. The composite shader uses the same number. */
const SHEET_GAP = 0.4;

// The hinge, and the screen's angle when the lid is shut and when it is open.
const LID_SHUT = -1.871;
const LID_OPEN = 0.12;

/** Everything that decides where the camera is. Each share runs from 0 to 1. */
export interface Motion {
  /** Seconds since the ship arrived, for the small drift it always has. */
  now: number;
  still: boolean;
  /** Close to the screen, with the sheets apart, or with the ship's layers apart. */
  near: number;
  apart: number;
  layers: number;
  /** In the dodging game. */
  game: number;
  across: number;
  lean: number;
  shake: number;
  /** Turned by hand, in radians. */
  turn: number;
  tilt: number;
  /** The pointer, from -1 to 1. */
  pointer: Vec2;
  /** On the way to another planet. 1 has arrived. */
  journey: number;
  flightLean: number;
  aspect: number;
}

export interface Pose {
  eye: Vec3;
  target: Vec3;
  roll: number;
}

/** 0 at both ends of a journey, 1 in the middle. */
export const swell = (journey: number) => Math.sin(Math.PI * clamp(journey)) ** 2;

export function poseOf(motion: Motion): Pose {
  const { now, still, aspect, game } = motion;
  const drift = still ? 0 : 1;
  const tall = aspect < 1.2;
  const middle = swell(motion.journey);
  const apart = ease(motion.apart);
  const layers = ease(motion.layers);
  const near = ease(motion.near) * (1 - 0.95 * middle) * (1 - apart) * (1 - layers);

  // Close up, the glass just fills the width. From further off, a narrow window needs more room.
  const close = Math.max(2.3, (SCREEN_HALF[0] * ZOOM) / aspect / 0.93);
  const away = 5.1 * Math.max(1, 1.25 / aspect);
  const toSheets = 4.05 * Math.max(1, 1.3 / aspect);
  const back = mix(mix(away, toSheets, apart), tall ? 7.4 : 7.2, layers);
  const distance = mix(back, close, near) * mix(1, tall ? 1.6 : 2, game);

  const [across, down] = motion.pointer;
  const turn =
    motion.turn +
    game * (tall ? 0.72 : 0.52) +
    across * mix(0.22, 0.06, near) * (1 - game) +
    mix(mix(mix(-0.62, -0.6, apart), -0.55, layers), 0, near) +
    drift * Math.sin(now * 0.23) * mix(0.05, 0.008, near);
  const tilt =
    motion.tilt -
    down * mix(0.12, 0.035, near) +
    mix(mix(mix(0.24, 0.16, apart), 0.13, layers), 0.13, near) +
    0.1 * game;

  const whole: Vec3 = [0, -0.12 - 0.22 * game, -0.1];
  const sheets: Vec3 = [0.12, 0.19, 0.34];
  const inside: Vec3 = tall ? [0, 0.05, -0.1] : [0.92, -0.12, 0.28];
  const target = mix3(mix3(mix3(whole, sheets, apart), inside, layers), [0, 0.23, -0.3], near);

  const eye: Vec3 = [
    target[0] + Math.sin(turn) * Math.cos(tilt) * distance,
    target[1] + Math.sin(tilt) * distance + drift * Math.sin(now * 0.5) * mix(0.05, 0.006, near),
    target[2] + Math.cos(turn) * Math.cos(tilt) * distance,
  ];
  const slide = motion.across * 0.5 * game;
  eye[0] -= slide;
  target[0] -= slide;
  const roll = drift * middle * 0.05 * motion.flightLean + (motion.lean + motion.shake) * game;
  return { eye, target, roll };
}

export interface View {
  forward: Vec3;
  right: Vec3;
  up: Vec3;
}

export function viewOf({ eye, target, roll }: Pose): View {
  const forward = normalize(subtract(target, eye));
  const right = normalize(cross(forward, [Math.sin(roll), Math.cos(roll), 0]));
  return { forward, right, up: cross(right, forward) };
}

export interface Screen {
  /** The middle of the glass, and the way up along it. */
  at: Vec3;
  up: Vec3;
}

export function screenOf(lid: number, layers: number): Screen {
  const angle = mix(LID_SHUT, LID_OPEN, lid);
  const lift = ease(layers);
  return {
    at: [
      0,
      -0.46 + 0.9 * Math.cos(angle) + 1.04 * lift,
      -0.2 - 0.9 * Math.sin(angle) - 0.05 * lift,
    ],
    up: [0, Math.cos(angle), -Math.sin(angle)],
  };
}

/** Where a point in space lands in the window, from -1 to 1 each way. */
export function project(direction: Vec3, view: View, aspect: number): Vec2 {
  const away = dot(direction, view.forward);
  return [
    ((dot(direction, view.right) / away) * ZOOM) / aspect,
    (dot(direction, view.up) / away) * ZOOM,
  ];
}

/**
 * Which part of the glass is under a point in the window, as shares of its width and height, or
 * nothing when it is off the glass. The front sheet wins when the page is spread apart.
 */
export function pointOnGlass(
  [x, y]: Vec2,
  aspect: number,
  pose: Pose,
  screen: Screen,
  apart: number,
  sheets: readonly number[],
): Vec2 | null {
  const view = viewOf(pose);
  const direction = normalize(
    [0, 1, 2].map(
      (i) => view.forward[i]! * ZOOM + view.right[i]! * x * aspect + view.up[i]! * y,
    ) as Vec3,
  );
  const facing: Vec3 = [0, -screen.up[2], screen.up[1]];
  const spread = ease(apart);
  const isSpread = spread > 0.01;
  for (let sheet = isSpread ? 3 : 0; sheet >= 0; sheet--) {
    const middle = screen.at.map((v, i) => v + facing[i]! * spread * sheet * SHEET_GAP) as Vec3;
    const reach = dot(subtract(middle, pose.eye), facing) / dot(direction, facing);
    const hit = subtract(pose.eye.map((v, i) => v + direction[i]! * reach) as Vec3, middle);
    const across = (hit[0] / SCREEN_HALF[0]) * 0.5 + 0.5;
    const down = (-dot(hit, screen.up) / SCREEN_HALF[1]) * 0.5 + 0.5;
    const top = isSpread && sheet ? sheets[sheet - 1]! : 0;
    const bottom = isSpread && sheet < 3 ? sheets[sheet]! : 1;
    if (reach > 0 && across > 0 && across < 1 && down > top && down < bottom) {
      return [across, down];
    }
  }
  return null;
}

const turnY = ([x, y, z]: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c - z * s, y, x * s + z * c];
};

/** The first part of a journey leaves the old planet. After that the new one comes closer. */
export const TURNING_POINT = 0.42;

/** Where the planet hangs at this moment. */
export function planetAt({
  world,
  journey,
  apart,
  game,
  distance,
  narrow,
}: {
  world: World;
  journey: number;
  apart: number;
  game: number;
  /** Still to fly in the game, from `FAR` to 0. */
  distance: number;
  narrow: boolean;
}): Vec3 {
  const leaving = journey < TURNING_POINT;
  let place: Vec3;
  if (leaving) {
    place = turnY(world.at, ease(journey / TURNING_POINT) * 1.9 * Math.sign(world.at[0]));
  } else {
    const left = 1 - (journey - TURNING_POINT) / (1 - TURNING_POINT);
    place = scale(world.at, 1 + 9 * left ** 3);
  }
  // The black hole hangs far to the side, where a narrow window would not show it.
  if (narrow && world === worlds.next) place = [place[0] * 0.55, place[1], place[2]];
  place = turnY(place, -ease(apart) * 0.6);
  if (game > 0.002 && !leaving) {
    // Straight ahead, and as large as the flight has left it.
    const size = 0.54 / (1 + (distance / FAR) * 9);
    const spread = ZOOM / size;
    const reach = world.size * Math.sqrt(1 + spread * spread);
    place = mix3(place, [0, 0.04 * reach, -reach], ease(game));
  }
  return place;
}

/** The ship's own moving parts. */
export interface Parts {
  lid: number;
  spin: number;
  burn: number;
  jets: number;
  wings: number;
}

export const ARRIVAL = 1.2;

/** A turning jet: fires one way to start a turn, then the other way to stop it. */
const jetsFor = (time: number, from: number, to: number) => {
  const middle = (from + to) / 2;
  return (
    step(time, from, from + 0.05) -
    2 * step(time, middle - 0.03, middle + 0.03) +
    step(time, to - 0.05, to)
  );
};

/**
 * The ship flies as a real one would: it folds shut, turns, burns against its direction of travel,
 * then turns back and opens.
 */
export function partsOf(journey: number, sinceArrival: number, still: boolean): Parts {
  if (still) return { lid: 1, spin: 0, burn: 0, jets: 0, wings: 0 };
  const parts: Parts = {
    lid: ease((sinceArrival - 0.7) / 0.95),
    spin: 0,
    burn: 0,
    jets: 0,
    wings: 0,
  };
  if (journey < 1) {
    parts.lid *= 1 - step(journey, 0, 0.2) * (1 - step(journey, 0.8, 0.98));
    parts.wings = ease((journey - 0.1) / 0.18) * (1 - ease((journey - 0.74) / 0.16));
    parts.spin = Math.PI * (ease(journey / 0.4) + ease((journey - 0.64) / 0.34));
    parts.burn = step(journey, 0.27, 0.4) * (1 - step(journey, 0.6, 0.7));
    parts.jets = jetsFor(journey, 0.02, 0.38) + jetsFor(journey, 0.65, 0.97);
  }
  if (sinceArrival < ARRIVAL) {
    parts.spin = Math.PI * (1 + ease(sinceArrival / 0.95));
    parts.burn = 1 - step(sinceArrival, 0.1, 0.5);
    parts.jets =
      step(sinceArrival, 0.1, 0.2) -
      2 * step(sinceArrival, 0.45, 0.55) +
      step(sinceArrival, 0.85, 0.95);
  }
  return parts;
}
