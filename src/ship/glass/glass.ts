import { boot, home, ui } from '../../content';
import { ease, mix, scatter } from '../maths';
import { BODY, GlassPage, HEIGHT, MARGIN, WIDTH, type Hit, type PaintMoment } from './page';

/** How long the falling letters take to turn one page into the next, in seconds. */
export const REVEAL = 1.25;
const COLUMNS = 50;
const RAIN = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789<>/{}[]=+*#$%&;:';
const PALE = '#f7f4ee';
/** Later than any animation, for a page that should not move. */
const LONG_AGO = 99;

const rainAt = (seed: number) => RAIN[Math.floor(scatter(seed) * RAIN.length)]!;

/** How far down the rain has fallen in the column at `x`. Old words go as it passes. */
function frontAt(x: number, age: number) {
  const column = Math.floor((x / WIDTH) * COLUMNS);
  return ((age - 0.16 - scatter(column) * 0.42) / 0.62) * HEIGHT;
}

export interface GlassMoment {
  now: number;
  still: boolean;
  lit: string;
  hovered: Hit | null;
  focused: Hit | null;
  typed: string;
  lastKeyAt: number;
  onWork: boolean;
  /** A job's page is spread into sheets, which leaves no room for the prompt. */
  apart: boolean;
}

/** The ship's screen: a canvas whose picture is laid into the glass. */
export class Glass {
  readonly canvas = document.createElement('canvas');
  readonly pen: CanvasRenderingContext2D;
  page: GlassPage;
  shownAt = -LONG_AGO;
  private before: GlassPage;

  constructor() {
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    const pen = this.canvas.getContext('2d');
    if (!pen) throw new Error('This browser cannot draw on a canvas.');
    this.pen = pen;
    this.page = this.before = new GlassPage(pen);
  }

  show(page: GlassPage, at: number) {
    this.before = this.page;
    this.page = page;
    this.shownAt = at;
  }

  /** Shows another version of the same page, with nothing falling. */
  swap(page: GlassPage) {
    this.page = page;
  }

  paint({ now, still, lit, hovered, focused, typed, lastKeyAt, onWork, apart }: GlassMoment) {
    const { page, pen } = this;
    const age = still ? LONG_AGO : now - this.shownAt;
    this.clear();
    if (age < REVEAL) this.paintWords(this.before, age, lit, false);
    this.paintWords(page, age, lit, true);
    if (age < REVEAL) this.paintRain(age, lit);

    const moment: PaintMoment = { age, hovered, lit };
    for (const draw of page.drawings) draw(pen, moment);
    this.paintLines(age, lit, hovered);
    paintHover(pen, lit, hovered);
    if (focused) paintFocus(pen, focused);
    const hasCursor = still || now % 1.1 < 0.65 || now - lastKeyAt < 0.5;
    if (!apart) this.paintPrompt(lit, typed, hasCursor, onWork);
  }

  /** The screen as the ship opens: a prompt, and a word typed into it. */
  paintOpening(typing: number, now: number, lit: string) {
    const { pen } = this;
    this.clear();
    const typed = boot.typed.slice(0, Math.max(0, Math.floor(typing / 0.07)));
    pen.font = `400 150px ${BODY}`;
    pen.fillStyle = lit;
    pen.fillText('›', 200 + MARGIN, 640);
    pen.fillStyle = PALE;
    pen.fillText(typed, 330 + MARGIN, 640);
    if (now % 1 < 0.6 || typed.length < boot.typed.length) {
      const end = 330 + MARGIN + pen.measureText(typed).width + 14;
      pen.fillStyle = lit;
      pen.fillRect(end, 520, 80, 150);
    }
  }

