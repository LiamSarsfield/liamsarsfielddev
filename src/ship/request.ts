import { mix3, step, type Vec3 } from './maths';

/** The way one request takes: from the screen down to the data, and back. */
const PATH: Vec3[] = [
  [0.9, 1.3, 0.1],
  [0.9, 0.12, 0.95],
  [0.9, -1.0, 1.05],
  [-0.5, -1.0, 1.05],
  [-0.5, -1.55, 0.75],
  [-0.5, 0.12, 0.95],
  [-0.5, 1.3, 0.1],
];
const LEGS = PATH.length - 1;
const SLOW_LEG = 2;
const PAUSE = 0.5;

const secondsOn = (leg: number, slow: boolean) => (slow && leg === SLOW_LEG ? 3 : 0.85);

export interface Pulse {
  head: Vec3;
  tail: Vec3;
  brightness: number;
  leg: number;
  /** The journey, and the pause after it, are over. */
  over: boolean;
}

export function pulseAt(seconds: number, slow: boolean): Pulse {
  let total = 0;
  for (let leg = 0; leg < LEGS; leg++) total += secondsOn(leg, slow);

  const place = (time: number): [leg: number, point: Vec3] => {
    let left = time;
    for (let leg = 0; leg < LEGS; leg++) {
      const length = secondsOn(leg, slow);
      if (left <= length) {
        return [leg, mix3(PATH[leg]!, PATH[leg + 1]!, Math.max(0, left / length))];
      }
      left -= length;
    }
    return [LEGS - 1, PATH[LEGS]!];
  };

  const [leg, head] = place(seconds);
  return {
    leg,
    head,
    tail: place(Math.max(0, seconds - 0.22))[1],
    brightness: step(seconds, 0, 0.2) * (1 - step(seconds, total, total + 0.4)),
    over: seconds > total + PAUSE,
  };
}
