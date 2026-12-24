export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));

/** Slow at both ends, with no jolt where it starts or stops. */
export const ease = (amount: number) => {
  const t = clamp(amount);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** 0 before `from`, 1 after `to`, and a soft change between. */
export const step = (value: number, from: number, to: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** The same number for the same input each time, spread between 0 and 1. */
export const scatter = (seed: number) => {
  const wave = Math.sin(seed * 127.1) * 43758.5453;
  return wave - Math.floor(wave);
};

export const mix3 = (from: Vec3, to: Vec3, amount: number): Vec3 => [
  mix(from[0], to[0], amount),
  mix(from[1], to[1], amount),
  mix(from[2], to[2], amount),
];

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, by: number): Vec3 => [a[0] * by, a[1] * by, a[2] * by];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const normalize = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(...a));

export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const cssColour = (linear: Vec3, lift: (channel: number) => number = (c) => c) =>
  `rgb(${linear.map((c) => lift(Math.round(c ** (1 / 2.2) * 255))).join()})`;