  private clear() {
    const { pen } = this;
    pen.globalAlpha = 1;
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, WIDTH, HEIGHT);
    pen.textBaseline = 'alphabetic';
  }

  private paintWords(page: GlassPage, age: number, lit: string, isNew: boolean) {
    const { pen } = this;
    for (const { letters, y, font, size, opacity, lit: inAccent } of page.writings) {
      const colour = inAccent ? lit : PALE;
      const middle = y - size * 0.3;
      pen.font = font;
      pen.fillStyle = colour;
      pen.globalAlpha = opacity;
      for (const [letter, x] of letters) {
        const front = age > REVEAL ? Infinity : frontAt(x + size * 0.2, age);
        if (isNew ? front < middle : front > middle) continue;
        const near = Math.abs(front - middle);
        if (letter !== ' ' && age < REVEAL && near < 150) {
          pen.fillStyle = near < 40 ? '#fff' : colour;
          pen.fillText(rainAt(x + y + Math.floor(age * 24)), x, y);
          pen.fillStyle = colour;
        } else pen.fillText(letter, x, y);
      }
    }
    pen.globalAlpha = 1;
  }

  private paintRain(age: number, lit: string) {
    const { pen } = this;
    const line = 38;
    const tail = 11;
    pen.font = `400 34px ${BODY}`;
    for (let column = 0; column < COLUMNS; column++) {
      const x = ((column + 0.2) * WIDTH) / COLUMNS;
      const front = Math.floor(frontAt(x, age) / line) * line;
      for (let back = 0; back < tail; back++) {
        const y = front - back * line;
        if (y < 0 || y > HEIGHT + 20) continue;
        pen.globalAlpha = back ? 0.5 * (1 - back / tail) : 1;
        pen.fillStyle = back ? lit : '#fff';
        pen.fillText(rainAt(column * 31 + y + Math.floor(age * 18)), x, y);
      }
    }
    pen.globalAlpha = 1;
  }

  private paintLines(age: number, lit: string, hovered: Hit | null) {
    const { page, pen } = this;
    const drawn = ease((age - 0.35) / 0.8);
    pen.fillStyle = PALE;
    pen.globalAlpha = 0.2;
    for (const y of page.rules) pen.fillRect(114, y, (WIDTH - 228) * drawn, 2);

    pen.lineWidth = 2.5;
    pen.strokeStyle = lit;
    pen.fillStyle = lit;
    for (const { from, to } of page.leads) {
      pen.globalAlpha = 0.6 * drawn;
      pen.beginPath();
      pen.moveTo(...from);
      pen.lineTo(mix(from[0], to[0], drawn), mix(from[1], to[1], drawn));
      pen.stroke();
      pen.beginPath();
      pen.arc(...to, 9 * drawn, 0, Math.PI * 2);
      pen.fill();
    }

    const cut = 18;
    for (const { x, y, width, height, hit, isOn } of page.tags) {
      const on = hovered === hit || isOn?.();
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + width - cut, y);
      pen.lineTo(x + width, y + cut);
      pen.lineTo(x + width, y + height);
      pen.lineTo(x + cut, y + height);
      pen.lineTo(x, y + height - cut);
      pen.closePath();
      pen.globalAlpha = drawn * (on ? 0.35 : 0.1);
      pen.fill();
      pen.globalAlpha = drawn * (on ? 1 : 0.55);
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }

  private paintPrompt(lit: string, typed: string, hasCursor: boolean, onWork: boolean) {
    const { pen } = this;
    const left = MARGIN + 4;
    const y = 1138;
    pen.fillStyle = '#fff';
    pen.globalAlpha = 0.16;
    pen.fillRect(left, 1076, WIDTH - 2 * left, 2);
    pen.globalAlpha = 1;
    pen.font = `400 46px ${BODY}`;
    pen.fillStyle = lit;
    pen.fillText('›', left, y);
    pen.fillStyle = PALE;
    pen.fillText(typed, left + 52, y);
    const end = left + 58 + pen.measureText(typed).width;
    if (hasCursor) {
      pen.fillStyle = lit;
      pen.fillRect(end, 1098, 24, 50);
    }
    if (typed) return;
    pen.globalAlpha = 0.6;
    pen.fillStyle = PALE;
    pen.fillText(onWork ? ui.prompt : home.prompt, end + 44, y);
    pen.globalAlpha = 1;
  }
}

function paintHover(pen: CanvasRenderingContext2D, lit: string, hovered: Hit | null) {
  if (!hovered || hovered.shows === 'itself') return;
  const { x, y, width, height } = hovered;
  if (hovered.shows === 'band') {
    pen.globalAlpha = 0.13;
    pen.fillStyle = lit;
    pen.fillRect(x - 10, y, width + 20, height);
    pen.globalAlpha = 1;
    return;
  }
  pen.strokeStyle = lit;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(x + 14, y + height - 8);
  pen.lineTo(x + width - 14, y + height - 8);
  pen.stroke();
}

/** A ring that nothing else on the glass has, so it also shows on a button that is on. */
function paintFocus(pen: CanvasRenderingContext2D, { x, y, width, height }: Hit) {
  pen.strokeStyle = PALE;
  pen.lineWidth = 4;
  pen.strokeRect(x - 9, y - 9, width + 18, height + 18);
}
