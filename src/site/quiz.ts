import { quiz } from '../content';

/** A picture on an example page: left, top, width and height. The screen ends at 600. */
export type Picture = [left: number, top: number, width: number, height: number];

export const FOLD = 600;

export const quizPages: Picture[][] = [
  [
    [60, 100, 700, 300],
    [800, 100, 320, 190],
    [60, 430, 330, 140],
    [425, 430, 330, 140],
    [800, 430, 320, 140],
  ],
  [
    [60, 100, 430, 250],
    [520, 100, 600, 230],
    [60, 380, 520, 200],
    [610, 380, 250, 200],
  ],
  [
    [60, 100, 660, 310],
    [760, 100, 360, 310],
    [60, 460, 1060, 290],
  ],
  [
    [60, 100, 500, 220],
    [590, 100, 530, 220],
    [60, 350, 1060, 400],
  ],
];

const areaOnScreen = ([, top, width, height]: Picture) =>
  width * Math.max(0, Math.min(FOLD, top + height) - top);

export function largestOnScreen(pictures: Picture[]): number {
  const areas = pictures.map(areaOnScreen);
  return areas.indexOf(Math.max(...areas));
}

export interface QuizState {
  page: number;
  right: number;
  /** -1 until a picture is picked. */
  picked: number;
  milliseconds: number;
}

/** What to do, then whether the pick was right and why. */
export function quizLine({ page, picked }: QuizState): string {
  if (picked < 0) return quiz.ask;
  const right = picked === largestOnScreen(quizPages[page]!);
  return `${right ? quiz.right : quiz.wrong} ${quiz.lessons[page] ?? ''}`;
}

export const quizTime = (state: QuizState) => quiz.time((state.milliseconds / 1000).toFixed(1));

export const quizScore = (state: QuizState) =>
  `${quiz.score(state.right, quizPages.length)} ${quizTime(state)}`;
