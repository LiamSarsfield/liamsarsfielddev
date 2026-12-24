import { ship } from '../../content';
import { BODY, DISPLAY } from '../glass/page';

/** Which texture unit each picture stays in. */
export const UNIT = {
  frame: 0,
  glass: 1,
  lettering: 2,
  planet: 3,
  planetExtra: 4,
  /** For making textures, so the others are never disturbed. */
  scratch: 5,
  example: 6,
} as const;

export function newTexture(gl: WebGL2RenderingContext, mipmaps = false) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const small = mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small);
  return texture;
}

/** Keeps a texture sharp when it is seen from a low angle. */
export function sharpen(gl: WebGL2RenderingContext, amount: number) {
  const extension = gl.getExtension('EXT_texture_filter_anisotropic');
  if (extension) gl.texParameterf(gl.TEXTURE_2D, extension.TEXTURE_MAX_ANISOTROPY_EXT, amount);
}

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** The three rows of letter keys, as painted on the keyboard. */
const KEYCAPS = [
  ['esc', ...'QWERTYUIOP'],
  ['tab', ...'ASDFGHJKL', '↵'],
  ['⇧', ...'ZXCVBNM,./'],
];

const TYPED = ['\u001bqwertyuiop', '\tasdfghjkl\n', '\0zxcvbnm,./'];
export const SPACE_BAR = 99;
export const NO_KEY = -1;

/** The number the ship's shader knows a key by: its row times 11, plus its place in the row. */
export function keyNumber(character: string): number {
  if (character === ' ') return SPACE_BAR;
  const row = TYPED.findIndex((keys) => keys.includes(character.toLowerCase()));
  return row < 0 ? NO_KEY : row * 11 + TYPED[row]!.indexOf(character.toLowerCase());
}

/** The letters are painted once, so a font that comes later would never be seen. */
export const fontsLoaded = () =>
  Promise.all([BODY, DISPLAY].map((font) => document.fonts.load(`400 40px ${font}`)));

/** Draws every letter on the ship into one picture: seven rows of 128 pixels. */
export function drawLettering(gl: WebGL2RenderingContext) {
  const cell = 128;
  const canvas = newCanvas(11 * cell, 7 * cell);
  const pen = canvas.getContext('2d')!;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = '#fff';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  KEYCAPS.forEach((row, down) =>
    row.forEach((text, across) => {
      pen.font = `400 ${text.length > 1 ? 44 : 70}px ${BODY}`;
      pen.fillText(text, (across + 0.5) * cell, (down + 0.53) * cell);
    }),
  );

  const paint = (text: string, x: number, row: number, size: number, spacing: number) => {
    pen.font = `400 ${size}px ${DISPLAY}`;
    // Older versions of Safari ignore this, and set the same letters closer together.
    pen.letterSpacing = `${spacing}px`;
    pen.fillText(text, x + spacing / 2, (row + 0.54) * cell);
  };
  const { hull } = ship;
  paint(hull.name, 704, 4, 118, 26);
  paint(hull.number, 352, 5, 126, 14);
  paint(hull.hot, 1056, 5, 108, 14);
  paint(hull.clear, 352, 6, 108, 14);
  paint(hull.lift, 1056, 6, 108, 14);

  gl.activeTexture(gl.TEXTURE0 + UNIT.lettering);
  newTexture(gl, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  sharpen(gl, 8);
}
