import { chartTools, jobs } from '../../content';
import { usedAt } from '../../site/lookup';
import { clamp } from '../maths';
import { MARGIN, type PaintMoment } from './page';
import type { Press } from './press';

export const ROW = Math.min(48, 672 / chartTools.length);
const TOP = 380;
const LEFT = 600;
export const column = jobs.length > 1 ? Math.min(300, 1200 / (jobs.length - 1)) : 300;

export const columnAt = (job: number) => LEFT + job * column;
/** The line a row's text sits on. */
export const rowAt = (row: number) => TOP + 12 + row * ROW;

/** One line for each tool, with a dot at every job that used it. */
export function drawChart(presses: Press[]) {
  return (pen: CanvasRenderingContext2D, { age, hovered, lit }: PaintMoment) => {
    const drawn = (age - 0.5) * 4;
    pen.lineCap = 'round';
    chartTools.forEach((tool, row) => {
      const y = TOP + row * ROW;
      const pointedAt = hovered !== null && hovered.press === presses[row];
      const colour = pointedAt ? '#fff' : lit;
      jobs.forEach((job, index) => {
        const x = MARGIN + columnAt(index);
        const used = usedAt(job, tool);
        const after = jobs[index + 1];
        if (used && after && usedAt(after, tool) && drawn > index) {
          pen.globalAlpha = pointedAt ? 1 : 0.55;
          pen.strokeStyle = colour;
          pen.lineWidth = pointedAt ? 10 : 7;
          pen.beginPath();
          pen.moveTo(x, y);
          pen.lineTo(x + column * clamp(drawn - index), y);
          pen.stroke();
        }
        pen.globalAlpha = used ? clamp(drawn - index + 0.5) : 0.22;
        pen.fillStyle = used ? colour : '#f7f4ee';
        pen.beginPath();
        pen.arc(x, y, used ? 15 : 5, 0, Math.PI * 2);
        pen.fill();
      });
    });
    pen.lineCap = 'butt';
    pen.globalAlpha = 1;
  };
}
