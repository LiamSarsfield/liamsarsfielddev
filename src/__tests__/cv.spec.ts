// @vitest-environment node
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { links } from '../content';

// The brief for this site: the published CV gives an email address and no phone number, and the
// number is not left anywhere inside the file.

/** Every stream in the PDF, unpacked. Text is stored as numbers into a font's own list of letters. */
function streamsOf(pdf: Buffer) {
  const text = pdf.toString('latin1');
  return [...text.matchAll(/stream\r?\n/g)].flatMap(({ index, 0: word }) => {
    if (text.slice(index - 3, index) === 'end') return [];
    const start = index + word.length;
    const packed = pdf.subarray(start, text.indexOf('endstream', start));
    try {
      return [inflateSync(packed).toString('latin1')];
    } catch {
      return [packed.toString('latin1')];
    }
  });
}

const letter = (hex: string) => Buffer.from(hex, 'hex').swap16().toString('utf16le');

function lettersOf(cmap: string) {
  const letters = new Map<number, string>();
  for (const [, list = ''] of cmap.matchAll(/beginbfchar(.*?)endbfchar/gs)) {
    for (const [, from = '', to = ''] of list.matchAll(/<(\w+)>\s*<(\w+)>/g)) {
      letters.set(parseInt(from, 16), letter(to));
    }
  }
  for (const [, list = ''] of cmap.matchAll(/beginbfrange(.*?)endbfrange/gs)) {
    for (const [, from = '', to = '', first = ''] of list.matchAll(
      /<(\w+)>\s*<(\w+)>\s*<(\w+)>/g,
    )) {
      const start = parseInt(from, 16);
      for (let code = start; code <= parseInt(to, 16); code++) {
        letters.set(code, String.fromCharCode(parseInt(first, 16) + code - start));
      }
    }
  }
  return letters;
}

const streams = streamsOf(readFileSync(`public${links.find((link) => link.name === 'CV')!.href}`));
const written = streams
  .filter((stream) => stream.includes(' Tj'))
  .flatMap((stream) => [...stream.matchAll(/<([0-9a-f]+)> Tj/gi)])
  .flatMap(([, hex = '']) => hex.match(/.{4}/g) ?? [])
  .map((code) => parseInt(code, 16));
// Each font has its own list, so the text is read with every one of them. One is the right one.
const readings = streams
  .filter((stream) => stream.includes('begincmap'))
  .map(lettersOf)
  .map((letters) => written.map((code) => letters.get(code) ?? ' ').join(''));

const PHONE = /(\d[ ()+.-]*){9,}/;

it('gives an email address', () => {
  expect(readings.some((text) => /[\w.]+@[\w.]+\.com/.test(text))).toBe(true);
});

it('holds no phone number', () => {
  // The number itself is never shown, not even by a failing test.
  expect(readings.some((text) => PHONE.test(text))).toBe(false);
  expect(streams.some((stream) => /tel:/.test(stream))).toBe(false);
});
