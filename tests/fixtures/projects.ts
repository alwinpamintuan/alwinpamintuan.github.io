import type { Project } from '../../src/lib/projects.ts';

const titles = [
  'Pocket Ledger',
  'Studio Timer',
  'Color Notes',
  'Reading List',
  'Trip Planner',
  'Quiet Hours',
  'Daily Log',
  'Word Counter',
  'Habit Tracker',
  'Field Notes',
  'Weekly Planner',
];

export const projects: Project[] = titles.map((title, order) => ({
  id: 'sample-' + order,
  order,
  title,
  visible: true,
  action: 'Open',
  url: 'https://example.org/' + order,
  description: 'A sample project for checking the layout at different widths.',
  preview: { image: '/previews/perable-card.webp', alt: 'Sample project preview' },
}));
