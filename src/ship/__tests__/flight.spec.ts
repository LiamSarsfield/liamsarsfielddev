import { describe, expect, it } from 'vitest';
import { advance, newFlight, steerTo, WAVES, type Flight } from '../flight';

// The brief for this site: anyone can play the dodging game in seconds, so nothing happens until the
// visitor steers, and every rock can be dodged with one step at a time.

const FRAME = 1 / 60;
const isFree = (wave: number, lane: number) => ((wave >> (lane + 1)) & 1) === 0;

function fly(flight: Flight, laneFor: (wave: number, from: number) => number) {
  for (let frame = 0; frame < 60 * 60 && flight.phase !== 'done'; frame++) {
    const wave = WAVES[flight.passed];
    if (wave !== undefined) steerTo(flight, laneFor(wave, flight.lane));
    advance(flight, FRAME);
  }
}

describe('the dodging game', () => {
  it('waits for the visitor to steer', () => {
    const flight = newFlight();
    for (let frame = 0; frame < 600; frame++) advance(flight, FRAME);
    expect(flight).toMatchObject({ phase: 'waiting', distance: 0, hits: 0 });
  });

  it('can be finished without a hit, one step at a time', () => {
    const flight = newFlight();
    fly(flight, (wave, from) => {
      const near = [from, from - 1, from + 1].filter((lane) => Math.abs(lane) <= 1);
      return near.find((lane) => isFree(wave, lane)) ?? from;
    });
    expect(flight).toMatchObject({ phase: 'done', passed: WAVES.length, hits: 0 });
  });

  it('goes on after a hit, and counts it', () => {
    const flight = newFlight();
    fly(flight, () => -1);
    expect(flight.phase).toBe('done');
    expect(flight.hits).toBe(WAVES.filter((wave) => !isFree(wave, -1)).length);
  });
});
