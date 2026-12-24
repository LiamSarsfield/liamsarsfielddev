import { describe, expect, it } from 'vitest';
import { largestOnScreen, quizPages } from '../quiz';

// The brief for this site: “Find the biggest” teaches which image Largest Contentful Paint measures,
// which is the largest by the area on screen.

describe('find the biggest', () => {
  it('counts only the part above the fold', () => {
    expect(
      largestOnScreen([
        [0, 100, 400, 300],
        [0, 500, 1000, 900],
      ]),
    ).toBe(0);
  });

  it('has one clear answer on each page', () => {
    expect(quizPages.map(largestOnScreen)).toEqual([0, 1, 0, 2]);
  });
});
