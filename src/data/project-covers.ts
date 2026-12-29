import sharp from 'sharp';
import { projects } from '../data/projects';

export const compactWidth = 640;
export const compactCovers = new Map<string, { card: string; srcset: string; sizes: string }>();

for (const { id, preview } of projects) {
  const { card, accent } = preview;
  // Inset artwork fits the card. A full-bleed crop can need far more pixels than its visible width.
  if (!card || !accent || !card.endsWith('.webp')) continue;
  const { width } = await sharp('public' + card).metadata();
  // Only generate a second file when we can at least halve the source dimensions.
  if (width < 2 * compactWidth) continue;
  compactCovers.set(id, {
    card,
    srcset: `/previews/${id}-compact.webp ${compactWidth}w, ${card} ${width}w`,
    // One full-width slot minus the page gutters, 8px tray and 7px bezel on each side.
    sizes: `(max-width: 348px) calc(100vw - 62px), (max-width: 680px) calc(100vw - 70px), ${width}px`,
  });
}

// Preload and render the same candidate so mobile browsers never fetch both covers.
export const projectCards = projects.map((project, index) => {
  const compact = compactCovers.get(project.id);
  return {
    project,
    priority: index < 2,
    cover: {
      src: project.preview.card ?? project.preview.image,
      srcset: compact?.srcset,
      sizes: compact?.sizes,
    },
  };
});

export type ProjectCardProps = (typeof projectCards)[number];
