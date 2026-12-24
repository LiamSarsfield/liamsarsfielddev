import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Plugin } from 'vite';

const INCLUDE = /^#include "(.+)"$/gm;

/** Shaders are read as text by the browser, so nothing else would make them smaller. */
export const shorten = (source: string) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .split('\n')
    .map((line) =>
      // A line that starts with `#` ends where it ends, and `#define A (b)` needs its spaces.
      line.trim().startsWith('#')
        ? `\n${line.trim()}\n`
        : line
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/ ?([-+*/=<>(){}[\],;:?&|]) ?/g, '$1') + ' ',
    )
    .join('')
    .replace(/([;{},(]) /g, '$1')
    .replace(/\n+/g, '\n')
    .trim();

/** Lets a `.glsl` file be imported as text, with the files it includes. */
export function glsl(): Plugin {
  return {
    name: 'glsl',
    enforce: 'pre',
    async load(id) {
      if (!id.endsWith('.glsl')) return null;
      let source = await readFile(id, 'utf8');
      for (const [line, name] of source.matchAll(INCLUDE)) {
        const file = resolve(dirname(id), name!);
        this.addWatchFile(file);
        source = source.replace(line, await readFile(file, 'utf8'));
      }
      return { code: `export default ${JSON.stringify(shorten(source))}`, map: null };
    },
  };
}
