import type { Work } from '../../content';
import { captionOf, hourAt, sceneOf, skyAt } from '../../site/example';
import type { SiteState } from '../../site/site';
import type { Scene } from '../scenes';
import { BODY, DISPLAY, HEIGHT, MARGIN, WIDTH, type GlassPage, type PaintMoment } from './page';

const PALE = '#f7f4ee';

/** Where a drawing sits: beside its words, or alone in the middle of a phone's screen. */
export function placeOf(
  { id, at }: Pick<Scene, 'id' | 'at'>,
  { stacked, onWork }: { stacked: boolean; onWork: boolean },
): [x: number, y: number, scale: number] {
  if (!stacked) return at;
  // The big number needs the most room, so it keeps its size and sits higher.
  if (id === 14) return [WIDTH / 2, 590, at[2] * 0.92];
  return [WIDTH / 2, HEIGHT / 2 + 50, at[2] * (onWork ? 1.05 : 1.2)];
}

/** Words that belong to a drawing: its names, its caption, and what changes as it is used. */
export function drawExampleWords(page: GlassPage, work: Work, state: SiteState, stacked: boolean) {
  const scene = sceneOf(work);
  if (!scene || !work.example) return;
  const { labels = {} } = work.example;
  const [x, y, scale] = placeOf(scene, { stacked, onWork: true });
  const grown = scale / scene.at[2];
  const onDrawing = (at: readonly [number, number]) =>
    [x + (at[0] - scene.at[0]) * grown, y + (at[1] - scene.at[1]) * grown] as const;
  const name = work.example.scene;

  page.drawings.push((pen: CanvasRenderingContext2D, { age, lit }: PaintMoment) => {
    if (age < 0.55) return;
    const say = (
      text: string,
      [left, top]: readonly [number, number],
      size = 38,
      { colour = PALE, opacity = 1, middle = false, big = false } = {},
    ) => {
      pen.globalAlpha = opacity;
      pen.fillStyle = colour;
      pen.textAlign = middle ? 'center' : 'left';
      pen.font = `400 ${size}px ${big ? DISPLAY : BODY}`;
      pen.fillText(text, left, top);
      pen.textAlign = 'left';
    };

    // On a phone the scanned car fills the glass, and its report is under the ship.
    if (!(stacked && name === 'scan')) {
      for (const [key, label] of Object.entries(scene.labels ?? {})) {
        if (label.step !== undefined && label.step !== state.step) continue;
        say(
          labels[key] ?? '',
          onDrawing(label.at),
          label.size * (stacked ? (label.big ? grown : 1.3) : 1),
          {
            colour: label.big ? PALE : lit,
            middle: name !== 'scan' && name !== 'auction',
            big: label.big,
          },
        );
      }
    }
    if (name === 'auction') {
      state.log.slice(0, 3).forEach((line, index) => {
        say(line, [x + 130 * grown, y + (-100 + index * 92) * grown], stacked ? 60 : 50, {
          colour: index ? PALE : lit,
          opacity: index ? 0.5 : 1,
        });
      });
    }
    if (!stacked) {
      drawCaption(pen, work, state, scene, say);
      if (name === 'scan') {
        [0.13, 0.57].forEach((at, index) => {
          const found = state.level > at;
          say((found ? labels.found : labels.waiting) ?? '', [1660, 690 + index * 140], 38, {
            colour: found ? lit : PALE,
            opacity: found ? 1 : 0.6,
          });
        });
      }
      if (name === 'weather') {
        const hour = hourAt(state.level);
        say(`${String(hour).padStart(2, '0')}:00`, [110, 770], 230, { colour: lit, big: true });
        say(labels[skyAt(hour)] ?? '', [116, 840], 46, { opacity: 0.85 });
      }
    }
    pen.globalAlpha = 1;
  });
}

function drawCaption(
  pen: CanvasRenderingContext2D,
  work: Work,
  state: SiteState,
  { caption }: Scene,
  say: (
    text: string,
    at: readonly [number, number],
    size: number,
    look: { opacity: number },
  ) => void,
) {
  if (!caption) return;
  const x = caption.at[0] + MARGIN;
  let y = caption.at[1] + state.step * (caption.lineStep ?? 0);
  let line = '';
  pen.font = `400 38px ${BODY}`;
  for (const word of captionOf(work, state).split(' ')) {
    if (line && pen.measureText(`${line} ${word}`).width > (caption.width ?? 1900)) {
      say(line, [x, y], 38, { opacity: 0.85 });
      line = word;
      y += 50;
    } else line = line ? `${line} ${word}` : word;
  }
  say(line, [x, y], 38, { opacity: 0.85 });
}
