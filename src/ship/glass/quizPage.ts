import { quiz } from '../../content';
import { FOLD, largestOnScreen, quizPages, type Picture, type QuizState } from '../../site/quiz';
import { stops } from '../worlds';
import type { BallPainter } from './course';
import { BODY, type PaintMoment } from './page';
import type { Press } from './press';

const PAGE_WIDTH = 1180;
/** How much of the page below the fold is drawn. */
const BOTTOM = 740;

export interface Frame {
  x: number;
  y: number;
  scale: number;
}

export const quizFrame = (stacked: boolean): Frame =>
  stacked ? { x: 330, y: 100, scale: 1.28 } : { x: 880, y: 160, scale: 1.04 };

/** The part of a picture that can be pressed, in the glass's own units. */
export const pictureOnGlass = ([left, top, width, height]: Picture, frame: Frame) => ({
  x: frame.x + left * frame.scale,
  y: frame.y + top * frame.scale,
  width: width * frame.scale,
  height: (Math.min(top + height, 720) - top) * frame.scale,
});

interface QuizOptions {
  state: QuizState;
  frame: Frame;
  ball: BallPainter;
  presses: Press[];
  /** Seconds since a picture was picked, or since the page came up. */
  sincePick: () => number;
}

/** An example web page, still loading. Once a picture is picked, the pictures arrive. */
export function drawQuiz({ state, frame, ball, presses, sincePick }: QuizOptions) {
  const pictures = quizPages[state.page]!;
  const largest = largestOnScreen(pictures);
  const picked = state.picked >= 0;
  const planets = stops.slice(0, -1).reverse();

  return (pen: CanvasRenderingContext2D, { hovered, lit }: PaintMoment) => {
    const time = sincePick();
    pen.save();
    pen.translate(frame.x, frame.y);
    pen.scale(frame.scale, frame.scale);

    const box = ([x, y, width, height]: Picture, outline: number, fill: number) => {
      pen.beginPath();
      pen.roundRect(x, y, width, height, 8);
      pen.globalAlpha = fill;
      pen.fillStyle = '#f7f4ee';
      pen.fill();
      if (!outline) return;
      pen.globalAlpha = outline;
      pen.strokeStyle = '#f7f4ee';
      pen.lineWidth = 3;
      pen.stroke();
    };
    box([0, 0, PAGE_WIDTH, FOLD], 0.7, 0.04);
    box([60, 34, 220, 22], 0, 0.5);
    for (const link of [0, 1, 2]) box([840 + link * 98, 34, 74, 22], 0, 0.3);

    pen.save();
    pen.beginPath();
    pen.rect(0, 0, PAGE_WIDTH, BOTTOM);
    pen.clip();
    pictures.forEach((picture, index) => {
      const pointedAt = hovered !== null && hovered.press === presses[index];
      box(picture, pointedAt ? 1 : 0.45, pointedAt ? 0.25 : 0.1);
      const arrived = picked && time > (index === largest ? 0.15 : 1.1 + index * 0.12);
      const planet = arrived && ball(planets[(index + state.page) % planets.length]!, 120);
      if (planet) drawPhoto(pen, picture, planet);
      else drawPlaceholder(pen, picture);
      if (picked && (index === largest || index === state.picked)) {
        const right = index === largest;
        pen.globalAlpha = 1;
        pen.strokeStyle = right ? lit : '#fff';
        pen.lineWidth = right ? 9 : 4;
        pen.setLineDash(right ? [] : [18, 12]);
        pen.beginPath();
        pen.roundRect(...picture, 8);
        pen.stroke();
        pen.setLineDash([]);
      }
    });
    pen.restore();

    pen.globalAlpha = 0.62;
    pen.fillStyle = '#000';
    pen.fillRect(-4, FOLD + 2, PAGE_WIDTH + 10, 150);
    if (pictures.some(([, top, , height]) => top + height > FOLD)) {
      pen.globalAlpha = 0.9;
      pen.fillStyle = '#f7f4ee';
      pen.font = `400 30px ${BODY}`;
      pen.fillText(quiz.fold, 90, 680);
    }
    pen.restore();
    pen.globalAlpha = 1;
  };
}

function drawPhoto(
  pen: CanvasRenderingContext2D,
  [x, y, width, height]: Picture,
  planet: HTMLCanvasElement,
) {
  const size = Math.max(width, height) * 1.5;
  // A planet's picture has room round it for rings, which a photo has no use for.
  const edge = planet.width / 6;
  const inner = planet.width / 1.5;
  pen.save();
  pen.beginPath();
  pen.roundRect(x, y, width, height, 8);
  pen.clip();
  pen.globalAlpha = 1;
  pen.fillStyle = '#120f26';
  pen.fillRect(x, y, width, height);
  const left = x + width / 2 - size / 2;
  const top = y + height * 0.62 - size / 2;
  pen.drawImage(planet, edge, edge, inner, inner, left, top, size, size);
  pen.restore();
}

function drawPlaceholder(pen: CanvasRenderingContext2D, [x, y, width, height]: Picture) {
  const middle = x + width / 2;
  const level = y + Math.min(height, FOLD - y) / 2;
  pen.globalAlpha = 0.4;
  pen.strokeStyle = '#f7f4ee';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(middle - 44, level + 26);
  pen.lineTo(middle - 12, level - 18);
  pen.lineTo(middle + 12, level + 10);
  pen.lineTo(middle + 24, level - 4);
  pen.lineTo(middle + 46, level + 26);
  pen.closePath();
  pen.stroke();
}
