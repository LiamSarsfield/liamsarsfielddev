/**
 * Where each example sits on the glass. The words are in `src/content.ts`; the drawings are in
 * `shaders/examples.glsl`, which knows each one by its `id`.
 *
 * The glass is 2200 units wide and 1200 high. Text positions leave out its 110 unit left margin;
 * drawing positions (`at`, `labels`, `slider`) count from the glass's own edge.
 */
export type SceneName =
  | 'pages'
  | 'largest'
  | 'plugins'
  | 'payments'
  | 'trace'
  | 'checkout'
  | 'board'
  | 'scan'
  | 'auction'
  | 'crash'
  | 'weather'
  | 'letters'
  | 'craft'
  | 'average'
  | 'shop';

export type JobLayoutName = 'outline' | 'ledger' | 'around' | 'halves' | 'field';

type Point = [x: number, y: number];

export interface SceneLabel {
  at: Point;
  size: number;
  /** Shown at this step only. */
  step?: number;
  /** Drawn in the big headline face. */
  big?: boolean;
}

export interface Scene {
  id: number;
  /** Centre, and size against the glass. */
  at: [x: number, y: number, scale: number];
  title: { at: Point; size: number; width?: number };
  points: { at: Point; width: number };
  result?: Point;
  /** Where the buttons start. A single point sets them in a row; several give each its own. */
  controls: Point[];
  /** `lineStep` moves the caption down with each step, to stay beside its button. */
  caption?: { at: Point; width?: number; lineStep?: number };
  labels?: Record<string, SceneLabel>;
  firstStep?: number;
  /** Nothing in it moves until a button is pressed. */
  waits?: boolean;
  slider?: { axis: 'x' | 'y'; from: number; to: number; start: number };
}

