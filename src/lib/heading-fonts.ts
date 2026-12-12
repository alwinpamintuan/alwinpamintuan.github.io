import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);

async function face(style: 'normal' | 'italic', text: string) {
  if (!text) return '';
  const file = require.resolve(`@fontsource/inter/files/inter-latin-600-${style}.woff2`);
  const font = await subsetFont(await readFile(file), text, {
    targetFormat: 'woff2',
    preserveNameIds: [0, 13, 14], // Copyright, license and license URL.
  });
  return `@font-face{font-family:Inter;font-weight:600;font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}`;
}

export async function headingFonts(lines: string[]) {
  // The raffle ticket also uses semibold Inter for its numbers.
  const upright = lines.filter((_, index) => index !== 1).join(' ') + ' № 0123456789';
  const normal = await face('normal', upright);
  const italic = await face('italic', lines[1] ?? '');
  return normal + italic;
}
