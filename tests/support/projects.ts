import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import type { Project } from '../../src/lib/projects.ts';

// Derive expectations from the YAML independently of the production loader.
type ProjectFile = Pick<Project, 'title' | 'url' | 'preview'> &
  Partial<Pick<Project, 'action' | 'order' | 'visible'>>;

export const { heading } = parse(readFileSync('src/content/home.yml', 'utf8')) as { heading: string };
export const cards = readdirSync('src/content/projects')
  .filter((file) => file.endsWith('.yml'))
  .map((file) => ({ file, data: parse(readFileSync('src/content/projects/' + file, 'utf8')) as ProjectFile }))
  .filter(({ data }) => data.visible !== false)
  .sort((a, b) => (a.data.order ?? 100) - (b.data.order ?? 100) || a.file.localeCompare(b.file))
  .map(({ data }) => {
    const action = data.action ?? 'Open';
    return { ...data, action, name: action + ' ' + data.title };
  });
