import type { subjects } from '../../content';
import { clamp } from '../maths';
import { stops } from '../worlds';
import type { PaintMoment } from './page';
import type { Press } from './press';

/** Paints a stop's planet, at twice the radius asked for. */
export type BallPainter = (stop: string, radius: number) => HTMLCanvasElement | undefined;

const FIRST = 270;
const SPAN = 1620;

const heightAt = (x: number) => 836 - Math.sin(((x - 250) / 1640) * 2.6 + 0.25) * 150;

/** Room between two stops. Six stops leave 324 units; more stops leave less. */
export const spacing = SPAN / (stops.length - 1);

/** Where a stop is on the map of my work. Later jobs are drawn larger. */
export function plot(stop: number): { x: number; y: number; radius: number } {
  const x = FIRST + stop * spacing;
  const jobs = stops.length - 1;
  const fit = Math.min(1, spacing / 324);
  const radius = stop === jobs ? 34 : 40 + 42 * (jobs > 1 ? stop / (jobs - 1) : 1) ** 1.4 * fit;
  return { x, y: heightAt(x), radius };
}

interface CourseOptions {
  ball: BallPainter;
  subject?: (typeof subjects)[number];
  presses: Press[];
}

/** The map on the first page: each job is a planet, in order. */
export function drawCourse({ ball, subject, presses }: CourseOptions) {
  return (pen: CanvasRenderingContext2D, { age, hovered, lit }: PaintMoment) => {
    const drawn = clamp((age - 0.3) / 1.1);
    pen.lineWidth = 3;
    pen.strokeStyle = '#f7f4ee';
    pen.globalAlpha = 0.42;
    pen.beginPath();
    for (let part = 0; part <= 100 * drawn; part++) {
      const x = FIRST + (part * SPAN) / 100;
      pen.lineTo(x, heightAt(x));
    }
    pen.stroke();
    if (subject) drawSubject(pen, subject.work, lit);

    stops.forEach((stop, index) => {
      if (drawn < index / stops.length) return;
      const { x, y, radius } = plot(index);
      const isNext = index === stops.length - 1;
      const isLatest = index === stops.length - 2;
      const faint = subject && !subject.work.some(([job]) => job === stop);
      const pointedAt = hovered !== null && hovered.press === presses[index];
      pen.globalAlpha = 1;
      pen.fillStyle = '#000';
      circle(pen, x, y, radius + 14);
      pen.fill();
      if (isNext) drawHole(pen, x, y, radius);
      else {
        const planet = ball(stop, radius);
        if (!planet) return;
        const size = planet.width / 2;
        pen.globalAlpha = faint ? 0.3 : 1;
        pen.drawImage(planet, x - size / 2, y - size / 2, size, size);
      }
      if (pointedAt || (isLatest && !subject)) {
        pen.strokeStyle = pointedAt ? '#fff' : lit;
        pen.lineWidth = pointedAt ? 6 : 3;
        pen.setLineDash(pointedAt ? [] : [22, 12]);
        circle(pen, x, y, radius + 24);
        pen.stroke();
        pen.setLineDash([]);
      }
    });
    pen.globalAlpha = 1;
  };
}

function drawSubject(pen: CanvasRenderingContext2D, work: [string, string][], lit: string) {
  pen.globalAlpha = 1;
  pen.strokeStyle = lit;
  pen.lineWidth = 7;
  work.slice(1).forEach(([job], index) => {
    const from = plot(stops.indexOf(work[index]![0]));
    const to = plot(stops.indexOf(job));
    if (from.x === to.x) return;
    pen.beginPath();
    pen.moveTo(from.x, from.y);
    pen.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 190, to.x, to.y);
    pen.stroke();
  });
}

function drawHole(pen: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  const rings: [across: number, down: number, colour: string, width: number][] = [
    [1.25, 0.34, '#ff9d3f', 9],
    [0.72, 0.72, '#fff1d8', 5],
  ];
  for (const [across, down, colour, width] of rings) {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.ellipse(x, y, radius * across, radius * down, -0.25, 0, Math.PI * 2);
    pen.stroke();
  }
}

function circle(pen: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
}
