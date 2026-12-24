import { jobs } from '../content';
import { stopOf, type Route } from '../site/routes';
import { type Vec3, normalize, scale } from './maths';

/** The kinds of planet `shaders/planet.glsl` can paint. The black hole is drawn by the scene. */
export const KIND = {
  violetGas: 0,
  living: 1,
  goldGas: 2,
  hotRock: 3,
  paleGas: 4,
  ice: 5,
  blackHole: 6,
};

export interface World {
  /** Three colours, dark to light, as linear light. */
  dark: Vec3;
  middle: Vec3;
  light: Vec3;
  /** The light its sky throws on the ship from the screen side. */
  glow: Vec3;
  /** Where it hangs, seen from the ship: across, up and away. */
  at: Vec3;
  size: number;
  /** How solid its rings are. 0 has none. */
  ring: number;
  kind: number;
  sun: Vec3;
  /** How thick its air looks. */
  air: number;
  /** Its moon: place against the planet, then size. A size of 0 has none. */
  moon: [number, number, number, number];
  /** Light from the ground at night: a colour, then 1 when it also shows by day. */
  night: [number, number, number, number];
}

interface Sketch extends Omit<World, 'dark' | 'middle' | 'light' | 'glow'> {
  colours: [dark: string, middle: string, light: string, glow: string];
}

// Far enough that moving round the ship never shifts it, as with a real planet.
const DISTANCE = 100;

const linear = (hex: string) =>
  [1, 3, 5].map((at) => (parseInt(hex.slice(at, at + 2), 16) / 255) ** 2.2) as Vec3;

function world({ colours, at, size, ...rest }: Sketch): World {
  const [dark, middle, light, glow] = colours.map(linear) as [Vec3, Vec3, Vec3, Vec3];
  return {
    ...{ dark, middle, light, glow },
    at: scale(normalize(at), DISTANCE),
    size: size * DISTANCE,
    ...rest,
  };
}

const noMoon: World['moon'] = [0, 0, 0, 0];
const darkNight: World['night'] = [0, 0, 0, 0];

const drawn: Record<string, World> = {
  home: world({
    colours: ['#5b1f7a', '#ff7a5c', '#ffd0a0', '#ffd9c4'],
    at: [-0.72, 0.2, -1],
    size: 0.5,
    ring: 1,
    kind: KIND.violetGas,
    sun: [0.8, 0.5, 0.42],
    air: 1,
    moon: [1.1, 0.55, 0.9, 0.05],
    night: darkNight,
  }),
  automattic: world({
    colours: ['#23204a', '#e58a55', '#ffe2c2', '#ffe3c0'],
    at: [0.78, 0.28, -1],
    size: 0.54,
    ring: 0,
    kind: KIND.living,
    sun: [-0.8, 0.55, 0.4],
    air: 1.5,
    moon: [-1.15, 0.62, 0.7, 0.07],
    night: [3.2, 1.9, 0.8, 0],
  }),
  'wp-engine': world({
    colours: ['#6b260c', '#f2a53a', '#ffe8c4', '#fff0c8'],
    at: [-0.8, -0.06, -1],
    size: 0.56,
    ring: 1,
    kind: KIND.goldGas,
    sun: [0.7, 0.6, 0.45],
    air: 1.1,
    moon: [1.5, 0.42, 0.8, 0.075],
    night: [1.1, 1.3, 1.8, 0],
  }),
  mackessy: world({
    colours: ['#43130c', '#c9542c', '#dca07a', '#ffd6c6'],
    at: [0.76, 0.02, -1],
    size: 0.5,
    ring: 0,
    kind: KIND.hotRock,
    sun: [-0.75, 0.5, 0.5],
    air: 0.55,
    moon: noMoon,
    night: [3, 0.75, 0.12, 1],
  }),
  courseco: world({
    colours: ['#b5695a', '#f7ad84', '#ffe9d6', '#ffe2d2'],
    at: [-0.74, 0.3, -1],
    size: 0.42,
    ring: 1.6,
    kind: KIND.paleGas,
    sun: [0.8, 0.45, 0.5],
    air: 1.2,
    moon: [1.25, -0.5, 1, 0.1],
    night: darkNight,
  }),
  next: world({
    colours: ['#8a2f08', '#ff9d3f', '#fff1d8', '#ffe6c4'],
    at: [0.43, 0, -1],
    size: 0.036,
    ring: 0,
    kind: KIND.blackHole,
    sun: [-0.7, 0.5, 0.5],
    air: 0,
    moon: noMoon,
    night: darkNight,
  }),
  college: world({
    colours: ['#3a1d4e', '#c58fd6', '#fff0ea', '#f3dcff'],
    at: [0.66, 0.34, -1],
    size: 0.36,
    ring: 0,
    kind: KIND.ice,
    sun: [-0.7, 0.6, 0.5],
    air: 0.3,
    moon: noMoon,
    night: darkNight,
  }),
};

const spareColours: Sketch['colours'][] = [
  ['#1d3a4e', '#5fb8a8', '#f0fff4', '#d8fff0'],
  ['#4a1530', '#e0657a', '#ffe0d8', '#ffd8dc'],
  ['#2c2a5a', '#7f9be8', '#eef2ff', '#dfe6ff'],
  ['#4a3a10', '#c9b45a', '#fff8d8', '#fff4cc'],
];
const spareKinds = [KIND.paleGas, KIND.living, KIND.goldGas, KIND.ice];

/** A planet for a job that has none drawn for it, on the other side from the stop before it. */
function spareWorld(stop: number): World {
  const side = stop % 2 ? -1 : 1;
  return world({
    colours: spareColours[stop % spareColours.length]!,
    at: [0.75 * side, 0.2, -1],
    size: 0.5,
    ring: stop % 3 ? 0 : 1,
    kind: spareKinds[(stop + (stop >> 2)) % spareKinds.length]!,
    sun: [-0.75 * side, 0.5, 0.45],
    air: 1,
    moon: noMoon,
    night: darkNight,
  });
}

/** One for each stop: every job, then what is next. `home` is where the ship starts. */
export const worlds: Record<string, World> = {
  ...drawn,
  ...Object.fromEntries(
    jobs.map((job, stop) => [job.slug, drawn[job.slug] ?? spareWorld(stop)] as const),
  ),
};

export const stops = [...jobs.map((job) => job.slug), 'next'];

/** The planet a page is at. Nothing for a page that can be read at any of them. */
export function worldOf(route: Route): World | undefined {
  const stop = stopOf(route);
  return stop ? worlds[stop] : undefined;
}
