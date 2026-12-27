import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { readProject, homeSchema } from '../src/lib/projects.ts';
import { resolve } from 'node:path';
import { loadContent } from '../src/lib/content.ts';

const content = loadContent();
for (const work of content.work) {
  const screenshot = work.details?.screenshot;
  if (screenshot && !existsSync(resolve('public/resume', screenshot.src.slice(1))))
    throw new Error(`work.${work.id}.details.screenshot.src: file does not exist`);
}
console.log(
  `Validated résumé, ${content.work.length} work entries, and ${content.exports.profiles.length} export profiles.`,
);

homeSchema.parse(parse(readFileSync('src/content/home.yml', 'utf8')));
for (const file of readdirSync('src/content/projects').filter((name) => name.endsWith('.yml'))) {
  readProject(file, readFileSync('src/content/projects/' + file, 'utf8'));
}