export const scenes: Record<SceneName, Scene> = {
  pages: {
    id: 1,
    at: [1100, 596, 0.92],
    title: { at: [-4, 190], size: 140 },
    points: { at: [1200, 100], width: 780 },
    controls: [[4, 1000]],
    caption: { at: [4, 912] },
    labels: { count: { at: [1100, 646], size: 160, step: 0, big: true } },
  },
  largest: {
    id: 2,
    at: [1590, 530, 0.98],
    title: { at: [-4, 200], size: 160 },
    points: { at: [4, 296], width: 740 },
    result: [0, 700],
    controls: [[4, 1006]],
    caption: { at: [4, 846], width: 800 },
    slider: { axis: 'y', from: 518, to: 937, start: 0.3 },
  },
  plugins: {
    id: 3,
    at: [1100, 370, 1.15],
    title: { at: [-4, 960], size: 190 },
    points: { at: [640, 800], width: 1340 },
    controls: [[640, 990]],
    caption: { at: [640, 880] },
    labels: {
      left: { at: [621, 748], size: 38 },
      middle: { at: [1090, 748], size: 38 },
      right: { at: [1590, 748], size: 38 },
    },
    firstStep: 2,
  },
  payments: {
    id: 4,
    at: [680, 500, 0.78],
    title: { at: [1010, 200], size: 140, width: 960 },
    points: { at: [1014, 300], width: 940 },
    result: [1010, 740],
    controls: [[4, 990]],
    caption: { at: [4, 890] },
    labels: {
      today: { at: [250, 790], size: 36, step: 1 },
      later: { at: [966, 285], size: 36, step: 1 },
    },
  },
  trace: {
    id: 5,
    at: [1000, 505, 0.76],
    title: { at: [-4, 200], size: 160 },
    points: { at: [860, 86], width: 1130 },
    result: [4, 700],
    controls: [[4, 990]],
    caption: { at: [4, 902] },
  },
  checkout: {
    id: 6,
    at: [1100, 330, 0.66],
    title: { at: [-4, 850], size: 150 },
    points: { at: [4, 930], width: 960 },
    result: [1060, 850],
    controls: [[1060, 1000]],
    caption: { at: [4, 690] },
    labels: {
      shop: { at: [700, 590], size: 38 },
      middle: { at: [1100, 590], size: 38 },
      bank: { at: [1490, 590], size: 38 },
    },
  },
  board: {
    id: 7,
    at: [1530, 520, 0.74],
    title: { at: [-4, 200], size: 140 },
    points: { at: [4, 300], width: 780 },
    result: [0, 730],
    controls: [[4, 990]],
    caption: { at: [4, 890] },
    labels: {
      todo: { at: [1222, 175], size: 36 },
      doing: { at: [1537, 175], size: 36 },
      done: { at: [1806, 175], size: 36 },
    },
  },
  scan: {
    id: 8,
    at: [800, 640, 0.98],
    title: { at: [-4, 200], size: 170 },
    points: { at: [1290, 100], width: 690 },
    controls: [[4, 1000]],
    caption: { at: [430, 1000] },
    labels: {
      report: { at: [1660, 560], size: 44 },
      corner: { at: [1660, 640], size: 38 },
      door: { at: [1660, 780], size: 38 },
    },
    slider: { axis: 'x', from: 90, to: 1510, start: 0 },
  },
  auction: {
    id: 9,
    at: [1100, 500, 0.86],
    title: { at: [-4, 200], size: 170 },
    points: { at: [1060, 770], width: 960 },
    controls: [
      [280, 560],
      [280, 680],
    ],
    caption: { at: [280, 800] },
    labels: {
      you: { at: [390, 420], size: 44 },
      other: { at: [1225, 300], size: 44 },
    },
    waits: true,
  },
  crash: {
    id: 10,
    at: [1420, 590, 0.72],
    title: { at: [-4, 200], size: 190, width: 960 },
    points: { at: [4, 310], width: 640 },
    controls: [[4, 990]],
    caption: { at: [4, 890] },
  },
  weather: {
    id: 11,
    at: [1600, 510, 0.82],
    title: { at: [-4, 200], size: 170 },
    points: { at: [4, 300], width: 740 },
    controls: [[4, 1000]],
    caption: { at: [4, 920] },
    slider: { axis: 'x', from: 1080, to: 2120, start: 0.5 },
  },
  letters: {
    id: 12,
    at: [1080, 400, 0.85],
    title: { at: [-4, 890], size: 170 },
    points: { at: [1000, 830], width: 960 },
    controls: [[4, 1005]],
    caption: { at: [1000, 1005] },
    firstStep: 1,
  },
  craft: {
    id: 13,
    at: [1600, 500, 0.82],
    title: { at: [-4, 200], size: 170 },
    points: { at: [4, 300], width: 900 },
    controls: [
      [4, 720],
      [4, 820],
      [4, 920],
    ],
    caption: { at: [330, 720], lineStep: 100 },
  },
  average: {
    id: 14,
    at: [600, 540, 0.92],
    title: { at: [1120, 330], size: 190 },
    points: { at: [1124, 450], width: 840 },
    result: [1120, 800],
    controls: [[1124, 1000]],
    labels: { average: { at: [600, 595], size: 190, big: true } },
  },
  shop: {
    id: 15,
    at: [605, 480, 0.8],
    title: { at: [1120, 200], size: 150, width: 860 },
    points: { at: [1124, 300], width: 840 },
    controls: [
      [1124, 620],
      [1124, 720],
      [1124, 820],
    ],
    caption: { at: [1430, 620], lineStep: 100 },
    labels: { team: { at: [525, 1000], size: 36 } },
  },
};

/** Used by work that has no example: words alone, set across the glass. */
export const wordsOnly: Omit<Scene, 'id' | 'at'> = {
  title: { at: [-4, 246], size: 200 },
  points: { at: [4, 420], width: 1500 },
  result: [0, 860],
  controls: [[4, 1000]],
};

/** What stands in the middle of a job's page, for the arrangements that have room for it. */
export const jobScenes: Partial<Record<JobLayoutName, Pick<Scene, 'id' | 'at'>>> = {
  around: { id: 16, at: [1135, 590, 0.46] },
  halves: { id: 17, at: [1100, 560, 0.68] },
};
