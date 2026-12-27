import { readProject } from '../lib/projects';

const sources = import.meta.glob<string>('../content/projects/*.yml', {
  query: '?raw',
  import: 'default',
  eager: true,
});
export const projects = Object.entries(sources)
  .map(([file, source]) => readProject(file, source))
  .filter((item) => item.visible)
  .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
