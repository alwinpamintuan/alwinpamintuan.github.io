import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { compactCovers, compactWidth } from '../../data/project-covers';

export function getStaticPaths() {
  return Array.from(compactCovers, ([id, { card }]) => ({ params: { id }, props: { card } }));
}

export const GET: APIRoute<{ card: string }> = async ({ props }) => {
  const image = await sharp('public' + props.card)
    .resize(compactWidth)
    .webp({ quality: 94, effort: 5 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } });
};
