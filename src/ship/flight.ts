/** The dodging game, without its drawing. Distances are in ship lengths, times in seconds. */

/** The rocks in each wave: 1 left, 2 middle, 4 right. There is always a gap one step away. */
export const WAVES = [2, 1, 4, 1, 3, 5, 6, 5, 3, 1, 5, 6, 4, 5, 3, 5, 6, 5, 3, 5];

const LANE = 4.3;
const FIRST_WAVE = 24;
const WAVE_GAP = 34;
export const COURSE = FIRST_WAVE + WAVES.length * WAVE_GAP;
/** How far off the planet looks when the flight starts. */
export const FAR = 150;

const LANES = [-1, 0, 1];
// The scene's shader has room for eight rocks, each a place and a size.
const ROCKS_DRAWN = 8;

export interface Flight {
  phase: 'waiting' | 'flying' | 'done';
  /** The lane steered to: -1, 0 or 1. */
  lane: number;
  /** Where the ship is on its way there. */
  across: number;
  distance: number;
  /** Waves passed. */
  passed: number;
  hits: number;
  /** Seconds since the last rock was hit. */
  sinceHit: number;
  lean: number;
  rocks: number[];
}

export const newFlight = (): Flight => ({
  phase: 'waiting',
  lane: 0,
  across: 0,
  distance: 0,
  passed: 0,
  hits: 0,
  sinceHit: Infinity,
  lean: 0,
  rocks: [...WAVES],
});

/** The first rock waits until the visitor steers. */
export function steerTo(flight: Flight, lane: number) {
  if (flight.phase === 'done') return;
  flight.lane = Math.max(-1, Math.min(1, lane));
  if (flight.lane) flight.phase = 'flying';
}

export function advance(flight: Flight, seconds: number) {
  if (flight.phase === 'flying') {
    flight.distance += (26 + (16 * flight.distance) / COURSE) * seconds;
  }
  const left = flight.lane * LANE - flight.across;
  flight.across += left * (1 - Math.exp(-seconds * 9));
  flight.lean += (left * 0.06 - flight.lean) * (1 - Math.exp(-seconds * 8));
  flight.sinceHit += seconds;

  while (flight.passed < WAVES.length && flight.distance > FIRST_WAVE + flight.passed * WAVE_GAP) {
    const wave = flight.passed;
    const struck = LANES.findIndex(
      (lane, index) =>
        ((flight.rocks[wave]! >> index) & 1) === 1 &&
        Math.abs(lane * LANE - flight.across) < LANE * 0.62,
    );
    if (struck >= 0) {
      flight.hits++;
      flight.sinceHit = 0;
      flight.rocks[wave]! -= 1 << struck;
    }
    flight.passed++;
  }
  if (flight.distance >= COURSE) flight.phase = 'done';
}

/** The nearest rocks, as the shader wants them: x, y, z and size for each. */
export function rocksAhead(flight: Flight, scatter: (seed: number) => number): number[] {
  const list: number[] = [];
  for (let wave = Math.max(0, flight.passed - 1); wave < flight.rocks.length; wave++) {
    const away = flight.distance - FIRST_WAVE - wave * WAVE_GAP;
    if (away <= -112) break;
    LANES.forEach((lane, index) => {
      if (!((flight.rocks[wave]! >> index) & 1) || list.length >= ROCKS_DRAWN * 4) return;
      list.push(
        lane * LANE + 0.3 * scatter(wave + index) - flight.across,
        0.5 * scatter(wave * 3 + index) - 0.5,
        away,
        1.2 + 0.45 * scatter(wave * 7 + index),
      );
    });
  }
  return list;
}

/** The rocks still in the sky, padded to the length the shader expects. */
export const paddedRocks = (rocks: number[]) =>
  Array.from({ length: ROCKS_DRAWN * 4 }, (_, index) => rocks[index] ?? 0);
