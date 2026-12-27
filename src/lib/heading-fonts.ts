import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);

export async function headingFonts(headings: string[]) {
  const file = require.resolve('@fontsource/inter/files/inter-latin-600-normal.woff2');
  const font = await subsetFont(await readFile(file), headings.join(' '), {
    targetFormat: 'woff2',
    preserveNameIds: [0, 13, 14], // Copyright, license and license URL.
  });
  return `@font-face{font-family:Inter;font-weight:600;font-display:swap;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}`;
}
