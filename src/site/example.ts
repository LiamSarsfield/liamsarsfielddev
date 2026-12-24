import type { Work } from '../content';
import { scenes, type Scene } from '../ship/scenes';

/** What a visitor has done with an example so far. */
export interface ExampleState {
  step: number;
  level: number;
  log: string[];
}

export const sceneOf = (work: Work): Scene | undefined =>
  work.example && scenes[work.example.scene];

export const startOf = (work: Work | undefined): ExampleState => {
  const scene = work && sceneOf(work);
  return { step: scene?.firstStep ?? 0, level: scene?.slider?.start ?? 0, log: [] };
};

export const hourAt = (level: number) => Math.min(23, Math.floor(level * 24));

export const skyAt = (hour: number) =>
  hour > 9 && hour < 16 ? 'rain' : hour > 6 && hour < 20 ? 'cloud' : 'clear';

// Where the falling line makes the lower picture the larger of the two, as the drawing has it.
const LOWER_IS_LARGEST = 0.64;

/** The caption drawn on the glass. */
export function captionOf(work: Work, { step, level }: ExampleState): string {
  const captions = work.example?.captions ?? [];
  if (work.example?.scene === 'largest') return captions[level < LOWER_IS_LARGEST ? 0 : 1] ?? '';
  return captions[step] ?? captions[0] ?? '';
}

/** The caption, with what the glass only shows as a drawing put into words. */
export function statusOf(work: Work, state: ExampleState): string {
  const { scene, labels } = work.example ?? {};
  if (scene === 'weather') {
    const hour = hourAt(state.level);
    return `${hour}:00, ${labels?.[skyAt(hour)] ?? ''}. ${captionOf(work, state)}`;
  }
  if (scene === 'auction' && state.log[0]) return `${labels?.sees ?? ''} ${state.log[0]}`;
  return captionOf(work, state);
}
