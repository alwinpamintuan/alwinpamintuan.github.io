import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);

async function face(family: 'inter' | 'ibm-plex-mono', weight: number, text: string) {
  const file = require.resolve(`@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`);
  const font = await subsetFont(await readFile(file), text, {
    targetFormat: 'woff2',
    preserveNameIds: [0, 13, 14], // Copyright, license and license URL.
  });
  const name = family === 'inter' ? 'ProjectInter' : 'ProjectClock';
  return `@font-face{font-family:${name};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}`;
}

export async function projectFonts(headings: string[], copy: string[]) {
  // The full site fonts remain available for glyphs outside the static content.
  const text =
    copy.join(' ') + ' Skip to content View résumé Back to top Email Open Explore app Try demo ↗ ×';
  const faces = await Promise.all([
    face('inter', 400, text),
    face('inter', 500, text),
    face('inter', 600, headings.join(' ')),
    face('ibm-plex-mono', 400, '0123456789:'),
  ]);
  return faces.join('');
}
