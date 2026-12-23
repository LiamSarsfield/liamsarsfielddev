import type { Scene } from '../scenes';
import type { Press } from './press';

/** The glass, in its own units. Text starts `MARGIN` in from its left edge. */
export const WIDTH = 2200;
export const HEIGHT = 1200;
export const MARGIN = 110;
/** How far across the glass text can go, from the margin. */
export const TEXT_WIDTH = 1960;

export const BODY = 'ship-body, sans-serif';
export const DISPLAY = 'ship-display, sans-serif';

export interface Writing {
  letters: [letter: string, x: number][];
  y: number;
  font: string;
  size: number;
  opacity: number;
  /** In the accent colour. */
  lit: boolean;
}

export interface Hit {
  x: number;
  y: number;
  width: number;
  height: number;
  press: Press;
  /** How it shows that it can be pressed. Some drawings show it themselves. */
  shows: 'underline' | 'band' | 'itself';
}

export interface Tag {
  x: number;
  y: number;
  width: number;
  height: number;
  hit: Hit;
  isOn?: () => boolean;
}

/** A line from some text to the part of the drawing it is about. */
export interface Lead {
  from: [number, number];
  to: [number, number];
}

/** What a page's own drawing is given each time the glass is repainted. */
export interface PaintMoment {
  /** Seconds since the page opened, or a large number when nothing should move. */
  age: number;
  hovered: Hit | null;
  /** The accent colour, light enough to read on the glass. */
  lit: string;
}

type Drawing = (pen: CanvasRenderingContext2D, moment: PaintMoment) => void;

interface WriteOptions {
  big?: boolean;
  spacing?: number;
  opacity?: number;
  lit?: boolean;
  press?: Press;
  shows?: Hit['shows'];
}

/** One page of the screen: its words, where they can be pressed, and its own drawings. */
export class GlassPage {
  writings: Writing[] = [];
  hits: Hit[] = [];
  tags: Tag[] = [];
  /** Heights of the thin lines across the page. */
  rules: number[] = [];
  leads: Lead[] = [];
  /** Where the page splits into sheets when a job is taken apart, as shares of its height. */
  sheets: [number, number, number] = [1, 1, 1];
  drawings: Drawing[] = [];
  /** The drawing from the examples' shader that sits in this page. */
  scene?: Pick<Scene, 'id' | 'at'> & Partial<Scene>;
  /** How long its drawings go on moving, in seconds. */
  movesFor = 0;

  constructor(private readonly pen: CanvasRenderingContext2D) {}

  measure(text: string, size: number, big = false) {
    this.pen.font = `400 ${size}px ${big ? DISPLAY : BODY}`;
    return this.pen.measureText(text).width;
  }

  /** Writes one line and returns where it ends. */
  write(text: string, x: number, y: number, size: number, options: WriteOptions = {}): number {
    const font = `400 ${size}px ${options.big ? DISPLAY : BODY}`;
    this.pen.font = font;
    let at = x + MARGIN;
    const letters: Writing['letters'] = [];
    for (const letter of text) {
      letters.push([letter, at]);
      at += this.pen.measureText(letter).width + (options.spacing ?? 0);
    }
    const { opacity = 1, lit = false } = options;
    this.writings.push({ letters, y, font, size, opacity, lit });
    if (options.press) {
      this.hits.push({
        x: x + MARGIN - 14,
        y: y - size,
        width: at - x - MARGIN + 28,
        height: size * 1.36,
        press: options.press,
        shows: options.shows ?? 'underline',
      });
    }
    return at - MARGIN;
  }

  /** Writes over as many lines as it takes, and returns the height for the next one. */
  wrap(
    text: string,
    x: number,
    y: number,
    size: number,
    { width, line, ...options }: WriteOptions & { width: number; line: number },
  ): number {
    let written = '';
    let height = y;
    for (const word of text.split(' ')) {
      if (written && this.measure(`${written} ${word}`, size) > width) {
        this.write(written, x, height, size, options);
        height += line;
        written = word;
      } else written = written ? `${written} ${word}` : word;
    }
    this.write(written, x, height, size, options);
    return height + line;
  }

  /** A title in capitals, made smaller when it would not fit. */
  title(text: string, x: number, y: number, size: number, width = TEXT_WIDTH) {
    const capitals = text.toUpperCase();
    const full = this.measure(capitals, size, true) + capitals.length * 4;
    this.write(capitals, x, y, Math.min(size, (size * width) / full), { big: true, spacing: 3 });
  }

  heading(title: string, first = '', second = '') {
    this.title(title, -4, 246, 216);
    if (first) this.write(first, 4, 328, 46);
    if (second) this.write(second, 4, 390, 42, { opacity: 0.72 });
  }

  /** A button. Its cut corners make it read as something to press. Returns where the next goes. */
  tag(text: string, x: number, y: number, press: Press, isOn?: () => boolean, size = 42): number {
    const width = this.measure(text, size) + 52;
    this.write(text, x + 26, y, size, { press, lit: true, shows: 'itself' });
    const hit = this.hits[this.hits.length - 1]!;
    Object.assign(hit, { x: x + MARGIN, y: y - 47, width, height: 66 });
    this.tags.push({ x: hit.x, y: hit.y, width, height: hit.height, hit, isOn });
    return x + width + 26;
  }

  /** Ways on from this page, along the bottom right. */
  waysOn(ways: ([text: string, press: Press] | false | undefined)[]) {
    let x = 1955;
    for (const way of ways.reverse()) {
      if (!way) continue;
      x -= this.measure(way[0], 38);
      this.write(way[0], x, 1138, 38, { lit: true, press: way[1] });
      x -= 56;
    }
  }

  rows(
    list: [name: string, about: string, press?: Press][],
    { y, gap, x = 480, size = 46 }: { y: number; gap: number; x?: number; size?: number },
  ) {
    list.forEach(([name, about, press], index) => {
      this.write(name, 4, y + index * gap, size, { lit: true, press });
      this.write(about, x, y + index * gap, size - 4, { opacity: 0.85 });
    });
  }

  /** On a phone the words are under the ship, so the glass keeps only what is drawn on it. */
  keepOnly(writings: number) {
    this.writings = this.writings.slice(0, writings);
    this.hits = this.hits.filter((hit) => hit.press.drawn);
    this.tags = [];
    this.rules = [];
    this.leads = [];
  }
}
